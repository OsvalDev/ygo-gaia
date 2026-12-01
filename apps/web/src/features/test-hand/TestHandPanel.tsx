import {
  createMulberry32,
  drawHand,
  drawNextCard,
  getDrawCount,
  normalizeSeed,
  redrawHand,
  type Card,
  type Deck,
  type HandState,
  type ProbabilityGroup,
  type TurnOrder,
} from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { BatchHistogram } from './components/BatchHistogram.js';
import { GroupEditor } from './components/GroupEditor.js';
import { HandView } from './components/HandView.js';
import { ProbabilityPanel } from './components/ProbabilityPanel.js';

export interface TestHandPanelProps {
  deck: Deck;
  cardIndex: ReadonlyMap<number, Card>;
  onUpdateGroups: (groups: ProbabilityGroup[]) => Promise<void> | void;
  onAnnounce: (message: string) => void;
}

function createInitialHand(
  mainDeck: ReadonlyArray<number>,
  turnOrder: TurnOrder,
  seedInput?: number | string,
): HandState {
  const seed = normalizeSeed(seedInput);
  return drawHand(mainDeck, turnOrder, createMulberry32(seed), seed);
}

/** Lazy-loaded Test Hand & Probability calculator panel integrated inside Deck Editor. */
export function TestHandPanel({ deck, cardIndex, onUpdateGroups, onAnnounce }: TestHandPanelProps) {
  const [turnOrder, setTurnOrder] = useState<TurnOrder>('first');
  const [handState, setHandState] = useState<HandState>(() =>
    createInitialHand(deck.main, 'first', 1),
  );

  const groups = deck.probabilityGroups ?? [];
  const drawCount = getDrawCount(turnOrder);

  const handleTurnOrderChange = (next: TurnOrder) => {
    setTurnOrder(next);
    const nextHand = drawHand(deck.main, next, createMulberry32(handState.seed), handState.seed);
    setHandState(nextHand);
    onAnnounce(`Switched to ${next === 'first' ? 'Going 1st (5 cards)' : 'Going 2nd (6 cards)'}.`);
  };

  const handleRedraw = (seedInput?: string) => {
    const nextSeed =
      seedInput !== undefined
        ? normalizeSeed(seedInput)
        : normalizeSeed(Date.now() ^ handState.seed);
    const nextHand = redrawHand(
      { ...handState, turnOrder },
      deck.main,
      createMulberry32(nextSeed),
      nextSeed,
    );
    setHandState(nextHand);
    onAnnounce(`Drew ${String(nextHand.hand.length)} cards with seed ${String(nextSeed)}.`);
  };

  const handleDrawNext = () => {
    const nextHand = drawNextCard(handState);
    if (nextHand === handState) {
      return;
    }
    setHandState(nextHand);
    onAnnounce(`Drew next card (${String(nextHand.hand.length)} in hand).`);
  };

  return (
    <div className="space-y-4">
      <HandView
        key={`${deck.id}-${String(handState.seed)}-${turnOrder}`}
        handState={handState}
        cardIndex={cardIndex}
        format={deck.format}
        turnOrder={turnOrder}
        onTurnOrderChange={handleTurnOrderChange}
        onRedraw={handleRedraw}
        onDrawNext={handleDrawNext}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <GroupEditor
          mainDeck={deck.main}
          cardIndex={cardIndex}
          groups={groups}
          onUpdateGroups={(next) => {
            void onUpdateGroups(next);
          }}
        />

        <div className="space-y-4">
          <ProbabilityPanel
            mainDeck={deck.main}
            groups={groups}
            drawCount={drawCount}
            seed={handState.seed}
          />
          <BatchHistogram
            mainDeck={deck.main}
            groups={groups}
            drawCount={drawCount}
            seed={handState.seed}
          />
        </div>
      </div>
    </div>
  );
}
