import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Leaf,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage, resolveAssetUrl } from '../services/api';
import type { MenuItem, Pool, RestaurantDetail } from '../types';

export function RestaurantDetailPage() {
  const { id } = useParams();
  const restaurantId = Number(id);
  const { student } = useUserContext();
  const navigate = useNavigate();

  const [restaurant, setRestaurant] = useState<RestaurantDetail | null>(null);
  const [openPools, setOpenPools] = useState<Pool[]>([]);
  const [selectedPoolId, setSelectedPoolId] = useState<number | ''>('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [addingItemId, setAddingItemId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const rest = await api.getRestaurantDetail(restaurantId, student?.campus_id);
      setRestaurant(rest);
      const pools = await api.getPools({ restaurant_id: restaurantId, status: 'open' });
      setOpenPools(pools);
      if (pools.length > 0) {
        const joined = pools.find((p) => p.is_member);
        setSelectedPoolId((joined || pools[0]).id);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [restaurantId, student?.campus_id]);

  const handleAddToPoolCart = async (item: MenuItem) => {
    setError('');
    setToast('');
    setAddingItemId(item.id);

    try {
      let targetPoolId = selectedPoolId ? Number(selectedPoolId) : null;
      if (!targetPoolId) {
        // Auto-create a new open pool for this restaurant
        const created = await api.createPool({
          restaurant_id: restaurantId,
          min_participants: 3,
          max_capacity: 5,
          window_minutes: 20,
        });
        targetPoolId = created.id;
      } else {
        const poolObj = openPools.find((p) => p.id === targetPoolId);
        if (poolObj && !poolObj.is_member) {
          await api.joinPool(targetPoolId);
        }
      }

      await api.addCartItem(targetPoolId, { menu_item_id: item.id, quantity: 1 });
      setToast(`Added "${item.name}" to your personal pool cart!`);
      navigate(`/pools/${targetPoolId}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAddingItemId(null);
    }
  };

  const handleAddToSoloCart = async (item: MenuItem) => {
    setError('');
    setToast('');
    setAddingItemId(item.id);
    try {
      const soloOrder = await api.addSoloCartItem({
        restaurant_id: restaurantId,
        menu_item_id: item.id,
        quantity: 1,
      });
      setToast(`Added "${item.name}" to your individual order cart!`);
      navigate(`/checkout/${soloOrder.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAddingItemId(null);
    }
  };

  const handleCreateNewPool = async () => {
    try {
      const created = await api.createPool({
        restaurant_id: restaurantId,
        min_participants: 3,
        max_capacity: 5,
        window_minutes: 20,
      });
      navigate(`/pools/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-52 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-red-600 font-semibold">{error || 'Restaurant not found'}</p>
        <Link to="/restaurants" className="mt-4 inline-block text-sm font-bold text-[#0B4F2E]">
          ← Back to Restaurants
        </Link>
      </div>
    );
  }

  const categories = ['All', ...Array.from(new Set(restaurant.menu_items.map((m) => m.category)))];
  const filteredItems = restaurant.menu_items.filter((m) => {
    if (vegOnly && !m.is_veg) return false;
    if (category !== 'All' && m.category !== category) return false;
    if (search) {
      const s = search.toLowerCase();
      return (
        m.name.toLowerCase().includes(s) ||
        m.description.toLowerCase().includes(s) ||
        m.category.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <Link
        to="/restaurants"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> All Restaurants
      </Link>

      {/* Restaurant Header Card */}
      <div className="bg-white rounded-3xl border border-[#DCE8DF] overflow-hidden shadow-sm grid lg:grid-cols-12">
        <div className="lg:col-span-4">
          <img
            src={resolveAssetUrl(restaurant.image_url)}
            alt={restaurant.name}
            className="w-full h-56 lg:h-full object-cover"
          />
        </div>
        <div className="lg:col-span-8 p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
                {restaurant.name}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#DFF3E6] px-3 py-1 text-sm font-extrabold text-[#0B4F2E]">
                <Star className="w-4 h-4 fill-current" /> {restaurant.rating}
              </span>
            </div>
            <p className="text-sm font-semibold text-[#3B6B52] mt-1">{restaurant.cuisine_type}</p>
            <p className="text-sm text-slate-600 mt-2">{restaurant.description}</p>

            <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-4 h-4 text-[#0B4F2E]" /> Prep ~{restaurant.prep_time_mins} mins
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-4 h-4 text-[#0B4F2E]" /> {restaurant.campus_distance_km} km from campus
              </span>
              <span>
                Solo delivery ₹{restaurant.delivery_fee_solo} • Platform fee ₹{restaurant.platform_fee}
              </span>
            </div>
          </div>

          {/* Active Pool Selector Bar */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {openPools.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#0B4F2E] flex items-center gap-1">
                  <Users className="w-4 h-4" /> Ordering into Pool:
                </span>
                <select
                  value={selectedPoolId}
                  onChange={(e) => setSelectedPoolId(e.target.value ? Number(e.target.value) : '')}
                  className="rounded-xl border border-[#CBE9D5] bg-[#ECF8F0] px-3 py-2 text-xs font-bold text-[#0B4F2E]"
                >
                  {openPools.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.participant_count}/{p.max_capacity} joined (₹
                      {p.current_shared_delivery_fee.toFixed(0)} del.)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="text-xs text-slate-600">
                No open pool for this restaurant yet — adding any item starts one automatically!
              </span>
            )}

            <button
              type="button"
              onClick={handleCreateNewPool}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white hover:bg-[#073820] cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Start Fresh Pool
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {toast && (
        <div className="rounded-xl bg-[#DFF3E6] border border-[#16A34A] p-3 text-xs font-bold text-[#0B4F2E]">
          {toast}
        </div>
      )}

      {/* Menu Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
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

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="rounded-xl bg-white border border-[#DCE8DF] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
            />
          </div>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold border cursor-pointer ${
              vegOnly
                ? 'bg-[#0B4F2E] text-white border-[#0B4F2E]'
                : 'bg-white text-slate-700 border-[#DCE8DF]'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" /> Veg
          </button>
        </div>
      </div>

      {/* Menu Items Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-[#DCE8DF] p-4 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <img
                src={resolveAssetUrl(item.image_url)}
                alt={item.name}
                className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[#E6EFE8]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-3 h-3 rounded-sm border-2 inline-block ${
                      item.is_veg ? 'border-green-600 bg-green-600' : 'border-red-600 bg-red-600'
                    }`}
                    title={item.is_veg ? 'Vegetarian' : 'Non-Veg'}
                  />
                  <span className="text-[11px] font-semibold text-slate-400">{item.category}</span>
                  {item.is_bestseller && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                      <Sparkles className="w-2.5 h-2.5" /> Bestseller
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-base text-[#11241A] mt-0.5">
                  {item.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.description}</p>
                <div className="mt-2 flex items-center gap-3">
                  <span className="font-extrabold text-base text-[#0B4F2E]">₹{item.price}</span>
                  <span className="text-[11px] text-[#16A34A] font-semibold">
                    ~₹{Math.round(item.price + restaurant.delivery_fee_solo / 5 + restaurant.platform_fee)} in 5-student pool
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0 flex flex-col gap-1.5">
              <button
                type="button"
                disabled={addingItemId === item.id}
                onClick={() => handleAddToPoolCart(item)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                {addingItemId === item.id ? 'Adding...' : 'Order in Pool'}
              </button>
              <button
                type="button"
                disabled={addingItemId === item.id}
                onClick={() => handleAddToSoloCart(item)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0B4F2E] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" />
                Order Solo
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
