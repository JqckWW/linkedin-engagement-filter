const assert = require("node:assert/strict");
const test = require("node:test");
const {
  detectEngagementFarming,
  normalizeText
} = require("../src/detector");

test("normalizes whitespace and smart quotes", () => {
  assert.equal(normalizeText("Comment   “GUIDE”\n and I’ll send it"), "Comment \"GUIDE\" and I'll send it");
});

test("matches classic comment-for-resource post", () => {
  const result = detectEngagementFarming("Comment GUIDE and I'll send you the full PDF resource.", "medium");
  assert.equal(result.matched, true);
  assert.ok(result.score >= 7);
});

test("matches drop keyword and DM pattern", () => {
  const result = detectEngagementFarming("Drop 'template' below and I will DM you the Notion checklist.", "medium");
  assert.equal(result.matched, true);
});

test("does not match ordinary posts with one weak keyword", () => {
  const result = detectEngagementFarming("I wrote a guide about hiring. Curious what people think in the comments.", "medium");
  assert.equal(result.matched, false);
});

test("does not match posts that mention sharing without asking for engagement", () => {
  const result = detectEngagementFarming("I will share the PDF after the webinar with everyone who registered.", "medium");
  assert.equal(result.matched, false);
});

test("strictness changes borderline result", () => {
  const text = "Comment below and I will send it to you.";
  assert.equal(detectEngagementFarming(text, "low").matched, true);
  assert.equal(detectEngagementFarming(text, "high").matched, false);
});
