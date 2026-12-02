# Migration Guide

How Tack upgrades its own database, and what to check before and after. Migrations run by
themselves when the server starts. A snapshot is taken first for the one kind that cannot simply be
retried.

If you only use Tack as a project manager, upgrading is two steps: **back up, then start the new
binary.**

---

## Upgrading the binary

1. **Back up first**, always. There is no separate "run migrations" command: they run on the next
   start. See [Backup and Restore](book/src/admin-guide/backup-restore.md).

   ```sh
   tack backup /backups/tack-pre-upgrade.db
   ```

2. **Replace the binary** and start it. The server runs every pending migration before it accepts a
   request.

3. **What happens automatically:**
   - Every applied migration is checked against the binary's own ordered list by **name and by a
     checksum**. If your database's history is not an exact prefix of what this binary expects, or
     an applied migration's definition changed, startup refuses to proceed rather than guess.
   - Every ordinary migration runs in one transaction with the record of its name; a failing
     statement rolls the whole migration back.
   - Two kinds cannot be retried from the prior schema if they fail: the table rebuilds (037 and
     038) and every migration that drops a table (063, 064 to 073, 108 and 109). **Before the first of these
     that your database has not run**, Tack takes one whole-database `VACUUM INTO` snapshot next to
     the database file, named `<your-db-file>.before-<migration-name>.sqlite`. One snapshot covers
     every such migration in that start, and a retry never overwrites it. A database that has
     already run all of them takes no snapshot. The design is in
     `docs/adr/0001-transactional-migration-rebuild-recovery.md`.
   - A rebuild migration compares row counts and the copied columns between the old and the new
     table before it drops the original, and runs `PRAGMA foreign_key_check` before it commits, so a
     lossy copy never reaches a committed state.

4. **If startup refuses to proceed,** do not force it. The error names the mismatch (an unexpected
   entry, an out-of-order name or a changed checksum). Check that you are running the binary you
   meant to; if the history itself is damaged, restore the pre-upgrade backup and try again.

`GET /api/health` reports `migrations_applied`; read that rather than a count written here.

## What an upgrade removes

Most migrations only add tables and columns. These remove or reshape data:

| Migrations | What changes |
|---|---|
| 037, 038 | `orch_runs` and `orch_approvals` are rebuilt (copied, verified, swapped). |
| 063 | The unused `model_profiles` table is dropped. |
| 064 to 073 | The tables of the docket control-plane bridge are dropped: `control_planes` and the nine `orch_*` tables. |
| 074 | The unused `orchestration` column of `project_templates` is dropped. |
| 086 | A model becomes one string: a request's model provider and model id are replaced by `requested_model`, and stored snapshots and project and item defaults are rewritten to match. |
| 092 | The `usd_per_day` column of a project's budgets is dropped. Every limit is in tokens. |
| 103 | The automatic status moves are dropped: `projects.on_start_status`, `projects.on_finish_status` and `execution_requests.status_map_policy_id`. |
| 107 | A project's item types become a catalog. Each project gets the preset for its project type, keeping any names its vocabulary gave the types; any other type its items use is added as a work type. Every `subtask` item becomes the project's default work type and keeps its parent. The type words are removed from the vocabularies. |
| 108 | The `boards` table (saved boards) is dropped, and a template carries no board definitions. |
| 109 | A person's review of an attempt is one record: the merge-readiness pack's `mrp_reviews` table is folded into `attempt_reviews` (reason, pack and reviewer) and dropped; the time a pack was opened moves onto the pack's artifact. A review given earlier names no reviewer. |
| 112 | A rate card entered earlier is deleted. Usage already recorded keeps the figures it was stored with; nothing reads them. |
| 113 | A question still waiting that has no expiry gets 24 hours from the time it was asked, and an active runner whose credential has no expiry gets 90 days from the upgrade. A question already past its deadline expires at the next retention sweep, which runs only when retention is on. |

A docket control plane registered through the bridge does not survive in the running database. Its
rows exist only in the automatic snapshot beside your database file. That snapshot is a full copy of
the database as it was, so it holds the control-plane tokens you had stored, unencrypted: keep it where
your database backups live, and delete it once you no longer need those rows. docket itself is an agent
on a run ([Running Agents on Tasks](book/src/user-guide/running-agents.md)).

Migration 094 gives each project a provisional token limit: a run whose profile sets no token
limit runs under the project's, 2,000,000 tokens unless the project changes it or turns it off.

## Settings to check after an upgrade

Three settings change behaviour, each independent of the others; their defaults and full
descriptions are in [Configuration](CONFIG.md):

| You want | Set |
|---|---|
| Answer a run's questions in **Waiting for you** | `TACK_EXECUTION_DECISION_TOKEN`. Left unset on a loopback bind, the server makes its own file; elsewhere, resolving a decision is refused rather than falling back to the operator token. |
| Delete old execution history, replay bookkeeping and artifact blobs | `TACK_EXECUTION_RETENTION_ENABLE=true`, with `TACK_EXECUTION_RETENTION_DAYS` (default 90). **This is the one setting that deletes data.** It is off by default. |
| Watch for stale claims and runs that need an operator | On by default (`TACK_EXECUTION_HEALTH_ENABLE`). It reads and logs only. |

On an existing deployment, upgrade with retention still off, confirm `/api/health` and your board
behave as before, and turn retention on only once you have decided how long execution history and
artifacts should live.

## Downgrading

Migrations only go forward. There is no `tack migrate down`. To run an older binary against a
database that has been migrated forward, restore the pre-upgrade backup; that is the only supported
way back. An old binary pointed at a newer schema fails the name and checksum check above.

## See also

- [Backup and Restore](book/src/admin-guide/backup-restore.md): snapshots, staged restore and remote
  backup.
- [Troubleshooting](book/src/admin-guide/troubleshooting.md#startup-fails-with-a-migration-error): a
  startup that stops on a migration error.
- [Recovery Runbook](book/src/admin-guide/recovery-runbook.md): recovery after a crashed runner or
  agent, a different concern from schema migration.
- [Adding a migration](book/src/developer/adding-features.md#adding-a-migration), for contributors.
