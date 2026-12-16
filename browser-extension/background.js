async function configureSidePanel() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (error) {
    console.error("Could not configure the Kaal side panel:", error);
  }
}

chrome.runtime.onInstalled.addListener(configureSidePanel);

chrome.runtime.onStartup.addListener(configureSidePanel);
