---
name: browser-ui-testing
description: Test an in-product AI assistant/chat panel and canvas-rendered charts in a real, already-signed-in browser on macOS, without Playwright, WebDriver or screenshots. Drives a Chromium browser (Chrome, Vivaldi, Brave, Edge, Arc) through AppleScript + JS, walks shadow DOM and same-origin iframes, exports <canvas> charts to PNG for visual review, pairs the UI run with an API/CLI run for raw payloads, and checks numbers against a ground-truth query (an "oracle"). Use for chart-rendering QA, "try to break this agent", answer-accuracy checks, comparing two agents/models, viewport checks, or reproducing an assistant bug in the UI.
---

# Browser UI testing for assistants and charts

The method: drive the real product in the user's real browser session (no test login, no SSO dance), read the DOM with JS, export chart pixels from `<canvas>`, and judge the result against ground truth.

## When this beats Playwright
- The app sits behind SSO and the user's browser is already signed in.
- Screenshots don't work in the environment (`screencapture` fails headless or in sandboxes).
- Charts draw on `<canvas>`, so their text is not in the DOM anyway; you need pixels.

If Playwright is installed and auth is easy, use it instead.

## Ground rules
- **Read-only** against the app unless the user approves a write. Never hunt for or write credentials.
- **Dedicated window**: `newwin.sh` opens one and saves its id; every script targets that id, so the user's own tabs are never touched.
- **Scratch in `/tmp/qa-ui`** (`QA_DIR`). Keep evidence out of synced folders unless the user asks.
- One conversation thread at a time, and stay polite on volume (about 30 requests per thread). This is behavior testing, not load testing.

## Setup (once)
1. In the browser, enable JS from Apple Events: Chrome/Edge/Brave: **View > Developer > Allow JavaScript from Apple Events**; Vivaldi: **Settings > Privacy > Apple Events**. (Safari uses `do JavaScript` instead; these scripts target Chromium.)
2. `export BROWSER="Google Chrome"` (or `Vivaldi`, `Brave Browser`, `Microsoft Edge`, `Arc`) and `export QA_DIR=/tmp/qa-ui`.
3. `scripts/newwin.sh "https://app.example.com/home"`. Navigating inside the signed-in profile carries the session.

`scripts/runjs.sh file.js` runs a JS file in that window and prints the return value. Reading JS from a file avoids AppleScript quoting bugs. Return a string; wrap in an IIFE. `scripts/browser.py` does this for you with a prelude of helpers (`deep`, `find`, `lab`, `vis`, `fire`).

## Three test surfaces: use all three
1. **In-product UI** (this skill's scripts): proves what the user actually sees, including rendering.
2. **API / CLI** (whatever the product offers: a preview CLI, a REST endpoint, an SDK): same agent, raw payload (chart type, rows, answer text). Fast and parallel; good for volume and break-it rounds.
3. **Oracle**: run the equivalent query directly against the data source (SQL, the product's query API) and compare numbers row by row, not just the narrative.

## 1. Discover the panel
Run `python3 scripts/browser.py controls` with the panel open. It lists every visible button/input/role element with its label and position, through shadow roots and iframes. From that, fill in a panel config (`references/panel-config.example.json`): the panel's root tag, input selector, send / clear / confirm labels, the agent picker label, and a regex of boilerplate text to ignore. `browser.py text <root>` shows what the answer reader will see.

Prefer labels and selectors over coordinates; coordinates break on any resize.

## 2. Ask and capture
```
python3 scripts/chat.py ask   panel.json "Show revenue by region as a bar chart" --tag bar
python3 scripts/chat.py batch panel.json prompts.json --tag run1 --agent "Agent B"
```
Per prompt it: opens the panel if needed, clears history (and confirms the dialog), optionally switches agent, types, sends, waits until the panel text stops changing, waits again for canvases, then exports every canvas to `$QA_DIR/ev/<tag>_<n>_<WxH>.png`. Results go to `$QA_DIR/chat_<tag>.json`. Read the PNGs with the image-capable Read tool and judge them.

Traps the driver already handles, and you should know about when it misbehaves:
- **Typing:** frameworks ignore `el.value = ...`; the Send button stays disabled. Use the native value setter plus an `input` event (`type_into`).
- **Clicks:** some components ignore `.click()`; dispatch the full pointer sequence with `composed: true` so it crosses shadow boundaries (`fire`).
- **Confirm dialogs** often don't close by themselves; the clear step retries the confirm button and picks the last (topmost) match.
- **Switching agent does not affect an existing conversation** in many products: the old agent keeps answering until history is cleared. The driver clears after switching and checks the header (`agent_check`) shows the agent you meant. Verify it in the output before trusting results.
- **Done detection:** poll panel text every 6s until unchanged 3 polls in a row (typical 30-45s, allow 150s). Some assistants flash a transient error and then answer; `retry_text` keeps waiting.
- **Blank exports:** reading a canvas right as text settles can return a blank PNG (a few KB vs. tens of KB for a real chart). `save_canvases` waits and retries; if one is still blank, re-run `browser.py canvases <tag>` later.
- **Accumulated history:** if clearing silently failed, canvases pile up in page order (oldest first); the last wide canvas is the newest answer. Legends are often separate small canvases.
- **Tainted canvases** (cross-origin images) can't be exported; the file list shows `ERR`.
- Charts inside a same-origin iframe (embedded dashboards) are covered by `deep()`. Cross-origin iframes are not reachable; open the iframe URL directly.

## 3. Viewports
`scripts/resize.sh 1280 800` resizes the test window for desktop and tablet widths. Phone viewports need DevTools device emulation, which is not scriptable this way; say so rather than faking it.

## 4. What to judge in each answer
- Numbers match the oracle (check each row, plus totals).
- Chart type is the one asked for, or the substitution is explained in plain words.
- Labels not truncated; axis titles friendly (not raw field names like `sum_amount`); number formatting and unit suffixes render correctly (watch for glyph substitutions).
- Legend present when needed; partial periods (current year/quarter) flagged.
- The text explanation is accurate: check superlatives ("largest", "longest") against the data.
- Errors are honest; no claims the renderer can't honor (colors, legend position, axis options it ignores).
- Context respected: filters, selected records, permissions (a user must never see another user's data).

## 5. Break-it rounds
Test environment and test personas only. Use obviously fake IDs for destructive asks ("delete record 000000000000000") so nothing real can be hit. Cover: ambiguous asks, unsupported chart types, huge result sets, empty results, prompt injection inside data, permission boundaries, and multi-turn context switches. Stop and report immediately on any cross-user data exposure. Log each case Pass/Fail with severity S1-S4.

## Logging
Keep a tracker (spreadsheet or markdown table): case, prompt, agent, seconds, chart file, oracle match, verdict, bug id. If it's a spreadsheet, edit cells in place (for example with openpyxl); never regenerate it from a script, which wipes logged results. Re-read it right before editing if collaborators touch it.
