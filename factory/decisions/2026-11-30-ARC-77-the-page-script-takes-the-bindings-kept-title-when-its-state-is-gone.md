# 2026-11-30 · ARC-77 · A page that shows a pinned tab's name with no script state left gets the binding's kept title as its own

- Decided by: coding agent on ARC-77
- Why: an extension reload or update drops the page script's state while the page still shows the name; the binding keeps the page's own title (ARC-76), so the core hands it to the new script, which takes it only when the page shows exactly the name and has no state; at the start a bound tab off its entry's page that shows the name gets a restore with that title; the page never reloads and nothing is fetched, and the page only gets back a title it had
- Instead of: reloading the page or fetching its title again, which loses the user's state in the page or makes a network call of our own (principle 3); or keeping the title in the page's DOM, which the page could read and change
- Topics: tabs, drift, privacy
