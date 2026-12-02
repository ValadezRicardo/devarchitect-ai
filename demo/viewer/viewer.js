// DevArchitect AI — local report viewer.
//
// Renders a JSON report produced by `devarchitect analyze --format json`.
// Everything happens in the browser tab: the file is read with FileReader,
// never uploaded, and index.html's Content-Security-Policy sets
// connect-src 'none' so the page cannot make network requests at all.
//
// The pure functions (validateReport, sanitizeReport, sortFindings) are
// exported for Node so viewer.test.mjs can exercise them without a DOM.
"use strict";

const STATUS_ORDER = { failed: 0, error: 1, skipped: 2, passed: 3 };
const IMPACT_ORDER = { critical: 0, high: 1, medium: 2, low: 3, "": 4 };

const CATEGORY_LABELS = {
  documentation: "Documentation",
  testing: "Testing",
  devops: "DevOps",
  repository_hygiene: "Repository Hygiene",
  security_foundations: "Security Foundations",
  architecture_foundations: "Architecture Foundations",
  ai_readiness: "AI Readiness",
};

function categoryLabel(id) {
  return CATEGORY_LABELS[id] || id;
}

// validateReport returns a list of problems; an empty list means the value
// has the fields this viewer reads. It checks shape, not semantics.
function validateReport(r) {
  const problems = [];
  if (r === null || typeof r !== "object" || Array.isArray(r)) {
    return ["The file is not a JSON object."];
  }
  if (!r.summary || typeof r.summary.overallScore !== "number") {
    problems.push("Missing summary.overallScore.");
  }
  if (!Array.isArray(r.categoryScores)) problems.push("Missing categoryScores array.");
  if (!Array.isArray(r.findings)) problems.push("Missing findings array.");
  if (!r.repository || typeof r.repository.name !== "string") {
    problems.push("Missing repository.name.");
  }
  return problems;
}

// sanitizeReport mirrors demo/sanitize.jq: an allowlist of the fields that
// may leave the machine that ran the scan. Keep the two in sync.
function sanitizeReport(r) {
  const pick = (obj, keys) => {
    const out = {};
    for (const k of keys) if (obj && Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];
    return out;
  };
  return {
    metadata: { generatedAt: r.metadata?.generatedAt, toolVersion: r.metadata?.toolVersion },
    repository: {
      name: r.repository?.name,
      fileCount: r.repository?.fileCount,
      languages: r.repository?.languages,
    },
    summary: r.summary,
    categoryScores: r.categoryScores,
    findings: (r.findings || []).map((f) =>
      pick(f, ["id", "category", "title", "description", "status", "evidence",
        "recommendation", "impact", "score", "maxScore"])),
    recommendations: r.recommendations,
  };
}

