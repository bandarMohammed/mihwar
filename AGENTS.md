# AGENTS.md — Mihwar

This file is for AI coding agents that read `AGENTS.md` (Codex, GitHub Copilot, and others).

**The project rules are in [`CLAUDE.md`](CLAUDE.md). Read it in full before doing anything, and follow it exactly.** It applies to every AI tool, not only Claude. For full project context, also read [`AI_BRIEF.md`](AI_BRIEF.md). If this file and `CLAUDE.md` ever differ, `CLAUDE.md` wins.

The rules most often missed (details in `CLAUDE.md`):

- **Act only within the role of the person you work for.** Members never merge. Leaders merge into their own group's branch only, when they ask. Only the coordinator (`bandarMohammed`) and Lina (`LINA1AT`) merge into `main`. If you don't know the person's role, ask before any merge.
- **Check the task isn't already done or taken** (merged into `main` or the group branch, or an open Pull Request or branch) before starting — `CLAUDE.md` → How to work on a task, step 0.
- **Don't wait for dependencies:** build with stubs marked `TODO(T-xxx)` — step 2. Never build another member's task.
- Branch from your group's branch as `feature/T-xxx-short-name`, and open the Pull Request into the group's branch, not `main`. Commits start with the task ID.
- Build only the task you were given, with a test for each acceptance criterion. Run `npm test` and `npm run lint` before the Pull Request.
- Don't change `docs/` without the coordinator's approval.
