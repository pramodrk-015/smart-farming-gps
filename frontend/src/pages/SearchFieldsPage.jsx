import React, { useCallback, useEffect, useState } from 'react';
import { Search, Navigation, Copy, Check, MapPin } from 'lucide-react';
import FarmMap from '../components/FarmMap.jsx';
import { api } from '../services/api.js';
import { formatCoord, googleMapsNavUrl } from '../utils/geo.js';

export default function SearchFieldsPage() {
  const [query, setQuery] = useState('');
  const [soilType, setSoilType] = useState('All');
  const [waterAvailability, setWaterAvailability] = useState('All');
  const [fields, setFields] = useState([]);
  const [selected, setSelected] = useState(null);
  const [focusCoord, setFocusCoord] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const runSearch = useCallback(async () => {
    try {
      const res = await api.getFields({ scope: 'all', q: query, soilType, waterAvailability });
      setFields(res.fields || []);
      if (res.fields?.length > 0) {
        setSelected((prev) => prev || res.fields[0]);
      }
    } catch (err) {
      console.error(err.message);
    }
  }, [query, soilType, waterAvailability]);

  useEffect(() => {
    const timer = setTimeout(runSearch, 200);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const copyCoords = async (f) => {
    const text = `${formatCoord(f.latitude, 6)}, ${formatCoord(f.longitude, 6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(f._id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Find Agricultural Field</h1>
        <p className="text-sm text-slate-500">
          Search registered fields by <b>farmer name</b>, <b>village</b>, <b>district</b>, <b>crop</b>, or <b>Field ID</b> to get exact GPS coordinates and navigation.
        </p>
      </div>

      {/* Search Bar */}
      <div className="card-farm grid grid-cols-1 gap-3 p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-farm-600" />
          <input
            type="text"
            className="input-farm pl-11"
            placeholder="Search farmer name, village, crop, or Field ID (e.g. FLD-MND-101)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="md:col-span-3">
          <select className="input-farm" value={soilType} onChange={(e) => setSoilType(e.target.value)}>
            <option value="All">All Soil Types</option>
            <option>Alluvial</option>
            <option>Black Cotton</option>
            <option>Red Loamy</option>
            <option>Clay</option>
            <option>Sandy Loam</option>
            <option>Laterite</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            className="input-farm"
            value={waterAvailability}
            onChange={(e) => setWaterAvailability(e.target.value)}
          >
            <option value="All">All Water Sources</option>
            <option>Borewell</option>
            <option>Canal Irrigation</option>
            <option>Drip Irrigation</option>
            <option>Rain-fed</option>
            <option>River / Stream</option>
            <option>Farm Pond</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Results List */}
        <div className="space-y-3 xl:col-span-5">
          <div className="text-xs font-bold uppercase text-slate-500">
            {fields.length} matching field{fields.length === 1 ? '' : 's'}
          </div>
          <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1">
            {fields.length === 0 ? (
              <div className="card-farm p-8 text-center text-sm text-slate-500">
                No fields matched your search. Try another village or Field ID.
              </div>
            ) : (
              fields.map((f) => {
                const isSel = selected?._id === f._id;
                return (
                  <button
                    key={f._id}
                    type="button"
                    onClick={() => {
                      setSelected(f);
                      setFocusCoord({ lat: f.latitude, lng: f.longitude, zoom: 17 });
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSel
                        ? 'border-farm-600 bg-farm-50 shadow-md'
                        : 'border-slate-200 bg-white hover:border-farm-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-extrabold text-farm-700">{f.fieldId}</span>
                        <div className="font-extrabold text-slate-900">{f.fieldName}</div>
                        <div className="text-xs text-slate-600">
                          Farmer: <b>{f.farmerName}</b> · {f.village}, {f.district}
                        </div>
                      </div>
                      <span className="rounded-lg bg-earth-100 px-2 py-0.5 text-xs font-bold text-earth-800">
                        {f.areaAcres} ac
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-mono text-blue-700">
                        {formatCoord(f.latitude, 5)}, {formatCoord(f.longitude, 5)}
                      </span>
                      <span className="font-semibold text-farm-700">{f.cropType}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Map + Selected Field GPS Panel */}
        <div className="space-y-4 xl:col-span-7">
          <FarmMap
            fields={fields}
            selectedFieldId={selected?._id}
            focusCoord={focusCoord}
            height="380px"
            onSelectField={(f) => {
              setSelected(f);
              setFocusCoord({ lat: f.latitude, lng: f.longitude, zoom: 17 });
            }}
          />

          {selected && (
            <div className="card-farm p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-extrabold text-farm-700">
                    <MapPin className="h-4 w-4" /> {selected.fieldId}
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">{selected.fieldName}</h3>
                  <p className="text-sm text-slate-600">
                    {selected.farmerName} · {selected.village}, {selected.district}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyCoords(selected)}
                    className="btn-outline-farm py-2 text-xs"
                  >
                    {copiedId === selected._id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-farm-600" /> Copied GPS
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Coordinates
                      </>
                    )}
                  </button>
                  <a
                    href={googleMapsNavUrl(selected.latitude, selected.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-farm py-2 text-xs"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Navigate
                  </a>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-farm-50 p-3 text-xs sm:grid-cols-4">
                <div><div className="text-slate-500">Area</div><div className="font-bold">{selected.areaAcres} acres</div></div>
                <div><div className="text-slate-500">Crop</div><div className="font-bold">{selected.cropType}</div></div>
                <div><div className="text-slate-500">Soil</div><div className="font-bold">{selected.soilType}</div></div>
                <div><div className="text-slate-500">Water</div><div className="font-bold">{selected.waterAvailability}</div></div>
              </div>
              <div className="mt-2 font-mono text-xs text-blue-700">
                Exact GPS: {formatCoord(selected.latitude, 6)}, {formatCoord(selected.longitude, 6)}
              </div>
              {selected.notes && <p className="mt-2 text-xs text-slate-600">Note: {selected.notes}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
