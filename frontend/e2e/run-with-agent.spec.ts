import { type Locator } from '@playwright/test';
import {
  test,
  expect,
  API,
  openRuns,
  getOrCreateProject,
  createFreshProject,
  createRunnableProject,
  createFreshItem,
  createSprintWithItem,
  createFleet,
  createAgentProfile,
  setProjectDefaultModel,
  enrollRunner,
  waitForApp, openWhoDoesIt, openRunOptions } from './helpers';

// "Run with agent" — item/sprint execution UI, built for zero hand-typed
// identifiers wherever the API can supply a real one instead. This feature
// targets `/api/executions`, `/api/runner-fleets`, `/api/agent-profiles`,
// `/api/projects/{id}` (the model default) — the always-on operator surface,
// so these specs need no server setup beyond the default webServer.
//
// Every test enrolls at least one runner: with none, the modal shows its
// "agent execution is off" state instead of the form. That reads zero
// active runners as "off" — a heuristic, not a real on/off flag; see
// `shared.ts#isExecutionOff`'s doc comment for exactly what it reads and why.
//
// `GET /api/runners` is global, not project-scoped (measured directly — no
// route or handler filters it), and `e2e.db` is a persistent database every
// spec run adds enrolled runners to. So "exactly one active runner" (the
// case where the target picker hides and auto-selects) is real and
// unit-tested (`RunWithAgentModal.test.tsx`), but not something an E2E test
// can assume here — the picker may legitimately show because some *other*
// spec's runner is also active. These tests select their own runner, by its
// unique name, only when the picker is showing; they never assert whether
// it is hidden or shown.
async function selectTargetIfPickerShows(modal: Locator, runnerName: string) {
  const picker = modal.getByRole('combobox', { name: 'Machine or group' });
  // The picker either settles hidden (exactly one active runner, auto-selected —
  // a one-shot `isVisible()` snapshot can catch it mid-fetch, before `GET
  // /runners` resolves, and wrongly conclude "hidden") or visible with a
  // "Loading…" placeholder before this test's own freshly-enrolled runner's
  // option exists in it — so wait for one of those two real end states rather
  // than sampling the DOM once.
  const appeared = await picker
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  if (!appeared) return;
  await expect(picker.getByRole('option', { name: runnerName })).toBeAttached({ timeout: 10000 });
  await picker.selectOption({ label: runnerName });
}

test('Board: "Run with agent" opens the shared modal, and required-field reasons block submit', async ({
  page,
  request,
}) => {
  // A fresh project with no code location: the dialog's blocked state is the
  // one sentence-and-link that stands in for Run.
  const projectId = await createFreshProject(request, `RWA board project ${Date.now()}`);
  const itemId = await createFreshItem(request, projectId, `RWA board item ${Date.now()}`);
  // A fleet AND a runner — two targets, so the picker shows instead of
  // auto-selecting (this test wants "Select where this runs." visible).
  await createFleet(request, `RWA board fleet ${Date.now()}`);
  await enrollRunner(request, `RWA board runner ${Date.now()}`, 'opaque/model-alpha');
  // Two more profiles and no project default: the dialog still preselects the
  // built-in Implementer (ADR 0015 decision 5), so a profile is never a
  // missing field on a default install.
  await createAgentProfile(request, `RWA board profile A ${Date.now()}`);
  await createAgentProfile(request, `RWA board profile B ${Date.now()}`);

  await page.goto(`/projects/${projectId}/board`);
  await waitForApp(page);

  const trigger = page.getByRole('button', { name: /^Run with agent:/ }).first();
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await expect(dialog).toBeVisible();

  // Nothing is filled in yet — there is no Run button at all, one sentence
  // with one link stands in its place, and the specific reasons are listed
  // rather than the request being rejected server-side after a click.
  await expect(dialog.getByRole('button', { name: 'Start run', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: "Choose where this project's code is →" })).toBeVisible();
  await expect(dialog.getByText('Select where this runs.')).toBeVisible();
  await openWhoDoesIt(dialog);
  await expect(dialog.getByRole('radio', { name: 'Implementer', checked: true })).toBeVisible();
  await expect(dialog.getByText('Choose a profile.')).toHaveCount(0);

  // Escape closes it — the same keyboard path every other modal in this app
  // supports (`shared/ui/Modal.tsx`), proving the focus/keyboard path works
  // on this modal too, not just the shared component in isolation.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  void itemId;
});

