import { useEffect, useRef } from "react";
import L from "leaflet";
import "./leafletSetup.js";

const INDIA_CENTER = [22.5937, 78.9629];
const DEFAULT_ZOOM = 5;
const DEFAULT_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

export default function IndiaMap() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const tileUrl = import.meta.env.VITE_MAP_TILE_URL || DEFAULT_TILE_URL;

    const map = L.map(container, {
      center: INDIA_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: true,
    });

    L.tileLayer(tileUrl, {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    return () => {
      map.remove();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="India hazard monitoring map"
      className="h-[60vh] min-h-[360px] w-full rounded-lg border border-slate-200 bg-slate-100 shadow-sm"
    />
  );
}
