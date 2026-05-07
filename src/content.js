(function runLinkedInEngagementFilter() {
  const detector = globalThis.LinkedInEngagementDetector;

  if (!detector || !globalThis.chrome?.storage) {
    return;
  }

  const PROCESSED_ATTR = "data-leef-processed";
  const FILTERED_CLASS = "leef-filtered";
  const OVERLAY_CLASS = "leef-overlay";
  const SHOW_BUTTON_CLASS = "leef-show-button";
  const DEFAULT_SETTINGS = {
    enabled: true,
    strictness: detector.DEFAULT_STRICTNESS
  };

  let settings = { ...DEFAULT_SETTINGS };
  let observer = null;
  let scanTimer = null;
  const revealedPosts = new WeakSet();
  const stats = {
    scanned: 0,
    blurred: 0
  };

  function getChromeStorage(area, keys) {
    return new Promise((resolve) => {
      area.get(keys, (value) => resolve(value || {}));
    });
  }

  function setChromeStorage(area, value) {
    return new Promise((resolve) => {
      area.set(value, resolve);
    });
  }

  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
  }

  function findPostRoot(element) {
    if (!(element instanceof Element)) {
      return null;
    }

    return element.closest(
      [
        "div[data-urn^='urn:li:activity']",
        "div[data-id^='urn:li:activity']",
        "div[data-activity-urn]",
        "article",
        "div.feed-shared-update-v2",
        "div.update-components-actor"
      ].join(",")
    );
  }

  function looksLikePost(element) {
    if (!(element instanceof HTMLElement) || !isVisible(element)) {
      return false;
    }

    const root = findPostRoot(element) || element;
    const text = root.innerText || "";
    if (text.length < 40 || text.length > 8000) {
      return false;
    }

    const hasLinkedInActivity =
      root.matches("article, div.feed-shared-update-v2") ||
      root.hasAttribute("data-urn") ||
      root.hasAttribute("data-id") ||
      root.hasAttribute("data-activity-urn") ||
      Boolean(root.querySelector("[data-test-id*='feed'], .update-components-text, .feed-shared-update-v2"));

    return hasLinkedInActivity;
  }

  function collectCandidatePosts() {
    const selectors = [
      "div[data-urn^='urn:li:activity']",
      "div[data-id^='urn:li:activity']",
      "div[data-activity-urn]",
      "article",
      "div.feed-shared-update-v2"
    ];

    const candidates = new Set();
    document.querySelectorAll(selectors.join(",")).forEach((element) => {
      const post = findPostRoot(element) || element;
      if (looksLikePost(post)) {
        candidates.add(post);
      }
    });

    return [...candidates];
  }

  function removeFilter(post) {
    post.classList.remove(FILTERED_CLASS);
    post.querySelectorAll(`:scope > .${OVERLAY_CLASS}`).forEach((overlay) => overlay.remove());
  }

  function revealPost(post) {
    revealedPosts.add(post);
    removeFilter(post);
  }

  function applyFilter(post) {
    if (revealedPosts.has(post) || post.classList.contains(FILTERED_CLASS)) {
      return;
    }

    const overlay = document.createElement("div");
    overlay.className = OVERLAY_CLASS;
    overlay.textContent = "Engagement farming?";

    const showButton = document.createElement("button");
    showButton.type = "button";
    showButton.className = SHOW_BUTTON_CLASS;
    showButton.textContent = "Show";
    showButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      revealPost(post);
    });

    overlay.appendChild(showButton);
    post.classList.add(FILTERED_CLASS);
    post.appendChild(overlay);
    stats.blurred += 1;
  }

  function processPost(post) {
    if (!(post instanceof HTMLElement) || post.getAttribute(PROCESSED_ATTR) === "true") {
      return;
    }

    post.setAttribute(PROCESSED_ATTR, "true");
    stats.scanned += 1;

    if (!settings.enabled || revealedPosts.has(post)) {
      removeFilter(post);
      return;
    }

    const result = detector.detectEngagementFarming(post.innerText || "", settings.strictness);
    if (result.matched) {
      post.dataset.leefScore = String(result.score);
      applyFilter(post);
    } else {
      removeFilter(post);
      delete post.dataset.leefScore;
    }
  }

  function resetProcessedState() {
    document.querySelectorAll(`[${PROCESSED_ATTR}='true']`).forEach((post) => {
      post.removeAttribute(PROCESSED_ATTR);
      if (!settings.enabled) {
        removeFilter(post);
      }
    });
  }

  function scan() {
    collectCandidatePosts().forEach(processPost);
  }

  function scheduleScan() {
    if (scanTimer) {
      return;
    }

    scanTimer = window.setTimeout(() => {
      scanTimer = null;
      scan();
    }, 250);
  }

  function startObserver() {
    if (observer) {
      observer.disconnect();
    }

    observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  async function loadSettings() {
    const stored = await getChromeStorage(chrome.storage.sync, DEFAULT_SETTINGS);
    settings = {
      enabled: stored.enabled ?? DEFAULT_SETTINGS.enabled,
      strictness: stored.strictness || DEFAULT_SETTINGS.strictness
    };
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") {
      return;
    }

    if (changes.enabled) {
      settings.enabled = changes.enabled.newValue;
    }

    if (changes.strictness) {
      settings.strictness = changes.strictness.newValue;
    }

    resetProcessedState();
    scheduleScan();
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "LEEF_GET_STATS") {
      sendResponse({ stats, settings });
      return true;
    }

    if (message?.type === "LEEF_UPDATE_SETTINGS") {
      settings = { ...settings, ...message.settings };
      setChromeStorage(chrome.storage.sync, settings).then(() => {
        resetProcessedState();
        scheduleScan();
        sendResponse({ ok: true, settings });
      });
      return true;
    }

    return false;
  });

  loadSettings().then(() => {
    scan();
    startObserver();
  });
})();
