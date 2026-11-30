import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'solid-js';
import type { InboxNotification } from '../api/notifications';
import { FakeWebSocket, latest } from '../realtime/fakeWebSocket';
import { flush } from '../../test/flush';
import { useNotifications } from './notifications';
import { notificationHref, projectWaits, waitingChangeSetsOf, waitingCount, waitingCountOf, waitingRows } from './waiting';

const notice = (over: Partial<InboxNotification>): InboxNotification => ({
  id: 'n1',
  project_id: 'p1',
  kind: 'decision',
  level: 'needs_you',
  key: 'decision:d1',
  item_id: 'item-1',
  request_id: 'req-1',
  title: 'A run is asking a question',
  cause: 'agent',
  created_at: '2026-11-03T10:00:00Z',
  ...over,
});

describe('notificationHref', () => {
  it('goes to the item, on the run when it has one, and nowhere when it names no item', () => {
    expect(notificationHref(notice({ kind: 'run_failed', request_id: 'r 1' }))).toBe('/projects/p1/items/item-1?tab=execution&run=r%201');
    expect(notificationHref(notice({ kind: 'due_soon', request_id: null }))).toBe('/projects/p1/items/item-1');
    expect(notificationHref(notice({ item_id: null }))).toBeNull();
  });

  it('sends a fall in quality to the Agents\' work part of the Overview and a team memory to the team', () => {
    expect(notificationHref(notice({ kind: 'quality_trend', key: 'trend:p1:profile:Coder', item_id: null }))).toBe('/projects/p1/overview?part=agents');
    expect(
      notificationHref(notice({ kind: 'memory', key: 'memory:11111111-1111-1111-1111-111111111111:saas-dev:mem-1', item_id: null })),
    ).toBe('/agents#team-saas-dev');
  });

  it('sends a question asked in a thread to that thread, not to its hidden item', () => {
    expect(notificationHref(notice({ kind: 'decision', thread_id: 'th 1', item_id: 'anchor-1', request_id: 'r1' }))).toBe('/projects/p1/threads?open=th%201');
    expect(notificationHref(notice({ kind: 'decision', thread_id: null, request_id: 'r1' }))).toBe('/projects/p1/items/item-1?tab=execution&run=r1');
  });

  it('sends a change set to its project\'s Waiting for you, open on that change set', () => {
    expect(notificationHref(notice({ kind: 'change_set', key: 'change_set:cs-1', item_id: null, request_id: null }))).toBe(
      '/projects/p1/needs-you?open=cs-1',
    );
  });
});

describe('what waits for a person', () => {
  let stop: () => void;
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
  });
  afterEach(() => {
    stop?.();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function inbox(notifications: InboxNotification[]) {
    vi.spyOn(globalThis, 'fetch').mockImplementation((async () =>
      new Response(JSON.stringify({ open: notifications.length, notifications }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch);
    createRoot((d) => {
      stop = d;
      useNotifications();
    });
    latest().open();
    latest().emit({ open: notifications.length });
    for (let i = 0; i < 4; i += 1) await flush();
  }

  it('is the open needs-you notices of the inbox, oldest first: an update and a closed one are not counted', async () => {
    await inbox([
      notice({ id: 'b', created_at: '2026-11-03T11:00:00Z', kind: 'review', key: 'review:b' }),
      notice({ id: 'a', created_at: '2026-11-03T10:00:00Z' }),
      notice({ id: 'u', level: 'info', kind: 'run_finished', key: 'finished:u' }),
      notice({ id: 'c', resolved_at: '2026-11-03T12:00:00Z', key: 'decision:c' }),
    ]);
    expect(waitingRows().map((n) => n.id)).toEqual(['a', 'b']);
    expect(waitingCount()).toBe(2);
  });

  it('counts per project, the same rows the sidebar counts, and the change sets among them', async () => {
    await inbox([
      notice({ id: 'a' }),
      notice({ id: 'cs', kind: 'change_set', key: 'change_set:cs-1', item_id: null, request_id: null }),
      notice({ id: 'o', project_id: 'p2', key: 'decision:o' }),
    ]);
    expect(waitingCountOf('p1')).toBe(2);
    expect(waitingCountOf('p2')).toBe(1);
    expect(projectWaits('p1').map((n) => n.id)).toEqual(['a', 'cs']);
    expect(waitingChangeSetsOf('p1')).toBe(1);
    expect(waitingCount()).toBe(waitingCountOf('p1') + waitingCountOf('p2'));
  });
});
