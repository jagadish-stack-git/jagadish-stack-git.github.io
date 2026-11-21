/* The interactive bits. Synthetic data comes from data.js (seeded); the carelake
   section reads that project's published feed. */
(() => {
  const D = window.PORTFOLIO_DATA;
  const el = (id) => document.getElementById(id);
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const fmt = (x, d = 0) => (x == null || Number.isNaN(x) ? "–" : Number(x).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }));
  const pct = (x, d = 1) => (x == null ? "–" : `${(x * 100).toFixed(d)}%`);
  const charts = {};

  // ---------- theme ----------
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem("theme"); } catch { return null; } })();
  if (saved) root.setAttribute("data-theme", saved);
  el("theme").addEventListener("click", () => {
    const dark = root.getAttribute("data-theme") === "dark" || (!root.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch {}
    restyleCharts();
  });

  function palette() {
    return { ink: css("--ink"), ink2: css("--ink-2"), rule: css("--rule"), green: css("--green"), gold: css("--gold"), rose: css("--rose"), soft: css("--green-soft") };
  }
  const SERIES = () => [palette().green, palette().gold, palette().rose, "#4f7cac", "#8a6fb1"];
  function base() {
    const p = palette();
    return {
      responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
      plugins: { legend: { labels: { color: p.ink2, boxWidth: 10, font: { size: 11 } } }, tooltip: { backgroundColor: p.ink, titleColor: css("--bg"), bodyColor: css("--bg") } },
      scales: { x: { ticks: { color: p.ink2, font: { size: 11 } }, grid: { color: p.rule } }, y: { ticks: { color: p.ink2, font: { size: 11 } }, grid: { color: p.rule } } },
    };
  }
  function make(id, cfg) {
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(el(id), cfg);
    return charts[id];
  }
  function restyleCharts() { renderRcm(); renderAccess(); if (window.__carelake) renderCarelake(window.__carelake.s, window.__carelake.h); }

  // ---------- revenue cycle ----------
  D.FACILITIES.forEach((f) => el("f-fac").insertAdjacentHTML("beforeend", `<option>${f}</option>`));
  D.PAYERS.forEach((p) => el("f-payer").insertAdjacentHTML("beforeend", `<option>${p}</option>`));
  ["f-fac", "f-payer", "f-window"].forEach((id) => el(id).addEventListener("change", renderRcm));

  function rcmRows() {
    const fac = el("f-fac").value, pay = el("f-payer").value, n = +el("f-window").value;
    const months = D.MONTHS.slice(-n);
    return { months, rows: D.rcm.filter((r) => months.includes(r.month) && (fac === "all" || r.facility === fac) && (pay === "all" || r.payer === pay)), fac, pay };
  }
  function agg(rows) {
    const claims = rows.reduce((a, r) => a + r.claims, 0);
    const denied = rows.reduce((a, r) => a + r.denied, 0);
    const w = (k) => rows.reduce((a, r) => a + r[k] * r.claims, 0) / (claims || 1);
    return { claims, denied, denialRate: denied / (claims || 1), arDays: w("arDays"), chargeLag: w("chargeLag"), cleanClaim: w("cleanClaim"), charges: rows.reduce((a, r) => a + r.charges, 0) };
  }
  function renderRcm() {
    const { months, rows, fac, pay } = rcmRows();
    const half = Math.floor(months.length / 2);
    const recent = agg(rows.filter((r) => months.slice(half).includes(r.month)));
    const earlier = agg(rows.filter((r) => months.slice(0, half).includes(r.month)));
    const all = agg(rows);
    const delta = (a, b, lowerIsBetter, unit = "pt") => {
      const d = a - b;
      const cls = Math.abs(d) < 1e-9 ? "flat" : (d < 0) === lowerIsBetter ? "good" : "bad";
      const txt = unit === "pt" ? `${d > 0 ? "+" : ""}${(d * 100).toFixed(1)} pt` : `${d > 0 ? "+" : ""}${d.toFixed(1)} ${unit}`;
      return `<div class="d ${cls}">${txt} vs earlier half of window</div>`;
    };
    el("kpis").innerHTML = [
      ["Denial rate", pct(all.denialRate), delta(recent.denialRate, earlier.denialRate, true)],
      ["A/R days", fmt(all.arDays, 1), delta(recent.arDays, earlier.arDays, true, "days")],
      ["Charge lag", `${fmt(all.chargeLag, 1)} d`, delta(recent.chargeLag, earlier.chargeLag, true, "days")],
      ["Clean-claim rate", pct(all.cleanClaim), delta(recent.cleanClaim, earlier.cleanClaim, false)],
    ].map(([k, v, d]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div>${d}</div>`).join("");
    el("f-hint").textContent = `${fmt(all.claims)} claims · ${fmt(all.denied)} denied · $${fmt(all.charges / 1e6, 1)}M charges · ${fac === "all" ? "all facilities" : fac} · ${pay === "all" ? "all payers" : pay}`;

    const colors = SERIES();
    const payers = pay === "all" ? D.PAYERS : [pay];
    make("c-denial", {
      type: "line",
      data: { labels: months, datasets: payers.map((p, i) => ({ label: p, borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], tension: .3, pointRadius: 2, borderWidth: 2,
        data: months.map((m) => { const rs = rows.filter((r) => r.month === m && r.payer === p); const a = agg(rs); return rs.length ? +(a.denialRate * 100).toFixed(2) : null; }) })) },
      options: { ...base(), scales: { ...base().scales, y: { ...base().scales.y, ticks: { ...base().scales.y.ticks, callback: (v) => v + "%" } } } },
    });
    make("c-ar", {
      type: "bar",
      data: { labels: months, datasets: [
        { type: "bar", label: "A/R days", yAxisID: "y", backgroundColor: colors[0], borderRadius: 4, data: months.map((m) => +agg(rows.filter((r) => r.month === m)).arDays.toFixed(1)) },
        { type: "line", label: "Charge lag (days)", yAxisID: "y1", borderColor: colors[1], backgroundColor: colors[1], tension: .3, pointRadius: 2, borderWidth: 2, data: months.map((m) => +agg(rows.filter((r) => r.month === m)).chargeLag.toFixed(1)) },
      ] },
      options: { ...base(), scales: { ...base().scales, y1: { position: "right", ticks: { color: palette().ink2, font: { size: 11 } }, grid: { drawOnChartArea: false } } } },
    });
    const facs = fac === "all" ? D.FACILITIES : [fac];
    make("c-aging", {
      type: "bar",
      data: { labels: ["0–30", "31–60", "61–90", "91–120", "120+"], datasets: facs.map((f, i) => ({ label: f, backgroundColor: colors[i % colors.length], borderRadius: 4, data: D.aging[f].map((x) => +(x * 100).toFixed(1)) })) },
      options: { ...base(), scales: { ...base().scales, y: { ...base().scales.y, ticks: { ...base().scales.y.ticks, callback: (v) => v + "%" } } } },
    });
    const reasons = D.DENIAL_REASONS.map((_, k) => rows.reduce((a, r) => a + r.reasons[k] * r.denied, 0) / (all.denied || 1));
    const order = reasons.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    make("c-reasons", {
      type: "bar",
      data: { labels: order.map(([, i]) => D.DENIAL_REASONS[i]), datasets: [{ label: "share of denials", backgroundColor: colors[0], borderRadius: 4, data: order.map(([v]) => +(v * 100).toFixed(1)) }] },
      options: { ...base(), indexAxis: "y", plugins: { ...base().plugins, legend: { display: false } }, scales: { ...base().scales, x: { ...base().scales.x, ticks: { ...base().scales.x.ticks, callback: (v) => v + "%" } } } },
    });
  }

  // ---------- patient access ----------
  D.DEPTS.forEach((d) => el("a-dept").insertAdjacentHTML("beforeend", `<option>${d}</option>`));
  ["a-dept", "a-metric"].forEach((id) => el(id).addEventListener("change", renderAccess));
  const METRIC = { noShow: ["No-show rate", (c) => c.noShow, (v) => pct(v, 0), true], cancel: ["Cancellation rate", (c) => c.cancel, (v) => pct(v, 0), true], fill: ["Template fill rate", (c) => c.fill, (v) => pct(v, 0), false], booked: ["Booked visits", (c) => c.booked, (v) => fmt(v), false] };
  function mix(a, b, t) {
    const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16)), pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
    return `rgb(${pa.map((x, i) => Math.round(x + (pb[i] - x) * t)).join(",")})`;
  }
  function renderAccess() {
    const dept = el("a-dept").value, key = el("a-metric").value;
    const [name, get, show, higherIsWorse] = METRIC[key];
    const grid = D.access[dept];
    const vals = grid.flat().map(get);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    el("a-title").textContent = `${name} by weekday and hour · ${dept}`;
    el("a-sub").textContent = name.toLowerCase();
    const c0 = css("--heat-0"), c1 = css("--heat-1");
    let html = `<div></div>` + D.HOURS.map((h) => `<div class="h">${h > 12 ? h - 12 : h}${h >= 12 ? "p" : "a"}</div>`).join("");
    D.DAYS.forEach((day, di) => {
      html += `<div class="d">${day}</div>` + D.HOURS.map((h, hi) => {
        const c = grid[di][hi], v = get(c), t = hi === lo ? 0 : (v - lo) / (hi - lo || 1);
        const dark = t > 0.6;
        return `<div class="c" style="background:${mix(c0, c1, t)};color:${dark ? "#fff" : "inherit"}" data-tip="${day} ${h}:00 · ${name.toLowerCase()} ${show(v)} · ${c.booked} booked">${show(v)}</div>`;
      }).join("");
    });
    el("heat").innerHTML = html;
    el("a-legend").innerHTML = `<span>${show(lo)}</span><i></i><span>${show(hi)}</span><span>· ${higherIsWorse ? "darker is worse" : "darker is higher"}</span>`;
    const byDay = D.DAYS.map((_, di) => { const cells = grid[di]; const booked = cells.reduce((a, c) => a + c.booked, 0); return key === "booked" ? booked : cells.reduce((a, c) => a + get(c) * c.booked, 0) / booked; });
    el("a-hint").textContent = `${fmt(grid.flat().reduce((a, c) => a + c.booked, 0))} booked visits in the sample week · ${dept}`;
    make("c-day", {
      type: "bar",
      data: { labels: D.DAYS, datasets: [{ label: name, backgroundColor: SERIES()[0], borderRadius: 6, data: byDay.map((v) => key === "booked" ? v : +(v * 100).toFixed(1)) }] },
      options: { ...base(), plugins: { ...base().plugins, legend: { display: false } }, scales: { ...base().scales, y: { ...base().scales.y, ticks: { ...base().scales.y.ticks, callback: (v) => key === "booked" ? v : v + "%" } } } },
    });
  }

  // ---------- carelake (live) ----------
  async function feed(name) {
    const r = await fetch(`https://jagadish-stack-git.github.io/carelake/feeds/${name}.json`, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  const ago = (iso) => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? "within the hour" : h < 48 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`; };
  function renderCarelake(s, h) {
    const c = s.counts || {}, risk = (s.scrub && s.scrub.risk) || {}, t = s.dbt || {}, g = s.care_gaps || {};
    el("live-text").textContent = `carelake rebuilt ${ago(s.built_at)}: ${fmt(c.patients)} synthetic patients, ${fmt(c.results)} results, ${fmt(t.tests_ok)} of ${fmt(t.tests)} dbt tests passing`;
    el("cl-kpis").innerHTML = [
      ["Patients in the lake", fmt(c.patients), `${(s.cohorts || []).length} cohort(s)`],
      ["Rows rejected at the door", fmt(c.rejects), "kept with reasons, never dropped"],
      ["Still unique after scrubbing", pct(risk.unique_share), `on ${risk.quasi_identifiers || "six quasi-identifiers"}`],
      ["dbt tests", t.tests ? `${fmt(t.tests_ok)} / ${fmt(t.tests)}` : "–", `${fmt(t.models)} models, built ${ago(s.built_at)}`],
    ].map(([k, v, d]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="d flat">${d}</div></div>`).join("");
    const colors = SERIES();
    const pairs = (s.pairs || []).slice(0, 8);
    make("c-pairs", {
      type: "bar",
      data: { labels: pairs.map((p) => `${p.bucket_a} + ${p.bucket_b}`), datasets: [{ label: "lift", backgroundColor: colors[0], borderRadius: 4, data: pairs.map((p) => p.lift) }] },
      options: { ...base(), indexAxis: "y", plugins: { ...base().plugins, legend: { display: false }, tooltip: { ...base().plugins.tooltip, callbacks: { label: (x) => ` lift ${x.raw}× · ${fmt(pairs[x.dataIndex].both_n)} patients with both` } } } },
    });
    const byPayer = g.by_payer || [];
    make("c-gaps", {
      type: "bar",
      data: { labels: byPayer.map((r) => `${r.payer_class} (${r.diabetics})`), datasets: [
        { label: "statin within 365 days", backgroundColor: colors[0], borderRadius: 4, data: byPayer.map((r) => +((r.statin_share || 0) * 100).toFixed(1)) },
        { label: "HbA1c within 90 days", backgroundColor: colors[1], borderRadius: 4, data: byPayer.map((r) => +((r.a1c_share || 0) * 100).toFixed(1)) },
      ] },
      options: { ...base(), scales: { ...base().scales, y: { ...base().scales.y, ticks: { ...base().scales.y.ticks, callback: (v) => v + "%" } } } },
    });
    const ledger = (s.scrub && s.scrub.ledger) || [];
    make("c-scrub", {
      type: "bar",
      data: { labels: ledger.map((l) => l.table_name), datasets: [
        { label: "ids hashed", backgroundColor: colors[0], borderRadius: 4, data: ledger.map((l) => l.ids_hashed) },
        { label: "dates offset", backgroundColor: colors[1], borderRadius: 4, data: ledger.map((l) => l.dates_offset) },
      ] },
      options: { ...base(), scales: { ...base().scales, y: { ...base().scales.y, type: "logarithmic", ticks: { ...base().scales.y.ticks, callback: (v) => fmt(v) } } } },
    });
    make("c-hist", {
      type: "line",
      data: { labels: h.map((p) => p.week), datasets: [{ label: "patients", borderColor: colors[0], backgroundColor: palette().soft, fill: true, tension: .3, pointRadius: 4, data: h.map((p) => p.patients) }] },
      options: { ...base(), plugins: { ...base().plugins, legend: { display: false } } },
    });
  }
  (async () => {
    try {
      const [s, h] = await Promise.all([feed("status"), feed("history")]);
      window.__carelake = { s, h };
      renderCarelake(s, h);
    } catch {
      el("live").classList.add("down");
      el("live-text").textContent = "the live project's feed is not reachable right now";
      el("cl-kpis").innerHTML = `<div class="kpi"><div class="k">feed</div><div class="v">offline</div><div class="d flat">try again in a minute</div></div>`;
    }
  })();

  // ---------- tuning log ----------
  let sortKey = "cut", sortDir = -1;
  function renderTune() {
    const rows = D.queries.map((q) => ({ ...q, cut: 1 - q.after / q.before }));
    rows.sort((a, b) => (a[sortKey] > b[sortKey] ? 1 : -1) * sortDir);
    const maxB = Math.max(...rows.map((r) => r.before));
    el("tune").querySelector("tbody").innerHTML = rows.map((r) => `<tr><td>${r.name}</td><td class="r">${r.before.toFixed(1)} min</td><td class="r">${r.after.toFixed(1)} min<span class="bar"><i style="width:${(r.after / maxB) * 100}%"></i></span></td><td class="r">−${Math.round(r.cut * 100)}%</td><td class="note">${r.note}</td></tr>`).join("");
    const avgB = rows.reduce((a, r) => a + r.before, 0) / rows.length, avgA = rows.reduce((a, r) => a + r.after, 0) / rows.length;
    el("tune-summary").innerHTML = `<span><b>${avgB.toFixed(1)}</b>min average before</span><span><b>${avgA.toFixed(1)}</b>min average after</span><span><b>−${Math.round((1 - avgA / avgB) * 100)}%</b>across nine queries</span>`;
  }
  el("tune").querySelectorAll("th[data-k]").forEach((th) => th.addEventListener("click", () => { const k = th.dataset.k; sortDir = sortKey === k ? -sortDir : k === "name" ? 1 : -1; sortKey = k; renderTune(); }));

  // ---------- chooser ----------
  const picks = {};
  document.querySelectorAll(".opts").forEach((g) => g.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", "false"));
    b.setAttribute("aria-pressed", "true");
    picks[g.dataset.q] = b.dataset.v;
    verdict();
  })));
  function verdict() {
    const { who, fresh, interact } = picks;
    if (!who || !fresh || !interact) return;
    let tool, why, also = "";
    if (who === "front" && interact === "list") { tool = "Reporting Workbench"; why = "A worklist for people inside Epic who act on each row right now. Real-time, row-level, with the actions built in."; also = "Radar if they want it on a tile."; }
    else if (who === "front" || (fresh === "now" && interact === "glance")) { tool = "Radar dashboard"; why = "Operational KPIs on an Epic dashboard, refreshed from the live system, for people who glance between tasks."; also = "Reporting Workbench underneath for the drill-down list."; }
    else if (interact === "slice" && fresh !== "history") { tool = "SlicerDicer on Cogito"; why = "Self-service exploration over curated data models; analysts and managers filter and pivot without waiting for a report."; also = "A Clarity extract when they need every column."; }
    else if (who === "analyst" && fresh === "history") { tool = "Clarity SQL extract"; why = "Detailed history with every column, for analysts who will keep working the data in SQL or Excel."; also = "Caboodle if the dataset should be reused by others."; }
    else if (who === "leader" && interact === "glance") { tool = "Power BI scorecard"; why = "KPIs, trends and period comparisons for leadership, governed with row-level security and scheduled refresh, fed from Caboodle or a data mart."; also = "Radar for the in-Epic operational version."; }
    else if (fresh === "history") { tool = "Caboodle dataset + Power BI"; why = "A reusable analytics dataset for trends over months, with Power BI on top for the people who need to slice it."; also = "SlicerDicer for ad-hoc questions on the same model."; }
    else { tool = "SlicerDicer on Cogito"; why = "Interactive and current enough for most exploration; promote to Power BI once the questions settle."; also = "Reporting Workbench for the actionable list."; }
    el("verdict").innerHTML = `<h4>${tool}</h4><p>${why}</p><p class="also"><b>Also consider:</b> ${also}</p>`;
  }

  // ---------- SQL tabs ----------
  const SQL = {
    readmit: `-- 30-day all-cause readmission, written to be audited.
-- Each CTE is a table a clinical lead can ask to see.
with index_stays as (
    select encounter_key, patient_key, discharge_ts
    from fact_encounter
    where setting = 'IMP' and status = 'finished'
      and discharge_disposition not in ('expired', 'left_ama', 'transfer_acute')
),
exclusions as (            -- planned readmissions and same-day transfers
    select i.encounter_key
    from index_stays i
    join fact_procedure p on p.encounter_key = i.encounter_key
    where p.planned_flag = 1
),
denominator as (
    select i.* from index_stays i
    left join exclusions x using (encounter_key)
    where x.encounter_key is null
),
numerator as (             -- next inpatient admission within 30 days
    select d.encounter_key
    from denominator d
    join fact_encounter n
      on n.patient_key = d.patient_key
     and n.setting = 'IMP'
     and n.admit_ts >  d.discharge_ts
     and n.admit_ts <= d.discharge_ts + interval '30 day'
    group by d.encounter_key
)
select count(*)                      as denominator,
       count(n.encounter_key)        as numerator,
       count(n.encounter_key) * 1.0 / count(*) as readmission_rate
from denominator d
left join numerator n using (encounter_key);`,
    ed: `-- ED revisit within 72 hours of discharge from the ED.
with ed_visits as (
    select encounter_key, patient_key, discharge_ts
    from fact_encounter
    where setting = 'EMER' and status = 'finished'
      and discharge_disposition = 'home'      -- admitted patients are not "discharged from the ED"
),
revisit as (
    select v.encounter_key
    from ed_visits v
    join fact_encounter r
      on r.patient_key = v.patient_key
     and r.setting = 'EMER'
     and r.arrive_ts >  v.discharge_ts
     and r.arrive_ts <= v.discharge_ts + interval '72 hour'
    group by v.encounter_key
)
select count(*)                        as ed_discharges,
       count(r.encounter_key)          as revisits_72h,
       count(r.encounter_key) * 1.0 / count(*) as revisit_rate
from ed_visits v
left join revisit r using (encounter_key);`,
    a1c: `-- HbA1c control: diabetics with a most-recent A1c under 8.0% in the year.
with diabetics as (
    select distinct patient_key
    from fact_condition
    where code in ('44054006')            -- type 2 diabetes (SNOMED)
      and onset_ts < date '2026-01-01'
),
last_a1c as (
    select patient_key, value_num,
           row_number() over (partition by patient_key order by result_ts desc) as rn
    from fact_observation
    where loinc = '4548-4'                -- Hemoglobin A1c/Hemoglobin.total
      and result_ts >= date '2025-01-01' and result_ts < date '2026-01-01'
),
denominator as (select patient_key from diabetics),
numerator as (
    select l.patient_key
    from last_a1c l join diabetics using (patient_key)
    where l.rn = 1 and l.value_num < 8.0
),
no_result as (                            -- reported separately, never silently counted as uncontrolled
    select d.patient_key from denominator d
    left join last_a1c l on l.patient_key = d.patient_key and l.rn = 1
    where l.patient_key is null
)
select (select count(*) from denominator) as denominator,
       (select count(*) from numerator)   as numerator,
       (select count(*) from no_result)   as no_a1c_on_file;`,
  };
  function showTab(key) {
    document.querySelectorAll('[role="tab"]').forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === key)));
    el("code").textContent = SQL[key];
  }
  document.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));
  el("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(el("code").textContent); el("copy").textContent = "Copied"; setTimeout(() => (el("copy").textContent = "Copy"), 1500); } catch {}
  });

  // ---------- go ----------
  renderRcm();
  renderAccess();
  renderTune();
  showTab("readmit");
})();
