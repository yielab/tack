import { createMemo, createResource, createUniqueId, For, Show, createSignal, createEffect, onMount, onCleanup, type Component, type JSX } from 'solid-js';
import MergeNoteBadge from '../../shared/runWithAgent/MergeNoteBadge';
import AutomationBadge from '../../shared/ui/AutomationBadge';
import { A, useParams, useSearchParams } from '@solidjs/router';
import type { ExecutionSummary } from '../../shared/execution';
import { useExecutionStore } from '../../shared/state/executionContext';
import { api } from '../../shared/api';
import type { Item, Priority, Sprint, UpdateItem } from '../../shared/types';
import CreateItemModal from './CreateItemModal';
import { createBoardSocket, type BoardSocket } from '../../shared/realtime/boardSocket';
import type { SocketStatus } from '../../shared/realtime/socket';
import { useKeyboard, keyboardManager, type ShortcutContext } from '../../shared/keyboard/keyboard';
import { toast } from '../../shared/ui/toast';
import { useProject } from '../../shared/state/projectContext';
import { useProjectItems } from '../../shared/state/projectItemsContext';
import { useVocab } from '../../shared/vocab/useVocab';
import { ITEM_UPDATED_EVENT } from '../../shared/state/itemEvents';
import {
  CARD_FIELDS, getBoardLanes, getCardDisplay, setBoardLanes, setCardDisplay,
  type BoardLanes, type CardDisplay, type CardField,
} from '../../shared/state/display';
import { ancestorsOf } from '../../shared/tree';
import { useAutoStart, type WaitingReason } from '../../shared/state/autoStart';
import EmptyProjectGuide from '../../shared/ui/EmptyProjectGuide';
import { statusDotColor } from '../../shared/ui/statusDot';
import { Avatar, AvatarStack, teamInitials, Badge, Button, RunState, TypeTile, PriorityDot, WipChip, Skeleton } from '../../shared/ui';
import { priorityLabel } from '../../shared/ui/PriorityDot';
import GroupHeader from '../../shared/ui/GroupHeader';
import { itemHref } from '../../shared/ui/ItemPath';
import ParentPicker from '../../shared/ui/ParentPicker';
import Modal from '../../shared/ui/Modal';
import { IconPlus } from '../../shared/ui/icons';
import { estimateUnitSuffix } from '../../shared/estimateUnit';
import RunWithAgentButton from '../../shared/runWithAgent/RunWithAgentButton';
import { ForById } from '../../shared/ui/ForById';
import FirstRunBanner from '../../shared/agents/FirstRunBanner';
import MoveMenu from './MoveMenu';
import { NotReadyLine, RiskChip, notReadyOf } from '../../shared/ui/briefSummary';
import { useItemTypes } from '../../shared/vocab/useItemTypes';
import AgentStrip, { RunMiniBar } from './AgentStrip';
import { waitingCountOf } from '../../shared/state/waiting';
import {
  cardRun, countRuns, getAlwaysPriority, orderByWork, passesFilters, showsPriority,
  type CardRun, type RunCounts, type RunFilter,
} from '../../shared/runWithAgent/cardRun';

/** Short, human id for the card header (real ids are UUIDs). */
function shortId(id: string): string {
  return id.replace(/-/g, '').slice(0, 6).toUpperCase();
}

