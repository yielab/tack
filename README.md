# Tack

**Plan the work AI agents do, keep the plan in your repository, and decide what merges.**

<p align="center">
  <img src="docs/screenshots/board.png" width="98%" alt="The Tack board: Kanban columns with WIP limits, a Run button on every card, a strip counting what waits for you, two cards carrying an agent run's state, Asking you and Finished, and a Not ready warning on tasks with no Done when" />
</p>

<p align="center">
  <a href="https://github.com/yielab/tack/actions/workflows/ci.yml"><img src="https://github.com/yielab/tack/actions/workflows/ci.yml/badge.svg?branch=develop" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/status-beta-yellow.svg" alt="Status: beta"></a>
</p>

Write a task and what proves it done, and hand it to an AI agent on your computer: Claude
Code, Codex, opencode or docket. Tack follows the run, keeps every question and every review in
one **Waiting for you** list, says which tasks nothing can check yet, and shows how long your
decisions take. You review what the agent did and decide what merges. The plan can live as plain
files in your repository, beside the code, and a change to those files is applied by a person.

Tack has no agent of its own and holds no model key: it hands the task to the program you
already use, and the work can be code, writing or research. The agent's questions, the tokens it
used and the files it changed are recorded on the task. In a project with code, the agent works
on a new branch of your repository and leaves your folder as it is. Without any agent, Tack is a
project manager: tasks with acceptance criteria, followed on a board, a list or a timeline, by
sprint or by phase.

Tack runs locally, as a desktop app or as a server, and keeps its data in a single SQLite
file. It requires no account.

