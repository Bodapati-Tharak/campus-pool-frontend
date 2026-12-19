import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Clock, IndianRupee, Sparkles, Users, X } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import type { PoolSuggestion } from '../types';

export function PoolSuggestionBanner({
  suggestion,
  onResolved,
}: {
  suggestion: PoolSuggestion;
  onResolved: (action: 'accepted' | 'declined', poolId?: number | null) => void;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState('');

  const mins = Math.max(0, Math.floor(suggestion.seconds_remaining / 60));
  const secs = Math.max(0, suggestion.seconds_remaining % 60);

  const handleAccept = async () => {
    setBusy('accept');
    setError('');
    try {
      const res = await api.acceptPoolSuggestion(suggestion.id);
      onResolved('accepted', res.pool?.id);
      if (res.pool?.id) {
        navigate(`/pools/${res.pool.id}`);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleDecline = async () => {
    setBusy('decline');
    setError('');
    try {
      await api.declinePoolSuggestion(suggestion.id);
      onResolved('declined', null);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      data-testid={`pool-suggestion-card-${suggestion.id}`}
      className="rounded-3xl bg-gradient-to-r from-[#0B4F2E] to-[#15803D] text-white p-5 sm:p-6 shadow-lg border border-emerald-400/30"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-emerald-100">
            <Sparkles className="w-3.5 h-3.5" />
            Smart Pool Match • Save on Delivery
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold">
            Students from your campus are ordering from {suggestion.restaurant_name}!
          </h3>
          <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl">
            Join a shared delivery and save on delivery charges. Your existing food items and payment stay completely separate and preserved.
          </p>

          <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5">
              <Users className="w-3.5 h-3.5" />
              {suggestion.compatible_count} compatible student{suggestion.compatible_count === 1 ? '' : 's'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5">
              <IndianRupee className="w-3.5 h-3.5" />
              Shared delivery: ₹{suggestion.estimated_shared_fee.toFixed(2)} (was ₹{suggestion.solo_delivery_fee.toFixed(0)})
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#DFF3E6] text-[#0B4F2E] px-3 py-1.5">
              Save ₹{suggestion.estimated_savings.toFixed(2)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5">
              <Clock className="w-3.5 h-3.5" />
              {mins}m {secs.toString().padStart(2, '0')}s left
            </span>
          </div>

          {error && (
            <p className="text-xs text-amber-200 font-semibold pt-1">{error}</p>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleAccept}
            data-testid={`accept-suggestion-${suggestion.id}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white text-[#0B4F2E] px-5 py-3 text-sm font-extrabold hover:bg-[#DFF3E6] disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {busy === 'accept' ? 'Joining...' : 'Join Pool'}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleDecline}
            data-testid={`decline-suggestion-${suggestion.id}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/10 text-white px-4 py-3 text-sm font-bold hover:bg-white/20 disabled:opacity-60 cursor-pointer"
          >
            <X className="w-4 h-4" />
            {busy === 'decline' ? 'Dismissing...' : 'Not Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
