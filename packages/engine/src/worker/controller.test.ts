import { describe, expect, it } from 'vitest';

import { LOCATION, POS } from '../protocol/constants.js';
import type { EnginePrompt } from '../protocol/types.js';

import { computeAutoPassResponse } from './controller.js';

describe('computeAutoPassResponse', () => {
  it('returns null for player 0 prompts except empty optional chain windows', () => {
    const p0Prompt: EnginePrompt = {
      kind: 'select_yesno',
      player: 0,
      descriptionId: 1,
    };
    expect(computeAutoPassResponse(p0Prompt, 'goldfish')).toBeNull();

    expect(
      computeAutoPassResponse(
        { kind: 'chain', player: 0, specCount: 0, forced: false, chains: [] },
        'goldfish',
      ),
    ).toEqual({ kind: 'chain', index: null });

    expect(
      computeAutoPassResponse(
        { kind: 'chain', player: 0, specCount: 0, forced: true, chains: [] },
        'goldfish',
      ),
    ).toBeNull();

    expect(
      computeAutoPassResponse(
        {
          kind: 'chain',
          player: 0,
          specCount: 0,
          forced: false,
          chains: [
            {
              effectType: 0,
              code: 55144522,
              controller: 0,
              location: LOCATION.SZONE,
              sequence: 0,
              subSequence: 0,
              descriptionId: 0,
            },
          ],
        },
        'goldfish',
      ),
    ).toBeNull();
  });

  it('auto-passes opponent prompts in goldfish and dummy modes', () => {
    expect(
      computeAutoPassResponse(
        {
          kind: 'idle',
          player: 1,
          actions: {
            summonable: [],
            specialSummonable: [],
            repositionable: [],
            monsterSettable: [],
            spellSettable: [],
            activatable: [],
            canBattlePhase: false,
            canEndPhase: true,
            canShuffleHand: false,
          },
        },
        'goldfish',
      ),
    ).toEqual({ kind: 'idle', action: 'to_ep' });

    expect(
      computeAutoPassResponse(
        { kind: 'chain', player: 1, specCount: 0, forced: false, chains: [] },
        'dummy',
      ),
    ).toEqual({ kind: 'chain', index: null });

    expect(
      computeAutoPassResponse(
        {
          kind: 'select_position',
          player: 1,
          code: 100,
          positionsMask: POS.FACEUP_ATTACK | POS.FACEUP_DEFENSE,
        },
        'dummy',
      ),
    ).toEqual({ kind: 'select_position', position: POS.FACEUP_DEFENSE });

    expect(
      computeAutoPassResponse(
        {
          kind: 'select_card',
          player: 1,
          cancelable: false,
          min: 1,
          max: 1,
          candidates: [
            { code: 1, controller: 1, location: LOCATION.HAND, sequence: 0, subSequence: 0 },
          ],
        },
        'dummy',
      ),
    ).toEqual({ kind: 'select_card', indices: [0] });
  });
});
