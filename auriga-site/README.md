# Auriga landing page fixture

A self-contained static landing page for Auriga, a terminal coding agent, plus small `hello.html` and `ui-review.html` fixtures.

This directory is a static landing page fixture used for end-to-end tests. It has no build step and no external assets; open `index.html` directly in a browser.

## T0-M7 UI scenario

`ui-review.html` intentionally contains a clipped primary button (`data-testid="primary-action"`). The test card asks Auriga to fix the button while preserving the stable anchor. `scripts/check-ui-review.mjs` is the deterministic acceptance check and initially fails until the defect is fixed.

Run the fixture locally:

```bash
python3 -m http.server 8811 --bind 127.0.0.1
# open http://127.0.0.1:8811/auriga-site/ui-review.html
```

## Retention

This is a registered test repository, not a product repository. Keep generated test cards, screenshots, logs and worktree archives; do not delete them during the test window.
