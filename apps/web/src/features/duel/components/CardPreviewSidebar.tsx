import { formatCardStat, type Card } from '@ygo-gaia/deck-core';
import type { ChainLinkState, DuelLogEntry } from '@ygo-gaia/engine';
import { useState } from 'react';

import { CardArtwork, CardBack } from './CardArtwork.js';

export interface CardPreviewSidebarProps {
  readonly card: Card | undefined;
  readonly cardCode: number | null;
  readonly log: ReadonlyArray<DuelLogEntry>;
  readonly chain: ReadonlyArray<ChainLinkState>;
  readonly cardsById: ReadonlyMap<number, Card>;
}

/** EDOPro-style left sidebar with large card preview and Card Info / Duel Log tabs. */
export function CardPreviewSidebar({
  card,
  cardCode,
  log,
  chain,
  cardsById,
}: CardPreviewSidebarProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'log'>('info');

  const statBits: string[] = [];
  if (card) {
    if (card.attribute) statBits.push(card.attribute);
    if (card.race) statBits.push(card.race);
    if (card.level !== null) statBits.push(`Lv.${String(card.level)}`);
    if (card.rank !== null) statBits.push(`Rank ${String(card.rank)}`);
    if (card.linkRating !== null) statBits.push(`LINK-${String(card.linkRating)}`);
    if (card.atk !== null) {
      statBits.push(
        card.def !== null
          ? `ATK ${formatCardStat(card.atk)} / DEF ${formatCardStat(card.def)}`
          : `ATK ${formatCardStat(card.atk)}`,
      );
    }
  }

  return (
    <aside
      aria-label="Card Preview and Duel Log"
      className="flex flex-col gap-2 rounded-lg border border-cyan-500/30 bg-[#0b1022] p-2 text-slate-100 shadow-lg lg:h-full lg:min-h-0 lg:overflow-hidden"
    >
      <div className="mx-auto w-32 shrink-0 lg:w-36">
        {cardCode !== null ? (
          <CardArtwork card={card} code={cardCode} size="large" />
        ) : (
          <CardBack />
        )}
      </div>

      <div
        role="tablist"
        aria-label="Sidebar View"
        className="grid grid-cols-2 gap-1 rounded border border-cyan-500/30 bg-[#060914] p-0.5 text-xs"
      >
        <button
          id="tab-card-info"
          role="tab"
          type="button"
          aria-selected={activeTab === 'info'}
          aria-controls="panel-card-info"
          onClick={() => {
            setActiveTab('info');
          }}
          className={`rounded px-2 py-1 font-medium transition ${
            activeTab === 'info'
              ? 'bg-cyan-500/25 text-cyan-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Card Info
        </button>
        <button
          id="tab-duel-log"
          role="tab"
          type="button"
          aria-selected={activeTab === 'log'}
          aria-controls="panel-duel-log"
          onClick={() => {
            setActiveTab('log');
          }}
          className={`rounded px-2 py-1 font-medium transition ${
            activeTab === 'log'
              ? 'bg-cyan-500/25 text-cyan-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Duel Log ({log.length})
        </button>
      </div>

      {activeTab === 'info' ? (
        <div
          id="panel-card-info"
          role="tabpanel"
          aria-labelledby="tab-card-info"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded border border-cyan-500/20 bg-[#070b18] p-2.5 text-xs"
        >
          {card ? (
            <>
              <div>
                <h2 className="text-sm font-bold text-cyan-100">{card.name}</h2>
                <p className="mt-0.5 text-[11px] text-cyan-300/80">
                  {card.typeFlags.join(' / ') || card.frameType}
                </p>
                {statBits.length > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-amber-300">
                    {statBits.join(' · ')}
                  </p>
                )}
              </div>
              <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-300">
                {card.desc}
              </p>
            </>
          ) : (
            <p className="text-slate-400">
              Hover or select any card on the field or in your hand to inspect its artwork and
              effect text.
            </p>
          )}
        </div>
      ) : (
        <div
          id="panel-duel-log"
          role="tabpanel"
          aria-labelledby="tab-duel-log"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded border border-cyan-500/20 bg-[#070b18] p-2.5 text-xs"
        >
          <h2 className="text-xs font-semibold tracking-wide text-cyan-200 uppercase">Duel Log</h2>

          {chain.length > 0 && (
            <div className="rounded border border-amber-400/50 bg-amber-500/10 p-2">
              <p className="font-semibold text-amber-200">Active Chain</p>
              <ul className="mt-1 space-y-0.5 text-amber-100">
                {chain.map((link) => (
                  <li key={link.chainCount}>
                    CL{link.chainCount}:{' '}
                    {cardsById.get(link.code)?.name ?? `Card #${String(link.code)}`}
                    {link.resolving ? ' (Resolving)' : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {log.length === 0 ? (
            <p className="text-slate-400">No duel events yet.</p>
          ) : (
            <ol className="space-y-1">
              {[...log].reverse().map((entry) => (
                <li key={entry.id} className="border-b border-white/10 pb-1 text-slate-200">
                  <span className="font-mono text-[10px] text-cyan-400">
                    [T{entry.turn} {entry.phase}]
                  </span>{' '}
                  {entry.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </aside>
  );
}
