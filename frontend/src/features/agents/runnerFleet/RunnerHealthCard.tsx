import { type Component, type JSX, For, Show } from 'solid-js';
import { Badge, type BadgeTone, Card } from '../../../shared/ui';
import { gateFeature, gateFeatureAcrossRunners, NO_DATA_REASON, type FeatureName } from '../../../shared/execution';
import type { RunnerCapabilities } from '../../../shared/execution';
import { formatCapacity, formatLabelChips } from './format';
import { versionText } from '../runnerObservations';
import { agentName } from '../../../shared/execution/agents';

/**
 * A runner's connection state, as far as this component is ever fed it.
 * `GET /runners` exists and reports a live heartbeat,
 * capability snapshot, and capacity for every runner (`AgentsPage.tsx`,
 * `RunWithAgentModal.tsx` both read it), but this component is only ever
 * mounted from `EnrollmentPanel.tsx`'s session-local roster, which does not
 * call it. So the only two states this component actually produces today are
 * `unconfirmed` (enrolled this browser session; connection status unknown)
 * and `unconfigured` (used for a runner that was revoked, or a form filled
 * in without ever calling enroll — a placeholder identity). `stale` and
 * `healthy` are kept in the type — and fully exercised by this file's own
 * tests — so this component needs no further design work if a caller ever
 * feeds it real capability data; nothing does today.
 */
export type RunnerConnectionStatus = 'unconfirmed' | 'stale' | 'healthy' | 'unconfigured';

const STATUS_LABEL: Record<RunnerConnectionStatus, string> = {
  unconfirmed: 'Connection unconfirmed',
  stale: 'Stale',
  healthy: 'Healthy',
  unconfigured: 'Unconfigured',
};

const STATUS_TONE: Record<RunnerConnectionStatus, 'neutral' | 'warning' | 'success'> = {
  unconfirmed: 'neutral',
  stale: 'warning',
  healthy: 'success',
  unconfigured: 'warning',
};

/** Badge tone/label for a runner's real `state` field (`GET /runners`,
 *  `RunnerSummary.state`) — distinct from `RunnerConnectionStatus` above,
 *  which describes what this browser session's own enrollment history has
 *  confirmed, not what the server currently records. `state` needs no
 *  staleness guess: `active`/`pending_enrollment`/`revoked` are exactly
 *  what the database holds right now. */
export function runnerStateBadge(state: string): { tone: BadgeTone; label: string } {
  switch (state) {
    case 'active':
      return { tone: 'success', label: 'Active' };
    case 'pending_enrollment':
      return { tone: 'neutral', label: 'Pending enrollment' };
    case 'revoked':
      return { tone: 'warning', label: 'Revoked' };
    default:
      return { tone: 'neutral', label: state };
  }
}

const FEATURES: FeatureName[] = ['cancel', 'resume', 'decisions', 'artifacts', 'usage'];
const FEATURE_LABEL: Record<FeatureName, string> = {
  cancel: 'Cancel',
  resume: 'Resume',
  decisions: 'Questions from the agent',
  artifacts: 'Artifacts',
  usage: 'Usage',
};

export interface RunnerHealthCardProps {
  name: string;
  runnerId: string;
  /** The ONLY input this component's health badge reads. Capability/capacity data
   *  below is display-only and must never upgrade the badge — see this
   *  file's `RunnerHealthCard.test.tsx` for the adversarial proof (a runner
   *  reporting full capability support while `unconfirmed` still shows no
   *  "Healthy" badge). */
  connectionStatus: RunnerConnectionStatus;
  /** Why `connectionStatus` is what it is — always populated, never blank,
   *  so an operator is never left guessing. */
  connectionReason: string;
  /** `null` when no capacity was ever recorded for this identity (e.g. a
   *  revoked runner this session never captured capacity for). */
  capacity: { total: number; available: number } | null;
  labels: unknown;
  /** `null` in every case this component can produce today — see this type's
   *  own doc comment. Wired so a future data source needs no further
   *  design work here. */
  capabilities: RunnerCapabilities | null;
  /** Optional control rendered at the right of the header row (the
   *  enrollment roster's "Revoke runner"). Presentation slot only. */
  action?: JSX.Element;
}

/**
 * Read-only summary card for one runner identity: health/capacity/protocol/
 * harness display plus per-feature support values, each with a visible
 * reason. Used by the session-local enrolled-runners list; a caller that
 * gets a real `capabilities` value from somewhere (e.g. `GET /runners`)
 * needs no further design work here to show it.
 */
