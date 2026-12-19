import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CreditCard, ShoppingBag } from 'lucide-react';
import { api } from '../services/api';
import type { Order } from '../types';

export function PersonalCartPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getOrders()
      .then((list) => setOrders(list.filter((o) => o.status === 'cart' || o.status === 'placed')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
          Your Personal Pool Carts
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Every student maintains an independent cart per pool — never merged with friends' totals.
        </p>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-white border border-[#DCE8DF] animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE8DF] p-10 text-center space-y-3">
          <ShoppingBag className="w-10 h-10 text-[#0B4F2E] mx-auto" />
          <p className="text-sm text-slate-600">No active unpaid carts right now.</p>
          <Link to="/pools" className="inline-block rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white">
            Join an Open Pool
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div
              key={o.id}
              className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs font-bold text-[#0B4F2E]">
                  {o.pool_code || 'SOLO ORDER'} • {o.restaurant_name}
                </div>
                <div className="text-sm font-bold text-[#11241A] mt-1">
                  {o.items.length > 0
                    ? o.items.map((it) => `${it.quantity}× ${it.item_name_snapshot}`).join(', ')
                    : 'Cart empty — add items inside pool'}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {o.pool_id
                    ? `Pool Total: ₹${o.bill.pool_total.toFixed(2)} (Saves ₹${o.bill.savings_amount.toFixed(2)})`
                    : `Solo Total: ₹${o.bill.solo_total.toFixed(2)} (Eligible for post-order pool match!)`}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={o.pool_id ? `/pools/${o.pool_id}` : `/restaurants/${o.restaurant_id}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-xs font-bold text-[#0B4F2E]"
                >
                  Edit Cart <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                {o.items.length > 0 && (
                  <Link
                    to={`/checkout/${o.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F2E] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> Pay ₹{(o.pool_id ? o.bill.pool_total : o.bill.solo_total).toFixed(0)}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
