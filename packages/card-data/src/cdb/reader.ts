import { DatabaseSync } from 'node:sqlite';

import type { RawCdbRow } from './decode.js';

const QUERY_CARDS_SQL = `
  SELECT
    d.id AS id,
    d.ot AS ot,
    d.alias AS alias,
    d.setcode AS setcode,
    d.type AS type,
    d.atk AS atk,
    d.def AS def,
    d.level AS level,
    d.race AS race,
    d.attribute AS attribute,
    t.name AS name,
    t.desc AS desc
  FROM datas d
  INNER JOIN texts t ON d.id = t.id
`;

function toRawCdbRow(record: Record<string, unknown>): RawCdbRow {
  return {
    id: Number(record['id']),
    ot: Number(record['ot']),
    alias: Number(record['alias']),
    setcode:
      typeof record['setcode'] === 'bigint' ? record['setcode'] : Number(record['setcode'] ?? 0),
    type: Number(record['type']),
    atk: Number(record['atk']),
    def: Number(record['def']),
    level: Number(record['level']),
    race: Number(record['race']),
    attribute: Number(record['attribute']),
    name: typeof record['name'] === 'string' ? record['name'] : '',
    desc: typeof record['desc'] === 'string' ? record['desc'] : '',
  };
}

export function readCdbFile(filePath: string): RawCdbRow[] {
  const db = new DatabaseSync(filePath, { readOnly: true, readBigInts: true });
  try {
    const rows = db.prepare(QUERY_CARDS_SQL).all() as Array<Record<string, unknown>>;
    return rows.map(toRawCdbRow);
  } finally {
    db.close();
  }
}

export function readCdbFiles(filePaths: ReadonlyArray<string>): RawCdbRow[] {
  const byId = new Map<number, RawCdbRow>();
  for (const filePath of filePaths) {
    for (const row of readCdbFile(filePath)) {
      byId.set(row.id, row);
    }
  }
  return Array.from(byId.values());
}