export const ItemCard: Component<{
  item: Item;
  /** Every column's status, for the "Move to…" menu. */
  statuses: string[];
  onEdit: (item: Item) => void;
  onMove: (itemId: string, status: string) => void;
  /** The item's newest run, if any. */
  run?: CardRun;
  /** The card sits in a column no work has started in: a live run there still marks the card. */
  notStarted?: boolean;
  /** Show the priority even when it is the project's default. */
  alwaysPriority?: boolean;
  /** Why auto-start has not started this task, when it would have. */
  waiting?: WaitingReason | null;
  /** Every item the board holds, by id: given when the board is not in lanes, so the card says what it sits under. */
  byId?: ReadonlyMap<string, Item>;
  /** Opens the picker that moves the card under another group; the card's menu offers it when given. */
  onMoveUnder?: (item: Item) => void;
  /** How tight the card is and which of its parts it hides; everything shows when absent. */
  display?: CardDisplay;
}> = (props) => {
  const shows = (field: CardField) => !props.display?.hidden.includes(field);
  const compact = () => props.display?.density === 'compact';
  const itemTypes = useItemTypes();
  const [isDragging, setIsDragging] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);
  const [, setSearchParams] = useSearchParams();
  const store = useExecutionStore();

  // offers a run: the Run button is hidden on a live run.
  // offers a run: the button that used to register the item is hidden on a live run.
  onMount(() => onCleanup(store.watchItem(props.item.id)));

  const handleDragStart = (e: DragEvent) => {
    setIsDragging(true);
    e.dataTransfer!.effectAllowed = 'move';
    e.dataTransfer!.setData('text/plain', props.item.id);
  };
  const handleDragEnd = () => setIsDragging(false);
  const handleClick = () => { if (!isDragging()) props.onEdit(props.item); };

  const estimate = () => {
    const e = props.item.estimate;
    if (e == null) return null;
    const suffix = estimateUnitSuffix(props.item.estimate_unit);
    return suffix ? `${e} ${suffix}` : `${e}`;
  };

  const raised = () => isHovered() && !isDragging();

  // A run that needs a person or failed marks the card; so does a live run in a
  // column nothing has started in, so a board of running work does not read as idle.
  const rail = () => {
    const run = props.run;
    if (!run) return undefined;
    return run.state === 'needs' || run.state === 'failed' || (run.live && props.notStarted) ? run.state : undefined;
  };

  // Clicking the run state opens the task's runs, or the run's question when it asks one.
  const openExecutionTab = (e: MouseEvent) => {
    e.stopPropagation();
    setSearchParams({ item: props.item.id, tab: 'execution', run: props.run?.asking ? props.run.requestId : undefined });
  };

  const runnable = () => !props.run?.live && props.run?.state !== 'review';
  const showFooter = () => (shows('estimate') && estimate()) || (shows('assignee') && props.item.assignee) || (shows('run') && runnable());

  return (
    <div
      draggable={true}
      data-item-id={props.item.id}
      class="group"
      title={`Item ${shortId(props.item.id)}`}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'relative',
        background: 'var(--card-bg)',
        border: raised() ? '1px solid var(--color-accent-line)' : '1px solid var(--color-border-light)',
        'border-radius': 'var(--radius-lg)',
        padding: compact() ? '7px 10px' : '12px 14px',
        display: 'flex',
        'flex-direction': 'column',
        gap: compact() ? '4px' : '8px',
        cursor: 'pointer',
        'box-shadow': raised() ? 'var(--shadow-md)' : 'var(--shadow-sm)',
        transition: 'border-color .12s, box-shadow .12s, opacity .12s',
        opacity: isDragging() ? 0.4 : 1,
      }}
    >
      <Show when={rail()}>
        {(state) => (
          <span
            aria-hidden="true"
            data-testid="card-rail"
            data-state={state()}
            style={{
              position: 'absolute', left: 0, top: '10px', bottom: '10px', width: '3px',
              'border-radius': '0 3px 3px 0', background: `var(--run-${state()}-ink)`,
            }}
          />
        )}
      </Show>
      <Show when={shows('epic') && props.byId}>
        {(byId) => <EpicChip item={props.item} byId={byId()} />}
      </Show>
      <div style={{ display: 'flex', 'align-items': 'flex-start', gap: '8px' }}>
        <h4 class={compact() ? 'text-small font-semibold' : 'text-body font-semibold'} style={{
          flex: 1, 'min-width': 0, margin: 0, color: 'var(--color-text-primary)',
          'padding-right': props.run?.state === 'review' ? '28px' : 0,
        }}>
          {/* The keyboard's way in: Enter or Space clicks this button, and the
              click bubbles to the card's own handler. A real button rather than
              role="button" on the card, which holds the agent button. */}
          <button
            type="button"
            style={{
              background: 'none', border: 0, padding: 0, margin: 0, font: 'inherit', color: 'inherit',
              'text-align': 'left', cursor: 'pointer', 'border-radius': 'var(--radius-md)', 'overflow-wrap': 'anywhere',
            }}
          >
            {props.item.title}
          </button>
        </h4>
        {/* The card's controls float in its corner, so the title has the card's whole width. */}
        <div style={{
          position: 'absolute', top: '8px', right: '8px', display: 'flex', 'align-items': 'center', gap: '6px',
        }}>
          <MoveMenu
            statuses={props.statuses.filter((status) => status !== props.item.status)}
            onMove={(status) => props.onMove(props.item.id, status)}
            itemRef={shortId(props.item.id)}
            onMoveUnder={props.onMoveUnder ? () => props.onMoveUnder!(props.item) : undefined}
          />
          {/* A run waiting for review is reviewed, not started again. */}
          <Show when={props.run?.state === 'review'}>
            <button
              type="button"
              data-testid="card-review"
              aria-label={`Review the run: ${props.item.title}`}
              title="Review and merge"
              onClick={openExecutionTab}
              class="focus:outline-none focus-visible:ring-2"
              style={{
                width: '24px', height: '24px', 'border-radius': 'var(--radius-md)', border: 'none', padding: 0, 'flex-shrink': 0,
                display: 'grid', 'place-items': 'center', cursor: 'pointer',
                background: 'var(--run-review-soft)', color: 'var(--run-review-ink)',
              }}
            >
              <RunState state="review" size="dot" />
            </button>
          </Show>
        </div>
      </div>
      {/* The work line: what the agent's run is doing, why the task has not started, and whether it can be verified. */}
      <Show when={props.run || props.waiting || notReadyOf(props.item)}>
        <div data-testid="card-work" style={{ display: 'flex', 'flex-direction': 'column', 'align-items': 'flex-start', gap: '6px' }}>
          <Show when={props.run}>
            {(run) => (
              <button
                type="button"
                title={run().asking ? 'Open the question' : 'Open the runs'}
                onClick={openExecutionTab}
                class="rounded-md focus:outline-none focus-visible:ring-2"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              >
                <RunState state={run().state} docket={run().docket} note={run().note} />
                <span class="sr-only">{` — open the runs of ${props.item.title}`}</span>
              </button>
            )}
          </Show>
          <Show when={props.waiting}>
            {(why) => (
              <p
                data-testid="card-waiting"
                title={`Waiting to start: ${why().text}`}
                class="m-0 text-small"
                style={{ color: 'var(--color-text-secondary)', 'overflow-wrap': 'anywhere' }}
              >
                Waiting to start: {why().text}
              </p>
            )}
          </Show>
          <Show when={notReadyOf(props.item)}>
            {(reason) => <NotReadyLine reason={reason()} compact />}
          </Show>
        </div>
      </Show>
      <div
        data-testid="card-meta"
        class="text-small"
        style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '6px 10px', color: 'var(--color-text-secondary)' }}
      >
        <Show when={shows('team') && props.item.team}>
          {(team) => (
            <span
              data-testid="badge-team"
              title={`Team: ${team()}`}
              style={{ display: 'inline-flex', 'align-items': 'center', gap: '5px', 'min-width': 0, color: 'var(--color-text-secondary)' }}
            >
              <span aria-hidden="true" style={{ display: 'inline-flex' }}><Avatar name={team()} initials={teamInitials(team())} size="sm" /></span>
              <span style={{ 'overflow-wrap': 'anywhere' }}>{team()}</span>
            </span>
          )}
        </Show>
        <Show when={showsPriority(props.item.priority, props.alwaysPriority === true)}>
          <PriorityDot priority={props.item.priority as Priority} showLabel />
        </Show>
        {/* The project's default type goes without saying, as the default priority does: only another type is named. */}
        <Show when={shows('type') && props.item.item_type !== itemTypes.defaultKey()}><TypeTile type={props.item.item_type} /></Show>
        <RiskChip item={props.item} />
        <Show when={props.item.recurrence}>
          <Badge>Repeats</Badge>
        </Show>
        <Show when={showFooter()}>
          <span style={{ display: 'inline-flex', 'align-items': 'center', gap: '8px', 'margin-left': 'auto' }}>
            <Show when={shows('estimate') && estimate()}>
              <span class="text-caption" style={{
                'font-family': 'var(--font-mono)', 'font-weight': 500, color: 'var(--color-text-secondary)',
                background: 'var(--color-bg-subtle)', padding: '2px 8px', 'border-radius': 'var(--radius-sm)',
              }}>
                {estimate()}
              </span>
            </Show>
            <Show when={shows('assignee') && props.item.assignee}>
              <Avatar name={props.item.assignee!} size="sm" />
            </Show>
            {/* A card that can run says so in its last row; a live run has its own link in the work line. */}
            <Show when={shows('run') && runnable()}>
              <RunWithAgentButton
                itemId={props.item.id}
                itemTitle={props.item.title}
                projectId={props.item.project_id}
                label="Run"
                testId="card-run"
                variant="ghost"
              />
            </Show>
          </span>
        </Show>
      </div>
      <MergeNoteBadge note={props.item.merge_note} />
      <AutomationBadge startedBy={props.item.started_by} mergedBy={props.item.merged_by} />
    </div>
  );
};

/** One status of the workflow with the work in it. Groups are never in a column: they are lane headers. */
interface ColumnModel {
  status: string;
  wip_limit?: number | null;
  items: Item[];
}

/** One band of the board: a group and the work under it, or work that has no group. */
interface LaneModel {
  id: string;
  /** The group the lane is for; absent for "No parent", a priority or an assignee. */
  group?: Item;
  label: string;
  items: Item[];
}

/** The id of the lane of work that has no group above it. */
const NO_PARENT = '__no-parent__';

const PRIORITY_ORDER: Priority[] = ['critical', 'high', 'medium', 'low', 'none'];

/** Work in the order the columns show it: what needs a person first, then what is going, then the rest. */
const orderedShown = (runOf: (item: Item) => CardRun | undefined, filters: () => ReadonlySet<RunFilter>) =>
  (items: Item[]): Item[] => orderByWork(items.filter((item) => passesFilters(runOf(item), filters())), runOf);

/** A column's name, how many cards it holds, its WIP limit, its Add item and the runs in it. */
const ColumnHead: Component<{
  column: ColumnModel;
  headingId: string;
  dotColor: string;
  shown: number;
  runCounts: RunCounts;
  filters: ReadonlySet<RunFilter>;
  onToggleFilter: (filter: RunFilter) => void;
  onAddItem: (status: string) => void;
}> = (props) => (
  <>
    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px', padding: '2px 8px 4px' }}>
      <span style={{ width: '8px', height: '8px', 'border-radius': '50%', 'flex-shrink': 0, background: props.dotColor }} />
      <h3 id={props.headingId} title={props.column.status} class="text-lead" style={{
        'min-width': 0, overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap',
        margin: 0, color: 'var(--color-text-primary)',
      }}>
        {props.column.status}
      </h3>
      <span
        class="text-caption tabular-nums"
        title={`${props.column.items.length} ${props.column.items.length === 1 ? 'item' : 'items'} in ${props.column.status}`}
        style={{
          'font-weight': 600, 'flex-shrink': 0, color: 'var(--color-text-secondary)',
          background: 'var(--color-chip)', padding: '1px 8px', 'border-radius': 'var(--radius-pill)',
        }}
      >
        {props.shown === props.column.items.length ? props.column.items.length : `${props.shown} of ${props.column.items.length}`}
      </span>
      <Button
        variant="ghost"
        size="sm"
        class="ml-auto flex-none"
        onClick={() => props.onAddItem(props.column.status)}
        title={`Add item to ${props.column.status}`}
        aria-label={`Add item to ${props.column.status}`}
      >
        <IconPlus size={14} />
        <span class="sr-only">Add item</span>
      </Button>
    </div>
    {/* The WIP limit and the runs of the column sit under its name, so the name keeps its width. */}
    <div style={{ padding: '0 8px 2px', display: 'flex', 'align-items': 'center', gap: '8px', 'flex-wrap': 'wrap' }}>
      <Show when={props.column.wip_limit != null}>
        <WipChip count={props.column.items.length} limit={props.column.wip_limit!} />
      </Show>
      <RunMiniBar counts={props.runCounts} active={props.filters} onToggle={props.onToggleFilter} />
    </div>
  </>
);

