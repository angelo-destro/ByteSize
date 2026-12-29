## At the end of every change or fix

Before replying to the user:

1. Check `git status` and `git diff` so only files that belong to the change are staged.
2. Run the project's test command and proceed only if every test passes. On Windows run `npm.cmd test` (PowerShell blocks `npm.ps1`). Run `npm.cmd run build` too when the change touches the app build.
3. Commit the intended files with a short, descriptive message, for example `Remove Live button from preview sync chip`.
4. Push to `main` with `git push origin main`.
5. Verify local `main` is synced with `origin/main`.
6. Do not wait for or check GitHub Actions after routine pushes. The Windows installer workflow is manual-only (`workflow_dispatch`); only look up a run when the user asks or a workflow was actually triggered.
7. Report back in plain language with the commit hash, what changed, and the test results (include a CI link only when a run happened).

## Repository and safety rules

- `origin` must point at the ByteSize GitHub repository and local `main` must track `origin/main` (use `git push -u origin main` once if tracking is missing). If there is no remote, stop and ask for the repository URL instead of inventing one.
- Never force-push.
- Never rewrite or amend already-pushed history.
- Never commit secrets or unrelated changes that were already in the working tree.
- Never commit changes that are not needed for the repository; remove them from the working tree so they do not linger in the Git panel.
- Never cut a release, bump the version, or push tags unless the user explicitly asks.
- Committing and pushing to `main` is where every task ends.

## Project notes

- Keep `package.json` at the current version unless the user asks to bump it.
- Do not build the Windows installer on routine pushes. `.github/workflows/build-windows.yml` is manual-only so every push does not trigger a long Windows build; leave it that way unless the user asks.
- The Graphify knowledge graph in `graphify-out/` is local and gitignored (not committed, so it never goes stale in the repo — it just isn't there on a fresh clone). Run `graphify hook install` once per clone so a post-commit hook rebuilds it after every commit (code files); run `graphify update` manually after doc changes or before a code review that needs a current graph.
