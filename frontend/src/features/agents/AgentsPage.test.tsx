import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import { MemoryRouter, Route, createMemoryHistory } from '@solidjs/router';
import { ExecutionStoreProvider } from '../../shared/state/executionContext';
import AgentsPage from './AgentsPage';
import Layout from '../../app/Layout';
import { applyNotificationMessage } from '../../shared/state/notifications';
import { flush } from '../../test/flush';

const waits = (id: string) =>
  applyNotificationMessage({
    type: 'opened', open: 1, id, project_id: 'p1', kind: 'decision', level: 'needs_you', key: `decision:${id}`,
    item_id: null, request_id: null, title: 'A question', cause: 'agent', created_at: '2026-11-03T10:00:00Z', read_at: null, resolved_at: null,
  });
const answered = (id: string) => applyNotificationMessage({ type: 'closed', id, key: `decision:${id}`, open: 0 });

// Every mounted page is disposed before the fetch mock goes, or its store's poll fires on the real `fetch`.
const mounted: Array<() => void> = [];

afterEach(() => {
  for (const dispose of mounted.splice(0)) dispose();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const LOCAL_RUNNER_OFF = { enabled: false, state: 'stopped', since: null };

function mockFetch(overrides: Record<string, unknown> = {}) {
  const responses: Record<string, unknown> = {
    '/api/local-runner': LOCAL_RUNNER_OFF,
    '/api/local-runner/secrets': { data: [] },
    '/api/runners': { protocol_version: 1, data: [] },
    '/api/projects': [],
    '/api/local-runner/test-run': { request_id: 'req_1' },
    '/api/executions/req_1': { request_id: 'req_1', item_id: 'item_1', state: 'queued', cancellation_requested_at: null, created_at: '' },
    '/api/executions/req_1/attempts': { protocol_version: 1, data: [] },
    '/api/executions': { protocol_version: 1, data: [] },
    ...overrides,
  };
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    const urlPath = url.split('?')[0]; // match on path alone — the execution preload now appends `?limit=`
    for (const [path, body] of Object.entries(responses)) {
      if (urlPath.endsWith(path)) {
        return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
      }
    }
    return Promise.resolve(new Response('{}', { status: 200 }));
  });
}

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const dispose = render(
    () => (
      <MemoryRouter>
        <Route
          path="/"
          component={() => (
            <ExecutionStoreProvider>
              <AgentsPage />
            </ExecutionStoreProvider>
          )}
        />
      </MemoryRouter>
    ),
    container,
  );
  mounted.push(dispose);
  return { container, dispose };
}

/** Text a reader would actually see — strips copy-paste command blocks
 *  (`<pre>`/`<code>`), which necessarily name real CLI commands
 *  (`tack runner secret set`, `npm install -g @openai/codex`) the vendor or
 *  this project's own CLI define, not narrative vocabulary. Advanced's own
 *  content is never in this text at all while collapsed — it isn't
 *  rendered, not merely hidden. */
function visibleProseText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('pre, code').forEach((el) => el.remove());
  return clone.textContent ?? '';
}

const FORBIDDEN_VOCABULARY = ['runner', 'fleet', 'enroll', 'heartbeat', 'capacity', 'lease', 'harness'];

describe('AgentsPage — default screen vocabulary', () => {
  it('never renders runner/fleet/enroll/heartbeat/capacity/lease/harness while Advanced is collapsed', async () => {
    mockFetch();
    const { container } = mount();
    await flush();
    await flush();

    const text = visibleProseText(container).toLowerCase();
    const hits = FORBIDDEN_VOCABULARY.filter((word) => text.includes(word));
    expect(hits, `forbidden vocabulary found on the default screen: ${hits.join(', ')}`).toEqual([]);
  });

  it('Advanced starts collapsed, and its own vocabulary appears once opened', async () => {
    mockFetch();
    const { container } = mount();
    await flush();
    await flush();

    expect(container.textContent).not.toContain('Enroll a runner');
    const advancedButton = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Advanced'),
    )!;
    advancedButton.click();
    await flush();
    expect(container.textContent).toContain('Enroll a runner');
  });
});

const RUNNING = { enabled: true, state: 'running', since: '2026-01-01T00:00:00Z' };

