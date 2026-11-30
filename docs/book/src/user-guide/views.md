# Views

This page is for anyone who looks at a project's work. After reading it you will know what each screen shows, how to move work on each, and how to tell where a task stands and where its agent run stands.

A project's sidebar lists nine places, in this order: **Waiting for you**; under **Views**, **Board**, **List**,
**Timeline** and **Plan** (the sprints); under **Agents**, **Orchestration** and
**Threads**; and under **Manage**, **Overview** and **Project settings**. Board, List, Timeline, Sprint and
Orchestration show the same items, and an item created in one appears at once in the others. The top bar
says where you are (**Projects › My SaaS › Board**); on an item's page it ends with the view you came from,
which stays marked in the sidebar, and pressing it takes you back. **Waiting for you** is the page that holds
only what waits for a person in this project, oldest first, and the sidebar shows how many next to its name.
**Overview** shows how the project is going, and **Threads** holds your conversations with agents (see
[Managers and Threads](talking-with-a-manager.md)). An address that is not one of these shows **Page not found**,
and a view this browser remembered that is no longer a place opens the Board.

Every view shares the same shell: a sidebar to switch project and place (on a short window its list scrolls, so scroll down to reach **Agents** and **Settings**), a top bar with item
[search](command-palette.md) and a **New item** button, and the [command palette](command-palette.md)
on `Ctrl+K`. Theme, palette, text size and zoom are set in **Settings → Display & accessibility**; see
[Appearance](appearance.md).

---

## Status and Work

Every task has two things to read, and the screen keeps them apart.

- **Status** is the column the task sits in. It is yours: you set it by hand, by dragging the card, by applying
  a change set or by importing a file. Nothing an agent does moves it.
- **Work** is what the agents report about the task's newest run: **Queued**, **Running**, **Asking you**,
  **Ready for review**, **Finished**, **Failed** or **Cancelled**. You do not set it; it follows the run.

