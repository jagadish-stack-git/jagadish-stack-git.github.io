// Synthetic datasets for the interactive sections. Seeded, so every visitor
// sees the same numbers. Patterned on the metrics I report at work; none of
// it is real patient, payer or hospital data.
(function () {
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r = rng(20261121);
  const norm = (m, sd) => m + sd * (r() + r() + r() + r() - 2);

  const FACILITIES = ["Main campus", "North hospital", "East clinic", "Surgery center"];
  const PAYERS = ["Medicare", "Medicaid", "Commercial", "Managed care", "Self-pay"];
  const MONTHS = [];
  for (let i = 17; i >= 0; i--) {
    const d = new Date(Date.UTC(2026, 10 - i, 1));
    MONTHS.push(d.toISOString().slice(0, 7));
  }
  const DENIAL_REASONS = ["Eligibility / coverage", "Prior authorization", "Medical necessity", "Duplicate claim", "Timely filing", "Coding / modifier", "Missing information"];

  // revenue cycle: one row per facility x payer x month
  const payerBias = { Medicare: 0.07, Medicaid: 0.11, Commercial: 0.085, "Managed care": 0.095, "Self-pay": 0.16 };
  const facBias = { "Main campus": 1.0, "North hospital": 1.08, "East clinic": 0.92, "Surgery center": 0.85 };
  const rcm = [];
  MONTHS.forEach((m, i) => {
    const seasonal = 1 + 0.06 * Math.sin((i / 12) * Math.PI * 2);
    const improvement = 1 - 0.18 * (i / 17); // a slow improvement over the window, like a real initiative
    FACILITIES.forEach((f) => {
      PAYERS.forEach((p) => {
        const claims = Math.round(norm(f === "Main campus" ? 2400 : f === "North hospital" ? 1500 : f === "East clinic" ? 900 : 600, 90) * (p === "Commercial" ? 1.3 : p === "Self-pay" ? 0.4 : 1));
        const denialRate = Math.max(0.02, payerBias[p] * facBias[f] * seasonal * improvement + norm(0, 0.008));
        const denied = Math.round(claims * denialRate);
        const arDays = Math.max(22, norm(44 * facBias[f] * (p === "Medicaid" ? 1.15 : p === "Self-pay" ? 1.4 : 1) * (1 - 0.1 * (i / 17)), 2.2));
        const chargeLag = Math.max(1.5, norm(4.6 * facBias[f] * (1 - 0.12 * (i / 17)), 0.5));
        const cleanClaim = Math.min(0.99, 1 - denialRate * 1.6 - norm(0, 0.01));
        const charges = claims * norm(1850, 60);
        const reasons = DENIAL_REASONS.map((_, k) => Math.max(0, norm([0.26, 0.2, 0.16, 0.08, 0.1, 0.12, 0.08][k], 0.03)));
        const sum = reasons.reduce((a, b) => a + b, 0);
        rcm.push({ month: m, facility: f, payer: p, claims, denied, denialRate, arDays, chargeLag, cleanClaim, charges, reasons: reasons.map((x) => x / sum) });
      });
    });
  });
  // AR aging buckets per facility (share of AR dollars)
  const aging = {};
  FACILITIES.forEach((f) => {
    const base = [0.46, 0.22, 0.13, 0.09, 0.1].map((x) => x * (1 + norm(0, 0.05)));
    const s = base.reduce((a, b) => a + b, 0);
    aging[f] = base.map((x) => x / s);
  });

  // patient access: visits and no-shows by department x weekday x hour
  const DEPTS = ["Primary care", "Cardiology", "Orthopedics", "Imaging", "Behavioral health"];
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  const deptNoShow = { "Primary care": 0.11, Cardiology: 0.08, Orthopedics: 0.09, Imaging: 0.13, "Behavioral health": 0.19 };
  const access = {};
  DEPTS.forEach((d) => {
    access[d] = DAYS.map((day, di) =>
      HOURS.map((h) => {
        const hourShape = h <= 8 ? 1.25 : h >= 16 ? 1.2 : h === 12 ? 1.1 : 0.95;
        const dayShape = di === 0 ? 1.15 : di === 5 ? 1.3 : 1;
        const booked = Math.max(4, Math.round(norm(di === 5 ? 9 : 22, 4) * (h === 12 ? 0.6 : 1)));
        const noShow = Math.min(0.45, Math.max(0.02, deptNoShow[d] * hourShape * dayShape + norm(0, 0.02)));
        const cancel = Math.min(0.3, Math.max(0.01, 0.07 * (h <= 8 ? 1.2 : 1) + norm(0, 0.015)));
        const fill = Math.min(1, Math.max(0.55, norm(0.86, 0.06) * (di === 5 ? 0.8 : 1)));
        return { booked, noShow, cancel, fill };
      })
    );
  });

  // clarity tuning log: nine queries, illustrative per-query figures consistent with the 12 -> 5 minute average
  const queries = [
    ["Denials by payer and reason, rolling 90 days", 14.8, 5.6, "CTE refactor, pushed payer filter into the first step"],
    ["Charge lag by department, daily", 11.2, 4.1, "Temp-table staging for the charge detail join"],
    ["A/R aging snapshot", 16.5, 7.4, "Replaced correlated subqueries with a windowed CTE"],
    ["OR utilization by room and surgeon", 9.8, 4.4, "Join order and an index hint the plan was missing"],
    ["Ambulatory visit volume by provider", 8.4, 3.2, "Removed a DISTINCT that hid a fan-out join"],
    ["No-show and cancellation detail", 12.9, 5.8, "Pre-aggregated appointment status in a staging table"],
    ["HB/PB claim status reconciliation", 15.1, 6.3, "Split a 2,000-line query into four staged steps"],
    ["Anesthesia coverage by case", 10.3, 4.0, "Filtered dates in the seek predicate, not after"],
    ["Clinical quality measure extract", 9.9, 4.5, "Replaced row-by-row functions with set-based logic"],
  ].map(([name, before, after, note]) => ({ name, before, after, note }));

  window.PORTFOLIO_DATA = { FACILITIES, PAYERS, MONTHS, DENIAL_REASONS, rcm, aging, DEPTS, DAYS, HOURS, access, queries };
})();
