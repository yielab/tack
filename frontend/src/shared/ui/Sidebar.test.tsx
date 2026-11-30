import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import type { Resource } from 'solid-js';
import { MemoryRouter, Route, createMemoryHistory } from '@solidjs/router';
import { ProjectContext, type ProjectContextValue } from '../state/projectContext';
import Sidebar from './Sidebar';
import { applyNotificationMessage, closeInbox, inboxOpen } from '../state/notifications';
import { flush } from '../../test/flush';

const settle = async () => {
  for (let i = 0; i < 8; i += 1) await flush();
};

const projectValue: ProjectContextValue = {
  projectId: () => undefined,
  project: (() => null) as unknown as Resource<null>,
  workflow: () => undefined,
  vocabulary: () => ({}),
  refetch: () => {},
} as unknown as ProjectContextValue;

const disposers: Array<() => void> = [];

function mount(executions: unknown[]) {
  vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes('/executions') ? { protocol_version: 1, data: executions } : url.includes('/projects') ? [] : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <ProjectContext.Provider value={projectValue}>
        <MemoryRouter>
          <Route path="/" component={Sidebar} />
        </MemoryRouter>
      </ProjectContext.Provider>
    ),
    container,
  );
  disposers.push(() => {
    dispose();
    container.remove();
  });
  return container;
}

afterEach(() => {
  while (disposers.length) disposers.pop()!();
  vi.restoreAllMocks();
});

/** The sidebar inside project p1. */
function mountInProject() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL) => {
    const url = String(input);
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (url.includes('/executions')) return json({ protocol_version: 1, data: [] });
    if (url.includes('/change-sets')) return json([]);
    if (url.endsWith('/projects')) return json([{ id: 'p1', name: 'My SaaS' }, { id: 'p2', name: 'Other' }]);
    return json({});
  }) as typeof fetch);
  const history = createMemoryHistory();
  history.set({ value: '/projects/p1/board' });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <ProjectContext.Provider value={projectValue}>
        <MemoryRouter history={history}>
          <Route path="/projects/:id/board" component={Sidebar} />
        </MemoryRouter>
      </ProjectContext.Provider>
    ),
    container,
  );
  disposers.push(() => {
    dispose();
    container.remove();
  });
  return container;
}

const wait = (id: string, project: string, open: number, kind: 'decision' | 'run_failed' = 'decision') =>
  applyNotificationMessage({
    type: 'opened',
    id,
    project_id: project,
    kind,
    level: 'needs_you',
    key: `${kind}:${id}`,
    item_id: 'item-1',
    request_id: 'req-1',
    title: 'A run is asking a question',
    cause: 'agent',
    created_at: '2026-11-03T10:00:00Z',
    open,
  });

describe('Sidebar: Waiting for you', () => {
  afterEach(() => {
    for (const id of ['s1', 's2', 's3']) applyNotificationMessage({ type: 'closed', id, key: `decision:${id}`, open: 0 });
  });

  it('counts what waits in every project, the same number each project\'s entry adds up to', async () => {
    const c = mountInProject();
    await settle();
    wait('s1', 'p1', 1);
    wait('s2', 'p1', 2, 'run_failed');
    wait('s3', 'p2', 3);
    await flush();
    expect(c.querySelector('[data-testid="waiting-count"]')!.textContent).toBe('3');
    expect(c.querySelector('[data-testid="waiting-scope"]')!.textContent).toBe('In 2 projects');
    expect(c.querySelector('[data-testid="nav-count"]')!.textContent).toBe('2');
  });

  it('stays in the sidebar with a 0 when nothing waits', async () => {
    const c = mount([]);
    await settle();
    expect(c.textContent).toContain('Waiting for you');
    expect(c.querySelector('[data-testid="waiting-count"]')!.textContent).toBe('0');
    expect(c.querySelector<HTMLButtonElement>('#waiting-toggle')!.title).toContain('Nothing is waiting for you');
  });
});

