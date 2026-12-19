import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, Search, Share2 } from 'lucide-react';
import { api, buildAppUrl, extractErrorMessage } from '../services/api';
import type { Pool } from '../types';

export function PoolInvitePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [myPools, setMyPools] = useState<Pool[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getPools({ mine: true }).then(setMyPools).catch(() => {});
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!code.trim()) return;
    try {
      const pool = await api.getPoolByCode(code.trim());
      navigate(`/pools/${pool.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const copyLink = (p: Pool) => {
    const msg = `Join my Campus Pool ${p.code} (${p.restaurant_name}): ${buildAppUrl(`/pools/${p.id}`)}`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 sm:p-8 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
          Join or Share a Pool Invitation
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter a friend's invite code (like <span className="font-bold text-[#0B4F2E]">CP-4012</span>) or share one of your active pools below.
        </p>

        <form onSubmit={handleLookup} className="mt-5 flex gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Enter Pool Code (e.g. CP-4012)"
              className="w-full rounded-xl border border-[#DCE8DF] pl-10 pr-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0B4F2E] px-6 py-3 text-sm font-bold text-white hover:bg-[#073820] cursor-pointer"
          >
            Find Pool
          </button>
        </form>
        {error && <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>}
      </div>

      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 shadow-sm space-y-4">
        <h2 className="font-display font-bold text-lg text-[#0B4F2E] flex items-center gap-2">
          <Share2 className="w-5 h-5" /> Your Active Pools to Share
        </h2>
        {myPools.length === 0 ? (
          <p className="text-xs text-slate-500">You are not in any pools yet.</p>
        ) : (
          <div className="space-y-3">
            {myPools.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F9F7] border border-[#E6EFE8] p-4"
              >
                <div>
                  <div className="text-xs font-bold text-[#0B4F2E]">{p.code}</div>
                  <div className="font-bold text-sm text-[#11241A]">{p.title}</div>
                  <div className="text-xs text-slate-500">
                    {p.participant_count}/{p.max_capacity} joined • {p.pickup_point}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyLink(p)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#DFF3E6] px-4 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#CBE9D5] cursor-pointer"
                >
                  {copiedId === p.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === p.id ? 'Copied Invite!' : 'Copy Invite Link'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
