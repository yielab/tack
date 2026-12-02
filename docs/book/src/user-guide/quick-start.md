# Quick Start

This page is for someone who has just heard of Tack. After reading it you will have Tack installed and running, a project with a task on its board, and the three steps that hand that task to an agent. Prefer pictures? The [Step-by-Step Tutorial](tutorial.md) walks the same path, through to an agent run, with a screenshot at every step.

---

## Install

Tack is a single self-contained binary — the web UI, REST API, and SQLite engine are all inside one file. No runtime, database server, or container required. Pick any one method.

**One line (Linux / macOS):**

```sh
TAG=$(curl -fsSL "https://api.github.com/repos/yielab/tack/releases?per_page=1" | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -n 1)
curl --proto '=https' --tlsv1.2 -fsSL "https://github.com/yielab/tack/releases/download/$TAG/install.sh" | TACK_VERSION="$TAG" sh
```

Verifies the download against that release's `SHA256SUMS` and refuses to install on a mismatch. The first line looks up the newest published release; set `TAG` to a release name to install another; choose the install directory with `TACK_INSTALL_DIR` (default `~/.local/bin`).

**Homebrew (macOS and Linux):**

```sh
brew tap yielab/tap
brew trust yielab/tap
brew install yielab/tap/tack
```

Homebrew loads a formula from a tap you have trusted; a Homebrew without `brew trust` needs only the first and last lines.

**Windows:**

```powershell
$tag = (irm "https://api.github.com/repos/yielab/tack/releases?per_page=1")[0].tag_name
$env:TACK_VERSION = $tag
irm "https://github.com/yielab/tack/releases/download/$tag/install.ps1" | iex
```

Set `TACK_VERSION` to choose a release and `TACK_INSTALL_DIR` to choose the install directory (default `%LOCALAPPDATA%\Programs\tack`). The script verifies `SHA256SUMS` and adds the install directory to your user `PATH` — open a new terminal afterwards. Or install with Scoop:

```sh
scoop install https://raw.githubusercontent.com/yielab/tack/main/packaging/scoop/tack.json
```

