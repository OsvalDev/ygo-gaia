import { render, screen } from '@testing-library/react';
import type { ValidationIssue } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { ValidationPanel } from './ValidationPanel.js';

describe('ValidationPanel', () => {
  it('summarizes errors without repeating a visible error label for each issue', () => {
    const issues: ValidationIssue[] = [
      {
        severity: 'error',
        code: 'copy-limit',
        cardIds: [1],
        messageKey: 'validation.copyLimit',
        params: { cardName: 'Example Card', count: 4, max: 3 },
      },
      {
        severity: 'error',
        code: 'limit-exceeded',
        cardIds: [1],
        messageKey: 'validation.limitExceeded',
        params: { cardName: 'Example Card', count: 4, status: 'unlimited', allowed: 3 },
      },
    ];

    render(
      <ValidationPanel
        result={{ valid: false, issues }}
        formatLabel="TCG"
        onHighlightCards={() => {}}
      />,
    );

    expect(screen.getByText('2 error(s), 0 warning(s).')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByText('[ERROR]')).not.toBeInTheDocument();
  });
});
