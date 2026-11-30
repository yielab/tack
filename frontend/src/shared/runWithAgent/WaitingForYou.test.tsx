import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createRoot } from 'solid-js';
import { render } from 'solid-js/web';
import { MemoryRouter, Route } from '@solidjs/router';
import type { Project } from '../types';
import type { InboxNotification } from '../api/notifications';
import { decisionTokenStore } from '../execution';
import { FakeWebSocket, latest } from '../realtime/fakeWebSocket';
import { useNotifications } from '../state/notifications';
import { closeWaiting } from '../state/waiting';
import { flush } from '../../test/flush';
import WaitingForYou, { WaitingBadge } from './WaitingForYou';

const disposers: Array<() => void> = [];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const projects = [
  { id: 'p1', name: 'My SaaS' },
  { id: 'p2', name: 'Docs site' },
] as unknown as Project[];

const notice = (id: string, over: Partial<InboxNotification> = {}): InboxNotification => ({
  id,
  project_id: 'p1',
  kind: 'decision',
  level: 'needs_you',
  key: `decision:${id}`,
  item_id: `item-${id}`,
  request_id: `req-${id}`,
  title: `Title ${id}`,
  cause: 'agent',
  created_at: minutesAgo(5),
  read_at: null,
  resolved_at: null,
  ...over,
});

