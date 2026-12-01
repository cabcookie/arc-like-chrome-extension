# 2026-12-01 · ARC-114 · A Space here that has an imported Space's folder keeps its own id and container, which takes the file's name and colour; any other imported Space takes the file's id unless a Space here has it

- Decided by: the ARC-114 coding agent, for pm to review in the PR
- Why: the Space here may have open tabs in its container and visited pages under its id, which a switch of either would cut off; keeping both is what makes a second import of the same file change nothing more (choice 54)
- Instead of: giving the matched Space the file's container and id
- Topics: settings-export, spaces, containers
