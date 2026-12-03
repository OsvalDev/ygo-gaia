import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { isErr, type ImagesIndex } from '@ygo-gaia/deck-core';

import {
  parseLfListWithUpcoming,
  resolveBanlistForCards,
  resolveUpcomingBanlist,
} from './banlist/parser.js';
import { normalizeRawCard, type RawCdbRow } from './cdb/decode.js';
import { readCdbFiles } from './cdb/reader.js';
import { processMissingImages, type ProcessedCardImages } from './images/processor.js';
import { buildCardsBundle } from './publish/manifest.js';
import { createS3R2Storage, publishToR2 } from './publish/r2.js';
import { validateCards } from './publish/validate.js';
import { fetchUpstreamSnapshot } from './upstream/fetch.js';
import {
  mergeCardMetadata,
  parseFallbackImageTemplates,
  type YgoProDeckCardEntry,
} from './upstream/merger.js';

interface CliOptions {
  dryRun: boolean;
  fixtures: boolean;
  maxImages: number | undefined;
  outDir: string | undefined;
  fallbackImageTemplates: string[];
}

function parseArgs(argv: ReadonlyArray<string>): CliOptions {
  let dryRun = false;
  let fixtures = false;
  let maxImages: number | undefined;
  let outDir: string | undefined;
  let rawFallbackTemplates = process.env['FALLBACK_IMAGE_URL_TEMPLATES'];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--fixtures') {
      fixtures = true;
    } else if (arg === '--max-images') {
      const next = argv[i + 1];
      if (next !== undefined) {
        maxImages = Number(next);
        i += 1;
      }
    } else if (arg?.startsWith('--max-images=')) {
      maxImages = Number(arg.slice('--max-images='.length));
    } else if (arg === '--out-dir') {
      outDir = argv[i + 1];
      if (outDir !== undefined) {
        i += 1;
      }
    } else if (arg?.startsWith('--out-dir=')) {
      outDir = arg.slice('--out-dir='.length);
    } else if (arg === '--fallback-image-templates') {
      rawFallbackTemplates = argv[i + 1];
      if (rawFallbackTemplates !== undefined) {
        i += 1;
      }
    } else if (arg?.startsWith('--fallback-image-templates=')) {
      rawFallbackTemplates = arg.slice('--fallback-image-templates='.length);
    }
  }

  return {
    dryRun,
    fixtures,
    maxImages,
    outDir,
    fallbackImageTemplates: parseFallbackImageTemplates(rawFallbackTemplates),
  };
}

function readR2ConfigFromEnv() {
  const accountId = process.env['CLOUDFLARE_ACCOUNT_ID'];
  const bucket = process.env['R2_BUCKET'];
  const accessKeyId = process.env['R2_ACCESS_KEY_ID'];
  const secretAccessKey = process.env['R2_SECRET_ACCESS_KEY'];

  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'Missing R2 credentials (CLOUDFLARE_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)',
    );
  }
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

