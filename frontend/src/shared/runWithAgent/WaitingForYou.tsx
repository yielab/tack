import { A } from '@solidjs/router';
import { type Component, For, Show } from 'solid-js';
import type { Project } from '../types';
import type { InboxNotification } from '../api/notifications';
import { RunState, type RunStateName } from '../ui';
import { IconChevronDown, IconComment } from '../ui/icons';
import {
  WAITING_KINDS,
  closeWaiting,
  notificationHref,
  openWaiting,
  revealWaiting,
  waitingCount,
  waitingOpen,
  waitingRows,
} from '../state/waiting';
import { readNotification } from '../state/notifications';
import { sessionDecisionToken } from '../state/decisionSession';
import DecisionTokenField from './DecisionTokenField';
import { relativeTimeFromIso } from './shared';
import { wordsOf } from '../state/waitWords';

/** The sentence the count stands for, read aloud and shown on hover. */
function waitingSentence(count: number): string {
  if (count === 0) return 'Nothing is waiting for you';
  return count === 1 ? '1 thing is waiting for you' : `${count} things are waiting for you`;
}

const MEANING =
  'Questions an agent is waiting for you to answer, runs ready for your review, runs that failed, and changes an agent proposed for you to apply, in every project.';

/** The run state a kind of wait is drawn with, so a row's dot matches the board's chip. */
const STATE_OF: Record<string, RunStateName> = { decision: 'needs', review: 'review', run_failed: 'failed' };

/** The groups that have rows, in the order WAITING_KINDS lists them, then every other kind under "Other". */
const groups = (): Array<{ id: string; label: string; rows: InboxNotification[] }> => {
  const all = waitingRows();
  const known = new Set(WAITING_KINDS.map((k) => k.kind));
  return [
    ...WAITING_KINDS.map((k) => ({ id: k.kind, label: k.label, rows: all.filter((n) => n.kind === k.kind) })),
    { id: 'other', label: 'Other', rows: all.filter((n) => !known.has(n.kind)) },
  ].filter((g) => g.rows.length > 0);
};

const countStyle = (count: number) => ({
  'min-width': '1.25rem',
  padding: '0 6px',
  'border-radius': 'var(--radius-sm)',
  'text-align': 'center' as const,
  'font-size': 'var(--text-caption)',
  'font-weight': 700,
  // The same amber as "Asking you" on the board: one thing that waits on a person has one colour.
  background: count > 0 ? 'var(--run-needs-soft)' : 'var(--color-bg-app)',
  color: count > 0 ? 'var(--run-needs-ink)' : 'var(--color-text-secondary)',
  'box-shadow': count > 0 ? 'inset 0 0 0 1px var(--run-needs-line)' : 'none',
});

const headingStyle = {
  padding: '6px 6px 2px',
  'font-size': 'var(--text-micro)',
  'font-weight': 700,
  'letter-spacing': '.12em',
  'text-transform': 'uppercase' as const,
  color: 'var(--color-text-tertiary)',
  'border-top': '1px solid var(--color-border-light)',
};

