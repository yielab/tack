import { A, useParams, useLocation, useNavigate } from '@solidjs/router';
import { createSignal, createEffect, on, onCleanup, onMount, Show, For, createResource, type Component } from 'solid-js';
import { api } from '../api';
import { getLastLens } from '../state/lastView';
import { openPalette } from '../state/commandPalette';
import { isDarkActive, toggleTheme } from '../state/theme';
import {
  BrandMark,
  IconSearch, IconList, IconSun, IconMoon,
  IconChevronDown, IconBell, type IconProps,
} from './icons';
import { PROJECT_DESTINATIONS, WORKSPACE_DESTINATIONS } from './destinations';
import KbdHint from './KbdHint';
import WaitingForYou from '../runWithAgent/WaitingForYou';
import AgentsOffline from '../agents/AgentsOffline';
import { waitingCountOf, sidebarRequests } from '../state/waiting';
import { openInbox, unreadUpdateCount } from '../state/notifications';
import { useVocab } from '../vocab/useVocab';

type Glyph = Component<IconProps>;

// The same amber as "Asking you" on the board: one thing that waits on a person has one colour.
const countPill = {
  'min-width': '1.125rem', padding: '0 5px', 'border-radius': 'var(--radius-sm)', 'text-align': 'center' as const,
  'font-size': 'var(--text-caption)', 'font-weight': 700,
  background: 'var(--run-needs-soft)', color: 'var(--run-needs-ink)', 'box-shadow': 'inset 0 0 0 1px var(--run-needs-line)',
};

/** A nav row: icon + label (and a count when something waits), active = accent-soft. */
const NavButton: Component<{
  href: string;
  icon: Glyph;
  label: string;
  end?: boolean;
  /** What waits behind the row; nothing is drawn for 0. */
  count?: number;
  onClick?: () => void;
}> = (p) => {
  const location = useLocation();
  // On an item's page the view it was opened from stays marked, so the sidebar still says where you are.
  const fromView = () => /\/projects\/[^/]+\/items\//.test(location.pathname) && p.href.endsWith(`/${getLastLens()}`)
    && p.href.startsWith(location.pathname.split('/items/')[0]);
  const active = () => (p.end ? location.pathname === p.href : location.pathname.startsWith(p.href) || fromView());
  return (
    <A
      href={p.href}
      onClick={p.onClick}
      style={{
        width: '100%',
        display: 'flex',
        'align-items': 'center',
        gap: '10px',
        padding: '6px 12px',
        'border-radius': 'var(--radius-md)',
        'font-size': 'var(--text-lead)',
        'font-weight': active() ? 600 : 500,
        'margin-bottom': '1px',
        background: active() ? 'var(--color-accent-soft)' : 'transparent',
        color: active() ? 'var(--color-accent-ink)' : 'var(--color-text-primary)',
      }}
      onMouseEnter={(e) => { if (!active()) e.currentTarget.style.background = 'var(--color-bg-app)'; }}
      onMouseLeave={(e) => { if (!active()) e.currentTarget.style.background = 'transparent'; }}
    >
      <p.icon size={16} />
      <span style={{ flex: 1, 'text-align': 'left' }}>{p.label}</span>
      <Show when={(p.count ?? 0) > 0}>
        <span data-testid="nav-count" aria-hidden="true" style={{ ...countPill }}>{p.count}</span>
        <span class="sr-only">{`, ${p.count} waiting`}</span>
      </Show>
    </A>
  );
};

const SectionLabel: Component<{ label: string }> = (p) => (
  <div style={{ padding: '6px 10px 4px' }}>
    <span style={{
      'font-size': 'var(--text-micro)', 'font-weight': 700, 'letter-spacing': '.12em',
      'text-transform': 'uppercase', color: 'var(--color-text-tertiary)',
    }}>{p.label}</span>
  </div>
);

/** A group's heading inside the project's views: quieter than a section's, so the two levels read apart. */
const SubLabel: Component<{ label: string }> = (p) => (
  <div style={{ padding: '10px 10px 3px 12px' }}>
    <span style={{ 'font-size': 'var(--text-micro)', 'font-weight': 600, color: 'var(--color-text-tertiary)' }}>{p.label}</span>
  </div>
);

