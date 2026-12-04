// Clicking the toolbar icon opens the side panel (no popup is defined).
// The property is openPanelOnActionClick, not openPanelOnActionIconClick.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err: unknown) => {
  console.error("Failed to set side panel behavior", err);
});
