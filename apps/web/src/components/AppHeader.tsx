import { type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router';

interface AppHeaderProps {
  readonly children?: ReactNode;
  readonly isDesktop: boolean;
  readonly mobileMenuOpen?: boolean;
  readonly onMobileMenuOpenChange?: (open: boolean) => void;
  readonly status?: ReactNode;
  readonly title?: string;
}

const NAVIGATION_ITEMS = [
  { to: '/deck', label: 'Deck Builder' },
  { to: '/cards', label: 'Card Explorer' },
  { to: '/duel', label: 'Solo Duel' },
  { to: '/audit', label: 'Catalog Audit' },
] as const;

function AppNavigation({ mobile = false }: { readonly mobile?: boolean }) {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label={mobile ? 'Mobile primary' : 'Primary'}
      className={mobile ? 'deck-header-mobile-nav' : 'deck-header-nav'}
    >
      {NAVIGATION_ITEMS.map(({ to, label }) => (
        <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function AppHeader({
  children,
  isDesktop,
  mobileMenuOpen,
  onMobileMenuOpenChange,
  status,
  title,
}: AppHeaderProps) {
  const [internalMobileMenuOpen, setInternalMobileMenuOpen] = useState(false);
  const isMenuOpen = mobileMenuOpen ?? internalMobileMenuOpen;
  const hasMenuContent = children !== undefined && children !== null;

  return (
    <header className="deck-editor-header">
      {title !== undefined ? <h1 className="sr-only">{title}</h1> : null}
      <Link to="/" className="deck-editor-brand">
        YGO Gaia
      </Link>
      <AppNavigation />
      {hasMenuContent || !isDesktop ? (
        <details
          className="deck-header-menu"
          open={isDesktop || isMenuOpen}
          onToggle={(event) => {
            if (!isDesktop) {
              const nextOpen = event.currentTarget.open;
              if (onMobileMenuOpenChange !== undefined) {
                onMobileMenuOpenChange(nextOpen);
              } else {
                setInternalMobileMenuOpen(nextOpen);
              }
            }
          }}
        >
          <summary className="deck-header-menu-toggle">Menu</summary>
          <div className="deck-header-menu-content">
            {!isDesktop ? <AppNavigation mobile /> : null}
            {children}
          </div>
        </details>
      ) : null}
      {status}
    </header>
  );
}
