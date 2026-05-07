# LinkedIn Engagement Filter

A local-only Chrome Manifest V3 extension that blurs likely engagement-farming posts on LinkedIn.

## Install Unpacked In Chrome

This extension is not packaged in the Chrome Web Store yet. Install it locally as an unpacked extension:

### From A Git Clone

```sh
git clone https://github.com/YOUR_USERNAME/linkedin-engagement-filter.git
cd linkedin-engagement-filter
```

Then load it in Chrome:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Select **Load unpacked**.
4. Choose the cloned `linkedin-engagement-filter` folder.
5. Open or refresh LinkedIn.

### From A ZIP Download

1. Download the repository ZIP from GitHub.
2. Unzip it.
3. Open `chrome://extensions`.
4. Enable Developer mode.
5. Select **Load unpacked**.
6. Choose the unzipped repository folder, not an individual file inside it.
7. Open or refresh LinkedIn.

### Confirm It Is Working

1. Visit `https://www.linkedin.com/feed/`.
2. Click the extension icon.
3. Confirm the popup says it is active on the LinkedIn page.
4. Scroll the feed. Likely engagement-farming posts are blurred with an `Engagement farming? Show` button.

## MVP Behavior

- Runs only on matching LinkedIn pages.
- Scores posts locally with rule-based detection.
- Blurs likely engagement-farming posts without changing feed layout height.
- Adds an `Engagement farming? Show` control to reveal false positives.
- Stores only `enabled` and `strictness` settings in `chrome.storage.sync`.
- Makes no network requests and sends no post content anywhere.

## Development

Run detector tests:

```sh
npm test
```
