// Run with: node --test demo/viewer/
// Covers the viewer's pure functions. The jq-parity test is skipped when jq
// is not installed.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { validateReport, sanitizeReport, sortFindings, categoryLabel } = require("./viewer.js");

function sampleReport() {
  return {
    metadata: { generatedAt: "2026-11-29T00:00:00Z", toolVersion: "0.2.0" },
    repository: {
      name: "sample",
      path: "/Users/someone/clients/secret-project",
      fileCount: 3,
      languages: [{ name: "Go", fileCount: 2 }],
      files: ["README.md", "main.go", "internal/billing/acme_corp.go"],
    },
    summary: { overallScore: 50, earnedPoints: 20, applicablePoints: 40 },
    categoryScores: [{ category: "documentation", score: 20, maxScore: 40, percentage: 50,
      passedRules: 1, failedRules: 1, skippedRules: 0, errorRules: 0 }],
    findings: [
      { id: "DOC-001", category: "documentation", title: "README exists", description: "d",
        status: "passed", evidence: "README.md was found at the repository root", impact: "", score: 20, maxScore: 20 },
      { id: "DOC-003", category: "documentation", title: "License exists", description: "d",
        status: "failed", evidence: "No license file was found at the repository root",
        recommendation: "Add a LICENSE file.", impact: "high", score: 0, maxScore: 10 },
      { id: "TEST-001", category: "testing", title: "Test files exist", description: "d",
        status: "failed", evidence: "No test files", recommendation: "Add tests.", impact: "critical", score: 0, maxScore: 20 },
      { id: "AI-002", category: "ai_readiness", title: "Agent instructions exist", description: "d",
        status: "skipped", evidence: "n/a", impact: "", score: 0, maxScore: 0 },
    ],
    recommendations: ["Add tests.", "Add a LICENSE file."],
  };
}

test("validateReport accepts a well-formed report", () => {
  assert.deepEqual(validateReport(sampleReport()), []);
});

test("validateReport rejects non-reports with specific problems", () => {
  assert.deepEqual(validateReport(null), ["The file is not a JSON object."]);
  assert.deepEqual(validateReport([]), ["The file is not a JSON object."]);
  const problems = validateReport({ foo: 1 });
  assert.equal(problems.length, 4);
  assert.ok(problems.includes("Missing summary.overallScore."));
});

test("sanitizeReport drops the absolute path and the file list", () => {
  const out = sanitizeReport(sampleReport());
  assert.equal(out.repository.path, undefined);
  assert.equal(out.repository.files, undefined);
  const text = JSON.stringify(out);
  assert.ok(!text.includes("/Users/someone"));
  assert.ok(!text.includes("acme_corp"));
  assert.equal(out.summary.overallScore, 50);
  assert.equal(out.findings.length, 4);
});

test("sanitizeReport drops unknown fields instead of passing them through", () => {
  const r = sampleReport();
  r.futureField = "x";
  r.findings[0].futureFindingField = "y";
  const out = sanitizeReport(r);
  assert.equal(out.futureField, undefined);
  assert.equal(out.findings[0].futureFindingField, undefined);
  assert.equal("recommendation" in out.findings[0], false, "omitted recommendation stays omitted");
});

test("sortFindings puts failed findings first, highest impact first", () => {
  const ids = sortFindings(sampleReport().findings).map((f) => f.id);
  assert.deepEqual(ids, ["TEST-001", "DOC-003", "AI-002", "DOC-001"]);
});

test("categoryLabel maps every category ID the CLI emits", () => {
  for (const id of ["documentation", "testing", "devops", "repository_hygiene",
    "security_foundations", "architecture_foundations", "ai_readiness"]) {
    assert.notEqual(categoryLabel(id), id, `no label for ${id}`);
  }
});

test("sanitizeReport matches demo/sanitize.jq exactly", (t) => {
  try {
    execFileSync("jq", ["--version"], { stdio: "ignore" });
  } catch {
    t.skip("jq not installed");
    return;
  }
  const filter = path.join(__dirname, "..", "sanitize.jq");
  const fromJq = JSON.parse(execFileSync("jq", ["-f", filter], { input: JSON.stringify(sampleReport()) }).toString());
  assert.deepEqual(sanitizeReport(sampleReport()), fromJq);
});