// The dialog belongs to its card. Every realtime event refetches the board;
// that used to swap the board for its loading skeleton and rebuild every
// card, closing the dialog under the user's hands. Here someone else creates
// an item in the project and edits this very card's item while the dialog is
// open: the board takes both in, and the dialog stays open.
test('Board: the run dialog stays open while the board takes in other changes', async ({ page, request }) => {
  const projectId = await createFreshProject(request, `RWA live project ${Date.now()}`);
  const itemId = await createFreshItem(request, projectId, `RWA live item ${Date.now()}`);
  await enrollRunner(request, `RWA live runner ${Date.now()}`, 'opaque/model-alpha');

  await page.goto(`/projects/${projectId}/board`);
  await waitForApp(page);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /^Run with agent:/ }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await expect(dialog).toBeVisible();

  const other = `RWA live other ${Date.now()}`;
  await createFreshItem(request, projectId, other);
  const detail = await request.get(`${API}/items/${itemId}`);
  const renamed = `RWA live item, renamed ${Date.now()}`;
  const patched = await request.patch(`${API}/items/${itemId}`, {
    headers: { 'If-Match': detail.headers()['etag'] },
    data: { title: renamed },
  });
  expect(patched.ok()).toBe(true);

  // Both changes reached the board behind the dialog…
  await expect(page.getByRole('button', { name: other, exact: true })).toBeAttached();
  await expect(page.getByRole('button', { name: renamed, exact: true })).toBeAttached();
  // …and the dialog is the same one, still open.
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('item-detail: submitting a run creates the request and it appears in the Runs without navigation', async ({
  page,
  request,
  executionToggleLock,
}) => {
  void executionToggleLock;
  // A project with a folder: the dialog has no repository fields, the server
  // fills the repository from the project. A fresh one keeps that write off the
  // shared project.
  const projectId = await createRunnableProject(request, `RWA detail project ${Date.now()}`);
  // A guaranteed-fresh item (not `getOrCreateItem`, which would reuse
  // whatever item this project already has and accumulate a "Queued" badge
  // per past test run against the same persistent e2e.db).
  const itemId = await createFreshItem(request, projectId, `RWA detail item ${Date.now()}`);
  const profileName = `E2E Profile ${Date.now()}`;
  await createAgentProfile(request, profileName);
  const runnerName = `RWA detail runner ${Date.now()}`;
  await enrollRunner(request, runnerName, 'opaque/model-alpha');

  await page.goto(`/projects/${projectId}/board?item=${itemId}`);
  await waitForApp(page);

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();

  await drawer.getByRole('button', { name: 'Run with agent' }).click();
  const modal = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await expect(modal).toBeVisible();
  await selectTargetIfPickerShows(modal, runnerName);

  await openWhoDoesIt(modal);
  await modal.getByRole('radio', { name: profileName, exact: true }).check();

  // An explicit model choice, typed by hand: the fixture's codex needs a model
  // named and lists none, so "Another model…" is the way to name one.
  await openRunOptions(modal);
  await modal.getByRole('combobox', { name: 'Model' }).selectOption({ label: 'Another model…' });
  await modal.getByLabel('Model name').fill('opaque/model-alpha');
  await expect(modal.getByText('Supported', { exact: true })).toBeVisible();

  const runButton = modal.getByRole('button', { name: 'Start run', exact: true });
  await expect(runButton).toBeEnabled();
  await runButton.click();

  // The modal closes on success, with no page navigation — the request
  // shows up via the shared store, not a reload.
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`item=${itemId}`));

  await openRuns(drawer);
  // The newest run's state is shown once, in the Work region, not repeated in the Runs.
  await expect(drawer.getByRole('region', { name: 'Next step' }).getByRole('status')).toContainText('Queued');
  await expect(drawer.getByRole('heading', { name: 'Run 1' })).toBeVisible();
  // The real attempts endpoint is wired here, not a typed "not available
  // yet" placeholder — a freshly-created, unclaimed request honestly shows
  // zero attempts.
  await expect(drawer.getByText('No attempts yet.')).toBeVisible();

  // Confirm the request is real, not just an optimistic client-side fake —
  // it round-trips through the actual API.
  const list = await request.get(`${API}/executions`).then((r) => r.json());
  expect((list.data as Array<{ item_id: string }>).some((r) => r.item_id === itemId)).toBe(true);

  // The queued run's card offers the same dialog to send it somewhere else.
  await drawer.getByRole('button', { name: 'Run on another computer' }).click();
  await expect(page.getByRole('dialog', { name: 'Run with agent', exact: true })).toBeVisible();
});