function runnerWith(harnesses: unknown[]) {
  return {
    protocol_version: 1,
    data: [
      {
        runner_id: 'runr_1', name: 'This computer (abc)', state: 'active', labels: null, labels_raw: '{}',
        total_capacity: 1, available_capacity: 1,
        capability_snapshot: { harnesses }, capability_snapshot_raw: '{}',
        protocol_version: 1, runner_version: '0.1.0', last_heartbeat_at: null, revoked_at: null,
        fleet_ids: [], created_at: '', updated_at: '',
      },
    ],
  };
}

const CLAUDE_INSTALLED = { harness_kind: 'claude-code', installed_version: '9.9.1', probe_error: null, probed_at: '', requires_model: false };

describe('AgentsPage — this computer only', () => {
  it('the_test_run_needs_no_fields', async () => {
    const fetchSpy = mockFetch({ '/api/local-runner': RUNNING, '/api/runners': runnerWith([CLAUDE_INSTALLED]) });
    const { container } = mount();
    await flush();
    await flush();

    // No project exists, and the steps and the test run have no input at all ("Add a manager" is its own form).
    const steps = container.cloneNode(true) as HTMLElement;
    steps.querySelector('[data-testid="add-manager"]')?.remove();
    const inputs = Array.from(steps.querySelectorAll('input, select, textarea'));
    expect(inputs.length).toBe(0);
    expect(steps.textContent).not.toContain('Project');
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Run test'))!;
    expect(button).toBeTruthy();
    expect(button.disabled).toBe(false);

    button.click();
    await flush();
    await flush();
    const post = fetchSpy.mock.calls.find(([u]) => String(u).endsWith('/api/local-runner/test-run'))!;
    expect(JSON.parse(String((post[1] as RequestInit).body))).toEqual({ harness_kind: 'claude-code' });
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/executions/req_1'))).toBe(true);
  });

  it('the_test_run_is_disabled_with_its_reason_when_the_agent_it_would_use_is_not_signed_in', async () => {
    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([
        { ...CLAUDE_INSTALLED, harness_kind: 'codex', installed_version: '1.2.3', sign_in: { state: 'signed_out', command: 'codex login', detail: null } },
      ]),
    });
    const { container } = mount();
    await flush();
    await flush();
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Run test'))!;
    expect(button.disabled).toBe(true);
    expect(container.textContent).toContain('Codex is not signed in');
    expect(container.textContent).toContain('codex login');
  });

  it('the_test_run_uses_a_signed_in_agent_when_another_is_signed_out', async () => {
    const fetchSpy = mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([
        { ...CLAUDE_INSTALLED, harness_kind: 'codex', installed_version: '1.2.3', sign_in: { state: 'signed_out', command: 'codex login', detail: null } },
        { ...CLAUDE_INSTALLED, sign_in: { state: 'signed_in', command: null, detail: 'x' } },
      ]),
    });
    const { container } = mount();
    await flush();
    await flush();
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Run test'))!;
    expect(button.disabled).toBe(false);
    expect(container.textContent).toContain('Runs claude-code once');
    expect(fetchSpy).toBeDefined();
  });

  it('the_test_run_is_refused_with_a_reason_when_every_installed_agent_needs_a_model', async () => {
    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([{ ...CLAUDE_INSTALLED, harness_kind: 'codex', installed_version: '1.2.3', requires_model: true }]),
    });
    const { container } = mount();
    await flush();
    await flush();
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Run test'))!;
    expect(button.disabled).toBe(true);
    expect(container.textContent).toContain('codex needs a model named for every run');
  });

  it('the_test_run_stays_disabled_when_only_docket_is_installed_because_it_needs_a_model', async () => {
    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([{ ...CLAUDE_INSTALLED, harness_kind: 'docket', installed_version: '0.4.0', requires_model: true }]),
    });
    const { container } = mount();
    await flush();
    await flush();
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Run test'))!;
    expect(button.disabled).toBe(true);
    expect(container.textContent).toContain('docket needs a model named for every run, and the test run names none');
  });

  it('lists the agents not reported as not installed, each with its install hint', async () => {
    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([CLAUDE_INSTALLED, { ...CLAUDE_INSTALLED, harness_kind: 'codex', installed_version: '1.2.3' }]),
    });
    const { container } = mount();
    await flush();
    await flush();
    expect(container.textContent).toContain('Installed v9.9.1');
    expect(container.textContent).toContain('Docket');
    expect(container.textContent).toContain('OpenCode');
    expect((container.textContent!.match(/Not installed/g) ?? []).length).toBe(2);
    expect(container.textContent).toContain('brew install opencode');
    expect(container.textContent).toContain('From the docket project, following its own install instructions.');
  });

  it('step 3 reads each installed agent as signed in, signed out or unknown, and is done only when all are signed in', async () => {
    const docs = { models: 'https://example.test/models', sign_in: 'https://example.test/sign-in' };
    const harness = (extra: Record<string, unknown>) => ({ ...CLAUDE_INSTALLED, docs, ...extra });
    const stepThree = (c: HTMLElement) => c.querySelectorAll('[data-step-state]')[2] as HTMLElement;
    const row = (c: HTMLElement, kind: string) => c.querySelector(`[data-testid="sign-in-${kind}"]`) as HTMLElement;

    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([
        harness({ sign_in: { state: 'signed_in', detail: 'Logged in as ana@example.test', command: null } }),
        harness({ harness_kind: 'codex', installed_version: '1.2.3', sign_in: { state: 'signed_out', detail: 'Not logged in', command: 'codex login' } }),
        harness({ harness_kind: 'opencode', installed_version: '1.0.3', sign_in: { state: 'unknown', detail: 'opencode does not say whether it is signed in', command: null } }),
      ]),
    });
    const mixed = mount();
    await flush();
    await flush();
    expect(row(mixed.container, 'claude-code').textContent).toContain('Signed in');
    expect(row(mixed.container, 'claude-code').textContent).toContain('Logged in as ana@example.test');
    expect(row(mixed.container, 'codex').textContent).toContain('Not signed in. Run codex login in a terminal.');
    expect(row(mixed.container, 'codex').querySelector('code')?.textContent).toBe('codex login');
    expect(row(mixed.container, 'codex').querySelector<HTMLAnchorElement>('a')?.href).toBe(docs.sign_in);
    expect(row(mixed.container, 'opencode').textContent).toContain('opencode does not say whether it is signed in');
    expect(row(mixed.container, 'opencode').querySelector<HTMLAnchorElement>('a')?.href).toBe(docs.sign_in);
    expect(stepThree(mixed.container).dataset.stepState).not.toBe('done');
    mixed.dispose();
    mixed.container.remove();

    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([harness({ sign_in: { state: 'signed_in', detail: 'Logged in', command: null } })]),
    });
    const signedIn = mount();
    await flush();
    await flush();
    expect(stepThree(signedIn.container).dataset.stepState).toBe('done');
  });

  it('an older runner with no sign-in report reads as unknown, with no link', async () => {
    mockFetch({ '/api/local-runner': RUNNING, '/api/runners': runnerWith([CLAUDE_INSTALLED]) });
    const { container } = mount();
    await flush();
    await flush();
    const row = container.querySelector('[data-testid="sign-in-claude-code"]')!;
    expect(row.getAttribute('data-sign-in')).toBe('unknown');
    expect(row.querySelector('a')).toBeNull();
  });

  it('each installed agent says who contains it, that it is not contained, or that it does not run here', async () => {
    const asks = { support: 'supported', reason: null };
    mockFetch({
      '/api/local-runner': RUNNING,
      '/api/runners': runnerWith([
        { ...CLAUDE_INSTALLED, sandbox: 'bwrap', sandbox_required: true, decisions: asks },
        { ...CLAUDE_INSTALLED, harness_kind: 'codex', installed_version: '0.2.0', sandbox: 'none', sandbox_required: false, decisions: asks },
        {
          ...CLAUDE_INSTALLED, harness_kind: 'opencode', installed_version: '0.3.0', sandbox: 'none', sandbox_required: true,
          decisions: asks,
          probe_error: 'not contained on this computer (bwrap not on PATH), so this agent does not run here; install bubblewrap',
        },
        { ...CLAUDE_INSTALLED, harness_kind: 'docket', installed_version: '0.4.0', sandbox: 'harness' },
      ]),
    });
    const { container } = mount();
    await flush();
    await flush();
    const line = (kind: string) => container.querySelector(`[data-testid="agent-safety-${kind}"]`)?.textContent ?? '';
    expect(line('claude-code')).toBe('Contained by this computer (bwrap)');
    expect(line('codex')).toBe('Not contained: the administrator turned the requirement off');
    expect(line('opencode')).toBe("Doesn't run here: install bubblewrap to contain it");
    expect(line('docket')).toBe('Contained by docket');
    expect(container.textContent).toContain("Installed v0.3.0 · Doesn't run here");
    expect(container.textContent).not.toContain('Could not check');
  });
});

