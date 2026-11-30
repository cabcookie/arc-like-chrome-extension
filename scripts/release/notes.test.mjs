// Tests of the alpha release notes (ARC-8): made from the change fragments
// added since the last alpha, grouped by type, in Markdown for the GitHub
// release and in HTML for the website.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { notesHtml, releaseNotes } from "./notes.mjs";

const NOTES = join(dirname(fileURLToPath(import.meta.url)), "notes.mjs");

const fragment = (path, type, text) => ({ path, text: `---\ntype: ${type}\n---\n\n${text}\n` });

test("the notes group the fragments by type, in the order of the types, tickets in number order", () => {
  const notes = releaseNotes([
    fragment("changes/ARC-12-fix.md", "fixed", "Folders keep their state."),
    fragment("changes/ARC-10-pin.md", "added", "Cmd+D pins the current tab."),
    fragment("changes/ARC-9-sidebar.md", "added", "The sidebar lists the Space's\nbookmarks."),
  ]);
  assert.equal(
    notes,
    [
      "### Added",
      "",
      "- The sidebar lists the Space's bookmarks.",
      "- Cmd+D pins the current tab.",
      "",
      "### Fixed",
      "",
      "- Folders keep their state.",
      "",
    ].join("\n"),
  );
});

test("notes without fragments say so", () => {
  assert.equal(releaseNotes([]), "No changes for users in this alpha.\n");
});

test("the HTML notes escape the text and keep inline code", () => {
  const html = notesHtml("### Added\n\n- Opens `<a>` & more.\n\n### Fixed\n\n- One.\n");
  assert.equal(
    html,
    "<h3>Added</h3>\n<ul>\n<li>Opens <code>&lt;a&gt;</code> &amp; more.</li>\n</ul>\n<h3>Fixed</h3>\n<ul>\n<li>One.</li>\n</ul>",
  );
  assert.equal(notesHtml("No changes for users in this alpha.\n"), "<p>No changes for users in this alpha.</p>");
});

test("the command prints the notes of the fragments added since the last alpha tag", () => {
  const dir = mkdtempSync(join(tmpdir(), "arc-notes-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const commit = (files) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    git("add", "-A");
    git("commit", "--quiet", "-m", "change");
  };
  try {
    git("init", "--quiet", "--initial-branch=main");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    commit({
      "changes/README.md": "# Change fragments\n",
      "changes/ARC-1-first.md": "---\ntype: added\n---\n\nFirst.\n",
    });
    const notes = () => execFileSync("node", [NOTES], { cwd: dir, encoding: "utf8" });
    assert.equal(notes(), "### Added\n\n- First.\n");
    git("tag", "v0.1.0-alpha.1");
    commit({ "changes/ARC-2-second.md": "---\ntype: fixed\n---\n\nSecond.\n" });
    assert.equal(notes(), "### Fixed\n\n- Second.\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
