import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Info,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  Users,
  Wifi,
  XCircle,
} from 'lucide-react';
import { BillBreakdownCard } from '../components/BillBreakdownCard';
import { CountdownBadge } from '../components/CountdownBadge';
import { useUserContext } from '../context/UserContext';
import { useLiveOrdering } from '../hooks/useLiveOrdering';
import { api, extractErrorMessage, resolveAssetUrl } from '../services/api';
import type { MenuItem, Order, PoolDetail } from '../types';

export function PoolDetailPage() {
  const { id } = useParams();
  const poolId = Number(id);
  const { student } = useUserContext();
  const navigate = useNavigate();

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [myOrder, setMyOrder] = useState<Order | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const detail = await api.getPoolDetail(poolId);
      setPool(detail);
      if (menuItems.length === 0) {
        const restDetail = await api.getRestaurantDetail(detail.restaurant_id);
        setMenuItems(restDetail.menu_items);
      }
      if (detail.is_member) {
        const cart = await api.getMyPoolCart(poolId);
        setMyOrder(cart);
      } else {
        setMyOrder(null);
      }
    } catch (err) {
      if (!silent) setError(extractErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [poolId, menuItems.length]);

  const { connectionMode } = useLiveOrdering(
    useCallback(() => {
      loadAll(true);
    }, [loadAll])
  );

  useEffect(() => {
    loadAll(false);
  }, [poolId]);

  const handleJoin = async () => {
    setBusy(true);
    setError('');
    try {
      await api.joinPool(poolId);
      setInfoMsg('Joined pool! Add items to your independent personal cart below.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.leavePool(poolId);
      setInfoMsg(res.message);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClosePool = async () => {
    setBusy(true);
    setError('');
    try {
      await api.closePool(poolId);
      setInfoMsg('Pool closed for new joiners. Existing members can complete their carts and pay.');
      await loadAll(true);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDispatch = async () => {
    setBusy(true);
    setError('');
    try {
      await api.dispatchPool(poolId);
      setInfoMsg('Pool closed and dispatched to restaurant!');
      await loadAll(true);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!myOrder) return;
    setBusy(true);
    setError('');
    try {
      await api.cancelOrder(myOrder.id);
      setInfoMsg('Your unpaid order has been cancelled and live counts updated.');
      await loadAll(true);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddMenuItem = async (menuItemId: number) => {
    setBusy(true);
    setError('');
    try {
      const updated = await api.addCartItem(poolId, { menu_item_id: menuItemId, quantity: 1 });
      setMyOrder(updated);
      const detail = await api.getPoolDetail(poolId);
      setPool(detail);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateQty = async (orderItemId: number, newQty: number) => {
    if (!myOrder) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api.updateCartItem(myOrder.id, orderItemId, { quantity: newQty });
      setMyOrder(updated);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = () => {
    if (!pool) return;
    const text = `Join my Campus Pool (${pool.code}) for ${pool.restaurant_name}: ${window.location.href}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-64 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!pool) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-red-600 font-semibold">{error || 'Pool not found'}</p>
        <Link to="/pools" className="mt-3 inline-block text-sm font-bold text-[#0B4F2E]">
          ← Back to Pools
        </Link>
      </div>
    );
  }

  const isCreatorOrAdmin = student?.id === pool.creator_id || student?.role === 'admin';
  const canModifyCart = pool.is_member && (pool.status === 'open' || pool.status === 'locked') && myOrder?.status !== 'paid';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/pools"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> All Pools
        </Link>

        <button
          type="button"
          onClick={copyInvite}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#DFF3E6] px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#CBE9D5] cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Invite Link Copied!' : `Share Code: ${pool.code}`}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {infoMsg && (
        <div className="rounded-xl bg-[#ECF8F0] border border-[#16A34A] p-3.5 text-xs font-bold text-[#0B4F2E]">
          {infoMsg}
        </div>
      )}

      {/* Pool Header */}
      <div className="bg-white rounded-3xl border border-[#DCE8DF] p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={resolveAssetUrl(pool.restaurant_image)}
              alt={pool.restaurant_name}
              className="w-20 h-20 rounded-2xl object-cover border border-[#E6EFE8] shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-lg bg-[#0B4F2E] text-white px-2.5 py-0.5 text-xs font-bold">
                  {pool.code}
                </span>
                <CountdownBadge initialSeconds={pool.seconds_remaining} status={pool.status} />
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF8F0] px-2.5 py-0.5 text-[11px] font-bold text-[#0B4F2E]">
                  <Wifi className="w-3 h-3" />
                  {connectionMode === 'websocket' ? 'LIVE' : 'Auto-Sync'}
                </span>
                <span className="text-xs font-semibold text-slate-500 capitalize">
                  Status: {pool.status} • Closes at {new Date(pool.closes_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <h1 className="font-display text-2xl font-extrabold text-[#11241A] mt-1.5">
                {pool.title}
              </h1>
              <p className="text-sm text-slate-600">
                {pool.restaurant_name} • Created by {pool.creator_name}
              </p>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#0B4F2E]">
                <MapPin className="w-3.5 h-3.5" />
                Pickup Point: {pool.pickup_point}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!pool.is_member && pool.status === 'open' && pool.spots_left > 0 && (
              <button
                onClick={handleJoin}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-5 py-3 text-sm font-bold text-white hover:bg-[#073820] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Join This Pool
              </button>
            )}

            {pool.is_member && myOrder?.status !== 'paid' && pool.status === 'open' && (
              <button
                onClick={handleLeave}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Leave Pool
              </button>
            )}

            {isCreatorOrAdmin && pool.status === 'open' && (
              <>
                <button
                  onClick={handleClosePool}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" /> Close Joining
                </button>
                <button
                  onClick={handleDispatch}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Close & Dispatch Pool
                </button>
              </>
            )}

            {pool.delivery && (
              <Link
                to={`/delivery/${pool.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#073820]"
              >
                <Truck className="w-4 h-4" /> Track Delivery (Stage {pool.delivery.current_stage}/7)
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Left (Members, Prediction, Menu) | Right (Personal Cart & Bill) */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Members & Heuristic Prediction */}
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-base text-[#0B4F2E] flex items-center gap-2">
                <Users className="w-4 h-4" />
                Pool Members ({pool.participant_count}/{pool.max_capacity})
              </h2>
              <span className="text-xs font-semibold text-slate-500">
                Min required: {pool.min_participants}
              </span>
            </div>

            <div className="space-y-2">
              {pool.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-[#F7F9F7] px-3.5 py-2.5 border border-[#E6EFE8]"
                >
                  <div>
                    <div className="text-sm font-bold text-[#11241A]">
                      {m.student_name}
                      {m.student_id === student?.id && (
                        <span className="ml-2 text-[10px] font-extrabold bg-[#0B4F2E] text-white px-2 py-0.5 rounded-full">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {m.hostel_name || 'Campus Member'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        m.has_paid
                          ? 'bg-[#DFF3E6] text-[#0B4F2E]'
                          : m.has_items
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.has_paid ? 'Paid ✓' : m.has_items ? 'Items Ready' : 'Joined'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {pool.formation_prediction && (
              <div className="mt-4 rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] p-3.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#0B4F2E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Pool Formation Outlook: {pool.formation_prediction.probability_percent}% ({pool.formation_prediction.likelihood_label})
                  </span>
                  <span className="text-[10px] uppercase tracking-wider bg-white px-2 py-0.5 rounded">
                    Heuristic
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1">
                  {pool.formation_prediction.disclaimer}
                </p>
              </div>
            )}

            <div className="mt-3 flex items-start gap-2 text-xs text-slate-500">
              <Info className="w-4 h-4 text-[#0B4F2E] shrink-0 mt-0.5" />
              <span>
                {pool.pickup_instructions} Leaving a pool only cancels your own unpaid cart — other students' orders remain active.
              </span>
            </div>
          </div>

          {/* Restaurant Menu to Add to Personal Cart */}
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display font-bold text-lg text-[#0B4F2E]">
                  {pool.restaurant_name} Menu
                </h2>
                <p className="text-xs text-slate-500">
                  Items added here go strictly into your personal cart — never mixed with other members.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E6EFE8] p-3 hover:border-[#0B4F2E]/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveAssetUrl(item.image_url)}
                      alt={item.name}
                      className="w-14 h-14 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-xs border ${
                            item.is_veg
                              ? 'border-green-600 bg-green-600'
                              : 'border-red-600 bg-red-600'
                          }`}
                        />
                        <span className="font-bold text-sm text-[#11241A] truncate">
                          {item.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{item.description}</p>
                      <div className="text-sm font-extrabold text-[#0B4F2E] mt-0.5">
                        ₹{item.price}
                      </div>
                    </div>
                  </div>

                  {canModifyCart ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAddMenuItem(item.id)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] px-3 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#0B4F2E] hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-semibold shrink-0">
                      {!pool.is_member ? 'Join to add' : 'Locked'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Personal Shopping Cart & Individual Bill */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg text-[#0B4F2E] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                Your Personal Cart
              </h2>
              {myOrder && (
                <span className="text-xs font-bold rounded-full bg-[#ECF8F0] text-[#0B4F2E] px-2.5 py-1 capitalize">
                  {myOrder.status}
                </span>
              )}
            </div>

            {!pool.is_member ? (
              <div className="rounded-xl bg-[#F7F9F7] p-5 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  Join this pool to unlock your own separate food cart and split the delivery fee.
                </p>
                {pool.status === 'open' && pool.spots_left > 0 && (
                  <button
                    onClick={handleJoin}
                    disabled={busy}
                    className="rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Join Pool Now
                  </button>
                )}
              </div>
            ) : !myOrder || myOrder.items.length === 0 ? (
              <div className="rounded-xl bg-[#F7F9F7] p-5 text-center text-xs text-slate-500">
                Your personal cart is empty. Add any dish from the menu on the left!
              </div>
            ) : (
              <div className="space-y-3">
                {myOrder.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#11241A] truncate">
                        {it.item_name_snapshot}
                      </div>
                      <div className="text-xs text-slate-500">
                        ₹{it.unit_price_snapshot} × {it.quantity} = ₹{it.line_total.toFixed(2)}
                      </div>
                    </div>

                    {canModifyCart ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleUpdateQty(it.id, it.quantity - 1)}
                          disabled={busy}
                          className="p-1.5 rounded-lg border border-[#DCE8DF] text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
                        >
                          {it.quantity === 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="w-6 text-center text-xs font-bold">{it.quantity}</span>
                        <button
                          onClick={() => handleUpdateQty(it.id, it.quantity + 1)}
                          disabled={busy}
                          className="p-1.5 rounded-lg border border-[#DCE8DF] text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-slate-600">Qty {it.quantity}</span>
                    )}
                  </div>
                ))}

                {myOrder.status === 'paid' && myOrder.my_otp ? (
                  <div className="mt-4 rounded-xl bg-[#ECF8F0] border border-[#16A34A]/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B4F2E] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                        Paid via Simulated UPI
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {myOrder.payment?.transaction_ref}
                      </span>
                    </div>
                    <div className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-[#CBE9D5]">
                      <span className="text-xs font-semibold text-slate-600">
                        Your Private Pickup OTP:
                      </span>
                      <span className="text-base font-extrabold tracking-widest text-[#0B4F2E]">
                        {myOrder.my_otp.otp_code}
                      </span>
                    </div>
                    <Link
                      to={`/pickup/${myOrder.id}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F2E] py-2.5 text-xs font-bold text-white hover:bg-[#073820]"
                    >
                      <KeyRound className="w-4 h-4" />
                      {myOrder.my_otp.is_verified ? 'View Collection Receipt' : 'Verify OTP & Collect'}
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/checkout/${myOrder.id}`)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] py-3 text-sm font-bold text-white hover:bg-[#073820] cursor-pointer shadow-sm"
                    >
                      <CreditCard className="w-4 h-4" />
                      Proceed to Individual UPI Payment (₹{myOrder.bill.pool_total.toFixed(2)})
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      disabled={busy}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel My Order
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {myOrder && <BillBreakdownCard bill={myOrder.bill} />}

          {/* Combined Pool Order Summary (Aggregate across all members) */}
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0B4F2E]">
                Combined Pool Order Summary
              </h3>
              <span className="rounded-full bg-[#ECF8F0] px-2.5 py-0.5 text-xs font-bold text-[#0B4F2E]">
                {pool.combined_items_count} item{pool.combined_items_count === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Combined Food Subtotal</span>
                <span className="font-semibold text-[#11241A]">
                  ₹{pool.combined_food_subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>
                  Consolidated Delivery (₹{pool.current_shared_delivery_fee.toFixed(2)}/member)
                </span>
                <span className="font-semibold text-[#11241A]">
                  ₹{pool.combined_delivery_fee.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Combined Platform Fees</span>
                <span className="font-semibold text-[#11241A]">
                  ₹{pool.combined_platform_fee.toFixed(2)}
                </span>
              </div>
              <div className="border-t border-dashed border-slate-200 pt-2 flex justify-between font-extrabold text-sm text-[#0B4F2E]">
                <span>Combined Pool Value</span>
                <span>₹{pool.combined_pool_total.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Individual bills remain strictly separate — you only pay for your own personal cart.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
