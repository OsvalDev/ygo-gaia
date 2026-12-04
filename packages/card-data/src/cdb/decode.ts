import type {
  Card,
  CardMonsterStats,
  CardStat,
  FormatLegality,
  FrameType,
  LinkMarker,
} from '@ygo-gaia/deck-core';

import {
  ATTRIBUTE_NAMES,
  LINK_MARKER_BITS,
  OT_CUSTOM,
  OT_OCG,
  OT_PRERELEASE,
  OT_RUSH,
  OT_SPEED,
  OT_TCG,
  RACE_NAMES,
  TYPE_FLAG_ENTRIES,
  TYPE_FUSION,
  TYPE_LINK,
  TYPE_MONSTER,
  TYPE_NORMAL,
  TYPE_PENDULUM,
  TYPE_RITUAL,
  TYPE_SKILL,
  TYPE_SPELL,
  TYPE_SYNCHRO,
  TYPE_TOKEN,
  TYPE_TRAP,
  TYPE_XYZ,
} from './constants.js';

export interface RawCdbRow {
  id: number;
  ot: number;
  alias: number;
  setcode: number | bigint;
  type: number;
  atk: number;
  def: number;
  level: number;
  race: number;
  attribute: number;
  name: string;
  desc: string;
}

export type NormalizedCdbCard = Omit<Card, 'archetypes' | 'banlist' | 'image'> & {
  setcodes: number[];
};

const UNKNOWN_STAT_VALUE = -2;

export function decodeFormatLegality(ot: number, type: number): FormatLegality | null {
  if ((type & TYPE_SKILL) !== 0) {
    return null;
  }
  if ((ot & (OT_CUSTOM | OT_SPEED | OT_RUSH)) !== 0) {
    return null;
  }
  const hasOcg = (ot & OT_OCG) !== 0;
  const hasTcg = (ot & OT_TCG) !== 0;
  if (hasOcg && hasTcg) {
    return 'tcg-ocg';
  }
  if (hasTcg) {
    return 'tcg';
  }
  if (hasOcg) {
    return 'ocg';
  }
  if ((ot & OT_PRERELEASE) !== 0) {
    return 'prerelease';
  }
  return null;
}

export function decodeTypeFlags(type: number): string[] {
  const flags: string[] = [];
  for (const [bit, label] of TYPE_FLAG_ENTRIES) {
    if ((type & bit) !== 0) {
      flags.push(label);
    }
  }
  return flags;
}

export function isTokenType(type: number): boolean {
  return (type & TYPE_TOKEN) !== 0;
}

export function decodeFrameType(type: number): FrameType {
  if ((type & TYPE_SPELL) !== 0) {
    return 'spell';
  }
  if ((type & TYPE_TRAP) !== 0) {
    return 'trap';
  }
  if ((type & TYPE_TOKEN) !== 0) {
    return 'token';
  }
  if ((type & TYPE_LINK) !== 0) {
    return 'link';
  }

  const isPendulum = (type & TYPE_PENDULUM) !== 0;
  if ((type & TYPE_XYZ) !== 0) {
    return isPendulum ? 'pendulum-xyz' : 'xyz';
  }
  if ((type & TYPE_SYNCHRO) !== 0) {
    return isPendulum ? 'pendulum-synchro' : 'synchro';
  }
  if ((type & TYPE_FUSION) !== 0) {
    return isPendulum ? 'pendulum-fusion' : 'fusion';
  }
  if ((type & TYPE_RITUAL) !== 0) {
    return isPendulum ? 'pendulum-ritual' : 'ritual';
  }
  if ((type & TYPE_NORMAL) !== 0) {
    return isPendulum ? 'pendulum-normal' : 'normal';
  }
  return isPendulum ? 'pendulum-effect' : 'effect';
}

