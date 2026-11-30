import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { afterEach, describe, expect, it } from 'vitest';

import { readCdbFile, readCdbFiles } from './reader.js';

const tempDirs: string[] = [];

function createTestCdb(
  rows: Array<{ id: number; name: string; desc: string; setcode?: bigint }>,
): string {
  const dir = mkdtempSync(join(tmpdir(), 'ygo-gaia-cdb-'));
  tempDirs.push(dir);
  const dbPath = join(dir, 'cards.cdb');
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE datas (
      id INTEGER PRIMARY KEY,
      ot INTEGER,
      alias INTEGER,
      setcode INTEGER,
      type INTEGER,
      atk INTEGER,
      def INTEGER,
      level INTEGER,
      race INTEGER,
      attribute INTEGER,
      category INTEGER
    );
    CREATE TABLE texts (
      id INTEGER PRIMARY KEY,
      name TEXT,
      desc TEXT
    );
  `);
  const insertData = db.prepare(
    'INSERT INTO datas (id, ot, alias, setcode, type, atk, def, level, race, attribute, category) VALUES (?, 3, 0, ?, 17, 3000, 2500, 8, 8192, 16, 0)',
  );
  const insertText = db.prepare('INSERT INTO texts (id, name, desc) VALUES (?, ?, ?)');
  for (const row of rows) {
    insertData.run(row.id, row.setcode ?? 0n);
    insertText.run(row.id, row.name, row.desc);
  }
  db.close();
  return dbPath;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('BabelCDB SQLite reader', () => {
  it('reads datas and texts from a .cdb SQLite database using node:sqlite', () => {
    const dbPath = createTestCdb([
      { id: 89631139, name: 'Blue-Eyes White Dragon', desc: 'A legendary dragon.' },
    ]);

    const rows = readCdbFile(dbPath);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 89631139,
      name: 'Blue-Eyes White Dragon',
      atk: 3000,
      def: 2500,
    });
  });

  it('reads 64-bit setcode values exceeding Number.MAX_SAFE_INTEGER as bigint', () => {
    const dbPath = createTestCdb([
      {
        id: 300,
        name: 'Multi-Archetype Card',
        desc: 'Has 4 packed 16-bit setcodes',
        setcode: 36592129229979961n,
      },
    ]);

    const rows = readCdbFile(dbPath);
    expect(rows[0]?.setcode).toBe(36592129229979961n);
  });

  it('deduplicates cards across multiple .cdb files with later files taking precedence', () => {
    const first = createTestCdb([
      { id: 100, name: 'Old Name', desc: 'Old desc' },
      { id: 200, name: 'Card Two', desc: 'Two' },
    ]);
    const second = createTestCdb([{ id: 100, name: 'Updated Name', desc: 'New desc' }]);

    const rows = readCdbFiles([first, second]);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id === 100)?.name).toBe('Updated Name');
  });
});