const RunnerHealthCard: Component<RunnerHealthCardProps> = (props) => {
  const labelChips = () => formatLabelChips(props.labels);
  const gateOf = (feature: FeatureName) =>
    props.capabilities ? gateFeature(props.capabilities, feature) : gateFeatureAcrossRunners([], feature);
  const unreportedFeatures = () => FEATURES.filter((f) => !gateOf(f).enabled && gateOf(f).reason === NO_DATA_REASON).length;

  return (
    <Card
      class="flex flex-col gap-2 p-5"
      data-connection-status={props.connectionStatus}
    >
      <div class="flex flex-wrap items-center gap-2.5">
        <span class="text-lead font-bold" style={{ color: 'var(--color-text-primary)' }}>
          {props.name}
        </span>
        <span class="font-mono text-micro" style={{ color: 'var(--color-text-tertiary)' }}>
          {props.runnerId}
        </span>
        <Badge tone={STATUS_TONE[props.connectionStatus]}>{STATUS_LABEL[props.connectionStatus]}</Badge>
        <Show when={props.action}>
          <div class="ml-auto">{props.action}</div>
        </Show>
      </div>
      <p class="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
        {props.connectionReason}
      </p>

      <div class="flex flex-wrap items-center gap-1.5 text-small" style={{ color: 'var(--color-text-secondary)' }}>
        <span>
          {props.capacity ? formatCapacity(props.capacity.total, props.capacity.available) : 'capacity unknown'}
        </span>
        <For each={labelChips()}>
          {(chip) => (
            <span
              class="rounded-sm px-2.5 py-[3px] font-mono text-micro"
              style={{ background: 'var(--color-bg-subtle)', color: 'var(--color-text-secondary)' }}
            >
              {chip}
            </span>
          )}
        </For>
      </div>

      <div class="text-small" style={{ color: 'var(--color-text-secondary)' }}>
        Protocol version: {props.capabilities?.protocol_version ?? 'not reported'}
      </div>

      <div class="flex flex-wrap items-center gap-1.5 text-small">
        <p style={{ color: 'var(--color-text-tertiary)' }}>
          Agents
        </p>
        <Show
          when={props.capabilities && props.capabilities.harnesses.length > 0}
          fallback={
            <p style={{ color: 'var(--color-text-tertiary)' }}>
              no agent capability data available
            </p>
          }
        >
          <ul class="flex flex-wrap gap-1.5">
            <For each={props.capabilities?.harnesses ?? []}>
              {(h) => (
                <li class="rounded-sm bg-app px-2.5 py-[3px]" style={{ color: 'var(--color-text-secondary)' }}>
                  <span class="font-semibold">{agentName(h.harness_kind)}</span> {versionText(h)}
                  <Show when={h.probe_error}>
                    {(err) => (
                      <span style={{ color: 'var(--color-danger-600)' }}> — probe error: {err()}</span>
                    )}
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 text-small">
        <p style={{ color: 'var(--color-text-tertiary)' }}>
          Feature support
        </p>
        <Show when={unreportedFeatures() > 0}>
          <p data-testid="features-unreported" style={{ color: 'var(--color-text-tertiary)' }}>
            {props.capabilities
              ? 'This computer did not report some of these features.'
              : 'This computer has not reported what it supports.'}
          </p>
        </Show>
        <ul class="flex flex-wrap gap-1.5">
          <For each={FEATURES}>
            {(feature) => {
              const gate = () => gateOf(feature);
              // A feature nothing was reported for reads "not reported"; the one line above says why.
              const unreported = () => !gate().enabled && gate().reason === NO_DATA_REASON;
              return (
                <li
                  class="inline-flex flex-wrap items-center gap-1 rounded-sm bg-app py-[3px] pl-2.5 pr-[3px]"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {FEATURE_LABEL[feature]}:{' '}
                  <Badge tone={gate().enabled ? 'success' : 'neutral'}>
                    {gate().enabled ? 'supported' : unreported() ? 'not reported' : 'not supported'}
                  </Badge>
                  <Show when={gate().reason && !unreported()}>
                    <span class="pr-2" style={{ color: 'var(--color-text-tertiary)' }}> — {gate().reason}</span>
                  </Show>
                </li>
              );
            }}
          </For>
        </ul>
      </div>
    </Card>
  );
};

export default RunnerHealthCard;