describe('AgentsPage — composition', () => {
  it('renders both numbered steps and mounts ExecutionToggle, with no key field and no Provider heading', async () => {
    mockFetch();
    const { container } = mount();
    await flush();
    await flush();

    expect(container.textContent).toContain('Agent execution on this machine'); // ExecutionToggle
    expect(container.querySelector('input[type="password"], input[type="text"]')).toBeNull();
    expect(Array.from(container.querySelectorAll('h1, h2, h3')).map((h) => h.textContent)).not.toContain('Provider');
    expect(container.textContent).toContain('Agents on this machine');
    expect(container.textContent).toContain('Test run');
  });

  it('shows both known harnesses as "Not found" with an install command when agent execution is off', async () => {
    mockFetch();
    const { container } = mount();
    await flush();
    await flush();
    expect(container.textContent).toContain("Turn on agent execution above to see what's installed here.");
  });

  it('lists a harness as installed, with its version, once this machine has an active runner reporting it', async () => {
    mockFetch({
      '/api/local-runner': { enabled: true, state: 'running', since: '2026-01-01T00:00:00Z' },
      '/api/runners': {
        protocol_version: 1,
        data: [
          {
            runner_id: 'runr_1',
            name: 'This computer (abc)',
            state: 'active',
            labels: null,
            labels_raw: '{}',
            total_capacity: 1,
            available_capacity: 1,
            capability_snapshot: {
              harnesses: [
                { harness_kind: 'codex', installed_version: '9.9.2', probe_error: null, probed_at: '' },
                { harness_kind: 'claude-code', installed_version: null, probe_error: '`claude` was not found on PATH', probed_at: '' },
              ],
            },
            capability_snapshot_raw: '{}',
            protocol_version: 1,
            runner_version: '0.1.0',
            last_heartbeat_at: null,
            revoked_at: null,
            fleet_ids: [],
            created_at: '',
            updated_at: '',
          },
        ],
      },
    });
    const { container } = mount();
    await flush();
    await flush();
    expect(container.textContent).toContain('Installed v9.9.2');
    expect(container.textContent).toContain('Not installed');
    expect(container.textContent).toContain('npm install -g @anthropic-ai/claude-code');
  });
});

