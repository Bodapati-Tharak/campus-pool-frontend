import React, { useEffect, useState } from 'react';
import { Save, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import type { Campus } from '../types';

export function ProfilePage() {
  const { student, refreshProfile } = useAuth();
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [fullName, setFullName] = useState(student?.full_name || '');
  const [phone, setPhone] = useState(student?.phone || '');
  const [campusId, setCampusId] = useState<number>(student?.campus_id || 1);
  const [hostelId, setHostelId] = useState<number | ''>(student?.hostel_id || '');
  const [roomNumber, setRoomNumber] = useState(student?.room_number || '');
  const [upiId, setUpiId] = useState(student?.upi_id || '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getCampuses().then(setCampuses).catch(() => {});
  }, []);

  const selectedCampus = campuses.find((c) => c.id === campusId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    setBusy(true);
    try {
      await api.updateMe({
        full_name: fullName,
        phone,
        campus_id: campusId,
        hostel_id: hostelId === '' ? null : Number(hostelId),
        room_number: roomNumber || null,
        upi_id: upiId || null,
      });
      await refreshProfile();
      setMsg('Profile updated successfully!');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 rounded-2xl bg-[#DFF3E6] text-[#0B4F2E]">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
              Student Profile & Hostel Info
            </h1>
            <p className="text-xs text-slate-500">{student?.email}</p>
          </div>
        </div>

        {msg && (
          <div className="mb-4 rounded-xl bg-[#DFF3E6] border border-[#16A34A] p-3 text-xs font-bold text-[#0B4F2E]">
            {msg}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Campus</label>
            <select
              value={campusId}
              onChange={(e) => {
                const id = Number(e.target.value);
                setCampusId(id);
                const found = campuses.find((c) => c.id === id);
                setHostelId(found && found.hostels.length > 0 ? found.hostels[0].id : '');
              }}
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm bg-white"
            >
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Hostel</label>
              <select
                value={hostelId}
                onChange={(e) => setHostelId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">Day Scholar / Other</option>
                {selectedCampus?.hostels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.block_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Room Number</label>
              <input
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Default Simulated UPI ID
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B4F2E] px-5 py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {busy ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
