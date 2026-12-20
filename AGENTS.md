# AGENTS.md

Rules for every AI agent and human contributor working in this repository.
Follow them for the whole project, from the first commit to the last.

## Language

- Write everything in English: issues, branch names, commit messages, code, comments and documentation.

## 1. Every change starts from an issue

- Do not change code, data or documentation without a GitHub issue that describes the change.
- One issue covers one user-visible change or one bug. Split larger work into several issues.
- Every issue body has these sections:

  ```markdown
  ## Description
  What should change and why.

  ## Acceptance criteria
  - [ ] A concrete, testable condition.
  - [ ] Another concrete, testable condition.
  ```

- Acceptance criteria must be checkable by playing the game or running a command.
  Avoid vague words such as "works well" or "looks nice".
- Before asking for confirmation, check every acceptance criterion and tick it in the issue.

## 2. Connextra format for titles and bug reports

- Every issue title uses the Connextra user story format:

  `As a <role>, I want <goal>, so that <benefit>.`

  Example: `As a player, I want SQL keywords to autocomplete, so that I can write queries faster.`

- Bug reports use the same title format, describing the behaviour the user expects:

  Example: `As a player, I want queries with LIMIT to be accepted, so that I can finish mission 11.`

- A bug report body has these sections in addition to the acceptance criteria:

  ```markdown
  ## Steps to reproduce
  1. ...

  ## Expected behaviour
  ...

  ## Actual behaviour
  ...
  ```

## 3. Check for duplicates first

- Before creating an issue, search open and closed issues for the same topic:

  ```bash
  gh issue list --state all --search "<keywords>"
  ```

- If a matching issue exists, do not create a new one. Reopen it or add a comment to it instead.
- If an issue turns out to be a duplicate later, close it with a comment that links the original issue.

## 4. Work on a separate branch

- Never commit directly to `main`.
- Start every issue from an up-to-date `main` on its own branch:

  ```bash
  git switch main
  git pull
  git switch -c <type>/<issue-number>-<short-description>
  ```

  `<type>` is `feature`, `fix` or `docs`. Example: `feature/12-sql-autocomplete`.
- Work on one issue per branch. Small commits on the branch are fine.

## 5. Merge only after confirmation

- When the acceptance criteria are met, report what was done and wait for the user's explicit confirmation.
- Do not merge, push to `main`, close the issue or delete the branch before the user confirms.
- After confirmation, do all of the following:

  1. Merge the branch into `main` as **one commit**:

     ```bash
     git switch main
     git pull
     git merge --squash <branch>
     git commit -m "<issue title> (#<issue-number>)" -m "Closes #<issue-number>"
     ```

  2. Push `main`:

     ```bash
     git push origin main
     ```

  3. Close the issue if the push did not close it:

     ```bash
     gh issue close <issue-number> --comment "Done in <commit-hash>."
     ```

  4. Delete the branch locally and on GitHub:

     ```bash
     git branch -D <branch>
     git push origin --delete <branch>
     ```

- Never force-push to `main` and never rewrite its history.
