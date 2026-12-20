"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { addTiles, destinationIcon, pricePin } from "./leaflet-setup";

export type MapPlace = {
  id: string;
  latitude: number;
  longitude: number;
  rentPrice: number;
};

export type ResultsMapProps = {
  places: MapPlace[];
  activeId: string | null; // the place that is hovered or chosen
  onSelect: (id: string | null) => void;
  destination: { latitude: number; longitude: number } | null;
};

const label = (price: number) => `Rs ${price.toLocaleString("en-IN")}`;

// The map next to the results: one price pill per place. It talks to Leaflet directly,
// which only works in the browser, so it is loaded through results-map.tsx.
export default function ResultsMapInner({
  places,
  activeId,
  onSelect,
  destination,
}: ResultsMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // Start the map once.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const pins = markers.current;
    const map = L.map(element, {
      center: [27.7, 85.33],
      zoom: 12,
      zoomControl: false,
    });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    addTiles(map);
    // A click on the empty map clears the chosen place.
    map.on("click", () => onSelectRef.current(null));
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // The floating panel can be resized, so the map re-measures itself when its box changes.
    const watcher = new ResizeObserver(() => {
      // Ignore a resize that arrives while the map is being taken down.
      if (mapRef.current === map && element.isConnected) map.invalidateSize();
    });
    watcher.observe(element);
    return () => {
      watcher.disconnect();
      mapRef.current = null;
      map.remove();
      layerRef.current = null;
      pins.clear();
    };
  }, []);

  // Draw the pins again whenever the results change, then zoom to fit them.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markers.current.clear();

    const points: L.LatLngTuple[] = [];
    for (const place of places) {
      const marker = L.marker([place.latitude, place.longitude], {
        icon: pricePin(label(place.rentPrice), false),
        keyboard: false,
      }).addTo(layer);
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current(place.id);
      });
      markers.current.set(place.id, marker);
      points.push([place.latitude, place.longitude]);
    }
    if (destination) {
      L.marker([destination.latitude, destination.longitude], {
        icon: destinationIcon,
        keyboard: false,
        interactive: false,
      }).addTo(layer);
      points.push([destination.latitude, destination.longitude]);
    }
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [48, 48],
        maxZoom: 15,
        animate: false,
      });
    }
  }, [places, destination]);

  // Turn the active place's pill black and bring it to the front.
  useEffect(() => {
    for (const place of places) {
      const marker = markers.current.get(place.id);
      if (!marker) continue;
      const active = place.id === activeId;
      marker.setIcon(pricePin(label(place.rentPrice), active));
      marker.setZIndexOffset(active ? 1000 : 0);
    }
  }, [activeId, places]);

  return <div ref={box} className="size-full" />;
}
