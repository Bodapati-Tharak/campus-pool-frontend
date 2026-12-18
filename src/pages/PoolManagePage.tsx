import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Users } from 'lucide-react';
import { PoolCard } from '../components/PoolCard';
import { api, extractErrorMessage } from '../services/api';
import type { Pool } from '../types';

export function PoolManagePage() {
  const navigate = useNavigate();
  const [pools, setPools] = useState<Pool[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getPools({ mine: true });
      setPools(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Manage Your Pools
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track pools you created or joined, invite hostelmates, dispatch ready pools, or leave before paying.
          </p>
        </div>

        <Link
          to="/pools"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820]"
        >
          <Plus className="w-4 h-4" /> Create or Find Pools
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : pools.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-[#0B4F2E] mx-auto" />
          <h2 className="font-display font-bold text-lg text-[#11241A]">
            You haven't joined any active pools yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Browse open pools on your campus or pick any restaurant to start a new delivery pool.
          </p>
          <button
            onClick={() => navigate('/pools')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
          >
            Browse Open Pools <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pools.map((pool) => (
            <PoolCard key={pool.id} pool={pool} />
          ))}
        </div>
      )}
    </div>
  );
}
