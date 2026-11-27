import { Show, createEffect, type ParentComponent } from 'solid-js';
import { useLocation } from '@solidjs/router';
import { setLastLens, type Lens } from '../shared/state/lastView';
import LoadError from '../shared/ui/LoadError';
import { ProjectItemsProvider, useProjectItems } from '../shared/state/projectItemsContext';
import { ProjectHasRunProvider } from '../shared/state/projectHasRun';

/** The lens, or why there are no items to draw: a failed load is not an empty project. */
const Lens: ParentComponent = (props) => {
  const { error, refetch } = useProjectItems();
  return (
    <Show when={!error()} fallback={<LoadError what="the items" error={error()} onRetry={refetch} />}>
      {props.children}
    </Show>
  );
};

/** Wrapper for the five "same items, different lens" routes (the sidebar links to each).
 *  Fetches items once and shares them via context so switching views never
 *  triggers a redundant API call. */
const WorkLayout: ParentComponent = (props) => {
  // The view last open is where "back to the project" goes (the breadcrumb, switching projects).
  const location = useLocation();
  createEffect(() => {
    const lens = (['orchestration', 'list', 'timeline', 'sprint', 'board'] as Lens[]).find((l) => location.pathname.endsWith(`/${l}`));
    if (lens) setLastLens(lens);
  });
  return (
    <ProjectItemsProvider>
      <ProjectHasRunProvider>
        <div class="flex flex-col gap-4 flex-1 min-h-0 min-w-0">
          <Lens>{props.children}</Lens>
        </div>
      </ProjectHasRunProvider>
    </ProjectItemsProvider>
  );
};

export default WorkLayout;
