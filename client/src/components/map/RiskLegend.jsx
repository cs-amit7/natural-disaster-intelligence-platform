const RISK_LEVELS = [
  {
    key: "low",
    label: "Low",
    icon: "✔",
    meaning: "No significant concern",
    badgeClass: "bg-risk-low text-white",
  },
  {
    key: "medium",
    label: "Medium",
    icon: "⚠",
    meaning: "Be aware, prepare",
    badgeClass: "bg-risk-medium text-slate-950",
  },
  {
    key: "high",
    label: "High",
    icon: "⛔",
    meaning: "Take action / follow official advice",
    badgeClass: "bg-risk-high text-white",
  },
  {
    key: "stale",
    label: "Stale",
    icon: "?",
    meaning: "Data missing or older than TTL",
    badgeClass: "bg-risk-stale text-white",
  },
];

export default function RiskLegend() {
  return (
    <section
      aria-label="Risk level legend"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="text-sm font-semibold text-slate-900">Risk Legend</h2>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {RISK_LEVELS.map((item) => (
          <li key={item.key} className="flex items-center gap-2.5 text-sm text-slate-700">
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${item.badgeClass}`}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </span>
            <span className="text-xs text-slate-600">{item.meaning}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
