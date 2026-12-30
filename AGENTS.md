# At the end of every change or fix

When you have changed files, do the following before replying to the user. Skip this checklist for questions and investigations that change nothing.

0. Confirm the current branch is main (git branch --show-current). If it isn't, stop and ask the user how to proceed.
1. Check git status, git diff and git diff --cached, and read any new untracked files, so only files that belong to the change are staged.
2. Run the project's test command and proceed only if every test passes. On Windows run `npm.cmd test` (PowerShell blocks `npm.ps1`). Do not run `npm run build` or `npm.cmd run build`.
3. Commit the intended files with a short, descriptive message, for example `Remove Live button from preview sync chip`.
4. Push to main with git push origin main. If the push is rejected, run git fetch and, if the branches have diverged, stop and ask.
5. Run git fetch origin, then verify that git rev-list --left-right --count main...origin/main shows 0 and 0.
6. Update the Graphify knowledge graph so it matches the latest commit: run `graphify update .` after every change or commit (the tracked `.githooks/pre-commit` hook runs it automatically when `core.hooksPath` is set to `.githooks`; verify it ran). Because `graphify update` is code-only, also run the semantic `/graphify . --update` flow in your AI assistant when docs, README, AGENTS.md, HTML/CSS, or images changed. Never stage or commit `graphify-out/` (it is gitignored).
7. Do not wait for or check GitHub Actions after routine pushes. The Windows installer workflow is manual-only (`workflow_dispatch`); only look up a run when the user asks or a workflow was actually triggered.
8. Report back in plain language with the commit hash, what changed, the test results, and any pre-existing uncommitted changes you left alone (include a CI link only when a run happened).

# Repository and safety rules

- `origin` must point at the ByteSize GitHub repository and local `main` must track `origin/main` (use `git push -u origin main` once if tracking is missing). If there is no remote, stop and ask for the repository URL instead of inventing one.
- Never force-push.
- Never rewrite or amend already-pushed history.
- Never commit secrets or unrelated changes that were already in the working tree. 
- Only clean up files you created or changes you made during this task. Never revert, delete or stash pre-existing changes.
- Never cut a release, bump the version, or push tags unless the user explicitly asks.
- A task that changes files ends with a commit and push to `main`, unless a step above tells you to stop.

# Project notes

- What ByteSize does: A desktop batch image resizer for Windows. Users queue images or folders, set one target size (Fit, Crop or Pad), preview the result and export resized copies. Resizing happens locally, and source images are not overwritten by design.
- Stack and main code locations: Tauri 2, Rust and a dependency-free HTML/CSS/JS frontend. UI is in `src/` (`index.html`, `main.js`, `base.css`, `styles.css`). Image processing, updater commands and Rust tests are in `src-tauri/src/lib.rs`. App config is `src-tauri/tauri.conf.json`.
- How to run it locally: Needs Node.js, Rust and the Tauri prerequisites. Run `npm.cmd install`, then `npm.cmd run dev`. `npm.cmd test` syntax-checks `src/main.js` and runs the Rust tests; it does not test UI behavior.
- Code conventions and off-limits areas: Keep resizing logic in Rust; the frontend renders state and calls it through Tauri `invoke`. Don't add a frontend framework, loosen the CSP, or change the updater key or endpoint without asking. Never commit signing keys (`*.key`).
- Keep `package.json` at the current version unless the user asks to bump it.
- Do not build the Windows installer on routine pushes. `.github/workflows/build-windows.yml` is manual-only so every push does not trigger a long Windows build; leave it that way unless the user asks.
- The Graphify knowledge graph in `graphify-out/` is local and gitignored (not committed, so it never goes stale in the repo — it just isn't there on a fresh clone). Keep it current after every change and commit: a tracked pre-commit hook (`.githooks/pre-commit`) runs `graphify update .` before each commit when `core.hooksPath` is set to `.githooks` (enable per clone with `git config core.hooksPath .githooks`; do not use `graphify hook install`, which writes to `.git/hooks`). Always run `graphify update .` yourself after a commit or change if the hook is unavailable. `graphify update` only re-extracts code files; when docs, README, AGENTS.md, HTML/CSS, or images change, also run the semantic `/graphify . --update` flow from the graphify skill so those concepts refresh. Never commit `graphify-out/`.
