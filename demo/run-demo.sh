#!/usr/bin/env bash
# DevArchitect AI — two-minute demo. See demo/README.md for the narrated walkthrough.
#
# Builds the CLI, analyzes a bundled fixture (offline, deterministic) and,
# unless DEMO_PUBLIC=0, a fresh public clone of DevArchitect AI v0.2.0. Every
# file this script writes goes to a new temporary directory — never into a
# repository being analyzed (see ADR-003).
#
# Requirements: Go 1.22+, git (public step only), jq (optional: finding detail
# and sanitized report).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_BASE="${TMPDIR:-/tmp}"
OUT="$(mktemp -d "${TMP_BASE%/}/devarchitect-demo.XXXXXX")"
BIN="$OUT/devarchitect"
PUBLIC_REPO="https://github.com/ValadezRicardo/devarchitect-ai.git"
PUBLIC_REF="v0.2.0"

step() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

step "1. Build the CLI"
(cd "$ROOT" && go build -o "$BIN" ./cmd/devarchitect)
"$BIN" version

step "2. Analyze a fixture repository (testdata/sample-go-repo)"
"$BIN" analyze "$ROOT/testdata/sample-go-repo"

step "3. Same analysis as JSON"
"$BIN" analyze "$ROOT/testdata/sample-go-repo" --format json --output "$OUT/sample-go-repo.json"

if command -v jq >/dev/null 2>&1; then
  step "4. Explain one actionable finding (TEST-001) from the JSON"
  jq -r '
    .summary as $s
    | "Overall Score: \($s.overallScore)/100 (\($s.earnedPoints) of \($s.applicablePoints) applicable points)",
      "",
      (.findings[] | select(.id == "TEST-001")
        | "Rule:           \(.id) — \(.title) [\(.category)]",
          "Status:         \(.status) (\(.score)/\(.maxScore) points, \(.impact) impact)",
          "Evidence:       \(.evidence)",
          "Recommendation: \(.recommendation)",
          "Checks:         \(.description)")
  ' "$OUT/sample-go-repo.json"

  jq -f "$ROOT/demo/sanitize.jq" "$OUT/sample-go-repo.json" > "$OUT/sample-go-repo.sanitized.json"
  echo
  echo "Sanitized copy (no absolute path, no file list): $OUT/sample-go-repo.sanitized.json"
else
  step "4. (skipped) Install jq to print the finding detail; or open the JSON in the viewer"
fi

if [ "${DEMO_PUBLIC:-1}" = "1" ]; then
  step "5. Analyze a public repository: DevArchitect AI $PUBLIC_REF (fresh clone)"
  if git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$PUBLIC_REF" "$PUBLIC_REPO" "$OUT/public-repo" 2>/dev/null; then
    "$BIN" analyze "$OUT/public-repo" --format json --output "$OUT/public-repo.json"
    if command -v jq >/dev/null 2>&1; then
      jq -r '"Overall Score: \(.summary.overallScore)/100",
             (.categoryScores[] | "  \(.category): \(.percentage)/100")' "$OUT/public-repo.json"
    fi
  else
    echo "Could not clone $PUBLIC_REPO (offline?). Skipping; run with DEMO_PUBLIC=0 to silence this step."
  fi
fi

step "6. View a report in the browser (local only, nothing is uploaded)"
echo "Open:  $ROOT/demo/viewer/index.html"
echo "Load:  $OUT/sample-go-repo.json"
echo
echo "All demo output is in: $OUT"