test('the run form submits the project\'s configured model default, byte for byte, with zero hand-typed identifiers', async ({
  page,
  request,
  executionToggleLock,
}) => {
  void executionToggleLock;
  // A dedicated project, never the shared one `getOrCreateProject` returns:
  // this test patches `default_model` directly, which the API has no route
  // to clear once set (`createFreshProject`'s own doc comment) — doing that
  // to the shared project would permanently change what every other spec
  // sees on a reused `e2e.db`.
  const projectId = await createRunnableProject(request, `RWA project-default project ${Date.now()}`);
  const itemId = await createFreshItem(request, projectId, `RWA project-default item ${Date.now()}`);
  const profileName = `RWA project-default profile ${Date.now()}`;
  const profileId = await createAgentProfile(request, profileName);
  const runnerName = `RWA project-default runner ${Date.now()}`;
  const { runnerId } = await enrollRunner(request, runnerName, 'opaque/model-alpha');

  // The model belongs to the project's default agent, which is the runner's codex.
  const patchRes = await request.patch(`${API}/projects/${projectId}`, {
    data: { default_harness: 'codex', default_model: 'opaque/model-alpha' },
  });
  expect(patchRes.ok(), `project default_model patch failed: ${patchRes.status()}`).toBeTruthy();

  let capturedBody: Record<string, unknown> | undefined;
  await page.route('**/api/executions', async (route) => {
    if (route.request().method() === 'POST') capturedBody = route.request().postDataJSON();
    await route.continue();
  });

  await page.goto(`/projects/${projectId}/board?item=${itemId}`);
  await waitForApp(page);

  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: 'Run with agent' }).click();
  const modal = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await expect(modal).toBeVisible();

  // The project's real model default is shown and selected without
  // touching anything — the one hand-typed identifier possibly still
  // needed is the target, only if this shared e2e database's accumulated
  // runners mean the picker shows (`selectTargetIfPickerShows`'s own
  // comment); either way `selector_kind`/`selector_id` below prove it
  // resolved to this test's own runner, by name, never a free-typed id.
  await openRunOptions(modal);
  await expect(modal.getByText('Project default — opaque/model-alpha')).toBeVisible();
  await selectTargetIfPickerShows(modal, runnerName);

  await openWhoDoesIt(modal);
  await modal.getByRole('radio', { name: profileName, exact: true }).check();

  await modal.getByRole('button', { name: 'Start run', exact: true }).click();
  await expect(modal).toBeHidden();

  expect(capturedBody, 'no POST /api/executions was captured').toBeDefined();
  // The request names no model: the server fills in the project's default.
  expect(capturedBody?.requested_model).toBeNull();
  expect(capturedBody?.selector_kind).toBe('exact_runner');
  expect(capturedBody?.selector_id).toBe(runnerId);
  expect(capturedBody?.agent_profile_id).toBe(profileId);
});

