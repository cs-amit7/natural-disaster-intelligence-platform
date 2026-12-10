import IndiaMap from "../components/map/IndiaMap.jsx";
import RiskLegend from "../components/map/RiskLegend.jsx";

export default function HomePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Natural Disaster Intelligence Platform
          </h1>
          <p className="text-sm text-slate-600">
            Multi-hazard monitoring map for India. Risk layers will appear once ingestion is enabled.
          </p>
        </div>
      </div>

      <IndiaMap />
      <RiskLegend />
    </div>
  );
}
