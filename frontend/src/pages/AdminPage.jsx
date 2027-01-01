import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  MapPin,
  Tractor,
  Download,
  ShieldCheck,
  Trash2,
  Maximize2,
  Navigation,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import FarmMap from '../components/FarmMap.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCoord, googleMapsNavUrl } from '../utils/geo.js';

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [fields, setFields] = useState([]);
  const [tractors, setTractors] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [sRes, uRes, fRes, tRes] = await Promise.all([
        api.adminStats(),
        api.adminUsers(),
        api.getFields({ scope: 'all' }),
        api.getTractors({ scope: 'all' }),
      ]);
      setStats(sRes.stats);
      setUsers(uRes.users || []);
      setFields(fRes.fields || []);
      setTractors(tRes.tractors || []);
    } catch (error) {
      setErr(error.message);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') loadAll();
  }, [user, loadAll]);

  if (user?.role !== 'admin') {
    return (
      <div className="card-farm mx-auto max-w-lg p-10 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-red-500" />
        <h2 className="mt-3 text-xl font-extrabold text-slate-900">Admin Access Only</h2>
        <p className="mt-1 text-sm text-slate-500">
          Please sign in with an administrator account to manage farmers, tractors, fields, and reports.
        </p>
      </div>
    );
  }

  const toggleUserStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'blocked' : 'active';
    try {
      const res = await api.adminUpdateUser(u.id, { status: nextStatus });
      setMsg(res.message);
      await loadAll();
    } catch (error) {
      setErr(error.message);
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm('Delete this user and all their fields/tractors?')) return;
    try {
      const res = await api.adminDeleteUser(id);
      setMsg(res.message);
      await loadAll();
    } catch (error) {
      setErr(error.message);
    }
  };

  const deleteField = async (id) => {
    if (!window.confirm('Remove this field record?')) return;
    try {
      await api.deleteField(id);
      setMsg('Field deleted.');
      await loadAll();
    } catch (error) {
      setErr(error.message);
    }
  };

  const deleteTractor = async (id) => {
    if (!window.confirm('Remove this tractor record?')) return;
    try {
      await api.deleteTractor(id);
      setMsg('Tractor deleted.');
      await loadAll();
    } catch (error) {
      setErr(error.message);
    }
  };

  const downloadCsv = async (type) => {
    setErr('');
    try {
      await api.adminDownloadReport(type);
      setMsg(`Downloaded smart-farming-${type}-report.csv`);
    } catch (error) {
      setErr(error.message);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview & Map' },
    { id: 'farmers', label: `Farmers (${users.length})` },
    { id: 'fields', label: `Fields (${fields.length})` },
    { id: 'tractors', label: `Tractors (${tractors.length})` },
    { id: 'reports', label: 'Reports & Export' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <ShieldCheck className="h-7 w-7 text-farm-700" /> Administrator Control Center
          </h1>
          <p className="text-sm text-slate-500">
            Monitor all registered farmers, agricultural GPS fields, tractor fleet operations, and generate CSV reports.
          </p>
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-farm-300 bg-farm-100 p-3 text-sm font-bold text-farm-900">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </div>
      )}
      {err && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
          <AlertCircle className="h-4 w-4" /> {err}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              tab === t.id
                ? 'bg-farm-700 text-white shadow'
                : 'border border-farm-200 bg-white text-slate-700 hover:bg-farm-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card-farm p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-slate-500">Registered Farmers</div>
                  <div className="mt-1 text-3xl font-extrabold text-farm-800">{stats?.totalFarmers ?? 0}</div>
                </div>
                <Users className="h-9 w-9 rounded-xl bg-farm-100 p-2 text-farm-700" />
              </div>
            </div>
            <div className="card-farm p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-slate-500">Agricultural Fields</div>
                  <div className="mt-1 text-3xl font-extrabold text-slate-900">{stats?.totalFields ?? 0}</div>
                </div>
                <MapPin className="h-9 w-9 rounded-xl bg-blue-100 p-2 text-blue-700" />
              </div>
            </div>
            <div className="card-farm p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-slate-500">Total Mapped Area</div>
                  <div className="mt-1 text-3xl font-extrabold text-earth-700">
                    {stats?.totalAreaAcres ?? 0} <span className="text-sm font-bold">ac</span>
                  </div>
                </div>
                <Maximize2 className="h-9 w-9 rounded-xl bg-earth-100 p-2 text-earth-700" />
              </div>
            </div>
            <div className="card-farm p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-slate-500">Tractors (Live)</div>
                  <div className="mt-1 text-3xl font-extrabold text-amber-700">
                    {stats?.totalTractors ?? 0}{' '}
                    <span className="text-sm font-bold text-farm-700">({stats?.activeTracking ?? 0} live)</span>
                  </div>
                </div>
                <Tractor className="h-9 w-9 rounded-xl bg-amber-100 p-2 text-amber-800" />
              </div>
            </div>
          </div>

          <div className="card-farm p-4">
            <h2 className="mb-3 text-base font-extrabold text-slate-900">All Registered Fields &amp; Tractors Map</h2>
            <FarmMap fields={fields} tractors={tractors} height="430px" />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="card-farm p-5">
              <h3 className="mb-3 font-extrabold text-slate-900">Land Area by Soil Type</h3>
              <div className="space-y-2.5 text-sm">
                {(stats?.fieldsBySoil || []).map((row) => (
                  <div key={row.label} className="flex items-center justify-between rounded-xl bg-farm-50 px-3 py-2">
                    <span className="font-bold text-slate-800">{row.label}</span>
                    <span className="font-semibold text-farm-800">
                      {row.count} field(s) · {row.acres} ac
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card-farm p-5">
              <h3 className="mb-3 font-extrabold text-slate-900">Tractor Fleet Status</h3>
              <div className="space-y-2.5 text-sm">
                {(stats?.tractorsByStatus || []).map((row) => (
                  <div key={row.label} className="flex items-center justify-between rounded-xl bg-earth-50 px-3 py-2">
                    <span className="font-bold text-slate-800">{row.label}</span>
                    <span className="font-extrabold text-earth-800">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'farmers' && (
        <div className="card-farm overflow-x-auto p-5">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="pb-3">Name &amp; Role</th>
                <th className="pb-3">Contact</th>
                <th className="pb-3">Village / District</th>
                <th className="pb-3">Fields</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3">
                    <div className="font-bold text-slate-900">{u.name}</div>
                    <span className="text-[11px] font-bold uppercase text-farm-700">{u.role}</span>
                  </td>
                  <td className="py-3 text-xs text-slate-600">
                    <div>{u.email}</div>
                    <div>{u.mobile}</div>
                  </td>
                  <td className="py-3 text-slate-600">{u.village || '—'}, {u.district || '—'}</td>
                  <td className="py-3 font-bold text-earth-700">
                    {u.fieldCount} ({u.totalAcres} ac)
                  </td>
                  <td className="py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${u.status === 'active' ? 'bg-farm-100 text-farm-800' : 'bg-red-100 text-red-700'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {String(u.id) !== String(user.id) && (
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {u.status === 'active' ? 'Block' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'fields' && (
        <div className="card-farm overflow-x-auto p-5">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="pb-3">Field ID / Name</th>
                <th className="pb-3">Farmer</th>
                <th className="pb-3">Location</th>
                <th className="pb-3">Crop / Soil / Area</th>
                <th className="pb-3">GPS</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fields.map((f) => (
                <tr key={f._id}>
                  <td className="py-3">
                    <div className="text-[11px] font-extrabold text-farm-700">{f.fieldId}</div>
                    <div className="font-bold">{f.fieldName}</div>
                  </td>
                  <td className="py-3">{f.farmerName}</td>
                  <td className="py-3 text-slate-600">{f.village}, {f.district}</td>
                  <td className="py-3 text-xs">
                    <b>{f.cropType}</b> · {f.soilType} · <b>{f.areaAcres} ac</b>
                  </td>
                  <td className="py-3 font-mono text-xs text-blue-700">
                    {formatCoord(f.latitude, 5)}, {formatCoord(f.longitude, 5)}
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex gap-2">
                      <a
                        href={googleMapsNavUrl(f.latitude, f.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-farm-600 px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Map
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteField(f._id)}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tractors' && (
        <div className="card-farm overflow-x-auto p-5">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="pb-3">Tractor</th>
                <th className="pb-3">Operator</th>
                <th className="pb-3">Assigned Field</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tractors.map((t) => (
                <tr key={t._id}>
                  <td className="py-3">
                    <div className="font-bold">{t.tractorNumber}</div>
                    <div className="text-xs text-slate-500">{t.brandModel} ({t.horsepower} HP)</div>
                  </td>
                  <td className="py-3 text-xs">
                    <div className="font-bold">{t.operatorName}</div>
                    <div>{t.operatorPhone}</div>
                  </td>
                  <td className="py-3 text-xs">
                    {t.assignedField ? (
                      <>
                        <b>{t.assignedField.fieldName}</b> ({t.assignedField.fieldId})
                      </>
                    ) : (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3">
                    <span className="rounded-full bg-earth-100 px-2.5 py-0.5 text-xs font-bold text-earth-800">
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteTractor(t._id)}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              type: 'fields',
              title: 'Agricultural Fields Report',
              desc: 'Exports Field IDs, farmer names, village/district, acres, soil, crop, water source, GPS coordinates & boundary vertex counts.',
            },
            {
              type: 'tractors',
              title: 'Tractor Dispatch Report',
              desc: 'Exports tractor numbers, operators, status, assigned field GPS targets, live tracking flags & latest coordinates.',
            },
            {
              type: 'farmers',
              title: 'Registered Farmers Report',
              desc: 'Exports farmer names, contact details, village/district, status, and latest captured GPS locations.',
            },
          ].map((r) => (
            <div key={r.type} className="card-farm flex flex-col justify-between p-6">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{r.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{r.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => downloadCsv(r.type)}
                className="btn-farm mt-5 w-full"
              >
                <Download className="h-4 w-4" /> Download CSV Report
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