async function run(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const fixturesDir = resolve(import.meta.dirname, '../fixtures');

  let rawRows: RawCdbRow[];
  let tcgLfListContent: string;
  let ocgLfListContent: string;
  let ygoProDeckCards: YgoProDeckCardEntry[];
  let babelCdbSha = 'fixture-babelcdb';
  let lfListsSha = 'fixture-lflists';
  let cardScriptsSha = 'fixture-cardscripts';
  let coreScripts: Record<string, string> = {};
  let cardScripts = new Map<number, string>();
  let primaryCdbBuffer: Buffer | undefined;
  let cleanup: (() => Promise<void>) | undefined;

  if (options.fixtures) {
    const [rawJson, tcgText, ocgText, ygoJson, coreScriptsRaw] = await Promise.all([
      readFile(resolve(fixturesDir, 'raw-cards.json'), 'utf8'),
      readFile(resolve(fixturesDir, '0TCG.lflist.conf'), 'utf8'),
      readFile(resolve(fixturesDir, '1OCG.lflist.conf'), 'utf8'),
      readFile(resolve(fixturesDir, 'ygoprodeck.json'), 'utf8'),
      readFile(resolve(fixturesDir, 'core-scripts.fixture.json'), 'utf8'),
    ]);
    rawRows = JSON.parse(rawJson) as RawCdbRow[];
    tcgLfListContent = tcgText;
    ocgLfListContent = ocgText;
    ygoProDeckCards = (JSON.parse(ygoJson) as { data: YgoProDeckCardEntry[] }).data;
    coreScripts = JSON.parse(coreScriptsRaw) as Record<string, string>;
  } else {
    const snapshot = await fetchUpstreamSnapshot();
    cleanup = snapshot.cleanup;
    babelCdbSha = snapshot.babelCdbSha;
    lfListsSha = snapshot.lfListsSha;
    cardScriptsSha = snapshot.cardScriptsSha;
    coreScripts = snapshot.coreScripts;
    cardScripts = snapshot.cardScripts;
    primaryCdbBuffer = snapshot.primaryCdbBuffer;
    rawRows = readCdbFiles(snapshot.cdbFilePaths);
    tcgLfListContent = snapshot.tcgLfListContent;
    ocgLfListContent = snapshot.ocgLfListContent;
    ygoProDeckCards = snapshot.ygoProDeckCards;
  }

  try {
    const cdbCards = rawRows
      .map(normalizeRawCard)
      .filter((c): c is NonNullable<typeof c> => c !== null);

    const tcgParsed = parseLfListWithUpcoming(tcgLfListContent);
    const ocgParsed = parseLfListWithUpcoming(ocgLfListContent);
    const banlists = resolveBanlistForCards(cdbCards, tcgParsed.active, ocgParsed.active);
    const upcomingTcg = resolveUpcomingBanlist(cdbCards, tcgParsed.active, tcgParsed.upcoming);
    const upcomingOcg = resolveUpcomingBanlist(cdbCards, ocgParsed.active, ocgParsed.upcoming);
    const upcomingBanlist =
      upcomingTcg !== undefined || upcomingOcg !== undefined
        ? {
            ...(upcomingTcg !== undefined ? { tcg: upcomingTcg } : {}),
            ...(upcomingOcg !== undefined ? { ocg: upcomingOcg } : {}),
          }
        : undefined;

    const storage = options.dryRun ? null : createS3R2Storage(readR2ConfigFromEnv());
    const existingIndex: ImagesIndex =
      storage !== null
        ? ((await storage.getJson<ImagesIndex>('images-index.json')) ?? {
            updatedAt: new Date(0).toISOString(),
            passcodes: [],
          })
        : { updatedAt: new Date(0).toISOString(), passcodes: [] };

    const initialMerge = mergeCardMetadata({
      cdbCards,
      banlists,
      ygoProDeckCards,
      availableImagePasscodes: new Set(existingIndex.passcodes),
      fallbackImageTemplates: options.fallbackImageTemplates,
    });

    const newImages = new Map<number, ProcessedCardImages>();
    let finalPasscodes = existingIndex.passcodes;

    if (!options.fixtures && !options.dryRun) {
      const summary = await processMissingImages({
        imageSources: initialMerge.imageSources,
        existingIndex,
        ...(options.maxImages !== undefined ? { maxImages: options.maxImages } : {}),
        onImageReady: (passcode, variants) => {
          newImages.set(passcode, variants);
          return Promise.resolve();
        },
      });
      finalPasscodes = summary.updatedPasscodes;
    }

    const finalMerge =
      newImages.size > 0
        ? mergeCardMetadata({
            cdbCards,
            banlists,
            ygoProDeckCards,
            availableImagePasscodes: new Set(finalPasscodes),
            fallbackImageTemplates: options.fallbackImageTemplates,
          })
        : initialMerge;

    const validation = validateCards(finalMerge.cards, {
      minCardCount: options.fixtures ? 20 : 10_000,
    });
    if (isErr(validation)) {
      throw new Error(`Validation failed:\n${validation.error.join('\n')}`);
    }

    const generatedAt = options.fixtures ? '2026-11-30T00:00:00.000Z' : new Date().toISOString();
    const bundle = buildCardsBundle({
      cards: finalMerge.cards,
      babelCdbSha,
      lfListsSha,
      generatedAt,
      engineScripts: {
        coreScripts,
        cardScriptsSha,
      },
      ...(upcomingBanlist !== undefined ? { upcomingBanlist } : {}),
    });

    if (options.outDir !== undefined) {
      const targetDir = resolve(process.cwd(), options.outDir);
      await mkdir(targetDir, { recursive: true });
      const cardsFileName = options.fixtures ? 'cards.fixture.json' : 'cards.json';
      const manifestFileName = options.fixtures ? 'manifest.fixture.json' : 'manifest.json';
      const outManifest = options.fixtures
        ? { ...bundle.manifest, cardsUrl: cardsFileName }
        : bundle.manifest;
      await Promise.all([
        writeFile(resolve(targetDir, cardsFileName), JSON.stringify(bundle.payload, null, 2)),
        writeFile(resolve(targetDir, manifestFileName), JSON.stringify(outManifest, null, 2)),
      ]);
    }

    if (storage !== null) {
      const result = await publishToR2(storage, {
        manifest: bundle.manifest,
        serializedPayload: bundle.serializedPayload,
        imagesIndex: {
          updatedAt: generatedAt,
          passcodes: finalPasscodes,
        },
        newImages,
        ...(bundle.serializedCoreScripts !== undefined
          ? {
              engineAssets: {
                ...(primaryCdbBuffer !== undefined ? { cdbBuffer: primaryCdbBuffer } : {}),
                serializedCoreScripts: bundle.serializedCoreScripts,
                cardScripts,
              },
            }
          : {}),
      });
      console.log(
        JSON.stringify({
          mode: 'publish',
          skipped: result.skipped,
          cardCount: bundle.manifest.cardCount,
          version: bundle.manifest.version,
          uploadedImages: result.uploadedImages,
        }),
      );
      return;
    }

    console.log(
      JSON.stringify({
        mode: 'dry-run',
        fixtures: options.fixtures,
        cardCount: bundle.manifest.cardCount,
        version: bundle.manifest.version,
        gzipBytes: validation.value.gzipBytes,
      }),
    );
  } finally {
    if (cleanup !== undefined) {
      await cleanup();
    }
  }
}

await run();
