import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage } from '../services/api';
import type { Campus, Restaurant } from '../types';

export function PoolCreatePage() {
  const { student } = useUserContext();
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [restId, setRestId] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [hostelId, setHostelId] = useState<number | ''>(student?.hostel_id || '');
  const [minP, setMinP] = useState(3);
  const [maxCap, setMaxCap] = useState(5);
  const [windowMins, setWindowMins] = useState(20);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.getRestaurants(), api.getCampuses()])
      .then(([rests, camps]) => {
        setRestaurants(rests);
        setCampuses(camps);
        if (rests.length > 0) setRestId(rests[0].id);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const myCampus = campuses.find((c) => c.id === student?.campus_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await api.createPool({
        restaurant_id: restId,
        title: title || undefined,
        hostel_id: hostelId === '' ? null : Number(hostelId),
        min_participants: minP,
        max_capacity: maxCap,
        window_minutes: windowMins,
      });
      navigate(`/pools/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <Link to="/pools" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Pools
      </Link>

      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 sm:p-8 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
          Create a Campus Delivery Pool
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Set the restaurant, participant capacity, and countdown window to split delivery fees with hostelmates.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Select Restaurant</label>
            <select
              value={restId}
              onChange={(e) => setRestId(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm bg-white"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — Solo delivery ₹{r.delivery_fee_solo} ({r.campus_distance_km} km)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Pool Title (Optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Banyan Hostel Dinner Drop"
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Target Hostel</label>
            <select
              value={hostelId}
              onChange={(e) => setHostelId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">All Hostels on Campus</option>
              {myCampus?.hostels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.block_code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Min Students</label>
              <input
                type="number"
                min={2}
                max={maxCap}
                value={minP}
                onChange={(e) => setMinP(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Max Capacity</label>
              <input
                type="number"
                min={minP}
                max={10}
                value={maxCap}
                onChange={(e) => setMaxCap(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Timer (mins)</label>
              <input
                type="number"
                min={5}
                max={90}
                value={windowMins}
                onChange={(e) => setWindowMins(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {busy ? 'Creating Pool...' : 'Create Pool & Start Ordering'}
          </button>
        </form>
      </div>
    </div>
  );
}
