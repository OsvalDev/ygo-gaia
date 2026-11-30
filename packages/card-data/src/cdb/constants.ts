import type { LinkMarker } from '@ygo-gaia/deck-core';

export const OT_OCG = 0x1;
export const OT_TCG = 0x2;
export const OT_CUSTOM = 0x4;
export const OT_PRERELEASE = 0x8;
export const OT_SPEED = 0x100;
export const OT_RUSH = 0x200;

export const TYPE_MONSTER = 0x1;
export const TYPE_SPELL = 0x2;
export const TYPE_TRAP = 0x4;
export const TYPE_NORMAL = 0x10;
export const TYPE_EFFECT = 0x20;
export const TYPE_FUSION = 0x40;
export const TYPE_RITUAL = 0x80;
export const TYPE_TRAPMONSTER = 0x100;
export const TYPE_SPIRIT = 0x200;
export const TYPE_UNION = 0x400;
export const TYPE_GEMINI = 0x800;
export const TYPE_TUNER = 0x1000;
export const TYPE_SYNCHRO = 0x2000;
export const TYPE_TOKEN = 0x4000;
export const TYPE_QUICKPLAY = 0x10000;
export const TYPE_CONTINUOUS = 0x20000;
export const TYPE_EQUIP = 0x40000;
export const TYPE_FIELD = 0x80000;
export const TYPE_COUNTER = 0x100000;
export const TYPE_FLIP = 0x200000;
export const TYPE_TOON = 0x400000;
export const TYPE_XYZ = 0x800000;
export const TYPE_PENDULUM = 0x1000000;
export const TYPE_SPSUMMON = 0x2000000;
export const TYPE_LINK = 0x4000000;
export const TYPE_SKILL = 0x20000000;

export const TYPE_FLAG_ENTRIES: ReadonlyArray<readonly [number, string]> = [
  [TYPE_MONSTER, 'Monster'],
  [TYPE_SPELL, 'Spell'],
  [TYPE_TRAP, 'Trap'],
  [TYPE_NORMAL, 'Normal'],
  [TYPE_EFFECT, 'Effect'],
  [TYPE_FUSION, 'Fusion'],
  [TYPE_RITUAL, 'Ritual'],
  [TYPE_TRAPMONSTER, 'Trap Monster'],
  [TYPE_SPIRIT, 'Spirit'],
  [TYPE_UNION, 'Union'],
  [TYPE_GEMINI, 'Gemini'],
  [TYPE_TUNER, 'Tuner'],
  [TYPE_SYNCHRO, 'Synchro'],
  [TYPE_TOKEN, 'Token'],
  [TYPE_QUICKPLAY, 'Quick-Play'],
  [TYPE_CONTINUOUS, 'Continuous'],
  [TYPE_EQUIP, 'Equip'],
  [TYPE_FIELD, 'Field'],
  [TYPE_COUNTER, 'Counter'],
  [TYPE_FLIP, 'Flip'],
  [TYPE_TOON, 'Toon'],
  [TYPE_XYZ, 'Xyz'],
  [TYPE_PENDULUM, 'Pendulum'],
  [TYPE_SPSUMMON, 'Special Summon'],
  [TYPE_LINK, 'Link'],
];

export const ATTRIBUTE_NAMES: ReadonlyMap<number, string> = new Map([
  [0x01, 'EARTH'],
  [0x02, 'WATER'],
  [0x04, 'FIRE'],
  [0x08, 'WIND'],
  [0x10, 'LIGHT'],
  [0x20, 'DARK'],
  [0x40, 'DIVINE'],
]);

export const RACE_NAMES: ReadonlyMap<number, string> = new Map([
  [0x1, 'Warrior'],
  [0x2, 'Spellcaster'],
  [0x4, 'Fairy'],
  [0x8, 'Fiend'],
  [0x10, 'Zombie'],
  [0x20, 'Machine'],
  [0x40, 'Aqua'],
  [0x80, 'Pyro'],
  [0x100, 'Rock'],
  [0x200, 'Winged Beast'],
  [0x400, 'Plant'],
  [0x800, 'Insect'],
  [0x1000, 'Thunder'],
  [0x2000, 'Dragon'],
  [0x4000, 'Beast'],
  [0x8000, 'Beast-Warrior'],
  [0x10000, 'Dinosaur'],
  [0x20000, 'Fish'],
  [0x40000, 'Sea Serpent'],
  [0x80000, 'Reptile'],
  [0x100000, 'Psychic'],
  [0x200000, 'Divine-Beast'],
  [0x400000, 'Creator God'],
  [0x800000, 'Wyrm'],
  [0x1000000, 'Cyberse'],
  [0x2000000, 'Illusion'],
]);

export const LINK_MARKER_BITS: ReadonlyArray<readonly [number, LinkMarker]> = [
  [0x080, 'N'],
  [0x100, 'NE'],
  [0x020, 'E'],
  [0x004, 'SE'],
  [0x002, 'S'],
  [0x001, 'SW'],
  [0x008, 'W'],
  [0x040, 'NW'],
];
