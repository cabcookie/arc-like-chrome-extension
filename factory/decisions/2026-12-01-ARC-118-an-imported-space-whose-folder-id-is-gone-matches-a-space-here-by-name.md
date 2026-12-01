# 2026-12-01 · ARC-118 · An imported Space whose folder id is gone first matches a Space here of its name whose folder is directly in "Spaces", and counts as matched by its folder

- Decided by: pm, for ARC-118
- Why: since ARC-115, a first start after a reinstall makes a Space of every folder in "Spaces", so none of those folders is free any more; matching only free folders made a second, empty folder and a second Space of the same name. The match comes before the free folder of that name and before a new folder, and the matched Space is treated as in 2026-12-01-ARC-114-an-imported-space-matched-by-its-folder-keeps-its-id-and-container.md, which this narrows
- Instead of: matching a name only against folders no Space here uses
- Topics: settings-export, spaces
