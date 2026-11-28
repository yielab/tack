import { createSignal, createResource, createMemo, createEffect, onCleanup, For, Show } from 'solid-js';
import { ForById } from '../../shared/ui/ForById';
import { useParams, useSearchParams } from '@solidjs/router';
import { api } from '../../shared/api';
import { toast } from '../../shared/ui/toast';
import { Button, Field, FieldShell, Badge, Modal, EmptyState, Card } from '../../shared/ui';
import { IconSprint } from '../../shared/ui/icons';
import { useProject } from '../../shared/state/projectContext';
import { useProjectItems } from '../../shared/state/projectItemsContext';
import { useExecutionStore } from '../../shared/state/executionContext';
import { cardRun, newestRunByItem, type CardRun } from '../../shared/runWithAgent/cardRun';
import { NotReadyLine, RiskChip, notReadyOf } from '../../shared/ui/briefSummary';
import { useVocab } from '../../shared/vocab/useVocab';
import { priorityColor } from '../../shared/ui/PriorityDot';
import type { Sprint, Item } from '../../shared/types';
import { ancestorsOf, treeRows } from '../../shared/tree';

// ── Types ──────────────────────────────────────────────────────────────────

type DropZone = 'backlog' | string; // 'backlog' or sprintId

// ── Helpers ────────────────────────────────────────────────────────────────

const PRIORITY_ORDER = ['critical', 'high', 'medium', 'low', 'none'];

function sortByPriority(items: Item[]) {
  return [...items].sort(
    (a, b) =>
      PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority),
  );
}

const STATUS_TONE = {
  planning: 'warning',
  active: 'success',
  review: 'primary',
  closed: 'neutral',
} as const;

/** The median minutes a decision took, in words: "14 min", or "under 1 min" for a quick one. */
const minutesWords = (minutes: number) => (minutes < 1 ? 'under 1 min' : `${Math.round(minutes)} min`);