/** The cards of one column, or of one column in one lane: a drop target that takes a card by id. */
const CardList: Component<{
  /** What the list shows, filtered and in order. */
  shown: Item[];
  /** How many cards the column holds before the run filter. */
  total: number;
  statuses: string[];
  /** The name the list is labelled by: the column's heading, or in a lane, a sentence naming both. */
  labelledBy?: string;
  label?: string;
  inLane: boolean;
  onDropItem: (itemId: string) => void;
  onMoveItem: (itemId: string, newStatus: string) => void;
  onEditItem: (item: Item) => void;
  onMoveUnder?: (item: Item) => void;
  started: boolean;
  runOf: (item: Item) => CardRun | undefined;
  waitingOf: (item: Item) => WaitingReason | null;
  byId?: ReadonlyMap<string, Item>;
  alwaysPriority: boolean;
  cardDisplay: CardDisplay;
}> = (props) => {
  const [isDragOver, setIsDragOver] = createSignal(false);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'move';
    setIsDragOver(true);
  };
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const itemId = e.dataTransfer!.getData('text/plain');
    if (itemId) props.onDropItem(itemId);
  };

  // A column read down to its foot stays at its foot when its box shrinks (a banner
  // arriving above the board, a smaller window). The scroll offset does not move on its
  // own, so the last card would otherwise slip under the column's edge.
  let scroller: HTMLDivElement | undefined;
  onMount(() => {
    if (props.inLane || typeof ResizeObserver === 'undefined' || !scroller) return;
    const el = scroller;
    let lastHeight = el.clientHeight;
    const observer = new ResizeObserver(() => {
      const overflowed = el.scrollHeight > lastHeight + 2;
      const wasAtFoot = overflowed && el.scrollHeight - el.scrollTop - lastHeight <= 2;
      lastHeight = el.clientHeight;
      if (wasAtFoot) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    onCleanup(() => observer.disconnect());
  });

  return (
    // The column's own scroll: focusable, so the keyboard can scroll it, and it keeps the wheel to
    // itself instead of passing it to the board. In a lane the whole board scrolls, so a cell does not.
    <div
      ref={scroller}
      role="group"
      aria-labelledby={props.labelledBy}
      aria-label={props.label}
      tabindex={props.inLane ? undefined : 0}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      style={{
        flex: props.inLane ? undefined : 1, 'min-height': props.inLane ? '28px' : 0,
        'overflow-y': props.inLane ? 'visible' : 'auto', 'overscroll-behavior': 'contain',
        'scrollbar-gutter': props.inLane ? undefined : 'stable',
        display: 'flex', 'flex-direction': 'column', gap: '8px',
        padding: '2px 2px 4px',
        'border-radius': 'var(--radius-lg)',
        outline: isDragOver() ? '2px dashed var(--color-primary-600)' : 'none',
        'outline-offset': '-2px',
        background: isDragOver() ? 'var(--color-accent-soft)' : 'transparent',
        transition: 'background-color .12s',
      }}
    >
      <ForById each={props.shown}>
        {(item) => (
          <ItemCard
            item={item()}
            statuses={props.statuses}
            onEdit={props.onEditItem}
            onMove={props.onMoveItem}
            onMoveUnder={props.onMoveUnder}
            run={props.runOf(item())}
            waiting={props.waitingOf(item())}
            byId={props.byId}
            notStarted={!props.started}
            alwaysPriority={props.alwaysPriority}
            display={props.cardDisplay}
          />
        )}
      </ForById>
      <Show when={props.total > 0 && props.shown.length === 0}>
        <div style={{
          padding: '12px', 'text-align': 'center', 'font-size': '0.75rem', color: 'var(--color-text-tertiary)',
        }}>
          No cards here match the run filter
        </div>
      </Show>
      <Show when={props.total === 0 && !props.inLane}>
        <div style={{
          'min-height': '70px', display: 'grid', 'place-items': 'center',
          border: '2px dashed var(--color-border-light)', 'border-radius': 'var(--radius-lg)',
          padding: '12px', 'text-align': 'center', 'font-size': '0.75rem', color: 'var(--color-text-tertiary)',
        }}>
          Drop items here
        </div>
      </Show>
    </div>
  );
};

/** The cards' props that every column of every lane takes alike. */
type CardWiring = Pick<
  Parameters<typeof CardList>[0],
  'statuses' | 'onMoveItem' | 'onEditItem' | 'onMoveUnder' | 'runOf' | 'waitingOf' | 'alwaysPriority' | 'cardDisplay'
>;

const BoardColumnView: Component<CardWiring & {
  column: ColumnModel;
  dotColor: string;
  onItemDrop: (itemId: string, newStatus: string) => void;
  onAddItem: (status: string) => void;
  /** Whether work has started in this column: false for a "to do" status. */
  started: boolean;
  byId?: ReadonlyMap<string, Item>;
  filters: ReadonlySet<RunFilter>;
  onToggleFilter: (filter: RunFilter) => void;
}> = (props) => {
  const headingId = createUniqueId();
  const runCounts = createMemo(() => countRuns(props.column.items.map(props.runOf)));
  // A filter narrows what the column shows, never what it holds: the count and
  // the WIP chip keep speaking of every card in it.
  const shown = createMemo(() => orderedShown(props.runOf, () => props.filters)(props.column.items));

  return (
    <section
      role="region"
      aria-labelledby={headingId}
      style={{
        width: 'var(--board-column-width)', 'flex-shrink': 0, display: 'flex', 'flex-direction': 'column', gap: '6px',
        'max-height': '100%', background: 'var(--color-bg-panel)',
        'border-radius': 'var(--radius-lg)', padding: '12px 10px',
        // The scrolling body below sits on the panel, so its track is the panel.
        '--scrollbar-track': 'var(--color-bg-panel)',
      }}
    >
      <ColumnHead
        column={props.column}
        headingId={headingId}
        dotColor={props.dotColor}
        shown={shown().length}
        runCounts={runCounts()}
        filters={props.filters}
        onToggleFilter={props.onToggleFilter}
        onAddItem={props.onAddItem}
      />
      <CardList
        shown={shown()}
        total={props.column.items.length}
        labelledBy={headingId}
        inLane={false}
        onDropItem={(itemId) => props.onItemDrop(itemId, props.column.status)}
        started={props.started}
        byId={props.byId}
        statuses={props.statuses}
        onMoveItem={props.onMoveItem}
        onEditItem={props.onEditItem}
        onMoveUnder={props.onMoveUnder}
        runOf={props.runOf}
        waitingOf={props.waitingOf}
        alwaysPriority={props.alwaysPriority}
        cardDisplay={props.cardDisplay}
      />
    </section>
  );
};

/** Loading placeholder in the loaded board's shape: panel columns holding
 *  rounded card blocks. */
const BoardLoadingSkeleton: Component = () => {
  const columns = [[80, 80, 64], [80, 64], [80, 80, 80], [64]];
  return (
    <div style={{ display: 'flex', gap: '14px', 'align-items': 'flex-start' }} aria-hidden="true">
      <For each={columns}>
        {(cards) => (
          <div style={{
            width: 'var(--board-column-width)', 'flex-shrink': 0, background: 'var(--color-bg-panel)', 'border-radius': 'var(--radius-lg)',
            padding: '12px', display: 'flex', 'flex-direction': 'column', gap: '8px',
          }}>
            <Skeleton width="60%" height="14px" rounded />
            <For each={cards}>
              {(h) => (
                <div
                  class="animate-pulse"
                  style={{ height: `${h}px`, 'border-radius': 'var(--radius-lg)', background: 'var(--color-bg-app)', opacity: 0.7 }}
                />
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  );
};

/** The label over a lane that is not a group: "No parent", a priority, an assignee. */
const LaneLabel: Component<{ label: string; count: number; refusal?: string | null }> = (props) => (
  <div style={{ padding: '10px 22px 4px', 'border-top': '1px solid var(--color-border-light)' }}>
    <h2 class="text-lead" style={{
      margin: 0, display: 'flex', 'align-items': 'baseline', gap: '8px', color: 'var(--color-text-primary)',
    }}>
      {props.label}
      <span class="text-small" style={{ 'font-weight': 500, color: 'var(--color-text-secondary)' }}>{props.count}</span>
    </h2>
    <Show when={props.refusal}>
      {(why) => <p role="alert" data-testid="group-refusal" class="text-small" style={{ margin: '4px 0 0', 'font-weight': 600, color: 'var(--color-danger-600)' }}>{why()}</p>}
    </Show>
  </div>
);

/** The one row of a group with no work: a place to drop work onto, and where to find the two ways to fill it. */
const EmptyLane: Component<{ group: Item; onDropItem: (itemId: string) => void }> = (props) => {
  const [isDragOver, setIsDragOver] = createSignal(false);
  return (
    <div
      data-testid="lane-empty"
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer!.dropEffect = 'move'; setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const itemId = e.dataTransfer!.getData('text/plain');
        if (itemId) props.onDropItem(itemId);
      }}
      style={{
        margin: '0 12px 10px', padding: '6px 10px', 'font-size': '0.8125rem', color: 'var(--color-text-tertiary)',
        border: `1px dashed ${isDragOver() ? 'var(--color-primary-600)' : 'transparent'}`, 'border-radius': 'var(--radius-lg)',
        background: isDragOver() ? 'var(--color-accent-soft)' : 'transparent',
      }}
    >
      Nothing under {props.group.title} yet. Drop work here, add an item, or plan it with an agent.
    </div>
  );
};

/** A labelled select of the board's toolbar: a filter (Epic, Sprint) or how it is laid out (Group by). */
const ToolbarSelect: Component<{
  label: string;
  testId: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}> = (props) => (
  <label class="text-small" style={{ display: 'inline-flex', 'align-items': 'center', gap: '8px', color: 'var(--color-text-secondary)' }}>
    {props.label}
    <select
      data-testid={props.testId}
      value={props.value}
      onChange={(e) => props.onChange(e.currentTarget.value)}
      class="focus:outline-none focus-visible:ring-2"
      style={{
        'min-height': '32px', 'max-width': '14rem', padding: '0 12px', 'border-radius': 'var(--radius-md)', 'font-size': '0.8125rem',
        border: props.value ? '1px solid var(--color-accent-line)' : '1px solid var(--color-border-medium)',
        'background-color': props.value ? 'var(--color-accent-soft)' : 'var(--color-bg-base)', color: 'var(--color-text-primary)',
        '--tw-ring-color': 'var(--color-focus-ring)',
      }}
    >
      <For each={props.options}>
        {(option) => <option value={option.value} selected={option.value === props.value}>{option.label}</option>}
      </For>
    </select>
  </label>
);

/** The epic a card's work is under, as a small chip that links to it; nothing for work under no group. */
const EpicChip: Component<{ item: Item; byId: ReadonlyMap<string, Item> }> = (props) => {
  const epic = () => ancestorsOf(props.item, props.byId).reverse().find((ancestor) => ancestor.node === 'group') as Item | undefined;
  return (
    <Show when={epic()}>
      {(group) => (
        <A
          href={itemHref(props.item.project_id, group().id)}
          data-testid="item-path"
          title={`Under ${group().title}`}
          onClick={(e) => e.stopPropagation()}
          class="inline-flex max-w-[calc(100%-2rem)] items-center gap-1.5 self-start rounded-sm px-1.5 py-0.5 text-caption font-semibold hover:underline focus:outline-none focus-visible:ring-2"
          style={{ 'background-color': 'var(--color-accent-soft)', color: 'var(--color-accent-ink)', '--tw-ring-color': 'var(--color-focus-ring)' }}
        >
          <span class="truncate">{group().title}</span>
        </A>
      )}
    </Show>
  );
};

/** The board's Display menu: how tight the cards sit and which of their parts they show. */
const DisplayMenu: Component<{ value: CardDisplay; onChange: (next: CardDisplay) => void }> = (props) => {
  let root: HTMLDetailsElement | undefined;
  // A click outside or Escape closes it, as any menu does.
  const close = (e: Event) => {
    if (!root?.open) return;
    if (e instanceof KeyboardEvent ? e.key === 'Escape' : !root.contains(e.target as Node)) root.open = false;
  };
  onMount(() => {
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    onCleanup(() => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    });
  });
  const changed = () => props.value.density !== 'comfortable' || props.value.hidden.length > 0;
  const toggle = (field: CardField, on: boolean) =>
    props.onChange({
      ...props.value,
      hidden: on ? props.value.hidden.filter((f) => f !== field) : [...props.value.hidden, field],
    });
  return (
    <details ref={root} data-testid="board-display" style={{ position: 'relative' }}>
      <summary
        data-testid="board-display-toggle"
        class="text-small focus:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden"
        style={{
          'list-style': 'none', cursor: 'pointer', display: 'inline-flex', 'align-items': 'center', 'min-height': '32px',
          padding: '0 12px', 'border-radius': 'var(--radius-md)', color: 'var(--color-text-primary)',
          border: changed() ? '1px solid var(--color-accent-line)' : '1px solid var(--color-border-medium)',
          'background-color': changed() ? 'var(--color-accent-soft)' : 'var(--color-bg-base)',
          '--tw-ring-color': 'var(--color-focus-ring)',
        }}
      >
        Display
      </summary>
      <div
        role="group"
        aria-label="Card display"
        class="text-small"
        style={{
          position: 'absolute', 'z-index': 30, top: 'calc(100% + 6px)', left: 0, width: '15rem', padding: '14px 16px',
          display: 'flex', 'flex-direction': 'column', gap: '12px', 'border-radius': 'var(--radius-lg)',
          border: '1px solid var(--color-border-light)', background: 'var(--color-bg-base)', 'box-shadow': 'var(--shadow-md)',
          color: 'var(--color-text-primary)',
        }}
      >
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', 'flex-direction': 'column', gap: '6px' }}>
          <legend class="text-caption font-semibold" style={{ color: 'var(--color-text-secondary)', 'margin-bottom': '6px' }}>Density</legend>
          <For each={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }] as const}>
            {(choice) => (
              <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="board-density"
                  data-testid={`board-density-${choice.value}`}
                  checked={props.value.density === choice.value}
                  onChange={() => props.onChange({ ...props.value, density: choice.value })}
                />
                {choice.label}
              </label>
            )}
          </For>
        </fieldset>
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', 'flex-direction': 'column', gap: '6px' }}>
          <legend class="text-caption font-semibold" style={{ color: 'var(--color-text-secondary)', 'margin-bottom': '6px' }}>On each card</legend>
          <For each={CARD_FIELDS}>
            {(entry) => (
              <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  data-testid={`board-field-${entry.field}`}
                  checked={!props.value.hidden.includes(entry.field)}
                  onChange={(e) => toggle(entry.field, e.currentTarget.checked)}
                />
                {entry.label}
              </label>
            )}
          </For>
          <p class="text-caption" style={{ margin: '4px 0 0', color: 'var(--color-text-tertiary)' }}>
            A run, Not ready and Waiting always show: they are what needs you.
          </p>
        </fieldset>
        <Show when={changed()}>
          <button
            type="button"
            data-testid="board-display-reset"
            class="self-start text-small font-semibold hover:underline"
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--color-accent-ink)' }}
            onClick={() => props.onChange({ density: 'comfortable', hidden: [] })}
          >
            Reset
          </button>
        </Show>
      </div>
    </details>
  );
};

