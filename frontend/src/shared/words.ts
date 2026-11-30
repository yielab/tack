/** A code the server sends, in words a person reads. A code this list does not know is still shown, as words: `cmd_build` reads "Cmd build", never the raw id. */
const KNOWN: Readonly<Record<string, string>> = {
  // Why a run stopped.
  timeout: 'Time ran out',
  cancelled: 'Stopped by a person',
  needs_human: 'Needed a person',
  harness_rejected: 'The agent refused to start',
  ceiling: "Held by the team's ceiling",
  unspecified: 'No reason given',
  step_budget: 'Step limit reached',
  pod_budget: "Team's token limit reached",
  not_answered: 'A question went unanswered',
  wait_expired: 'Waited too long for an answer',
  no_sandbox: 'No sandbox to run in',
  no_profile: 'No profile to run with',
  capability_missing: 'The agent cannot do what the task needs',
  // What a question asks for.
  approval: 'Approval',
  answer: 'Answer',
};

export function codeWords(code: string | null | undefined): string {
  if (!code) return '';
  const known = KNOWN[code];
  if (known) return known;
  const words = code.replace(/^cmd_/, 'command ').replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
