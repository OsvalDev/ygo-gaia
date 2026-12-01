import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import type { BoardCardInstance, Card, DeckFormat } from '@ygo-gaia/deck-core';

import { CardTileVisual } from '../../../components/CardTile.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export interface BoardCardProps {
  instance: BoardCardInstance;
  card: Card | undefined;
  format: DeckFormat;
  isSelected: boolean;
  onSelect: (instanceId: string) => void;
  compact?: boolean;
}

/** Draggable and keyboard-selectable card instance on the Sandbox board. */
export function BoardCard({
  instance,
  card,
  format,
  isSelected,
  onSelect,
  compact = false,
}: BoardCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `sb-card:${instance.instanceId}`,
    data: { instanceId: instance.instanceId },
  });

  const label = instance.isToken
    ? (instance.tokenSpec?.name ?? 'Token')
    : instance.orientation === 'face-down'
      ? `Face-down card (${card?.name ?? `#${String(instance.cardId)}`})`
      : (card?.name ?? `Unknown #${String(instance.cardId)}`);

  const counterTotal = Object.values(instance.counters).reduce((sum, val) => sum + val, 0);
  const smallImage = card?.image.small;
  const imageUrl =
    !instance.isToken && smallImage !== null && smallImage !== undefined
      ? resolveAssetUrl(smallImage)
      : null;

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex flex-col items-center rounded border p-1 transition ${
        isSelected
          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
          : 'border-[var(--border)] bg-[var(--surface)]'
      } ${isDragging ? 'z-30 opacity-60' : ''}`}
    >
      <button
        type="button"
        onClick={() => {
          onSelect(instance.instanceId);
        }}
        {...attributes}
        {...listeners}
        aria-pressed={isSelected}
        aria-label={`${label}, ${instance.position}, ${instance.orientation}${
          instance.xyzMaterials.length > 0
            ? `, ${String(instance.xyzMaterials.length)} Xyz materials`
            : ''
        }${counterTotal > 0 ? `, ${String(counterTotal)} counters` : ''}`}
        className={`w-full cursor-grab text-left active:cursor-grabbing ${
          compact ? 'max-w-[68px]' : 'max-w-[82px]'
        }`}
      >
        <div
          className={`transition-transform duration-150 ${
            instance.position === 'defense' ? 'rotate-90 scale-90' : ''
          }`}
        >
          {instance.isToken ? (
            <div className="flex aspect-[59/86] w-full flex-col justify-between rounded border border-amber-500/60 bg-amber-500/15 p-1 text-[9px] leading-tight">
              <span className="truncate font-semibold">{instance.tokenSpec?.name ?? 'Token'}</span>
              <span className="text-[8px] text-[var(--text-muted)]">
                Lv {String(instance.tokenSpec?.level ?? 1)} · {String(instance.tokenSpec?.atk ?? 0)}
                /{String(instance.tokenSpec?.def ?? 0)}
              </span>
            </div>
          ) : instance.orientation === 'face-down' ? (
            <div className="flex aspect-[59/86] w-full items-center justify-center rounded border border-amber-700/70 bg-amber-950/80 text-[9px] font-semibold text-amber-200">
              Face-Down
            </div>
          ) : (
            <CardTileVisual
              cardId={instance.cardId}
              card={card}
              format={format}
              imageUrl={imageUrl}
              showTitle={false}
            />
          )}
        </div>
      </button>

      <div className="mt-1 flex w-full items-center justify-between gap-1 text-[9px]">
        <span className="truncate font-medium" title={label}>
          {instance.isToken
            ? (instance.tokenSpec?.name ?? 'Token')
            : instance.orientation === 'face-down'
              ? 'Set'
              : (card?.name ?? `#${String(instance.cardId)}`)}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          {instance.xyzMaterials.length > 0 ? (
            <span
              className="rounded bg-indigo-700 px-1 text-[8px] font-bold text-white"
              title={`${String(instance.xyzMaterials.length)} Xyz materials`}
            >
              X{String(instance.xyzMaterials.length)}
            </span>
          ) : null}
          {counterTotal > 0 ? (
            <span
              className="rounded bg-emerald-800 px-1 text-[8px] font-bold text-white"
              title={`${String(counterTotal)} counters`}
            >
              C{String(counterTotal)}
            </span>
          ) : null}
          {instance.note.trim().length > 0 ? (
            <span
              className="rounded bg-amber-800 px-1 text-[8px] font-bold text-white"
              title={instance.note}
            >
              N
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
