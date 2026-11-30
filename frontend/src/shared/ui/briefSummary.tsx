import { Show, type Component } from 'solid-js';
import { FiAlertTriangle } from 'solid-icons/fi';
import type { BriefSummary, Item, ItemWithBrief } from '../../shared/types';
import Badge from '../../shared/ui/Badge';

/** What the item routes say about a task's brief, when the item came from them (an item made on the
 *  screen before the board answered has none yet). */
export const briefOf = (item: Item | ItemWithBrief): BriefSummary | null => ('brief_summary' in item ? item.brief_summary : null);

/** The reason a task cannot be verified yet, as the API gave it. */
export const notReadyOf = (item: Item): string | null => briefOf(item)?.not_ready || null;

/** Whether any item of the list carries a brief summary at all. */
export const listsBriefs = (items: readonly Item[]): boolean => items.some((item) => briefOf(item) != null);

/**
 * "Not ready: <reason>": a warning in amber text, never a fill, and never a block on running the task. The compact
 * form, on a card among many, is a quiet outlined chip: most new tasks have no check yet, and a column of amber would
 * drown what waits for a person. The full form, where a run is decided (the item, the run dialog), stays amber.
 */
export const NotReadyLine: Component<{ reason: string; class?: string; compact?: boolean }> = (props) => (
  <Show
    when={!props.compact}
    fallback={
      <p
        data-testid="not-ready"
        title={`Not ready: ${props.reason}`}
        class={`m-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption font-medium ${props.class ?? ''}`}
        style={{ color: 'var(--color-text-secondary)', 'box-shadow': 'inset 0 0 0 1px var(--color-border-medium)' }}
      >
        <FiAlertTriangle size={11} aria-hidden="true" class="flex-none" style={{ color: 'var(--color-warning-600)' }} />
        <span>Not ready<span class="sr-only">: {props.reason}</span></span>
      </p>
    }
  >
  <p
    data-testid="not-ready"
    class={`m-0 inline-flex min-w-0 items-start gap-1.5 text-small font-semibold ${props.class ?? ''}`}
    style={{ color: 'var(--color-warning-700)', 'overflow-wrap': 'anywhere' }}
  >
    <FiAlertTriangle size={13} aria-hidden="true" class="mt-0.5 flex-none" />
    <span class="min-w-0">Not ready: {props.reason}</span>
  </p>
  </Show>
);

/** "Risk: high" beside the type, only for a risk a person should weigh (medium or high). */
export const RiskChip: Component<{ item: Item }> = (props) => {
  const risk = () => {
    const level = briefOf(props.item)?.risk;
    return level === 'medium' || level === 'high' ? level : null;
  };
  return (
    <Show when={risk()}>
      {(level) => (
        <span data-testid="risk-chip">
          <Badge tone={level() === 'high' ? 'warning' : 'neutral'}>Risk: {level()}</Badge>
        </span>
      )}
    </Show>
  );
};
