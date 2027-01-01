import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, LocateFixed } from 'lucide-react';
import { googleMapsNavUrl, formatCoord } from '../utils/geo.js';

const DEFAULT_CENTER = [12.5842, 77.0439]; // Mandya agricultural belt fallback

function escHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fieldPinIcon(selected = false) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${selected ? 34 : 28}px;height:${selected ? 34 : 28}px;
      border-radius:999px 999px 999px 0;
      transform:rotate(-45deg);
      background:${selected ? '#b58134' : '#277a24'};
      border:3px solid #ffffff;
      box-shadow:0 4px 12px rgba(0,0,0,0.3);
      display:flex;align-items:center;justify-content:center;">
      <div style="width:9px;height:9px;background:#fff;border-radius:50%;transform:rotate(45deg);"></div>
    </div>`,
    iconSize: [selected ? 34 : 28, selected ? 34 : 28],
    iconAnchor: [selected ? 17 : 14, selected ? 34 : 28],
    popupAnchor: [0, -30],
  });
}

function tractorIcon(tracking = false) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:36px;height:36px;border-radius:12px;
      background:${tracking ? '#d97706' : '#7b4f23'};
      border:3px solid #fff;
      box-shadow:0 4px 12px rgba(0,0,0,0.3);
      display:flex;align-items:center;justify-content:center;
      color:#fff;font-size:17px;">🚜</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

function currentGpsIcon() {
  return L.divIcon({
    className: '',
    html: '<div class="gps-pulse-marker"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export default function FarmMap({
  fields = [],
  tractors = [],
  currentGps = null,
  selectedFieldId = null,
  focusCoord = null,
  height = '420px',
  mode = 'view', // 'view' | 'pick' | 'draw'
  pickedCoord = null,
  boundaryPoints = [],
  onMapClick = null,
  onSelectField = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    street: null,
    satellite: null,
    markers: null,
    draw: null,
    gps: null,
  });
  const [tileMode, setTileMode] = useState('satellite');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });
    const satellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri World Imagery',
      }
    );

    satellite.addTo(map);
    layersRef.current = {
      street,
      satellite,
      markers: L.layerGroup().addTo(map),
      draw: L.layerGroup().addTo(map),
      gps: L.layerGroup().addTo(map),
    };
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    const { street, satellite } = layersRef.current;
    if (!map || !street || !satellite) return;
    if (tileMode === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(satellite)) satellite.addTo(map);
    } else {
      if (map.hasLayer(satellite)) map.removeLayer(satellite);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [tileMode]);

  // Map click handler for pick/draw modes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handler = (e) => {
      if (onMapClick && (mode === 'pick' || mode === 'draw')) {
        onMapClick({
          lat: Math.round(e.latlng.lat * 1000000) / 1000000,
          lng: Math.round(e.latlng.lng * 1000000) / 1000000,
        });
      }
    };
    map.on('click', handler);
    map.getContainer().style.cursor = mode === 'view' ? '' : 'crosshair';
    return () => map.off('click', handler);
  }, [mode, onMapClick]);

  // Render fields, polygons, tractors & routes
  useEffect(() => {
    const map = mapRef.current;
    const group = layersRef.current.markers;
    if (!map || !group) return;
    group.clearLayers();

    const boundsPts = [];

    fields.forEach((f) => {
      if (f.latitude == null || f.longitude == null) return;
      const isSelected = String(f._id) === String(selectedFieldId);
      boundsPts.push([f.latitude, f.longitude]);

      // Saved polygon boundary
      if (Array.isArray(f.boundaryPoints) && f.boundaryPoints.length >= 3) {
        const latlngs = f.boundaryPoints.map((p) => [p.lat, p.lng]);
        L.polygon(latlngs, {
          color: isSelected ? '#b58134' : '#16a34a',
          weight: isSelected ? 3 : 2,
          fillColor: isSelected ? '#f59e0b' : '#22c55e',
          fillOpacity: isSelected ? 0.35 : 0.22,
        }).addTo(group);
      }

      const navUrl = googleMapsNavUrl(
        f.latitude,
        f.longitude,
        currentGps?.latitude,
        currentGps?.longitude
      );

      const marker = L.marker([f.latitude, f.longitude], { icon: fieldPinIcon(isSelected) });
      marker.bindPopup(`
        <div style="min-width:210px;font-family:Plus Jakarta Sans,sans-serif;">
          <div style="font-size:11px;font-weight:800;color:#277a24;text-transform:uppercase;">${escHtml(f.fieldId)}</div>
          <div style="font-size:15px;font-weight:800;color:#111;margin:2px 0;">${escHtml(f.fieldName)}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">
            Farmer: <b>${escHtml(f.farmerName)}</b><br/>
            ${escHtml(f.village)}, ${escHtml(f.district)}<br/>
            Crop: <b>${escHtml(f.cropType)}</b> · ${escHtml(f.areaAcres)} acres<br/>
            Soil: ${escHtml(f.soilType)} · ${escHtml(f.waterAvailability)}<br/>
            GPS: <code>${formatCoord(f.latitude, 5)}, ${formatCoord(f.longitude, 5)}</code>
          </div>
          <a href="${navUrl}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;background:#277a24;color:#fff;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">
            Navigate to Field ↗
          </a>
        </div>
      `);
      if (onSelectField) {
        marker.on('click', () => onSelectField(f));
      }
      marker.addTo(group);
    });

    tractors.forEach((t) => {
      const loc = t.currentLocation;
      if (loc?.latitude != null && loc?.longitude != null) {
        boundsPts.push([loc.latitude, loc.longitude]);
        const dest = t.assignedField;
        const navUrl = dest?.latitude
          ? googleMapsNavUrl(dest.latitude, dest.longitude, loc.latitude, loc.longitude)
          : null;

        L.marker([loc.latitude, loc.longitude], { icon: tractorIcon(t.trackingEnabled) })
          .bindPopup(`
            <div style="min-width:200px;font-family:Plus Jakarta Sans,sans-serif;">
              <div style="font-size:11px;font-weight:800;color:#996628;">${escHtml(t.status)} ${t.trackingEnabled ? '· LIVE GPS' : ''}</div>
              <div style="font-size:15px;font-weight:800;margin:2px 0;">${escHtml(t.tractorNumber)}</div>
              <div style="font-size:12px;color:#475569;">
                ${escHtml(t.brandModel)} (${escHtml(t.horsepower)} HP)<br/>
                Operator: <b>${escHtml(t.operatorName)}</b><br/>
                Phone: ${escHtml(t.operatorPhone)}<br/>
                ${dest ? `Assigned: <b>${escHtml(dest.fieldName)}</b>` : 'Unassigned'}
                ${t.distanceToFieldKm != null ? `<br/>Distance: <b>${escHtml(t.distanceToFieldKm)} km</b>` : ''}
              </div>
              ${navUrl ? `<a href="${navUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;background:#996628;color:#fff;padding:5px 10px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;">Open Route ↗</a>` : ''}
            </div>
          `)
          .addTo(group);

        // Route dashed line to assigned field
        if (dest?.latitude != null && dest?.longitude != null) {
          L.polyline(
            [
              [loc.latitude, loc.longitude],
              [dest.latitude, dest.longitude],
            ],
            { color: '#d97706', weight: 3, dashArray: '8, 8', opacity: 0.9 }
          ).addTo(group);
        }
      }
    });

    if (!focusCoord && boundsPts.length > 0 && mode === 'view') {
      const bounds = L.latLngBounds(boundsPts);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
    }
  }, [fields, tractors, selectedFieldId, currentGps, focusCoord, mode, onSelectField]);

  // Render live current GPS marker + accuracy circle
  useEffect(() => {
    const group = layersRef.current.gps;
    if (!group) return;
    group.clearLayers();
    if (currentGps?.latitude != null && currentGps?.longitude != null) {
      if (currentGps.accuracy) {
        L.circle([currentGps.latitude, currentGps.longitude], {
          radius: Math.min(currentGps.accuracy, 500),
          color: '#2563eb',
          fillColor: '#3b82f6',
          fillOpacity: 0.15,
          weight: 1.5,
        }).addTo(group);
      }
      L.marker([currentGps.latitude, currentGps.longitude], { icon: currentGpsIcon() })
        .bindPopup(
          `<b>Your Current GPS Location</b><br/>Lat: ${formatCoord(currentGps.latitude, 6)}<br/>Lng: ${formatCoord(currentGps.longitude, 6)}${
            currentGps.accuracy ? `<br/>Accuracy: ±${currentGps.accuracy} m` : ''
          }`
        )
        .addTo(group);
    }
  }, [currentGps]);

  // Render active boundary drawing & picked pin
  useEffect(() => {
    const group = layersRef.current.draw;
    if (!group) return;
    group.clearLayers();

    if (pickedCoord?.lat != null && pickedCoord?.lng != null) {
      L.marker([pickedCoord.lat, pickedCoord.lng], { icon: fieldPinIcon(true) })
        .bindPopup('Selected Field Center')
        .addTo(group);
    }

    if (Array.isArray(boundaryPoints) && boundaryPoints.length > 0) {
      boundaryPoints.forEach((pt, i) => {
        L.circleMarker([pt.lat, pt.lng], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#d97706',
          fillOpacity: 1,
        })
          .bindTooltip(`Corner ${i + 1}`, { direction: 'top' })
          .addTo(group);
      });
      const latlngs = boundaryPoints.map((p) => [p.lat, p.lng]);
      if (boundaryPoints.length >= 3) {
        L.polygon(latlngs, {
          color: '#f59e0b',
          weight: 3,
          fillColor: '#fbbf24',
          fillOpacity: 0.3,
        }).addTo(group);
      } else if (boundaryPoints.length === 2) {
        L.polyline(latlngs, { color: '#f59e0b', weight: 3, dashArray: '6,6' }).addTo(group);
      }
    }
  }, [boundaryPoints, pickedCoord]);

  // Focus specific coordinate when requested
  useEffect(() => {
    const map = mapRef.current;
    if (map && focusCoord?.lat != null && focusCoord?.lng != null) {
      map.setView([focusCoord.lat, focusCoord.lng], focusCoord.zoom || 16, { animate: true });
    }
  }, [focusCoord]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (currentGps?.latitude != null) {
      map.setView([currentGps.latitude, currentGps.longitude], 17, { animate: true });
    } else if (pickedCoord?.lat != null) {
      map.setView([pickedCoord.lat, pickedCoord.lng], 16, { animate: true });
    } else if (fields.length > 0) {
      map.setView([fields[0].latitude, fields[0].longitude], 15, { animate: true });
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-farm-200 bg-slate-100 shadow-sm" style={{ height }}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Map Floating Controls */}
      <div className="absolute right-3 top-3 z-[400] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setTileMode((m) => (m === 'satellite' ? 'street' : 'satellite'))}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs font-bold text-slate-800 shadow-md transition hover:bg-farm-50"
          title="Switch map view"
        >
          <Layers className="h-4 w-4 text-farm-700" />
          {tileMode === 'satellite' ? 'Street View' : 'Satellite View'}
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs font-bold text-slate-800 shadow-md transition hover:bg-farm-50"
          title="Recenter map"
        >
          <LocateFixed className="h-4 w-4 text-blue-600" />
          Recenter
        </button>
      </div>

      {/* Mode Banner */}
      {mode !== 'view' && (
        <div className="absolute bottom-3 left-3 right-3 z-[400] rounded-xl bg-farm-900/90 px-4 py-2 text-center text-xs font-bold text-white backdrop-blur sm:right-auto">
          {mode === 'pick'
            ? 'Tap anywhere on the map to set your agricultural field GPS pin.'
            : 'Tap corners of your field on the map (or press "Add GPS Corner") to draw boundary & calculate acres.'}
        </div>
      )}
    </div>
  );
}
