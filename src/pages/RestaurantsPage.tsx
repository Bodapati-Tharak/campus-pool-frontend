import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Leaf, MapPin, Search, Star, Users } from 'lucide-react';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage, resolveAssetUrl } from '../services/api';
import type { Restaurant } from '../types';

const CUISINE_CATEGORIES = [
  'All',
  'Pizza',
  'Burgers',
  'Biryani',
  'South Indian',
  'Momos',
  'Bowls',
  'North Indian',
  'Beverages',
  'Wraps',
];

export function RestaurantsPage() {
  const { student } = useUserContext();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [maxDist, setMaxDist] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getRestaurants({
        search: search || undefined,
        category: category !== 'All' ? category : undefined,
        veg_only: vegOnly || undefined,
        max_distance_km: maxDist,
        campus_id: student?.campus_id,
      });
      setRestaurants(data);
    } catch (err) {
      setError(extractErrorMessage(err));
      setRestaurants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [search, category, vegOnly, maxDist, student?.campus_id]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Nearby Campus Restaurants
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Curated sample restaurants near {student?.campus_name || 'your campus'}. Join an active pool or start a new one.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dosa, biryani, ₹99 bowl..."
              className="rounded-xl bg-white border border-[#DCE8DF] pl-9 pr-4 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
            />
          </div>

          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold border transition-colors cursor-pointer ${
              vegOnly
                ? 'bg-[#0B4F2E] text-white border-[#0B4F2E]'
                : 'bg-white text-slate-700 border-[#DCE8DF] hover:bg-[#ECF8F0]'
            }`}
          >
            <Leaf className="w-4 h-4" /> Pure Veg
          </button>

          <select
            value={maxDist || ''}
            onChange={(e) => setMaxDist(e.target.value ? Number(e.target.value) : undefined)}
            className="rounded-xl bg-white border border-[#DCE8DF] px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none"
          >
            <option value="">Any Distance</option>
            <option value="1.5">Within 1.5 km</option>
            <option value="2.0">Within 2.0 km</option>
          </select>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CUISINE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              category === cat
                ? 'bg-[#0B4F2E] text-white'
                : 'bg-white border border-[#DCE8DF] text-slate-700 hover:bg-[#ECF8F0]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 rounded-2xl border border-red-200 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-red-700">Failed to load demo restaurants</p>
          <p className="text-xs text-red-600 max-w-xl mx-auto">{error}</p>
          <button
            type="button"
            onClick={load}
            className="rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : restaurants.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-10 text-center space-y-3 text-sm text-slate-600">
          <p>No sample restaurants match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
              setVegOnly(false);
              setMaxDist(undefined);
            }}
            className="rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Clear Filters &amp; Show All Restaurants
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              to={`/restaurants/${r.id}`}
              className="group bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="relative">
                  <img
                    src={resolveAssetUrl(r.image_url)}
                    alt={r.name}
                    className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform"
                  />
                  {r.active_pool_count > 0 && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#0B4F2E] text-white px-3 py-1 text-xs font-bold shadow">
                      <Users className="w-3.5 h-3.5" /> {r.active_pool_count} Open Pool
                      {r.active_pool_count > 1 ? 's' : ''}
                    </span>
                  )}
                  {r.is_veg_only && (
                    <span className="absolute top-3 right-3 rounded-full bg-white/95 text-[#16A34A] px-2.5 py-1 text-[11px] font-bold">
                      Pure Veg
                    </span>
                  )}
                </div>

                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display font-bold text-lg text-[#11241A]">{r.name}</h2>
                    <span
                      className="inline-flex items-center gap-1 rounded-lg bg-[#DFF3E6] px-2 py-0.5 text-xs font-extrabold text-[#0B4F2E] shrink-0"
                      title="Demo rating"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}
                      <span className="text-[9px] font-semibold text-[#3B6B52]">DEMO</span>
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#3B6B52] mt-0.5">{r.cuisine_type}</p>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2">{r.description}</p>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-[#F7F9F7] border-t border-[#E6EFE8] flex items-center justify-between text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#0B4F2E]" /> {r.prep_time_mins} mins
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#0B4F2E]" /> {r.campus_distance_km} km
                </span>
                <span className="text-[#0B4F2E] font-bold">
                  Pool from ₹{Math.round(r.delivery_fee_solo / 5)} del.
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
