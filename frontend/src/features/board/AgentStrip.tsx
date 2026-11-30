import { type Component, For, Show } from 'solid-js';
import { A } from '@solidjs/router';
import { RunState, type RunStateName } from '../../shared/ui';
import { RUN_STATE_LABEL } from '../../shared/ui/RunState';
import { filterOf, stateRank, totalRuns, type RunCounts, type RunFilter } from '../../shared/runWithAgent/cardRun';

/** The words for each state, as the board prints them next to a count: the one set of work words. */
const RUN_STATE_WORDS = RUN_STATE_LABEL;

/** What each state means, said once where its counter is: the same meaning on every surface. */
const STATE_NOTE: Partial<Record<RunStateName, string>> = {
  needs: 'The run asks you a question and waits for your answer.',
  review: 'The run finished and its work waits for you to look at it.',
  failed: 'The run ended badly.',
  notstarted: 'The run was turned away before the agent did anything, so it used nothing and changed nothing.',
};

// In the order the List's Work column and a board column rank runs, what needs a person first, the same
// order the Flow's Work counters read in.
const COUNTERS: Array<{ filter: Exclude<RunFilter, 'waiting'>; state: RunStateName }> = (
  [
    { filter: 'queued', state: 'queued' },
    { filter: 'running', state: 'running' },
    { filter: 'needs', state: 'needs' },
    { filter: 'review', state: 'review' },
    { filter: 'failed', state: 'failed' },
    { filter: 'notstarted', state: 'notstarted' },
  ] as const
)
  .map((entry) => ({ ...entry }))
  .sort((a, b) => stateRank(a.state) - stateRank(b.state));

/**
 * One row under the board title that counts the board's runs by state, one chip per state. Each
 * counter is a toggle that narrows the board to the cards in that state. Asking you and Ready for
 * review are accented while they are above zero, because they are what the person acts on. It opens
 * with how many things wait for a person in the project (the sidebar's count), against the project's
 * limit when it sets one. Hidden when the project has never run anything, nothing waits and it sets no limit.
 */
const AgentStrip: Component<{
  counts: RunCounts;
  active: ReadonlySet<RunFilter>;
  onToggle: (filter: RunFilter) => void;
  /** What waits for a person in this project: the same count as the sidebar's Waiting for you. */
  waiting: number;
  /** The project's Waiting for you page. */
  waitingHref: string;
  /** The most tasks the project lets wait for a person at once; absent or null when it sets none. */
  waitingMax?: number | null;
  /** Why auto-start has stopped starting tasks at that limit, in the API's own words. */
  pausedReason?: string | null;
}> = (props) => {
  const counter = (filter: RunFilter, count: () => number, label: string, state?: RunStateName, note?: string) => {
    const on = () => props.active.has(filter);
    // A counter at zero has nothing to narrow to, unless it is already narrowing the board.
    const unusable = () => count() === 0 && !on();
    const accented = filter === 'needs' || filter === 'review';
    return (
      <button
        type="button"
        aria-pressed={on()}
        disabled={unusable()}
        title={unusable() ? `No work under ${label}` : note}
        data-testid={`strip-${filter}`}
        onClick={() => props.onToggle(filter)}
        class="inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 text-small font-semibold focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
        style={{
          'background-color': on()
            ? 'var(--color-accent-soft)'
            : accented && count() > 0
              ? 'var(--run-needs-soft)'
              : 'var(--color-bg-subtle)',
          color: accented && count() > 0 ? 'var(--run-needs-ink)' : on() ? 'var(--color-accent-ink)' : 'var(--color-text-secondary)',
          'box-shadow': on()
            ? 'inset 0 0 0 2px var(--color-accent-line)'
            : accented && count() > 0
              ? 'inset 0 0 0 1px var(--run-needs-line)'
              : 'none',
        }}
      >
        <Show when={state}>
          {(s) => (
            <span aria-hidden="true" class="inline-flex">
              <RunState state={s()} size="dot" />
            </span>
          )}
        </Show>
        <span class="text-lead font-bold tabular-nums">{count()}</span>{' '}
        {label}
        <Show when={note}>
          <span class="sr-only">{`. ${note}`}</span>
        </Show>
      </button>
    );
  };

  return (
    <Show when={totalRuns(props.counts) > 0 || props.waitingMax != null || props.waiting > 0}>
      <div
        role="group"
        aria-label="Work in this project"
        data-testid="agent-strip"
        class="flex flex-wrap items-center gap-2"
        style={{ padding: '0 24px 16px' }}
      >
        <span class="text-small font-semibold" style={{ color: 'var(--color-text-secondary)' }} title="What the agents report for each task of this project. The column is its status, which only a person changes.">
          Work in this project
        </span>
        {/* What waits for a person comes first: it is the work in progress that no agent can move. It leads to the project's list of it. */}
        <Show
          when={props.waiting > 0}
          fallback={
            <span data-testid="strip-waiting-for-you" class="text-small font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
              {props.waitingMax == null ? 'Nothing waiting for you' : `0 of ${props.waitingMax} waiting for you`}
            </span>
          }
        >
          <A
            href={props.waitingHref}
            data-testid="strip-waiting-for-you"
            class="text-small font-semibold underline decoration-dotted underline-offset-4 hover:decoration-solid"
            style={{ color: 'var(--run-needs-ink)' }}
          >
            {`${props.waiting}${props.waitingMax != null ? ` of ${props.waitingMax}` : ''} waiting for you`}
          </A>
        </Show>
        <Show when={props.pausedReason}>
          {(reason) => (
            <span data-testid="strip-paused" class="text-small" style={{ color: 'var(--run-needs-ink)' }}>
              {reason()}
            </span>
          )}
        </Show>
        {/* Not started appears only once a run was turned away: five chips are the ones a person acts on. */}
        <For each={COUNTERS.filter((entry) => entry.state !== 'notstarted' || props.counts.notstarted > 0 || props.active.has('notstarted'))}>
          {(entry) => (
            counter(entry.filter, () => props.counts[entry.state], RUN_STATE_WORDS[entry.state], entry.state, STATE_NOTE[entry.state])
          )}
        </For>
      </div>
    </Show>
  );
};

