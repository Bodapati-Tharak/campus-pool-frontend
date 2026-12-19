import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, MapPin, PiggyBank, Truck } from 'lucide-react';
import { PoolSuggestionBanner } from '../components/PoolSuggestionBanner';
import { api, extractErrorMessage } from '../services/api';
import type { Order } from '../types';

export function OrderConfirmationPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  const loadOrder = () => {
    api
      .getOrderDetail(Number(orderId))
      .then(setOrder)
      .catch((err) => setError(extractErrorMessage(err)));
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  if (error) {
    return <div className="max-w-3xl mx-auto px-4 py-12 text-center text-red-600">{error}</div>;
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="h-60 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  const isPooled = order.pool_id !== null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {!isPooled && order.pending_suggestion && (
        <PoolSuggestionBanner
          suggestion={order.pending_suggestion}
          onResolved={() => loadOrder()}
        />
      )}

      <div className="bg-white rounded-3xl border border-[#CBE9D5] shadow-md p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <CheckCircle2 className="w-14 h-14 text-[#16A34A] mx-auto" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
            {isPooled ? 'Pooled Order & Simulated UPI Confirmed' : 'Individual Order & Simulated UPI Confirmed'}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            {isPooled
              ? `You Saved ₹${order.bill.savings_amount.toFixed(2)} with Pool ${order.pool_code}!`
              : `Order Placed from ${order.restaurant_name}!`}
          </h1>
          <p className="text-sm text-slate-600">
            {order.restaurant_name} • Ref: {order.payment?.transaction_ref || 'Simulated'}
            {order.campus_name ? ` • ${order.campus_name}` : ''}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#0B4F2E] text-white p-5">
            <div className="text-xs text-[#DFF3E6] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" /> Your Private 6-Digit Pickup OTP
            </div>
            <div className="text-3xl font-extrabold tracking-[0.25em] mt-2">
              {order.my_otp?.otp_code || '------'}
            </div>
          </div>
          <div className="rounded-2xl bg-[#ECF8F0] border border-[#CBE9D5] p-5">
            <div className="text-xs font-bold text-[#0B4F2E] flex items-center gap-1.5">
              <MapPin className="w-4 h-4" /> Campus Pickup Point
            </div>
            <div className="font-bold text-sm text-[#11241A] mt-2">{order.pickup_point}</div>
            <div className="text-xs text-slate-600 mt-1">
              Total Paid: ₹{(isPooled ? order.bill.pool_total : order.bill.solo_total).toFixed(2)}
              {isPooled && (
                <span className="ml-2 text-[#16A34A] font-bold">
                  (Saved ₹{order.bill.savings_amount.toFixed(2)})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          {order.pool_id ? (
            <Link
              to={`/delivery/${order.pool_id}`}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] py-3 px-4 text-sm font-bold text-white hover:bg-[#073820]"
            >
              <Truck className="w-4 h-4" /> Track 7-Stage Delivery
            </Link>
          ) : (
            <Link
              to="/pools"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] py-3 px-4 text-sm font-bold text-white hover:bg-[#073820]"
            >
              <Truck className="w-4 h-4" /> Browse Campus Pools
            </Link>
          )}
          <Link
            to={`/pickup/${order.id}`}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 px-4 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <KeyRound className="w-4 h-4" /> Verify OTP at Gate
          </Link>
          <Link
            to="/savings"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE8DF] py-3 px-4 text-sm font-bold text-[#0B4F2E]"
          >
            <PiggyBank className="w-4 h-4" /> Savings
          </Link>
        </div>
      </div>
    </div>
  );
}
