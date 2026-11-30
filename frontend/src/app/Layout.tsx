import { type Component, type JSX, lazy, Show, createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import { useSearchParams, useNavigate, useParams, useLocation } from '@solidjs/router';
import Sidebar from '../shared/ui/Sidebar';
import SearchBar from '../shared/ui/SearchBar';
import ToastContainer from '../shared/ui/ToastContainer';
import SessionEndedBanner from '../shared/ui/SessionEndedBanner';
import Breadcrumb from '../shared/ui/Breadcrumb';
import Button from '../shared/ui/Button';
import HelpButton from '../shared/ui/HelpButton';
import { WaitingBadge } from '../shared/runWithAgent/WaitingForYou';
import { ProjectProvider } from '../shared/state/projectContext';
import type { Command } from '../shared/ui/CommandPalette';
import { paletteOpen, openPalette, closePalette } from '../shared/state/commandPalette';
import { IconPlus } from '../shared/ui/icons';
import { PROJECT_DESTINATIONS, WORKSPACE_DESTINATIONS } from '../shared/ui/destinations';
import { useProject } from '../shared/state/projectContext';
import { useVocab } from '../shared/vocab/useVocab';
import { pageOf } from './pages';
import InboxDrawer from '../features/notifications/InboxDrawer';
import { titleWithCount, useNotifications } from '../shared/state/notifications';
import { waitingCount } from '../shared/state/waiting';

const ItemDetailDrawer = lazy(() => import('../features/item-detail/ItemDetailDrawer'));
// The palette and the create dialogs open on demand, so they stay out of the entry bundle.
const CommandPalette = lazy(() => import('../shared/ui/CommandPalette'));
const CreateItemModal = lazy(() => import('../features/board/CreateItemModal'));
const CreateProjectModal = lazy(() => import('../features/projects/CreateProjectModal'));

interface LayoutProps {
  children?: JSX.Element;
}

const VIEW_LABELS: Record<string, string> = {
  'needs-you': 'Waiting for you', board: 'Board', orchestration: 'Orchestration', list: 'List', timeline: 'Timeline', sprint: 'Sprint',
  overview: 'Overview', threads: 'Threads', settings: 'Settings',
};

// Views whose document-title label comes from the project vocabulary.
const VOCAB_VIEW_KEYS: Record<string, string> = { sprint: 'sprint', orchestration: 'orchestration' };

/** Inner layout — needs router context, so lives inside ProjectProvider. */
const LayoutInner: Component<LayoutProps> = (props) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const params = useParams();
  const location = useLocation();
  const { project, vocabulary } = useProject();
  const { t } = useVocab();

  const projectId = () => params.id as string | undefined;

  useNotifications();

  // The board manages its own full-height horizontal-scroll layout: the height
  // chain runs from here through WorkLayout and the board to each column.
  const fullBleed = () => location.pathname.endsWith('/board');
  // An item's page holds a story and a column of properties beside it: it takes a wider column.
  const wide = () => /\/items\/[^/]+\/?$/.test(location.pathname);

  // document.title — "(n) <Project> — <View> · Tack", the count being what is open in the inbox
  createEffect(() => {
    const path = location.pathname;
    const segments = path.split('/').filter(Boolean);
    const view = [...Object.keys(VIEW_LABELS)].find(v => segments.includes(v));
    const proj = project();

    let title = 'Tack';
    if (proj && view) {
      const viewLabel = VOCAB_VIEW_KEYS[view] ? t(VOCAB_VIEW_KEYS[view]) : VIEW_LABELS[view];
      title = `${proj.name} — ${viewLabel} · Tack`;
    } else if (proj) {
      title = `${proj.name} · Tack`;
    } else {
      title = `${pageOf(path).label} · Tack`;
    }
    document.title = titleWithCount(title, waitingCount());
  });

  // Context-aware + New
  const [showNewItem, setShowNewItem] = createSignal(false);
  const [showNewProject, setShowNewProject] = createSignal(false);

  // Ctrl+K opens the command palette (Ctrl+/ is owned by SearchBar → focus).
  onMount(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener('keydown', handler);
    onCleanup(() => window.removeEventListener('keydown', handler));
  });

  const globalCommands = (): Command[] => {
    const pid = projectId();
    const cmds: Command[] = [];

    if (pid) {
      cmds.push({ id: 'new-item', label: 'New Item', icon: IconPlus, shortcut: 'N', group: 'Actions', action: () => setShowNewItem(true) });
      for (const d of PROJECT_DESTINATIONS) {
        cmds.push({ id: `go-${d.id}`, label: d.label(t), icon: d.icon, group: 'Project', action: () => navigate(d.path(pid)) });
      }
    }
    for (const d of WORKSPACE_DESTINATIONS) {
      cmds.push({ id: `go-${d.id}`, label: d.label(t), icon: d.icon, group: 'Workspace', action: () => navigate(d.path(pid ?? '')) });
    }
    cmds.push({ id: 'new-project', label: 'New Project', icon: IconPlus, group: 'Actions', action: () => setShowNewProject(true) });

    return cmds;
  };

  return (
    <div class="flex h-screen" style={{ 'background-color': 'var(--color-bg-app)' }}>
      {/* First stop for the keyboard: past the sidebar and the top bar. A
          handler rather than a #fragment, which the router would navigate. */}
      <a
        href="#main"
        onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}
        class="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-md focus:px-4 focus:py-2 focus:text-small focus:font-semibold"
        style={{ 'background-color': 'var(--color-bg-elevated)', color: 'var(--color-text-primary)', 'box-shadow': 'var(--shadow-lg)' }}
      >
        Skip to content
      </a>
      <Sidebar />

      <div class="flex-1 overflow-clip pt-14 lg:pt-0 flex flex-col min-w-0">
        {/* Top bar */}
        <header
          class="sticky top-0 z-40 flex items-center gap-3.5"
          style={{
            'min-height': '3.625rem',
            'flex-shrink': 0,
            padding: '0 24px',
            'background-color': 'var(--color-bg-app)',
            'border-bottom': '1px solid var(--color-border-light)',
          }}
        >
          <Breadcrumb />

          <div style={{ flex: 1 }} />

          {/* item search */}
          <div class="hidden sm:block">
            <SearchBar projectId={projectId()} />
          </div>

          {/* New: an item inside a project, a project outside one */}
          <Button
            size="sm"
            onClick={() => projectId() ? setShowNewItem(true) : setShowNewProject(true)}
            title={projectId() ? 'New item' : 'New project'}
          >
            <IconPlus size={14} /> New
          </Button>

          <WaitingBadge />

          <HelpButton />

          {/* ⌃K trigger */}
          <button
            type="button"
            onClick={() => openPalette()}
            aria-label="⌃K Command palette"
            title="Command palette"
            style={{
              display: 'flex', 'align-items': 'center', padding: '6px 10px',
              'border-radius': 'var(--radius-md)', cursor: 'pointer',
              border: '1px solid var(--color-border-light)', background: 'transparent',
              color: 'var(--color-text-secondary)', 'font-family': 'var(--font-mono)', 'font-size': 'var(--text-micro)',
            }}
          >
            ⌃K
          </button>
        </header>

        <SessionEndedBanner />

        {/* Board is full-bleed (own scroll); other views get the centered column. */}
        <main id="main" tabindex={-1} class="flex-1 min-h-0 min-w-0 flex flex-col focus:outline-none">
          <Show
            when={fullBleed()}
            fallback={
              // The page's own scroll: focusable, so a page that overflows and holds
              // nothing focusable can still be scrolled from the keyboard (the board's
              // columns do the same).
              <div
                role="group"
                aria-label="Page content"
                tabindex={0}
                class="flex-1 overflow-auto"
              >
                {/* The scroll spans the whole width, so its bar sits at the window's edge; the column is centred inside it. */}
                <div class={`container mx-auto px-4 py-6 ${wide() ? 'max-w-[96rem]' : 'max-w-7xl'}`}>{props.children}</div>
              </div>
            }
          >
            <div class="flex-1 min-h-0 min-w-0 flex flex-col overflow-clip">{props.children}</div>
          </Show>
        </main>
      </div>

      {/* Global command palette */}
      <Show when={paletteOpen()}>
        <CommandPalette
          isOpen={paletteOpen()}
          onClose={closePalette}
          commands={globalCommands()}
        />
      </Show>

      {/* Context-aware create modals */}
      <Show when={showNewItem() && projectId()}>
        <CreateItemModal
          isOpen={showNewItem()}
          onClose={() => setShowNewItem(false)}
          onSuccess={() => setShowNewItem(false)}
          projectId={projectId()!}
          vocabulary={vocabulary()}
          itemTypes={project()?.item_types}
        />
      </Show>
      <Show when={showNewProject()}>
        <CreateProjectModal
          isOpen={showNewProject()}
          onClose={() => setShowNewProject(false)}
          onSuccess={() => setShowNewProject(false)}
        />
      </Show>

      {/* Item detail drawer */}
      <Show when={searchParams.item}>
        <ItemDetailDrawer />
      </Show>

      <InboxDrawer />

      <ToastContainer />
    </div>
  );
};

const Layout: Component<LayoutProps> = (props) => (
  <ProjectProvider>
    <LayoutInner>{props.children}</LayoutInner>
  </ProjectProvider>
);

export default Layout;