/** The inbox as the server gives it, then the live socket opened on it. */
function mount(notifications: InboxNotification[], opts: { sidebar?: boolean } = {}) {
  vi.spyOn(globalThis, 'fetch').mockImplementation((async (_input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify({ open: notifications.length, notifications }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch);
  createRoot((d) => {
    disposers.push(d);
    useNotifications();
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <MemoryRouter>
        <Route
          path="/"
          component={() => (
            <>
              <WaitingBadge />
              {opts.sidebar === false ? null : <WaitingForYou projects={projects} onNavigate={() => {}} />}
            </>
          )}
        />
      </MemoryRouter>
    ),
    container,
  );
  disposers.push(() => {
    dispose();
    container.remove();
  });
  latest().open();
  latest().emit({ open: notifications.length });
  return container;
}

async function settle() {
  for (let i = 0; i < 6; i += 1) await flush();
}

const toggle = (c: HTMLElement) => c.querySelector<HTMLButtonElement>('#waiting-toggle')!;
const badge = (c: HTMLElement) => c.querySelector<HTMLButtonElement>('[data-testid="waiting-badge"]')!;
const count = (c: HTMLElement) => c.querySelector('[data-testid="waiting-count"]')!.textContent;
const rowsOf = (c: HTMLElement, group: string) => [...c.querySelectorAll(`[data-testid="waiting-group-${group}"] [data-testid="waiting-row"]`)];

beforeEach(() => {
  FakeWebSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeWebSocket);
  decisionTokenStore.set(null);
});

afterEach(() => {
  closeWaiting();
  while (disposers.length) disposers.pop()!();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  decisionTokenStore.set(null);
});

describe('Waiting for you', () => {
  it('stays when nothing waits, reads 0, and says what it means on hover and to a screen reader', async () => {
    const c = mount([]);
    await settle();
    expect(count(c)).toBe('0');
    expect(toggle(c).title).toMatch(/^Nothing is waiting for you\. Questions an agent is waiting for you to answer/);
    expect(toggle(c).textContent).toContain('Nothing is waiting for you');
    expect(c.querySelector('[data-testid="waiting-scope"]')).toBeNull();
    toggle(c).click();
    await flush();
    expect(c.querySelector('[data-testid="waiting-empty"]')!.textContent).toBe('Nothing is waiting for you.');
  });

  it('counts only what waits: an update to read is not counted', async () => {
    const c = mount([notice('a'), notice('u', { level: 'info', kind: 'run_finished', key: 'finished:u' })]);
    await settle();
    expect(count(c)).toBe('1');
  });

  it('groups a question, a run to review, a failure and a change set, each with its title, project, age and one action', async () => {
    const c = mount([
      notice('q'),
      notice('r', { kind: 'review', key: 'review:r' }),
      notice('f', { kind: 'run_failed', key: 'failed:f' }),
      notice('cs', { kind: 'change_set', key: 'change_set:cs-1', item_id: null, request_id: null, title: 'An agent proposes 2 changes' }),
      notice('m', { kind: 'memory', key: 'memory:p1:saas-dev:m1', item_id: null, request_id: null, title: 'A team learnt something' }),
    ]);
    await settle();
    expect(count(c)).toBe('5');
    toggle(c).click();
    await flush();

    const groups = [...c.querySelectorAll('[data-testid^="waiting-group-"]')].map((g) => g.querySelector('h3')!.textContent);
    expect(groups).toEqual(['Questions to answer', 'Ready for review', 'Failed', 'Changes to apply', 'Other']);

    const [question] = rowsOf(c, 'decision');
    expect(question.textContent).toContain('Title q');
    expect(question.textContent).toContain('My SaaS · ');
    const answer = question.querySelector('a')!;
    expect(answer.textContent).toBe('Answer');
    expect(answer.getAttribute('href')).toBe('/projects/p1/items/item-q?tab=execution&run=req-q');

    expect(rowsOf(c, 'review')[0].querySelector('a')!.textContent).toBe('Review');
    expect(rowsOf(c, 'run_failed')[0].querySelector('a')!.textContent).toBe('See why');
    const change = rowsOf(c, 'change_set')[0].querySelector('a')!;
    expect(change.textContent).toBe('Review the changes');
    expect(change.getAttribute('href')).toBe('/projects/p1/needs-you?open=cs-1');
    expect(rowsOf(c, 'other')[0].querySelector('a')!.getAttribute('href')).toBe('/agents#team-saas-dev');
  });

  it('says under its name which project it comes from, and lists the projects when there are several', async () => {
    const one = mount([notice('a'), notice('b', { key: 'decision:b' })]);
    await settle();
    expect(one.querySelector('[data-testid="waiting-scope"]')!.textContent).toBe('In My SaaS');
    toggle(one).click();
    await flush();
    expect(one.querySelector('[data-testid="waiting-projects"]')).toBeNull();
    closeWaiting();
    while (disposers.length) disposers.pop()!();

    const two = mount([notice('a'), notice('b', { project_id: 'p2', key: 'decision:b' })]);
    await settle();
    expect(two.querySelector('[data-testid="waiting-scope"]')!.textContent).toBe('In 2 projects');
    toggle(two).click();
    await flush();
    const links = [...two.querySelectorAll('[data-testid="waiting-projects"] a')];
    expect(links.map((a) => [a.getAttribute('href'), a.textContent])).toEqual([
      ['/projects/p1/needs-you', 'My SaaS1'],
      ['/projects/p2/needs-you', 'Docs site1'],
    ]);
  });

  it('the top bar badge shows the same count, announces it, and is for the narrow layout only', async () => {
    const c = mount([notice('a'), notice('b', { key: 'decision:b' })], { sidebar: false });
    await settle();
    expect(badge(c).textContent).toBe('2');
    expect(badge(c).getAttribute('aria-label')).toBe('2 things are waiting for you');
    expect(badge(c).classList.contains('lg:hidden')).toBe(true);
  });

  it('pressing the badge opens the list', async () => {
    const c = mount([notice('a')]);
    await settle();
    expect(c.querySelector('#waiting-panel')).toBeNull();
    badge(c).click();
    await flush();
    expect(c.querySelector('#waiting-panel')).not.toBeNull();
    expect(toggle(c).getAttribute('aria-expanded')).toBe('true');
  });

  it('asks for the decision token once: in the list while a question waits, and not again after it is given', async () => {
    const c = mount([notice('q')]);
    await settle();
    toggle(c).click();
    await flush();

    const field = c.querySelector<HTMLInputElement>('input[type="password"]')!;
    expect(field).not.toBeNull();
    field.value = 's3cret';
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    [...c.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click();
    await flush();

    expect(decisionTokenStore.get()).toBe('s3cret');
    expect(c.querySelector('input[type="password"]')).toBeNull();
    // Kept for the session only: nothing about the token reaches localStorage.
    expect(Object.keys(localStorage).some((k) => localStorage.getItem(k) === 's3cret')).toBe(false);
  });

  it('asks for no token when no question waits', async () => {
    const c = mount([notice('r', { kind: 'review', key: 'review:r' })]);
    await settle();
    toggle(c).click();
    await flush();
    expect(c.querySelector('input[type="password"]')).toBeNull();
  });
});
