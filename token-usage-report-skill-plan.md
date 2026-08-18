# Token Usage Report Skill — Plan

## Overview

Create a Bob skill called **`token-usage-report`** that, when invoked, analyses the current
conversation's token consumption, detects the type of development task being performed, compares
actual usage against a curated benchmark library (traditional manual effort), and delivers two
outputs:

1. A concise **Markdown summary** inline in chat.
2. A rich **HTML artifact** with a full breakdown, charts, and efficiency score.

The skill is authored **once** and published to **two locations**:
- `~/.bob/skills/token-usage-report/` — global install for immediate personal use.
- `.bob/skills/token-usage-report/` in this workspace — committed to git so any teammate who
  clones the repo gets the skill automatically (project-level takes precedence over global when
  both exist).

Each location contains the same three files:
- `SKILL.md` — skill instructions + HTML template.
- `benchmarks.json` — the predefined task-type benchmark library.
- `generate-report.js` — a Node.js script that computes savings/efficiency figures.
- `README.md` — Node.js prerequisite note + manual test commands for new team members.

---

## Sub-Tasks

---

### Sub-Task 1 — Benchmark Library (`benchmarks.json`)

**Intent**  
Define the reference dataset that makes the "efficiency vs. traditional approach" comparison
possible. Without this, the report has no baseline to measure against.

**Expected Outcomes**  
- A `benchmarks.json` file exists at `~/.bob/skills/token-usage-report/benchmarks.json`.
- The file contains entries covering both AEM-specific and generic development tasks.
- Each entry has: `id`, `label`, `keywords` (for auto-detection), `traditionalTokenEstimate`
  (estimated tokens a developer would spend researching/writing the same work manually),
  `traditionalTimeMinutes`, and `description`.

**Todo List**  
1. Define AEM-specific tasks: `create-aem-component`, `create-aem-page-template`,
   `create-aem-dialog`, `create-sling-model`, `create-osgi-config`, `write-aem-unit-test`.
2. Define generic development tasks: `create-rest-api-endpoint`, `write-unit-tests`,
   `refactor-code`, `code-review`, `debug-issue`, `write-documentation`, `create-ci-pipeline`,
   `database-schema-design`.
3. For each entry, assign realistic `traditionalTokenEstimate` values based on the rough volume of
   research, copy-pasting, Stack Overflow browsing, and writing a developer would do without AI.
4. Write the `keywords` arrays so auto-detection in Sub-Task 3 can perform simple keyword matching
   against conversation text.

**Relevant Context**  
- This file is purely static JSON — no code, no imports.
- The keyword lists should be specific enough to avoid false positives (e.g. `["aem component",
  "htl", "sightly", "clientlib"]` for AEM component creation).

**Status** — `[ ] pending`

---

### Sub-Task 2 — Report Generator Script (`generate-report.js`)

**Intent**  
Encapsulate all data-crunching logic in a deterministic Node.js script so Bob does not have to
reason through maths freeform. The script receives token figures and task type via CLI arguments,
reads `benchmarks.json`, and prints a single JSON object that the skill's HTML template will consume.

**Expected Outcomes**  
- A `generate-report.js` file exists at `~/.bob/skills/token-usage-report/generate-report.js`.
- Accepts CLI arguments: `--input-tokens`, `--output-tokens`, `--task-id` (from benchmark library;
  defaults to `"unknown"` if not matched), `--session-label` (optional free-text session name).
- Reads `benchmarks.json` from the same directory.
- Computes: `totalTokensUsed`, `traditionalTokenEstimate`, `tokenSavings`, `savingsPercent`,
  `efficiencyMultiplier` (traditional / actual), `bobcoinsEstimate` (tokens / 1000 as a rough unit).
- Outputs valid JSON to stdout; exits non-zero on error with a message to stderr.

**Relevant Context**  
- Uses only Node.js built-ins (`fs`, `path`, `process`) — no npm dependencies.
- The script is invoked by Bob via `execute_command` inside the skill workflow.