/**
 * A column's runs as one stacked bar, a segment per state in proportion to its cards, with a legend
 * under it that names each state in words next to its icon, so the bar is never read by colour alone.
 * Each segment is a button that sets the same filter the strip does. The group's label spells the
 * bar out for a screen reader, so the legend is hidden from it.
 */
export const RunMiniBar: Component<{
  counts: RunCounts;
  active: ReadonlySet<RunFilter>;
  onToggle: (filter: RunFilter) => void;
}> = (props) => {
  const segments = () =>
    (Object.keys(RUN_STATE_WORDS) as RunStateName[])
      .filter((state) => props.counts[state] > 0)
      // The same order as the strip above the board: what needs a person first.
      .sort((a, b) => stateRank(a) - stateRank(b))
      .map((state) => ({ state, count: props.counts[state], filter: filterOf(state) }));
  const summary = () => segments().map((s) => `${s.count} ${RUN_STATE_WORDS[s.state].toLowerCase()}`).join(', ');

  return (
    <Show when={segments().length > 0}>
      <div
        role="group"
        aria-label={`Work in this column: ${summary()}`}
        data-testid="run-mini-bar"
        class="flex w-full items-stretch gap-px overflow-hidden rounded-pill"
        style={{ height: '6px' }}
      >
        <For each={segments()}>
          {(segment) => {
            const label = `${segment.count} ${RUN_STATE_WORDS[segment.state].toLowerCase()}`;
            const filter = segment.filter;
            return filter ? (
              <button
                type="button"
                aria-label={label}
                aria-pressed={props.active.has(filter)}
                title={label}
                onClick={(e) => { e.stopPropagation(); props.onToggle(filter); }}
                class="min-w-1 border-0 p-0 focus:outline-none focus-visible:ring-2"
                style={{
                  flex: `${segment.count} 1 0`,
                  cursor: 'pointer',
                  'background-color': `var(--run-${segment.state}-ink)`,
                  opacity: props.active.size > 0 && !props.active.has(filter) ? 0.4 : 1,
                }}
              />
            ) : (
              <span
                role="img"
                aria-label={label}
                title={label}
                class="min-w-1"
                style={{ flex: `${segment.count} 1 0`, 'background-color': `var(--run-${segment.state}-ink)` }}
              />
            );
          }}
        </For>
      </div>
      <ul
        aria-hidden="true"
        data-testid="run-mini-legend"
        class="m-0 mt-1 flex list-none flex-wrap items-center gap-x-2 gap-y-0.5 p-0 text-micro"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        <For each={segments()}>
          {(segment) => (
            <li class="inline-flex items-center gap-1 whitespace-nowrap">
              <RunState state={segment.state} size="dot" />
              <span class="tabular-nums">{segment.count}</span>
              {RUN_STATE_WORDS[segment.state]}
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
};

export default AgentStrip;
