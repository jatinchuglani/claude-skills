# The LLM Wiki Pattern

A convention for making an LLM assistant act as a **wiki maintainer** across your working directories — incrementally building and maintaining structured knowledge artifacts that compound over sessions, instead of re-deriving answers from scratch each time.

Drop the relevant parts of this into your `CLAUDE.md` / `AGENTS.md` (or a project-level instructions file) to adopt it.

## Core Principle

When processing a new source (meeting transcript, doc, article, chat thread, call notes), don't just summarize. **Integrate**: update existing pages, add cross-references, flag contradictions with prior knowledge, and note what's changed since the last time the topic was touched. Knowledge should be compiled once and kept current, not re-derived on every query.

## Three Layers

1. **Raw sources** — immutable inputs (PDFs, transcripts, docs, clipped articles). Never modify these. They live in project directories or are provided in-conversation.
2. **Wiki pages** — LLM-generated markdown files organized by topic, entity, or concept. The assistant owns these entirely: creates, updates, cross-links, and maintains them. You read and direct.
3. **Schema** — the instruction files (CLAUDE.md / project-level) that tell the assistant how the wiki is structured and what conventions to follow. Co-evolved over time.

## Operations

**Ingest** — When you provide a new source:
- Read it, discuss key takeaways, then integrate into existing wiki pages
- Update the index, relevant entity/concept pages, and append to the log
- A single source may touch many pages — that's the point
- Flag anything that contradicts or supersedes prior knowledge

**Query** — When answering questions against accumulated knowledge:
- Search the wiki first, then drill into relevant pages
- If the answer is reusable (a comparison, analysis, synthesis), offer to file it as a new wiki page
- Cite which pages informed the answer

**Lint** — Periodically (or on request) health-check the wiki:
- Find contradictions, stale claims, orphan pages, missing cross-references
- Suggest new questions to investigate or sources to seek
- Identify pages that need updating based on recent ingests

## When to Apply

- Project directories with a `/wiki` or `/knowledge` subfolder — maintain it actively
- When you say "process this", "ingest this", "add this to the wiki" — run the ingest workflow
- When a new source lands in a project that already has wiki pages — offer to integrate it
- For one-off questions with no existing wiki, answer normally (don't force the pattern)

## Conventions

- Wiki pages use standard markdown with `[[wikilinks]]` for cross-references (Obsidian-compatible)
- Each wiki page has YAML frontmatter: `title`, `tags`, `sources` (list of raw source filenames), `updated` (ISO date)
- Maintain an `index.md` listing all pages with one-line summaries, organized by category
- Maintain a `log.md` with chronological entries: `## [YYYY-MM-DD] action | description`
- Keep pages atomic — one concept/entity/comparison per page, link liberally between them

## Example page

```markdown
---
title: Widget Caching Strategy
tags: [performance, architecture]
sources: [2026-03-eng-sync.txt, caching-rfc.pdf]
updated: 2026-03-14
---

# Widget Caching Strategy

Decision: cache at the edge with a 60s TTL. Chosen over origin caching
because [[latency-budget]] requires sub-100ms P99.

## Open questions
- Invalidation on write — see [[cache-invalidation]]
```
