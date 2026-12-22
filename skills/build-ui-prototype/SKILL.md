---
name: build-ui-prototype
description: Build a UI prototype or mockup that visually matches a real, shipping product, so reviewers react to the idea and not to mismatched chrome. Use whenever mocking up, prototyping, or coding a screen, flow, or dashboard for an existing product with a design system. Builds on the real design-system stylesheet (no approximations), uses real production labels, verifies against the product's source, and checks the render before handoff.
---

# Build UI Prototype

Build a prototype that is correct by construction (the real design system, not an approximation), then verified against the product before anyone sees it. The goal: engineering and design react to the concept, not to fonts, spacing and colors that are almost right. "Almost right" reads as wrong.

## Fill in once per product

Keep these answers at the top of the prototype folder (or in your own copy of this skill). Everything below refers to them.

```
Design system:     <name>
Pinned version:    <exact version, never "latest">
Stylesheet URL:    <CDN or local path>
Token/theme layer: <CSS custom-property file the base stylesheet omits, if any>
Icon source:       <sprite or icon package>
Source of truth:   <repo + path for the real UI code>
Surfaces:          <each app surface and its header/shell, e.g. admin = white, studio = dark>
Canonical spec:    <PRD or design doc, if one exists>
```

If a field is unknown, find it (read the product's `package.json` and lockfile) before building.

## Pick a track

- **Track A, single file.** One standalone HTML file: design-system stylesheet, inlined icon sprite, a small script for behavior. Replicate the rendered DOM by hand. Best for one screen or a quick concept. This is the default.
- **Track B, scaffolded.** Start from the design system's starter kit so real components render real markup and icons resolve through the build. Best for multi-screen flows or anything a customer or exec will click through.

One screen, one reviewer: Track A. Something that will be clicked through in a review meeting: Track B.

## Step 0: Scope

Confirm in one line each:
- **Screen and feature.** What is being shown and why.
- **Surface.** Which shell and header the screen lives in. This is the most-missed decision; the wrong header makes the whole prototype look foreign.
- **Spec.** If a spec exists, anchor labels, columns, states and flow to it first. If unsure whether one exists, ask.

## Step 1: Build on the real design system

Non-negotiables:

1. **The product's own stylesheet is the only stylesheet.** Pinned exact version. Never a utility framework plus hand-picked hex values; that can only ever approximate.
2. **Restore the theme layer.** CDN builds of a design system often omit the token layer the live app applies (radius, density, color hooks). Compare a button in your prototype to the live app. If shapes differ, load the missing tokens. A single missing radius token is enough to make every control look wrong.
3. **Script is behavior only.** All appearance comes from design-system classes. No inline `style` for visuals.
4. **Inline the icon sprite** as same-document `<symbol>` elements and reference them locally. Cross-origin `<use>` of a CDN sprite renders blank icons because of same-origin policy. Check each icon name exists; icon sets have gaps and near-duplicates.
5. **Real production labels only.** Never invent button, column or field text. Invented text is the first thing engineering notices.
6. **Use the spacing scale.** Spacing classes or tokens, never arbitrary pixels.
7. **No hand-picked hex** for surfaces, borders or status. Use classes or tokens.

Replicate the **rendered DOM** that the product's components emit, not the framework shorthand in their source templates. A standalone HTML file cannot use framework tags, so match what the browser paints.

Component rule of thumb: look at how the real product builds the page header, cards, tables, modals and forms before reaching for the design system's generic version. Products often use a variant, not the textbook component.

## Step 2: Verify against source

Run this as a subagent so the verbose code reading stays out of the main context.

1. Identify the real components behind each part of the prototype.
2. Read their templates and styles from the source of truth.
3. Diff the prototype on: tokens and colors, spacing scale, component structure, labels and strings, and column sets (inventing columns the real screen lacks is the common miss).
4. Fix every mismatch, then report what was wrong and what you changed.

Two repos or two modules often own different screens. Verify against the one that owns the screen you built, not a neighbor.

If source access is unavailable, open the live product side by side and run `references/VERIFY_CHECKLIST.md` (header chrome, control shapes, icon rendering, table density, empty states, label wording).

## Step 3: Verify it renders

Open the prototype and confirm:
- Zero console errors.
- Controls look right (shapes, icons visible, not blank).
- Layout holds at a narrow and a wide viewport.
- Every state the review needs is reachable: empty, loading, error, populated.

Take a screenshot and look at it. Then hand off with a short note: what you built, what the verification pass corrected, and what is deliberately fake.

## Step 4: Share safely

- Strip anything confidential from the data and copy (customer names, internal metrics, roadmap dates). Use plausible fake data.
- Host only where your organization allows prototypes to live.
- State plainly that it is a prototype with mock data.

## Step 5: Add Comment Pins for review (default on for anything shared)

Any prototype that goes to reviewers gets **Comment Pins**, so feedback lands on the exact screen and spot instead of scattered across chat threads. Skip it only for a prototype you present live yourself, or if the user says no.

**How:** inline `references/comment-pins.js` in a `<script>` at the end of `<body>` (Track A), or copy it to `public/` and load it from `index.html` (Track B). It has no dependencies and styles itself; override its CSS variables (`--cpins-accent`, `--cpins-font`, ...) to match the design system. It adds a **Comment mode** toggle and a **Comments (N open)** panel at the bottom left. A reviewer clicks a spot and enters a name and note; the pin records screen, x/y, the element clicked, name, text and status (open, resolved or archived; nothing is hard-deleted).

**Screen id.** Pins are grouped per screen, so multi-screen prototypes need `data-screen="setup-step-2"` on each screen's root, or `window.COMMENT_PINS = { project: "...", screen: () => state.screen }` set before the script. Otherwise the id falls back to file name plus URL hash. Always set `project` to a stable slug so pins from different prototypes don't mix.

**Storage: pick the smallest that works.**
1. **Default: localStorage.** No server, but each reviewer's pins stay in their own browser. Tell reviewers to use **Copy all as text** (paste into the review thread) or **Export JSON** when done.
2. **Shared store: set `api`.** Routes: `POST {api}/comments`, `GET {api}/comments?project=`, `PUT {api}/comments/:id/resolve|reopen`, `DELETE {api}/comments/:id` (status changes send `Authorization: Bearer <admin token>`). The script tolerates a slow-waking server (35s timeout), keeps unsaved pins on screen (orange) and in localStorage, and distinguishes "server unreachable" from "no comments yet". Building a backend is the user's call; ask first.

**Rules:**
- Pins are review chrome: exempt from the production-label rule and the Step 2 diff. Load with `?comments=off` for clean screenshots and for the verification pass.
- Never seed comments with confidential data if the prototype is hosted somewhere broadly visible.
- In Step 3, also check comment mode: post a pin, refresh, confirm it persists.

## Maintenance

Re-verify at each product release: design-system version, CDN URL, and any component restructure. If the version moves, update the config block and re-run the verification pass on your reference prototype.
