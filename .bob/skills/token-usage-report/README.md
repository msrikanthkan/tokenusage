# token-usage-report — Bob Skill

A Bob skill that analyses the current session's token usage, detects the type of development task
being performed, and produces an efficiency report comparing Bob's actual token consumption against
a benchmark of traditional (manual) effort.

## What it produces

- **Inline Markdown summary** — token counts, savings, and efficiency multiplier in a quick table.
- **HTML artifact** — a full styled report with a bar chart (actual vs. traditional), colour-coded
  efficiency badge, and a detailed breakdown table.

## Files

| File | Purpose |
|---|---|
| `SKILL.md` | Skill instructions — the workflow Bob follows |
| `benchmarks.json` | Benchmark library: 14 task types with traditional token estimates |
| `generate-report.js` | Node.js script — computes savings, multiplier, and Bobcoin estimate |
| `README.md` | This file |

## Prerequisites

- **Node.js v14 or later** must be available on the machine. Verify with:
  ```bash
  node --version
  ```
  Install from https://nodejs.org if missing.

- No npm packages are required — `generate-report.js` uses only Node.js built-ins.

## Installation

### Personal use (global — available in every workspace)

```bash
# macOS / Linux
cp -r . ~/.bob/skills/token-usage-report/

# Windows PowerShell
Copy-Item -Recurse . "$env:USERPROFILE\.bob\skills\token-usage-report\"
```

### Team use (workspace — committed to git)

```bash
# From your project root
mkdir -p .bob/skills/token-usage-report
cp path/to/token-usage-report/* .bob/skills/token-usage-report/
git add .bob/skills/token-usage-report/
git commit -m "Add token-usage-report Bob skill"
git push
```

Every teammate who clones / pulls the repo will have the skill available automatically.
Project-level skills take precedence over the global install when both exist.

## How to invoke

After opening a new Bob conversation (skills are loaded once per session):

```
/token-usage-report
```

Or just describe what you want:

```
Generate a token usage report for this session
```

Bob auto-activates the skill based on its description.

## Testing

Run these checks after installation to verify everything works.

### 1 — Confirm skill is loaded
Open Bob → Settings → Skills tab. `token-usage-report` should appear in the list with its correct
location.

### 2 — Smoke-test the generator script directly
Run from the skill directory:

```bash
node generate-report.js \
  --input-tokens 5000 \
  --output-tokens 1200 \
  --task-id create-aem-component \
  --session-label "AEM Component test"
```

Expected: valid JSON printed to stdout with `savings`, `benchmark`, and `bobcoins` fields populated.

```bash
# Test unknown task fallback
node generate-report.js \
  --input-tokens 3000 \
  --output-tokens 800 \
  --task-id unknown \
  --session-label "Fallback test"
```

Expected: JSON with `benchmark: null` and `savings.tokenSavings: null`.

### 3 — Test keyword detection (AEM path)
Start a new Bob conversation. Say:

```
I need to create an AEM component with an HTL template and a clientlib.
```

Then invoke:
```
/token-usage-report
```

Expected: report detects `create-aem-component` and shows benchmark comparison.

### 4 — Test unknown task fallback
Start a new Bob conversation with no recognisable task keywords. Invoke:

```
/token-usage-report
```

Expected: report renders with "No Benchmark" badge and N/A values in the benchmark row — it should
never error out.

### 5 — Test auto-invocation
Start a new conversation and say:

```
Show me a token usage report for this session.
```

Expected: Bob activates the skill automatically without needing `/token-usage-report`.

## Benchmark library

The `benchmarks.json` file contains 14 task types:

**AEM-specific**
- `create-aem-component` — AEM component with HTL, dialog, clientlib, Sling model
- `create-aem-page-template` — Editable AEM page template
- `create-aem-dialog` — Touch UI / Granite UI component dialog
- `create-sling-model` — Sling Model Java class with injections
- `create-osgi-config` — OSGi configuration interface + service wiring
- `write-aem-unit-test` — JUnit tests with AemContext / Mockito

**Generic development**
- `create-rest-api-endpoint` — REST API endpoint with validation
- `write-unit-tests` — Unit test suite (Jest, JUnit, pytest, etc.)
- `refactor-code` — Code restructuring without behaviour change
- `code-review` — Pull request review
- `debug-issue` — Bug investigation and fix
- `write-documentation` — README, API docs, architecture notes
- `create-ci-pipeline` — GitHub Actions / Jenkins / Azure DevOps pipeline
- `database-schema-design` — DB schema, migrations, indexes

To add a custom task, append an entry to the `tasks` array in `benchmarks.json` following the
existing schema.

## Customising benchmarks

Each benchmark entry has:
```json
{
  "id": "my-task",
  "label": "Human-Readable Label",
  "description": "...",
  "keywords": ["keyword one", "keyword two"],
  "traditionalTokenEstimate": 20000,
  "traditionalTimeMinutes": 60,
  "notes": "How the estimate was derived"
}
```

Adjust `traditionalTokenEstimate` values to match your team's real-world experience.
