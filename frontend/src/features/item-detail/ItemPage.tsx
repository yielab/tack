import { type Component, Show, createEffect } from 'solid-js';
import { useParams, useSearchParams } from '@solidjs/router';
import { Button, Icons } from '../../shared/ui';
import { toast } from '../../shared/ui/toast';
import { useProject } from '../../shared/state/projectContext';
import { titleWithCount } from '../../shared/state/notifications';
import { waitingCount } from '../../shared/state/waiting';
import ItemBody, { tabFromSearchParam } from './ItemBody';
import { useItemEditor } from './useItemEditor';

/**
 * An item on a page of its own, `/projects/:id/items/:itemId`: the same body
 * the drawer shows, with a side column for the properties. `?tab=execution` opens
 * the run history and `?run=` the run in it; both follow what is on screen, so the
 * address is always a link to it.
 */
const ItemPage: Component = () => {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const editor = useItemEditor(() => params.itemId);
  const item = editor.item;
  const { project } = useProject();

  // The tab names the item, not just the project the layout names it after.
  createEffect(() => {
    const it = item();
    if (it) document.title = titleWithCount(`${it.title} — ${project()?.name ?? 'Tack'} · Tack`, waitingCount());
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <Show
      when={item()}
      fallback={
        <p class="py-8 text-center text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
          {item.loading ? 'Loading…' : 'Item not found.'}
        </p>
      }
    >
      {(it) => (
        <ItemBody
          item={it()}
          editor={editor}
          layout="page"
          tab={tabFromSearchParam(searchParams.tab)}
          onTabChange={(id) => setSearchParams({ tab: id === 'details' ? undefined : id, run: undefined }, { replace: true })}
          run={typeof searchParams.run === 'string' ? searchParams.run : undefined}
          onRunChange={(run) => setSearchParams({ tab: 'execution', run }, { replace: true })}
          headerActions={
            <Button size="sm" variant="ghost" aria-label="Copy link" title="Copy link" onClick={() => void copyLink()}>
              <Icons.IconLink size={16} />
            </Button>
          }
        />
      )}
    </Show>
  );
};

export default ItemPage;
