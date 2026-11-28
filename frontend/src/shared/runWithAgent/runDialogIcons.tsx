import { type Component, type JSX, Show } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import type { AgentCapabilityId } from '../execution/agents';

// The glyphs the run dialog draws in place of sentences. Each is decorative on its own: the caller
// wraps it with the words a screen reader and a tooltip need.

interface GlyphProps {
  size?: number;
}

function glyph(body: () => JSX.Element): Component<GlyphProps> {
  return (props) => (
    <svg
      width={props.size ?? 14}
      height={props.size ?? 14}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="flex-none"
    >
      {body()}
    </svg>
  );
}

export const IconBranch = glyph(() => (
  <>
    <circle cx="4.5" cy="3.5" r="1.5" />
    <circle cx="4.5" cy="12.5" r="1.5" />
    <circle cx="11.5" cy="6" r="1.5" />
    <path d="M4.5 5v6M11.5 7.5c0 2.5-3 2-7 3.5" />
  </>
));

export const IconFolder = glyph(() => <path d="M2 4.5h4l1.5 1.5H14v6.5H2z" />);

export const IconWho = glyph(() => (
  <>
    <circle cx="8" cy="5.5" r="2.5" />
    <path d="M3 13.5c.6-2.6 2.5-4 5-4s4.4 1.4 5 4" />
  </>
));

const CAPABILITY_GLYPH: Record<AgentCapabilityId, Component<GlyphProps>> = {
  cancel: glyph(() => <rect x="4" y="4" width="8" height="8" rx="1.5" />),
  resume: glyph(() => <path d="M13 8a5 5 0 1 1-1.8-3.8M13 2.5v3h-3" />),
  decisions: glyph(() => <path d="M3 3.5h10v7H8l-3 2.5v-2.5H3z" />),
  proposals: glyph(() => <path d="M3 4.5h6M3 8.5h4M11.5 7v6M8.5 10h6" />),
  usage: glyph(() => <path d="M4 13V8M8 13V3.5M12 13V6" />),
};

/** The icon for one thing an agent can do; `struck` draws the diagonal of one it cannot or did not report. */
export const CapabilityGlyph: Component<{ id: AgentCapabilityId; struck?: boolean }> = (props) => {
  return (
    <span class="relative inline-flex h-4 w-4 flex-none items-center justify-center">
      <Dynamic component={CAPABILITY_GLYPH[props.id]} />
      <Show when={props.struck}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          aria-hidden="true"
          class="absolute inset-0"
        >
          <path d="M2.5 13.5L13.5 2.5" />
        </svg>
      </Show>
    </span>
  );
};

/** Checked by: a shield with a tick. */
export const IconShieldCheck = glyph(() => (
  <>
    <path d="M8 1.8l5 2v4c0 3.1-2.1 5.4-5 6.4-2.9-1-5-3.3-5-6.4v-4z" />
    <path d="M5.6 8l1.7 1.7 3.1-3.3" />
  </>
));

/** Ask first: a speech bubble with a question. */
export const IconAsk = glyph(() => (
  <>
    <path d="M2.5 3h11v7.5H8.5l-3 2.5v-2.5h-3z" />
    <path d="M6.6 5.4a1.5 1.5 0 1 1 1.9 1.4c-.4.1-.5.4-.5.8M8 9.1v.1" />
  </>
));

/** Network: a globe. */
export const IconGlobe = glyph(() => (
  <>
    <circle cx="8" cy="8" r="5.8" />
    <path d="M2.2 8h11.6M8 2.2c1.7 1.6 2.5 3.6 2.5 5.8S9.7 12.2 8 13.8C6.3 12.2 5.5 10.2 5.5 8S6.3 3.8 8 2.2z" />
  </>
));

/** Preview: an eye. */
export const IconEye = glyph(() => (
  <>
    <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
    <circle cx="8" cy="8" r="2" />
  </>
));

/** Start: a play triangle. */
export const IconPlay = glyph(() => <path d="M5 3.2v9.6L12.8 8z" fill="currentColor" />);

/** A token limit: a gauge. */
export const IconGauge = glyph(() => (
  <>
    <path d="M2.5 11.5a5.5 5.5 0 1 1 11 0" />
    <path d="M8 11.5l2.6-3.4" />
  </>
));

/** Something stops or limits the run: a warning triangle. */
export const IconAlert = glyph(() => (
  <>
    <path d="M8 2L14.5 13.5h-13z" />
    <path d="M8 6.5v3.2M8 11.6v.1" />
  </>
));

/** Options: sliders. */
export const IconSliders = glyph(() => (
  <>
    <path d="M2.5 4.5h11M2.5 11.5h11" />
    <circle cx="10" cy="4.5" r="1.6" fill="var(--color-bg-elevated)" />
    <circle cx="5.5" cy="11.5" r="1.6" fill="var(--color-bg-elevated)" />
  </>
));
