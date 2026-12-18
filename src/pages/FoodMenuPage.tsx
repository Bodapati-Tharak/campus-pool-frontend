import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import type { MenuItem } from '../types';

interface SearchEntry {
  item: MenuItem;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_image: string;
}

export function FoodMenuPage() {
  const { student } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<SearchEntry[]>([]);
  const [query, setQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.searchMenu({
        q: query || undefined,
        veg_only: vegOnly || undefined,
        max_price: maxPrice,
      });
      setEntries(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [query, vegOnly, maxPrice]);

  const handleQuickOrder = async (entry: SearchEntry) => {
    if (!student) {
      navigate('/auth');
      return;
    }
    setBusyId(entry.item.id);
    setError('');
    try {
      const openPools = await api.getPools({ restaurant_id: entry.restaurant_id, status: 'open' });
      let poolId: number;
      if (openPools.length > 0) {
        poolId = openPools[0].id;
        if (!openPools[0].is_member) {
          await api.joinPool(poolId);
        }
      } else {
        const created = await api.createPool({
          restaurant_id: entry.restaurant_id,
          min_participants: 3,
          max_capacity: 5,
          window_minutes: 20,
        });
        poolId = created.id;
      }
      await api.addCartItem(poolId, { menu_item_id: entry.item.id, quantity: 1 });
      navigate(`/pools/${poolId}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Campus Food Menu Explorer
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search dishes across all sample restaurants and add straight into an open pool.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dosa, biryani, momos..."
              className="rounded-xl bg-white border border-[#DCE8DF] pl-9 pr-4 py-2 text-sm w-60 focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
            />
          </div>

          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border cursor-pointer ${
              vegOnly
                ? 'bg-[#0B4F2E] text-white border-[#0B4F2E]'
                : 'bg-white text-slate-700 border-[#DCE8DF]'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" /> Pure Veg
          </button>

          <select
            value={maxPrice || ''}
            onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : undefined)}
            className="rounded-xl bg-white border border-[#DCE8DF] px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="">Any Price</option>
            <option value="99">Under ₹99</option>
            <option value="129">Under ₹129</option>
            <option value="150">Under ₹150</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {entries.map((e) => (
            <div
              key={e.item.id}
              className="bg-white rounded-2xl border border-[#DCE8DF] p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <img
                  src={e.item.image_url}
                  alt={e.item.name}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E6EFE8]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-xs border ${
                        e.item.is_veg ? 'border-green-600 bg-green-600' : 'border-red-600 bg-red-600'
                      }`}
                    />
                    <Link
                      to={`/restaurants/${e.restaurant_id}`}
                      className="text-[11px] font-bold text-[#3B6B52] hover:underline truncate"
                    >
                      {e.restaurant_name}
                    </Link>
                    {e.item.is_bestseller && (
                      <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <h2 className="font-display font-bold text-sm text-[#11241A] mt-0.5">
                    {e.item.name}
                  </h2>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{e.item.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div>
                  <span className="text-base font-extrabold text-[#0B4F2E]">₹{e.item.price}</span>
                  <span className="text-[11px] text-[#16A34A] ml-2 font-semibold">
                    ~₹{e.item.price + 13} pooled
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busyId === e.item.id}
                  onClick={() => handleQuickOrder(e)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F2E] px-3 py-2 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-50 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  {busyId === e.item.id ? 'Adding...' : 'Add to Pool'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