// sortFindings puts what needs attention first: failed/error before
// skipped/passed, then by impact, then by rule ID — the same spirit as the
// CLI's recommendation ordering. It returns a new array.
function sortFindings(findings) {
  return [...findings].sort((a, b) =>
    (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
    (IMPACT_ORDER[a.impact || ""] ?? 9) - (IMPACT_ORDER[b.impact || ""] ?? 9) ||
    String(a.id).localeCompare(String(b.id)));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { validateReport, sanitizeReport, sortFindings, categoryLabel };
}

// ---------------------------------------------------------------- DOM ----

if (typeof document !== "undefined") {
  const $ = (sel) => document.querySelector(sel);
  let current = null;
  let filter = "all";

  // el builds elements with textContent only, never innerHTML, so text from
  // a report can't inject markup into the page.
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") node.className = v;
      else if (k.startsWith("data-")) node.setAttribute(k, v);
      else node[k] = v;
    }
    for (const c of children) {
      if (c === null || c === undefined || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  function scoreBand(pct) {
    if (pct >= 75) return "good";
    if (pct >= 40) return "warn";
    return "bad";
  }

  function renderHeader(r) {
    const langs = (r.repository.languages || []).map((l) => `${l.name} (${l.fileCount})`).join(", ") || "none detected";
    $("#repo-name").textContent = r.repository.name;
    $("#repo-meta").textContent =
      `${r.repository.fileCount ?? "?"} files analyzed · Languages: ${langs} · ` +
      `DevArchitect AI ${r.metadata?.toolVersion ?? "?"} · ${r.metadata?.generatedAt ?? ""}`;
    const s = r.summary;
    const overall = $("#overall");
    overall.textContent = s.overallScore;
    overall.dataset.band = scoreBand(s.overallScore);
    $("#overall-points").textContent =
      `${s.earnedPoints} of ${s.applicablePoints} applicable points earned`;
  }

  function renderCategories(r) {
    const body = $("#categories tbody");
    body.replaceChildren();
    for (const c of r.categoryScores) {
      const bar = el("div", { class: "bar" }, el("span", { class: "fill", "data-band": scoreBand(c.percentage) }));
      bar.firstChild.style.width = `${Math.max(0, Math.min(100, c.percentage))}%`;
      const counts = [`${c.passedRules} passed`, `${c.failedRules} failed`];
      if (c.skippedRules) counts.push(`${c.skippedRules} skipped`);
      if (c.errorRules) counts.push(`${c.errorRules} error`);
      body.append(el("tr", {},
        el("th", { scope: "row" }, categoryLabel(c.category)),
        el("td", { class: "num" }, `${c.percentage}`),
        el("td", {}, bar),
        el("td", { class: "num muted" }, `${c.score}/${c.maxScore} pts`),
        el("td", { class: "muted" }, counts.join(" · "))));
    }
  }

  function renderFindings(r) {
    const list = $("#findings-list");
    list.replaceChildren();
    const counts = { all: r.findings.length, failed: 0, passed: 0, skipped: 0, error: 0 };
    for (const f of r.findings) counts[f.status] = (counts[f.status] || 0) + 1;
    for (const btn of document.querySelectorAll("[data-filter]")) {
      const k = btn.dataset.filter;
      btn.textContent = `${btn.dataset.label} (${counts[k] || 0})`;
      btn.setAttribute("aria-pressed", String(k === filter));
    }
    const shown = sortFindings(r.findings).filter((f) => filter === "all" || f.status === filter);
    if (shown.length === 0) {
      list.append(el("p", { class: "muted" }, "No findings with this status."));
      return;
    }
    for (const f of shown) {
      list.append(el("details", { class: "finding", open: f.status === "failed" && f.impact === "critical" },
        el("summary", {},
          el("span", { class: "badge", "data-status": f.status }, f.status.toUpperCase()),
          el("code", {}, f.id),
          el("span", { class: "title" }, f.title),
          el("span", { class: "muted right" },
            `${categoryLabel(f.category)}${f.impact ? " · " + f.impact + " impact" : ""} · ${f.score}/${f.maxScore} pts`)),
        el("dl", {},
          el("dt", {}, "Evidence"), el("dd", {}, f.evidence),
          f.recommendation ? el("dt", {}, "Recommendation") : null,
          f.recommendation ? el("dd", {}, f.recommendation) : null,
          el("dt", {}, "What this rule checks"), el("dd", { class: "muted" }, f.description))));
    }
  }

  function renderRecommendations(r) {
    const ol = $("#recommendations");
    ol.replaceChildren();
    const recs = r.recommendations || [];
    if (recs.length === 0) ol.append(el("li", { class: "muted" }, "No recommendations — every applicable rule passed."));
    for (const text of recs) ol.append(el("li", {}, text));
  }

  function render(r) {
    current = r;
    renderHeader(r);
    renderCategories(r);
    renderFindings(r);
    renderRecommendations(r);
    $("#empty").hidden = true;
    $("#report").hidden = false;
    $("#error").hidden = true;
  }

  function showError(msg) {
    const box = $("#error");
    box.textContent = msg;
    box.hidden = false;
  }

  function loadFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (e) {
        showError(`${file.name} is not valid JSON: ${e.message}`);
        return;
      }
      const problems = validateReport(parsed);
      if (problems.length) {
        showError(`${file.name} doesn't look like a DevArchitect AI report. ${problems.join(" ")}`);
        return;
      }
      render(parsed);
    };
    reader.onerror = () => showError(`Could not read ${file.name}.`);
    reader.readAsText(file);
  }

  function downloadSanitized() {
    if (!current) return;
    const blob = new Blob([JSON.stringify(sanitizeReport(current), null, 2) + "\n"], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `${current.repository.name}.sanitized.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
  }

  $("#file").addEventListener("change", (e) => loadFile(e.target.files[0]));
  $("#download").addEventListener("click", downloadSanitized);
  for (const btn of document.querySelectorAll("[data-filter]")) {
    btn.addEventListener("click", () => {
      filter = btn.dataset.filter;
      if (current) renderFindings(current);
    });
  }
  const drop = document.body;
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("dragging"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("dragging"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("dragging");
    loadFile(e.dataTransfer.files[0]);
  });
}
