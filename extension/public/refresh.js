// Shown by the toolbar icon on job-site tabs that were open before FitLetter was installed or updated.
// The tab is looked up first: the side panel opens only straight from a click.
chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  document.getElementById("refresh").addEventListener("click", async () => {
    await chrome.storage.session.set({ [`floatingOpen:${tab.id}`]: true }); // OPEN in src/lib/floating.ts
    await chrome.tabs.reload(tab.id);
    window.close();
  });
  document.getElementById("side").addEventListener("click", async () => {
    await chrome.sidePanel.open({ windowId: tab.windowId });
    window.close();
  });
});
