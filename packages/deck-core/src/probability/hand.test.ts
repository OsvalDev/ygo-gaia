import { describe, expect, it } from 'vitest';

import { drawHand, drawNextCard, getDrawCount, redrawHand } from './hand.js';
import { createMulberry32 } from './prng.js';

function makeDeck(size: number): number[] {
  return Array.from({ length: size }, (_, i) => 1000 + i);
}

describe('hand drawing', () => {
  it('draws 5 cards going first and 6 going second without replacement (AC-1.1)', () => {
    const deck = makeDeck(40);
    const first = drawHand(deck, 'first', createMulberry32(7), 7);
    const second = drawHand(deck, 'second', createMulberry32(7), 7);

    expect(getDrawCount('first')).toBe(5);
    expect(getDrawCount('second')).toBe(6);
    expect(first.hand).toHaveLength(5);
    expect(first.remaining).toHaveLength(35);
    expect(second.hand).toHaveLength(6);
    expect(second.remaining).toHaveLength(34);

    // Every drawn + remaining card accounts for the exact multiset of the deck
    expect([...first.hand, ...first.remaining].sort((a, b) => a - b)).toEqual(deck);
    expect(new Set(first.hand).size).toBe(5);
  });

  it('produces identical hands for identical seeds (AC-1.2)', () => {
    const deck = [89631139, 89631139, 89631139, ...makeDeck(37)];
    const handA = drawHand(deck, 'first', createMulberry32(999), 999);
    const handB = drawHand(deck, 'first', createMulberry32(999), 999);

    expect(handA).toEqual(handB);
  });

  it('redraws with all cards returned to deck and draws next card sequentially (AC-2.1)', () => {
    const deck = makeDeck(7);
    const initial = drawHand(deck, 'first', createMulberry32(10), 10);
    expect(initial.hand).toHaveLength(5);
    expect(initial.remaining).toHaveLength(2);

    const sixth = drawNextCard(initial);
    expect(sixth.hand).toHaveLength(6);
    expect(sixth.remaining).toHaveLength(1);
    expect(sixth.hand[5]).toBe(initial.remaining[0]);

    const seventh = drawNextCard(sixth);
    expect(seventh.hand).toHaveLength(7);
    expect(seventh.remaining).toHaveLength(0);

    // No-op when remaining is empty
    expect(drawNextCard(seventh)).toBe(seventh);

    // Redraw returns all cards to the deck and draws fresh 5
    const redrawn = redrawHand(seventh, deck, createMulberry32(20), 20);
    expect(redrawn.hand).toHaveLength(5);
    expect(redrawn.remaining).toHaveLength(2);
    expect([...redrawn.hand, ...redrawn.remaining].sort((a, b) => a - b)).toEqual(deck);
  });

  it('handles decks smaller than the opening hand size and default seed', () => {
    const tiny = [1, 2, 3];
    const hand = drawHand(tiny, 'second', createMulberry32(5), 5);
    expect(hand.hand).toHaveLength(3);
    expect(hand.remaining).toHaveLength(0);

    const defaultSeedHand = drawHand(tiny, 'first', createMulberry32(1));
    expect(defaultSeedHand.hand).toHaveLength(3);
  });
});
