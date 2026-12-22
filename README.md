# claude-skills

A small collection of reusable [Claude Code](https://claude.com/claude-code) skills and prompt patterns. Everything here is generic — no company-internal names, data, or configuration.

## Skills

Drop a skill file into `~/.claude/skills/` (or a project's `.claude/skills/`) to use it.

### Office file I/O
Generic readers and writers built on `python-docx`, `python-pptx`, and `openpyxl`. No external references.

- [`read-docx.md`](skills/read-docx.md) — extract text and tables from a `.docx`
- [`read-pptx.md`](skills/read-pptx.md) — extract slide text and notes from a `.pptx`
- [`read-xlsx.md`](skills/read-xlsx.md) — extract sheet data from an `.xlsx`
- [`write-docx.md`](skills/write-docx.md) — markdown → `.docx`
- [`write-pptx.md`](skills/write-pptx.md) — simple `SLIDE:`-delimited text → `.pptx`

Requires: `pip install python-docx python-pptx openpyxl`

### build-presentation
[`skills/build-presentation/SKILL.md`](skills/build-presentation/SKILL.md) — a discipline for producing polished, on-brand PPTX decks: load a real template (never blank), extract and use only the template's theme colors + font, size fonts for the actual slide dimensions, design each slide for its message (with mocks/diagrams), kill baked-in background junk, and **render-and-inspect every slide** before calling it done. Bring your own templates.

### build-ui-prototype
[`skills/build-ui-prototype/SKILL.md`](skills/build-ui-prototype/SKILL.md) — a discipline for UI prototypes that match a real shipping product: build on the product's actual design-system stylesheet (never an approximation), restore the theme/token layer CDN builds omit, inline the icon sprite, use only real production labels, **verify against the product's source**, and check the render before handoff. Fill in a short per-product config block once. Includes **Comment Pins** ([`comment-pins.js`](skills/build-ui-prototype/references/comment-pins.js)), a dependency-free drop-in script that lets reviewers click anywhere on a prototype and leave a pinned comment (localStorage by default, optional shared API).

### browser-ui-testing
[`skills/browser-ui-testing/`](skills/browser-ui-testing/SKILL.md) — test an in-product AI assistant and canvas-rendered charts in your real, signed-in browser on macOS, without Playwright or screenshots. AppleScript + JS drive any Chromium browser, helpers walk shadow DOM and same-origin iframes, charts are exported from `<canvas>` to PNG, and a config-driven chat driver (`chat.py`) runs prompt batches with clean history per prompt. Pairs the UI run with an API run and a ground-truth query.

## Patterns

- [`patterns/llm-wiki-pattern.md`](patterns/llm-wiki-pattern.md) — a convention for having your assistant act as a wiki maintainer: raw sources → LLM-maintained wiki pages → schema, with ingest / query / lint operations. Paste the relevant parts into your `CLAUDE.md`.

## License

MIT (see [LICENSE](LICENSE)).
