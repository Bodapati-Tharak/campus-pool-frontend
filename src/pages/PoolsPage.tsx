import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Sparkles, Wifi, X } from 'lucide-react';
import { PoolCard } from '../components/PoolCard';
import { useUserContext } from '../context/UserContext';
import { useLiveOrdering } from '../hooks/useLiveOrdering';
import { api, extractErrorMessage } from '../services/api';
import type { Campus, Pool, Restaurant } from '../types';

export function PoolsPage() {
  const { student } = useUserContext();
  const navigate = useNavigate();

  const [pools, setPools] = useState<Pool[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [inviteCode, setInviteCode] = useState('');
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Create Pool Modal
  const [showCreate, setShowCreate] = useState(false);
  const [restId, setRestId] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [hostelId, setHostelId] = useState<number | ''>('');
  const [minP, setMinP] = useState(3);
  const [maxCap, setMaxCap] = useState(5);
  const [windowMins, setWindowMins] = useState(20);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [poolList, restList, campusList] = await Promise.all([
        api.getPools({ status: statusFilter || undefined }),
        api.getRestaurants(),
        api.getCampuses(),
      ]);
      setPools(poolList);
      setRestaurants(restList);
      setCampuses(campusList);
      if (restList.length > 0 && !restList.some((r) => r.id === restId)) {
        setRestId(restList[0].id);
      }
      if (student?.hostel_id) setHostelId(student.hostel_id);
    } catch (err) {
      if (!silent) setError(extractErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [statusFilter, restId, student?.hostel_id]);

  const { summary, connectionMode } = useLiveOrdering(
    useCallback(() => {
      load(true);
    }, [load])
  );

  useEffect(() => {
    load(false);
  }, [statusFilter]);

  const handleJoin = async (poolId: number) => {
    setError('');
    setJoiningId(poolId);
    try {
      await api.joinPool(poolId);
      navigate(`/pools/${poolId}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setJoiningId(null);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!inviteCode.trim()) return;
    try {
      const pool = await api.getPoolByCode(inviteCode.trim());
      navigate(`/pools/${pool.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const created = await api.createPool({
        restaurant_id: restId,
        title: title || undefined,
        hostel_id: hostelId === '' ? null : Number(hostelId),
        min_participants: minP,
        max_capacity: maxCap,
        window_minutes: windowMins,
      });
      setShowCreate(false);
      navigate(`/pools/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const myCampus = campuses.find((c) => c.id === student?.campus_id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Nearby Campus Pools
          </h1>
          <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-2">
            <span>
              Join an open order pool on {student?.campus_name || 'your campus'} or start one for your hostel.
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DFF3E6] px-2.5 py-0.5 text-[11px] font-bold text-[#0B4F2E]">
              <Wifi className="w-3 h-3" />
              {connectionMode === 'websocket' ? 'LIVE' : 'Auto-Sync'}
              {summary ? ` • ${summary.total_students_ordering} ordering • ${summary.total_available_slots} open slots` : ''}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleJoinByCode} className="flex gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Invite code (CP-4012)"
                className="rounded-xl bg-white border border-[#DCE8DF] pl-9 pr-3 py-2 text-sm w-48 font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-[#0B4F2E] px-3.5 py-2 text-sm font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
            >
              Lookup
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820] cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create Pool
          </button>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'open', label: 'Open Pools' },
          { key: 'ordered', label: 'In Delivery' },
          { key: 'completed', label: 'Completed' },
          { key: '', label: 'All Pools' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              statusFilter === tab.key
                ? 'bg-[#0B4F2E] text-white'
                : 'bg-white border border-[#DCE8DF] text-slate-700 hover:bg-[#ECF8F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : pools.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#0B4F2E] mx-auto" />
          <p className="text-sm text-slate-600">No pools found for this filter.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-xl bg-[#0B4F2E] px-4 py-2 text-sm font-bold text-white cursor-pointer"
          >
            Create the First Pool
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pools.map((pool) => (
            <PoolCard
              key={pool.id}
              pool={pool}
              onJoin={handleJoin}
              joining={joiningId === pool.id}
            />
          ))}
        </div>
      )}

      {/* Create Pool Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#DCE8DF] max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-xl text-[#0B4F2E]">
                Start a New Campus Pool
              </h2>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Restaurant</label>
                <select
                  value={restId}
                  onChange={(e) => setRestId(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2.5 text-sm bg-white"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Solo delivery ₹{r.delivery_fee_solo})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pool Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Late Night Biryani Pool"
                  className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Preferred Hostel Group
                </label>
                <select
                  value={hostelId}
                  onChange={(e) => setHostelId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2.5 text-sm bg-white"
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Min People</label>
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Window (min)</label>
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
                disabled={creating}
                className="w-full rounded-xl bg-[#0B4F2E] py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Creating Pool...' : 'Launch Pool & Invite Friends'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
