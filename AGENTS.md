# ByteSize agent workflow

Standing rule for every edit made in this repository:

1. Make the code/config/docs change.
2. Verify it (build/tests relevant to the change) before committing.
3. Refresh the knowledge graph: run `graphify update .` from the repo root
   (code-only AST update, no API key or LLM needed).
4. Commit **all** changes — code plus refreshed `graphify-out/` outputs —
   with a descriptive message saying what was updated, then push to `origin main`.

Preferred one-command form (does steps 3–4, and pushes):

```powershell
.\scripts\commit.ps1 -Message "Describe what changed"
```

Notes:

- A pre-commit hook (`.githooks/pre-commit`, enabled via
  `git config core.hooksPath .githooks`) also runs `graphify update .` and
  stages the refreshed graph outputs, so even a manual `git commit` stays current.
- `graphify update` is code-only. If doc/image files changed semantically
  (README, HTML copy, icons), run the full graphify update flow from the
  graphify skill (`/graphify --update`) so their concepts refresh too.
- Never commit `src-tauri/target/`, `node_modules/`, graphify cache/dotfiles,
  or dated graphify backup folders — these are gitignored.
- Pushes must use the GitHub CLI login: run `gh auth setup-git` once per
  machine so git credentials come from `gh`, not a stale Windows credential.
- If the graph update, commit, or push fails, stop and report the failure
  instead of claiming the edit is done.
