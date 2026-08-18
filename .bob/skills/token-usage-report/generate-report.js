#!/usr/bin/env node
/**
 * generate-report.js
 * Token Usage Report — data computation script for the token-usage-report Bob skill.
 *
 * Usage:
 *   node generate-report.js \
 *     --input-tokens  <number> \
 *     --output-tokens <number> \
 *     --task-id       <benchmark-task-id | "unknown"> \
 *     --session-label <string>   (optional)
 *
 * Outputs a single JSON object to stdout.
 * Exits with code 1 on error (message written to stderr).
 *
 * No npm dependencies — uses Node.js built-ins only.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    if (key.startsWith('--')) {
      const name  = key.slice(2);
      const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      args[name]  = value;
    }
  }
  return args;
}

const args = parseArgs(process.argv);

const inputTokens  = parseInt(args['input-tokens'],  10);
const outputTokens = parseInt(args['output-tokens'], 10);
const taskId       = (args['task-id']       || 'unknown').trim();
const sessionLabel = (args['session-label'] || 'Unnamed Session').trim();

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
if (isNaN(inputTokens) || inputTokens < 0) {
  process.stderr.write('ERROR: --input-tokens must be a non-negative integer.\n');
  process.exit(1);
}
if (isNaN(outputTokens) || outputTokens < 0) {
  process.stderr.write('ERROR: --output-tokens must be a non-negative integer.\n');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Load benchmark library
// ---------------------------------------------------------------------------
const benchmarksPath = path.join(__dirname, 'benchmarks.json');
if (!fs.existsSync(benchmarksPath)) {
  process.stderr.write('ERROR: benchmarks.json not found at ' + benchmarksPath + '\n');
  process.exit(1);
}

let benchmarks;
try {
  benchmarks = JSON.parse(fs.readFileSync(benchmarksPath, 'utf8'));
} catch (e) {
  process.stderr.write('ERROR: Failed to parse benchmarks.json — ' + e.message + '\n');
  process.exit(1);
}

const taskEntry = benchmarks.tasks.find(t => t.id === taskId) || null;

// ---------------------------------------------------------------------------
// Compute figures
// ---------------------------------------------------------------------------
const totalTokensUsed          = inputTokens + outputTokens;
const traditionalTokenEstimate = taskEntry ? taskEntry.traditionalTokenEstimate : null;
const traditionalTimeMinutes   = taskEntry ? taskEntry.traditionalTimeMinutes   : null;

// Savings — how many tokens were NOT consumed vs traditional manual effort
const tokenSavings = traditionalTokenEstimate !== null
  ? Math.max(0, traditionalTokenEstimate - totalTokensUsed)
  : null;

const savingsPercent = (traditionalTokenEstimate !== null && traditionalTokenEstimate > 0)
  ? parseFloat(((tokenSavings / traditionalTokenEstimate) * 100).toFixed(1))
  : null;

// Efficiency multiplier: traditional / actual (higher = more efficient)
// Capped at 99x to avoid Infinity when totalTokensUsed is 0
const efficiencyMultiplier = (traditionalTokenEstimate !== null && totalTokensUsed > 0)
  ? parseFloat(Math.min(traditionalTokenEstimate / totalTokensUsed, 99).toFixed(2))
  : null;

// Rough Bobcoin estimate — 1 Bobcoin ≈ 1000 tokens (illustrative)
const bobcoinsEstimate = parseFloat((totalTokensUsed / 1000).toFixed(2));

// Efficiency tier for badge colouring
let efficiencyTier = 'unknown';
if (efficiencyMultiplier !== null) {
  if (efficiencyMultiplier >= 2)  efficiencyTier = 'high';
  else if (efficiencyMultiplier >= 1) efficiencyTier = 'medium';
  else efficiencyTier = 'low';
}

// ---------------------------------------------------------------------------
// Build output
// ---------------------------------------------------------------------------
const report = {
  meta: {
    generatedAt:  new Date().toISOString(),
    sessionLabel,
    scriptVersion: '1.0.0'
  },
  tokens: {
    inputTokens,
    outputTokens,
    totalTokensUsed
  },
  benchmark: taskEntry ? {
    taskId:                taskEntry.id,
    taskLabel:             taskEntry.label,
    taskDescription:       taskEntry.description,
    traditionalTokenEstimate,
    traditionalTimeMinutes
  } : null,
  savings: {
    tokenSavings,
    savingsPercent,
    efficiencyMultiplier,
    efficiencyTier
  },
  bobcoins: {
    bobcoinsEstimate,
    rateNote: '1 Bobcoin ≈ 1,000 tokens (illustrative estimate)'
  }
};

process.stdout.write(JSON.stringify(report, null, 2) + '\n');
