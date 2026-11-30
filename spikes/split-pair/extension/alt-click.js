// Catches Option+click (Alt+click) on a link before Firefox handles it.
// Links marked data-control are left alone, to observe Firefox's own behaviour.
document.addEventListener(
  "click",
  (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || !event.altKey || link.dataset.control !== undefined) return;
    event.preventDefault();
    event.stopPropagation();
    browser.runtime.sendMessage({
      type: "alt-click",
      href: link.href,
      isTrusted: event.isTrusted,
    });
  },
  true,
);