/** What the toolbar's choice of lanes offers. Role is listed and cannot be chosen: the board's items do not carry their roles. */
const LANE_CHOICES: Array<{ value: BoardLanes | 'role'; label: string; unavailable?: string }> = [
  { value: 'none', label: 'None' },
  { value: 'parent', label: 'Parent' },
  { value: 'role', label: 'Role (unavailable)', unavailable: 'The board does not know an item’s roles, so it cannot split work by role.' },
  { value: 'priority', label: 'Priority' },
  { value: 'assignee', label: 'Assignee' },
];

const Board: Component = () => {
  const params = useParams();
  const projectId = () => params.id;
  const { vocabulary, project } = useProject();
  const vocab = useVocab();
  const { items, loading, refetch } = useProjectItems();
  const [, setSearchParams] = useSearchParams();
  const executions = useExecutionStore();

  // Each item's newest run, read once from the store the cards already watch.
  const newestRuns = createMemo(() => {
    const newest = new Map<string, ExecutionSummary>();
    for (const record of executions.requests().values()) {
      const summary = record.summary;
      if (!summary) continue;
      const prior = newest.get(summary.item_id);
      if (!prior || summary.created_at > prior.created_at) newest.set(summary.item_id, summary);
    }
    return newest;
  });
  const runOf = (item: Item): CardRun | undefined => cardRun(newestRuns().get(item.id), item.needs_review === true);
  const autoStart = useAutoStart(projectId);
  const waitingOf = (item: Item): WaitingReason | null => autoStart.waiting(item.id);
  // The project's limit on what waits for a person; a project whose settings cannot be read has none to show.
  const [autonomy] = createResource(projectId, (id) => (id ? api.autonomy.get(id).catch(() => null) : null));
  const waitingMax = (): number | null => autonomy()?.budgets?.waiting_max ?? null;

  const [runFilters, setRunFilters] = createSignal<ReadonlySet<RunFilter>>(new Set());
  const toggleRunFilter = (filter: RunFilter) =>
    setRunFilters((prior) => {
      const next = new Set(prior);
      if (!next.delete(filter)) next.add(filter);
      return next;
    });
  // Chosen in Settings → Display & accessibility, remembered in this browser.
  const alwaysPriority = () => getAlwaysPriority();
  const pointsWord = () => vocabulary()?.story_points?.toLowerCase();

  // A move shows at once as a patch over the item the server sent, and goes when the server answers.
  const [patches, setPatches] = createSignal<Record<string, Partial<Item>>>({});
  const patchItem = (id: string, patch: Partial<Item>) => setPatches((prior) => ({ ...prior, [id]: { ...prior[id], ...patch } }));
  const unpatchItem = (id: string) => setPatches(({ [id]: _gone, ...rest }) => rest);

  const allItems = createMemo((): Item[] => (items() ?? []).map((item) => (patches()[item.id] ? { ...item, ...patches()[item.id] } : item)));
  const itemsById = createMemo(() => new Map(allItems().map((item) => [item.id, item] as const)));
  // The server says which items hold work (`node`): groups are lane headers, work is the cards.
  const groups = createMemo(() => allItems().filter((item) => item.node === 'group'));
  const work = createMemo(() => allItems().filter((item) => item.node !== 'group'));
  const hasGroups = () => groups().length > 0;

  // The nearest group above a piece of work: its epic, as the card and the epic filter say it.
  const epicOf = (item: Item): Item | undefined =>
    ancestorsOf(item, itemsById()).reverse().find((ancestor) => ancestor.node === 'group') as Item | undefined;

  // What the board shows is filtered by an epic and a sprint; the columns are always the statuses.
  const NO_EPIC = '__none__';
  const [epicFilter, setEpicFilter] = createSignal<string>('');
  // Read beside the board, never in its way: the board does not wait for the sprints to draw.
  const [sprintList, setSprintList] = createSignal<Sprint[]>([]);
  createEffect(() => {
    const id = projectId();
    if (!id) return;
    void api.sprints.list(id).then((list) => setSprintList(Array.isArray(list) ? list : []), () => setSprintList([]));
  });
  const sprints = sprintList;
  const activeSprint = () => (sprints() ?? []).find((sprint) => sprint.status === 'active');
  // Undefined until the person chooses: then the active sprint, when there is one, is the board's default.
  const [sprintChoice, setSprintChoice] = createSignal<string | undefined>(undefined);
  const sprintFilter = () => sprintChoice() ?? activeSprint()?.id ?? '';
  const workInView = createMemo(() => {
    const epic = epicFilter();
    const sprint = sprintFilter();
    return work().filter((item) => {
      if (epic && (epic === NO_EPIC ? !!epicOf(item) : epicOf(item)?.id !== epic)) return false;
      if (sprint && (sprint === NO_EPIC ? !!item.sprint_id : item.sprint_id !== sprint)) return false;
      return true;
    });
  });
  const epicCounts = createMemo(() => {
    const counts = new Map<string, number>();
    for (const item of work()) {
      const id = epicOf(item)?.id ?? NO_EPIC;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  });

  // What the cards show and how tight they sit, remembered for this project.
  const [cardDisplay, setCardDisplaySignal] = createSignal<CardDisplay>(getCardDisplay(projectId()));
  createEffect(() => setCardDisplaySignal(getCardDisplay(projectId())));
  const changeCardDisplay = (next: CardDisplay) => {
    const pid = projectId();
    if (pid) setCardDisplay(pid, next);
    setCardDisplaySignal(next);
  };

  const [lanesStamp, setLanesStamp] = createSignal(0);
  const lanesChoice = (): BoardLanes => {
    lanesStamp();
    return hasGroups() ? (getBoardLanes(projectId()) ?? 'none') : 'none';
  };
  const chooseLanes = (lanes: BoardLanes) => {
    const pid = projectId();
    if (pid) setBoardLanes(pid, lanes);
    setLanesStamp((n) => n + 1);
  };

  // status name → category, for the column dot color.
  const categoryOf = (status: string): 'todo' | 'in_progress' | 'done' =>
    project()?.workflow.statuses.find((s) => s.name === status)?.category ?? 'todo';
  const dotColor = (status: string): string => statusDotColor(categoryOf(status));

  const [showCreateModal, setShowCreateModal] = createSignal(false);
  const [selectedColumn, setSelectedColumn] = createSignal<string | null>(null);
  const [createParent, setCreateParent] = createSignal<string | undefined>();
  const [activeContext, setActiveContext] = createSignal<ShortcutContext>('board');
  const [editingItem, setEditingItem] = createSignal<Item | null>(null);
  const [modalMode, setModalMode] = createSignal<'create' | 'edit'>('create');
  const [movingUnder, setMovingUnder] = createSignal<Item | null>(null);
  const [laneRefusal, setLaneRefusal] = createSignal<{ lane: string; message: string } | null>(null);

  // Columns keyed by status, as ForById keys cards by id: a refetch builds new
  // column objects, and a column keyed by object would rebuild every card.
  const columns = createMemo(() => {
    const statuses = [...(project()?.workflow.statuses ?? [])].sort((a, b) => a.order - b.order);
    const byStatus = new Map<string, Item[]>(statuses.map((s) => [s.name, []]));
    for (const item of workInView()) {
      // A status the workflow no longer has lands in the first column.
      (byStatus.get(item.status) ?? (statuses[0] ? byStatus.get(statuses[0].name) : undefined))?.push(item);
    }
    return statuses.map((s): ColumnModel & { id: string } => ({ id: s.name, status: s.name, wip_limit: s.wip_limit, items: byStatus.get(s.name) ?? [] }));
  });
  const statusNames = createMemo(() => columns().map((column) => column.id));

  // The lane each piece of work is in, when the board is split by parent: the nearest group above it.
  const laneOfWork = createMemo(() => {
    const lanes = new Map<string, string>();
    for (const item of work()) {
      const group = ancestorsOf(item, itemsById()).reverse().find((ancestor) => ancestor.node === 'group');
      lanes.set(item.id, group?.id ?? NO_PARENT);
    }
    return lanes;
  });

  const lanes = createMemo((): LaneModel[] => {
    const mode = lanesChoice();
    if (mode === 'none') return [];
    const pieces = workInView();
    if (mode === 'priority') {
      return PRIORITY_ORDER
        .map((p) => ({ id: `priority:${p}`, label: priorityLabel(p), items: pieces.filter((item) => item.priority === p) }))
        .filter((lane) => lane.items.length > 0);
    }
    if (mode === 'assignee') {
      const names = [...new Set(pieces.map((item) => item.assignee).filter((name): name is string => !!name))].sort((a, b) => a.localeCompare(b));
      const byName = names.map((name) => ({ id: `assignee:${name}`, label: name, items: pieces.filter((item) => item.assignee === name) }));
      const nobody = pieces.filter((item) => !item.assignee);
      return nobody.length > 0 ? [...byName, { id: 'assignee:', label: 'Unassigned', items: nobody }] : byName;
    }
    // Needs-you first, then open runs, then the parent's own order: the way a column orders its cards.
    const ordered = [...groups()].sort((a, b) =>
      (b.progress?.needs_you ?? 0) - (a.progress?.needs_you ?? 0)
      || (b.progress?.open_runs ?? 0) - (a.progress?.open_runs ?? 0)
      || a.sort_order - b.sort_order);
    const byGroup = ordered.map((group) => ({
      id: group.id, group, label: group.title, items: pieces.filter((item) => laneOfWork().get(item.id) === group.id),
    }));
    const loose = pieces.filter((item) => laneOfWork().get(item.id) === NO_PARENT);
    return loose.length > 0 ? [...byGroup, { id: NO_PARENT, label: 'No parent', items: loose }] : byGroup;
  });

  // Unique assignees across the board → toolbar avatar stack.
  const assignees = createMemo(() => [...new Set(work().map((item) => item.assignee).filter((name): name is string => !!name))]);
  const itemCount = () => workInView().length;
  const boardRunCounts = createMemo(() => countRuns(work().map(runOf)));
  // Auto-start stops at the waiting limit and says so on each task it holds back: the row shows that sentence once.
  const pausedReason = (): string | null => work().map(waitingOf).find((why) => why?.code === 'waiting_max')?.text ?? null;
  const shown = (columnItems: Item[]) => orderedShown(runOf, runFilters)(columnItems);

  // Real-time board updates via the reconnecting socket.
  const [sock, setSock] = createSignal<BoardSocket>();
  const socketStatus = (): SocketStatus => sock()?.status() ?? 'closed';

  createEffect(() => {
    const pid = projectId();
    if (!pid) { setSock(undefined); return; }
    const s = createBoardSocket(pid);
    const off = s.onEvent(() => {
      void refetch();
    });
    setSock(s);
    onCleanup(() => { off(); s.close(); });
  });

  // Resync when the connection comes back after dropping.
  let wasReconnecting = false;
  createEffect(() => {
    const st = socketStatus();
    if (st === 'reconnecting') wasReconnecting = true;
    else if (st === 'open' && wasReconnecting) {
      wasReconnecting = false;
      void refetch();
    }
  });

  useKeyboard(activeContext);
  createEffect(() => setActiveContext(showCreateModal() ? 'modal' : 'board'));

  createEffect(() => {
    keyboardManager.register('board', {
      key: 'n',
      description: 'Create new item',
      action: () => {
        const firstColumn = columns()[0];
        if (firstColumn) handleAddItem(firstColumn.status);
      },
    });
    keyboardManager.register('board', { key: 'r', description: 'Refresh board', action: () => refetch() });
    keyboardManager.register('modal', { key: 'Escape', description: 'Close modal', action: () => setShowCreateModal(false) });
  });

  /**
   * Changes an item and shows the change at once. If the server turns it down, the card goes back to
   * where it was and the server's sentence is shown on `refuseOn`'s lane, or as a toast when that lane
   * is not on the screen.
   */
  const changeItem = async (item: Item, patch: UpdateItem, shownAs: Partial<Item>, done: string, refuseOn?: string) => {
    setLaneRefusal(null);
    patchItem(item.id, shownAs);
    try {
      await api.items.update(item.id, patch);
      toast.success(done);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to move item';
      if (refuseOn && lanes().some((lane) => lane.id === refuseOn)) setLaneRefusal({ lane: refuseOn, message });
      else toast.error(message);
    }
    unpatchItem(item.id);
    await refetch();
  };

  /** A card is dropped on a column, in the lane `laneId` when the board is split by parent. */
  const handleItemDrop = async (itemId: string, newStatus?: string, laneId?: string) => {
    const item = work().find((i) => i.id === itemId);
    if (!item) return;
    const patch: UpdateItem = {};
    const shownAs: Partial<Item> = {};
    if (newStatus && newStatus !== item.status) { patch.status = newStatus; shownAs.status = newStatus; }
    let parent: Item | null | undefined;
    if (lanesChoice() === 'parent' && laneId && laneId !== laneOfWork().get(item.id)) {
      parent = laneId === NO_PARENT ? null : itemsById().get(laneId);
      patch.parent_id = parent?.id ?? null;
      shownAs.parent_id = parent?.id ?? null;
    }
    if (Object.keys(patch).length === 0) return;
    const done = parent !== undefined
      ? `${patch.status ? `Item moved to ${patch.status}, ` : 'Item moved '}${parent ? `under ${parent.title}` : 'out of its group'}`
      : `Item moved to ${patch.status}`;
    await changeItem(item, patch, shownAs, done, laneId);
  };

  // The menu's move: the same action as a drop, then the keyboard lands on the
  // card in its new column, which is a new element, so focus would be lost.
  const handleMoveItem = async (itemId: string, newStatus: string) => {
    await handleItemDrop(itemId, newStatus);
    document.querySelector<HTMLElement>(`[data-item-id="${itemId}"] [aria-label="Move to…"]`)?.focus();
  };

  /** The picker's answer: the item goes under the parent, or to the top of the project. */
  const handleMoveUnder = async (item: Item, parent: Item | null) => {
    setMovingUnder(null);
    const target = parent?.id ?? NO_PARENT;
    await changeItem(
      item,
      { parent_id: parent?.id ?? null },
      { parent_id: parent?.id ?? null },
      parent ? `${item.title} moved under ${parent.title}` : `${item.title} moved out of its group`,
      item.node === 'group' ? item.id : target,
    );
  };

  const handleGroupStatus = async (group: Item, status: string) => {
    await changeItem(group, { status }, { status }, `${group.title} is now ${status}`);
  };

  const handleAddItem = (status: string, parentId?: string) => {
    setModalMode('create');
    setEditingItem(null);
    setSelectedColumn(status);
    setCreateParent(parentId);
    setShowCreateModal(true);
  };

  const handleEditItem = (item: Item) => setSearchParams({ item: item.id });

  onMount(() => {
    const onItemUpdated = () => void refetch();
    window.addEventListener(ITEM_UPDATED_EVENT, onItemUpdated);
    onCleanup(() => window.removeEventListener(ITEM_UPDATED_EVENT, onItemUpdated));
  });

  // The width of the board's own view, so a lane's header can stay in sight while its columns scroll sideways.
  const [viewWidth, setViewWidth] = createSignal<number>();
  let lanesScroller: HTMLDivElement | undefined;
  createEffect(() => {
    if (lanesChoice() === 'none' || typeof ResizeObserver === 'undefined' || !lanesScroller) return;
    const el = lanesScroller;
    const measure = () => setViewWidth(Math.max(0, el.clientWidth - 48));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    onCleanup(() => observer.disconnect());
  });

  const liveLabel = () =>
    socketStatus() === 'open' ? 'Live'
      : socketStatus() === 'connecting' || socketStatus() === 'reconnecting' ? 'Connecting…'
        : 'Offline';
  // Realtime pill: soft fill + ink text + dot, per connection state.
  const livePill = (): { bg: string; fg: string; dot: string } =>
    socketStatus() === 'open'
      ? { bg: 'var(--color-success-100)', fg: 'var(--color-success-600)', dot: 'var(--color-success-600)' }
      : socketStatus() === 'closed'
        ? { bg: 'var(--color-bg-subtle)', fg: 'var(--color-text-secondary)', dot: 'var(--color-text-tertiary)' }
        : { bg: 'var(--color-warning-100)', fg: 'var(--color-warning-600)', dot: 'var(--color-warning-600)' };

  const cardWiring = (): CardWiring => ({
    statuses: statusNames(),
    onMoveItem: handleMoveItem,
    onEditItem: handleEditItem,
    onMoveUnder: hasGroups() ? setMovingUnder : undefined,
    runOf,
    waitingOf,
    alwaysPriority: alwaysPriority(),
    cardDisplay: cardDisplay(),
  });

  /** The columns of one lane: a cell per status, each a drop target for the lane. */
  const laneCells = (lane: () => LaneModel): JSX.Element => {
    const members = createMemo(() => new Set(lane().items.map((item) => item.id)));
    return (
      <Show
        when={lane().items.length > 0 || !lane().group}
        fallback={<EmptyLane group={lane().group!} onDropItem={(itemId) => handleItemDrop(itemId, undefined, lane().id)} />}
      >
        <div style={{ display: 'flex', gap: '14px', 'align-items': 'flex-start', padding: '0 12px 10px' }}>
          <ForById each={columns()}>
            {(column) => {
              const cellItems = () => column().items.filter((item) => members().has(item.id));
              return (
                // The cell is the column's own stripe: it draws nothing of its own.
                <div style={{ width: 'var(--board-column-width)', 'flex-shrink': 0, padding: '4px 10px' }}>
                  <CardList
                    {...cardWiring()}
                    shown={shown(cellItems())}
                    total={cellItems().length}
                    label={`${column().status}, ${lane().label}`}
                    inLane
                    started={categoryOf(column().status) !== 'todo'}
                    onDropItem={(itemId) => handleItemDrop(itemId, column().status, lane().id)}
                  />
                </div>
              );
            }}
          </ForById>
        </div>
      </Show>
    );
  };

  return (
    <div style={{ flex: 1, display: 'flex', 'flex-direction': 'column', 'min-width': 0, 'min-height': 0 }}>
      {/* board toolbar */}
      <div style={{ 'flex-shrink': 0, padding: '24px 24px 16px', display: 'flex', 'align-items': 'center', gap: '12px', 'flex-wrap': 'wrap' }}>
        <h1 class="text-title" style={{ margin: 0, color: 'var(--color-text-primary)' }}>
          {vocab.t('board')}
        </h1>
        <Show when={sock()}>
          <span class="text-small" style={{
            display: 'inline-flex', 'align-items': 'center', gap: '6px', 'font-weight': 600,
            color: livePill().fg, background: livePill().bg,
            padding: '3px 10px', 'border-radius': 'var(--radius-sm)', 'white-space': 'nowrap',
          }}>
            <span style={{
              width: '7px', height: '7px', 'border-radius': '50%', background: livePill().dot,
              'box-shadow': socketStatus() === 'open' ? '0 0 0 3px color-mix(in srgb, var(--color-success-600) 22%, transparent)' : 'none',
              animation: socketStatus() === 'open' ? 'tk-pulse 2s ease-in-out infinite' : 'none',
            }} />
            {liveLabel()}
          </span>
        </Show>
        <span class="text-small" style={{ display: 'inline-flex', gap: '4px', color: 'var(--color-text-secondary)' }}>
          <span style={{ color: 'var(--color-text-tertiary)' }}>·</span>
          <span>{itemCount() === work().length ? `${itemCount()} ${itemCount() === 1 ? 'item' : 'items'}` : `${itemCount()} of ${work().length} items`}</span>
        </span>
        <div style={{ flex: 1 }} />
        <Show when={assignees().length > 0}>
          <AvatarStack names={assignees()} max={5} />
        </Show>
        {/* A row of its own: what the board shows (filters), then how it is laid out (Group by). */}
        <div data-testid="board-filters" style={{ 'flex-basis': '100%', display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '10px 20px' }}>
        <Show when={hasGroups()}>
          <ToolbarSelect
            label="Epic"
            testId="board-epic"
            value={epicFilter()}
            onChange={setEpicFilter}
            options={[
              { value: '', label: 'All' },
              ...groups().map((group) => ({ value: group.id, label: `${group.title} (${epicCounts().get(group.id) ?? 0})` })),
              { value: NO_EPIC, label: `No epic (${epicCounts().get(NO_EPIC) ?? 0})` },
            ]}
          />
        </Show>
        <Show when={(sprints() ?? []).length > 0}>
          <ToolbarSelect
            label={vocab.t('sprint')}
            testId="board-sprint"
            value={sprintFilter()}
            onChange={setSprintChoice}
            options={[
              { value: '', label: 'All' },
              ...(sprints() ?? []).map((sprint) => ({ value: sprint.id, label: sprint.status === 'active' ? `${sprint.name} (current)` : sprint.name })),
              { value: NO_EPIC, label: `No ${vocab.t('sprint').toLowerCase()}` },
            ]}
          />
        </Show>
        <Show when={hasGroups()}>
          <label class="text-small" style={{ display: 'inline-flex', 'align-items': 'center', gap: '8px', color: 'var(--color-text-secondary)' }}>
            Group by
            <select
              data-testid="board-lanes"
              value={lanesChoice()}
              onChange={(e) => chooseLanes(e.currentTarget.value as BoardLanes)}
              class="focus:outline-none focus-visible:ring-2"
              style={{
                'min-height': '32px', padding: '0 12px', 'border-radius': 'var(--radius-md)', 'font-size': '0.8125rem',
                border: '1px solid var(--color-border-medium)', 'background-color': 'var(--color-bg-base)', color: 'var(--color-text-primary)',
                '--tw-ring-color': 'var(--color-focus-ring)',
              }}
            >
              <For each={LANE_CHOICES}>
                {(choice) => (
                  <option value={choice.value} disabled={!!choice.unavailable} title={choice.unavailable} selected={choice.value === lanesChoice()}>
                    {choice.label}
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
        <DisplayMenu value={cardDisplay()} onChange={changeCardDisplay} />
        </div>
      </div>

      <AgentStrip
        counts={boardRunCounts()}
        active={runFilters()}
        onToggle={toggleRunFilter}
        waiting={waitingCountOf(projectId() ?? '')}
        waitingHref={`/projects/${projectId()}/needs-you`}
        waitingMax={waitingMax()}
        pausedReason={pausedReason()}
      />

      <FirstRunBanner hasItems={itemCount() > 0 || hasGroups()} />

      <Show when={!loading()} fallback={<div style={{ padding: '6px 24px 24px', 'overflow-x': 'auto' }}><BoardLoadingSkeleton /></div>}>
        <Show
          when={projectId()}
          fallback={<div style={{ 'text-align': 'center', padding: '48px', color: 'var(--color-text-secondary)' }}>Please select a project from the Projects page</div>}
        >
          <Show when={columns().length > 0 && !hasGroups() && work().length === 0}>
            <div style={{ padding: '10px 24px 0' }}>
              <EmptyProjectGuide onAddItem={() => handleAddItem(columns()[0].status)} />
            </div>
          </Show>

          <Show
            when={lanesChoice() !== 'none'}
            fallback={
              // The last link of the height chain (Layout → WorkLayout → here): this
              // row takes what is left of the screen, so each column scrolls inside
              // itself and the horizontal bar sits at the bottom of the screen.
              <div
                role="group"
                aria-label="Board columns"
                tabindex={0}
                style={{
                  flex: 1, 'min-height': 0, display: 'flex', gap: '14px', 'align-items': 'flex-start',
                  'overflow-x': 'auto', 'overflow-y': 'hidden', 'scrollbar-gutter': 'stable', padding: '6px 24px 24px',
                  // The columns share the width there is, so a usual workflow fits on a laptop screen; past the
                  // narrowest readable column the row scrolls sideways.
                  '--board-column-width': `clamp(208px, calc((100% - ${14 * Math.max(0, columns().length - 1)}px) / ${Math.max(1, columns().length)}), 320px)`,
                }}
              >
                <ForById each={columns()}>
                  {(column) => (
                    <BoardColumnView
                      {...cardWiring()}
                      column={column()}
                      dotColor={dotColor(column().id)}
                      onItemDrop={(itemId, status) => handleItemDrop(itemId, status)}
                      onAddItem={handleAddItem}
                      started={categoryOf(column().id) !== 'todo'}
                      byId={hasGroups() ? itemsById() : undefined}
                      filters={runFilters()}
                      onToggleFilter={toggleRunFilter}
                    />
                  )}
                </ForById>
              </div>
            }
          >
            {/* Lanes: the whole board scrolls, down through the lanes and sideways through the columns. */}
            <div
              ref={lanesScroller}
              role="group"
              aria-label="Board lanes"
              tabindex={0}
              style={{ flex: 1, 'min-height': 0, 'overflow': 'auto', 'scrollbar-gutter': 'stable', padding: '0 24px 24px' }}
            >
              <div style={{ 'min-width': 'max-content', display: 'flex', 'flex-direction': 'column', position: 'relative' }}>
                {/* Each column is one panel from its head to the board's foot; the lanes are drawn across it, never between its parts. */}
                <div
                  aria-hidden="true"
                  data-testid="column-stripes"
                  style={{
                    position: 'absolute', inset: '6px 0 0 0', display: 'flex', gap: '14px', padding: '0 12px',
                    'pointer-events': 'none', 'z-index': 0,
                  }}
                >
                  <ForById each={columns()}>
                    {() => (
                      <div style={{
                        width: 'var(--board-column-width)', 'flex-shrink': 0, background: 'var(--color-bg-panel)',
                        'border-radius': 'var(--radius-lg)',
                      }} />
                    )}
                  </ForById>
                </div>
                <div
                  data-testid="lane-columns"
                  style={{
                    position: 'sticky', top: 0, 'z-index': 3, display: 'flex', gap: '14px', padding: '6px 12px 0',
                    background: 'var(--color-bg-app)',
                  }}
                >
                  <ForById each={columns()}>
                    {(column) => {
                      const headingId = createUniqueId();
                      return (
                        <div style={{
                          width: 'var(--board-column-width)', 'flex-shrink': 0, background: 'var(--color-bg-panel)',
                          'border-radius': 'var(--radius-lg) var(--radius-lg) 0 0',
                          padding: '10px 10px 8px', 'border-top': `3px solid ${dotColor(column().id)}`,
                          'border-bottom': '1px solid var(--color-border-light)',
                        }}>
                          <ColumnHead
                            column={column()}
                            headingId={headingId}
                            dotColor={dotColor(column().id)}
                            shown={shown(column().items).length}
                            runCounts={countRuns(column().items.map(runOf))}
                            filters={runFilters()}
                            onToggleFilter={toggleRunFilter}
                            onAddItem={(status) => handleAddItem(status)}
                          />
                        </div>
                      );
                    }}
                  </ForById>
                </div>
                <ForById each={lanes()}>
                  {(lane) => (
                    <Show
                      when={lane().group}
                      fallback={
                        <section aria-label={lane().label} data-testid="lane" data-lane={lane().id} style={{ position: 'relative', 'z-index': 1 }}>
                          <LaneLabel
                            label={lane().label}
                            count={lane().items.length}
                            refusal={laneRefusal()?.lane === lane().id ? laneRefusal()!.message : null}
                          />
                          {laneCells(lane)}
                        </section>
                      }
                    >
                      {(group) => (
                        <div data-testid="lane" data-lane={lane().id} style={{ position: 'relative', 'z-index': 1 }}>
                          <GroupHeader
                            group={group()}
                            byId={itemsById()}
                            density="lane"
                            statuses={project()?.workflow.statuses ?? []}
                            onStatusChange={(status) => void handleGroupStatus(group(), status)}
                            pointsWord={pointsWord()}
                            onAddItem={() => handleAddItem(columns()[0]?.status ?? '', group().id)}
                            onMoveUnder={() => setMovingUnder(group())}
                            defaultOpen={categoryOf(group().status) !== 'done'}
                            refusal={laneRefusal()?.lane === lane().id ? laneRefusal()!.message : null}
                            headerStyle={viewWidth() != null ? { position: 'sticky', left: '0', width: `${viewWidth()}px`, 'box-sizing': 'border-box' } : undefined}
                          >
                            {laneCells(lane)}
                          </GroupHeader>
                        </div>
                      )}
                    </Show>
                  )}
                </ForById>
              </div>
            </div>
          </Show>
        </Show>
      </Show>

      <Show when={projectId()}>
        <CreateItemModal
          isOpen={showCreateModal()}
          onClose={() => {
            setShowCreateModal(false);
            setSelectedColumn(null);
            setCreateParent(undefined);
            setEditingItem(null);
            setModalMode('create');
          }}
          onSuccess={() => refetch()}
          projectId={projectId()!}
          vocabulary={vocabulary()}
          itemTypes={project()?.item_types}
          initialStatus={selectedColumn() || undefined}
          parentId={createParent()}
          mode={modalMode()}
          existingItem={editingItem() || undefined}
        />
        <Modal isOpen={movingUnder() != null} onClose={() => setMovingUnder(null)} title={`Move under…: ${movingUnder()?.title ?? ''}`} size="md">
          <Show when={movingUnder()}>
            {(moving) => (
              <ParentPicker
                projectId={projectId()!}
                of={{ item: moving().id }}
                current={moving().parent_id ?? null}
                onPick={(parent) => void handleMoveUnder(moving(), parent ? (itemsById().get(parent.id) ?? null) : null)}
              />
            )}
          </Show>
        </Modal>
      </Show>
    </div>
  );
};

export default Board;
