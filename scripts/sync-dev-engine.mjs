import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const CARD_SCRIPTS_REPO = 'https://github.com/ProjectIgnis/CardScripts.git';
const BABEL_CDB_REPO = 'https://github.com/ProjectIgnis/BabelCDB.git';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const CACHE_ROOT = join(REPO_ROOT, '.cache', 'dev-engine');
const SCRIPTS_REPO_DIR = join(CACHE_ROOT, 'CardScripts');
const BABEL_REPO_DIR = join(CACHE_ROOT, 'BabelCDB');
const SCRIPTS_OUT_DIR = join(CACHE_ROOT, 'scripts');

async function cloneOrPull(repoUrl, targetDir) {
  if (existsSync(join(targetDir, '.git'))) {
    await execFileAsync('git', ['-C', targetDir, 'pull', '--ff-only']);
    return;
  }
  await execFileAsync('git', ['clone', '--depth', '1', repoUrl, targetDir]);
}

function decodeSetcodes(rawSetcode) {
  const val = typeof rawSetcode === 'bigint' ? rawSetcode : BigInt(rawSetcode ?? 0);
  const out = [];
  for (let i = 0; i < 4; i += 1) {
    const chunk = Number((val >> BigInt(i * 16)) & 0xffffn);
    if (chunk !== 0) {
      out.push(chunk);
    }
  }
  return out;
}

async function collectCoreScripts() {
  const coreScripts = {};

  const rootEntries = await readdir(SCRIPTS_REPO_DIR, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (entry.isFile() && entry.name.endsWith('.lua')) {
      coreScripts[entry.name] = await readFile(join(SCRIPTS_REPO_DIR, entry.name), 'utf8');
    }
  }

  const officialDir = join(SCRIPTS_REPO_DIR, 'official');
  if (existsSync(officialDir)) {
    const officialEntries = await readdir(officialDir, { withFileTypes: true });
    for (const entry of officialEntries) {
      if (!entry.isFile() || !entry.name.endsWith('.lua')) continue;
      if (!/^c\d+\.lua$/u.test(entry.name)) {
        coreScripts[entry.name] = await readFile(join(officialDir, entry.name), 'utf8');
      }
    }
  }

  await mkdir(SCRIPTS_OUT_DIR, { recursive: true });
  await writeFile(join(SCRIPTS_OUT_DIR, 'core.json'), JSON.stringify(coreScripts), 'utf8');
  return Object.keys(coreScripts).length;
}

function selectCdbFiles(entries) {
  const excluded = ['rush', 'skill', 'unofficial', 'goat'];
  return entries
    .filter((name) => {
      if (!name.endsWith('.cdb')) return false;
      const lower = name.toLowerCase();
      if (excluded.some((frag) => lower.includes(frag))) return false;
      return (
        lower === 'cards.cdb' || lower.startsWith('release-') || lower.startsWith('prerelease-')
      );
    })
    .sort();
}

async function buildSetcodesAndCdb() {
  const entries = await readdir(BABEL_REPO_DIR);
  const cdbNames = selectCdbFiles(entries);
  const setcodes = {};

  for (const name of cdbNames) {
    const dbPath = join(BABEL_REPO_DIR, name);
    const db = new DatabaseSync(dbPath, { readOnly: true, readBigInts: true });
    try {
      const rows = db.prepare('SELECT id, setcode FROM datas').all();
      for (const row of rows) {
        const list = decodeSetcodes(row['setcode']);
        if (list.length > 0) {
          setcodes[String(Number(row['id']))] = list;
        }
      }
    } finally {
      db.close();
    }
  }

  await writeFile(join(CACHE_ROOT, 'setcodes.json'), JSON.stringify(setcodes), 'utf8');
  const primaryCdb = join(BABEL_REPO_DIR, 'cards.cdb');
  if (existsSync(primaryCdb)) {
    await copyFile(primaryCdb, join(CACHE_ROOT, 'cards.cdb'));
  }
  return Object.keys(setcodes).length;
}

async function main() {
  await mkdir(CACHE_ROOT, { recursive: true });
  console.log('Syncing ProjectIgnis/CardScripts & ProjectIgnis/BabelCDB into .cache/dev-engine...');
  await Promise.all([
    cloneOrPull(CARD_SCRIPTS_REPO, SCRIPTS_REPO_DIR),
    cloneOrPull(BABEL_CDB_REPO, BABEL_REPO_DIR),
  ]);

  const coreCount = await collectCoreScripts();
  const setcodeCount = await buildSetcodesAndCdb();

  const manifest = {
    version: 'dev',
    scriptsCoreUrl: '/dev-engine/scripts/core.json',
    scriptsBaseUrl: '/dev-engine/scripts',
    cdbUrl: '/dev-engine/cards.cdb',
  };
  await writeFile(
    join(CACHE_ROOT, 'engine-manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8',
  );

  console.log(
    `Ready: ${String(coreCount)} core scripts, ${String(setcodeCount)} card setcodes -> .cache/dev-engine/engine-manifest.json`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
