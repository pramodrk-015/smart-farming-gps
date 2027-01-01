import React, { useState } from 'react';
import { UserCircle, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { formatCoord } from '../utils/geo.js';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    mobile: user?.mobile || '',
    village: user?.village || '',
    district: user?.district || '',
    state: user?.state || 'Karnataka',
    newPassword: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.newPassword) delete payload.newPassword;
      const res = await api.updateProfile(payload);
      setUser(res.user);
      setForm((f) => ({ ...f, newPassword: '' }));
      setMsg(res.message);
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="card-farm p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-farm-100 text-farm-700">
            <UserCircle className="h-10 w-10" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{user?.name}</h1>
            <p className="text-sm text-slate-500">
              {user?.email} · <span className="font-bold capitalize text-farm-700">{user?.role}</span>
            </p>
            {user?.latestGps?.latitude != null && (
              <p className="mt-1 font-mono text-xs text-blue-700">
                Latest saved GPS: {formatCoord(user.latestGps.latitude, 6)}, {formatCoord(user.latestGps.longitude, 6)}
              </p>
            )}
          </div>
        </div>

        {msg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-farm-200 bg-farm-50 p-3 text-sm font-bold text-farm-800">
            <CheckCircle2 className="h-4 w-4" /> {msg}
          </div>
        )}
        {err && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
            <AlertCircle className="h-4 w-4" /> {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-farm">Full Name</label>
            <input
              type="text"
              className="input-farm"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Mobile Number</label>
            <input
              type="tel"
              className="input-farm"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">State</label>
            <input
              type="text"
              className="input-farm"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>
          <div>
            <label className="label-farm">Village</label>
            <input
              type="text"
              className="input-farm"
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
            />
          </div>
          <div>
            <label className="label-farm">District</label>
            <input
              type="text"
              className="input-farm"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-farm">New Password (Optional)</label>
            <input
              type="password"
              className="input-farm"
              placeholder="Leave blank to keep existing password"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="btn-farm w-full">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Update Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
