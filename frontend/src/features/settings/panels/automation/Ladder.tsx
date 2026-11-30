import { type Accessor, type Component, type JSX, For, createResource, createSignal, onCleanup, onMount } from 'solid-js';
import { api } from '../../../../shared/api';
import type { AutonomySettings } from '../../../../shared/api/autonomy';
import type { AgentProfileSummary } from '../../../../shared/execution';
import type { Project, UpdateProject } from '../../../../shared/types';
import { toast } from '../../../../shared/ui/toast';
import Teams from './Teams';
import Start from './Start';
import Merge from './Merge';
import Limits from './Limits';
import Rungs from './Rungs';
import AgentsOnBoard from './AgentsOnBoard';
import Triggers from './Triggers';
import Notifications from './Notifications';
import { FiUsers, FiClock, FiGitMerge, FiSliders, FiCpu, FiBell } from 'solid-icons/fi';
import { Section } from './parts';

interface Props {
  projectId: string;
  project: Accessor<Project | undefined>;
  statuses: Accessor<{ name: string; order: number; category?: string }[]>;
  profiles: Accessor<AgentProfileSummary[]>;
  saveProject: (patch: UpdateProject) => void | Promise<void>;
  /** The default agent, its model and profile. */
  agent: JSX.Element;
  /** Where the code is and how the agent works on it. */
  workspace: JSX.Element;
  /** What counts as done. */
  definition: JSX.Element;
}

/** The sections in the order a person sets them up, and what the index beside them says. */
const SECTIONS = [
  { id: 'automation-who', label: 'Who' },
  { id: 'automation-when', label: 'When' },
  { id: 'automation-merge', label: 'Merge' },
  { id: 'automation-limits', label: 'Limits' },
  { id: 'automation-agents', label: 'Agents' },
  { id: 'automation-notifications', label: 'Notifications' },
] as const;

/**
 * The ladder graphic, then the six sections in the order a person sets them up: Who, When,
 * Merge, Limits, Agents, Notifications. It owns what several of them share: the project's roles and its autonomy settings.
 */
const Ladder: Component<Props> = (props) => {
  const [roles, { refetch: refetchRoles }] = createResource(() => props.projectId, (id) => api.roles.list(id));
  const [resource, { mutate, refetch: refetchSettings }] = createResource(() => props.projectId, (id) => api.autonomy.get(id));
  /** Reading a failed resource throws; the rungs read this and are told of the failure beside it. */
  const settings = () => (resource.error ? undefined : resource());
  const saveAutonomy = async (patch: Partial<AutonomySettings>) => {
    const current = settings();
    if (!current) return;
    try {
      mutate(await api.autonomy.put(props.projectId, { ...current, ...patch }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save');
    }
  };
  // The section in view, marked in the index; the first one until the page scrolls.
  const [inView, setInView] = createSignal<string>(SECTIONS[0].id);
  onMount(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setInView(top.target.id);
      },
      { rootMargin: '0px 0px -70% 0px' },
    );
    for (const section of SECTIONS) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }
    onCleanup(() => observer.disconnect());
  });
  const roleList = () => (roles.error || !Array.isArray(roles()) ? [] : roles()!);

  return (
    <div class="flex min-w-0 flex-col gap-4" data-testid="ladder">
      <Rungs settings={settings} loadError={() => resource.error} onRetry={() => void refetchSettings()} save={saveAutonomy} />
      <div class="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
        <nav aria-label="On this page" data-testid="section-index" class="lg:sticky lg:top-4 lg:w-36 lg:shrink-0">
          <p class="mb-2 hidden text-micro font-bold uppercase tracking-wider lg:block" style={{ color: 'var(--color-text-tertiary)' }}>On this page</p>
          <ul class="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col lg:gap-0 lg:border-l" style={{ 'border-color': 'var(--color-border-medium)' }}>
            <For each={SECTIONS}>
              {(section) => (
                <li>
                  <a
                    href={`#${section.id}`}
                    aria-current={inView() === section.id ? 'location' : undefined}
                    class="-ml-px block border-l-2 py-1 text-small hover:underline focus:outline-none focus-visible:ring-2 lg:pl-3"
                    style={{
                      'border-color': inView() === section.id ? 'var(--color-primary-600)' : 'transparent',
                      color: inView() === section.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                      'font-weight': inView() === section.id ? 600 : 400,
                      '--tw-ring-color': 'var(--color-focus-ring)',
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      setInView(section.id);
                      document.getElementById(section.id)?.scrollIntoView?.();
                    }}
                  >
                    {section.label}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <div class="flex min-w-0 flex-1 flex-col gap-12">
          <Section id="automation-who" icon={<FiUsers size={16} />} title="Who" lead="The agent, model and profile that work on this project, and the team each role goes to.">
            {props.agent}
            <Teams
              roles={roleList}
              profiles={props.profiles}
              settings={settings}
              rolesError={() => roles.error}
              onRetryRoles={() => void refetchRoles()}
              project={props.project}
              onRoleSaved={() => void refetchRoles()}
              onDefaultProfile={(id) => void props.saveProject({ default_profile_id: id })}
            />
            {props.workspace}
          </Section>
          <Section id="automation-when" icon={<FiClock size={16} />} title="When" lead="When a task starts by itself, and what counts as done.">
            <Start project={props.project} roles={roleList} statuses={props.statuses} save={props.saveProject} />
            {props.definition}
          </Section>
          <Section id="automation-merge" icon={<FiGitMerge size={16} />} title="Merge" lead="How much Tack may merge by itself, and what it needs to do so.">
            <Merge settings={settings} loadError={() => resource.error} onRetry={() => void refetchSettings()} save={saveAutonomy} />
          </Section>
          <Section id="automation-limits" icon={<FiSliders size={16} />} title="Limits" lead="What the project may spend and queue, in tokens.">
            <Limits settings={settings} save={saveAutonomy} />
          </Section>
          <Section id="automation-agents" icon={<FiCpu size={16} />} title="Agents" lead="How far an agent may go on this board, and what wakes it.">
            <AgentsOnBoard project={props.project} save={props.saveProject} />
            <Triggers projectId={props.projectId} profiles={props.profiles} />
          </Section>
          <Section id="automation-notifications" icon={<FiBell size={16} />} title="Notifications" lead="Where what needs you is sent besides this screen. The same for every project.">
            <Notifications />
          </Section>
        </div>
      </div>
    </div>
  );
};

export default Ladder;
