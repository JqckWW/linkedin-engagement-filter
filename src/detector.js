(function attachDetector(root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.LinkedInEngagementDetector = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function createDetector() {
  const DEFAULT_STRICTNESS = "medium";

  const THRESHOLDS = {
    low: 5,
    medium: 7,
    high: 12
  };

  const RESOURCE_WORDS = [
    "resource",
    "template",
    "guide",
    "checklist",
    "pdf",
    "doc",
    "document",
    "notion",
    "workbook",
    "worksheet",
    "playbook",
    "framework",
    "prompt",
    "prompts",
    "spreadsheet",
    "sheet",
    "swipe file",
    "cheat sheet",
    "case study",
    "deck"
  ];

  const INTERACTION_RE = /\b(comment|reply|drop|type|write|respond|say|leave)\b/i;
  const DELIVERY_RE = /\b(i'?ll|i will|we'?ll|we will|will|can|happy to|let me)\s+(send|share|dm|message|forward|give|grant|deliver|get|provide)\b/i;
  const DM_RE = /\b(dm|message|inbox)\s+(me|you|them)|\b(send|share)\s+(it|this|them|one)\s+(to|with)\s+you\b/i;
  const GATE_RE = /\b(comment|reply|drop|type|write|say|leave)\s+(below|["'`][^"'`]{1,40}["'`]|[A-Z0-9][A-Z0-9_-]{1,24})\b/i;
  const COMMENT_FOR_RE = /\b(comment|reply|drop)\b.{0,80}\b(to get|for|and i'?ll|and i will|and we'?ll|and we will|so i can send|so we can send)\b/i;
  const TRIGGER_WORD_RE = /\b(comment|reply|drop|type|write|say)\b.{0,60}(["'`][^"'`]{2,40}["'`]|#[a-z0-9_-]+)\b/i;
  const LINKEDIN_CTA_RE = /\bboost|algorithm|engagement|visibility|reach\b/i;

  function normalizeText(text) {
    return String(text || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[“”]/g, "\"")
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasResourceWord(text) {
    const lower = text.toLowerCase();
    return RESOURCE_WORDS.some((word) => {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`\\b${escaped}\\b`, "i").test(lower);
    });
  }

  function detectEngagementFarming(input, strictness = DEFAULT_STRICTNESS) {
    const normalized = normalizeText(input);
    const reasons = [];
    const groups = new Set();
    let score = 0;

    function add(points, reason, group) {
      score += points;
      reasons.push(reason);
      if (group) groups.add(group);
    }

    if (!normalized) {
      return { matched: false, score: 0, reasons: [] };
    }

    if (INTERACTION_RE.test(normalized)) {
      add(2, "asks for a comment/reply/action", "interaction");
    }

    if (DELIVERY_RE.test(normalized) || DM_RE.test(normalized)) {
      add(3, "offers to send/share/DM something", "delivery");
    }

    if (hasResourceWord(normalized)) {
      add(2, "mentions a resource-style item", "resource");
    }

    if (GATE_RE.test(normalized)) {
      add(3, "uses a gated comment trigger", "trigger");
    }

    if (COMMENT_FOR_RE.test(normalized)) {
      add(3, "links commenting with receiving something", "exchange");
    }

    if (TRIGGER_WORD_RE.test(normalized)) {
      add(2, "asks for a specific trigger word", "trigger");
    }

    if (LINKEDIN_CTA_RE.test(normalized) && groups.has("interaction")) {
      add(1, "mentions engagement or reach alongside commenting", "engagement");
    }

    const threshold = THRESHOLDS[strictness] || THRESHOLDS[DEFAULT_STRICTNESS];
    const hasCoreExchange =
      groups.has("interaction") &&
      groups.has("delivery") &&
      (groups.has("resource") || groups.has("trigger") || groups.has("exchange"));

    return {
      matched: hasCoreExchange && score >= threshold,
      score,
      reasons
    };
  }

  return {
    DEFAULT_STRICTNESS,
    THRESHOLDS,
    normalizeText,
    detectEngagementFarming
  };
});