export function decodeLevelFields(
  type: number,
  rawLevel: number,
): {
  level: number | null;
  rank: number | null;
  linkRating: number | null;
  pendulumScale: number | null;
} {
  if ((type & TYPE_MONSTER) === 0) {
    return { level: null, rank: null, linkRating: null, pendulumScale: null };
  }

  const baseValue = rawLevel & 0xff;
  const isPendulum = (type & TYPE_PENDULUM) !== 0;
  const leftScale = (rawLevel >>> 24) & 0xff;
  const rightScale = (rawLevel >>> 16) & 0xff;
  const pendulumScale = isPendulum ? (leftScale > 0 ? leftScale : rightScale) : null;

  if ((type & TYPE_LINK) !== 0) {
    return { level: null, rank: null, linkRating: baseValue, pendulumScale };
  }
  if ((type & TYPE_XYZ) !== 0) {
    return { level: null, rank: baseValue, linkRating: null, pendulumScale };
  }
  return { level: baseValue, rank: null, linkRating: null, pendulumScale };
}

export function decodeLinkMarkers(rawDef: number): LinkMarker[] {
  const markers: LinkMarker[] = [];
  for (const [bit, marker] of LINK_MARKER_BITS) {
    if ((rawDef & bit) !== 0) {
      markers.push(marker);
    }
  }
  return markers;
}

function toStatValue(raw: number): CardStat {
  return raw === UNKNOWN_STAT_VALUE ? 'unknown' : raw;
}

export function decodeStats(
  type: number,
  rawAtk: number,
  rawDef: number,
): { atk: CardStat; def: CardStat; linkMarkers: LinkMarker[] } {
  if ((type & TYPE_MONSTER) === 0) {
    return { atk: null, def: null, linkMarkers: [] };
  }
  if ((type & TYPE_LINK) !== 0) {
    return {
      atk: toStatValue(rawAtk),
      def: null,
      linkMarkers: decodeLinkMarkers(rawDef),
    };
  }
  return {
    atk: toStatValue(rawAtk),
    def: toStatValue(rawDef),
    linkMarkers: [],
  };
}

/**
 * Decodes monster stats stored in BabelCDB for Trap/Spell Monster cards
 * (cards without `TYPE_MONSTER` that summon themselves as monsters).
 */
export function decodeNonMonsterStats(
  type: number,
  rawLevel: number,
  rawAtk: number,
  rawDef: number,
): CardMonsterStats | undefined {
  if ((type & TYPE_MONSTER) !== 0) {
    return undefined;
  }
  if (rawLevel === 0 && rawAtk === 0 && rawDef === 0) {
    return undefined;
  }
  const baseLevel = rawLevel & 0xff;
  return {
    level: baseLevel > 0 ? baseLevel : null,
    atk: toStatValue(rawAtk),
    def: toStatValue(rawDef),
  };
}

export function decodeAttribute(raw: number): string | null {
  return ATTRIBUTE_NAMES.get(raw) ?? null;
}

export function decodeRace(raw: number): string | null {
  return RACE_NAMES.get(raw) ?? null;
}

export function decodeSetcodes(raw: number | bigint): number[] {
  let value = BigInt(raw);
  const codes: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const part = Number(value & 0xffffn);
    if (part !== 0) {
      codes.push(part);
    }
    value >>= 16n;
  }
  return codes;
}

export function normalizeRawCard(row: RawCdbRow): NormalizedCdbCard | null {
  const formatLegality = decodeFormatLegality(row.ot, row.type);
  if (formatLegality === null) {
    return null;
  }

  const levelFields = decodeLevelFields(row.type, row.level);
  const stats = decodeStats(row.type, row.atk, row.def);
  const monsterStats = decodeNonMonsterStats(row.type, row.level, row.atk, row.def);

  return {
    id: row.id,
    alias: row.alias > 0 ? row.alias : null,
    name: row.name,
    desc: row.desc,
    typeFlags: decodeTypeFlags(row.type),
    frameType: decodeFrameType(row.type),
    isToken: isTokenType(row.type),
    formatLegality,
    attribute: decodeAttribute(row.attribute),
    race: decodeRace(row.race),
    level: levelFields.level,
    rank: levelFields.rank,
    linkRating: levelFields.linkRating,
    linkMarkers: stats.linkMarkers,
    pendulumScale: levelFields.pendulumScale,
    atk: stats.atk,
    def: stats.def,
    setcodes: decodeSetcodes(row.setcode),
    ...(monsterStats !== undefined ? { monsterStats } : {}),
  };
}
