# 2026-12-01 · ARC-112 · Every version reads every older settings file and what it knows of a newer one; a file of a newer format or a damaged file is refused whole, before anything is written (choice 55)

- Decided by: Carsten
- Why: going back from the beta to the stable version must work, and a half-read file must never bring half of the Spaces
- Instead of: refusing every file another version wrote, or importing whatever a damaged file still holds
- Topics: settings-export, channels, versioning