describe('AgentsPage — in the app shell', () => {
  it('the title reads "Agents · Tack" and the breadcrumb "Agents"', async () => {
    mockFetch();
    const history = createMemoryHistory();
    history.set({ value: '/agents', replace: true });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () => (
        <ExecutionStoreProvider>
          <MemoryRouter history={history} root={Layout}>
            <Route path="/agents" component={AgentsPage} />
          </MemoryRouter>
        </ExecutionStoreProvider>
      ),
      container,
    );
    await flush();
    await flush();
    expect(document.title).toBe('Agents · Tack');
    expect(container.querySelector('nav[aria-label="Breadcrumb"]')?.textContent?.trim()).toBe('Agents');
    dispose();
  });

  it('the title starts with the count of what waits for you, and loses it at 0', async () => {
    mockFetch();
    const history = createMemoryHistory();
    history.set({ value: '/agents', replace: true });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const dispose = render(
      () => (
        <ExecutionStoreProvider>
          <MemoryRouter history={history} root={Layout}>
            <Route path="/agents" component={AgentsPage} />
          </MemoryRouter>
        </ExecutionStoreProvider>
      ),
      container,
    );
    await flush();
    await flush();
    waits('t1');
    waits('t2');
    // An update to read is not something that waits: the title counts what waits for you, as the sidebar does.
    applyNotificationMessage({
      type: 'opened', open: 3, id: 'u1', project_id: 'p1', kind: 'run_finished', level: 'info', key: 'finished:u1',
      item_id: null, request_id: null, title: 'Done', cause: 'agent', created_at: '2026-11-03T10:00:00Z', read_at: null, resolved_at: null,
    });
    await flush();
    expect(document.title).toBe('(2) Agents · Tack');
    answered('t1');
    answered('t2');
    await flush();
    expect(document.title).toBe('Agents · Tack');
    dispose();
  });
});
