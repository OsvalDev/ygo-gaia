import type { EngineCardMeta } from './runtime.js';

const TYPE_BITS: Readonly<Record<string, number>> = {
  Monster: 0x1,
  Spell: 0x2,
  Trap: 0x4,
  Normal: 0x10,
  Effect: 0x20,
  Fusion: 0x40,
  Ritual: 0x80,
  'Trap Monster': 0x100,
  Spirit: 0x200,
  Union: 0x400,
  Gemini: 0x800,
  Tuner: 0x1000,
  Synchro: 0x2000,
  Token: 0x4000,
  'Quick-Play': 0x10000,
  Continuous: 0x20000,
  Equip: 0x40000,
  Field: 0x80000,
  Counter: 0x100000,
  Flip: 0x200000,
  Toon: 0x400000,
  Xyz: 0x800000,
  Pendulum: 0x1000000,
  'Special Summon': 0x2000000,
  Link: 0x4000000,
};

const ATTRIBUTE_BITS: Readonly<Record<string, number>> = {
  EARTH: 0x01,
  WATER: 0x02,
  FIRE: 0x04,
  WIND: 0x08,
  LIGHT: 0x10,
  DARK: 0x20,
  DIVINE: 0x40,
};

const RACE_BITS: Readonly<Record<string, number>> = {
  Warrior: 0x1,
  Spellcaster: 0x2,
  Fairy: 0x4,
  Fiend: 0x8,
  Zombie: 0x10,
  Machine: 0x20,
  Aqua: 0x40,
  Pyro: 0x80,
  Rock: 0x100,
  'Winged Beast': 0x200,
  Plant: 0x400,
  Insect: 0x800,
  Thunder: 0x1000,
  Dragon: 0x2000,
  Beast: 0x4000,
  'Beast-Warrior': 0x8000,
  Dinosaur: 0x10000,
  Fish: 0x20000,
  'Sea Serpent': 0x40000,
  Reptile: 0x80000,
  Psychic: 0x100000,
  'Divine-Beast': 0x200000,
  'Creator God': 0x400000,
  Wyrm: 0x800000,
  Cyberse: 0x1000000,
  Illusion: 0x2000000,
};

const LINK_MARKER_BITS: Readonly<Record<string, number>> = {
  SW: 0x001,
  S: 0x002,
  SE: 0x004,
  W: 0x008,
  E: 0x020,
  NW: 0x040,
  N: 0x080,
  NE: 0x100,
};

export interface EncodedOcgCardData {
  code: number;
  alias: number;
  setcodeLo: number;
  setcodeHi: number;
  type: number;
  level: number;
  attribute: number;
  race: number;
  attack: number;
  defense: number;
  lscale: number;
  rscale: number;
  linkMarker: number;
}

export function encodeOcgCardData(meta: EngineCardMeta): EncodedOcgCardData {
  let type = 0;
  if (meta.typeFlags && meta.typeFlags.length > 0) {
    for (const flag of meta.typeFlags) {
      type |= TYPE_BITS[flag] ?? 0;
    }
  } else if (meta.frameType === 'spell') {
    type = 0x2;
  } else if (meta.frameType === 'trap') {
    type = 0x4;
  } else {
    type = 0x1 | (meta.frameType === 'effect' ? 0x20 : 0x10);
  }

  const level = meta.linkRating ?? meta.rank ?? meta.level ?? 0;
  const attribute = meta.attribute ? (ATTRIBUTE_BITS[meta.attribute] ?? 0) : 0;
  const race = meta.race ? (RACE_BITS[meta.race] ?? 0) : 0;
  const scale = meta.pendulumScale ?? 0;
  let linkMarker = 0;
  if (meta.linkMarkers) {
    for (const marker of meta.linkMarkers) {
      linkMarker |= LINK_MARKER_BITS[marker] ?? 0;
    }
  }

  const setcodes = meta.setcodes ?? [];
  const setcodeLo = (((setcodes[0] ?? 0) & 0xffff) | (((setcodes[1] ?? 0) & 0xffff) << 16)) >>> 0;
  const setcodeHi = (((setcodes[2] ?? 0) & 0xffff) | (((setcodes[3] ?? 0) & 0xffff) << 16)) >>> 0;

  return {
    code: meta.id,
    alias: meta.alias ?? 0,
    setcodeLo,
    setcodeHi,
    type,
    level,
    attribute,
    race,
    attack: meta.atk ?? 0,
    defense: meta.def ?? 0,
    lscale: scale,
    rscale: scale,
    linkMarker,
  };
}