const Sidebar: Component = () => {
  const params = useParams();
  const navigate = useNavigate();
  const { t } = useVocab();
  const [isOpen, setIsOpen] = createSignal(false);
  const close = () => setIsOpen(false);

  // Below `lg` the panel slides off-canvas. While it is off, it must leave
  // the Tab order too, or the keyboard lands on links no one can see.
  const desktopQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(min-width: 1024px)')
    : null;
  const [isDesktop, setIsDesktop] = createSignal(desktopQuery?.matches ?? true);
  if (desktopQuery) {
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    desktopQuery.addEventListener('change', onChange);
    onCleanup(() => desktopQuery.removeEventListener('change', onChange));
  }
  const offCanvas = () => !isDesktop() && !isOpen();

  createEffect(() => {
    if (!isOpen()) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    onCleanup(() => document.removeEventListener('keydown', onKey));
  });

  const currentProjectId = () => params.id as string | undefined;
  const [projects, { refetch: refetchProjects }] = createResource(() => api.projects.list());
  // A project made after the list was read is missing from it, and the switcher would show no name:
  // read the list again, once for each project that is not in it.
  let refetchedFor: string | undefined;
  createEffect(() => {
    const id = currentProjectId();
    if (!id || projects.loading || projects.error || refetchedFor === id) return;
    if (projects()?.some((p) => p.id === id)) return;
    refetchedFor = id;
    void refetchProjects();
  });
  const [health] = createResource(() => api.system.health());

  // The top bar's indicator asks for the list; on a narrow screen the sidebar is off-canvas until it comes.
  createEffect(on(sidebarRequests, () => setIsOpen(true), { defer: true }));

  const handleProjectSwitch = (id: string) => {
    navigate(`/projects/${id}/${getLastLens()}`);
    close();
  };

  // The nav scrolls when the window is shorter than its links; a fade under its lower edge says there
  // is more below (the links last in the list, such as Agents and Settings, are cut by that edge).
  let navEl: HTMLElement | undefined;
  const [moreBelow, setMoreBelow] = createSignal(false);
  const measureNav = () => {
    if (navEl) setMoreBelow(navEl.scrollHeight - navEl.scrollTop - navEl.clientHeight > 1);
  };
  onMount(() => {
    if (!navEl) return;
    measureNav();
    navEl.addEventListener('scroll', measureNav, { passive: true });
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measureNav);
    resize?.observe(navEl);
    const mutation = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(measureNav);
    mutation?.observe(navEl, { childList: true, subtree: true });
    onCleanup(() => {
      navEl?.removeEventListener('scroll', measureNav);
      resize?.disconnect();
      mutation?.disconnect();
    });
  });

  const inner = (
    <div style={{ display: 'flex', 'flex-direction': 'column', height: '100%' }}>
      {/* brand */}
      <div style={{ padding: '20px 20px 14px', display: 'flex', 'align-items': 'center', gap: '10px' }}>
        <BrandMark size={30} />
        <div style={{ display: 'flex', 'flex-direction': 'column', 'line-height': '1' }}>
          <span style={{ 'font-family': 'var(--font-heading)', 'font-weight': 'var(--font-heading-weight)', 'font-size': 'var(--text-section)', color: 'var(--color-text-primary)' }}>Tack</span>
          <span style={{ 'font-size': 'var(--text-micro)', 'font-weight': 700, 'letter-spacing': '.14em', 'text-transform': 'uppercase', color: 'var(--color-text-tertiary)', 'margin-top': '3px' }}>self-hosted</span>
        </div>
        {/* The bell holds updates to read; what waits for a person is counted once, under Waiting for you. */}
        <button
          type="button"
          data-testid="inbox-bell"
          onClick={() => { openInbox(); close(); }}
          aria-label={unreadUpdateCount() > 0 ? `Inbox, ${unreadUpdateCount()} unread ${unreadUpdateCount() === 1 ? 'update' : 'updates'}` : 'Inbox'}
          title="Inbox: updates and what waits for you"
          style={{
            'margin-left': 'auto', position: 'relative', display: 'flex', 'align-items': 'center', 'justify-content': 'center',
            width: '30px', height: '30px', 'border-radius': 'var(--radius-md)', cursor: 'pointer',
            border: 'none', background: 'var(--color-bg-app)', color: 'var(--color-text-secondary)',
          }}
        >
          <IconBell size={15} />
          <Show when={unreadUpdateCount() > 0}>
            <span
              data-testid="inbox-count"
              aria-hidden="true"
              style={{
                position: 'absolute', top: '6px', right: '6px', width: '7px', height: '7px',
                'border-radius': 'var(--radius-pill)', background: 'var(--color-primary-600)',
                'box-shadow': '0 0 0 2px var(--color-bg-app)',
              }}
            />
          </Show>
        </button>
      </div>

      {/* workspace */}
      <div style={{ padding: '0 14px 10px' }}>
        <div style={{
          width: '100%', display: 'flex', 'align-items': 'center', gap: '8px',
          padding: '8px 14px', 'border-radius': 'var(--radius-md)',
          background: 'var(--color-bg-app)',
        }}>
          <span style={{ width: '8px', height: '8px', 'border-radius': 'var(--radius-pill)', background: health() ? 'var(--color-success-600)' : 'var(--color-text-tertiary)', 'flex-shrink': 0 }} />
          <span style={{ flex: 1, 'text-align': 'left', 'font-size': 'var(--text-small)', 'font-weight': 600, color: 'var(--color-text-primary)' }}>Local workspace</span>
          <span style={{ 'font-family': 'var(--font-mono)', 'font-size': 'var(--text-micro)', color: 'var(--color-text-tertiary)' }}>tack.db</span>
        </div>
      </div>

      <AgentsOffline onNavigate={close} />

      {/* search trigger */}
      <div style={{ padding: '0 14px 14px' }}>
        <button
          onClick={() => { openPalette(); close(); }}
          style={{
            width: '100%', display: 'flex', 'align-items': 'center', gap: '8px',
            padding: '8px 14px', 'border-radius': 'var(--radius-md)', cursor: 'pointer',
            border: '1px solid var(--color-border-strong)', background: 'transparent',
            'font-family': 'inherit', color: 'var(--color-text-secondary)',
          }}
        >
          <IconSearch size={15} />
          <span style={{ flex: 1, 'text-align': 'left', 'font-size': 'var(--text-small)' }}>Search…</span>
          <KbdHint>⌃/</KbdHint>
        </button>
      </div>

      {/* nav */}
      <div style={{ position: 'relative', flex: 1, 'min-height': 0, display: 'flex', 'flex-direction': 'column' }}>
      <nav ref={navEl} aria-label="Main" style={{ flex: 1, 'min-height': 0, 'overflow-y': 'auto', padding: '0 14px' }}>
        <WaitingForYou projects={projects()} onNavigate={close} />
        <Show when={currentProjectId()}>
          <SectionLabel label="Project" />

          {/* project switcher */}
          <div style={{ padding: '0 0 6px' }}>
            <div style={{ position: 'relative' }}>
              <select
                aria-label="Switch project"
                value={currentProjectId()}
                onChange={(e) => handleProjectSwitch(e.currentTarget.value)}
                style={{
                  width: '100%', appearance: 'none', cursor: 'pointer',
                  padding: '8px 32px 8px 14px', 'border-radius': 'var(--radius-md)',
                  border: 'none', background: 'var(--color-bg-app)',
                  'font-family': 'inherit', 'font-size': 'var(--text-lead)', 'font-weight': 600,
                  color: 'var(--color-text-primary)',
                }}
              >
                {/* `selected` per option: the select's own value is set before
                    the project list arrives, so it would show the first one. */}
                <For each={projects()}>{(p) => <option value={p.id} selected={p.id === currentProjectId()}>{p.name}</option>}</For>
              </select>
              <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', 'pointer-events': 'none', color: 'var(--color-text-tertiary)', display: 'flex' }}>
                <IconChevronDown size={13} />
              </span>
            </div>
          </div>

          <For each={PROJECT_DESTINATIONS}>
            {(d) => (
              <>
              <Show when={d.group}>{(group) => <SubLabel label={group()} />}</Show>
              <NavButton
                href={d.path(currentProjectId() ?? '')}
                icon={d.icon}
                label={d.label(t)}
                count={d.id === 'needs-you' ? waitingCountOf(currentProjectId() ?? '') : undefined}
                onClick={close}
              />
              </>
            )}
          </For>

          <div style={{ height: '1px', background: 'var(--color-border-light)', margin: '10px 10px' }} />
        </Show>

        <SectionLabel label="Workspace" />
        <For each={WORKSPACE_DESTINATIONS}>
          {(d) => <NavButton href={d.path('')} end={d.end} icon={d.icon} label={d.label(t)} onClick={close} />}
        </For>
      </nav>
      <Show when={moreBelow()}>
        <div
          data-testid="nav-more"
          aria-hidden="true"
          style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, height: '34px', 'pointer-events': 'none',
            background: 'linear-gradient(to bottom, transparent, var(--color-bg-sidebar))',
          }}
        />
      </Show>
      </div>

      {/* footer: theme + display settings + identity */}
      <div style={{ padding: '10px 18px 16px', display: 'flex', 'flex-direction': 'column', gap: '14px' }}>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDarkActive() ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDarkActive() ? 'Switch to light theme' : 'Switch to dark theme'}
            style={{
              width: '30px', height: '30px', 'border-radius': 'var(--radius-md)', cursor: 'pointer',
              border: 'none', background: 'var(--color-bg-app)',
              display: 'flex', 'align-items': 'center', 'justify-content': 'center',
              color: 'var(--color-text-secondary)',
            }}
          >
            <Show when={isDarkActive()} fallback={<IconSun size={15} />}><IconMoon size={15} /></Show>
          </button>
          <A
            href="/settings#display"
            onClick={close}
            style={{ flex: 1, 'text-align': 'right', 'font-size': 'var(--text-caption)', color: 'var(--color-text-secondary)' }}
          >
            Display &amp; accessibility
          </A>
        </div>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '9px', padding: '2px' }}>
          <span style={{ width: '28px', height: '28px', 'border-radius': 'var(--radius-pill)', background: 'var(--color-primary-600)', color: 'var(--color-on-accent)', display: 'flex', 'align-items': 'center', 'justify-content': 'center', 'font-family': 'var(--font-heading)', 'font-weight': 'var(--font-heading-weight)', 'font-size': '14px', 'flex-shrink': 0 }}>T</span>
          <div style={{ flex: 1, 'line-height': '1.3', 'min-width': 0 }}>
            <div style={{ 'font-size': 'var(--text-small)', 'font-weight': 600, color: 'var(--color-text-primary)', 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' }}>Local</div>
            <div style={{ 'font-family': 'var(--font-mono)', 'font-size': 'var(--text-micro)', color: 'var(--color-text-tertiary)' }}>{health() ? `v${health()!.version} · single token` : 'single token'}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div
        class="lg:hidden fixed top-0 left-0 right-0 z-20 border-b flex items-center justify-between px-4 py-3"
        style={{ background: 'var(--color-bg-elevated)', 'border-color': 'var(--color-border-light)', 'box-shadow': 'var(--shadow-sm)' }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
          <BrandMark size={24} />
          <span style={{ 'font-family': 'var(--font-heading)', 'font-weight': 'var(--font-heading-weight)', 'font-size': 'var(--text-section)', color: 'var(--color-text-primary)' }}>Tack</span>
        </div>
        <button type="button" onClick={() => setIsOpen(!isOpen())} class="p-2 rounded-md" style={{ color: 'var(--color-text-secondary)' }} aria-label="Menu" aria-controls="sidebar" aria-expanded={isOpen() ? 'true' : 'false'}>
          <Show when={isOpen()} fallback={<IconList size={22} />}><IconChevronDown size={22} /></Show>
        </button>
      </div>

      {/* Sidebar panel */}
      <div
        class={`fixed inset-y-0 left-0 z-10 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static ${isOpen() ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ width: '15.75rem', 'max-width': '85vw', 'flex-shrink': 0, background: 'var(--color-bg-sidebar)' }}
        id="sidebar"
        inert={offCanvas() ? true : undefined}
      >
        {inner}
      </div>

      {/* Mobile overlay */}
      <Show when={isOpen()}>
        <div class="fixed inset-0 z-0 lg:hidden" style={{ background: 'var(--color-bg-overlay)' }} onClick={close} />
      </Show>
    </>
  );
};

export default Sidebar;
