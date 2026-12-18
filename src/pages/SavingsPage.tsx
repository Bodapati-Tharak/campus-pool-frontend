import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiggyBank, Receipt, Sparkles, TrendingUp } from 'lucide-react';
import { BillBreakdownCard } from '../components/BillBreakdownCard';
import { api, extractErrorMessage } from '../services/api';
import type { SavingsDashboard } from '../types';

export function SavingsPage() {
  const [data, setData] = useState<SavingsDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getSavingsDashboard()
      .then(setData)
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-64 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-red-600">{error}</div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Personal Savings Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track every rupee saved by pooling campus deliveries with your hostelmates.
          </p>
        </div>
        <Link
          to="/pools"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820]"
        >
          <Sparkles className="w-4 h-4" /> Join Another Pool
        </Link>
      </div>

      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B4F2E] text-white rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#DFF3E6] font-semibold">
            <span>Total Delivery Saved</span>
            <PiggyBank className="w-4 h-4" />
          </div>
          <div className="text-3xl font-extrabold mt-2">₹{data.total_saved.toFixed(2)}</div>
          <div className="text-xs text-[#DFF3E6] mt-1">
            Across {data.paid_orders} paid pool order(s)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Solo Cost Would Have Been</div>
          <div className="text-2xl font-extrabold text-slate-400 line-through mt-2">
            ₹{data.total_solo_would_have_paid.toFixed(2)}
          </div>
          <div className="text-xs text-slate-500 mt-1">With ₹40 solo delivery each time</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Actual Campus Pool Paid</div>
          <div className="text-2xl font-extrabold text-[#0B4F2E] mt-2">
            ₹{data.total_pool_paid.toFixed(2)}
          </div>
          <div className="text-xs text-[#16A34A] font-semibold mt-1">
            Avg ₹{data.average_savings_per_order.toFixed(2)} saved / order
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Completed Pickups</div>
          <div className="text-2xl font-extrabold text-[#11241A] mt-2">
            {data.collected_orders} / {data.paid_orders}
          </div>
          <div className="text-xs text-slate-500 mt-1">Verified via personal 6-digit OTP</div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <BillBreakdownCard
            bill={data.demo_example}
            title="Illustrative Savings Model (₹99 Meal • 5 Students)"
          />
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <h2 className="font-display font-bold text-lg text-[#0B4F2E] flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5" /> Savings by Order
            </h2>

            {data.recent_savings_orders.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-500">
                Complete your first simulated UPI pool payment to start logging savings!
              </div>
            ) : (
              <div className="space-y-3">
                {data.recent_savings_orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F9F7] border border-[#E6EFE8] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0B4F2E]">{o.pool_code}</span>
                        <span className="text-xs font-bold text-[#11241A]">
                          {o.restaurant_name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Solo ₹{o.bill.solo_total.toFixed(2)} → Paid ₹{o.bill.pool_total.toFixed(2)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#DFF3E6] px-3 py-1 text-xs font-extrabold text-[#16A34A]">
                        Saved ₹{o.bill.savings_amount.toFixed(2)}
                      </span>
                      <Link
                        to={`/pickup/${o.id}`}
                        className="text-xs font-bold text-[#0B4F2E] hover:underline inline-flex items-center gap-1"
                      >
                        <Receipt className="w-3.5 h-3.5" /> Receipt
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
