import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  decodeAttribute,
  decodeFormatLegality,
  decodeFrameType,
  decodeLevelFields,
  decodeLinkMarkers,
  decodeRace,
  decodeSetcodes,
  decodeStats,
  normalizeRawCard,
  type RawCdbRow,
} from './decode.js';

const FIXTURES_PATH = resolve(import.meta.dirname, '../../fixtures/raw-cards.json');
const RAW_FIXTURES = JSON.parse(readFileSync(FIXTURES_PATH, 'utf8')) as RawCdbRow[];

describe('BabelCDB decoders', () => {
  it('filters out Rush, Speed, Skill, and anime/custom cards while keeping TCG/OCG/prerelease', () => {
    const normalized = RAW_FIXTURES.map(normalizeRawCard).filter(
      (card): card is NonNullable<typeof card> => card !== null,
    );

    expect(RAW_FIXTURES.length).toBeGreaterThanOrEqual(50);
    expect(normalized).toHaveLength(RAW_FIXTURES.length - 4);
    expect(normalized.some((c) => c.name.includes('Rush Duel'))).toBe(false);
    expect(normalized.some((c) => c.name.includes('Speed Duel'))).toBe(false);
    expect(normalized.some((c) => c.name.includes('Skill Card'))).toBe(false);
    expect(normalized.some((c) => c.name.includes('Anime Custom'))).toBe(false);

    expect(decodeFormatLegality(1, 33)).toBe('ocg');
    expect(decodeFormatLegality(2, 33)).toBe('tcg');
    expect(decodeFormatLegality(3, 33)).toBe('tcg-ocg');
    expect(decodeFormatLegality(8, 33)).toBe('prerelease');
    expect(decodeFormatLegality(0, 33)).toBeNull();
  });

  it('decodes all frame types including pendulum variants and tokens', () => {
    const normalized = RAW_FIXTURES.map(normalizeRawCard).filter(
      (card): card is NonNullable<typeof card> => card !== null,
    );
    const frames = new Set(normalized.map((c) => c.frameType));

    expect(frames).toEqual(
      new Set([
        'normal',
        'effect',
        'ritual',
        'fusion',
        'synchro',
        'xyz',
        'link',
        'spell',
        'trap',
        'token',
        'pendulum-normal',
        'pendulum-effect',
        'pendulum-ritual',
        'pendulum-fusion',
        'pendulum-synchro',
        'pendulum-xyz',
      ]),
    );
    expect(decodeFrameType(0x4001)).toBe('token');
  });

  it('decodes ? stats as unknown and non-applicable stats as null', () => {
    expect(decodeStats(33, -2, -2)).toEqual({
      atk: 'unknown',
      def: 'unknown',
      linkMarkers: [],
    });
    expect(decodeStats(2, 0, 0)).toEqual({
      atk: null,
      def: null,
      linkMarkers: [],
    });
    expect(decodeStats(0x4000001, 1500, 0x005)).toEqual({
      atk: 1500,
      def: null,
      linkMarkers: ['SE', 'SW'],
    });
  });

  it('decodes Link markers, Pendulum scales, levels, ranks, and setcodes', () => {
    expect(decodeLinkMarkers(0x082)).toEqual(['N', 'S']);
    expect(decodeLevelFields(0x1000021, 0x04040007)).toEqual({
      level: 7,
      rank: null,
      linkRating: null,
      pendulumScale: 4,
    });
    expect(decodeLevelFields(0x800021, 4)).toEqual({
      level: null,
      rank: 4,
      linkRating: null,
      pendulumScale: null,
    });
    expect(decodeLevelFields(0x4000001, 3)).toEqual({
      level: null,
      rank: null,
      linkRating: 3,
      pendulumScale: null,
    });
    expect(decodeAttribute(16)).toBe('LIGHT');
    expect(decodeRace(8192)).toBe('Dragon');
    expect(decodeSetcodes(0x00dd0048)).toEqual([0x0048, 0x00dd]);
  });

  it('preserves monsterStats on Trap/Spell Monsters without polluting card.atk/def/level', () => {
    const holeutea = normalizeRawCard({
      id: 74577599,
      ot: 3,
      alias: 0,
      setcode: 8978570,
      type: 4,
      atk: 400,
      def: 2400,
      level: 4,
      race: 1024,
      attribute: 1,
      name: 'Traptrix Holeutea',
      desc: 'Trap Monster',
    });

    expect(holeutea).not.toBeNull();
    expect(holeutea?.frameType).toBe('trap');
    expect(holeutea?.atk).toBeNull();
    expect(holeutea?.def).toBeNull();
    expect(holeutea?.level).toBeNull();
    expect(holeutea?.monsterStats).toEqual({ level: 4, atk: 400, def: 2400 });

    const normalTrap = normalizeRawCard({
      id: 10045474,
      ot: 3,
      alias: 0,
      setcode: 0,
      type: 4,
      atk: 0,
      def: 0,
      level: 0,
      race: 0,
      attribute: 0,
      name: 'Infinite Impermanence',
      desc: 'Normal Trap',
    });
    expect(normalTrap?.monsterStats).toBeUndefined();
  });
});