So a task in Backlog with a run that is Running shows both, and neither is wrong. A work word is never a
status name: "Ready for review" is the work, "In Review" is a column. On the task, **Status** is a chip under the title (in the Properties column on the item's page) and the **Next step** panel below it names the run's state and the one thing to do next. The
Board's strip, the sidebar's list and the List give the same count for the same run.

---

## Waiting for you

What waits for a person in this project, oldest first. It is the first place in the project's part of the sidebar, which shows how many wait next to its name: the same count as the board's **Work in this project** row and the project's Overview. The page opens with a line such as **3 waiting for you**; when the project sets **Waiting for a person at once**, it reads **4 of 5 waiting for you: auto-start is paused until one is decided** at the limit.

Each wait is a row with its kind (**A question**, **Ready for review**, **Failed** or **Changes to apply**), the task it is about (a link to its page), a line on why, how long it has waited (**Waiting 14 min**) and one button for what to do: **Answer**, **Review**, **See why** or **Review the changes**. The first row's button is the solid one. **Answer**, **Review** and **See why** open the task's **Runs**. **Review the changes** opens the change set in the row, where you apply it, edit its operations or turn it down. A wait of another kind reads **Waiting for you** and has **Open**. With nothing waiting, the page says so.

**Waiting** and **Decided** switch what the page lists. **Decided** lists the change sets that were applied or turned down, each as one line that opens its panel; when change sets are off for the project, a line says why and links to **Automation**. The **Waiting for you** at the top of the sidebar lists the same waits for every project, and a press on a project there opens that project's page.

---

## Board

Kanban columns driven by the project's workflow statuses.

- Each column is one workflow status. Names, order, and WIP limits come from **Settings → Workflow**; there is no separate "create a board" step. The columns share the width of the window, so a usual workflow fits on a laptop screen; past the narrowest readable column the board scrolls sideways.
- **Cards are work.** An item that holds other items (an epic, a building, a course) is not a card: each card names the one it sits under in a small chip that links to it, and the board can be grouped by it (below). Each column's count and its WIP limit count work only.
- **Drag and drop** a card to change its status. The change saves at once.
- **Move a card by keyboard.** Tab to the small arrow on a card, or hover the card to see it, and press Enter or Space to open **Move to…**. The arrow keys choose a column, Enter moves the card and the page announces where it went, and Escape closes the menu. Each column is a named region that scrolls inside itself: Tab into its list and use the arrow keys or Page Down to reach the last card, while the board's own scroll bar stays at the bottom of the screen.
- **WIP limit** is shown under the column's name when set, as **WIP 4/5** (cards in the column / the limit); hover it for the sentence. The number beside the name counts the column's cards. Dragging a card into a full column is blocked.
- **Click a card** to open the item drawer (the task as it reads, with its properties in a fold at the end; see [Working with Items](items.md)).
- **A card reads top to bottom.** The title comes first. Under it come the card's **work line** and then its details. The work line says where its latest run is (**Queued**, **Running**, **Asking you**, **Ready for review**, **Finished**, **Failed**, **Cancelled** or **Not started**); press it to open the task's **Runs**, or the run's question when it is asking one. It also says why the task has not started when auto-start is holding it back, and an outlined **Not ready** chip when the task cannot be verified yet (quiet on the card, since most new tasks have no check yet; the task's page and the run dialog say it in amber); hover it to read what is missing (**Not ready: No Done when and no check a machine runs**). Not ready is a warning: the task can still be run. The last row holds the team that ran it, the priority, the type, a chip such as **Risk: high** when the task's risk is medium or high, and at its end **▸ Run**. The type is left out when it is the project's default type (**Task** in most projects), and the priority when it is **Medium**, the default; turn on **Always show priority on cards** in Settings, under Display & accessibility, to show it on every card (this browser remembers the choice). The card's short id shows when you hover it and at the top of its **Move to…** menu.
- **Reading the work line.**
  - A run the verifier says to reject but that still waits for your look reads **Ready for review · verifier says reject**, in words, so the card does not read as plain good news.
  - A run turned away before the agent did anything (the computer refused it, or the team's level ceiling did) reads **Not started**, in neutral grey, and is not counted as failed.
  - A card whose run is **asking you** or **failed** has a coloured bar on its left edge, and so does one whose run is going in a column no work has started in, so the board does not look idle.
- **The run button.** A card that can run ends with a **Run** button, the only solid button on the card. It is hidden while a run is going and comes back when it ends. A card whose run is ready for review shows a small review icon beside its title instead (its tooltip reads **Review and merge**), which opens the task's **Runs**.
- **What waits for you comes first.** Under the board title, when the project has run anything or something waits in it, a row titled **Work in this project** opens with how many things wait for you in the project, for example **3 waiting for you**: the count beside the project's **Waiting for you** in the sidebar, and a press on it opens that page. When the project sets **Waiting for a person at once** (in **Settings → Automation → Limits**), it reads **4 of 5 waiting for you**, and when auto-start has stopped starting tasks at that limit the row says why, in the words the server gives. The row then counts the runs by state, in the order a column ranks them: **Asking you**, **Ready for review**, **Failed**, **Running** and **Queued**, and **Not started** once a run was turned away. Inside a column the cards that wait for you come first (**Asking you**, then **Ready for review**, then **Failed**), then the ones going (**Running**, then **Queued**), then the rest (**Finished**, **Cancelled** and **Not started**), each group in the order the column already had.
- **Filter by work.** Press a count in that row to show only those cards, and again to show all; a pressed count is marked as pressed, not only coloured. Each column header has a small bar of its cards' work, with a segment for each; pressing a segment filters the same way, and the column's count then reads "2 of 5".
- **More on a card.** **Repeats** means closing the task creates the next one. Two more show what Tack did without you: **Started by itself** and **Merged by itself**. The List shows the same badges in its Details column. See [Automating a Project](automation.md).
- **Filters.** Under the title, **Epic** shows only the work under one item that holds work, or the work under none, each with how many cards it has; **Sprint** (your project's word) shows only one sprint's work, and opens on the running sprint when there is one. The count beside the title then says **12 of 54 items**. The columns are always the statuses.
- **Group by.** **None** is the default: one set of columns. **Parent** splits the board into lanes, one for each item that holds work: each column stays one panel from its name to the foot of the board, and a lane is a rule drawn across the columns with its heading on it, its cards below in each column. The heading holds the items it sits under as links, its type, its title (a link to its page), its status (press it to choose another), how far its work is (**3 of 7 done**, or **12 of 20 points** when the work has estimates) and **2 waiting for you** when any of it waits for you, the teams that have it, and the buttons **+** (**Add item**), **Plan with agent** and the arrow of **Move under…**. **Priority** and **Assignee** group the same way. **Role** is listed but cannot be chosen: the board does not know an item's roles. The choice is remembered per project in this browser.
- **Display.** **Compact** fits more cards in a column, with smaller text and less padding. **On each card** hides the parts you do not read: the epic, the team, the type, the estimate, the assignee and the **Run** button. A run's state, **Not ready** and **Waiting to start** always show, because they are what waits for you. **Reset** brings the full card back. The choice is remembered per project in this browser.
- **Move a card under another item.** Drag it into another lane, or into **No parent** to take it out of its group; the parent changes, and the status too if you dropped it in another column. With the keyboard, open the card's **Move to…** menu and choose **Move under…**: a field lists exactly the items the card may go under; type to narrow them, use the arrow keys, and press Enter. **Move under…** on a lane's heading does the same for the whole lane. When the move is not allowed (for example, "An epic cannot go under a task."), the card goes back where it was and the reason appears on the lane.
- **An empty lane** shows one row that says nothing is under the item yet; drop work on it, or use **Add item** or **Plan with agent** in its heading.
- **Add an item** with the **Add item** button in a column header (it starts in that status), **New item** in the top bar, or the `n` key (first column).
- Press `r` to refresh the board. Changes made in another browser tab or by another person appear without refreshing.
- An empty project shows a three-step checklist until the first item exists.

---

## Orchestration

Where the Board answers "where is this item in my workflow", Orchestration answers who is doing it, how far along its team's own process it has got, what is waiting for you and what nobody will take. It draws the agents' work in this project from the items, their runs, the profiles and roles, and what each team reports about itself, and it follows changes as they happen.

Its tab stays off, with the words "No agent has worked in this project yet", until a task has run. Opened by its address before then, the page says the same and links to the Agents page.

A switch beside the title chooses between **Flow** and **Map**; **Compare** sits under the Map. Flow is what you see first, and Tack remembers in this browser which of the two you left on.

### Flow

Flow shows the work as it happens, with one lane for each team.

**The summary row.** Four counts of the tasks' **Work** sit under the title: **Asking you** (runs that ask you something), **Running**, **Queued** and **Nobody will take it**. Press one to show only the lanes with a task in that state, and press it again to show all. Under them, one line says how many runs are open in this project against the number it keeps open by itself, and how many runs the computers take at a time.

**One lane for each team.** Every team that a profile of this project uses gets a lane, and so does each single agent such a profile uses. Lanes with a run asking you come first, then lanes with work running, then idle lanes, which fold to their header (press the arrow to unfold one).

The header names the team (press the name to open its card on the Agents page) and shows what the team reported about itself:

- the shape it gave itself, and whether it works in the repository or in a folder;
- whether it runs to the end or stops to ask a person, and its network;
- how its changes are merged here: you merge them, or the team runs lights-out.

A fact the team did not report is named once as not reported. The team's members are a row of round marks, one for each role: a ring means the member changes the project, a small dot means it can propose items, and hovering or focusing a mark tells its model. Two meters finish the header: a bar of what the team is running and what waits, and the tokens its runs counted today against the project's daily limit (or the count alone when the project has no daily limit).

**Reading a lane.** A lane reads left to right:

- **Up next** holds the tasks routed to the team that have not started, most urgent first, the order the project takes them in. Each says whether it **starts by itself** (and at which column) or is **by hand**, and a queued task says why it has not started.
- Then come the team's own steps, as it reported them. A check between two steps is a small mark between them, with its word under it: a command, a reviewer, a person or a check outside the team. Steps that run side by side are drawn as a stack. A team that reports no steps has one step, **Working**, which says the agent reports none; so does a run whose current step the team cannot name.
- **Asking you** and **Ready for review** hold what waits for you.
- **Ended today** says how the tasks that ended in the last day ended, such as "2 finished · 1 cancelled · 1 failed", each with its run-state icon, and unfolds to the tasks themselves.

**A task on a lane** shows its type, its title, the path of what it sits under (an epic, then the item inside it, each a link), the run's state in the same words and marks as everywhere else, and how long the run has been going. Press the title to open the task at its **Runs** (on the run's question when the run is asking).

- A task that a reviewer or a check sent back shows a small arrow with how many times out of how many it may go back.
- A task that waits for another says **after:** with that task's title and lane; pointing at the line, or tabbing to it, lights up the task it waits for.
- A task whose run proposed items says how many were created, and a task created from a proposal says **from:** with the task it came from.

Only work appears on a lane. An item that holds work (an epic, a building, a course) never waits at Up next or starts by itself. The one time it appears is when you ask an agent to plan it: that run shows on the lane of the team that plans, marked **Planning**, with the item's type drawn as a stacked tile, and it ends where any run ends. The tasks it proposes appear on their own once you accept them.

**Nobody will take it.** When a task goes to no lane, a lane at the top, in the warning colour, lists it with the reason:

- there is no profile to fall back on (none chosen on the task, none on its role, none by default for the project, and no built-in Implementer);
- its role has no profile;
- the profile it uses no longer exists;
- no computer reports the team, or the agent, its profile names.

A task goes where a run of it would go: the profile chosen on it, else the one its roles agree on, else the project's default. Each task in this lane has the **Who does it** choice beside it, and a choice made there is saved on the task at once.

**Teams not used here.** A folded row at the foot lists the teams that no profile of this project uses. **Make a profile for it** is off for each, with the reason; profiles are made on the Agents page.

**Sending a task to another team.** A task that has not started can be dragged to another lane's Up next, or sent with the small arrow on its card, **Move to…**, which opens a menu of the other lanes (arrow keys choose, Enter picks, Escape closes). Either way Tack asks first, then changes the task's **Who does it** to a profile of that lane. Nothing starts because of it, and you can change the choice from the task as before.

A task that a run holds, a running one among them, cannot change hands: its arrow is off and says why, and a lane that cannot take the task will not accept the drop. A screen reader hears each move in a polite announcement such as "Collect the notes: review, saas-notes". With motion reduced, in Tack's display settings or by the system's, a task appears at its new place instead of sliding to it.

### Map

Where Flow shows work as it happens, the Map shows the structure behind it: how a task finds its team. Four columns read from left to right: **Roles**, **Profiles**, **Teams** and **Members**.

- Every profile is a box, the same ones the Run with agent dialog offers, whether or not a role or a task uses it.
- A line joins a role to its profile, a profile to the team (or single agent) that runs it, and a team to the members it reported. A line is as wide as the number of open tasks routed along it, so the busy routes stand out and a route nothing uses is a hairline.
- Under each team's name the Map says where it runs, on this computer or on another. The project's default profile is marked: a task that names no role and no profile of its own goes to it.
- A role with no profile and a team no profile names are drawn with a dashed edge, say so in words, and carry the fix as a link: **Settings → Automation → Teams** to give the role a profile, **Agents → profiles** to make one for the team.
- A team or an agent that a profile names and no computer reports is drawn grey, and listed under the diagram with the command or the sentence that closes the gap and a **Copy** button.

The Map is a view; nothing is edited on it.

Press a box, or a column's title, to go to Flow narrowed to what passes through it: the lanes that role, profile, team or member can reach, and the tasks nobody will take because of it. A line above the lanes says what Flow is narrowed to, and **Show everything** takes it off.

With the keyboard, Tab enters the Map at one stop; the arrow keys move between boxes (up and down along a column, left and right to a box it is joined to), and Enter opens the box in Flow. The same routes are written out as sentences, one for each line, under **Routes as text**, together with what is dashed and what is the default.

### Compare

Under the Map, a table sets the teams side by side, one column each. Its rows are:

- where the team works, and what it delivers;
- whether it runs to the end or stops for a person, and its network;
- its members, which of them change the project, and which can propose items;
- its steps and what checks each;
- how its changes are merged here;
- the token limit for one run, and the tokens counted today.

A fact a team did not report reads **not reported**, never a guess. A row that no team filled is one line across the table that says so ("not reported by any of the 3 teams"). What a team delivers and the limit for a run come from the profiles that name the team, and a run's limit falls back to the project's provisional one when the profile sets none.

---

## List

The whole tree: every item as a row, what lies under an item indented beneath it, with a header row to sort by and the
controls to filter, edit and rearrange the columns.

- Rows are ordered by creation date within each level until you sort. A parent with items under it shows how many it has; use the arrow to expand or collapse it, or **Expand all** and **Collapse all** in the header.
- Each row shows the title, priority, status, assignee, due date, its work (where the item's latest run is), and the badges the Board shows. Click the title to open the item drawer.
- **A row that holds work reads differently from work.** An item that holds work (an epic, a building, a course, or a task with items under it) has a stacked type tile and a semibold title, and its **Work** cell shows how far what is under it is (**3 of 7 done**, **12 of 20 points** when the work has estimates, and **2 waiting for you** when any of it waits for you) instead of a run, because only work runs. Work has a flat tile and the state of its latest run.
- **Add item** in the header adds an item at the top level, in a new row. On a row, **+** (shown on hover or keyboard focus) adds an item under it, of the project's default work type; the row opens to show the form. **⋯** opens the row's menu: **Move under…** and **Delete**, which asks for a confirmation.
- Moving the last item under a parent to Done does not move the parent: a status is only set by a person.
- **Show.** A project with items that hold work offers **Show: Everything · Work · Groups** next to the filters: **Work** lists the work alone as one flat list, **Groups** lists the items that hold work alone, and **Everything** is the whole tree. A project with none has no such choice.
- **Sort.** Press a column header to sort by it, again to reverse, and a third time to go back to creation order. Priority sorts Critical, High, Medium, Low, None; **Work** puts what waits for you first, then what is going, then what is over, and items with no run last. Sorting reorders the rows within each parent, so a child never leaves its parent.
- **Filter.** **Filter…** matches as you type against the title, assignee and status, and the work list beside it keeps only items whose latest run is in that state (**Your turn**, **Queued**, **Running**, **Asking you**, **Ready for review**, **Failed** or **Not started**). **Not ready** keeps only the tasks that say they cannot be verified yet; each such row carries **Not ready:** and what is missing under its title, and a task of medium or high risk carries a **Risk** chip. While the board does not say which tasks are ready, the button is disabled and says so. A parent that holds a match stays in view, open, so the match is never shown without where it belongs; **Clear filter** brings every row back.
- **Work.** The Work column sits beside Status and says where the item's latest run is, in the same words and symbols as the Board (**Queued**, **Running**, **Asking you**, **Ready for review**, **Finished**, **Failed**, **Cancelled**, **Not started**); an item that has never run shows a dash. Status is the column you chose; Work is what the agents report, so a row can be in Backlog and Running at once.
- **Edit in place.** Press a status, priority, assignee or due date to change it where it is, and the title's pencil to rename it (the title itself opens the item). Enter or leaving the field saves, Escape puts the value back, and the keyboard returns to the cell.
- **Columns** shows or hides columns (the title stays: rows are named and nested by it), and **Compact** and **Comfortable** switch the row height. Both choices are remembered in this browser. **Type** is hidden until you show it, because each row already carries a type tile. Until you choose columns yourself, a column that no item has a value in (for example Assignee or Due, in a project that sets none) stays hidden too.
- **Move a row under another.** Drag it onto the row it should go under, or open the row's **⋯** menu and choose **Move under…**: a field lists exactly the items the row may go under, with **No parent** to take it to the top; type to narrow them, use the arrow keys, and press Enter. When the move is not allowed (for example, "An epic cannot go under a task.") the row stays where it was and the reason appears above the list until you dismiss it.

---

## Timeline

When work is due and how long it spans. A switch beside the title, **Bars** or **Month**, chooses the layout; the choice is in the page's address, so a link opens the same one, and Bars is where it starts. Click an item in either layout to open the item drawer.

### Bars

Gantt-style horizontal bar chart. Drag to reschedule.

- Each piece of work with a start date or a due date is a bar spanning its dates. A bar too short for its title shows the title beside it. The priority colours are named above the chart, beside the zoom.
- **An item that holds work** (an epic, a building, a course) is a **summary bar**: a flat bar, with its type and title, from the earliest start of its work to the latest due date of its work, with its work listed under it. The arrow at its left folds the work away and back. Because it sums up its work, it cannot be dragged and its cursor says so: move the work to move the bar. The item's own due date is a diamond on its row, and the bar turns red, with a warning mark, when its work ends after that date. Rows follow the tree: an item, then what is under it.
- **Drag a bar** sideways to shift both dates. **Drag either edge** to change the start date or the due date on its own.
- **Weeks**, **Months** and **Quarters** set how much time the chart shows (**Months** shows three months from the start of this month, or from two weeks back early in a month); **← Previous**, **Today** and **Next →** move through it.
- An item blocked by another carries a marker.

### Month

Monthly grid positioned by due date. Drag to reschedule.

- Work appears on the day of its due date. Work without one is listed in the **Unscheduled** tray under the grid.
- **An item that holds work** (an epic, a building, a course) with a due date is a **milestone** on that day: a chip with its type and title, at the top of the day. It is not dragged, and it never appears in the tray; set its date on its page.
- **Drag** a piece of work from one day to another to change its due date, or from the tray onto a day to schedule it. Drop an item on the tray to clear its due date.
- **← Previous**, **Today** and **Next →** move between months.

---

## Plan

Where the sprints are prepared. The sidebar calls it **Plan**; inside, the words follow your project's [vocabulary](vocabulary.md): a construction project sees "Phase", for example. Work is done on the [Board](#board), which can show one sprint; the Plan says what goes into each.

- **One section per sprint that is not closed**, the running one first, then those being planned in order of their start date. A section's head gives its name and state, its dates, a bar with the done and total items of work and the points done and planned, its goal, and what it will ask of you: **3 waiting for you** (its tasks whose run asks a question, is ready for review or failed) and **a decision takes 14 min**, the median time a decision has taken in that sprint; each part is left out when there is nothing to say. **Edit** changes its name, goal and dates, and the other button takes it to its next state: **Start**, **Complete** (to review), then **Close**.
- **The backlog** comes last: work in no sprint, sorted by priority. When the project has items that hold work (epics, buildings, courses), it is set out under the name of the item each piece of work sits in, and work with no parent comes last under **No parent**.
- **A row** is a task: its priority as a coloured mark, its title, the item it sits under, **Not ready** in amber when it cannot be verified yet (hover it for why), a **Risk** chip for a medium or high risk, its status and its points. Press it to open the task; it is run from there or from the Board.
- **Drag a row** from the backlog into a sprint to assign it, between sprints to reassign it, and back to the backlog to unassign it. A sprint takes work only while it is planning or active. **Only work goes in a sprint**: an item that holds work is planned through the work under it, and if the server refuses a move ("An epic does not go in a sprint: its items do."), the reason appears on screen.
- **+ New sprint** (in your project's word) adds one.

---

## Overview

Read-only, per project, in the sidebar. It is where you read how the project is going, in three parts. A switch under the title chooses the part, and the address keeps the choice (`?part=agents` or `?part=autonomy`; **Progress** is the one it opens on). **Period** beside the switch, for the last two parts, reads them over all time or the last 7, 28 or 90 days.

### Progress

How far the work is.

- When something waits for you, a line in amber comes first: how many things wait for you in the project (questions to answer, runs to review, failures and changes to apply), the count beside the project's **Waiting for you**, with a link to it. When nothing waits, it says so.
- The **Completion rate**, then tiles for the total number of items, how many are completed and what was completed in the last 7 and 30 days. These and every count below cover work only; an item that holds work is not counted, its work is.
- Once the project has run anything, a **Runs** section: a bar of the runs started in the last 7 days by outcome, with the count of each in words beside it, and a link to **Agents' work**. Each item counts once, by its latest run. **Tokens per team** is shown disabled, with the reason: this part does not load the attempts the tokens are counted from, and **Agents' work** lists them by team.
- When the project has items that hold work, a **Groups** section lists each one that sits at the top, with its type, its title (a link to its page) and how far its work is (**3 of 7 done**, or points when the work has estimates, and **2 waiting for you** when any of it waits for you). The ones that wait for you come first, then those with the least left to do.
- A **Breakdown** by workflow status, by priority and by item type, as bars, and progress in story points (or your project's word for them) when items carry estimates.
- Everything is computed when you open the page, from the items and each item's latest run.

### Agents' work

How well the agents' work is going on this project: how often a run needed a person, how long the person took, how many tokens verification used, how many changes were accepted and merged, and how many tokens the runs used. The figure that opens it is the time a decision waited for a person. A card with nothing to measure says **Not measured** and why, never `0`. Every figure is defined in [Agents' work](reviewing-runs.md#agents-work).

### Autonomy by domain

What the project trusts Tack to merge alone, and how that went. It opens with the project's level (**L3**, **L4** or **L5**) in words, and how many changes Tack merged by itself and how many of them were undone. Under it:

- **Domains**: each domain with its level, what Tack merged by itself in it and what was undone (reverted, or turned CI red). A project with none says so.
- **How the work went**: the work's success, first-pass and revert rates **by domain** and **by level**, with the work that did not merge in its own row. A cut the board does not make is shown disabled with its reason (**Not measured yet: the board does not cut the work by level**).

Read it to see which kinds of task are accepted alone, and where a level should go up or down. Levels and domains are set in **Settings → Automation → Merge** (see [Merging](merging.md)).
