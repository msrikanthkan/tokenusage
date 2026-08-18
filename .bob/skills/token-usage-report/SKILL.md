---
name: token-usage-report
description: Use when the user asks for a token usage report, wants to see how efficient Bob was compared to doing the work manually, asks about token savings, Bobcoin usage, or efficiency metrics for the current session.
---

# Token Usage Report

When this skill is activated, follow the numbered steps below **exactly and in order**. Do not skip any step.

---

## Step 1 — Extract Token Figures

Read the current session's token consumption from the context window metadata visible in the system context.

Identify:
- **inputTokens** — total input tokens consumed so far in this conversation (everything sent to the model: prompts, file reads, tool outputs, system prompt, skills, rules).
- **outputTokens** — total output tokens generated so far in this conversation (all of Bob's replies and tool calls).

If the exact breakdown is not available, use the total tokens shown in the context window indicator and split 70% input / 30% output as a reasonable approximation. Note in the report if an approximation was used.

---

## Step 2 — Detect Task Type

Scan only the **user's messages** in the conversation history (not assistant replies, not file content, not tool output). The goal is to detect what the user asked Bob to do — not to match keywords that happen to appear in code or files Bob wrote.

Read the file `benchmarks.json` from the same directory as this skill. For each task entry, check whether any of its `keywords` appear in the user messages text (case-insensitive substring match).

- Score each task by the number of keyword matches found **in user messages only**.
- Pick the task with the **highest match count** as the detected task.
- If two tasks tie, prefer the one whose keywords appear earlier in the conversation.
- If **no keywords match in user messages**, set `taskId = "unknown"`. Do not fall back to matching assistant replies or file content — an unmatched session should honestly report no benchmark.

Remember the detected `taskId` and a short `sessionLabel` (use the first user message, truncated to 60 characters, as the session label).

---

## Step 3 — Run the Generator Script

Use `execute_command` to run `generate-report.js` from the skill directory. Build the command dynamically using the values from Steps 1 and 2.

**Determine the skill directory path:**
- Check if `.bob/skills/token-usage-report/generate-report.js` exists in the current workspace. If yes, use that path.
- Otherwise fall back to `~/.bob/skills/token-usage-report/generate-report.js`.

**Command format:**
```
node <skill-dir>/generate-report.js \
  --input-tokens <inputTokens> \
  --output-tokens <outputTokens> \
  --task-id <taskId> \
  --session-label "<sessionLabel>"
```

Parse the JSON printed to stdout. If the command fails (non-zero exit or empty output), render the report using only the raw token figures without the benchmark comparison, and note the error inline.

Store the parsed JSON as `reportData` for use in Steps 4 and 5.

---

## Step 4 — Render Markdown Summary

Print the following Markdown summary inline in chat immediately after running the script. Substitute values from `reportData`.

```
## 📊 Token Usage Report — <sessionLabel>
Generated: <meta.generatedAt>

### Token Consumption
| Metric | Value |
|---|---|
| Input Tokens | <tokens.inputTokens> |
| Output Tokens | <tokens.outputTokens> |
| **Total Tokens Used** | **<tokens.totalTokensUsed>** |
| Bobcoin Estimate | ~<bobcoins.bobcoinsEstimate> Bobcoins |

### Efficiency vs. Traditional Approach
```

If a benchmark was matched (`reportData.benchmark` is not null), append:

```
| Metric | Value |
|---|---|
| Task Detected | <benchmark.taskLabel> |
| Traditional Token Estimate | <benchmark.traditionalTokenEstimate> |
| Traditional Time Estimate | <benchmark.traditionalTimeMinutes> min |
| **Tokens Saved** | **<savings.tokenSavings>** |
| **Savings** | **<savings.savingsPercent>%** |
| **Efficiency Multiplier** | **<savings.efficiencyMultiplier>×** |
| Efficiency Tier | <savings.efficiencyTier> |
```

If no benchmark was matched, print:
```
_No matching task type detected. Run `/token-usage-report` after describing your task, or manually pass the task type._
```

---

## Step 5 — Render HTML Artifact

Use the `create_html_artifact` tool with:
- `id`: `token-usage-report`
- `title`: `Token Usage Report — <sessionLabel>`
- `description`: `Efficiency report comparing Bob's token usage to traditional manual effort for <benchmark.taskLabel or "this session">.`

Build the HTML document using the template below. Replace every `{{PLACEHOLDER}}` with the corresponding value from `reportData`. Compute `{{BAR_ACTUAL_PCT}}` and `{{BAR_TRAD_PCT}}` as percentages of `Math.max(totalTokensUsed, traditionalTokenEstimate)`, each scaled to a max of 100%.

If there is no benchmark (`reportData.benchmark` is null), set:
- `{{BAR_TRAD_PCT}}` = 0
- `{{TRADITIONAL_TOKENS}}` = "N/A"
- `{{TRADITIONAL_TIME}}` = "N/A"
- `{{TOKEN_SAVINGS}}` = "N/A"
- `{{SAVINGS_PCT}}` = "N/A"
- `{{MULTIPLIER}}` = "N/A"
- `{{BADGE_COLOR}}` = "#adb5bd"
- `{{BADGE_LABEL}}` = "No Benchmark"

Efficiency badge colour mapping (use `reportData.savings.efficiencyTier`):
- `high` → `#22863a` (green)
- `medium` → `#b08800` (amber)
- `low` → `#cb2431` (red)
- `unknown` → `#adb5bd` (grey)

---

### HTML Template

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Token Usage Report</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, "Segoe UI", system-ui, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: #1f2328;
    background: #ffffff;
    padding: 24px 16px 40px;
  }
  .container { max-width: 760px; margin: 0 auto; }

  /* Header */
  .report-header { border-bottom: 2px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 24px; }
  .report-header h1 { font-size: 20px; font-weight: 700; color: #1f2328; }
  .report-header .meta { font-size: 12px; color: #57606a; margin-top: 4px; }

  /* Cards */
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 28px; }
  .card {
    background: #f7f8fa;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 14px 12px;
    text-align: center;
  }
  .card .card-value { font-size: 22px; font-weight: 700; color: #1f2328; }
  .card .card-label { font-size: 11px; color: #57606a; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.04em; }
  .card.accent .card-value { color: #3b82d4; }
  .card.savings .card-value { color: #22863a; }

  /* Badge */
  .badge-row { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; }
  .badge {
    display: inline-block;
    padding: 6px 16px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: 700;
    color: #ffffff;
    background: {{BADGE_COLOR}};
    letter-spacing: 0.02em;
  }
  .badge-desc { font-size: 13px; color: #57606a; }

  /* Section titles */
  .section-title {
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #57606a;
    margin-bottom: 12px;
  }

  /* Bar chart */
  .chart { margin-bottom: 28px; }
  .bar-row { margin-bottom: 14px; }
  .bar-row .bar-label { font-size: 12px; color: #57606a; margin-bottom: 4px; display: flex; justify-content: space-between; }
  .bar-track { background: #e5e7eb; border-radius: 4px; height: 22px; width: 100%; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 4px; transition: width 0s; }
  .bar-fill.actual { background: #3b82d4; width: {{BAR_ACTUAL_PCT}}%; }
  .bar-fill.traditional { background: #d0d7de; width: {{BAR_TRAD_PCT}}%; }

  /* Table */
  table { width: 100%; border-collapse: collapse; margin-bottom: 28px; font-size: 13px; }
  th { text-align: left; padding: 8px 10px; background: #f7f8fa; border: 1px solid #e5e7eb; font-weight: 600; color: #1f2328; }
  td { padding: 8px 10px; border: 1px solid #e5e7eb; color: #1f2328; vertical-align: top; }
  tr:nth-child(even) td { background: #f7f8fa; }
  .highlight { font-weight: 700; color: #22863a; }
  td.na { color: #adb5bd; font-style: italic; }

  /* Footer note */
  .footnote { font-size: 11px; color: #57606a; border-top: 1px solid #e5e7eb; padding-top: 12px; margin-bottom: 16px; }

  /* Made with Bob footer */
  .bob-footer { text-align: center; font-size: 11px; color: #adb5bd; border-top: 1px solid #e5e7eb; padding-top: 14px; margin-top: 8px; }
</style>
</head>
<body>
<div class="container">

  <!-- Header -->
  <div class="report-header">
    <h1>Token Usage Report</h1>
    <div class="meta">
      Session: <strong>{{SESSION_LABEL}}</strong> &nbsp;·&nbsp;
      Generated: {{GENERATED_AT}}
    </div>
  </div>

  <!-- Summary cards -->
  <div class="cards">
    <div class="card accent">
      <div class="card-value">{{TOTAL_TOKENS}}</div>
      <div class="card-label">Total Tokens Used</div>
    </div>
    <div class="card savings">
      <div class="card-value">{{TOKEN_SAVINGS}}</div>
      <div class="card-label">Tokens Saved</div>
    </div>
    <div class="card">
      <div class="card-value">{{MULTIPLIER}}×</div>
      <div class="card-label">Efficiency Multiplier</div>
    </div>
    <div class="card">
      <div class="card-value">{{BOBCOINS}}</div>
      <div class="card-label">Bobcoin Estimate</div>
    </div>
  </div>

  <!-- Efficiency badge -->
  <div class="badge-row">
    <span class="badge">{{BADGE_LABEL}}</span>
    <span class="badge-desc">
      {{MULTIPLIER_DESC}}
    </span>
  </div>

  <!-- Bar chart: Actual vs Traditional -->
  <div class="section-title">Token Usage — Actual vs. Traditional</div>
  <div class="chart">
    <div class="bar-row">
      <div class="bar-label">
        <span>Bob (Actual)</span>
        <span>{{TOTAL_TOKENS}} tokens</span>
      </div>
      <div class="bar-track"><div class="bar-fill actual"></div></div>
    </div>
    <div class="bar-row">
      <div class="bar-label">
        <span>Traditional (Manual)</span>
        <span>{{TRADITIONAL_TOKENS}} tokens</span>
      </div>
      <div class="bar-track"><div class="bar-fill traditional"></div></div>
    </div>
  </div>

  <!-- Breakdown table -->
  <div class="section-title">Detailed Breakdown</div>
  <table>
    <thead>
      <tr>
        <th>Metric</th>
        <th>Value</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Task Detected</td><td>{{TASK_LABEL}}</td></tr>
      <tr><td>Input Tokens</td><td>{{INPUT_TOKENS}}</td></tr>
      <tr><td>Output Tokens</td><td>{{OUTPUT_TOKENS}}</td></tr>
      <tr><td>Total Tokens Used</td><td class="highlight">{{TOTAL_TOKENS}}</td></tr>
      <tr><td>Traditional Token Estimate</td><td>{{TRADITIONAL_TOKENS}}</td></tr>
      <tr><td>Traditional Time Estimate</td><td>{{TRADITIONAL_TIME}} min</td></tr>
      <tr><td>Tokens Saved</td><td class="highlight">{{TOKEN_SAVINGS}}</td></tr>
      <tr><td>Savings (%)</td><td class="highlight">{{SAVINGS_PCT}}%</td></tr>
      <tr><td>Efficiency Multiplier</td><td class="highlight">{{MULTIPLIER}}×</td></tr>
      <tr><td>Bobcoin Estimate</td><td>~{{BOBCOINS}} Bobcoins</td></tr>
    </tbody>
  </table>

  <!-- Footnote -->
  <div class="footnote">
    <strong>What is the traditional token estimate?</strong>
    It represents the approximate volume of text tokens a developer would consume while doing the
    same task manually — reading documentation, browsing Stack Overflow, copy-pasting examples,
    iterating on mistakes, and writing the final output. It is a benchmark for comparison only, not
    a precise measurement. Bobcoin estimate is illustrative (1 Bobcoin ≈ 1,000 tokens).
  </div>

</div>
<div class="bob-footer">Made with IBM Bob</div>
</body>
</html>
```

---

## Step 6 — Done

After rendering both outputs, print a single closing line:

```
_Run `/token-usage-report` again at any point in this session to get an updated report as the conversation grows._
```
