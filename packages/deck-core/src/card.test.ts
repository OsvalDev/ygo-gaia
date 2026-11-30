import { describe, expect, it } from 'vitest';

import {
  formatCardStat,
  isExtraDeckFrame,
  isPendulumFrame,
  isUnknownStat,
  type FrameType,
} from './card.js';

describe('card helpers', () => {
  it('identifies unknown stats', () => {
    expect(isUnknownStat('unknown')).toBe(true);
    expect(isUnknownStat(2500)).toBe(false);
    expect(isUnknownStat(null)).toBe(false);
  });

  it('formats card stats for display', () => {
    expect(formatCardStat('unknown')).toBe('?');
    expect(formatCardStat(null)).toBe('—');
    expect(formatCardStat(0)).toBe('0');
    expect(formatCardStat(3000)).toBe('3000');
  });

  it('classifies Extra Deck frames', () => {
    const extraFrames: FrameType[] = [
      'fusion',
      'synchro',
      'xyz',
      'link',
      'pendulum-fusion',
      'pendulum-synchro',
      'pendulum-xyz',
    ];
    for (const frame of extraFrames) {
      expect(isExtraDeckFrame(frame)).toBe(true);
    }

    const mainFrames: FrameType[] = [
      'normal',
      'effect',
      'ritual',
      'spell',
      'trap',
      'token',
      'pendulum-normal',
      'pendulum-effect',
      'pendulum-ritual',
    ];
    for (const frame of mainFrames) {
      expect(isExtraDeckFrame(frame)).toBe(false);
    }
  });

  it('classifies Pendulum frames', () => {
    const pendulumFrames: FrameType[] = [
      'pendulum-normal',
      'pendulum-effect',
      'pendulum-ritual',
      'pendulum-fusion',
      'pendulum-synchro',
      'pendulum-xyz',
    ];
    for (const frame of pendulumFrames) {
      expect(isPendulumFrame(frame)).toBe(true);
    }

    expect(isPendulumFrame('effect')).toBe(false);
    expect(isPendulumFrame('link')).toBe(false);
  });
});
