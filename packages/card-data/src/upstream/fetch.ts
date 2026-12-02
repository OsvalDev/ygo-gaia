import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import type { YgoProDeckCardEntry } from './merger.js';

const execFileAsync = promisify(execFile);

export const BABEL_CDB_REPO = 'https://github.com/ProjectIgnis/BabelCDB.git';
export const LFLISTS_REPO = 'https://github.com/ProjectIgnis/LFLists.git';
export const CARD_SCRIPTS_REPO = 'https://github.com/ProjectIgnis/CardScripts.git';
export const YGOPRODECK_API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';

export interface UpstreamSnapshot {
  babelCdbSha: string;
  lfListsSha: string;
  cardScriptsSha: string;
  cdbFilePaths: string[];
  primaryCdbBuffer?: Buffer;
  coreScripts: Record<string, string>;
  cardScripts: Map<number, string>;
  tcgLfListContent: string;
  ocgLfListContent: string;
  ygoProDeckCards: YgoProDeckCardEntry[];
  cleanup: () => Promise<void>;
}

async function cloneShallow(repoUrl: string, targetDir: string): Promise<string> {
  await execFileAsync('git', ['clone', '--depth', '1', repoUrl, targetDir]);
  const { stdout } = await execFileAsync('git', ['-C', targetDir, 'rev-parse', 'HEAD']);
  return stdout.trim();
}

export async function fetchYgoProDeckCatalog(
  fetchImpl: typeof fetch = fetch,
): Promise<YgoProDeckCardEntry[]> {
  const response = await fetchImpl(YGOPRODECK_API_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`YGOPRODeck API request failed with status ${String(response.status)}`);
  }
  const payload = (await response.json()) as { data?: YgoProDeckCardEntry[] };
  if (!Array.isArray(payload.data)) {
    throw new Error('YGOPRODeck API payload missing data array');
  }
  return payload.data;
}

const EXCLUDED_CDB_FRAGMENTS = ['rush', 'skill', 'unofficial', 'goat'];

export function selectOfficialCdbFiles(entries: ReadonlyArray<string>): string[] {
  const official = entries.filter((entry) => {
    if (!entry.endsWith('.cdb')) {
      return false;
    }
    const lower = entry.toLowerCase();
    if (EXCLUDED_CDB_FRAGMENTS.some((fragment) => lower.includes(fragment))) {
      return false;
    }
    return lower === 'cards.cdb' || lower.startsWith('release-') || lower.startsWith('prerelease-');
  });

  const main = official.filter((name) => name === 'cards.cdb');
  const releases = official.filter((name) => name.startsWith('release-')).sort();
  const prereleases = official.filter((name) => name.startsWith('prerelease-')).sort();

  return [...main, ...releases, ...prereleases];
}

async function collectLuaScripts(
  scriptsRoot: string,
): Promise<{ coreScripts: Record<string, string>; cardScripts: Map<number, string> }> {
  const coreScripts: Record<string, string> = {};
  const cardScripts = new Map<number, string>();

  const rootEntries = await readdir(scriptsRoot, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (entry.isFile() && entry.name.endsWith('.lua')) {
      coreScripts[entry.name] = await readFile(join(scriptsRoot, entry.name), 'utf8');
    }
  }

  const officialDir = join(scriptsRoot, 'official');
  try {
    const officialEntries = await readdir(officialDir, { withFileTypes: true });
    for (const entry of officialEntries) {
      if (!entry.isFile() || !entry.name.endsWith('.lua')) continue;
      const match = /^c(\d+)\.lua$/u.exec(entry.name);
      if (match?.[1] !== undefined) {
        const cardId = Number(match[1]);
        cardScripts.set(cardId, await readFile(join(officialDir, entry.name), 'utf8'));
      } else {
        coreScripts[entry.name] = await readFile(join(officialDir, entry.name), 'utf8');
      }
    }
  } catch {
    // Some CardScripts layouts keep card scripts at root instead of official/
  }

  return { coreScripts, cardScripts };
}

export async function fetchUpstreamSnapshot(
  fetchImpl: typeof fetch = fetch,
): Promise<UpstreamSnapshot> {
  const workDir = await mkdtemp(join(tmpdir(), 'ygo-gaia-upstream-'));
  const babelDir = join(workDir, 'BabelCDB');
  const lfListsDir = join(workDir, 'LFLists');
  const scriptsDir = join(workDir, 'CardScripts');

  try {
    const [babelCdbSha, lfListsSha, cardScriptsSha, ygoProDeckCards] = await Promise.all([
      cloneShallow(BABEL_CDB_REPO, babelDir),
      cloneShallow(LFLISTS_REPO, lfListsDir),
      cloneShallow(CARD_SCRIPTS_REPO, scriptsDir),
      fetchYgoProDeckCatalog(fetchImpl),
    ]);

    const babelEntries = await readdir(babelDir);
    const cdbFilePaths = selectOfficialCdbFiles(babelEntries).map((entry) => join(babelDir, entry));

    if (cdbFilePaths.length === 0) {
      throw new Error('No official .cdb files found in ProjectIgnis/BabelCDB');
    }

    const [tcgLfListContent, ocgLfListContent, primaryCdbBuffer, collectedScripts] =
      await Promise.all([
        readFile(join(lfListsDir, '0TCG.lflist.conf'), 'utf8'),
        readFile(join(lfListsDir, 'OCG.lflist.conf'), 'utf8'),
        cdbFilePaths[0] !== undefined ? readFile(cdbFilePaths[0]) : Promise.resolve(undefined),
        collectLuaScripts(scriptsDir),
      ]);

    return {
      babelCdbSha,
      lfListsSha,
      cardScriptsSha,
      cdbFilePaths,
      ...(primaryCdbBuffer !== undefined ? { primaryCdbBuffer } : {}),
      coreScripts: collectedScripts.coreScripts,
      cardScripts: collectedScripts.cardScripts,
      tcgLfListContent,
      ocgLfListContent,
      ygoProDeckCards,
      cleanup: async () => {
        await rm(workDir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await rm(workDir, { recursive: true, force: true });
    throw error;
  }
}
