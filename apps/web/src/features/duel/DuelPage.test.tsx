import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { DuelPromptPanel } from './components/DuelPromptPanel.js';
import { DuelPage } from './DuelPage.js';

describe('DuelPage & DuelPromptPanel', () => {
  it('renders Solo Duel controls, mode toggle, and AGPL-3.0 notices', () => {
    render(
      <MemoryRouter>
        <DuelPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Solo Duel \(Engine\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Goldfish' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Dummy Opponent' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ygopro-core' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Project Ignis CardScripts' })).toBeInTheDocument();
  });

  it('renders nothing for idle prompts and opens a native dialog modal for decision prompts', () => {
    const calls: unknown[] = [];
    const { rerender } = render(
      <DuelPromptPanel
        cardsById={new Map()}
        onRespond={(c) => calls.push(c)}
        prompt={{
          kind: 'idle',
          player: 0,
          actions: {
            summonable: [{ code: 89631139, controller: 0, location: 2, sequence: 0 }],
            specialSummonable: [],
            repositionable: [],
            monsterSettable: [],
            spellSettable: [],
            activatable: [],
            canBattlePhase: true,
            canEndPhase: true,
            canShuffleHand: false,
          },
        }}
      />,
    );

    expect(screen.queryByRole('heading', { name: /Legal Actions/i })).not.toBeInTheDocument();

    rerender(
      <DuelPromptPanel
        cardsById={new Map()}
        onRespond={(c) => calls.push(c)}
        prompt={{
          kind: 'select_position',
          player: 0,
          code: 89631139,
          positionsMask: 0x05,
        }}
      />,
    );

    expect(
      screen.getByRole('heading', { name: /Choose Position for Card #89631139/i }),
    ).toBeInTheDocument();
    screen.getByRole('button', { name: /Face-up Attack/i }).click();
    expect(calls).toEqual([{ kind: 'select_position', position: 0x01 }]);
  });
});
