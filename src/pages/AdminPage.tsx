import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import type { AdminOverview } from '../types';

export function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const overview = await api.getAdminOverview();
      setData(overview);
    } catch (err) {
      setError(extractErrorMessage(err));
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdvance = async (poolId: number) => {
    setBusyId(poolId);
    setError('');
    setMsg('');
    try {
      const del = await api.adminAdvanceDelivery(poolId);
      setMsg(`Pool #${poolId} delivery advanced to Stage ${del.current_stage}/7: ${del.stage_label}`);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setError('');
    setMsg('');
    try {
      await api.adminResetDemo();
      setConfirmReset(false);
      setMsg('Demonstration data reset cleanly to initial seeded state.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-72 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-red-600 font-semibold">{error || 'Unable to load operations console.'}</p>
        <button
          type="button"
          onClick={load}
          className="rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#16A34A]">
            <ShieldCheck className="w-4 h-4" /> Campus Pool Operations & Simulator
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Live Pool & Delivery Simulator Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reset Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2">
              <span className="text-xs font-bold text-red-800">Confirm reset?</span>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetting}
                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {resetting ? 'Resetting...' : 'Yes, Reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="rounded-xl bg-[#DFF3E6] border border-[#16A34A] p-3 text-xs font-bold text-[#0B4F2E]">
          {msg}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active / Total Pools</span>
            <Truck className="w-4 h-4 text-[#0B4F2E]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0B4F2E] mt-2">
            {data.active_pools_count} / {data.total_pools_count}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Campus Sessions</span>
            <Users className="w-4 h-4 text-[#0B4F2E]" />
          </div>
          <div className="text-2xl font-extrabold text-[#11241A] mt-2">
            {data.registered_students_count}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Paid / Completed Orders</span>
            <ShoppingBag className="w-4 h-4 text-[#0B4F2E]" />
          </div>
          <div className="text-2xl font-extrabold text-[#11241A] mt-2">
            {data.paid_orders_count} / {data.completed_orders_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {data.successful_pickups_count} verified OTP pickups
          </div>
        </div>

        <div className="bg-[#0B4F2E] text-white rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#DFF3E6] font-semibold">
            <span>Estimated Student Savings</span>
            <PiggyBank className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-2">
            ₹{data.total_estimated_savings.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Pool & Delivery Stage Simulator */}
      <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
        <h2 className="font-display font-bold text-lg text-[#0B4F2E] mb-4">
          Pools & Delivery Progression Simulator
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Code</th>
                <th className="py-2.5 pr-3">Restaurant</th>
                <th className="py-2.5 pr-3">Members</th>
                <th className="py-2.5 pr-3">Pool Status</th>
                <th className="py-2.5 pr-3">Delivery Stage</th>
                <th className="py-2.5">Simulate Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.pools.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-3 font-bold text-[#0B4F2E]">{p.code}</td>
                  <td className="py-3 pr-3 font-semibold text-[#11241A]">{p.restaurant_name}</td>
                  <td className="py-3 pr-3">
                    {p.participant_count}/{p.max_capacity}
                  </td>
                  <td className="py-3 pr-3 capitalize">{p.status}</td>
                  <td className="py-3 pr-3">
                    {p.delivery_stage ? (
                      <span className="rounded-full bg-[#ECF8F0] px-2.5 py-1 font-bold text-[#0B4F2E]">
                        {p.delivery_stage}/7 • {p.delivery_stage_label}
                      </span>
                    ) : (
                      <span className="text-slate-400">Not dispatched</span>
                    )}
                  </td>
                  <td className="py-3">
                    {p.status !== 'cancelled' && (!p.delivery_stage || p.delivery_stage < 7) ? (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleAdvance(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F2E] px-3 py-1.5 text-white font-bold hover:bg-[#073820] disabled:opacity-50 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        {busyId === p.id
                          ? 'Updating...'
                          : p.delivery_stage
                            ? 'Next Stage'
                            : 'Start Delivery'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#16A34A] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Done
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Orders & Payments */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
          <h2 className="font-display font-bold text-base text-[#0B4F2E] mb-3">
            Recent Orders & Pickups
          </h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {data.recent_orders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between rounded-xl bg-[#F7F9F7] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-[#11241A]">
                    {o.student_name} • {o.pool_code}
                  </div>
                  <div className="text-slate-500">{o.restaurant_name}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#0B4F2E]">₹{o.pool_total.toFixed(2)}</div>
                  <div className="text-[11px] capitalize text-slate-500">
                    {o.status} {o.collected ? '• Collected ✓' : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
          <h2 className="font-display font-bold text-base text-[#0B4F2E] mb-3">
            Simulated UPI Payment Ledger
          </h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {data.recent_payments.map((pay) => (
              <div
                key={pay.id}
                className="flex items-center justify-between rounded-xl bg-[#F7F9F7] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-[#11241A]">{pay.student_name}</div>
                  <div className="text-slate-500">
                    {pay.upi_id} • {pay.transaction_ref}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-[#16A34A]">₹{pay.amount.toFixed(2)}</div>
                  <div className="text-[11px] uppercase font-bold text-[#0B4F2E]">{pay.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
