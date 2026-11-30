import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import type { YgoProDeckCardEntry } from './merger.js';

const execFileAsync = promisify(execFile);

export const BABEL_CDB_REPO = 'https://github.com/ProjectIgnis/BabelCDB.git';
export const LFLISTS_REPO = 'https://github.com/ProjectIgnis/LFLists.git';
export const YGOPRODECK_API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';

export interface UpstreamSnapshot {
  babelCdbSha: string;
  lfListsSha: string;
  cdbFilePaths: string[];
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

export async function fetchUpstreamSnapshot(
  fetchImpl: typeof fetch = fetch,
): Promise<UpstreamSnapshot> {
  const workDir = await mkdtemp(join(tmpdir(), 'ygo-gaia-upstream-'));
  const babelDir = join(workDir, 'BabelCDB');
  const lfListsDir = join(workDir, 'LFLists');

  try {
    const [babelCdbSha, lfListsSha, ygoProDeckCards] = await Promise.all([
      cloneShallow(BABEL_CDB_REPO, babelDir),
      cloneShallow(LFLISTS_REPO, lfListsDir),
      fetchYgoProDeckCatalog(fetchImpl),
    ]);

    const babelEntries = await readdir(babelDir);
    const cdbFilePaths = babelEntries
      .filter((entry) => entry.endsWith('.cdb'))
      .sort()
      .map((entry) => join(babelDir, entry));

    if (cdbFilePaths.length === 0) {
      throw new Error('No .cdb files found in ProjectIgnis/BabelCDB');
    }

    const [tcgLfListContent, ocgLfListContent] = await Promise.all([
      readFile(join(lfListsDir, '0TCG.lflist.conf'), 'utf8'),
      readFile(join(lfListsDir, '1OCG.lflist.conf'), 'utf8'),
    ]);

    return {
      babelCdbSha,
      lfListsSha,
      cdbFilePaths,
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
