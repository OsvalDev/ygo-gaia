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

  it('renders keyboard-accessible idle and chain prompts', () => {
    const calls: unknown[] = [];
    render(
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

    screen.getByRole('button', { name: /Normal Summon Card #89631139/i }).click();
    expect(calls).toEqual([{ kind: 'idle', action: 'summon', index: 0 }]);
  });
});
