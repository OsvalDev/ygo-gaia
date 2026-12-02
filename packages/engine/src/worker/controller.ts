import { POS } from '../protocol/constants.js';
import type { EnginePrompt, PlayerResponseChoice } from '../protocol/types.js';
import type { SoloMode } from '../state/types.js';

function pickLowestBits(mask: number, count: number): number {
  let picked = 0;
  let remaining = count;
  for (let bit = 0; bit < 32 && remaining > 0; bit += 1) {
    const bitVal = 2 ** bit;
    if (Math.floor(mask / bitVal) % 2 === 1) {
      picked += bitVal;
      remaining -= 1;
    }
  }
  return picked;
}
export function computeAutoPassResponse(
  prompt: EnginePrompt,
  _mode: SoloMode,
): PlayerResponseChoice | null {
  if (prompt.player !== 1) {
    if (prompt.kind === 'chain' && prompt.chains.length === 0 && !prompt.forced) {
      return { kind: 'chain', index: null };
    }
    return null;
  }

  switch (prompt.kind) {
    case 'idle':
      return { kind: 'idle', action: 'to_ep' };
    case 'battle':
      return { kind: 'battle', action: 'to_ep' };
    case 'chain':
      return { kind: 'chain', index: prompt.forced ? 0 : null };
    case 'select_card':
      if (prompt.cancelable) {
        return { kind: 'select_card', indices: null };
      }
      return {
        kind: 'select_card',
        indices: Array.from({ length: prompt.min }, (_, idx) => idx),
      };
    case 'select_tribute':
      if (prompt.cancelable) {
        return { kind: 'select_tribute', indices: null };
      }
      return {
        kind: 'select_tribute',
        indices: Array.from({ length: prompt.min }, (_, idx) => idx),
      };
    case 'select_place':
      return {
        kind: 'select_place',
        places: [{ player: 1, location: 0x04, sequence: 0 }],
      };
    case 'select_position':
      return {
        kind: 'select_position',
        position:
          (prompt.positionsMask & POS.FACEUP_DEFENSE) !== 0
            ? POS.FACEUP_DEFENSE
            : POS.FACEUP_ATTACK,
      };
    case 'select_option':
      return { kind: 'select_option', index: 0 };
    case 'select_yesno':
      return { kind: 'select_yesno', yes: false };
    case 'select_effectyn':
      return { kind: 'select_effectyn', yes: false };
    case 'select_sum':
      return { kind: 'select_sum', indices: [0] };
    case 'select_unselect_card':
      return { kind: 'select_unselect_card', index: null };
    case 'sort_card':
      return { kind: 'sort_card', order: null };
    case 'select_counter': {
      let rem = prompt.count;
      const counts = prompt.cards.map((c) => {
        const take = Math.min(rem, c.available);
        rem -= take;
        return take;
      });
      return { kind: 'select_counter', counts };
    }
    case 'announce_race':
      return {
        kind: 'announce_race',
        raceMask: pickLowestBits(prompt.availableMask, prompt.count),
      };
    case 'announce_attrib':
      return {
        kind: 'announce_attrib',
        attribMask: pickLowestBits(prompt.availableMask, prompt.count),
      };
    case 'announce_number':
      return { kind: 'announce_number', index: 0 };
    case 'announce_card':
      return { kind: 'announce_card', code: 89631139 };
  }
}
