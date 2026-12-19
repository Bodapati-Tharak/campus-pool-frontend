import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Clock,
  Compass,
  IndianRupee,
  KeyRound,
  Layers,
  Leaf,
  MapPin,
  PiggyBank,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
  Users,
  Utensils,
  Wifi,
} from 'lucide-react';
import { CountdownBadge } from '../components/CountdownBadge';
import { PoolCard } from '../components/PoolCard';
import { PoolSuggestionBanner } from '../components/PoolSuggestionBanner';
import { useUserContext } from '../context/UserContext';
import { useLiveOrdering } from '../hooks/useLiveOrdering';
import { api, extractErrorMessage, resolveAssetUrl } from '../services/api';
import type {
  AffordableFoodItem,
  Order,
  PoolRecommendation,
  PoolSuggestion,
  Restaurant,
  SavingsDashboard,
} from '../types';

export function DashboardPage() {
  const { student } = useUserContext();
  const navigate = useNavigate();

  const [recs, setRecs] = useState<PoolRecommendation[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [foodRecs, setFoodRecs] = useState<AffordableFoodItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [suggestions, setSuggestions] = useState<PoolSuggestion[]>([]);
  const [savings, setSavings] = useState<SavingsDashboard | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [addingFoodId, setAddingFoodId] = useState<number | null>(null);
  const [restSearch, setRestSearch] = useState('');
  const [restVegOnly, setRestVegOnly] = useState(false);
  const [actionError, setActionError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [recData, restData, foodData, orderData, savData, suggData] = await Promise.all([
        api.getPoolRecommendations(),
        api.getRestaurants({ campus_id: student?.campus_id }),
        api.getAffordableFood({ budget: 150 }),
        api.getOrders(),
        api.getSavingsDashboard(),
        api.getPoolSuggestions(),
      ]);
      setRecs(recData);
      setRestaurants(restData);
      setFoodRecs(foodData);
      setOrders(orderData);
      setSavings(savData);
      setSuggestions(suggData);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [student?.campus_id]);

  const { summary, connectionMode, lastUpdated, error: liveError } = useLiveOrdering(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleJoin = async (poolId: number) => {
    setJoiningId(poolId);
    setActionError('');
    try {
      await api.joinPool(poolId);
      navigate(`/pools/${poolId}`);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setJoiningId(null);
    }
  };

  const handleQuickAddFood = async (item: AffordableFoodItem) => {
    setAddingFoodId(item.menu_item.id);
    setActionError('');
    try {
      let targetPoolId = item.active_pool_id;
      if (!targetPoolId) {
        const created = await api.createPool({
          restaurant_id: item.restaurant_id,
          min_participants: 3,
          max_capacity: 5,
          window_minutes: 25,
        });
        targetPoolId = created.id;
      } else {
        const poolDetail = await api.getPoolDetail(targetPoolId);
        if (!poolDetail.is_member) {
          await api.joinPool(targetPoolId);
        }
      }
      await api.addCartItem(targetPoolId, { menu_item_id: item.menu_item.id, quantity: 1 });
      navigate(`/pools/${targetPoolId}`);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setAddingFoodId(null);
    }
  };

  const handleLookupCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError('');
    if (!inviteCode.trim()) return;
    try {
      const pool = await api.getPoolByCode(inviteCode.trim());
      navigate(`/pools/${pool.id}`);
    } catch (err) {
      setCodeError(extractErrorMessage(err));
    }
  };

  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const readyForPickup = activeOrders.filter(
    (o) => o.status === 'paid' && o.my_otp && !o.my_otp.is_verified
  );

  const memberPoolIds = new Set(
    summary?.pools
      .filter((p) => p.members.some((m) => m.student_id === student?.id))
      .map((p) => p.id) || []
  );

  const visibleRestaurants = restaurants.filter((r) => {
    if (restVegOnly && !r.is_veg_only) return false;
    if (restSearch.trim()) {
      const s = restSearch.toLowerCase();
      return (
        r.name.toLowerCase().includes(s) ||
        r.cuisine_type.toLowerCase().includes(s) ||
        r.description.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-8">
      {/* Hero Banner — Zero Login / Immediate Access */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0B4F2E] to-[#146C43] text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3E8] px-3 py-1 text-xs font-bold text-[#C2410C]">
                Proposed Swiggy Feature • Hackathon Demo Mode
              </span>
              <Link
                to="/universities"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-semibold text-[#DFF3E6] transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                {student?.university_name || student?.campus_name || 'Shiv Nadar University Chennai'}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/40 border border-white/20 px-3 py-1 text-xs font-bold text-white">
                <Wifi className="w-3.5 h-3.5" />
                {connectionMode === 'websocket' ? 'LIVE • WebSocket' : 'LIVE • Auto-Sync'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Campus Pool — Order Together. Save Together.
            </h1>

            <p className="text-xs sm:text-sm text-[#DFF3E6]/90 max-w-2xl">
              Combine compatible campus food orders into one delivery, split the delivery charge transparently, keep your own personal cart and bill separate, and collect at your campus pickup gate. No sign-in required in demo mode.
            </p>

            <div className="pt-2 flex flex-wrap gap-2.5">
              <Link
                to="/pools/create"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0B4F2E] px-4 py-2.5 text-sm font-bold hover:bg-[#DFF3E6] transition-colors"
              >
                <Plus className="w-4 h-4" /> Create Pool
              </Link>
              <Link
                to="/pools"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#073820] text-white px-4 py-2.5 text-sm font-bold hover:bg-black/30 transition-colors"
              >
                <Users className="w-4 h-4" /> Join Pool
              </Link>
              <Link
                to="/restaurants"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <Store className="w-4 h-4" /> All Restaurants
              </Link>
              <Link
                to="/assistant"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <Bot className="w-4 h-4" /> AI Assistant
              </Link>
            </div>
          </div>

          {/* Join by Invite Code + Personal Savings */}
          <div className="bg-white/10 backdrop-blur rounded-2xl p-4 sm:p-5 border border-white/15 w-full lg:w-80 space-y-4 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#DFF3E6]">Your Delivery Savings</div>
                <div className="text-2xl font-extrabold">
                  ₹{savings ? savings.total_saved.toFixed(0) : '0'}
                </div>
              </div>
              <Link
                to="/savings"
                className="rounded-xl bg-[#DFF3E6] text-[#0B4F2E] p-2.5 hover:bg-white transition-colors"
                title="Savings Dashboard"
              >
                <PiggyBank className="w-5 h-5" />
              </Link>
            </div>

            <form onSubmit={handleLookupCode} className="space-y-2">
              <label className="block text-xs font-semibold text-[#DFF3E6]">
                Open Pool by Invite Code (e.g. CP-4012)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="CP-4012"
                    className="w-full rounded-xl bg-white text-[#11241A] pl-9 pr-3 py-2 text-sm font-bold focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#16A34A] px-3.5 py-2 text-sm font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Open
                </button>
              </div>
              {codeError && <p className="text-xs text-amber-200">{codeError}</p>}
            </form>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-700">
          {actionError}
        </div>
      )}

      {liveError && !summary && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          <span className="font-bold">Backend API not connected:</span> Campus Pool requires the FastAPI backend for live multi-user pool counts, cart isolation, and simulated checkout. Set <code className="font-mono bg-amber-100 px-1 rounded">VITE_API_BASE_URL</code> in deployment settings or run the backend locally at <code className="font-mono bg-amber-100 px-1 rounded">http://127.0.0.1:8000</code>.
        </div>
      )}

      {/* Workflow A: Active Automatic Post-Order Pool Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-3">
          {suggestions.map((s) => (
            <PoolSuggestionBanner
              key={s.id}
              suggestion={s}
              onResolved={() => {
                setSuggestions((prev) => prev.filter((item) => item.id !== s.id));
                loadData();
              }}
            />
          ))}
        </div>
      )}

      {/* LIVE ORDERING COUNTS */}
      <section data-testid="live-ordering-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5" />
              Real-Time Database Metrics ({connectionMode === 'websocket' ? 'WebSocket Live' : 'Polling'})
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Live Campus Ordering Activity
            </h2>
          </div>
          {lastUpdated && (
            <span className="text-xs text-slate-500">
              Updated: {lastUpdated}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Students Ordering Now</span>
              <Users className="w-4 h-4 text-[#0B4F2E]" />
            </div>
            <div
              data-testid="live-total-students"
              className="text-3xl font-extrabold text-[#0B4F2E] mt-2"
            >
              {summary ? summary.total_students_ordering : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Active participants across live pools
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Active Pools</span>
              <Layers className="w-4 h-4 text-[#16A34A]" />
            </div>
            <div
              data-testid="live-active-pools"
              className="text-3xl font-extrabold text-[#0B4F2E] mt-2"
            >
              {summary ? summary.active_pools_count : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {summary ? `${summary.open_pools_count} open for joining` : 'Loading...'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Available Joining Slots</span>
              <Clock className="w-4 h-4 text-[#0B4F2E]" />
            </div>
            <div
              data-testid="live-available-slots"
              className="text-3xl font-extrabold text-[#16A34A] mt-2"
            >
              {summary ? summary.total_available_slots : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {summary ? `${summary.total_food_items_count} food item(s) ordered` : 'Remaining spots'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Aggregate Order Value</span>
              <IndianRupee className="w-4 h-4 text-[#0B4F2E]" />
            </div>
            <div
              data-testid="live-aggregate-value"
              className="text-3xl font-extrabold text-[#0B4F2E] mt-2"
            >
              {summary ? `₹${summary.aggregate_order_value.toFixed(0)}` : '—'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {summary
                ? `${summary.orders_with_items_count} active cart(s) with items`
                : 'Loading...'}
            </div>
          </div>
        </div>

        {/* Live Pools Breakdown */}
        {summary && summary.pools.length > 0 && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {summary.pools.map((lp) => {
              const isMember = memberPoolIds.has(lp.id);
              const closesLabel = new Date(lp.closes_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={lp.id}
                  data-testid={`live-pool-card-${lp.code}`}
                  className="bg-white rounded-2xl border border-[#DCE8DF] p-4 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold bg-[#ECF8F0] text-[#0B4F2E] px-2.5 py-0.5 rounded-md">
                        {lp.code}
                      </span>
                      <CountdownBadge initialSeconds={lp.seconds_remaining} status={lp.status} />
                    </div>
                    <h3 className="font-display font-bold text-base text-[#11241A] mt-2 truncate">
                      {lp.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lp.restaurant_name} • <strong className="capitalize">{lp.status}</strong> • Closes {closesLabel}
                    </p>

                    <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-[#F7F9F7] p-2.5 text-center text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500">Members</div>
                        <div className="font-extrabold text-[#0B4F2E]">
                          {lp.participant_count}/{lp.max_capacity}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Slots</div>
                        <div className="font-extrabold text-[#16A34A]">{lp.spots_left}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Items</div>
                        <div className="font-extrabold text-[#11241A]">{lp.total_items_count}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Value</div>
                        <div className="font-extrabold text-[#0B4F2E]">
                          ₹{lp.aggregate_order_value.toFixed(0)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 px-1">
                      <span>Shared delivery:</span>
                      <span className="font-bold text-[#0B4F2E]">
                        ₹{lp.current_shared_delivery_fee.toFixed(0)}/student{' '}
                        <span className="line-through text-slate-400 font-normal">
                          ₹{lp.solo_delivery_fee.toFixed(0)}
                        </span>
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {lp.members.map((m) => (
                        <span
                          key={m.student_id}
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            m.student_id === student?.id
                              ? 'bg-[#0B4F2E] text-white border-[#0B4F2E]'
                              : 'bg-[#F7F9F7] text-slate-700 border-[#DCE8DF]'
                          }`}
                        >
                          {m.student_name}
                          {m.student_id === student?.id ? ' (You)' : ''}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex gap-2">
                    {isMember ? (
                      <Link
                        to={`/pools/${lp.id}`}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#0B4F2E] px-3 py-2 text-xs font-bold text-white hover:bg-[#073820]"
                      >
                        Open My Cart <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : lp.status === 'open' && lp.spots_left > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleJoin(lp.id)}
                          disabled={joiningId === lp.id}
                          className="flex-1 rounded-xl bg-[#0B4F2E] px-3 py-2 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
                        >
                          {joiningId === lp.id ? 'Joining...' : 'Join Pool'}
                        </button>
                        <Link
                          to={`/pools/${lp.id}`}
                          className="rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#ECF8F0]"
                        >
                          View
                        </Link>
                      </>
                    ) : (
                      <Link
                        to={`/pools/${lp.id}`}
                        className="flex-1 text-center rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs font-bold text-slate-600 hover:bg-[#F7F9F7]"
                      >
                        {lp.status !== 'open' ? `Pool ${lp.status}` : 'Pool Full'} — View
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Ordering Activity */}
        {summary && summary.individual_orders.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <h3 className="font-display font-bold text-sm text-[#0B4F2E] mb-3">
              Recent Ordering Activity ({summary.individual_orders.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="py-2 pr-3">Participant</th>
                    <th className="py-2 pr-3">Pool</th>
                    <th className="py-2 pr-3">Restaurant</th>
                    <th className="py-2 pr-3">Items</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Order Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.individual_orders.slice(0, 8).map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-2 pr-3 font-bold text-[#11241A]">
                        {ord.student_name}
                        {ord.student_id === student?.id && (
                          <span className="ml-1.5 text-[10px] bg-[#DFF3E6] text-[#0B4F2E] px-1.5 py-0.5 rounded">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <Link to={`/pools/${ord.pool_id}`} className="font-bold text-[#0B4F2E] hover:underline">
                          {ord.pool_code}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{ord.restaurant_name}</td>
                      <td className="py-2 pr-3 text-slate-600">{ord.item_count}</td>
                      <td className="py-2 pr-3">
                        <span className="capitalize rounded-full bg-[#F7F9F7] border border-[#DCE8DF] px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-2 text-right font-extrabold text-[#0B4F2E]">
                        ₹{ord.pool_total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Ready for OTP Pickup Alert */}
      {readyForPickup.length > 0 && (
        <div className="rounded-2xl bg-[#ECF8F0] border border-[#16A34A]/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[#0B4F2E] text-white shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-[#0B4F2E]">
                {readyForPickup[0].delivery_stage && readyForPickup[0].delivery_stage >= 6
                  ? `Order Ready at ${readyForPickup[0].pickup_point}!`
                  : `Active Paid Order • Pool ${readyForPickup[0].pool_code}`}
              </h2>
              <p className="text-xs text-slate-700 mt-0.5">
                {readyForPickup[0].restaurant_name} • Personal Pickup OTP:{' '}
                <span className="font-extrabold text-[#0B4F2E] tracking-widest bg-white px-2 py-0.5 rounded border border-[#CBE9D5]">
                  {readyForPickup[0].my_otp?.otp_code}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {readyForPickup[0].pool_id && (
              <Link
                to={`/delivery/${readyForPickup[0].pool_id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-white"
              >
                <Truck className="w-3.5 h-3.5" /> Track
              </Link>
            )}
            <Link
              to={`/pickup/${readyForPickup[0].id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#073820]"
            >
              Verify & Collect <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Restaurant Discovery directly on Homepage */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5" /> Restaurant Discovery
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Campus Partner Restaurants
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={restSearch}
                onChange={(e) => setRestSearch(e.target.value)}
                placeholder="Search restaurants or cuisines..."
                className="rounded-xl bg-white border border-[#DCE8DF] pl-9 pr-3 py-1.5 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
              />
            </div>
            <button
              type="button"
              onClick={() => setRestVegOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                restVegOnly
                  ? 'bg-[#0B4F2E] text-white border-[#0B4F2E]'
                  : 'bg-white text-slate-700 border-[#DCE8DF]'
              }`}
            >
              <Leaf className="w-3.5 h-3.5" /> Pure Veg
            </button>
            <Link to="/restaurants" className="text-xs font-bold text-[#0B4F2E] hover:underline ml-1">
              Explore all →
            </Link>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleRestaurants.slice(0, 6).map((r) => (
            <Link
              key={r.id}
              to={`/restaurants/${r.id}`}
              className="bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-sm hover:shadow-md transition-all flex items-center gap-3.5 p-3.5"
            >
              <img
                src={resolveAssetUrl(r.image_url)}
                alt={r.name}
                className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[#E6EFE8]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-[#11241A] truncate">{r.name}</h3>
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-[#DFF3E6] px-1.5 py-0.5 text-[11px] font-bold text-[#0B4F2E] shrink-0">
                    <Star className="w-3 h-3 fill-current" /> {r.rating}
                  </span>
                </div>
                <p className="text-[11px] text-[#3B6B52] font-semibold truncate">{r.cuisine_type}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{r.prep_time_mins} mins • {r.campus_distance_km} km</span>
                  {r.active_pool_count > 0 ? (
                    <span className="font-bold text-[#16A34A]">
                      {r.active_pool_count} Open Pool{r.active_pool_count > 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="font-semibold text-[#0B4F2E]">Start Pool</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Food Recommendations directly on Homepage */}
      {foodRecs.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
                <Utensils className="w-3.5 h-3.5" /> Food Recommendations
              </div>
              <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
                Top Pooled Meals Under ₹150
              </h2>
            </div>
            <Link to="/food-menu" className="text-sm font-bold text-[#0B4F2E] hover:underline">
              Full menu explorer →
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {foodRecs.slice(0, 4).map((rec) => (
              <div
                key={rec.menu_item.id}
                className="bg-white rounded-2xl border border-[#DCE8DF] p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={resolveAssetUrl(rec.menu_item.image_url)}
                    alt={rec.menu_item.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E6EFE8]"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm text-[#11241A] truncate">
                      {rec.menu_item.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">{rec.restaurant_name}</p>
                    <p className="text-[11px] text-[#16A34A] font-semibold mt-1">{rec.reason}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-sm font-extrabold text-[#0B4F2E]">
                      ₹{rec.menu_item.price}
                    </span>
                    <span className="text-[10px] text-slate-500 ml-1">
                      (~₹{rec.estimated_pool_total.toFixed(0)} pooled)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={addingFoodId === rec.menu_item.id}
                    onClick={() => handleQuickAddFood(rec)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F2E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    {addingFoodId === rec.menu_item.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Pool Recommendations */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> AI Intelligent Order Matching
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Recommended Open Pools
            </h2>
          </div>
          <Link to="/pools" className="text-sm font-bold text-[#0B4F2E] hover:underline">
            View all pools →
          </Link>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
            ))}
          </div>
        ) : recs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-8 text-center">
            <p className="text-sm text-slate-600">
              No open pools available right now. Start a new pool from any restaurant!
            </p>
            <Link
              to="/restaurants"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2 text-sm font-bold text-white"
            >
              Pick a Restaurant
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recs.map((rec) => (
              <div key={rec.pool.id} className="space-y-2">
                <PoolCard
                  pool={rec.pool}
                  matchScore={rec.match_score}
                  prediction={rec.prediction}
                  onJoin={handleJoin}
                  joining={joiningId === rec.pool.id}
                />
                <div className="px-2 text-[11px] text-slate-500">
                  Why matched: {rec.reasons.slice(0, 2).join(' • ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Personal Orders */}
      {activeOrders.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Your Recent Pool Orders
            </h2>
            <Link to="/orders" className="text-sm font-bold text-[#0B4F2E] hover:underline">
              Full order history →
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {activeOrders.slice(0, 4).map((o) => (
              <div
                key={o.id}
                className="bg-white rounded-2xl border border-[#DCE8DF] p-4 flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolveAssetUrl(o.restaurant_image)}
                    alt={o.restaurant_name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0B4F2E]">{o.pool_code}</span>
                      <span className="text-[11px] rounded-full bg-[#ECF8F0] px-2 py-0.5 font-semibold text-[#0B4F2E] capitalize">
                        {o.status}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-[#11241A] truncate">
                      {o.restaurant_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {o.items.length} item(s) • Total ₹{o.bill.pool_total.toFixed(0)} (Saved ₹
                      {o.bill.savings_amount.toFixed(0)})
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {o.status === 'placed' ? (
                    <Link
                      to={`/checkout/${o.id}`}
                      className="rounded-xl bg-[#0B4F2E] px-3 py-2 text-xs font-bold text-white"
                    >
                      Pay ₹{o.bill.pool_total.toFixed(0)}
                    </Link>
                  ) : o.status === 'paid' && o.my_otp && !o.my_otp.is_verified ? (
                    <Link
                      to={`/pickup/${o.id}`}
                      className="rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-bold text-white"
                    >
                      OTP Pickup
                    </Link>
                  ) : (
                    <Link
                      to={o.pool_id ? `/pools/${o.pool_id}` : `/order-confirmation/${o.id}`}
                      className="rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs font-bold text-[#0B4F2E]"
                    >
                      Details
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
