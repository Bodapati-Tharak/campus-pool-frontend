import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Compass, FastForward, KeyRound, MapPin, Navigation } from 'lucide-react';
import { DeliveryStepper } from '../components/DeliveryStepper';
import { api, extractErrorMessage } from '../services/api';
import type { Delivery, Order, PoolDetail } from '../types';

export function DeliveryTrackingPage() {
  const { poolId } = useParams();
  const id = Number(poolId);

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [myOrder, setMyOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const p = await api.getPoolDetail(id);
      setPool(p);
      setDelivery(p.delivery);
      if (p.is_member) {
        const cart = await api.getMyPoolCart(id);
        setMyOrder(cart);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleAdvanceStage = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await api.advanceDelivery(id);
      setDelivery(updated);
      const p = await api.getPoolDetail(id);
      setPool(p);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="h-72 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  if (!pool) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-red-600">
        {error || 'Pool not found'}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/pools/${pool.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B4F2E] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Pool {pool.code}
        </Link>

        {(!delivery || delivery.current_stage < 7) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleAdvanceStage}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
          >
            <FastForward className="w-4 h-4" />
            {busy
              ? 'Advancing...'
              : delivery
                ? `Simulate Next Stage (${delivery.current_stage}/7 → ${Math.min(7, delivery.current_stage + 1)}/7)`
                : 'Dispatch & Start Stage 1'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          {delivery ? (
            <DeliveryStepper delivery={delivery} />
          ) : (
            <div className="bg-white rounded-2xl border border-[#DCE8DF] p-8 text-center space-y-3">
              <Compass className="w-10 h-10 text-[#0B4F2E] mx-auto" />
              <h2 className="font-display font-bold text-lg text-[#0B4F2E]">
                Pool Not Dispatched Yet
              </h2>
              <p className="text-sm text-slate-600">
                Pool {pool.code} is still open ({pool.participant_count}/{pool.max_capacity} joined). Click "Simulate Next Stage" above or dispatch from the pool page to begin the 7-stage delivery timeline.
              </p>
            </div>
          )}
        </div>

        {/* Campus Pickup Location Card */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-[#0B4F2E]">
              <MapPin className="w-5 h-5" />
              <h2 className="font-display font-bold text-lg">Campus Pickup Location</h2>
            </div>

            {/* Clean Campus Gate Map Illustration */}
            <div className="rounded-2xl bg-gradient-to-br from-[#ECF8F0] to-[#DFF3E6] border border-[#CBE9D5] p-5 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
                    Designated Drop Point
                  </span>
                  <div className="font-display font-extrabold text-lg text-[#0B4F2E] mt-0.5">
                    {pool.pickup_point}
                  </div>
                  <div className="text-xs text-[#3B6B52] mt-1">{pool.campus_name}</div>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-[#0B4F2E] text-white flex items-center justify-center shrink-0">
                  <Navigation className="w-6 h-6" />
                </div>
              </div>
              <div className="mt-4 text-xs text-[#0B4F2E] bg-white/80 rounded-xl p-3 border border-[#CBE9D5]">
                {pool.pickup_instructions}
              </div>
              <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
                GPS Coordinates: {pool.pickup_lat.toFixed(4)}° N, {pool.pickup_lng.toFixed(4)}° E
              </div>
            </div>

            {myOrder && myOrder.status === 'paid' && myOrder.my_otp && (
              <div className="rounded-2xl bg-[#0B4F2E] text-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[#DFF3E6]">Your Personal 6-Digit OTP</div>
                    <div className="text-2xl font-extrabold tracking-[0.25em] mt-0.5">
                      {myOrder.my_otp.otp_code}
                    </div>
                  </div>
                  <KeyRound className="w-7 h-7 text-[#DFF3E6]" />
                </div>
                <Link
                  to={`/pickup/${myOrder.id}`}
                  className="w-full inline-flex items-center justify-center rounded-xl bg-[#DFF3E6] text-[#0B4F2E] py-2.5 text-xs font-extrabold hover:bg-white transition-colors"
                >
                  {myOrder.my_otp.is_verified ? 'Collection Confirmed ✓' : 'Verify OTP & Confirm Pickup →'}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
