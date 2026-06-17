// Background service worker (Manifest V3)
// Opens a welcome page right after the extension is installed.

const WELCOME_URL = "https://fulhar.com";

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({ url: WELCOME_URL });
  }
});
