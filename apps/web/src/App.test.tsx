import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { App } from './App.js';
import { AppShell } from './components/AppShell.js';

describe('App', () => {
  it('renders accessible landmarks, skip link, and home heading', async () => {
    render(<App />);

    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: 'Primary' });
    expect(navigation).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'YGO Gaia' })).toHaveAttribute('href', '/');
    expect(within(navigation).queryByRole('link', { name: 'Home' })).not.toBeInTheDocument();
    expect(within(navigation).getByRole('link', { name: 'Deck Builder' })).toHaveAttribute(
      'href',
      '/deck',
    );
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: /ygo gaia/i })).toBeInTheDocument();
  });

  it('does not duplicate the deck header when the URL ends with a slash', () => {
    render(
      <MemoryRouter initialEntries={['/deck/']}>
        <AppShell>
          <div>Deck route</div>
        </AppShell>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('p-0');
  });
});