describe('Sidebar: project destinations', () => {
  afterEach(() => {
    for (const id of ['w1', 'w2', 'w3']) applyNotificationMessage({ type: 'closed', id, key: `decision:${id}`, open: 0 });
  });

  const projectLinks = (c: HTMLElement) => {
    const nav = c.querySelector('nav')!;
    return [...nav.querySelectorAll('a')].filter((a) => a.getAttribute('href')?.startsWith('/projects/p1/'));
  };

  it('lists the nine destinations in order, Waiting for you first, at their own addresses', async () => {
    const c = mountInProject();
    await settle();
    expect(projectLinks(c).map((a) => [a.textContent?.replace(/\d+ waiting$/, ''), a.getAttribute('href')])).toEqual([
      ['Waiting for you', '/projects/p1/needs-you'],
      ['Board', '/projects/p1/board'],
      ['List', '/projects/p1/list'],
      ['Timeline', '/projects/p1/timeline'],
      ['Plan', '/projects/p1/sprint'],
      ['Orchestration', '/projects/p1/orchestration'],
      ['Threads', '/projects/p1/threads'],
      ['Overview', '/projects/p1/overview'],
      ['Project settings', '/projects/p1/settings'],
    ]);
  });

  it('has no disabled entry', async () => {
    const c = mountInProject();
    await settle();
    expect(c.querySelector('[aria-disabled="true"]')).toBeNull();
  });

  it('counts on the Waiting for you entry what waits in this project, and not what waits in another', async () => {
    const c = mountInProject();
    await settle();
    expect(c.querySelector('[data-testid="nav-count"]')).toBeNull();
    wait('w1', 'p1', 1);
    wait('w2', 'p1', 2, 'run_failed');
    wait('w3', 'p2', 3);
    await flush();
    const entry = projectLinks(c)[0];
    expect(entry.querySelector('[data-testid="nav-count"]')!.textContent).toBe('2');
    expect(entry.textContent).toContain('2 waiting');
    expect(projectLinks(c).slice(1).every((a) => a.querySelector('[data-testid="nav-count"]') === null)).toBe(true);
  });
});

describe('Sidebar: Inbox bell', () => {
  const notice = (id: string, open: number) =>
    applyNotificationMessage({
      type: 'opened',
      id,
      project_id: 'p1',
      kind: 'decision',
      level: 'needs_you',
      key: `decision:${id}`,
      item_id: 'item-1',
      request_id: 'req-1',
      title: 'A run is asking a question',
      cause: 'agent',
      created_at: '2026-11-03T10:00:00Z',
      open,
    });

  afterEach(() => {
    applyNotificationMessage({ type: 'closed', id: 'n1', key: 'decision:n1', open: 0 });
    closeInbox();
  });

  it('marks the bell with a dot for an update not read yet, never for what waits: that is counted once, under Waiting for you', async () => {
    const c = mount([]);
    await settle();
    const bell = c.querySelector<HTMLButtonElement>('[data-testid="inbox-bell"]')!;
    expect(c.querySelector('[data-testid="inbox-count"]')).toBeNull();
    expect(bell.getAttribute('aria-label')).toBe('Inbox');

    notice('n1', 1);
    await flush();
    expect(c.querySelector('[data-testid="inbox-count"]')).toBeNull();

    applyNotificationMessage({
      type: 'opened', id: 'u1', project_id: 'p1', kind: 'run_finished', level: 'info', key: 'finished:u1',
      item_id: null, request_id: null, title: 'Finished', cause: 'agent', created_at: '2026-11-03T10:00:00Z', open: 2,
    });
    await flush();
    expect(c.querySelector('[data-testid="inbox-count"]')).not.toBeNull();
    expect(bell.getAttribute('aria-label')).toBe('Inbox, 1 unread update');

    applyNotificationMessage({ type: 'read', id: 'u1', open: 1 });
    await flush();
    expect(c.querySelector('[data-testid="inbox-count"]')).toBeNull();
  });

  it('opens the inbox drawer', async () => {
    const c = mount([]);
    await settle();
    c.querySelector<HTMLButtonElement>('[data-testid="inbox-bell"]')!.click();
    expect(inboxOpen()).toBe(true);
  });
});
