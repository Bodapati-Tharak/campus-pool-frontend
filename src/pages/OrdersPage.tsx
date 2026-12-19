import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, KeyRound, Receipt, Truck, XCircle } from 'lucide-react';
import { api, extractErrorMessage, resolveAssetUrl } from '../services/api';
import type { Order } from '../types';

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid' | 'collected' | 'cancelled'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const loadOrders = () => {
    api
      .getOrders()
      .then(setOrders)
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleCancelOrder = async (orderId: number) => {
    setBusyId(orderId);
    setError('');
    try {
      await api.cancelOrder(orderId);
      loadOrders();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = orders.filter((o) => {
    if (filter === 'paid') return o.status === 'paid';
    if (filter === 'unpaid') return o.status === 'cart' || o.status === 'placed';
    if (filter === 'collected') return o.status === 'paid' && o.my_otp?.is_verified;
    if (filter === 'cancelled') return o.status === 'cancelled';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Personal Order History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Only your own pool carts, simulated UPI receipts, and private pickup OTPs are shown here.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { k: 'all', label: 'All' },
            { k: 'paid', label: 'Paid' },
            { k: 'unpaid', label: 'In Cart / Unpaid' },
            { k: 'collected', label: 'Collected' },
            { k: 'cancelled', label: 'Cancelled' },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setFilter(t.k as typeof filter)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                filter === t.k
                  ? 'bg-[#0B4F2E] text-white'
                  : 'bg-white border border-[#DCE8DF] text-slate-700 hover:bg-[#ECF8F0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-10 text-center space-y-3">
          <Receipt className="w-10 h-10 text-[#0B4F2E] mx-auto" />
          <p className="text-sm text-slate-600">No orders match this filter.</p>
          <Link
            to="/pools"
            className="inline-block rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white"
          >
            Browse Open Pools
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => (
            <div
              key={o.id}
              className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <img
                  src={resolveAssetUrl(o.restaurant_image)}
                  alt={o.restaurant_name}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E6EFE8]"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#ECF8F0] px-2 py-0.5 text-xs font-bold text-[#0B4F2E]">
                      {o.pool_code}
                    </span>
                    <span className="text-xs font-bold capitalize px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      Order: {o.status}
                    </span>
                    {o.my_otp?.is_verified && (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#DFF3E6] text-[#16A34A]">
                        Collected ✓
                      </span>
                    )}
                  </div>
                  <h2 className="font-display font-bold text-lg text-[#11241A] mt-1">
                    {o.restaurant_name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {o.items.map((it) => `${it.quantity}× ${it.item_name_snapshot}`).join(', ') ||
                      'Empty cart'}{' '}
                    • Pickup: {o.pickup_point}
                  </p>
                  <div className="mt-1.5 text-xs text-slate-600">
                    Pool Total:{' '}
                    <span className="font-extrabold text-[#0B4F2E]">
                      ₹{o.bill.pool_total.toFixed(2)}
                    </span>{' '}
                    (Solo ₹{o.bill.solo_total.toFixed(2)} •{' '}
                    <span className="text-[#16A34A] font-bold">
                      Saved ₹{o.bill.savings_amount.toFixed(2)}
                    </span>
                    )
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={o.pool_id ? `/pools/${o.pool_id}` : `/order-confirmation/${o.id}`}
                  className="rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#ECF8F0]"
                >
                  {o.pool_id ? 'Open Pool' : 'View Order'}
                </Link>

                {(o.status === 'placed' || o.status === 'cart') && (
                  <>
                    {(o.status === 'placed' || o.items.length > 0) && (
                      <Link
                        to={`/checkout/${o.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-white"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleCancelOrder(o.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {busyId === o.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  </>
                )}

                {o.status === 'paid' && (
                  <>
                    {o.pool_id ? (
                      <Link
                        to={`/delivery/${o.pool_id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-[#0B4F2E]"
                      >
                        <Truck className="w-3.5 h-3.5" /> Track
                      </Link>
                    ) : o.pending_suggestion ? (
                      <Link
                        to={`/order-confirmation/${o.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF3E8] border border-[#FCD9B6] px-3.5 py-2 text-xs font-bold text-[#C2410C]"
                      >
                        Pool Match Available!
                      </Link>
                    ) : null}
                    <Link
                      to={`/pickup/${o.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {o.my_otp?.is_verified ? 'Receipt' : `OTP: ${o.my_otp?.otp_code}`}
                    </Link>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
