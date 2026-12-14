# Protect the official database in Git

The official blob is `database/northstar_complete_setup.sql` on `origin/main`. The repository attributes preserve the SQL bytes when Git checks it out. The verification script fetches main and checks the raw working file, the index and the current commit. It also rejects additional visible or tracked SQL files. Ignored local backup files stay outside the comparison unless they are added to Git.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/check-official-database.ps1
```

The first run on a branch that has yet to commit the official setup will report the missing or different committed file. After staging and before that first commit, run the same command with `-StagedOnly` to check the working file and the index. After an approved commit, run the default command to check the committed tree.

## Install the local hook

Run from the repository root. This installs only the pre-push hook and preserves existing hooks. If a pre-push hook already exists, retain it and integrate the verification with the hook owner. Both hooks must receive the original Git stdin records, for example through a hook manager that preserves those records.

```powershell
$customHooks = git config --get core.hooksPath
if ($customHooks) { throw "A custom hook directory is configured at $customHooks. Integrate the hook there." }
$prePush = git rev-parse --git-path hooks/pre-push
if (Test-Path -LiteralPath $prePush) { throw 'A pre-push hook already exists. Preserve it.' }
Copy-Item -LiteralPath scripts/pre-push -Destination $prePush
```

The hook sets the execution policy for its own PowerShell process so it can run the repository script on Windows. On systems that require executable permissions, run `chmod +x "$(git rev-parse --git-path hooks/pre-push)"` from Git Bash. The hook reads Git's outgoing branch records and checks each actual outgoing commit, including pushes from a ref other than the checked-out branch. It blocks the push if fetching fails, an outgoing official blob differs, or another SQL file is present in the outgoing tree. Branch deletions and tag-only pushes have no outgoing branch tree to check.

## Review before an approved commit or push

```powershell
git status -sb
git diff --check
# Review and stage the tracked changes in each prompt.
git add -p
git add -- docs/DATABASE_GIT_PROTECTION.md docs/DATABASE_STANDARDIZATION_REPORT.md scripts/check-official-database.ps1 scripts/pre-push
git diff --cached --name-status
git diff --cached --check
$private = git diff --cached --name-only --diff-filter=ACMR |
  Where-Object { $_ -match '(^|/)\.env(?:\..*)?$|\.jks$|\.keystore$|(^|/)credentials\.json$' -and $_ -notmatch '\.env(?:\.test)?\.example$' }
if ($private) { throw 'Private configuration or signing files are staged.' }
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/check-official-database.ps1 -StagedOnly
if ($LASTEXITCODE -ne 0) { throw 'Staged database verification failed.' }
# Run the following only after commit and push approval.
git commit -m "Standardize the official Northstar database contract"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File scripts/check-official-database.ps1
if ($LASTEXITCODE -ne 0) { throw 'Committed database verification failed.' }
git push origin database-integration
```