Or download the `.msi` from the [releases page](https://github.com/yielab/tack/releases).

**Desktop app.** Download it from the [releases page](https://github.com/yielab/tack/releases): the `.AppImage` or `.deb` on Linux, the `.msi` on Windows, or the `.dmg` on macOS (one for Apple Silicon, one for Intel). Opening it starts the same server this page describes, inside its own window, with an icon in your system tray. Closing the window leaves the server running; the tray's **Quit** stops it. If the server stops on its own, the tray says so once, and reopening the app starts it again. Once the app is open, skip to [First use](#first-use).

**Docker.** Build the image from the repository's `Dockerfile`:

```sh
git clone https://github.com/yielab/tack.git && cd tack
docker build -t tack:latest .
docker run -d --name tack -p 3210:3210 -v tack-data:/data \
  -e TACK_API_TOKEN='a-long-random-secret' tack:latest
```

The container listens on every interface, so Tack refuses to start without `TACK_API_TOKEN`. Choose a long random value. The web page gets the token by itself; for the `tack` command, set the same `TACK_API_TOKEN` on your side.

See [Deployment → Docker](../admin-guide/deployment.md#docker) for the compose file and configuration.

**Manual download.** Grab the `tack-v…` archive for your platform and `SHA256SUMS` from the [releases page](https://github.com/yielab/tack/releases), verify, then run:

```sh
# Linux / macOS
sha256sum -c --ignore-missing SHA256SUMS   # macOS: shasum -a 256 -c --ignore-missing SHA256SUMS
tar xzf tack-v*.tar.gz && cd tack-v*/
./tack
```

On **Windows**, extract the zip and double-click `tack.exe`.

**From source.** There is no `cargo install` path; see [Run from source](#run-from-source) below.

> **First-run note (unsigned binary).** The binaries are not code-signed. On macOS, right-click → **Open** the first time (or run `xattr -d com.apple.quarantine tack`). On Windows, click **More info → Run anyway** if SmartScreen appears.

## Start

```sh
tack            # starts the server + web UI at http://localhost:3210
```

Then open **`http://localhost:3210`** in your browser. On first start, Tack creates `tack.db` and a `storage/` folder in the folder you started it from. Those two paths are your data. Use `tack backup` to copy them safely; see [Backup & Restore](../admin-guide/backup-restore.md).

**Verify the server is up:**

```sh
curl http://localhost:3210/api/health
# {"status":"ok","version":"…","migrations_applied":…}
```

`version` is the build you installed. If the request fails, see [Troubleshooting](troubleshooting.md).

---

## First use

1. **Create a project.** Click **Create your first project** on the Projects page (**New project** once there is one), or press `Ctrl+K` and choose **New project**. Give it a name and choose a **project type**: a template that pre-loads a matching [workflow](workflows.md) and [vocabulary](vocabulary.md), which you can change later. Then answer **Does this project have code?**
   - **An existing folder on this computer.** Pick the folder by typing its path or, in the desktop app, with **Browse…** (in a browser tab the button is disabled and says "Available in the desktop app"). Choose this if you want an agent to work on code you already have.
   - **A new folder Tack creates.** Tack makes the folder and starts a git repository in it.
   - **No code yet.** A plain project manager. You can change the answer later under **Settings → Automation** (see [Automating a Project](automation.md)).

2. **Add an item.** On the Board, click **Add item** in any column, or **New item** in the top bar. Give it a title and create it. An *item* is the basic unit of work: a task, bug, building, assignment, or whatever your project's vocabulary calls it.

3. **Move it.** Drag the card to another column. The new status saves at once.

4. **Open the item.** Click the card to open its drawer: the next step, the description, a **Done when** list, **For the agent**, the **Runs** and the comments, with the properties, dependencies, attachments and custom fields in the **Properties** fold at the end. See [Working with Items](items.md).

5. **Find your way around.** **Waiting for you**, at the top of the sidebar, lists what waits for a person in every project, and the first place in a project's part of the sidebar lists it for that project. Press `Ctrl+K` for the [command palette](command-palette.md) (jump to any view, run an action) or `Ctrl+/` to search items. Theme, palette, text size and zoom are in **Settings → Display & accessibility**; see [Appearance](appearance.md).

Ready to put it on a network or add a token? See [Administration & Security](../admin-guide/administration.md).

---

## Hand a task to an agent

A task can be done by an agent: a program such as Claude Code that reads and edits your files and reports back. Nothing runs an agent until you turn execution on: **Run with agent** says "Agent execution is off" until then. Three steps, none of which asks for a model name or a repository address:

1. **Turn agents on for this computer.** Open **Agents** in the sidebar and click **Turn on**. It starts at once, with no restart. Sign in to the agent you want with the agent's own command (for example `claude`); the page tells you which agents are installed and whether each is signed in. See [Agents on this computer](running-agents.md#agents-on-this-computer).
2. **Tell the project where its code is.** If you answered **Does this project have code?** when you created it, this is done; otherwise open **Settings → Automation**. See [Where the agent works](automation.md#where-the-agent-works).
3. **Open a task and click Run with agent**, then **Start run**. The defaults are the recommended ones. See [The Run with agent dialog](running-agents.md#the-run-with-agent-dialog).

<img src="../screenshots/run-with-agent.png" width="60%" alt="The Run with agent dialog: What will happen in five rows (Agent with Change…, Where, Checked by, Ask first and Network, the last two with a switch), a closed Options fold for the model, branch, tools and token limit, a Preview what the agent reads link, the token limit, and Cancel and Start run buttons.">

When the run ends, the task's **Runs** show the attempt. If the agent changed anything, the task reads **Ready for review** until you press **Accept** or **Reject**; see [Reviewing a Run](reviewing-runs.md). To start a run from a terminal, see [Running from the command line](running-agents.md#running-from-the-command-line). To start the server with agents already on, run `tack serve --with-runner`.

---

## Run from source

To contribute or to run with hot reload, follow the [contributing guide](https://github.com/yielab/tack/blob/develop/CONTRIBUTING.md): it lists the toolchain, the layout and the pull request process.

---

## Settings and environment

The defaults suit a single computer: the server listens on `127.0.0.1:3210` and makes its own access token, which your browser and the `tack` command pick up without being told. The [Configuration](../admin-guide/configuration-reference.md) page lists every setting, and [Administration & Security](../admin-guide/administration.md) covers tokens, allowed origins, webhooks and cloud backup.
