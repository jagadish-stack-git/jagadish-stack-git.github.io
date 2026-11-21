// The Clarity tuning log behind the sortable table. Per-query figures are
// illustrative and sum to the real before and after averages.
(function () {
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
  window.PORTFOLIO_DATA = { queries };
})();
