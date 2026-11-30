import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import { MemoryRouter, Route, useNavigate } from '@solidjs/router';
import { ProjectContext, type ProjectContextValue } from '../../../shared/state/projectContext';
import type { Resource } from 'solid-js';
import type { Project } from '../../../shared/types';
import GeneralPanel from './GeneralPanel';
import RolesPanel from './RolesPanel';
import DataPanel from './DataPanel';
import ProjectSettings from '../ProjectSettings';
import AutomationPanel from './AutomationPanel';
import { HELP } from '../../../shared/help/texts';
import { toast } from '../../../shared/ui/toast';
import { flush } from '../../../test/flush';

const notifyMock = vi.hoisted(() => ({
  reason: null as string | null,
  enable: vi.fn(async () => false),
  disable: vi.fn(),
}));
vi.mock('../../../shared/notify', () => ({
  notifyUnavailableReason: () => notifyMock.reason,
  notifyWhenHidden: () => false,
  enableNotifyWhenHidden: notifyMock.enable,
  disableNotifyWhenHidden: notifyMock.disable,
}));

const PROJECT = {
  id: 'p1',
  name: 'Project One',
  description: 'desc',
  project_type: 'software',
  vocabulary: {},
  workflow: { workflow_type: 'kanban', statuses: [{ name: 'To Do', order: 0, category: 'todo' }, { name: 'Done', order: 1, category: 'done' }] },
  archived: false,
  code_origin: 'folder',
  repository: '/tmp/repo',
  default_branch: 'main',
  workspace_mode: 'local_branch',
  push_after_run: false,
  default_harness: null,
  default_profile_id: null,
} as unknown as Project;

const ctx: ProjectContextValue = {
  projectId: () => 'p1',
  project: (() => PROJECT) as unknown as Resource<Project>,
  workflow: () => PROJECT.workflow,
  vocabulary: () => ({}),
  refetch: () => {},
};

const AUTONOMY = {
  level: 'L3',
  domains: [{ name: 'docs', path_globs: ['docs/**'], item_types: ['task'], level: 'L4', merged: 4, undone: 1 }],
  verify_require: [] as string[],
  attestation_public_key: null as string | null,
  verify_loop_max_attempts: 2,
  budgets: { tokens_per_day: null, auto_merges_per_day: null, queue_items_max: null },
  merge_on_done: false,
  automatic_merge_blocked_by: [] as string[],
};
let autonomy: Record<string, unknown> = AUTONOMY;
let roles: unknown[] = [];
/** Endings of the URLs that answer 500 until the test clears the list. */
let failing: string[] = [];
const autonomyPuts = () =>
  fetchMock.mock.calls
    .filter((c) => (c[1] as RequestInit)?.method === 'PUT' && String(c[0]).endsWith('/api/projects/p1/autonomy'))
    .map((c) => JSON.parse((c[1] as RequestInit).body as string));
const withInput = (c: HTMLElement, label: string) => c.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
let fetchMock: ReturnType<typeof vi.spyOn>;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

