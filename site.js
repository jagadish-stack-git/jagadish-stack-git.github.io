(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = (x, d = 0) => (x == null || Number.isNaN(+x) ? "–" : Number(x).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) document.documentElement.classList.add("no-motion");

  /* theme */
  const root = document.documentElement;
  $("#theme").addEventListener("click", () => {
    const dark = root.getAttribute("data-theme") === "dark" || (!root.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("jr-theme", next); } catch (e) {}
  });

  /* bar + progress + active link */
  const bar = $("#bar"), prog = $("#progress");
  const sections = $$("main section[id]");
  const links = $$(".links a");
  function onScroll() {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    bar.classList.toggle("scrolled", y > 8);
    prog.style.width = (h > 0 ? (y / h) * 100 : 0) + "%";
    let current = "";
    for (const s of sections) if (s.getBoundingClientRect().top < 140) current = s.id;
    links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + current));
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* clock + year */
  $("#year").textContent = new Date().getFullYear();

  /* reveal + counters */
  function count(el) {
    const to = +el.dataset.to;
    if (reduce) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1100;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = 0; requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      if (e.target.classList.contains("impact")) $$(".count", e.target).forEach(count);
      io.unobserve(e.target);
    }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
    io.observe($(".impact"));
    const st = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { $(".story:not([hidden])").classList.add("shown"); st.disconnect(); } }), { threshold: 0.4 });
    st.observe($(".stories"));
  } else {
    $$(".reveal").forEach((el) => el.classList.add("in"));
    $$(".story").forEach((s) => s.classList.add("shown"));
  }

  /* story tabs */
  const tabs = $$('.story-tabs [role="tab"]');
  function select(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = $("#" + t.getAttribute("aria-controls"));
      panel.hidden = !on;
      panel.classList.remove("shown");
      if (on) requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add("shown")));
    });
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = tabs[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      select(next); next.focus();
    });
  });

  /* live panel */
  const ago = (iso) => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? "rebuilt within the hour" : h < 36 ? `rebuilt ${Math.round(h)} h ago` : `rebuilt ${Math.round(h / 24)} days ago`; };
  const setState = (row, text, ok) => { const s = $(".state", row); s.textContent = text; s.dataset.state = ok ? "ok" : "down"; };
  const setStat = (row, k, v) => { const el = $(`[data-k="${k}"]`, row); if (el) el.textContent = v; };

  function sparkLine(svg, values) {
    if (!values.length) return;
    const W = 240, H = 40, pad = 3, lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
    const pts = values.map((v, i) => [pad + (i / (values.length - 1 || 1)) * (W - 2 * pad), H - pad - ((v - lo) / span) * (H - 2 * pad)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    const [lx, ly] = pts[pts.length - 1];
    svg.innerHTML = `<path class="area" d="${d} L${lx.toFixed(1)},${H} L${pad},${H} Z"/><path class="line" d="${d}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3"/>`;
  }
  function sparkBars(svg, values) {
    if (!values.length) return;
    const W = 240, H = 40, gap = 6, w = (W - gap * (values.length - 1)) / values.length, hi = Math.max(...values);
    svg.innerHTML = values.map((v, i) => { const h = Math.max(3, (v / hi) * (H - 2)); return `<rect x="${(i * (w + gap)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`; }).join("");
  }

  function opsboard() {
    const row = $("#row-ops"), D = window.OPSBOARD;
    if (!D) { setState(row, "not reachable", false); return; }
    const months = D.MONTHS.slice(-12);
    const recent = D.rcm.filter((r) => months.includes(r.month));
    const claims = recent.reduce((a, r) => a + r.claims, 0), denied = recent.reduce((a, r) => a + r.denied, 0);
    setStat(row, "denial", ((denied / claims) * 100).toFixed(1) + "%");
    setStat(row, "claims", fmt(D.rcm.reduce((a, r) => a + r.claims, 0) / 1000, 0) + "k");
    let n = 0, s = 0;
    Object.values(D.access).forEach((g) => g.flat().forEach((c) => { s += c.noShow * c.booked; n += c.booked; }));
    setStat(row, "noshow", ((s / n) * 100).toFixed(1) + "%");
    const monthly = D.MONTHS.map((m) => { const x = D.rcm.filter((r) => r.month === m); return x.reduce((a, r) => a + r.denied, 0) / x.reduce((a, r) => a + r.claims, 0); });
    sparkLine($(".spark", row), monthly);
    setState(row, `${D.FACILITIES.length} facilities · ${D.PAYERS.length} payers`, true);
  }

  async function carelake() {
    const row = $("#row-care");
    try {
      const r = await fetch("https://jagadish-stack-git.github.io/carelake/feeds/status.json", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const s = await r.json(), c = s.counts || {}, t = s.dbt || {};
      setStat(row, "patients", fmt(c.patients));
      setStat(row, "tests", t.tests ? `${t.tests_ok}/${t.tests}` : "–");
      const warn = $('[data-k="warnlink"]', row);
      if (warn && t.tests_warn) { warn.textContent = `${t.tests_warn} known privacy warning ↗`; warn.hidden = false; warn.title = "k-anonymity floor: expected on small weekly cohorts; see the carelake README"; }
      setStat(row, "rejects", fmt(c.rejects));
      const liveTests = $('[data-live="tests"]');
      if (liveTests && t.tests) liveTests.textContent = t.tests;
      sparkBars($(".spark", row), (s.pairs || []).slice(0, 8).map((p) => p.lift));
      setState(row, ago(s.built_at), true);
    } catch (e) {
      setState(row, "not reachable", false);
    }
  }

  async function bedsideToBilling() {
    const row = $("#row-btb");
    if (!row) return;
    try {
      const r = await fetch("https://jagadish-stack-git.github.io/bedside-to-billing/data/run.json", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const s = await r.json(), gate = s.gate || [];
      setStat(row, "gate", `${gate.filter((g) => g.passed).length}/${gate.length}`);
      const gross = (s.payer_type || []).reduce((a, p) => a + p.gross, 0);
      setStat(row, "gross", "$" + fmt(gross / 1000, 0) + "k");
      setStat(row, "alerts", fmt((s.counts || {})["gold.vitals_alerts"]));
      sparkBars($(".spark", row), (s.weekly || []).map((w) => w.gross));
      const when = new Date(String(s.last_ingest).replace(" ", "T").replace(/(\.\d+)?$/, "Z"));
      const day = Number.isNaN(+when) ? "" : when.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
      setState(row, day ? `last run ${day}` : "last run", gate.length > 0 && gate.every((g) => g.passed));
    } catch (e) {
      setState(row, "not reachable", false);
    }
  }

  carelake();
  bedsideToBilling();
  if (window.OPSBOARD) opsboard();
  else addEventListener("load", opsboard);
})();