const Row: Component<{ n: InboxNotification; project: string | undefined; onNavigate: () => void }> = (p) => {
  const words = () => wordsOf(p.n.kind);
  const href = () => notificationHref(p.n);
  const follow = () => {
    if (!p.n.read_at) void readNotification(p.n.id);
    p.onNavigate();
  };
  return (
    <li data-testid="waiting-row" data-group={p.n.kind} style={{ display: 'flex', gap: '8px', padding: '6px 4px', 'min-width': 0 }}>
      <span style={{ 'padding-top': '1px' }}>
        <RunState state={STATE_OF[p.n.kind] ?? 'needs'} size="dot" />
      </span>
      <div style={{ flex: 1, 'min-width': 0 }}>
        <p
          title={p.n.title}
          style={{ 'font-size': 'var(--text-small)', 'font-weight': 600, color: 'var(--color-text-primary)', 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' }}
        >
          {p.n.title}
        </p>
        <p style={{ 'font-size': 'var(--text-caption)', color: 'var(--color-text-tertiary)', 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' }}>
          {p.project ? `${p.project} · ` : ''}
          {relativeTimeFromIso(p.n.created_at)}
        </p>
        <Show when={href()}>
          <A
            href={href()!}
            onClick={follow}
            aria-label={`${words().action}: ${p.n.title}`}
            style={{
              display: 'inline-block',
              'margin-top': '4px',
              padding: '2px 10px',
              'border-radius': 'var(--radius-md)',
              'font-size': 'var(--text-caption)',
              'font-weight': 600,
              background: 'var(--color-accent-soft)',
              color: 'var(--color-accent-ink)',
            }}
          >
            {words().action}
          </A>
        </Show>
      </div>
    </li>
  );
};

/**
 * The sidebar's list of everything that waits on a person, in every project, grouped by what it asks, each row with its one action.
 * It stays in the sidebar when nothing waits, as a 0. Its count is the one the top bar, each project's Waiting for you and the page
 * title show.
 */
const WaitingForYou: Component<{ projects: Project[] | undefined; onNavigate: () => void }> = (p) => {
  const nameOf = (id: string | null | undefined) => (id ? p.projects?.find((x) => x.id === id)?.name : undefined);
  const hasQuestions = () => waitingRows().some((n) => n.kind === 'decision');
  const toggle = () => (waitingOpen() ? closeWaiting() : openWaiting());
  // The projects that have something waiting, each with the link to its Waiting for you.
  const withWaits = () => {
    const counts = new Map<string, number>();
    for (const n of waitingRows()) if (n.project_id) counts.set(n.project_id, (counts.get(n.project_id) ?? 0) + 1);
    return [...counts].map(([id, count]) => ({ id, count, name: nameOf(id) ?? 'Project' }));
  };
  // Which projects it comes from, under the label: the sidebar shows one project, this counts them all.
  const scopeLine = () => {
    const where = withWaits();
    if (where.length === 0) return '';
    return where.length === 1 ? `In ${where[0].name}` : `In ${where.length} projects`;
  };

  return (
    <div data-testid="waiting-for-you" style={{ 'margin-bottom': '2px' }}>
      <button
        id="waiting-toggle"
        type="button"
        onClick={toggle}
        aria-expanded={waitingOpen()}
        aria-controls="waiting-panel"
        title={`${waitingSentence(waitingCount())}. ${MEANING}`}
        style={{
          width: '100%',
          display: 'flex',
          'align-items': 'center',
          gap: '10px',
          padding: '7px 12px',
          'border-radius': 'var(--radius-md)',
          border: 'none',
          cursor: 'pointer',
          'font-family': 'inherit',
          'font-size': 'var(--text-lead)',
          'font-weight': 500,
          background: 'transparent',
          color: 'var(--color-text-primary)',
        }}
      >
        <IconComment size={16} />
        <span style={{ flex: 1, 'text-align': 'left', 'min-width': 0 }}>
          Waiting for you
          <Show when={scopeLine()}>
            <span
              data-testid="waiting-scope"
              style={{ display: 'block', 'font-size': 'var(--text-micro)', 'font-weight': 400, 'line-height': 1.3, color: 'var(--color-text-secondary)' }}
            >
              {scopeLine()}
            </span>
          </Show>
        </span>
        <span data-testid="waiting-count" aria-hidden="true" style={countStyle(waitingCount())}>
          {waitingCount()}
        </span>
        <span class="sr-only">{waitingSentence(waitingCount())}</span>
        <span style={{ display: 'flex', transform: waitingOpen() ? 'rotate(180deg)' : 'none', color: 'var(--color-text-tertiary)' }}>
          <IconChevronDown size={13} />
        </span>
      </button>

      <Show when={waitingOpen()}>
        <div id="waiting-panel" role="region" aria-label="Waiting for you" style={{ padding: '2px 6px 8px', 'min-width': 0 }}>
          <Show when={waitingCount() === 0}>
            <p data-testid="waiting-empty" style={{ padding: '4px 6px', 'font-size': 'var(--text-caption)', color: 'var(--color-text-secondary)' }}>
              {waitingSentence(0)}.
            </p>
          </Show>
          <Show when={hasQuestions() && sessionDecisionToken() === null}>
            <div style={{ padding: '4px 6px 8px' }}>
              <DecisionTokenField />
            </div>
          </Show>
          <For each={groups()}>
            {(group) => (
              <section aria-label={group.label} data-testid={`waiting-group-${group.id}`}>
                <h3 style={headingStyle}>{group.label}</h3>
                <ul>
                  <For each={group.rows}>{(n) => <Row n={n} project={nameOf(n.project_id)} onNavigate={p.onNavigate} />}</For>
                </ul>
              </section>
            )}
          </For>
          <Show when={withWaits().length > 1}>
            <section aria-label="Waiting for you, by project" data-testid="waiting-projects">
              <h3 style={headingStyle}>By project</h3>
              <ul>
                <For each={withWaits()}>
                  {(w) => (
                    <li>
                      <A
                        href={`/projects/${w.id}/needs-you`}
                        onClick={p.onNavigate}
                        style={{ display: 'flex', gap: '8px', padding: '4px 4px', 'font-size': 'var(--text-small)', color: 'var(--color-accent-ink)' }}
                      >
                        <span style={{ flex: 1, 'min-width': 0, overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' }}>{w.name}</span>
                        <span style={{ color: 'var(--color-text-secondary)' }}>{w.count}</span>
                      </A>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          </Show>
        </div>
      </Show>
    </div>
  );
};

/**
 * The badge's accessible name. Its visible text is the count, so the name begins with it
 * (WCAG 2.5.3 Label in Name) — the sentence alone says "Nothing" where the screen shows "0".
 */
const badgeLabel = (count: number): string => (count === 0 ? `0: ${waitingSentence(0)}` : waitingSentence(count));

/** The top bar's indicator on a narrow screen, where the sidebar is hidden: the same count, and a press brings the list into view. */
export const WaitingBadge: Component = () => {
  const reveal = () => {
    revealWaiting();
    setTimeout(() => document.getElementById('waiting-toggle')?.focus(), 0);
  };
  return (
    <button
      type="button"
      data-testid="waiting-badge"
      onClick={reveal}
      aria-label={badgeLabel(waitingCount())}
      title={`${waitingSentence(waitingCount())}. ${MEANING}`}
      class="inline-flex items-center gap-1.5 lg:hidden"
      style={{
        padding: '5px 10px',
        'border-radius': 'var(--radius-md)',
        cursor: 'pointer',
        border: '1px solid var(--color-border-light)',
        background: 'transparent',
        color: 'var(--color-text-secondary)',
      }}
    >
      <IconComment size={15} />
      <span aria-hidden="true" style={countStyle(waitingCount())}>
        {waitingCount()}
      </span>
    </button>
  );
};

export default WaitingForYou;
