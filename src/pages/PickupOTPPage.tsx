import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import type { Order } from '../types';

export function PickupOTPPage() {
  const { orderId } = useParams();
  const id = Number(orderId);

  const [order, setOrder] = useState<Order | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getOrderDetail(id);
      setOrder(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await api.verifyPickupOTP({
        order_id: order.id,
        otp_code: otpInput.trim(),
      });
      setSuccessMsg(res.message);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="h-64 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-red-600">
        {error || 'Order not found'}
      </div>
    );
  }

  const otp = order.my_otp;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <Link
        to={order.pool_id ? `/delivery/${order.pool_id}` : `/order-confirmation/${order.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />{' '}
        {order.pool_id ? 'Back to Delivery Tracker' : 'Back to Order Confirmation'}
      </Link>

      {/* Pickup Location Card */}
      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
              {order.pool_code ? `Pool ${order.pool_code}` : 'Solo Order'} • {order.restaurant_name}
            </span>
            <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E] mt-1">
              Campus Pickup & 6-Digit OTP Verification
            </h1>
          </div>
          <div className="p-3 rounded-2xl bg-[#DFF3E6] text-[#0B4F2E]">
            <KeyRound className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#F7F9F7] border border-[#E6EFE8] p-4 flex items-start gap-3">
          <MapPin className="w-5 h-5 text-[#0B4F2E] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-slate-500">Campus Pickup Point</div>
            <div className="text-sm font-bold text-[#11241A]">{order.pickup_point}</div>
            <div className="text-xs text-slate-600 mt-1">
              Your personal OTP is strictly private and never visible to other students. Show or verify it at the campus gate to confirm collection.
            </div>
          </div>
        </div>

        {!otp ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs font-semibold text-amber-800">
            No OTP generated yet. Please complete your individual simulated UPI payment first.
            <div className="mt-2">
              <Link
                to={`/checkout/${order.id}`}
                className="inline-block rounded-lg bg-[#0B4F2E] text-white px-3 py-1.5 font-bold"
              >
                Go to Payment
              </Link>
            </div>
          </div>
        ) : otp.is_verified ? (
          <div className="rounded-2xl bg-[#ECF8F0] border-2 border-[#16A34A] p-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" />
            <h2 className="font-display text-xl font-extrabold text-[#0B4F2E]">
              Order Collection Confirmed!
            </h2>
            <p className="text-sm text-slate-700">
              Verified with personal OTP <span className="font-bold">{otp.otp_code}</span> at{' '}
              {otp.collected_at ? new Date(otp.collected_at).toLocaleString() : 'pickup point'}.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0B4F2E] border border-[#CBE9D5]">
              <Lock className="w-3.5 h-3.5" /> Duplicate collection protection active
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                to="/savings"
                className="rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-xs font-bold text-white"
              >
                View Your Savings Dashboard
              </Link>
              <Link
                to="/orders"
                className="rounded-xl border border-[#DCE8DF] bg-white px-4 py-2.5 text-xs font-bold text-[#0B4F2E]"
              >
                Order History
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#0B4F2E] text-white p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#DFF3E6] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Your Private 6-Digit Pickup OTP
                </div>
                <div className="text-3xl font-extrabold tracking-[0.3em] mt-1">
                  {otp.otp_code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpInput(otp.otp_code)}
                className="rounded-xl bg-[#DFF3E6] text-[#0B4F2E] px-3 py-2 text-xs font-extrabold hover:bg-white cursor-pointer"
              >
                Auto-Fill
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="rounded-xl bg-[#DFF3E6] border border-[#16A34A] p-3 text-xs font-bold text-[#0B4F2E]">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Enter 6-Digit OTP to Confirm Collection at Campus Gate
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  required
                  maxLength={6}
                  minLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  className="flex-1 rounded-xl border border-[#DCE8DF] px-4 py-3 text-lg font-extrabold tracking-[0.25em] text-center focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                />
                <button
                  type="submit"
                  disabled={busy || otpInput.length !== 6}
                  className="rounded-xl bg-[#0B4F2E] px-6 py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Verifying...' : 'Verify & Collect'}
                </button>
              </div>
              <div className="text-[11px] text-slate-500">
                Verification attempts logged: {otp.verification_attempts} • Wrong OTPs are rejected by the backend.
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
