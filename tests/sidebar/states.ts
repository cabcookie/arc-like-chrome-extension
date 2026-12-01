import type { SidebarState } from "../../src/core/sidebar/state";

// The frames of docs/design/sidebar.html as states the core would send.

/** Frame 1: a Space in use. */
export function spaceInUse(): SidebarState {
  return {
    spaces: [
      { id: "work", name: "Work", color: "blue" },
      { id: "private", name: "Private", color: "green" },
      { id: "club", name: "Club", color: "orange" },
    ],
    activeSpaceId: "work",
    pinned: {
      kind: "folder",
      id: "folder-work",
      title: "Work",
      children: [
        { kind: "entry", id: "mail", title: "Mail", url: "https://mail.example/", open: true, tabId: 11, drifted: false },
        { kind: "entry", id: "calendar", title: "Calendar", url: "https://calendar.example/", open: false, drifted: false },
        {
          kind: "folder",
          id: "addon",
          title: "Add-on project",
          children: [
            {
              kind: "entry",
              id: "mdn",
              title: "Add-ons · MDN",
              url: "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons",
              open: true,
              tabId: 12,
              drifted: false,
              favIconUrl: "data:image/png;base64,AAAA",
            },
            { kind: "entry", id: "issues", title: "Issues · browse-like", url: "https://github.example/issues", open: false, drifted: false },
            {
              kind: "folder",
              id: "reading",
              title: "Reading",
              children: [
                {
                  kind: "entry",
                  id: "bugzilla",
                  title: "Bugzilla",
                  url: "https://bugzilla.example/",
                  open: true,
                  tabId: 13,
                  drifted: true,
                  current: { title: "Bugzilla 1873654 – Sidebar width", url: "https://bugzilla.example/1873654" },
                },
                { kind: "entry", id: "api", title: "WebExtensions API list", url: "https://api.example/", open: false, drifted: false },
              ],
            },
          ],
        },
        {
          kind: "folder",
          id: "team",
          title: "Team",
          children: [{ kind: "entry", id: "wiki", title: "Team wiki", url: "https://wiki.example/", open: false, drifted: false }],
        },
      ],
    },
    collapsed: ["team"],
    temporary: [
      { id: 23, title: "Search results: container tabs", url: "https://search.example/?q=container", favIconUrl: "https://search.example/favicon.ico" },
      { id: 22, title: "Release notes 161.0", url: "https://notes.example/", favIconUrl: undefined },
      { id: 21, title: "Pull request #7", url: "https://github.example/pull/7", favIconUrl: undefined },
    ],
    activeTabs: [
      { windowId: 1, tabId: 12, url: "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons" },
      { windowId: 2, tabId: 22, url: "https://notes.example/" },
    ],
    pairWindows: [],
  };
}

/** Frame 2: a fresh install. */
export function freshInstall(): SidebarState {
  return {
    spaces: [{ id: "personal", name: "Personal", color: "blue" }],
    activeSpaceId: "personal",
    pinned: { kind: "folder", id: "folder-personal", title: "Personal", children: [] },
    collapsed: [],
    temporary: [],
    activeTabs: [{ windowId: 1, tabId: 1, url: "about:newtab" }],
    pairWindows: [],
  };
}

/** Frame 5: the tab the user looks at is a temporary tab. */
export function temporaryTabActive(): SidebarState {
  return {
    ...spaceInUse(),
    temporary: [
      { id: 31, title: "Calendar", url: "https://calendar.example/week", favIconUrl: undefined },
      { id: 23, title: "Search results: container tabs", url: "https://search.example/?q=container", favIconUrl: undefined },
    ],
    activeTabs: [{ windowId: 1, tabId: 31, url: "https://calendar.example/week" }],
  };
}
