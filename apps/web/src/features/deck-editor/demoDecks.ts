import type { Deck } from '@ygo-gaia/deck-core';

export interface DemoDeckTemplate {
  key: string;
  name: string;
  description: string;
  createDeck: (id: string, now?: string) => Deck;
}

export const DEMO_DECK_TEMPLATES: ReadonlyArray<DemoDeckTemplate> = [
  {
    key: 'blue-eyes-chaos',
    name: 'Blue-Eyes Chaos (Demo)',
    description: '40 Main · 4 Extra · 3 Side — TCG legal starter built from catalog cards',
    createDeck: (id, now = new Date().toISOString()) => ({
      id,
      name: 'Blue-Eyes Chaos (Demo)',
      format: 'tcg',
      createdAt: now,
      updatedAt: now,
      main: [
        89631139, 89631139, 89631139, 89631140, 89631140, 89631140, 5405694, 5405694, 14558127,
        14558127, 14558127, 97268402, 97268402, 97268402, 27204311, 27204311, 99000002, 99000002,
        21082832, 21082832, 21082832, 168917, 168917, 168917, 5318639, 5318639, 5318639, 14087893,
        14087893, 24224830, 24224830, 83764718, 18144506, 53129443, 10045474, 10045474, 10045474,
        41420027, 41420027, 41420027,
      ],
      extra: [23995346, 38517737, 29301450, 1861629],
      side: [27204311, 14087893, 44095762],
    }),
  },
  {
    key: 'pendulum-staples',
    name: 'Pendulum & Staples (Demo)',
    description: '40 Main · 5 Extra · 3 Side — Pendulum + Synchro/Xyz/Link showcase',
    createDeck: (id, now = new Date().toISOString()) => ({
      id,
      name: 'Pendulum & Staples (Demo)',
      format: 'tcg',
      createdAt: now,
      updatedAt: now,
      main: [
        16178681, 16178681, 16178681, 63519819, 63519819, 63519819, 49469105, 49469105, 91932350,
        91932350, 91932350, 14558127, 14558127, 14558127, 97268402, 97268402, 27204311, 27204311,
        74677422, 74677422, 5318639, 5318639, 5318639, 14087893, 14087893, 14087893, 24224830,
        24224830, 53129443, 53129443, 18144506, 83764718, 40619825, 40619825, 10045474, 10045474,
        10045474, 44095762, 44095762, 41420027,
      ],
      extra: [27813661, 86238081, 92015800, 44508094, 84013237],
      side: [97268402, 27204311, 41420027],
    }),
  },
];
