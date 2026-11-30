# Working with Items

This page is for anyone who works on individual tasks. After reading it you can open a task, edit its title and properties, say what "done" means for it in a form an agent can check, make it repeat, give it a role, and use its sections for runs, dependencies, files and comments.

Every piece of work in Tack — a task, bug, feature, building, work order, or whatever your project's vocabulary calls it — is an *item*. You inspect and edit an item through the **item detail drawer**, or on a page of its own. Either reads top down: what the task is (its title), what to do next (the **next step**, or **Asking you** when a run waits for an answer), then the description, **Done when**, **For the agent**, the **Runs** and the **Activity**, with the task's properties and what it is related to apart from them.

---

## Opening an item

The drawer opens whenever the address carries `?item=<id>`. You open it by:

- Clicking a card on the Board, a row in the List, or a search result.
- Opening a link such as `http://localhost:3210/projects/<project>/board?item=<id>`, or running `tack open <item-id>`, which prints that link.

Because the open item is part of the address, an item link can be shared — paste it to a teammate and the same drawer opens for them. Press `Esc` or use the close control to dismiss the drawer; focus returns to where you were.

At the top of the drawer, the **header** shows:

- A **type badge** (labeled with your project's vocabulary, e.g. "Task" or "Work Order"), the item's **short id** — the first six characters of the id, uppercased — and the date it was created.
- The editable **title**, the largest text on the screen. Edit it in place; the change is saved when you leave the field or press `Enter`. Under it is the item's **key**, the name the project folder knows it by.
- In the drawer, three chips under the title: the **Status**, the **Priority** and who has it. The status chip shows the current status with the colour dot its board column has; it opens a short menu of the project's statuses in the workflow's order, the current one marked **Current**, and the priority chip opens the five priorities. Pick one with the arrow keys or the mouse; `Esc` closes the menu and returns to the button. On the page the same status and priority are in the **Properties** column. The status is yours to set: a run never changes it. The workflow checks the move (allowed moves and WIP limits); if it is refused, the item stays where it was and an error appears.
- Above the title, the **path**: the items this one sits under as links, outermost first (**Checkout › Payments**). An item at the top has none. It only locates the item: press a name to open it.

An item that holds work, such as an epic, a building or a course, leads with a **Subtasks** fold, open until you shut it. It shows the percentage, the bar and the sentence for how far the work under it is (**3 of 7 done**, **12 of 20 points**, **2 waiting for you**), the teams that have it, and the work itself under the words of the **Work** column (**Asking you**, **Ready for review**, **Failed**, **Running**, **Queued**, **Finished**, then work with no run yet), each a row with its status, its title as a link to its page, and its priority, assignee and due date when they say something. **Add item** adds an item under it, and **Plan with agent** asks an agent for a plan (see [Running Agents on Tasks](running-agents.md)); an item that holds work is planned, not run. It only reports: the item's own status stays yours to set, and when the last open run among the work under it ends, an information notification tells you so.

A task that was split into items has no such fold, but says **Split into 3 items** above its next step, and the next step reads like an epic's: it offers **Plan with agent**, and **Plan again** once it has a run.

Under the title comes the **next step**, a panel headed **Next step**. It shows the item's latest run as one state, with an icon and a word (Queued, Running, Asking you, Ready for review, Finished, Failed or Cancelled), one sentence about it, a bar for the tokens it has used against its limit, and the one filled button for what comes next: **Run with agent** for an item that never ran (with a line under it saying which agent and team would take it), **Answer the question** when the agent is waiting for you, **Review and merge** when the run is ready, **See why it failed** when it failed, and **Run again** once it is finished. Stopping a run and following it live are quieter buttons beside it, and starting another run is always one press away. When the project can say that the task cannot be verified yet, the next step of an item that never ran also carries a line in amber that says why, **Not ready: No Done when and no check a machine runs**, as its card, its row in the List and the run dialog do. It is a warning, never a block, and you can still run the task. At the foot of the panel, the **Automation** fold says in one muted line what happens to the item without you; opened, it holds the full line, its help and **Who does it** (see [Roles and the Automation row](#roles-and-the-automation-row)).

Then, in this order:

1. The **Description**, at reading size, with **Edit**.
2. **Done when**, with how many lines are ticked ("0 of 2") and a bar for it.
3. **For the agent**, in a soft teal panel of its own: what the agent reads apart from the description. In the drawer it is one line that opens it (**2 checks · 1 limit · risk low**).
4. **Runs**, a fold that opens the history of every run (see [Runs](#runs)).
5. **Activity**: the comments (see [Activity](#activity)).

Every part of the screen that is history, or that you rarely change, is a fold: a header with a chevron that you press to open, and that says in one line what is inside while it is shut ("Properties · High · Ana", "Automation · By hand: this project doesn't start tasks by itself", "GitHub issue · no GitHub issue linked", "Depends on · blocked by 1 · blocks 1"). The folds are **Properties** (in the drawer), **Automation**, **For the agent** (in the drawer), **Runs**, **Depends on**, **Files**, **GitHub issue** and **Custom fields and roles** on the item, and **Steps** (with **Activity** inside it), **Files from this run** and **Technical** (with **Usage** inside it) on a run. What needs a decision stays open: the next step and the Done when list. A fold whose content needs you says so in its header ("Automation · needs you: the role Content has no profile") and opens by itself. The browser remembers whether you opened or shut each kind of fold, and your choice wins over the default.

The **Properties** hold the **Status** (on the page), **Priority**, **Assignee**, **Sprint**, **Due date**, **Tags** (type a tag and press `Enter` to add; click the `×` on a tag to remove it), **Estimate**, **Repeats** and the **last update**, each with its name on the left and its value on the right. Under them, **Related** holds the **Parent**, what the item **depends on** (what blocks it and what it blocks), its **Files**, its **GitHub issue** and its **Custom fields and roles**, each a fold that says in one line what is inside. In the drawer both sit in the **Properties** fold at the end; shut, it still says the priority, the assignee and the due date. Every property but the last update can be edited in place.

In a project that has a project folder with at least one revision (see [the project folder](import-export.md#the-project-file)), the screen says which fields the folder holds. The fields the folder holds (title, type, parent, description, what blocks it, roles, custom fields and the brief) carry a small **In the project folder**; **Status**, **Assignee**, **Priority**, **Sprint** and **Due date** read **The board's**. A field the board changed since the folder's last revision says **Changed on the board since revision #7: the next export writes it**. A project with no folder shows none of this.

The **⋯** button at the top right holds actions that are not what to do next. **Move under…** is there: a field lists exactly the items this one may go under, with **No parent** to take it out of its group (see [Moving an item under another](#moving-an-item-under-another)). **Propose items from a file** is there too: choose a `tack-plan.json` and the proposal opens for you to accept; see [Reviewing a Run](reviewing-runs.md).

All edits save at once.

### The item's page

**Expand** in the drawer's top bar opens the same item on a page of its own, at `/projects/<project>/items/<id>`, and closes the drawer. The page has a breadcrumb (Projects, the project, Items, the item). The task reads in a white main column, and the **Properties** and what the item is **Related** to stand in a column at the side, with no Properties fold. **Copy link** at the top right copies the page's address; when the **Runs** are open, so is the run in the address (`?tab=execution&run=…`), so a link opens on the same run.

---

## Moving an item under another

An item can be moved under another at any time, and back to the top. From the command line, `tack move <item-id> --under <parent-id>` puts it under a parent and `tack move <item-id> --top` takes it out; the same move is the `parent_id` field of an item's update in the API and in the MCP server. One rule decides every move, wherever it is made:

- A type that holds work (an epic, a building, a course) holds other groups and work. Work holds work. A type that holds work never goes under work: "An epic cannot go under a task."
- An item cannot go under itself or under anything it holds: "That would put Checkout inside itself."
- The tree has at most five levels, counting what is under the item you move: "Five levels is the most."
- The parent must be in the same project.
- An item that holds work is not planned into a sprint, but its items are: "An epic does not go in a sprint: its items do." Work that has items under it counts as holding work.

A move that breaks the rule is refused with the sentence above and changes nothing. In the app you move an item by dragging it (a card into another lane of the Board, a row onto another in the List) or with **Move under…**, in the item's own menu, on its card and on its row; the field lists only the places the rule admits. A project's types and what each holds are listed in [Types and words](vocabulary.md).

---

## The task itself

The task is its **description**, its **Done when** list and what the agent gets beyond them (**For the agent**); a linked **GitHub issue** is one of the things it is related to.

The description is edited in place: it reads as text, and clicking it (or **Click to edit**,
when it is empty) opens the rich-text editor; **Done** closes it. Edits **autosave** a moment (about half a second) after you stop typing. There is no save button.

Assignee, priority, estimate, sprint, due date and tags are in the **Properties** (see [Opening an item](#opening-an-item)), one press away in the drawer and always in view on the page.

**GitHub issue.** The **GitHub issue** fold, under **Related**, links the task to an issue. Type `owner/repo#42` and press **Link**; **Unlink**
removes the link. A linked task can open its pull request and, with a GitHub token on the board, stays in
step with the issue; see [Keeping GitHub issues in sync](import-export.md#keeping-github-issues-in-sync).

---

## Acceptance criteria and For the agent

Together these say what "done" means for the item, in a form a person or a program can check.
The agent receives them with the title and description, and every run keeps a copy.

**Done when** is a checklist: one line per thing a person checks before calling the item
done. Tick a line when you have checked it; the heading counts them ("1 of 3") and a bar shows how far. **Add check**
adds a line; the **⋯** at the end of a line holds **Move up**, **Move down** and **Remove**; each line saves when you leave it,
and a tick saves at once. The tick is for people: the agent is not told which lines are ticked,
and no automatic check reads it.

A task can also say in one sentence when it is done. That sentence comes from the
[project folder](import-export.md#the-project-file), an import or a tool, and it leads the section as plain text above the
checklist, which sits under **Checks a person ticks**. Click the sentence to change it; it saves when you leave it, and clearing it removes it. A task with neither a sentence nor a line
takes the project's definition of done when the project has one, and the section says so (**The project's definition of done applies:** and its text).

A task with no checklist line, no sentence and no project definition of done, and no check a machine runs, reads **Not ready** on its card, its row in the List and its page. A line, a sentence or the project's definition of done is enough to clear it, and a check a machine runs is enough too. It is a warning: you can still run the task.

**For the agent** is optional. On the page it is a panel that reads as a table: **Checks a machine runs**, the **Constraints**, the **Risk** and the run's **Token limit**, with **Preview everything the agent will read** to see the text the agent is given. In the drawer it is folded to one line that says what it holds (for example *3 checks · 3 limits · risk medium*). **Edit** opens the form, and **Save for the agent** writes all three parts:

- **Checks a machine runs.** Each has a title and one of five kinds:
  - **Command** — a shell command and the exit code it must return (0 by default), with an optional working directory.
  - **Test** — a named test, with an optional runner such as `pytest`.
  - **Metric** — a named measurement compared to a threshold: at most, at least, or exactly, with an optional unit.
  - **File exists** — a path that must be present.
  - **File is absent** — a path that must not be present.

  Prefer a check a machine runs over a line in the checklist: it costs nobody's time.
- **Constraints** limit how the work is done: a forbidden path, an allowed dependency, a
  maximum number of changed files, or a free-form note.
- **Risk** is low, medium or high. Leave it *Not set* if you are not sure.

The project's definition of done is set in [Automation](automation.md#automation).

An item holds up to 50 criteria and 100 constraints. If a save is refused, the reason
appears next to the part it concerns.

---

## Custom fields

Custom fields capture project-specific data that the built-in fields don't cover — a vendor name, a budget figure, a compliance flag, and so on. They are **defined per project** (in **Settings → Fields**, or with `tack field create`); the **Custom fields and roles** fold, under **Related**, shows every field defined for the item's project, plus its [roles](#roles-and-the-automation-row).

Set a value by typing or selecting in the control next to the field name. Each change is saved as you commit it; clearing a text field removes its value. A value that does not fit the field's type is refused with an error message and not stored.

### Field types

| Type | Accepts | Example |
|------|---------|---------|
| Text | Any string | `Acme Corp` |
| Long text | Any string (multi-line textarea) | `Multi-paragraph notes…` |
| Email | A string | `info@yielab.com` |
| URL | A string starting with `http://` or `https://` | `https://example.com/spec` |
| Number | A numeric value | `42` |
| Boolean | A checkbox (true/false) | `true` |
| Date | An ISO 8601 date — `YYYY-MM-DD` or RFC 3339 | `2026-06-30` |
| Select | One value chosen from the field's defined options | `In review` |
| Multi-select | An array of values, each from the field's options | `["frontend","urgent"]` |

A field definition may also carry extra **validation rules** on top of the type: a pattern and a minimum and maximum length for text, a minimum and maximum for numbers, and a maximum number of choices for multi-select. They are set through the API or a [project file](import-export.md#the-project-file); a value that breaks one is refused with a message saying why.

> A project with no custom fields shows "No custom fields" and a pointer to project settings.

---

## Repeating a task

A task that happens every week, month or quarter can repeat by itself. Set **Repeats** in the task's properties (the **Properties** fold, or the side column on the item's page) to **Weekly**, **Monthly** or **Quarterly**; **Never** turns it off. A task that repeats carries a **Repeats** badge on the board and in the list.

You can also set it when you create a task from the command line:

```sh
tack add "Pay the rent" -p <PROJECT_ID> --recurrence monthly
```

In an outline or CSV import, the key is `recurrence`; see [Import, Export & Project Files](import-export.md).

**Closing the task makes the next one, once.** When the task moves into a Done status from one that is not Done, Tack creates the next task, unless a task made from it is still unfinished. That is what "once" means: closing, reopening and closing again does not pile up copies.

The next task:

- starts in the first To do column;
- is due at the end of the next period, counted from the closed task's due date, or from today when it had none: a week later for weekly, the last day of the next month for monthly, and the last day of the quarter after the one the date falls in for quarterly;
- copies the title, description, type, parent, priority, estimate, tags, roles and the repeat setting;
- does not copy the sprint or the assignee.

The closed task's activity says "Created the next one, due 2026-11-30" with the new date. In a project that [starts tasks by itself](automation.md#start), a repeating task can run on its own each period.

---

## Roles and the Automation row

A **role** says what kind of work a task is for, such as Content or Developer. A project's roles are created under **Settings → Roles**, and each role can be given an agent profile in [Automation](automation.md#teams). On a task, the **Custom fields and roles** fold lists the project's roles with a checkbox for each; ticking one gives the task that role. A task with no role is never started by itself, but you can always run it by hand.

The **Automation** line at the foot of the next step says in one line what happens to this task without you, for example "Starts by itself when it reaches To Do · Team saas-content · Merge L3" or "By hand: this project doesn't start tasks by itself". After Tack acts on a task, badges say so on the board and the list. Both are explained in [What Tack shows when it acts](automation.md#what-tack-shows-when-it-acts).

---

## Runs

The record of every time an agent was handed this item. The **Runs** fold carries the latest run's state as a small icon, and it opens by itself when you press **Review and merge**, start a run or follow a link to a run. The next step, under the title in the drawer and on the item's page, shows the state of the latest run and the button for what comes next:

- **Running** shows the team's steps when it reports them, the agent's last steps, the tokens it has used against its limit, **Follow live**
  and **Stop**.
- **Ready for review** shows the opening of the agent's report, how long it took, how many steps
  it took and how many files it changed, with **Review and merge** as the filled button, which opens the
  **Runs**. When the run left no merge-readiness pack, the panel also holds **Accept** and **Reject…**
  (which asks for an optional reason); when it left one, the verdict and its reason are given only in the
  **Runs**, together with the pack's review. A run that changed no file shows the agent's answer as what it
  delivered and offers **Accept**, not **Merge**.
- **Asking you** puts the question first, with its answers already open, without leaving the panel. An approval is answered by pressing one of its buttons (for example **Approve once**, **Approve for this task** or **Deny**); any other question is a choice, then **Send answer**. A question the agent asks after the page was opened appears
  by itself.
- **Failed** says why it stopped, with **See why it failed** as the filled button. A run that is finished or merged says when, and **Run again** is the filled button. **Queued** says why the run still waits
  (for example, that the computer it asked for has not answered) and offers **Run on another
  computer**.

**Merge** shows whenever a run could be merged. When it cannot run it stays disabled and says why
in plain words, such as "No branch was pushed". The board card carries the same status as a chip.

### What waits for you

Everything that waits on you has one name, **Waiting for you**, and one count. It is always at the top of the sidebar; with nothing to do it reads 0. It counts every project, and under its name it says where the waits are (**In My SaaS**, or **In 2 projects**). Each project's own **Waiting for you**, the board's **Work in this project** row, the project's Overview, the browser tab's title and the desktop app's tray all count the same waits, so they never disagree. On a narrow screen, where the sidebar is hidden, the top bar shows the same count and a press on it brings the list.

Press it to open the list, in groups: **Questions to answer**, **Ready for review**, **Failed** and **Changes to apply**, then **Other** (a team's memory to decide, a fall in quality). Each row has a dot in the colour of its state, its title, its project and how long ago it happened, and one button for what to do: **Answer**, **Review**, **See why** or **Review the changes**. The button opens the run in the item's **Runs**, or the change set in its project's **Waiting for you**. When the waits come from more than one project, **By project** lists each one, and a press opens that project's **Waiting for you** page, which holds the same waits for one project, oldest first (see [Views](views.md#waiting-for-you)). A wait leaves the list once what it asks is done, however you did it.

The first time you answer a question in a browser session, Tack asks for the **decision token**, a secret your administrator sets; see [Asking before acting](running-agents.md#asking-before-acting).

The bell at the top of the sidebar opens the **Inbox**, which Tack keeps for you whether or not a page is open:

- **Waiting for you**: the same waits as the sidebar's list;
- **Updates** you have not read: a run that finished, an item about to fall due;
- **Earlier**: what was read or closed.

The bell carries a dot while an update is unread; it never counts the waits, which are counted once, under **Waiting for you**. The browser tab's title starts with that count ("(2) Board · Tack"). Each row opens what it is about; **Read** marks a row read and **Read all** marks every unread row read. A question or a failure stays open until it is answered or run again, however you answered it.

While Tack is open, a new thing that waits for you also appears as a notice on the page. To hear about it when you are in another tab, turn on **Notify me when this tab is hidden** in a project's **Settings → General**; the browser asks once, and the choice stays in that browser. In the desktop app the same switch sends the system's own notification, and the tray icon's tooltip says how many things wait for you.

Once a day Tack also compares how often each profile's and each agent's runs succeeded in the last seven days with the 28 days before. When a drop is clear it opens a notification that needs you and links to **Agents' work**, a part of the project's **Overview**; it stays one notification until the rate recovers.

While a run is going, the item reads itself again each time the run changes state, so whatever changed on it
shows without a reload. It stops once every run has ended.

In the **Runs**, **chips** pick the run: **Run 3**, **Run 2**, **Run 1**, newest first, each with a dot in
the colour of its state, and the latest is shown until you pick another. The address names the run you
picked (`?tab=execution&run=…` on the item's own page), so a run can be linked to and opened again. **Run
again** starts a new run of the same task. A run that had several attempts has a second row of chips for
them. The fold shows only the run you picked and reads it from the top down: the verdict, the question it
waits on, the checks, the changes, the steps, the files and the technical detail. [Reviewing a
Run](reviewing-runs.md#what-happens-when-a-run-finishes) explains each part. An item that was never run shows
an empty fold, not a hidden one.

How to start a run is in [Running Agents on Tasks](running-agents.md), and how to judge one is in
[Reviewing a Run](reviewing-runs.md). The item's [acceptance criteria](#acceptance-criteria-and-for-the-agent)
are what the agent is given as the definition of done.

---

## Dependencies

The **Depends on** fold, under **Related**, records how an item relates to others in the same project. Two directions are supported:

- **Blocks** — this item must be done before the linked item can proceed.
- **Blocked by** — the linked item must be done before this one can proceed.

The fold says in one line how many items block this one and how many it blocks (**blocked by 1 · blocks 1**), and lists the current **Blocks** and **Blocked by** links. Click a linked item's title to open *its* page, which is a link you can also open in a new tab. Click the `×` to remove a link.

To add a dependency, pick a **direction**, choose the other **item** from the picker, and select **Add**.

Dependencies cannot form a loop, so:

- **Loops are rejected.** If adding a link would create a loop (A blocks B, B blocks A), Tack refuses it and shows the error beneath the form.
- **Self-references are rejected** — an item cannot depend on itself. The picker only offers other items in the project.

---

## Activity

The **Activity** section is the item's **comment timeline**, oldest first. Each entry shows its author ("Anonymous" when none is recorded; "Tack" for the notes Tack writes when it acts, such as "Started by itself") and how long ago it was written.

To add a comment, type in the box at the bottom and select **Comment**. It appears at once and is taken back with an error message if it could not be saved.

---

## Files (attachments)

Attach files to an item from the **Files** fold, under **Related**:

- **Drag and drop** files onto the drop zone, or **click it to browse**. Multiple files at once are supported.
- The **maximum file size is 50 MB** per file. A larger file is skipped with an error toast and the rest continue uploading.

Each uploaded file is listed with its **size and MIME type**. Click a filename to download it (served with the original filename); use **Delete** to remove it.

Deleting an attachment removes the file as well as its record. Where the server keeps the files is the administrator's choice; see [Configuration](../admin-guide/configuration-reference.md). To upload from a script, see the [API Reference](../developer/api-reference.md).
