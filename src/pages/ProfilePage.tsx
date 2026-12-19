import React, { useEffect, useState } from 'react';
import { Info, MapPin, Save } from 'lucide-react';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage } from '../services/api';
import type { Campus } from '../types';

export function ProfilePage() {
  const { student, integrationMode, refreshProfile } = useUserContext();
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [campusId, setCampusId] = useState<number>(student?.campus_id || 1);
  const [hostelId, setHostelId] = useState<number | ''>(student?.hostel_id || '');
  const [upiId, setUpiId] = useState(student?.upi_id || '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getCampuses().then(setCampuses).catch(() => {});
  }, []);

  useEffect(() => {
    if (student) {
      setCampusId(student.campus_id || 1);
      setHostelId(student.hostel_id ?? '');
      setUpiId(student.upi_id || '');
    }
  }, [student]);

  const selectedCampus = campuses.find((c) => c.id === campusId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');
    setBusy(true);
    try {
      await api.updateMe({
        campus_id: campusId,
        hostel_id: hostelId === '' ? null : Number(hostelId),
        upi_id: upiId || null,
      });
      await refreshProfile();
      setMsg('Campus & pickup preferences saved!');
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
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
              Campus & Pickup Preferences
            </h1>
            <p className="text-xs text-slate-500">
              Delivery drop zone preferences for pool matching. No account, login, email, phone, or name required.
            </p>
          </div>
        </div>

        <div className="mb-6 rounded-2xl bg-[#FFF8F1] border border-[#FCD9B6] p-4 flex gap-3 text-xs text-[#9A3412]">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              Mode: {integrationMode === 'swiggy_host' ? 'Swiggy Host Context' : 'Hackathon Demo Mode (Standalone)'}
            </div>
            <p className="text-[#9A3412]/90">
              In production inside the Swiggy app, Campus Pool receives your existing authenticated
              Swiggy customer context through an approved integration interface. This independent
              hackathon prototype does not connect to Swiggy&apos;s private internal APIs and uses
              automatic anonymous browser session references to keep carts and bills separate.
            </p>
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
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">University & Campus</label>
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
                  {c.university_name ? `${c.university_name} — ${c.name}` : c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Hostel Group</label>
            <select
              value={hostelId}
              onChange={(e) => setHostelId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">All Hostels / Main Gate</option>
              {selectedCampus?.hostels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.block_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Default Simulated UPI Handle (sandbox checkout only)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="participant01@okaxis"
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B4F2E] px-5 py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {busy ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </div>
  );
}
