const DEFAULT_SETTINGS = {
  enabled: true,
  strictness: "medium"
};

const enabledInput = document.querySelector("#enabled");
const strictnessInput = document.querySelector("#strictness");
const statusEl = document.querySelector("#status");
const scannedEl = document.querySelector("#scanned");
const blurredEl = document.querySelector("#blurred");

let activeTabId = null;

function getStorage(keys) {
  return new Promise((resolve) => {
    chrome.storage.sync.get(keys, (value) => resolve(value || {}));
  });
}

function setStorage(value) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(value, resolve);
  });
}

function queryActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab || null));
  });
}

function sendMessage(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }

      resolve(response || null);
    });
  });
}

function isLinkedInTab(tab) {
  return Boolean(tab?.url && /^https:\/\/www\.linkedin\.com\//.test(tab.url));
}

function renderStats(stats) {
  scannedEl.textContent = String(stats?.scanned ?? 0);
  blurredEl.textContent = String(stats?.blurred ?? 0);
}

async function saveSettings() {
  const nextSettings = {
    enabled: enabledInput.checked,
    strictness: strictnessInput.value
  };

  await setStorage(nextSettings);

  if (activeTabId) {
    await sendMessage(activeTabId, {
      type: "LEEF_UPDATE_SETTINGS",
      settings: nextSettings
    });
  }
}

async function init() {
  const stored = await getStorage(DEFAULT_SETTINGS);
  const settings = {
    enabled: stored.enabled ?? DEFAULT_SETTINGS.enabled,
    strictness: stored.strictness || DEFAULT_SETTINGS.strictness
  };

  enabledInput.checked = settings.enabled;
  strictnessInput.value = settings.strictness;

  const tab = await queryActiveTab();
  if (!isLinkedInTab(tab)) {
    statusEl.textContent = "Open LinkedIn to see page stats";
    renderStats(null);
    return;
  }

  activeTabId = tab.id;
  const response = await sendMessage(activeTabId, { type: "LEEF_GET_STATS" });
  statusEl.textContent = response ? "Active on this LinkedIn page" : "Refresh LinkedIn to activate";
  renderStats(response?.stats);
}

enabledInput.addEventListener("change", saveSettings);
strictnessInput.addEventListener("change", saveSettings);

init();
