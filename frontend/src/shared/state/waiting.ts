import { createSignal } from 'solid-js';
import type { InboxNotification } from '../api/notifications';
import { openRows } from './notifications';

// Everything that waits on a person is one thing with one name, "Waiting for you", and one source: the
// server's inbox, whose open needs-you notices are a question to answer, a run to review, a failure, a
// change set to apply, a team's memory or a fall in quality. The sidebar, the top bar, a project's
// Waiting for you page and the board all count from here, so they never disagree.

/** The kinds in the order the list groups them; any other kind is listed last, under "Other". */
export const WAITING_KINDS: ReadonlyArray<{ kind: string; label: string }> = [
  { kind: 'decision', label: 'Questions to answer' },
  { kind: 'review', label: 'Ready for review' },
  { kind: 'run_failed', label: 'Failed' },
  { kind: 'change_set', label: 'Changes to apply' },
];

/** Every open notice that waits for a person, oldest first. */
export const waitingRows = (): InboxNotification[] =>
  openRows()
    .filter((n) => n.level === 'needs_you')
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

/** How many things wait for a person, in every project. */
export const waitingCount = (): number => waitingRows().length;

/** What waits for a person in one project, oldest first. */
export const projectWaits = (projectId: string): InboxNotification[] => waitingRows().filter((n) => n.project_id === projectId);

/** How many things wait for a person in one project: the count beside its Waiting for you. */
export const waitingCountOf = (projectId: string): number => projectWaits(projectId).length;

/** How many change sets wait in one project. */
export const waitingChangeSetsOf = (projectId: string): number => projectWaits(projectId).filter((n) => n.kind === 'change_set').length;

/** The id of the change set a `change_set` notice is about. */
export const changeSetIdOf = (n: InboxNotification): string => n.key.slice('change_set:'.length);

/**
 * Where a notification leads: a question asked in a thread to that thread, a change set to its project's Waiting for you, a team's
 * memory to the team's sheet, a fall in quality to the Agents' work part of the project's Overview, anything else to its item (on the
 * run, when it is about one).
 */
export function notificationHref(n: InboxNotification): string | null {
  if (n.kind === 'memory') {
    // memory:<project>:<team>:<entry>
    const team = n.key.split(':').slice(2, -1).join(':');
    return `/agents#team-${encodeURIComponent(team)}`;
  }
  if (n.kind === 'quality_trend') return `/projects/${n.project_id}/overview?part=agents`;
  if (n.thread_id) return `/projects/${n.project_id}/threads?open=${encodeURIComponent(n.thread_id)}`;
  if (n.kind === 'change_set') return `/projects/${n.project_id}/needs-you?open=${encodeURIComponent(changeSetIdOf(n))}`;
  if (!n.item_id) return null;
  const query = n.request_id ? `?tab=execution&run=${encodeURIComponent(n.request_id)}` : '';
  return `/projects/${n.project_id}/items/${n.item_id}${query}`;
}

const [open, setOpen] = createSignal(false);
const [sidebarAsks, setSidebarAsks] = createSignal(0);

export const waitingOpen = open;
/** Counts up each time something outside the sidebar asks it to show itself (the narrow layout hides it). */
export const sidebarRequests = sidebarAsks;

export const openWaiting = (): void => {
  setOpen(true);
};
export const closeWaiting = (): void => {
  setOpen(false);
};

/** Open the list and ask the sidebar to come into view. */
export function revealWaiting(): void {
  setOpen(true);
  setSidebarAsks((n) => n + 1);
}
