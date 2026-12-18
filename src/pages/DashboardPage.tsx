import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Compass,
  KeyRound,
  MapPin,
  PiggyBank,
  Search,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { PoolCard } from '../components/PoolCard';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import type { Order, PoolRecommendation, SavingsDashboard } from '../types';

export function DashboardPage() {
  const { student } = useAuth();
  const navigate = useNavigate();

  const [recs, setRecs] = useState<PoolRecommendation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [savings, setSavings] = useState<SavingsDashboard | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recData, orderData, savData] = await Promise.all([
        api.getPoolRecommendations(),
        api.getOrders(),
        api.getSavingsDashboard(),
      ]);
      setRecs(recData);
      setOrders(orderData);
      setSavings(savData);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleJoin = async (poolId: number) => {
    setJoiningId(poolId);
    try {
      await api.joinPool(poolId);
      navigate(`/pools/${poolId}`);
    } catch (err) {
      alert(extractErrorMessage(err));
    } finally {
      setJoiningId(null);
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-8">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0B4F2E] to-[#146C43] text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#DFF3E6] mb-3">
              <MapPin className="w-3.5 h-3.5" />
              {student?.campus_name} {student?.hostel_name ? `• ${student.hostel_name}` : ''}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Hey {student?.full_name.split(' ')[0]}, hungry on campus?
            </h1>
            <p className="text-sm text-[#DFF3E6] mt-1.5 max-w-xl">
              Join an open hostel pool to cut delivery fees to ₹8, or ask the Campus Pool AI Assistant to find meals under ₹150.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                to="/restaurants"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0B4F2E] px-4 py-2.5 text-sm font-bold hover:bg-[#DFF3E6] transition-colors"
              >
                <Store className="w-4 h-4" /> Browse Restaurants
              </Link>
              <Link
                to="/pools"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#073820] text-white px-4 py-2.5 text-sm font-bold hover:bg-black/30 transition-colors"
              >
                <Compass className="w-4 h-4" /> Discover Pools
              </Link>
              <Link
                to="/assistant"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <Bot className="w-4 h-4" /> Ask AI Assistant
              </Link>
            </div>
          </div>

          {/* Join by Invite Code + Total Savings */}
          <div className="bg-white/10 backdrop-blur rounded-2xl p-4 sm:p-5 border border-white/15 w-full lg:w-80 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#DFF3E6]">Lifetime Delivery Savings</div>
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
                Have a Pool Invite Code? (e.g. CP-4012)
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
            <Link
              to={`/delivery/${readyForPickup[0].pool_id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-white"
            >
              <Truck className="w-3.5 h-3.5" /> Track
            </Link>
            <Link
              to={`/pickup/${readyForPickup[0].id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#073820]"
            >
              Verify & Collect <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* AI Pool Recommendations */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> AI Intelligent Order Matching
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Recommended Pools for Your Hostel & Campus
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
              No open pools matched on your campus right now. Start a new pool from any restaurant!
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
                  src={o.restaurant_image}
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
                    to={`/pools/${o.pool_id}`}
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
    </div>
  );
}