beforeEach(() => {
  autonomy = structuredClone(AUTONOMY);
  roles = [];
  failing = [];
  fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input);
    if (failing.some((ending) => url.endsWith(ending))) {
      return Promise.resolve(new Response(JSON.stringify({ error: 'The board is unreachable' }), { status: 500, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.endsWith('/api/projects/p1/autonomy')) {
      if (init?.method === 'PUT') autonomy = JSON.parse(String(init.body));
      return Promise.resolve(new Response(JSON.stringify(autonomy), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.endsWith('/api/runners')) {
      const snapshot = {
        harnesses: [
          { harness_kind: 'codex' },
          { harness_kind: 'claude-code', models: { source: 'listed', ids: ['claude-sonnet-5-5', 'claude-opus-5-5'], reason: null } },
        ],
        push_configured: true,
      };
      return Promise.resolve(new Response(JSON.stringify({ protocol_version: 1, data: [{ runner_id: 'r1', name: 'Local', state: 'active', capability_snapshot: snapshot }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.endsWith('/api/agent-profiles')) {
      return Promise.resolve(new Response(JSON.stringify({ protocol_version: 1, data: [{ agent_profile_id: 'prof1', name: 'Implementer', tool_policy: { docket: { team: 'saas-content' } } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.endsWith('/api/local-runner/check-folder')) {
      return Promise.resolve(new Response(JSON.stringify({ exists: true, is_dir: true, is_git: true, branch: 'main', remote_url: null, dirty_files: 3 }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (url.includes('/export')) return Promise.resolve(new Response('x', { status: 200 }));
    if (url.endsWith('/api/projects/p1/roles')) return Promise.resolve(new Response(JSON.stringify(roles), { status: 200 }));
    if (url.endsWith('/api/projects/import')) return Promise.resolve(new Response(JSON.stringify({ id: 'new' }), { status: 200 }));
    if (url.includes('/api/projects/p1/import-csv')) {
      const result = { dry_run: url.includes('dry_run'), created: 3, skipped: 0, dependencies: 0, warnings: [], items: [], sections: [{ section: 'roles', created: 2, updated: 5, not_mentioned: 3, warnings: ['Planner is built in and was not changed'] }] };
      return Promise.resolve(new Response(JSON.stringify(result), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return Promise.resolve(new Response(JSON.stringify({ id: 'p1' }), { status: 200 }));
  });
});

function mount(comp: () => unknown) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <ProjectContext.Provider value={ctx}>
        <MemoryRouter>
          <Route path="/" component={() => comp() as never} />
        </MemoryRouter>
      </ProjectContext.Provider>
    ),
    container,
  );
  return { container, dispose };
}

const btn = (c: HTMLElement, text: string) =>
  Array.from(c.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!;

/** The labels the model select offers, in order. */
const modelLabels = (c: HTMLElement) =>
  Array.from(c.querySelector<HTMLSelectElement>('select[aria-label="Model"]')!.options).map((o) => o.textContent);

/** Picks a model by its visible label: the option values are the panel's own encoding, never typed here. */
const chooseModel = (c: HTMLElement, label: string) => {
  const model = c.querySelector<HTMLSelectElement>('select[aria-label="Model"]')!;
  const option = Array.from(model.options).find((o) => o.textContent === label);
  if (!option) throw new Error(`no model option labelled ${label}`);
  model.value = option.value;
  model.dispatchEvent(new Event('change', { bubbles: true }));
};

/** A `/api/runners` body whose one runner reports `harnesses`. */
const runnersWith = (harnesses: unknown[]) =>
  new Response(
    JSON.stringify({ protocol_version: 1, data: [{ runner_id: 'r1', name: 'Local', state: 'active', capability_snapshot: { harnesses, push_configured: true } }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

const DOCKET = { harness_kind: 'docket' };

const lastModelPatch = () => {
  const calls = fetchMock.mock.calls.filter(
    (c) => (c[1] as RequestInit)?.method === 'PATCH' && String(c[0]).endsWith('/api/projects/p1'),
  );
  return JSON.parse((calls[calls.length - 1][1] as RequestInit).body as string);
};

describe('Settings panels', () => {
  it('GeneralPanel saves via PATCH /projects/{id}', async () => {
    const { container } = mount(() => <GeneralPanel />);
    await flush();
    btn(container, 'Save').click();
    await flush();
    const patch = fetchMock.mock.calls.find(
      (c) => (c[1] as RequestInit)?.method === 'PATCH' && String(c[0]).endsWith('/api/projects/p1'),
    );
    expect(patch).toBeTruthy();
    expect(JSON.parse((patch![1] as RequestInit).body as string)).toMatchObject({ name: 'Project One' });
  });

  describe('GeneralPanel: notify when this tab is hidden', () => {
    const switchBox = (c: HTMLElement) => c.querySelector<HTMLInputElement>('input[role="switch"]')!;

    it('asks the browser when turned on and stays on when it agrees', async () => {
      notifyMock.reason = null;
      notifyMock.enable.mockResolvedValue(true);
      const { container } = mount(() => <GeneralPanel />);
      await flush();
      const box = switchBox(container);
      expect(box.closest('label')!.textContent).toBe('Notify me when this tab is hidden');
      expect(box.disabled).toBe(false);
      box.click();
      await flush();
      expect(notifyMock.enable).toHaveBeenCalledOnce();
      expect(box.checked).toBe(true);
      box.click();
      await flush();
      expect(notifyMock.disable).toHaveBeenCalledOnce();
      expect(box.checked).toBe(false);
    });

    it('goes back to off, and says so, when the browser refuses', async () => {
      notifyMock.reason = null;
      notifyMock.enable.mockResolvedValue(false);
      const toastInfo = vi.spyOn(toast, 'info');
      const { container } = mount(() => <GeneralPanel />);
      await flush();
      const box = switchBox(container);
      box.click();
      await flush();
      expect(box.checked).toBe(false);
      expect(toastInfo).toHaveBeenCalledWith(expect.stringContaining('did not allow'));
    });

    it('stays in the panel, off, with its reason when the browser cannot notify', async () => {
      notifyMock.reason = 'This browser has no notifications.';
      const { container } = mount(() => <GeneralPanel />);
      await flush();
      expect(switchBox(container).disabled).toBe(true);
      expect(container.textContent).toContain('This browser has no notifications.');
    });
  });

  it('RolesPanel adds a role via POST /projects/{id}/roles', async () => {
    const { container } = mount(() => <RolesPanel />);
    await flush();
    const nameInput = container.querySelector<HTMLInputElement>('input:not([type="color"])')!;
    nameInput.value = 'Designer';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    container.querySelector('form')!.dispatchEvent(new Event('submit'));
    await flush();
    expect(
      fetchMock.mock.calls.some(
        (c) => (c[1] as RequestInit)?.method === 'POST' && String(c[0]).endsWith('/api/projects/p1/roles'),
      ),
    ).toBe(true);
  });

  it('DataPanel exports (GET /export) and imports (POST /projects/import)', async () => {
    const { container } = mount(() => <DataPanel />);
    await flush();

    btn(container, 'Export JSON').click();
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.some((c) => String(c[0]).includes('/api/projects/p1/export?format=json'))).toBe(true);
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    });
    const exported = vi.mocked(URL.createObjectURL).mock.calls[0][0];
    expect(Object.prototype.toString.call(exported)).toBe('[object Blob]');
    expect(exported.size).toBe(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:vitest/1');

    btn(container, 'Export project file (YAML)').click();
    await vi.waitFor(() =>
      expect(
        fetchMock.mock.calls.some((c) => String(c[0]).includes('/api/projects/p1/export?format=yaml&scope=bundle')),
      ).toBe(true),
    );

    // The project folder's picker comes first; the snapshot restore is the next file input.
    const input = container.querySelector<HTMLInputElement>('input[type="file"]:not([data-testid="project-folder-input"])')!;
    const file = new File([JSON.stringify({ project: {}, items: [] })], 'p.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(
      fetchMock.mock.calls.some(
        (c) => (c[1] as RequestInit)?.method === 'POST' && String(c[0]).endsWith('/api/projects/import'),
      ),
    ).toBe(true);
  });

  it('data_panel_file_import_previews_then_writes_on_confirm', async () => {
    const { container, dispose } = mount(() => <DataPanel />);
    await flush();

    // Inputs past the project folder's picker: the snapshot restore, then "Add items", then "New project".
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="file"]:not([data-testid="project-folder-input"])');
    const file = new File(['title\nFoo\nBar\nBaz'], 'items.csv', { type: 'text/csv' });
    Object.defineProperty(inputs[1], 'files', { value: [file], configurable: true });
    inputs[1].dispatchEvent(new Event('change', { bubbles: true }));

    const csvPosts = () =>
      fetchMock.mock.calls
        .filter((c) => (c[1] as RequestInit)?.method === 'POST' && String(c[0]).includes('/api/projects/p1/import-csv'))
        .map((c) => String(c[0]));
    await vi.waitFor(() => expect(csvPosts()).toEqual(['/api/projects/p1/import-csv?dry_run=true']));
    await vi.waitFor(() => expect(document.body.textContent).toContain('3 items will be added'));
    expect(document.body.textContent).toContain('Roles: 2 new, 5 updated, 3 not mentioned');
    expect(document.body.textContent).toContain('Planner is built in and was not changed');

    btn(document.body, 'Add items').click();
    await vi.waitFor(() =>
      expect(csvPosts()).toEqual(['/api/projects/p1/import-csv?dry_run=true', '/api/projects/p1/import-csv']),
    );
    dispose();
  });

  it('project_settings_follows_the_tab_in_the_address', async () => {
    let go!: (to: string) => void;
    const { container } = mount(() => {
      go = useNavigate();
      return <ProjectSettings />;
    });
    await flush();
    const active = () => container.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim();
    expect(active()).toBe('General');
    go('/?tab=automation');
    await flush();
    expect(active()).toBe('Automation');
    go('/?tab=roles');
    await flush();
    expect(active()).toBe('Roles');
    go('/?tab=nonsense');
    await flush();
    expect(active()).toBe('General');
  });

  it('automation_panel_keeps_buttons_out_of_its_folded_headings', async () => {
    (PROJECT as { default_harness: string | null }).default_harness = 'claude-code';
    const { container } = mount(() => <AutomationPanel />);
    await flush();
    await flush();
    const summaries = Array.from(container.querySelectorAll('summary'));
    expect(summaries.length).toBeGreaterThan(0);
    for (const summary of summaries) {
      expect(summary.querySelector('button, a, input, select'), summary.textContent ?? '').toBeNull();
    }
    const how = Array.from(container.querySelectorAll('details')).find((d) =>
      d.querySelector('summary')?.textContent?.includes('How the agent works on it'),
    )!;
    expect(how.querySelector('p')?.textContent).toContain(HELP.howTheAgentWorks.text);
  });

  it('automation_panel_saves_each_field_on_change', async () => {
    (PROJECT as { default_harness: string | null }).default_harness = 'claude-code';
    const { container } = mount(() => <AutomationPanel />);
    await flush();
    await flush();
    const byText = (sel: string, text: string) =>
      Array.from(container.querySelectorAll<HTMLElement>(sel)).find((e) => e.textContent?.trim() === text)!;
    const lastPatch = () => {
      const calls = fetchMock.mock.calls.filter(
        (c) => (c[1] as RequestInit)?.method === 'PATCH' && String(c[0]).endsWith('/api/projects/p1'),
      );
      return JSON.parse((calls[calls.length - 1][1] as RequestInit).body as string);
    };
    const folder = container.querySelector<HTMLInputElement>('input[aria-label="Folder"]')!;
    const push = byText('label', 'Push the branch when a run finishes').querySelector('input')!;
    const install = container.querySelector<HTMLInputElement>('input[aria-label="Install command"]')!;
    const rows: [string, () => void, object][] = [
      ['folder', () => { folder.value = '/tmp/other'; folder.dispatchEvent(new Event('change', { bubbles: true })); }, { repository: '/tmp/other', default_branch: 'main' }],
      ['mode', () => byText('label', 'In the folder, directly').querySelector('input')!.click(), { workspace_mode: 'in_place' }],
      ['push', () => push.click(), { push_after_run: true }],
      ['install off', () => byText('label', 'Install dependencies before each run').querySelector('input')!.click(), { prepare_command: '' }],
      ['install command', () => { install.value = ' make deps '; install.dispatchEvent(new Event('change', { bubbles: true })); }, { prepare_command: 'make deps' }],
      ['harness', () => byText('button', 'Codex').click(), { default_harness: 'codex' }],
      ['profile', () => byText('button', 'Implementer').click(), { default_profile_id: 'prof1' }],
    ];
    const dod = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definition of done"]')!;
    rows.push(
      ['listed model', () => chooseModel(container, 'claude-opus-5-5'), { default_model: 'claude-opus-5-5' }],
      ['agent default model', () => chooseModel(container, "Agent's default"), { default_model: null }],
      ['definition of done', () => { dod.value = 'Tests pass'; dod.dispatchEvent(new Event('blur')); }, { definition_of_done: 'Tests pass' }],
    );
    try {
      for (const [name, act, expected] of rows) {
        act();
        await flush();
        await flush();
        expect(lastPatch(), name).toMatchObject(expected);
      }
    } finally {
      (PROJECT as { default_harness: string | null }).default_harness = null;
    }
  });

  it('automation_panel_says_the_status_is_a_persons_and_offers_no_move', async () => {
    const { container } = mount(() => <AutomationPanel />);
    await flush();
    await flush();
    expect(container.querySelector('[data-testid="start-status-note"]')!.textContent).toContain(
      "The status is a person's: a run never changes it.",
    );
    expect(container.textContent).not.toContain('When a run starts');
    expect(container.textContent).not.toContain('When a run finishes');
  });

  it('automation_panel_shows_a_rejected_folder_under_the_field', async () => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((input, init) =>
      (init as RequestInit)?.method === 'PATCH'
        ? Promise.resolve(new Response(JSON.stringify({ error: { status: 400, message: 'That folder does not exist', details: { field: 'repository' } } }), { status: 400, headers: { 'Content-Type': 'application/json' } }))
        : base(input, init),
    );
    const toastError = vi.spyOn(toast, 'error');
    const { container } = mount(() => <AutomationPanel />);
    await flush();
    await flush();
    const folder = container.querySelector<HTMLInputElement>('input[aria-label="Folder"]')!;
    folder.value = '/nope';
    folder.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    await flush();
    expect(container.textContent).toContain('That folder does not exist');
    expect(toastError).not.toHaveBeenCalled();
  });

  // A project made during an onboarding pointed at the onboarding's own scratch copy; the copy was deleted and every
  // run failed while this panel showed the path as if it were fine.
  it.each([
    [{ exists: true, is_dir: true, is_git: true, branch: 'main', remote_url: null, dirty_files: 0, temporary: true }, 'Temporary folder: /tmp/repo', 'This is a temporary folder'],
    [{ exists: false, is_dir: false, is_git: false, branch: null, remote_url: null, dirty_files: 0, temporary: true }, 'Not found: /tmp/repo', 'That folder is not on this computer'],
  ])('automation_panel_says_in_red_when_the_folder_is_temporary_or_gone (%#)', async (facts, summary, sentence) => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((input, init) =>
      String(input).endsWith('/api/local-runner/check-folder')
        ? Promise.resolve(new Response(JSON.stringify(facts), { status: 200, headers: { 'Content-Type': 'application/json' } }))
        : base(input, init),
    );
    const { container } = mount(() => <AutomationPanel />);
    for (let i = 0; i < 4; i++) await flush();
    expect(container.querySelector('#automation-where summary')!.textContent).toContain(summary);
    expect(container.querySelector('[data-testid="folder-trouble"]')!.textContent).toContain(sentence);
  });

  it('automation_panel_says_nothing_in_red_for_a_lasting_folder', async () => {
    const { container } = mount(() => <AutomationPanel />);
    for (let i = 0; i < 4; i++) await flush();
    expect(container.querySelector('[data-testid="folder-trouble"]')).toBeNull();
    expect(container.querySelector('#automation-where summary')!.textContent).toContain('/tmp/repo');
    expect(container.querySelector('#automation-where summary')!.textContent).not.toContain('Temporary');
  });

  it('automation_panel_changing_the_default_agent_clears_its_default_model', async () => {
    const mutable = PROJECT as { default_harness: string | null; default_model: unknown };
    mutable.default_harness = 'claude-code';
    mutable.default_model = 'claude-opus-5-5';
    try {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Model"]')!.value).toBe('claude-opus-5-5');
      btn(container, 'Codex').click();
      await flush();
      await flush();
      expect(lastModelPatch()).toEqual({ default_harness: 'codex', default_model: null });
    } finally {
      mutable.default_harness = null;
      mutable.default_model = undefined;
    }
  });

  it('automation_panel_says_whether_the_default_agent_runs_on_this_computer', async () => {
    const base = fetchMock.getMockImplementation()!;
    let docket: unknown = { ...DOCKET, sandbox: 'none', decisions: { support: 'supported' } };
    fetchMock.mockImplementation((input, init) =>
      String(input).endsWith('/api/runners') ? Promise.resolve(runnersWith([docket])) : base(input, init),
    );
    (PROJECT as { default_harness: string | null }).default_harness = 'docket';
    const line = (container: HTMLElement) => container.querySelector('[data-testid="default-agent-safety"]')?.textContent ?? '';
    try {
      const asks = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(line(asks.container)).toContain('Not contained, as far as docket says');
      asks.dispose();
      asks.container.remove();
      docket = { ...DOCKET, sandbox: 'none', decisions: { support: 'unsupported' } };
      const never = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(line(never.container)).toContain('Not contained, as far as docket says');
    } finally {
      (PROJECT as { default_harness: string | null }).default_harness = null;
    }
  });

  it('automation_panel_lists_what_the_agent_reports_and_keeps_a_saved_unlisted_name_in_the_typed_field', async () => {
    const mutable = PROJECT as { default_harness: string | null; default_model: unknown };
    mutable.default_harness = 'claude-code';
    mutable.default_model = 'my-private-model';
    try {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(modelLabels(container)).toEqual(["Agent's default", 'claude-sonnet-5-5', 'claude-opus-5-5', 'Another model…']);
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Model"]')!.selectedOptions[0]?.textContent).toBe('Another model…');
      expect(container.querySelector<HTMLInputElement>('input[aria-label="Model name"]')!.value).toBe('my-private-model');
    } finally {
      mutable.default_harness = null;
      mutable.default_model = undefined;
    }
  });

  it('automation_panel_saves_a_typed_default_for_an_agent_that_lists_no_models', async () => {
    (PROJECT as { default_harness: string | null }).default_harness = 'codex';
    try {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(modelLabels(container)).toEqual(["Agent's default", 'Another model…']);
      expect(container.textContent).toContain("Codex can't list its models here. Type the model's name as Codex spells it.");
      chooseModel(container, 'Another model…');
      await flush();
      const typed = container.querySelector<HTMLInputElement>('input[aria-label="Model name"]')!;
      typed.value = ' vendor/Odd-Name ';
      typed.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      await flush();
      expect(lastModelPatch()).toEqual({ default_model: 'vendor/Odd-Name' });
    } finally {
      (PROJECT as { default_harness: string | null }).default_harness = null;
    }
  });

  describe('The ladder', () => {
    const rung = (c: HTMLElement, name: string) => c.querySelector<HTMLElement>(`[data-testid="rung-${name}"]`)!;
    const ROLE = { id: 'role-1', project_id: 'p1', name: 'Content', color: '#fff', icon: null, created_at: '', agent_profile_id: null };

    it('renders_the_ladder_first_and_then_teams_start_and_merge_in_order', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const order = Array.from(container.querySelectorAll('[data-testid^="rung-"]')).map((e) => e.getAttribute('data-testid'));
      expect(order).toEqual(['rung-ceiling', 'rung-teams', 'rung-start', 'rung-merge', 'rung-agents']);
    });

    it('the_start_switch_is_disabled_with_its_reason_while_no_role_has_a_profile', async () => {
      roles = [ROLE];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const start = rung(container, 'start');
      expect(start.querySelector<HTMLInputElement>('[role="switch"]')!.disabled).toBe(true);
      expect(start.textContent).toContain('Choose a profile for at least one role in Teams');
      expect(rung(container, 'teams').querySelector<HTMLButtonElement>('button[disabled]')!.textContent).toBe("Apply the repository's teams");
    });

    it('the_start_switch_works_once_a_role_has_a_profile', async () => {
      roles = [{ ...ROLE, agent_profile_id: 'prof1' }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const sw = rung(container, 'start').querySelector<HTMLInputElement>('[role="switch"]')!;
      expect(sw.disabled).toBe(false);
      sw.click();
      await flush();
      // The status the dropdown shows is saved with the switch, or the tick would skip the project.
      expect(lastModelPatch()).toEqual({ auto_start_enabled: true, auto_start_status: 'To Do' });
    });

    it('choosing_a_profile_for_a_role_patches_the_role', async () => {
      roles = [ROLE];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const select = container.querySelector<HTMLSelectElement>('select[aria-label="Profile for Content"]')!;
      select.value = 'prof1';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      const call = fetchMock.mock.calls.find((c) => String(c[0]).endsWith('/api/roles/role-1'))!;
      expect((call[1] as RequestInit).method).toBe('PATCH');
      expect(JSON.parse((call[1] as RequestInit).body as string)).toEqual({ agent_profile_id: 'prof1' });
    });

    it('a_team_row_says_what_the_server_says_and_the_apply_button_says_what_is_missing', async () => {
      roles = [{ ...ROLE, agent_profile_id: 'prof1' }];
      // Attended with no violation listed: the server still caps it, so the row says a person is needed.
      autonomy.teams = [{ name: 'saas-content', profile: 'default', caps_at: 'L3', fix: 'run it lights-out' }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const teams = rung(container, 'teams');
      expect(teams.querySelector('[data-testid="team-row"]')!.textContent).toContain('saas-content · needs a person · this computer');
      const apply = btn(teams, "Apply the repository's teams");
      expect(apply.disabled).toBe(true);
      const why = teams.querySelector('#' + CSS.escape(apply.getAttribute('aria-describedby')!))!;
      expect(why.textContent).toBe('No computer reports docket. Install it on a computer that runs a runner.');
      // No command and no variable on the screen: a link to the Administrator Guide instead.
      expect(teams.textContent).not.toMatch(/docket (init|setup)|TACK_/);
    });

    it('a_failed_load_says_so_with_a_retry_and_is_never_shown_as_empty', async () => {
      failing = ['/api/projects/p1/autonomy', '/api/projects/p1/roles', '/api/agent-profiles'];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const alerts = Array.from(container.querySelectorAll('[data-testid="load-error"]')).map((a) => a.textContent);
      expect(alerts.some((a) => a!.startsWith('Could not load the autonomy settings.'))).toBe(true);
      expect(alerts.some((a) => a!.startsWith("Could not load this project's roles."))).toBe(true);
      expect(alerts.some((a) => a!.startsWith('Could not load the agent profiles'))).toBe(true);
      expect(rung(container, 'merge').textContent).toContain('The board is unreachable');
      expect(container.textContent).not.toContain('not available yet');
      expect(container.textContent).not.toContain('has no roles yet');

      // The board comes back: Try again loads what was missing.
      failing = [];
      btn(rung(container, 'merge'), 'Try again').click();
      await flush();
      await flush();
      expect(rung(container, 'merge').querySelector('[data-testid="load-error"]')).toBeNull();
      expect(rung(container, 'merge').textContent).toContain('Merge when moved to Done'); // the Merge block loaded
    });

    it('the_no_role_row_says_the_state_of_the_default_profiles_team', async () => {
      const mutable = PROJECT as { default_profile_id: string | null };
      mutable.default_profile_id = 'prof1';
      try {
        autonomy.teams = [{ name: 'saas-content', profile: 'default', caps_at: 'L3', fix: 'run it lights-out' }];
        const { container } = mount(() => <AutomationPanel />);
        await flush();
        await flush();
        expect(rung(container, 'teams').querySelector('[data-testid="team-row-default"]')!.textContent).toContain('saas-content · needs a person · this computer');
      } finally {
        mutable.default_profile_id = null;
      }
    });

    it('a_lights_out_team_row_says_lights_out', async () => {
      roles = [{ ...ROLE, agent_profile_id: 'prof1' }];
      autonomy.teams = [{ name: 'saas-content', profile: 'lights-out', caps_at: null, fix: null }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(rung(container, 'teams').querySelector('[data-testid="team-row"]')!.textContent).toContain('saas-content · lights-out · this computer');
    });

    it('a_team_row_points_to_the_teams_sheet_instead_of_repeating_it', async () => {
      roles = [{ ...ROLE, agent_profile_id: 'prof1' }];
      autonomy.teams = [{
        name: 'saas-content', profile: 'lights-out', caps_at: null, fix: null, works_in: 'folder', read_only: ['/home/x/venv'],
        records: [{ name: 'leads', description: 'People found', rows: 2 }],
      }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const row = rung(container, 'teams').querySelector('[data-testid="team-row"]')!;
      const link = Array.from(row.querySelectorAll('a')).find((a) => a.textContent === 'Read the sheet of saas-content')!;
      expect(link.getAttribute('href')).toBe('/agents#team-saas-content');
      // What the sheet answers is not written out a second time here.
      expect(row.querySelector('[data-testid="team-reads"]')).toBeNull();
      expect(row.querySelector('[data-testid="team-works-in"]')).toBeNull();
      expect(row.querySelector('[data-testid="team-records"]')).toBeNull();
    });

    it('a_lights_out_team_line_renders_a_tick_in_the_ceiling', async () => {
      autonomy.teams = [{ name: 'saas-content', profile: 'Content', caps_at: null, fix: null }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const lines = Array.from(rung(container, 'ceiling').querySelectorAll('[data-testid="ceiling-team"]')).map((e) => e.textContent);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('✓');
      expect(lines[0]).not.toContain('✗');
    });

    it('a_team_fix_the_server_writes_in_lower_case_starts_a_sentence_after_the_full_stop', async () => {
      autonomy.ceiling = 'L3';
      autonomy.teams = [{ name: 'saas-content', profile: 'Content', caps_at: 'L3', fix: 'run it lights-out' }];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const line = rung(container, 'ceiling').querySelector('[data-testid="ceiling-team"]')!.textContent;
      expect(line).toBe('✗ The team saas-content keeps its tasks at L3. Run it lights-out');
    });

    it('a_team_line_with_a_fix_renders_in_the_ceiling', async () => {
      autonomy.ceiling = 'L3';
      autonomy.teams = [{ name: 'saas-content', profile: 'Content', caps_at: 'L3', fix: 'Turn on lights-out in the team file' }];
      autonomy.automatic_merge_blocked_by = [
        'The team saas-content runs attended: its tasks stay at L3. Fix: Turn on lights-out in the team file',
        'The project has no public key to check the verifier\'s signature against',
      ];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const ceiling = rung(container, 'ceiling');
      expect(ceiling.textContent).toContain('This project can reach L3.');
      const lines = Array.from(ceiling.querySelectorAll('[data-testid="ceiling-team"]')).map((e) => e.textContent);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('✗');
      expect(lines[0]).toContain('Turn on lights-out in the team file');
      expect(Array.from(ceiling.querySelectorAll('[data-testid="ceiling-blocker"]')).map((e) => e.textContent)).toEqual([
        "✗ The project has no public key to check the verifier's signature against",
      ]);
    });
  });

  describe('The ladder graphic', () => {
    const ladder = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-testid="rung-ceiling"]')!;
    const rungs = (c: HTMLElement) => Array.from(ladder(c).querySelectorAll<HTMLElement>('[data-testid="ladder-rung"]'));
    const POLLING = 'GitHub polling is off on this board, so Tack cannot read CI or merge';
    const KEY = "The project has no public key to check the verifier's signature against";
    const TEAM = 'The team saas-code runs attended: its tasks stay at L3. Fix: Turn on lights-out in the team file';
    const blocked = () => {
      autonomy.ceiling = 'L3';
      autonomy.teams = [{ name: 'saas-code', profile: 'Implementer', caps_at: 'L3', fix: 'Turn on lights-out in the team file' }];
      autonomy.automatic_merge_blocked_by = [POLLING, KEY, TEAM];
    };

    it('fills_the_current_rung_marks_the_ceiling_and_says_what_holds_the_rungs_above', async () => {
      blocked();
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(rungs(container).map((r) => [r.dataset.level, r.dataset.state])).toEqual([
        ['L3', 'current'],
        ['L4', 'held'],
        ['L5', 'held'],
      ]);
      expect(rungs(container)[0].getAttribute('aria-current')).toBe('step');
      expect(rungs(container)[0].textContent).toContain('Highest allowed');
      expect(rungs(container).map((r) => r.querySelector('[data-testid="ladder-status"]')!.textContent)).toEqual([
        'Current',
        'Blocked by 3 things',
        'Blocked by 3 things',
      ]);
      expect(container.querySelectorAll('[data-testid="ladder-ceiling-mark"]')).toHaveLength(1);
    });

    it('offers_a_rung_the_ceiling_allows_and_holds_a_set_level_above_the_ceiling', async () => {
      autonomy.ceiling = 'L4';
      const open = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(rungs(open.container).map((r) => r.dataset.state)).toEqual(['current', 'open', 'held']);
      expect(rungs(open.container)[1].textContent).toContain('Available');
      open.dispose();
      open.container.remove();
      autonomy.level = 'L5';
      const above = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(rungs(above.container)[2].querySelector('[data-testid="ladder-status"]')!.textContent).toBe('Current, held at L4');
    });

    it('gives_each_blocker_its_fix_as_a_link', async () => {
      blocked();
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const links = Array.from(ladder(container).querySelectorAll('a')).map((a) => a.textContent);
      expect(links).toEqual(['Run saas-code lights-out', 'Turn on GitHub polling', 'Add the public key']);
      const href = (text: string) => Array.from(ladder(container).querySelectorAll('a')).find((a) => a.textContent === text)!.getAttribute('href');
      expect(href('Turn on GitHub polling')).toContain('admin-guide/runners.html');
      expect(href('Run saas-code lights-out')).toContain('admin-guide/runners.html#docket-teams');
      expect(href('Add the public key')).toBe('#automation-public-key');
    });

    it('the_public_key_link_moves_focus_to_the_key_field', async () => {
      blocked();
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      Array.from(ladder(container).querySelectorAll('a')).find((a) => a.textContent === 'Add the public key')!.click();
      expect(document.activeElement).toBe(container.querySelector('textarea[aria-label="Public key"]'));
    });

    it('describes_itself_with_the_sentences_the_ceiling_used_to_print', async () => {
      blocked();
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const description = ladder(container)
        .getAttribute('aria-describedby')!
        .split(' ')
        .map((id) => document.getElementById(id)!.textContent)
        .join('\n');
      expect(description).toBe(
        [
          'This project can reach L3.',
          '✗ The team saas-code keeps its tasks at L3. Turn on lights-out in the team file',
          `✗ ${POLLING}`,
          `✗ ${KEY}`,
        ].join('\n'),
      );
      expect(ladder(container).getAttribute('aria-labelledby')).toBeTruthy();
    });
  });

  describe('The sections', () => {
    const sectionIds = ['automation-who', 'automation-when', 'automation-merge', 'automation-limits', 'automation-agents', 'automation-notifications'];
    const section = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`section[data-testid="${id}"]`)!;

    it('come_in_the_order_a_person_sets_them_up_after_the_ladder', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const all = Array.from(container.querySelectorAll('[data-testid="ladder"] section')).map((e) => e.getAttribute('data-testid'));
      expect(all).toEqual(['rung-ceiling', ...sectionIds]);
      expect(sectionIds.map((id) => section(container, id).querySelector('h2')!.textContent)).toEqual(['Who', 'When', 'Merge', 'Limits', 'Agents', 'Notifications']);
    });

    it('have_a_section_index_that_links_to_each', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('[data-testid="section-index"] a'));
      expect(links.map((a) => a.textContent)).toEqual(['Who', 'When', 'Merge', 'Limits', 'Agents', 'Notifications']);
      expect(links.map((a) => a.getAttribute('href'))).toEqual(sectionIds.map((id) => `#${id}`));
      expect(container.querySelector('[data-testid="section-index"]')!.className).toContain('lg:sticky');
    });

    it('put_every_field_under_the_section_it_belongs_to', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const has = (id: string, selector: string) => section(container, id).querySelector(selector) !== null;
      expect(has('automation-who', '#automation-teams')).toBe(true);
      expect(has('automation-who', 'input[aria-label="Folder"]')).toBe(true);
      expect(has('automation-who', 'textarea[aria-label="Definition of done"]')).toBe(false);
      expect(has('automation-when', '[data-testid="rung-start"]')).toBe(true);
      expect(has('automation-when', '#automation-run-start')).toBe(false);
      expect(has('automation-when', '#automation-finish')).toBe(false);
      expect(has('automation-when', 'textarea[aria-label="Definition of done"]')).toBe(true);
      expect(section(container, 'automation-when').textContent).not.toMatch(/Move the item|Moves the item/);
      expect(has('automation-merge', 'input[name="autonomy-level"]')).toBe(false); // the ladder above is the selector
      expect(has('automation-merge', 'textarea[aria-label="Public key"]')).toBe(true);
      expect(has('automation-merge', 'input[aria-label="Tokens per day"]')).toBe(false);
      for (const label of ['Tokens per day', 'Automatic merges per day', 'Items waiting at once', 'Waiting for a person at once', 'Provisional tokens per run']) {
        expect(has('automation-limits', `input[aria-label="${label}"]`), label).toBe(true);
      }
    });

    it('write_the_default_run_limit_as_a_number_with_its_source', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const line = section(container, 'automation-limits').querySelector('[data-testid="provisional-default"]')!.textContent;
      expect(line).toContain('2 000 000 tokens');
      expect(line).toContain('SWE-Effi');
      expect(container.textContent).not.toMatch(/USD|\$/);
    });
  });

  describe('Agents on the board', () => {
    const rungs = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-testid="agents-rung"]'));
    const withSetting = (setting: unknown) => {
      (PROJECT as unknown as Record<string, unknown>).agents_on_board = setting;
    };
    afterEach(() => withSetting(undefined));

    it('shows_the_four_levels_as_rungs_with_the_current_one_marked_and_a_line_each', async () => {
      withSetting({ level: 'act', creates_per_change_set: 0, creates_per_day: 0 });
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const section = container.querySelector<HTMLElement>('section[data-testid="automation-agents"]')!;
      expect(section.querySelector('h2')!.textContent).toBe('Agents');
      expect(rungs(container).map((r) => r.getAttribute('data-level'))).toEqual(['read', 'propose', 'act', 'create']);
      expect(rungs(container).map((r) => r.getAttribute('data-state'))).toEqual(['open', 'open', 'current', 'open']);
      expect(rungs(container)[2].querySelector('[data-testid="agents-rung-mark"]')!.textContent).toBe('Current');
      expect(rungs(container)[1].textContent).toContain('Changes wait for you to apply them.');
      expect(rungs(container)[2].textContent).toContain('Everything but new items applies by itself');
      expect(rungs(container)[2].querySelector<HTMLInputElement>('input')!.checked).toBe(true);
    });

    it('saves_the_chosen_level_with_the_caps_it_already_had', async () => {
      withSetting({ level: 'propose', creates_per_change_set: 5, creates_per_day: 20 });
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      rungs(container)[3].querySelector<HTMLInputElement>('input')!.click();
      await flush();
      expect(lastModelPatch()).toEqual({ agents_on_board: { level: 'create', creates_per_change_set: 5, creates_per_day: 20 } });
    });

    it('keeps_the_caps_off_until_create_and_says_they_start_at_zero', async () => {
      withSetting({ level: 'act', creates_per_change_set: 0, creates_per_day: 0 });
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(withInput(container, 'New items per change set').disabled).toBe(true);
      expect(withInput(container, 'New items per day').disabled).toBe(true);
      expect(withInput(container, 'New items per day').value).toBe('0');
      expect(container.querySelector('[data-testid="agents-caps-note"]')!.textContent).toContain('Create is off by default');
    });

    it('saves_each_cap_at_create_and_holds_it_inside_what_the_server_accepts', async () => {
      withSetting({ level: 'create', creates_per_change_set: 0, creates_per_day: 0 });
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      const perSet = withInput(container, 'New items per change set');
      expect(perSet.disabled).toBe(false);
      perSet.value = '4';
      perSet.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(lastModelPatch()).toEqual({ agents_on_board: { level: 'create', creates_per_change_set: 4, creates_per_day: 0 } });
      const perDay = withInput(container, 'New items per day');
      perDay.value = '999999';
      perDay.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(lastModelPatch().agents_on_board.creates_per_day).toBe(10000);
      expect(container.querySelector('[data-testid="agents-caps-note"]')!.textContent).toContain('behaves like Act');
    });

    it('says_the_stricter_of_the_rung_and_the_credential_wins', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      await flush();
      expect(container.querySelector('[data-testid="agents-credential-wins"]')!.textContent).toContain('The stricter of this rung and an agent');
      // A project saved before the setting existed reads as the default rung, Propose.
      expect(rungs(container).map((r) => r.getAttribute('data-state'))).toEqual(['open', 'current', 'open', 'open']);
    });
  });

  describe('Autonomy', () => {
    it('the_merge_on_done_switch_saves', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      const sw = withInput(container, 'Merge when moved to Done');
      expect(sw.checked).toBe(false);
      sw.click();
      await flush();
      expect(autonomyPuts().at(-1)).toMatchObject({ merge_on_done: true, verify_loop_max_attempts: 2 });
    });

    it('the_autonomy_section_saves_each_field_and_fills_the_example_stages', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      const cap = withInput(container, 'Times a rejected change goes back to the agent');
      cap.value = '3';
      cap.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1)).toMatchObject({ verify_loop_max_attempts: 3 });

      const tokens = withInput(container, 'Tokens per day');
      tokens.value = '5000';
      tokens.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1).budgets).toMatchObject({ tokens_per_day: 5000 });

      const waiting = withInput(container, 'Waiting for a person at once');
      waiting.value = '4';
      waiting.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1).budgets).toMatchObject({ tokens_per_day: 5000, waiting_max: 4 });
      waiting.value = '';
      waiting.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1).budgets.waiting_max).toBeNull();

      btn(container, "Fill the example stages").click();
      await flush();
      expect(autonomyPuts().at(-1).verify_require).toEqual(['criteria', 'suite', 'anti_tautology', 'static_analysis']);
      expect(withInput(container, 'Stages the verifier must run').value).toBe('criteria, suite, anti_tautology, static_analysis');

      const key = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Public key"]')!;
      key.value = 'PEM';
      key.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1).attestation_public_key).toBe('PEM');
    });

    it('a_domain_shows_its_merged_and_undone_counts_before_its_level_control', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      const row = container.querySelector('[data-testid="autonomy-domain"]')!;
      expect(withInput(row as HTMLElement, 'Domain name').value).toBe('docs');
      const counts = row.querySelector('[data-testid="domain-counts"]')!;
      expect(counts.textContent).toContain('4 merged');
      expect(counts.textContent).toContain('1 undone');
      const level = row.querySelector('select')!;
      expect(counts.compareDocumentPosition(level) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      level.value = 'L5';
      level.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
      expect(autonomyPuts().at(-1).domains[0]).toMatchObject({ name: 'docs', level: 'L5', path_globs: ['docs/**'] });
    });

    it('a_disabled_L4_shows_its_reason', async () => {
      autonomy.automatic_merge_blocked_by = ['GitHub polling is off on this board, so Tack cannot read CI or merge'];
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      const l4 = container.querySelector<HTMLInputElement>('input[name="autonomy-level"][value="L4"]')!;
      const l5 = container.querySelector<HTMLInputElement>('input[name="autonomy-level"][value="L5"]')!;
      const l3 = container.querySelector<HTMLInputElement>('input[name="autonomy-level"][value="L3"]')!;
      expect(l4.disabled).toBe(true);
      expect(l5.disabled).toBe(true);
      expect(l3.disabled).toBe(false);
      // The reason is said once, in the ladder's own lines; Merge no longer repeats it.
      expect(container.querySelector('[data-testid="ceiling-blocker"]')!.textContent).toContain('GitHub polling is off');
      expect(container.querySelector('[data-testid="autonomy-blocked"]')).toBeNull();
    });

    it('an_enabled_L4_saves_the_level', async () => {
      const { container } = mount(() => <AutomationPanel />);
      await flush();
      const l4 = container.querySelector<HTMLInputElement>('input[name="autonomy-level"][value="L4"]')!;
      expect(l4.disabled).toBe(false);
      l4.click();
      await flush();
      expect(autonomyPuts().at(-1).level).toBe('L4');
    });
  });
});
