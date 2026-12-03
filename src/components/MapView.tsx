"use client";

import { useEffect, useRef } from "react";

import "leaflet/dist/leaflet.css";

/** Dark-basemap Leaflet map centered on one place. Leaflet is imported
 * dynamically so the component is safe under SSR/prerendering. */
export default function MapView({
  coords,
  name,
  zoom = 6,
}: {
  coords: [number, number];
  name: string;
  zoom?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !ref.current) return;
      map = L.map(ref.current, { scrollWheelZoom: false }).setView(coords, zoom);
      // Esri Dark Gray Canvas: key-free dark basemap (max zoom 16).
      const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
      L.tileLayer(`${esri}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
        attribution:
          'Esri, HERE, Garmin &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 16,
      }).addTo(map);
      L.tileLayer(`${esri}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, {
        maxZoom: 16,
      }).addTo(map);
      L.circleMarker(coords, {
        radius: 8,
        color: "#e0b35c",
        weight: 2,
        fillColor: "#e0b35c",
        fillOpacity: 0.45,
      })
        .addTo(map)
        .bindPopup(name);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [coords, name, zoom]);

  return <div ref={ref} className="h-full w-full" />;
}
