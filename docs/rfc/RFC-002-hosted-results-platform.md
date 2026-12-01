# RFC-002: Hosted Results Platform (Minimum Architecture)

| Field | Value |
|---|---|
| **Status** | Draft |
| **Authors** | Ricardo Valadez |
| **Created** | 2026-11-29 |
| **Last Updated** | 2026-11-29 |
| **Target Milestone** | [Milestone 8 — Cloud Platform](../roadmap/roadmap.md#milestone-8--cloud-platform) (touches [Milestone 7](../roadmap/roadmap.md#milestone-7--cicd-integrations)) |
| **Related issues/PRs** | None yet |
| **Related ADRs** | [ADR-002](../adr/ADR-002-deterministic-before-ai.md), [ADR-003](../adr/ADR-003-local-first-read-only.md), [ADR-005](../adr/ADR-005-transparent-deterministic-scoring.md) |

## Table of contents

- [Summary](#summary)
- [Motivation](#motivation)
- [Goals](#goals)
- [Non-Goals](#non-goals)
- [Terminology](#terminology)
- [Current Behavior](#current-behavior)
- [Proposed Design](#proposed-design)
- [User Experience](#user-experience)
- [Configuration](#configuration)
- [Data Model](#data-model)
- [CLI Behavior](#cli-behavior)
- [Error Handling](#error-handling)
- [Security and Privacy](#security-and-privacy)
- [Backward Compatibility](#backward-compatibility)
- [Migration Strategy](#migration-strategy)
- [Performance Considerations](#performance-considerations)
- [Testing Strategy](#testing-strategy)
- [Documentation Impact](#documentation-impact)
- [Alternatives Considered](#alternatives-considered)
- [Risks and Mitigations](#risks-and-mitigations)
- [Open Questions](#open-questions)
- [Implementation Plan](#implementation-plan)
- [Acceptance Criteria](#acceptance-criteria)
- [Future Work](#future-work)
- [Decision](#decision)

## Summary

Offer an optional hosted service where small engineering teams can see
their repositories' DevArchitect AI reports over time. **The scan never
moves to the cloud:** the existing Go CLI keeps running locally or in the
team's own CI, exactly as today. CI uploads a *sanitized* JSON report
(an allowlist with no absolute path, no file list, and no file contents)
to a small ingest API. The platform stores each report and answers "how
did this repository's Overall Score and Findings change over time?"

Proposed stack on Cloudflare: **Workers** (ingest API + dashboard),
**R2** (one immutable object per report), and **D1** (a queryable index
for history). **Queues** are deliberately left out of the first version
and introduced only with the GitHub App, which has concrete asynchronous
work. No AI inference is required.

## Motivation

- [Milestone 8](../roadmap/roadmap.md#milestone-8--cloud-platform) asks
  for historical, multi-repository tracking that consumes "the same JSON
  report contract the CLI already produces — no fork of the scoring
  engine." Today a report is a point-in-time file, and nothing remembers
  the previous one.
- The [CTO / VP of Engineering persona](../product/personas.md#cto--vp-of-engineering)
  needs trends across repositories, which a local CLI cannot provide.
- The product is also being evaluated as a commercial offering (see
  [docs/business/](../business/README.md)). This RFC fixes the technical
  shape first so that any commercial claim matches what can actually be
  built.

## Goals

1. Keep the CLI's scoring 100% local and offline, unchanged (Milestone 8
   exit criterion 1).
2. Accept reports from CI with zero changes to the CLI. A `curl` step in
   a workflow is enough.
3. Never receive source code, file contents, absolute paths, or the full
   file tree. This is enforced in two places: before upload, and again on
   ingest.
4. Provide history per repository (score over time, which Findings
   changed) for small teams (1–50 repositories).
5. Keep pilot-scale infrastructure cost small enough to be covered by
   startup credits with a wide margin. Costs are quantified below.

## Non-Goals

- Running scans in the cloud (cloning customer repositories). See
  [Alternatives](#alternatives-considered).
- Policy and Compliance evaluation. That is Milestone 3
  ([RFC-001](RFC-001-engineering-policies.md)). The platform only
  displays what the CLI computed and never recomputes a score.
- AI-generated analysis ([Milestone 6](../roadmap/roadmap.md#milestone-6--ai-assistance)).
- SSO/RBAC ([Milestone 9](../roadmap/roadmap.md#milestone-9--enterprise-edition)).
- Billing implementation.

## Terminology

Uses [glossary.md](../vision/glossary.md) terms (Analysis, Finding,
Evidence, Recommendation, Overall Score, Category Score). New terms in
this RFC only:

- **Sanitized report:** the output of
  [`demo/sanitize.jq`](../../demo/sanitize.jq) applied to an
  `AnalysisReport`.
- **Run:** one sanitized report received by the platform, tied to one
  repository, commit, and CI execution.
- **Workspace:** the tenant that owns a set of repositories (a team or
  company).

## Current Behavior

Verified 2026-11-29 against `master` (`ef2dfcf`, v0.2.0):

- `devarchitect analyze <path> --format json` emits an `AnalysisReport`
  with `metadata`, `repository` (`name`, `path`, `fileCount`,
  `languages`, `files`), `summary`, `categoryScores`, `findings`, and
  `recommendations`.
- `repository.path` is the **absolute path** on the scanning machine.
  `repository.files` is the **complete file list** (86 entries for this
  repository).
- File contents are never serialized: `ReadmeContent` and
  `ArchitectureContent` are tagged `json:"-"` in
  `internal/domain/repository.go`. Evidence strings name at most one
  matched file from a fixed set of patterns (e.g. `Found a test file:
  internal/x_test.go`), or the scanner's fixed list of excluded
  directory names.
- The JSON report for this repository is 13.2 KB. Sanitized, it is
  7.8 KB compact.
- [`.github/workflows/devarchitect-report.yml`](../../.github/workflows/devarchitect-report.yml)
  (added alongside this RFC, not yet run on GitHub) produces the
  sanitized report as a CI artifact. That is today's "CI produces it"
  half.

## Proposed Design

```
 Team's CI runner (their infrastructure)            Cloudflare
 ┌───────────────────────────────────────┐   HTTPS   ┌────────────────────────────┐
 │ devarchitect analyze . --format json  │           │ Worker: ingest API         │
 │   → report.full.json   (never leaves) │  POST     │  1 auth (token / OIDC)     │
 │ jq -f sanitize.jq                     │ ───────▶  │  2 size + schema check     │
 │   → report.json        (≈8 KB)        │  sanitized│  3 re-apply allowlist      │
 │ curl --data-binary @report.json       │  JSON +   │  4 R2 put (raw run)        │
 └───────────────────────────────────────┘  run meta │  5 D1 insert (index rows)  │
                                                     └──────────┬─────────────────┘
                                                                │
                      Browser ──── Worker: dashboard (static assets + read API)
                                    └─ reads D1 for history, R2 for one run
```

**Why the CLI/CI scans and the platform only hosts results:**

- It preserves [Local First](../vision/philosophy.md#local-first) and
  [ADR-003](../adr/ADR-003-local-first-read-only.md) without exceptions:
  the CLI still sends nothing over the network. The upload is a separate,
  explicit step the team writes into its own pipeline.
- The platform never holds repository credentials and never clones
  customer code. That removes the largest security and compliance burden
  a small vendor could take on.
- No compute-heavy work happens server-side. Every request is a small
  JSON write or read, which fits Workers well.

**Components:**

| Component | Responsibility | Why this service |
|---|---|---|
| Worker `ingest` | `POST /v1/runs`: authenticate, cap body at 64 KB, validate shape, re-apply the allowlist, write R2 + D1. | Stateless, small JSON. Requests complete in a few ms of CPU. |
| R2 bucket `reports` | Immutable object per run: `w/{workspace}/r/{repo}/{yyyy}/{mm}/{runId}.json`. | System of record: the exact report a team uploaded, retrievable and exportable. |
| D1 database | Index for queries: workspaces, repositories, runs, category scores, finding statuses. | History questions ("score over the last 30 runs", "when did SEC-001 start failing") are relational. Scanning R2 objects would not answer them. |
| Worker `dashboard` | Static assets (evolved from [`demo/viewer`](../../demo/viewer/)) + `GET` read API. | Same deployment unit, no extra origin. |
| Queues | **Not in v1.** | See below. |

**When Queues are justified (Phase 2, GitHub App):** receiving GitHub
webhooks (`check_suite`, `pull_request`) and posting PR comments or
check runs. These calls go to an external API with rate limits and
transient failures, and must not block or fail the webhook response.
That is concrete asynchronous work with retries, so it belongs on a
queue. Ingest from CI is synchronous and small, so a queue there would
add a moving part without a reason.

## User Experience

**Phase 1 (pilot):** a workspace admin creates a repository in the
dashboard, gets an upload token, stores it as a CI secret, and adds
three lines to the existing workflow after the sanitize step:

```yaml
- name: Upload report to DevArchitect
  run: |
    curl --fail-with-body -sS -X POST "$DEVARCHITECT_URL/v1/runs" \
      -H "Authorization: Bearer ${{ secrets.DEVARCHITECT_TOKEN }}" \
      -H "Content-Type: application/json" \
      -H "X-DevArchitect-Commit: ${{ github.sha }}" \
      -H "X-DevArchitect-Ref: ${{ github.ref_name }}" \
      --data-binary @"$RUNNER_TEMP/devarchitect-report.json"
```

The dashboard shows, per repository, the Overall Score trend, the
Category Scores of the latest run, and Findings whose status changed
since the previous run. Each run opens in the same view as the local
viewer.

## Configuration

Not applicable to the CLI. No `.devarchitect.yml` keys are added. CI
configuration consists of a URL and a secret, as above.

## Data Model

D1 (v1):

```sql
CREATE TABLE workspaces   (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE repositories (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
                           display_name TEXT NOT NULL, upload_token_hash TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE runs         (id TEXT PRIMARY KEY, repository_id TEXT NOT NULL REFERENCES repositories(id),
                           received_at TEXT NOT NULL, generated_at TEXT NOT NULL, tool_version TEXT NOT NULL,
                           commit_sha TEXT, ref TEXT, overall_score INTEGER NOT NULL,
                           earned_points INTEGER NOT NULL, applicable_points INTEGER NOT NULL,
                           r2_key TEXT NOT NULL);
CREATE INDEX runs_by_repo_time ON runs(repository_id, received_at);
CREATE TABLE run_categories (run_id TEXT NOT NULL REFERENCES runs(id), category TEXT NOT NULL,
                             percentage INTEGER NOT NULL, score INTEGER NOT NULL, max_score INTEGER NOT NULL,
                             PRIMARY KEY (run_id, category));
CREATE TABLE run_findings   (run_id TEXT NOT NULL REFERENCES runs(id), rule_id TEXT NOT NULL,
                             status TEXT NOT NULL, impact TEXT, PRIMARY KEY (run_id, rule_id));
```

About 25 rows are written per run (1 + 7 + 17). Evidence and
Recommendation text stay in R2 only. D1 holds what is needed to
compare runs.

The platform stores the CLI's numbers as received and **never
recomputes or reweights a score**. That keeps
[ADR-005](../adr/ADR-005-transparent-deterministic-scoring.md)'s
explainability intact end to end.

## CLI Behavior

**No change.** No new command, flag, exit code, or JSON field. A future
`devarchitect upload` command or a CLI-side `--redact` flag would be a
new network capability. That conflicts with ADR-003 as written, so it
would need its own RFC and an ADR amendment. Listed in
[Open Questions](#open-questions).

## Error Handling

Ingest responses: `201` with `runId`; `400` for malformed JSON or a
missing required field (message names the field); `401` for a bad
token; `413` for a body over 64 KB; `422` when a forbidden field is
present (`repository.path`, `repository.files`). The upload is rejected
rather than silently stripped, so a pipeline that forgot to sanitize
learns about it. `5xx` on a storage failure, with the R2 write ordered
before the D1 insert. An orphaned R2 object is harmless and can be
garbage-collected; a D1 row pointing to nothing cannot. Uploading is a
separate CI step, so a platform outage can never change the CLI's
result. Teams can mark the step `continue-on-error`.

## Security and Privacy

**What leaves CI (the complete list):**

| Field | Example | Why it is needed |
|---|---|---|
| `metadata.generatedAt`, `metadata.toolVersion` | `2026-11-29T…Z`, `0.2.0` | Ordering, and interpreting rule sets across versions. |
| `repository.name` | `devarchitect-ai` | Display. It is the base name of the scanned directory; teams can rename it in the dashboard. |
| `repository.fileCount`, `repository.languages` | `86`, `[{Go, 40}]` | Context for the score. |
| `summary`, `categoryScores` | numbers | The score itself. |
| `findings[]` (id, category, title, description, status, evidence, recommendation, impact, score, maxScore) | see [demo](../../demo/README.md) | Explainability. Evidence may name one matched file path. |
| `recommendations` | strings | Display. |
| Run metadata headers | commit SHA, branch name | Linking a run to a change. Optional. |

**What never leaves:** file contents (never serialized by the CLI),
`repository.path` (absolute path, which can reveal usernames or client
names), `repository.files` (full tree, which can reveal internal
structure and client or project names in paths), environment variables,
and secrets.

**Controls:**

1. **Allowlist, not deny-list,** in [`demo/sanitize.jq`](../../demo/sanitize.jq)
   before upload. A field added to the report in a future CLI version is
   dropped until someone explicitly allows it.
2. **Re-applied on ingest** (defense in depth), with `422` on forbidden
   fields.
3. **Body cap** of 64 KB. A sanitized report is about 8 KB.
4. **Upload tokens** are scoped to one repository and stored only as a
   hash.
5. **Sample and demo data:** every public example (README, landing
   page, Cloudflare application) uses only `testdata/` fixtures or
   public repositories (DevArchitect AI itself). Never a customer's or
   iappting client's report. Before publishing any report, check it with
   `jq '.repository | has("path") or has("files")'` (must be `false`)
   and read every Evidence string.
6. **Retention:** default 13 months, after which runs are deleted from
   both R2 and D1. Workspace deletion removes everything. A written data
   handling policy is a Milestone 8 exit criterion and must exist
   before any external team uploads data.

## Backward Compatibility

Fully additive. The CLI, its flags, its exit codes, and its JSON schema
are untouched. The platform consumes the JSON contract and must tolerate
reports from older CLI versions, keyed by `metadata.toolVersion`. When
Milestone 3 adds a `policy` section, the allowlist must be explicitly
extended to include it.

## Migration Strategy

Not applicable: there are no existing hosted users or stored data.

## Performance Considerations

Per run: one R2 Class A write plus one D1 batch of about 25 rows. Pilot
sizing, used for the cost estimate below: **20 workspaces × 25
repositories × 30 CI runs/day ≈ 15,000 runs/day ≈ 450,000 runs/month**.

Prices verified 2026-11-29 on
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
and [R2 pricing](https://developers.cloudflare.com/r2/pricing/):

| Service | Pilot monthly usage | Included / price | Estimated cost |
|---|---|---|---|
| Workers Paid (base) | ~0.6 M requests, ~3 M CPU-ms | 10 M requests + 30 M CPU-ms included | **$5.00/mo** |
| R2 | 450 K Class A writes; +4.5 GB/mo stored (~10 KB/run) | 1 M Class A, 10 GB free; $0.015/GB-mo | **$0 → ~$0.70/mo** by month 12 |
| D1 | ~11 M rows written; +~2.3 GB/mo stored | 50 M rows written, 5 GB included; $0.75/GB-mo | **$0 → ~$17/mo** by month 12 |
| Queues (Phase 2 only) | < 1 M operations | 1 M included; $0.40/M | **$0** |

**Year-one pilot total: about USD $150–250.** At 10× the pilot volume
(200 workspaces), about USD $1,500–2,500 a year, dominated by D1
storage. That is reducible by keeping D1 rows for 90 days and leaving
older history in R2 only.

**Coverage by the Cloudflare for Startups program** (verified
2026-11-29 on [cloudflare.com/startups](https://www.cloudflare.com/startups/)):

- Workers, D1, Queues, and Pages are listed as covered by credits.
- R2 is covered **up to a $2,500 cap for Tier 3**. The FAQ states the
  cap; the services table says "up to $10,000", which is the Tier 1 cap.
- **Workers AI is not covered for startups joining from 1 Dec 2026, and
  AI Gateway is not covered.**

**Inference:** none required. Scoring is deterministic by design
([ADR-002](../adr/ADR-002-deterministic-before-ai.md)). If Milestone 6
ever adds AI explanations, budget them separately from the credits
using provider list prices × expected calls, because the program will
not cover them.

## Testing Strategy

- Sanitizer: parity test between the JS allowlist and `sanitize.jq`
  (exists: [`demo/viewer/viewer.test.js`](../../demo/viewer/viewer.test.js)).
- Ingest Worker: unit tests for auth, size cap, schema, forbidden-field
  rejection, and R2-before-D1 ordering. Run locally against Miniflare
  (local D1/R2), with no cloud account needed.
- Contract test: run the real CLI on every `testdata/` fixture and POST
  each sanitized report to a local ingest. All must return `201`.
- The Go test suite is unaffected.

## Documentation Impact

- README: optional hosted mode, with the "what leaves CI" table.
- A data handling and privacy policy (Milestone 8 exit criterion).
- An ADR recording the "CI scans, platform hosts" decision once this
  RFC is Accepted.
- Roadmap: Milestone 8 moves to **In Design** while this RFC is Draft
  (done alongside this RFC).

## Alternatives Considered

1. **Platform clones and scans repositories (GitHub App with code
   access).** Rejected for v1. It requires `contents: read` on customer
   code, credential storage, and compute for scans, and it contradicts
   the local-first positioning that differentiates the product. It may
   return later as an opt-in for teams that prefer it.
2. **CLI uploads directly (`devarchitect analyze --upload`).** Rejected
   for v1. It adds a network path to the CLI, which conflicts with
   ADR-003, and is unnecessary because `curl` already works from CI.
3. **Store only in D1 (no R2).** Rejected. Full reports would push D1
   storage and row size up. R2 is cheaper for immutable blobs and keeps
   an exportable record of exactly what was uploaded.
4. **Store only in R2 (no D1).** Rejected. History queries would require
   listing and reading many objects for every page view.
5. **Workers KV for the index.** Rejected. History needs ordered range
   queries by repository and time, which D1 provides directly.
6. **A Queue between ingest and storage.** Rejected for v1 (see
   [Proposed Design](#proposed-design)). It adds latency and failure
   modes to a request that already completes in milliseconds.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| A team uploads an unsanitized report. | `422` on forbidden fields; the allowlist is enforced server-side as well. |
| Evidence strings reveal a sensitive file name. | Evidence names only files matching fixed public patterns (test files, CI configs, ADRs). Document this; consider a per-workspace option to drop Evidence. |
| JSON schema changes before 1.0. | Store `toolVersion`; the allowlist ignores unknown fields; contract tests in CI. |
| Milestone 3 has not shipped, so there is no Compliance to track yet. | v1 tracks Overall Score and Findings only. Compliance is added when RFC-001 lands. |
| Credits expire after 12 months. | Pilot cost is about $5–25/month. The design is viable without credits. |
| Commercial pressure to move core features behind a paywall. | Milestone 9 exit criteria: the CLI and all of its analysis stay MIT and free. Only hosting and history are paid. |

## Open Questions

1. Is the hosted service operated by iappting or by a separate entity
   for DevArchitect AI? This affects terms, the data processing
   agreement, and the Cloudflare application. (Business decision.)
2. Should upload ever move into the CLI (`devarchitect upload`)? It
   would need an ADR-003 amendment.
3. Phase 1 authentication: per-repository tokens only, or GitHub
   Actions OIDC from day one (no stored secret; the Worker verifies the
   `repository` claim)?
4. Dashboard access control for pilot users: Cloudflare Access or
   built-in sessions? Pricing and limits for Access were not verified
   for this RFC.
5. Retention default (13 months proposed) and whether Evidence text is
   retained at all.

## Implementation Plan

**Today, no cloud needed (done in this change):** CI produces a
sanitized report as an artifact
([`devarchitect-report.yml`](../../.github/workflows/devarchitect-report.yml)),
and the [local viewer](../../demo/viewer/) renders any report offline.

**Phase 1 (needs a Cloudflare account, so it needs approval first):**
1. Ingest Worker + D1 schema + R2 bucket, tested locally with Miniflare.
2. Dashboard Worker serving the viewer with a history view.
3. Per-repository upload tokens; one internal pilot workspace using
   DevArchitect AI's own CI.

**Phase 2 (needs GitHub integration + authentication):**
4. GitHub App: webhooks → Queue → PR check run or comment with score
   delta. Depends on Milestone 7.
5. GitHub OIDC uploads; workspace login.

**Phase 3:** Compliance history once Milestone 3 ships; portfolio view
across repositories.

## Acceptance Criteria

- [ ] The CLI is unchanged and fully usable offline.
- [ ] Ingest rejects any report containing `repository.path` or
      `repository.files`.
- [ ] A sanitized report from every `testdata/` fixture round-trips
      (upload → stored → rendered) with identical numbers.
- [ ] A history view shows at least the last 30 runs of a repository.
- [ ] A published data handling policy exists before any external team
      uploads.

## Future Work

Portfolio dashboards, Compliance trends (after Milestone 3),
GitLab/Azure DevOps upload examples (Milestone 7), SSO (Milestone 9).

## Decision

Pending. Draft for discussion; no implementation of Phase 1 or later
begins until this RFC is Accepted.
