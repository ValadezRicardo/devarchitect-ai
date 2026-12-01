// DevArchitect AI product page. No network calls, no storage, no trackers.
"use strict";
document.documentElement.classList.add("js");

// ---- copy keys: copy the command next to them, say so, then reset ----
document.querySelectorAll("[data-copy]").forEach((btn) => {
  const label = btn.textContent;
  btn.addEventListener("click", async () => {
    const target = document.getElementById(btn.dataset.copy);
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent.trim());
      btn.textContent = btn.dataset.done || "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(target);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      btn.textContent = btn.dataset.select || "Selected";
    }
    setTimeout(() => { btn.textContent = label; }, 2000);
  });
});

// ---- switcher: an ARIA tab set; without script every panel shows ----
document.querySelectorAll("[data-tabs]").forEach((root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  const select = (i, focus) => {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(i, false));
    t.addEventListener("keydown", (e) => {
      const n = tabs.length;
      if (e.key === "ArrowRight") select((i + 1) % n, true);
      else if (e.key === "ArrowLeft") select((i - 1 + n) % n, true);
      else if (e.key === "Home") select(0, true);
      else if (e.key === "End") select(n - 1, true);
      else return;
      e.preventDefault();
    });
  });
  select(0, false);
});

// ---- the ASCII field: one composed still on an 8 by 16 cell ----
// Left of the hero is raw input (file names from a scanned repository),
// right is resolved output (rule IDs and their status). Density is value
// noise, kept low behind the text column so no type sits on dense cells.
(function field() {
  const canvas = document.querySelector(".field");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const tone = (n) => css.getPropertyValue(n).trim();
  const tints = ["--color-glyph-1", "--color-glyph-2", "--color-glyph-3", "--color-glyph-4", "--color-accent-deep"].map(tone);
  const ramp = " .:-=+*#%@";
  const raw = ["README.md", "go.mod", "main.go", "internal/util.go", ".gitignore", "docs/adr/", "Makefile"];
  const resolved = ["DOC-001 passed", "TEST-001 failed", "DEVOPS-001 failed", "SEC-001 failed", "REPO-003 passed", "ARCH-001 failed"];
  const CW = 8, CH = 16;

  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = `12px ${tone("--font-outlier")}`;
    ctx.textBaseline = "top";
    const cols = Math.ceil(w / CW), rows = Math.ceil(h / CH);
    const box = canvas.getBoundingClientRect();
    const rel = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: b.left - box.left - 16, t: b.top - box.top - 16, r: b.right - box.left + 16, b: b.bottom - box.top + 16 };
    };
    const text = rel(document.querySelector(".hero-text"));
    const panel = rel(document.querySelector(".hero .graphite"));
    const inside = (q, x, y) => q && x >= q.l && x <= q.r && y >= q.t && y <= q.b;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * CW, y = r * CH;
        if (inside(panel, x, y)) continue;
        const n = noise(c / 14, r / 7) * 0.7 + noise(c / 5, r / 3) * 0.3;
        let d = Math.min(1, Math.max(0, (n - 0.38) * 1.9));
        if (inside(text, x, y)) d = Math.min(d * 0.5, 0.2); // only the faintest cells under type
        const idx = Math.floor(d * (ramp.length - 1));
        if (idx === 0) continue;
        ctx.fillStyle = tints[Math.min(tints.length - 1, Math.floor(d * tints.length))];
        ctx.fillText(ramp[idx], x, y);
      }
    }
    // words from the scan, in the free rows above and below the content:
    // raw file names at the top, resolved rule IDs at the foot
    const line = (words, y, x0) => {
      let x = x0;
      for (const word of words) {
        const wpx = ctx.measureText(word).width;
        if (x + wpx > w - CW * 2) break;
        const yy = y;
        if (![text, panel].some((q) => q && yy + CH > q.t && yy < q.b && x + wpx > q.l && x < q.r)) {
          ctx.clearRect(x - 4, yy, wpx + 8, CH);
          ctx.fillText(word, x, yy);
        }
        x += wpx + CW * 4;
      }
    };
    const top = text ? Math.min(text.t, panel ? panel.t : text.t) : 0;
    const foot = text ? Math.max(text.b, panel ? panel.b : text.b) : h;
    if (top > CH * 2.5) { ctx.fillStyle = tints[3]; line(raw, Math.floor((top - CH) / 2 / CH) * CH, CW * 2); }
    if (h - foot > CH * 2.5) { ctx.fillStyle = tints[4]; line(resolved, Math.floor((foot + (h - foot - CH) / 2) / CH) * CH, CW * 2); }
  }

  let t;
  const redraw = () => { clearTimeout(t); t = setTimeout(draw, 120); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw); else draw();
  window.addEventListener("resize", redraw);
})();