function formatDate(d?: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Component ──────────────────────────────────────────────────────────────

export default function Sprints() {
  const params = useParams();
  const projectId = params.id!;
  const [, setSearchParams] = useSearchParams();

  const { project } = useProject();
  const { t } = useVocab();

  const [sprints, { refetch: refetchSprints }] = createResource(() =>
    api.sprints.list(projectId),
  );
  const { items, refetch: refetchItems } = useProjectItems();
  const executions = useExecutionStore();
  const [factory] = createResource(() => api.metrics.factoryMetrics(projectId).catch(() => null));

  // Each item's newest run, from the store the cards already watch: a sprint counts the ones that wait for a person.
  const newestRuns = createMemo(() => {
    const summaries = [];
    for (const record of executions.requests().values()) if (record.summary) summaries.push(record.summary);
    return newestRunByItem(summaries);
  });
  const runOf = (item: Item): CardRun | undefined => cardRun(newestRuns().get(item.id), item.needs_review === true);

  // The rows watch the runs of what is planned, so a sprint counts what waits for a person.
  const watched = new Map<string, () => void>();
  createEffect(() => {
    const ids = new Set((items() ?? []).filter((i) => i.node === 'work' && i.sprint_id).map((i) => i.id));
    for (const [id, unwatch] of watched) if (!ids.has(id)) { unwatch(); watched.delete(id); }
    for (const id of ids) if (!watched.has(id)) watched.set(id, executions.watchItem(id));
  });
  onCleanup(() => { for (const unwatch of watched.values()) unwatch(); watched.clear(); });

  // Sprint form
  const [showModal, setShowModal] = createSignal(false);
  const [editingSprint, setEditingSprint] = createSignal<Sprint | null>(null);
  const [formName, setFormName] = createSignal('');
  const [formGoal, setFormGoal] = createSignal('');
  const [formStart, setFormStart] = createSignal('');
  const [formEnd, setFormEnd] = createSignal('');
  const [saving, setSaving] = createSignal(false);

  // Drag state
  const [dragOverZone, setDragOverZone] = createSignal<DropZone | null>(null);

  // ── Sprint helpers ─────────────────────────────────────────────────────

  const activeSprints = createMemo(() =>
    (sprints() ?? []).filter(s => s.status !== 'closed'),
  );

  // A sprint holds work: a group is planned through its items, so it is never a card here.
  const work = createMemo(() => (items() ?? []).filter(i => i.node === 'work'));
  const itemsById = createMemo(() => new Map((items() ?? []).map(i => [i.id, i])));

  const backlogItems = createMemo(() =>
    sortByPriority(work().filter(i => !i.sprint_id)),
  );

  const itemsForSprint = (sprintId: string) =>
    sortByPriority(work().filter(i => i.sprint_id === sprintId));

  const hasGroups = createMemo(() => (items() ?? []).some(i => i.node === 'group'));

  // The backlog under the group each piece of work sits in, in the tree's order, then the work with no group.
  const backlogSections = createMemo(() => {
    const byId = itemsById();
    const groupOf = (item: Item) => ancestorsOf(item, byId).reverse().find(a => a.node === 'group');
    const inGroup = new Map<string, Item[]>();
    const loose: Item[] = [];
    for (const item of backlogItems()) {
      const group = groupOf(item);
      if (!group) { loose.push(item); continue; }
      inGroup.set(group.id, [...(inGroup.get(group.id) ?? []), item]);
    }
    const groups = treeRows((items() ?? []).filter(i => i.node === 'group'))
      .map(({ item }) => item)
      .filter(group => inGroup.has(group.id))
      .map(group => ({ group, items: inGroup.get(group.id)! }));
    return { groups, loose };
  });

  /** What a sprint will ask of a person: its tasks that wait for one, and how long a decision has taken. */
  const sprintDecisions = (sprintId: string) => {
    const waiting = itemsForSprint(sprintId).filter((item) => {
      const state = runOf(item)?.state;
      return state === 'needs' || state === 'review' || state === 'failed';
    }).length;
    const median = factory()?.human_minutes_by_sprint
      ?.find((row) => row.sprint_id === sprintId)?.minutes.median_minutes;
    return { waiting, median: median ?? null };
  };

  const sprintStats = (sprintId: string) => {
    const its = itemsForSprint(sprintId);
    const total = its.length;
    const done = its.filter(i => {
      const s = project()?.workflow?.statuses?.find(ws => ws.name === i.status);
      return s?.category === 'done';
    }).length;
    const totalPts = its.reduce((n, i) => n + (i.estimate ?? 0), 0);
    const donePts  = its
      .filter(i => {
        const s = project()?.workflow?.statuses?.find(ws => ws.name === i.status);
        return s?.category === 'done';
      })
      .reduce((n, i) => n + (i.estimate ?? 0), 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, totalPts, donePts, pct };
  };

  // ── Sprint CRUD ────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingSprint(null);
    setFormName('');
    setFormGoal('');
    setFormStart('');
    setFormEnd('');
    setShowModal(true);
  };

  const openEdit = (s: Sprint) => {
    setEditingSprint(s);
    setFormName(s.name);
    setFormGoal(s.goal ?? '');
    setFormStart(s.start_date ? s.start_date.split('T')[0] : '');
    setFormEnd(s.end_date ? s.end_date.split('T')[0] : '');
    setShowModal(true);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!formName().trim()) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      const body = {
        name: formName().trim(),
        goal: formGoal().trim() || undefined,
        start_date: formStart() || undefined,
        end_date: formEnd() || undefined,
      };
      if (editingSprint()) {
        await api.sprints.update(editingSprint()!.id, body);
        toast.success(`${t('sprint')} updated`);
      } else {
        await api.sprints.create(projectId, body);
        toast.success(`${t('sprint')} created`);
      }
      setShowModal(false);
      await refetchSprints();
    } catch {
      toast.error(`Failed to save ${t('sprint').toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (sprintId: string, status: string) => {
    try {
      await api.sprints.setStatus(sprintId, status);
      toast.success(`${t('sprint')} ${status}`);
      await refetchSprints();
    } catch {
      toast.error(`Failed to update ${t('sprint').toLowerCase()}`);
    }
  };

  // ── Drag-and-drop ──────────────────────────────────────────────────────

  const handleDragStart = (e: DragEvent, item: Item) => {
    e.dataTransfer!.effectAllowed = 'move';
    e.dataTransfer!.setData('text/plain', item.id);
  };

  const handleDragOver = (e: DragEvent, zone: DropZone) => {
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'move';
    setDragOverZone(zone);
  };

  const handleDrop = async (e: DragEvent, zone: DropZone) => {
    e.preventDefault();
    setDragOverZone(null);
    const itemId = e.dataTransfer!.getData('text/plain');
    if (!itemId) return;

    const sprintId = zone === 'backlog' ? null : zone;

    // Validate: only planning/active sprints accept items
    if (sprintId !== null) {
      const sprint = (sprints() ?? []).find(s => s.id === sprintId);
      if (sprint && sprint.status !== 'planning' && sprint.status !== 'active') {
        toast.error(`Cannot add items to a ${sprint.status} ${t('sprint').toLowerCase()}`);
        return;
      }
    }

    try {
      await api.items.update(itemId, { sprint_id: sprintId });
      await refetchItems();
    } catch (error) {
      // The server says why a sprint refuses an item (a group does not go in one), in words for a person.
      toast.error(error instanceof Error && error.message ? error.message : 'Failed to move item');
    }
  };

  const clearDragOver = () => setDragOverZone(null);

  // ── Render ─────────────────────────────────────────────────────────────

  // Open sprints in the order they are worked: the running one, then those being planned, then those in review.
  const STATUS_ORDER: Record<string, number> = { active: 0, planning: 1, review: 2 };
  const openSprints = createMemo(() =>
    [...activeSprints()].sort((a, b) =>
      (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3)
      || (a.start_date ?? '').localeCompare(b.start_date ?? '')
      || a.name.localeCompare(b.name, undefined, { numeric: true })),
  );

  const dropZone = (zone: DropZone, accepts = true) => ({
    onDragOver: accepts ? (e: DragEvent) => handleDragOver(e, zone) : undefined,
    onDragLeave: accepts ? clearDragOver : undefined,
    onDrop: accepts ? (e: DragEvent) => handleDrop(e, zone) : undefined,
  });
  const zoneStyle = (zone: DropZone) => ({
    outline: dragOverZone() === zone ? '2px dashed var(--color-primary-600)' : 'none',
    'outline-offset': '-2px',
  });
  const row = (item: Item) => <ItemCard item={item} onDragStart={handleDragStart} onOpen={setSearchParams} byId={itemsById()} />;

  return (
    <div class="mx-auto flex max-w-5xl flex-col gap-6">
      {/* Header */}
      <div class="flex flex-wrap items-end gap-3">
        <div>
          <h1 class="text-title m-0 text-content">Plan</h1>
          <p class="mt-1 text-small text-content-muted">
            What goes into each {t('sprint').toLowerCase()}. Drag a row from the {t('backlog').toLowerCase()} into a {t('sprint').toLowerCase()}, or between them; the Board shows the work as it moves.
          </p>
        </div>
        <Button class="ml-auto" onClick={openCreate}>+ New {t('sprint')}</Button>
      </div>

      {/* One section per open sprint, the running one first */}
      <div class="flex flex-col gap-5" aria-label={`${t('sprint')} lanes`}>
        <Show
          when={(openSprints().length ?? 0) > 0}
          fallback={
            <Card class="px-8">
              <EmptyState
                icon={<IconSprint size={28} />}
                title={`No active ${t('sprint').toLowerCase()}s yet`}
                action={<Button variant="secondary" size="sm" onClick={openCreate}>Create your first {t('sprint')}</Button>}
              />
            </Card>
          }
        >
          <For each={openSprints()}>
            {(sprint) => {
              const stats = () => sprintStats(sprint.id);
              const canAccept = sprint.status === 'planning' || sprint.status === 'active';
              return (
                <section
                  aria-label={sprint.name}
                  data-testid="sprint-section"
                  class="overflow-hidden rounded-xl border"
                  style={{ 'border-color': sprint.status === 'active' ? 'var(--color-accent-line)' : 'var(--color-border-light)', 'background-color': 'var(--color-bg-base)', ...zoneStyle(sprint.id) }}
                  {...dropZone(sprint.id, canAccept)}
                >
                  {/* Sprint header: what it is, how far it is, what to do with it */}
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4" style={{ 'background-color': 'var(--color-bg-panel)' }}>
                    <div class="flex min-w-0 items-center gap-2">
                      <h2 class="text-section m-0 truncate text-content">{sprint.name}</h2>
                      <Badge tone={STATUS_TONE[sprint.status as keyof typeof STATUS_TONE] ?? 'neutral'}>{sprint.status}</Badge>
                    </div>
                    <Show when={sprint.start_date || sprint.end_date}>
                      <span class="font-mono text-[0.71875rem] text-content-muted">
                        {formatDate(sprint.start_date) ?? '?'} → {formatDate(sprint.end_date) ?? '?'}
                      </span>
                    </Show>
                    <div class="flex items-center gap-2 text-small text-content">
                      <div class="h-1.5 w-28 overflow-hidden rounded-full bg-app">
                        <div
                          class="h-full rounded-full transition-all"
                          style={{ width: `${stats().pct}%`, 'background-color': stats().pct === 100 ? 'var(--color-success-600)' : 'var(--color-primary-600)' }}
                        />
                      </div>
                      <span>{stats().done}/{stats().total} items · {stats().donePts}/{stats().totalPts} pts</span>
                      <span class="font-bold">{stats().pct}%</span>
                    </div>
                    <Show when={sprintDecisions(sprint.id).waiting > 0 || sprintDecisions(sprint.id).median != null}>
                      <p data-testid="sprint-decisions" class="m-0 text-small font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                        <Show when={sprintDecisions(sprint.id).waiting > 0}>
                          <span style={{ color: 'var(--run-needs-ink)' }}>{sprintDecisions(sprint.id).waiting} waiting for you</span>
                        </Show>
                        <Show when={sprintDecisions(sprint.id).waiting > 0 && sprintDecisions(sprint.id).median != null}>
                          {' · '}
                        </Show>
                        <Show when={sprintDecisions(sprint.id).median}>
                          {(median) => <span>a decision takes {minutesWords(median())}</span>}
                        </Show>
                      </p>
                    </Show>
                    <div class="ml-auto flex gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(sprint)}>Edit</Button>
                      <Show when={sprint.status === 'planning'}>
                        <Button variant="secondary" size="sm" onClick={() => updateStatus(sprint.id, 'active')}>Start</Button>
                      </Show>
                      <Show when={sprint.status === 'active'}>
                        <Button variant="secondary" size="sm" onClick={() => updateStatus(sprint.id, 'review')}>Complete</Button>
                      </Show>
                      <Show when={sprint.status === 'review'}>
                        <Button variant="secondary" size="sm" onClick={() => updateStatus(sprint.id, 'closed')}>Close</Button>
                      </Show>
                    </div>
                  </div>
                  <Show when={sprint.goal}>
                    <p class="m-0 border-t px-5 py-2 text-small text-content-muted" style={{ 'border-color': 'var(--color-border-light)' }}>{sprint.goal}</p>
                  </Show>
                  <div class="border-t" style={{ 'border-color': 'var(--color-border-light)' }} aria-label={`${sprint.name} items`}>
                    <Show
                      when={itemsForSprint(sprint.id).length > 0}
                      fallback={
                        <p class="m-0 px-5 py-4 text-center text-small text-content-muted">
                          {canAccept ? `Nothing planned yet: drag rows here from the ${t('backlog').toLowerCase()}.` : `${t('sprint')} is closed`}
                        </p>
                      }
                    >
                      <ul class="m-0 list-none divide-y divide-[var(--color-border-light)] p-0">
                        <ForById each={itemsForSprint(sprint.id)}>{(item) => row(item())}</ForById>
                      </ul>
                    </Show>
                  </div>
                </section>
              );
            }}
          </For>
        </Show>
      </div>

      {/* The backlog: everything in no sprint, under its epic */}
      <section
        aria-labelledby="plan-backlog"
        class="overflow-hidden rounded-xl border"
        style={{ 'border-color': 'var(--color-border-light)', 'background-color': 'var(--color-bg-base)', ...zoneStyle('backlog') }}
        {...dropZone('backlog')}
      >
        <div class="flex items-center gap-2 px-5 py-4" style={{ 'background-color': 'var(--color-bg-panel)' }}>
          <h2 id="plan-backlog" class="text-section m-0 text-content">{t('backlog')}</h2>
          <Badge>{backlogItems().length}</Badge>
        </div>
        <div class="border-t" style={{ 'border-color': 'var(--color-border-light)' }} aria-label={`${t('backlog')} items`}>
          <Show
            when={backlogItems().length > 0}
            fallback={<p class="m-0 px-5 py-4 text-center text-small text-content-muted">All items are assigned to {t('sprint').toLowerCase()}s.</p>}
          >
            <Show
              when={hasGroups()}
              fallback={
                <ul class="m-0 list-none divide-y divide-[var(--color-border-light)] p-0">
                  <ForById each={backlogItems()}>{(item) => row(item())}</ForById>
                </ul>
              }
            >
              <For each={backlogSections().groups}>
                {(section) => (
                  <section data-testid="group-header" aria-label={section.group.title}>
                    <h3 class="m-0 flex items-center gap-2 border-t px-5 py-2 text-small font-semibold first:border-t-0" style={{ 'border-color': 'var(--color-border-light)', 'background-color': 'var(--color-bg-subtle)', color: 'var(--color-text-secondary)' }}>
                      <span class="truncate" style={{ color: 'var(--color-accent-ink)' }}>{section.group.title}</span>
                      <span class="tabular-nums">{section.items.length}</span>
                    </h3>
                    <ul class="m-0 list-none divide-y divide-[var(--color-border-light)] p-0">
                      <ForById each={section.items}>{(item) => row(item())}</ForById>
                    </ul>
                  </section>
                )}
              </For>
              <Show when={backlogSections().loose.length > 0}>
                <section aria-label="No parent" data-testid="no-parent">
                  <h3 class="m-0 border-t px-5 py-2 text-small font-semibold" style={{ 'border-color': 'var(--color-border-light)', 'background-color': 'var(--color-bg-subtle)', color: 'var(--color-text-secondary)' }}>No parent</h3>
                  <ul class="m-0 list-none divide-y divide-[var(--color-border-light)] p-0">
                    <ForById each={backlogSections().loose}>{(item) => row(item())}</ForById>
                  </ul>
                </section>
              </Show>
            </Show>
          </Show>
        </div>
      </section>

      {/* Sprint modal */}
      <Modal
        isOpen={showModal()}
        onClose={() => setShowModal(false)}
        title={editingSprint() ? `Edit ${t('sprint')}` : `New ${t('sprint')}`}
        size="sm"
      >
        <form onSubmit={handleSubmit} class="space-y-4">
          <Field
            label="Name"
            required
            value={formName()}
            onInput={(e) => setFormName(e.currentTarget.value)}
            placeholder={`${t('sprint')} 1`}
            disabled={saving()}
          />
          <FieldShell label="Goal" for="sprint-goal">
            <textarea
              id="sprint-goal"
              value={formGoal()}
              onInput={(e) => setFormGoal(e.currentTarget.value)}
              placeholder="What will be accomplished?"
              rows={2}
              disabled={saving()}
              class="w-full resize-none rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50"
              style={{
                'background-color': 'var(--color-bg-base)',
                color: 'var(--color-text-primary)',
                'border-color': 'var(--color-border-medium)',
                '--tw-ring-color': 'var(--color-focus-ring)',
              }}
            />
          </FieldShell>
          <div class="grid grid-cols-2 gap-3">
            <Field label="Start" type="date" value={formStart()} onInput={(e) => setFormStart(e.currentTarget.value)} disabled={saving()} />
            <Field label="End"   type="date" value={formEnd()}   onInput={(e) => setFormEnd(e.currentTarget.value)}   disabled={saving()} />
          </div>
          <div class="flex gap-2 pt-2">
            <Button type="submit" class="flex-1" loading={saving()} disabled={saving()}>
              {editingSprint() ? 'Update' : 'Create'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)} disabled={saving()}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ── Item row (shared by the backlog and the sprints) ───────────────────────

function ItemCard(props: {
  item: Item;
  onDragStart: (e: DragEvent, item: Item) => void;
  onOpen: (params: Record<string, string>) => void;
  byId: ReadonlyMap<string, Item>;
}) {
  const epic = () => ancestorsOf(props.item, props.byId).reverse().find((a) => a.node === 'group');
  return (
    <li
      data-item-id={props.item.id}
      draggable={true}
      onDragStart={(e) => props.onDragStart(e, props.item)}
      onClick={() => props.onOpen({ item: props.item.id })}
      class="grid cursor-grab select-none items-center gap-x-3 px-5 py-2.5 transition-colors hover:bg-[var(--color-bg-subtle)] active:cursor-grabbing"
      style={{ 'grid-template-columns': '0.5rem minmax(0, 1fr) auto' }}
    >
      <span class="h-2 w-2 rounded-sm" style={{ 'background-color': priorityColor(props.item.priority) }} title={props.item.priority} />
      <div class="min-w-0">
        {/* Keyboard entry: its click bubbles to the row's own handler. */}
        <button type="button" class="m-0 block max-w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-body font-medium text-content" style={{ font: 'inherit' }}>
          {props.item.title}
        </button>
        <div class="mt-0.5 flex flex-wrap items-center gap-2 text-caption text-content-muted">
          <Show when={epic()}>{(group) => <span class="max-w-56 truncate" style={{ color: 'var(--color-accent-ink)' }}>{group().title}</span>}</Show>
          <Show when={notReadyOf(props.item)}>{(reason) => <NotReadyLine reason={reason()} compact />}</Show>
          <RiskChip item={props.item} />
        </div>
      </div>
      <div class="flex items-center gap-3 text-small text-content-muted">
        <span>{props.item.status}</span>
        <Show when={props.item.estimate}>
          <span class="font-bold text-accent-ink">{props.item.estimate} pts</span>
        </Show>
      </div>
    </li>
  );
}