[Website](https://yielab.com/tack) · [Documentation](https://yielab.github.io/tack/) · [Tutorial](https://yielab.github.io/tack/user-guide/tutorial.html) · [Releases](https://github.com/yielab/tack/releases/latest) · [Changelog](CHANGELOG.md)

> [!NOTE]
> Tack is in public beta. It still changes between releases and hasn't been used in
> production. Back up your data with `tack backup` before you upgrade.

## Requirements

- **To use Tack:** Linux, macOS or Windows.
- **To assign tasks to an agent:** one of Claude Code, Codex, opencode or docket installed
  on the same computer and signed in with its own tools. Tack has no agent of its own: it
  hands the task to that program, which reads and edits files, runs commands and uses
  whatever model you set it up with. Tack holds no model key. docket needs version
  0.3.0-beta.1 or later.

  [Choosing an agent](https://yielab.github.io/tack/user-guide/running-agents.html#choosing-an-agent) says
  what each one supports.
- **Optional:** git, so the agent works on a branch instead of directly in your folder.

## Install

### Desktop app

Download it from the [releases page](https://github.com/yielab/tack/releases/latest). It runs the board and the agent runner
together.

Release builds aren't code-signed yet, so macOS and Windows show a warning the first time
you open the app. Each release publishes `SHA256SUMS` and build attestations to check a
download against.

### Command line

The same program, served in your browser. Use it on a server, or if you prefer the terminal.

**macOS and Linux**

```bash
brew tap yielab/tap
brew trust yielab/tap
brew install yielab/tap/tack
```

Homebrew loads a formula from a tap you have trusted; a Homebrew without `brew trust` needs only the first and last lines.

Or with the install script, which checks the download against the release's checksums:

```bash
TAG=$(curl -fsSL "https://api.github.com/repos/yielab/tack/releases?per_page=1" | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -n 1)
curl --proto '=https' --tlsv1.2 -fsSL "https://github.com/yielab/tack/releases/download/$TAG/install.sh" | TACK_VERSION="$TAG" sh
```

**Windows (PowerShell)**

```powershell
$tag = (irm "https://api.github.com/repos/yielab/tack/releases?per_page=1")[0].tag_name; $env:TACK_VERSION = $tag; irm "https://github.com/yielab/tack/releases/download/$tag/install.ps1" | iex
```

Then start it and open <http://localhost:3210>:

```bash
tack serve --with-runner    # --with-runner lets agents run on this computer
```

Scoop, Docker and building from source are in the [Quick Start](https://yielab.github.io/tack/user-guide/quick-start.html).

## Quick start

**1. Create a project** and choose the folder where its code is.

<img src="docs/screenshots/tutorial/02-new-project.png" width="70%" alt="The New project dialog: a name, a description, the question 'Does this project have code?', and the project type." />

**2. Add a task** and write its **Done when** checklist: what must be true when it's done.

<img src="docs/screenshots/tutorial/06-brief.png" width="45%" alt="A task's drawer: the Next step panel with a Run with agent button, the description, a Done when list of three checks and an Add check button, and the For the agent and Runs folds." />

**3. Run it with an agent** and review the result on the task. Agents are off until you
open **Agents** in the sidebar and press **Turn on** (or start the server with
`--with-runner`).

<img src="docs/screenshots/tutorial/11-run-with-agent.png" width="70%" alt="The Run with agent dialog: What will happen in five rows (Agent with Change…, Where, Checked by, Ask first and Network), a closed Options fold, and Start run." />

The **Agents** page also shows which agents Tack found on this computer, whether each
one is signed in, and runs a test. The [tutorial](https://yielab.github.io/tack/user-guide/tutorial.html) goes through every screen.

## Features

- **Project management.** Board, orchestration, list, timeline and sprint views; Scrum, Kanban
  or phases; dependencies; and your own names for *Task* or *Sprint*. All of it works
  without an agent.
- **Agent runs.** Progress shows on the task while the agent works. With *Ask before each
  action*, it waits for your answer on the task. A run that changed files waits for your
  review.
- **Verification and delivery.** A verifier of your choice, an independent tool such as prill or
  a program of your own, can check the change against the acceptance criteria. The runner can push the work as
  a branch and, for a task linked to a GitHub issue, Tack opens the pull request.
- **Recovery.** A run interrupted by a crash isn't lost or started again. It waits for
  your decision.
- **Integrations.** A CLI, a REST API, an MCP server and two-way sync with GitHub issues.

Tack has two parts: the **board**, which stores projects, tasks and the record of every
run, and the **runner**, which takes tasks from the board and starts the agent where the
code is. The desktop app runs both. A server can serve a team, with runners on other
machines. See the [architecture](https://yielab.github.io/tack/developer/index.html).

## Security

Tack starts the agent on your computer, with your user's permissions. What it may do is
set first by the agent's own permission settings, then by what you give Tack: the folder a
project points at and the credentials the runner holds. The API requires a token, unless you bind
a non-loopback address with `TACK_API_ALLOW_UNAUTHENTICATED_NONLOOPBACK=1`, which turns it off on
purpose.
[What the agent can reach](docs/book/src/admin-guide/what-the-agent-can-reach.md) explains
each of these, and [SECURITY.md](SECURITY.md) says how to report a vulnerability.

## Documentation

| Goal | Start here |
| --- | --- |
| Install and run a first task | [Quick Start](https://yielab.github.io/tack/user-guide/quick-start.html) · [Tutorial](https://yielab.github.io/tack/user-guide/tutorial.html) |
| Run an agent on a task, and review the result | [Running agents](https://yielab.github.io/tack/user-guide/running-agents.html) · [Reviewing a run](https://yielab.github.io/tack/user-guide/reviewing-runs.html) |
| Let a project work by itself (teams, auto-start, repeating tasks, merging) | [Automating a project](https://yielab.github.io/tack/user-guide/automation.html) · [Merging](https://yielab.github.io/tack/user-guide/merging.html) |
| Organize work on the board | [Items](https://yielab.github.io/tack/user-guide/items.html) · [Views](https://yielab.github.io/tack/user-guide/views.html) · [Workflows](https://yielab.github.io/tack/user-guide/workflows.html) |
| Move a whole project in and out of one file | [Import, export and project files](https://yielab.github.io/tack/user-guide/import-export.html) |
| Install, secure and operate a server and its runners | [Administrator Guide](https://yielab.github.io/tack/admin-guide/index.html) · [Configuration](https://yielab.github.io/tack/admin-guide/configuration-reference.html) · [Backup and restore](https://yielab.github.io/tack/admin-guide/backup-restore.html) |
| Use Tack from the terminal or other tools | [CLI](https://yielab.github.io/tack/user-guide/cli.html) · [API](https://yielab.github.io/tack/developer/api-reference.html) · [MCP](docs/MCP.md) |
| Build on or contribute to Tack | [Developer Guide](https://yielab.github.io/tack/developer/index.html) · [Architecture decisions](https://yielab.github.io/tack/developer/decisions.html) |
| See what changed and what's next | [Changelog](CHANGELOG.md) · [Roadmap](https://yielab.github.io/tack/roadmap.html) |

## Built alongside

- **[docket](https://github.com/yielab/docket)** gives a repository a team of AI agents
  and governs what they may do: roles, policies, approvals and an audit trail. Tack can run
  it as the agent on a task.

## Development

Building from source needs [Rust 1.94+](https://rustup.rs/) and
[Node.js 22+](https://nodejs.org/).

```bash
git clone https://github.com/yielab/tack.git && cd tack
./scripts/setup-git.sh                # once: the pre-push checks CI also runs
make dev                              # API + Vite hot reload
make test && make e2e                 # unit/integration and browser tests
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes are made and reviewed.

## License

MIT — see [LICENSE](LICENSE).
