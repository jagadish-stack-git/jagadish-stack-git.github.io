// Reads carelake's published status feed and fills the live strip and the four facts.
(async () => {
  const el = (id) => document.getElementById(id);
  const n = (x) => (x == null ? "–" : Number(x).toLocaleString("en-US"));
  const ago = (iso) => {
    const h = (Date.now() - new Date(iso)) / 36e5;
    if (h < 1) return "within the hour";
    if (h < 48) return `${Math.round(h)} hours ago`;
    return `${Math.round(h / 24)} days ago`;
  };
  try {
    const r = await fetch("https://jagadish-stack-git.github.io/carelake/feeds/status.json", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const s = await r.json();
    const c = s.counts || {};
    const risk = (s.scrub && s.scrub.risk) || {};
    const t = s.dbt || {};
    el("live-text").textContent = `carelake rebuilt ${ago(s.built_at)}: ${n(c.patients)} synthetic patients, ${n(c.results)} results, ${n(t.tests_ok)} of ${n(t.tests)} dbt tests passing`;
    el("f-patients").textContent = n(c.patients);
    el("f-rejects").textContent = n(c.rejects);
    el("f-unique").textContent = risk.unique_share == null ? "–" : `${(risk.unique_share * 100).toFixed(1)}%`;
    el("f-tests").textContent = t.tests ? `${n(t.tests_ok)} / ${n(t.tests)}` : "–";
  } catch {
    el("live").classList.add("down");
    el("live-text").textContent = "the live project's feed is not reachable right now";
  }
})();
