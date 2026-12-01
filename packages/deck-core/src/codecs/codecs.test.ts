import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { Card } from '../card.js';
import { isErr, isOk } from '../result.js';

import { MAX_CARDS_PER_ZONE, MAX_DECK_INPUT_BYTES } from './common.js';
import { analyzeImportedPasscodes, decodeShareFragment, encodeShareFragment } from './shareUrl.js';
import { parseYdk, serializeYdk } from './ydk.js';
import { parseYdke, serializeYdke } from './ydke.js';

const passcodeArb = fc.integer({ min: 1, max: 0xffff_ffff });
const zoneArb = fc.array(passcodeArb, { minLength: 0, maxLength: MAX_CARDS_PER_ZONE });
const deckListsArb = fc.record({
  main: zoneArb,
  extra: zoneArb,
  side: zoneArb,
});

describe('deck import/export codecs', () => {
  it('AC-1.1 & AC-1.2: parses YDK with BOM, CRLF, comments, blank lines, and sections in order', () => {
    const ydk = [
      '\uFEFF#created by YGO Gaia',
      '#comment line',
      '',
      '#main',
      '46986414',
      '89631139',
      '',
      '#extra',
      '23995346',
      '!side',
      '55144522',
    ].join('\r\n');

    const res = parseYdk(ydk);
    expect(isOk(res)).toBe(true);
    if (!isOk(res)) return;
    expect(res.value).toEqual({
      main: [46986414, 89631139],
      extra: [23995346],
      side: [55144522],
    });
  });

  it('AC-2.1: decodes ydke:// base64 little-endian uint32 arrays', () => {
    const sample = {
      main: [46986414, 89631139],
      extra: [23995346],
      side: [55144522],
    };
    const encoded = serializeYdke(sample);
    expect(encoded.startsWith('ydke://')).toBe(true);

    const decoded = parseYdke(encoded);
    expect(isOk(decoded) && decoded.value).toEqual(sample);
  });

  it('AC-3.1 & NFR-001: fast-check round-trip for YDK and YDKE and never-throws on arbitrary input', () => {
    fc.assert(
      fc.property(deckListsArb, (lists) => {
        const ydkRes = parseYdk(serializeYdk(lists));
        expect(isOk(ydkRes) && ydkRes.value).toEqual(lists);

        const ydkeRes = parseYdke(serializeYdke(lists));
        expect(isOk(ydkeRes) && ydkeRes.value).toEqual(lists);
      }),
      { numRuns: 50 },
    );

    fc.assert(
      fc.property(fc.string(), (arbitrary) => {
        const r1 = parseYdk(arbitrary);
        const r2 = parseYdke(arbitrary);
        expect(typeof r1.ok).toBe('boolean');
        expect(typeof r2.ok).toBe('boolean');
      }),
      { numRuns: 100 },
    );
  });

  it('AC-4.1: preserves unknown passcodes and reports them in ImportReport', () => {
    const index = new Map<number, Card>([
      [
        46986414,
        {
          id: 46986414,
          alias: null,
          name: 'Dark Magician',
          desc: '',
          typeFlags: ['Monster'],
          frameType: 'normal',
          isToken: false,
          formatLegality: 'tcg-ocg',
          attribute: 'DARK',
          race: 'Spellcaster',
          level: 7,
          rank: null,
          linkRating: null,
          linkMarkers: [],
          pendulumScale: null,
          atk: 2500,
          def: 2100,
          archetypes: [],
          banlist: { tcg: 'unlimited', ocg: 'unlimited' },
          image: { small: null, large: null, cropped: null },
        },
      ],
    ]);

    const report = analyzeImportedPasscodes(
      { main: [46986414, 99999999, 99999999], extra: [], side: [88888888] },
      index,
    );
    expect(report.unknownPasscodes).toEqual([99999999, 88888888]);
  });

  it('AC-5.1 & AC-5.2: rejects malformed YDK/YDKE, out-of-range passcodes, zone limits, and > 256 KB', () => {
    expect(isErr(parseYdk('#main\nabc'))).toBe(true);
    expect(isErr(parseYdk('#main\n0'))).toBe(true);
    expect(isErr(parseYdk('no header'))).toBe(true);
    expect(isErr(parseYdk('46986414'))).toBe(true);
    expect(isErr(parseYdk(`#main\n${'1\n'.repeat(201)}`))).toBe(true);
    expect(isErr(parseYdk('x'.repeat(MAX_DECK_INPUT_BYTES + 1)))).toBe(true);

    expect(isErr(parseYdke('http://invalid'))).toBe(true);
    expect(isErr(parseYdke('ydke://abc!def!'))).toBe(true);
    expect(isErr(parseYdke('ydke://***!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://A*AA!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://AA*A!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://AAA*!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://AA=A!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://AA==!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://AAAA!!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://!AA==!!'))).toBe(true);
    expect(isErr(parseYdke('ydke://!!AA==!'))).toBe(true);
    expect(isErr(parseYdke(`ydke://${'AQAAAA=='.repeat(0)}!${'AQAA'.repeat(201)}!!`))).toBe(true);
    expect(isErr(parseYdke(`ydke://${'A'.repeat(MAX_DECK_INPUT_BYTES + 1)}`))).toBe(true);

    expect(
      isOk(
        decodeShareFragment(
          'deck=' + encodeShareFragment({ main: [1], extra: [], side: [] }).slice(6),
        ),
      ),
    ).toBe(true);
  });

  it('AC-6.1 & FR-006: encodes and decodes safe URL fragments without unencoded ! or +', () => {
    const sample = { main: [46986414, 89631139], extra: [23995346], side: [] };
    const fragment = encodeShareFragment(sample);
    expect(fragment.startsWith('#deck=')).toBe(true);
    expect(fragment.includes('!')).toBe(false);

    const decoded = decodeShareFragment(fragment);
    expect(isOk(decoded) && decoded.value).toEqual(sample);

    expect(isErr(decodeShareFragment('#other=1'))).toBe(true);
    expect(isErr(decodeShareFragment('#deck=%E0%A4%A'))).toBe(true);
  });
});
