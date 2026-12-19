import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { BillBreakdownCard } from '../components/BillBreakdownCard';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage } from '../services/api';
import type { Order, PaymentOut } from '../types';

export function CheckoutPage() {
  const { orderId } = useParams();
  const id = Number(orderId);
  const { student } = useUserContext();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Order | null>(null);
  const [upiId, setUpiId] = useState(student?.upi_id || '');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [paymentResult, setPaymentResult] = useState<PaymentOut | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getOrderDetail(id)
      .then((data) => {
        setOrder(data);
        if (!upiId && student?.upi_id) setUpiId(student.upi_id);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError('');
    setBusy(true);
    try {
      if (order.pool_id === null) {
        const updated = await api.checkoutSoloOrder(order.id, {
          upi_id: upiId,
          simulate_failure: simulateFailure,
        });
        setOrder(updated);
        if (updated.payment) {
          setPaymentResult({
            ...updated.payment,
            order_id: updated.id,
            student_id: updated.student_id,
            pool_id: updated.pool_id,
            otp_generated: updated.my_otp?.otp_code || null,
          });
        }
      } else {
        const res = await api.payOrder({
          order_id: order.id,
          upi_id: upiId,
          simulate_failure: simulateFailure,
        });
        setPaymentResult(res);
        const refreshed = await api.getOrderDetail(order.id);
        setOrder(refreshed);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="h-64 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <p className="text-red-600 font-semibold">{error || 'Order not found'}</p>
        <Link to="/orders" className="mt-3 inline-block text-sm font-bold text-[#0B4F2E]">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  const alreadyPaid = order.status === 'paid' || paymentResult !== null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <Link
        to={order.pool_id ? `/pools/${order.pool_id}` : `/restaurants/${order.restaurant_id}`}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />{' '}
        {order.pool_id ? `Back to Pool ${order.pool_code}` : `Back to ${order.restaurant_name}`}
      </Link>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
                  Simulated UPI Sandbox
                </span>
                <h1 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
                  Individual Student Payment
                </h1>
              </div>
              <Lock className="w-5 h-5 text-[#0B4F2E]" />
            </div>

            <div className="rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] p-3.5 text-xs text-[#0B4F2E] mb-5 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Simulation Notice:</strong> No real money is transferred. This sandbox records your individual UPI payment, prevents duplicate charges, and generates your personal 6-digit pickup OTP.
              </span>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            {alreadyPaid ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#ECF8F0] border border-[#16A34A]/50 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-[#0B4F2E] font-display font-bold text-lg">
                    <CheckCircle2 className="w-6 h-6 text-[#16A34A]" />
                    Simulated UPI Payment Successful!
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-white rounded-xl p-3 border border-[#CBE9D5]">
                      <div className="text-slate-500">Transaction Ref</div>
                      <div className="font-bold text-[#11241A] mt-0.5">
                        {paymentResult?.transaction_ref || order.payment?.transaction_ref}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-[#CBE9D5]">
                      <div className="text-slate-500">Amount Paid</div>
                      <div className="font-extrabold text-[#0B4F2E] text-base mt-0.5">
                        ₹{(paymentResult?.amount || order.bill.pool_total).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#0B4F2E] text-white rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-[#DFF3E6]">Your Private 6-Digit Pickup OTP</div>
                      <div className="text-2xl font-extrabold tracking-[0.25em] mt-1">
                        {paymentResult?.otp_generated || order.my_otp?.otp_code}
                      </div>
                    </div>
                    <KeyRound className="w-8 h-8 text-[#DFF3E6]" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/order-confirmation/${order.id}`)}
                    className="flex-1 rounded-xl bg-[#0B4F2E] py-3 px-4 text-sm font-bold text-white hover:bg-[#073820] cursor-pointer"
                  >
                    View Order Confirmation & Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/pickup/${order.id}`)}
                    className="rounded-xl bg-[#16A34A] py-3 px-4 text-sm font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    Verify OTP
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(order.pool_id ? `/delivery/${order.pool_id}` : `/order-confirmation/${order.id}`)
                    }
                    className="rounded-xl border border-[#DCE8DF] py-3 px-4 text-sm font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
                  >
                    Track Delivery
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePay} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Your Personal UPI ID
                  </label>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="aarav.sharma@okaxis"
                      className="w-full rounded-xl border border-[#DCE8DF] pl-10 pr-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['@okaxis', '@oksbi', '@ybl', '@paytm'].map((handle) => {
                    const base = (student?.upi_id?.split('@')[0] || 'participant')
                      .toLowerCase()
                      .replace(/[^a-z0-9]/g, '')
                      .slice(0, 14) || 'student';
                    return (
                      <button
                        key={handle}
                        type="button"
                        onClick={() => setUpiId(`${base}${handle}`)}
                        className="rounded-lg bg-[#F7F9F7] border border-[#DCE8DF] px-2.5 py-1 text-xs font-semibold text-[#0B4F2E] hover:bg-[#DFF3E6] cursor-pointer"
                      >
                        {base}
                        {handle}
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                    className="accent-[#0B4F2E]"
                  />
                  Simulate bank decline (test failure handling without charging)
                </label>

                <button
                  type="submit"
                  disabled={busy || order.items.length === 0}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] py-3.5 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer shadow-sm"
                >
                  <CreditCard className="w-4 h-4" />
                  {busy
                    ? 'Processing Simulated UPI...'
                    : `Pay ₹${(order.pool_id ? order.bill.pool_total : order.bill.solo_total).toFixed(2)} (Simulated UPI)`}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <BillBreakdownCard bill={order.bill} title="Your Independent Bill" />
        </div>
      </div>
    </div>
  );
}