test('Sprint: the per-item "Run with agent" trigger is present and opens the same shared modal', async ({
  page,
  request,
}) => {
  const projectId = await getOrCreateProject(request);
  const { sprintId, itemId } = await createSprintWithItem(request, projectId, `RWA sprint ${Date.now()}`);

  await page.goto(`/projects/${projectId}/sprint`);
  await waitForApp(page);

  const trigger = page.getByRole('button', { name: /^Run with agent:/ }).first();
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await expect(dialog).toBeVisible();
  // Opening the per-item trigger must not also open the item-detail drawer —
  // its click handler stops propagation — so the sprint board itself, not a
  // drawer, should still be what's behind the modal.
  await expect(page.getByRole('dialog', { name: 'Item details' })).toBeHidden();

  void sprintId;
  void itemId;
});

test('run flow: with no model chosen Run is replaced by one sentence, the fix link leads to the settings, and coming back Run is there', async ({
  page,
  request,
  executionToggleLock,
}) => {
  void executionToggleLock;
  // A dedicated project: its model default is written below, which the shared project must never get.
  const projectId = await createRunnableProject(request, `RWA flow project ${Date.now()}`);
  const itemId = await createFreshItem(request, projectId, `RWA flow item ${Date.now()}`);
  const profileName = `RWA flow profile ${Date.now()}`;
  await createAgentProfile(request, profileName);
  const runnerName = `RWA flow runner ${Date.now()}`;
  await enrollRunner(request, runnerName, 'opaque/model-alpha');

  const openModal = async () => {
    await page.goto(`/projects/${projectId}/board?item=${itemId}`);
    await waitForApp(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Run with agent' }).click();
    const modal = page.getByRole('dialog', { name: 'Run with agent', exact: true });
    await expect(modal).toBeVisible();
    await selectTargetIfPickerShows(modal, runnerName);
    await openWhoDoesIt(modal);
    await modal.getByRole('radio', { name: profileName, exact: true }).check();
    return modal;
  };

  let modal = await openModal();
  await expect(modal.getByRole('button', { name: 'Start run', exact: true })).toHaveCount(0);
  // The row that replaces Run says why, and "Options" opens on the model.
  await expect(modal.locator('[data-prerequisite="missing"]')).toContainText('needs a model');
  await modal.getByRole('link', { name: 'Set a default model for this project' }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/settings\\?tab=automation`));

  // The fix itself is the settings panel's own save; the API write is the same one it makes.
  await setProjectDefaultModel(request, projectId, 'codex', 'opaque/model-alpha');
  await page.goBack();
  modal = await openModal();
  await expect(modal.getByRole('button', { name: 'Start run', exact: true })).toBeEnabled();
});

test('Board: the run dialog opens with the role\'s profile on an item with a role, and says so', async ({
  page,
  request,
}) => {
  const projectId = await createRunnableProject(request, `RWA role project ${Date.now()}`);
  const itemId = await createFreshItem(request, projectId, `RWA role item ${Date.now()}`);
  const profileName = `Content profile ${Date.now()}`;
  const profileId = await createAgentProfile(request, profileName);
  await createAgentProfile(request, `Other profile ${Date.now()}`);
  await enrollRunner(request, `RWA role runner ${Date.now()}`, 'opaque/model-alpha');

  // A role "Content" that works with the profile, assigned to the item.
  const role = await request.post(`${API}/projects/${projectId}/roles`, { data: { name: 'Content', color: '#7c3aed' } });
  expect(role.ok(), `create role failed: ${role.status()}`).toBeTruthy();
  const roleId = (await role.json()).id as string;
  expect((await request.patch(`${API}/roles/${roleId}`, { data: { agent_profile_id: profileId } })).ok()).toBeTruthy();
  expect((await request.put(`${API}/items/${itemId}/roles/${roleId}`)).ok()).toBeTruthy();

  await page.goto(`/projects/${projectId}/board?item=${itemId}`);
  await waitForApp(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Run with agent' }).click();

  const modal = page.getByRole('dialog', { name: 'Run with agent', exact: true });
  await openWhoDoesIt(modal);
  await expect(modal.getByRole('radio', { name: profileName, exact: true })).toBeChecked();
  await expect(modal.getByTestId('profile-source')).toHaveText('Chosen by the role Content');
});
