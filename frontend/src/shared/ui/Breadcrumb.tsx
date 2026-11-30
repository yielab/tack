import { Show } from 'solid-js';
import { A, useLocation } from '@solidjs/router';
import { useProject } from '../state/projectContext';
import { useVocab } from '../vocab/useVocab';
import { pageOf } from '../../app/pages';
import { getLastLens } from '../state/lastView';
import { shortItemId } from '../shortItemId';

// The project's views. `sprint` matches the singular `/sprint`
// route and is relabelled via the project vocabulary.
const LENS_LABELS: Record<string, string> = {
  board: 'Board', orchestration: 'Orchestration', list: 'List', timeline: 'Timeline', sprint: 'Plan',
};
const DEST_LABELS: Record<string, string> = {
  'needs-you': 'Waiting for you', overview: 'Overview', threads: 'Threads', settings: 'Settings',
};

export default function Breadcrumb() {
  const location = useLocation();
  const { project } = useProject();
  const { t } = useVocab();

  const lensLabel = (): string => {
    const lens = getLastLens();
    return lens === 'orchestration' ? t(lens) : LENS_LABELS[lens];
  };

  const section = (): string | null => {
    const p = location.pathname;
    const lens = Object.keys(LENS_LABELS).find(l => p.endsWith(`/${l}`) || p.includes(`/${l}/`));
    if (lens === 'sprint') return 'Plan';
    if (lens === 'orchestration') return t(lens);
    if (lens) return LENS_LABELS[lens];
    const dest = Object.keys(DEST_LABELS).find(d => p.endsWith(`/${d}`));
    if (dest) return DEST_LABELS[dest];
    return null;
  };

  // On an item's page the trail ends "<view> › <id>": the view last used, which the link goes back to.
  const itemId = (): string | undefined => location.pathname.match(/^\/projects\/[^/]+\/items\/([^/]+)/)?.[1];

  return (
    <nav aria-label="Breadcrumb" class="flex items-center gap-1 text-small min-w-0">
      <Show when={project()}>
        <A
          href="/projects"
          class="shrink-0 font-medium transition-colors hover:underline"
          style={{ color: 'var(--color-text-tertiary)' }}
        >
          Projects
        </A>
        <span style={{ color: 'var(--color-text-tertiary)' }} class="shrink-0 mx-0.5">›</span>
        <A
          href={`/projects/${project()?.id}/${getLastLens()}`}
          class="font-semibold truncate max-w-[200px] hover:underline"
          style={{ color: 'var(--color-text-primary)' }}
          title={project()?.name}
        >
          {project()?.name}
        </A>
        <Show when={itemId()}>
          {(id) => (
            <>
              <span style={{ color: 'var(--color-text-tertiary)' }} class="shrink-0 mx-0.5">›</span>
              <A
                href={`/projects/${project()?.id}/${getLastLens()}`}
                class="shrink-0 font-medium transition-colors hover:underline"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                {lensLabel()}
              </A>
              <span style={{ color: 'var(--color-text-tertiary)' }} class="shrink-0 mx-0.5">›</span>
              <span
                aria-current="page"
                class="font-bold shrink-0"
                style={{ color: 'var(--color-accent-ink)', 'font-family': 'var(--font-mono)' }}
              >
                {shortItemId(id())}
              </span>
            </>
          )}
        </Show>
        <Show when={section()}>
          <span style={{ color: 'var(--color-text-tertiary)' }} class="shrink-0 mx-0.5">›</span>
          <span style={{ color: 'var(--color-accent-ink)' }} class="font-bold shrink-0">
            {section()}
          </span>
        </Show>
      </Show>
      <Show when={!project()}>
        <span class="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {pageOf(location.pathname).label}
        </span>
      </Show>
    </nav>
  );
}
