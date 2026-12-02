# DevArchitect AI — two-minute demo

A reproducible walkthrough of what DevArchitect AI does **today** (v0.2.0):
run the CLI, get the Overall Score, and explain one actionable Finding
from the report's own Evidence. Everything here runs locally; nothing is
uploaded anywhere.

This directory is demo tooling, not part of the analysis pipeline: no Go
code, no change to the CLI, its flags, or its JSON output.

| File | What it is |
|---|---|
| [`run-demo.sh`](run-demo.sh) | Builds the CLI and runs the whole walkthrough below. |
| [`viewer/index.html`](viewer/index.html) | Static, offline report viewer: open it in a browser and load a JSON report. |
| [`sanitize.jq`](sanitize.jq) | Allowlist filter: the only report shape that should ever leave the machine or CI runner (drops the absolute path and the file list). |
| [`ci-summary.jq`](ci-summary.jq) | Renders a sanitized report as a GitHub Actions job summary. |
| [`viewer/viewer.test.js`](viewer/viewer.test.js) | Tests for the viewer's pure functions, including parity with `sanitize.jq`. |

## Requirements

- Go 1.22+ (verified with Go 1.26.5 on macOS).
- git — only for the public-repository step.
- jq — optional; used to print the Finding detail and produce the sanitized copy.
- Any modern browser for the viewer.

## Run it

```bash
./demo/run-demo.sh                 # full walkthrough (clones a public repo)
DEMO_PUBLIC=0 ./demo/run-demo.sh   # fully offline: fixture only
```

All output goes to a new temporary directory printed at the end — never
into the analyzed repository (see
[ADR-003](../docs/adr/ADR-003-local-first-read-only.md)).

## The two-minute script

**0:00 — The problem (15 s).** "How healthy is this repository?" usually
means a manual checklist or tribal knowledge. DevArchitect AI turns the
signals already in a repository into one deterministic, explainable
score — no account, no server, no AI.

**0:15 — Run it (30 s).** Analyze the bundled fixture, a small Go
project with a README and nothing else:

```bash
go build -o /tmp/devarchitect ./cmd/devarchitect
/tmp/devarchitect analyze testdata/sample-go-repo
```

Expected (abridged, verified 2026-11-29):

```
Overall Score: 14/100

Categories

Documentation                 40/100
Testing                        0/100
DevOps                         0/100
Repository Hygiene            25/100
Security Foundations           0/100
Architecture Foundations       0/100
AI Readiness                   0/100

Top Recommendations

1. Add automated tests for the primary application components.
2. Add a CI workflow that builds and tests the project automatically on every change.
3. Add a LICENSE file so others know how they may use, modify, and distribute this project.
...
```

**0:45 — Explain one Finding (30 s).** Same analysis as JSON, then read
the highest-impact Finding:

```bash
/tmp/devarchitect analyze testdata/sample-go-repo --format json --output /tmp/sample.json
jq '.findings[] | select(.id == "TEST-001")' /tmp/sample.json
```

```json
{
  "id": "TEST-001",
  "category": "testing",
  "title": "Test files exist",
  "description": "Checks for files matching common test naming conventions (e.g. *_test.go, *.spec.ts).",
  "status": "failed",
  "evidence": "No test files matching common naming conventions were found",
  "recommendation": "Add automated tests for the primary application components.",
  "impact": "critical",
  "score": 0,
  "maxScore": 20
}
```

Talking points: the Rule is worth 20 of the 185 applicable points; it
failed, so it earned 0 (no partial credit). Its Evidence says exactly
what was looked for and not found. Its Impact is `critical`, which is
why it is Recommendation #1. Adding one `main_test.go` moves the
Overall Score from 14 to 24 (`(25+20)/185` = 24.3; measured on a copy of
the fixture, 2026-11-29). Every number traces to a
Rule; nothing is a black box.

`--output` refuses to overwrite an existing file — delete
`/tmp/sample.json` first if you run this twice.

**1:15 — A real public repository (20 s).** DevArchitect AI analyzing
itself at the public `v0.2.0` tag:

```bash
git clone --depth 1 --branch v0.2.0 https://github.com/ValadezRicardo/devarchitect-ai.git /tmp/da-v020
/tmp/devarchitect analyze /tmp/da-v020
```

Expected: `Overall Score: 76/100` (Security Foundations 0/100: no
`SECURITY.md`, no Dependabot — the tool is honest about its own gaps).

**1:35 — See it in the browser (25 s).** Open
[`viewer/index.html`](viewer/index.html) (double-click; no server
needed) and load `/tmp/sample.json`. Failed Findings sort first by
Impact; expanding one shows its Evidence and Recommendation. "Download
sanitized JSON" produces exactly what a hosted version would receive
from CI — no absolute path, no file list, no source code.

**Close.** The same report is produced in CI by
[`.github/workflows/devarchitect-report.yml`](../.github/workflows/devarchitect-report.yml)
(job summary + sanitized artifact). Tracking that report over time,
across repositories, is the hosted product proposed in
[RFC-002](../docs/rfc/RFC-002-hosted-results-platform.md).

## What the demo does not show (because it does not exist yet)

- Policies, thresholds, or CI exit codes — Milestone 3
  ([RFC-001](../docs/rfc/RFC-001-engineering-policies.md), Accepted, not implemented).
- Any hosted dashboard, history, or multi-repository view — Milestone 8
  ([RFC-002](../docs/rfc/RFC-002-hosted-results-platform.md), Draft).
- Any AI-assisted feature — Milestone 6.

## Testing the demo tooling

```bash
node --test demo/viewer/          # viewer logic + jq parity (Node 18+)
./demo/run-demo.sh                # end-to-end
```