**Status** — `[ ] pending`

---

### Sub-Task 3 — Skill Instructions (`SKILL.md`)

**Intent**  
Write the procedural instructions Bob follows when the skill is activated. This is the skill's
"brain": it tells Bob how to extract token numbers from the conversation context, detect the task
type, run the generator script, and render both report formats.

**Expected Outcomes**  
- `~/.bob/skills/token-usage-report/SKILL.md` exists with valid frontmatter.
- `name: token-usage-report` and a clear auto-activation `description`.
- The body defines a numbered workflow:
  1. **Extract token figures** — read input/output token counts visible in the conversation
     context (from the context window breakdown Bob can see in the system context).
  2. **Detect task type** — scan the conversation history for keywords matching entries in
     `benchmarks.json`; pick the best match (or `"unknown"`).
  3. **Run the generator** — call `execute_command` with `generate-report.js` and the collected
     parameters; parse its JSON output.
  4. **Render Markdown summary** — print a brief table: tokens used, benchmark, savings %, multiplier.
  5. **Render HTML artifact** — use `create_html_artifact` to produce a styled, single-page report
     with a bar chart (actual vs. traditional), efficiency badge, and a per-category breakdown table.

**Relevant Context**  
- Skill file location: `~/.bob/skills/token-usage-report/SKILL.md`.
- Name regex requirement: `^[a-z0-9]+(-[a-z0-9]+)*$` — `token-usage-report` is valid.
- Bob tool used for charts: `create_html_artifact` (renders HTML inline in chat).
- Token figures come from Bob's own context window metadata visible to the model; the skill
  instructs Bob to read them from the active session.
- If task type cannot be detected, the report still renders with `"Unknown Task"` and no benchmark
  comparison row.

**Status** — `[ ] pending`

---

### Sub-Task 4 — HTML Report Template (inline in SKILL.md)

**Intent**  
Define the visual layout and styling of the HTML artifact so the report is readable, professional,
and informative without external dependencies.

**Expected Outcomes**  
- The HTML template described in `SKILL.md` includes:
  - A header with session label and timestamp.
  - A summary card row: Total Tokens Used, Tokens Saved, Efficiency Multiplier, Bobcoin Estimate.
  - A horizontal bar chart (CSS-only, no external libraries) comparing actual vs. traditional tokens.
  - An efficiency badge (colour-coded: green ≥ 2×, amber 1–2×, red < 1×).
  - A detailed breakdown table: task type, traditional estimate, actual usage, savings, multiplier.
  - A footer note explaining what "traditional estimate" means.

**Relevant Context**  
- All styling must be self-contained (inline CSS) — the artifact has no access to external
  stylesheets.
- The bar chart uses CSS `width` percentages scaled to `max(actual, traditional)`.
- The template is written as a string inside `SKILL.md`'s instructions so Bob can interpolate the
  JSON values from the generator script output.

**Status** — `[ ] pending`

---

## File Layout (Final State)

```
# Personal / global install (immediate use)
~/.bob/skills/
└── token-usage-report/
    ├── SKILL.md
    ├── benchmarks.json
    ├── generate-report.js
    └── README.md

# Workspace / team install (committed to git)
<project>/.bob/skills/
└── token-usage-report/
    ├── SKILL.md              ← identical to global copy
    ├── benchmarks.json       ← identical to global copy
    ├── generate-report.js    ← identical to global copy
    └── README.md             ← Node.js prereq + test commands
```

---

## Key Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Scope | Global + workspace | Global for immediate personal use; workspace copy committed to git for team sharing |
| Script language | Node.js | Available on all dev machines; no pip/npm install needed |
| Chart approach | CSS-only bars | No CDN or external chart libs needed in the artifact |
| Token source | Bob's own context metadata | No external API call; always available in session |
| Benchmark matching | Keyword scan of conversation | Simple, zero-config; works without user labelling the task |
| Fallback when no task matched | Render report without benchmark row | Never blocks the report from rendering |
