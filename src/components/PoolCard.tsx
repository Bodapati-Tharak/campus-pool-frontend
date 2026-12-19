import { ArrowRight, MapPin, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Pool, PoolPrediction } from '../types';
import { resolveAssetUrl } from '../services/api';
import { CountdownBadge } from './CountdownBadge';

export function PoolCard({
  pool,
  matchScore,
  prediction,
  onJoin,
  joining,
}: {
  pool: Pool;
  matchScore?: number;
  prediction?: PoolPrediction;
  onJoin?: (poolId: number) => void;
  joining?: boolean;
}) {
  const fillPct = Math.min(100, Math.round((pool.participant_count / pool.max_capacity) * 100));

  return (
    <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={resolveAssetUrl(pool.restaurant_image)}
              alt={pool.restaurant_name}
              className="w-14 h-14 rounded-xl object-cover border border-[#E6EFE8]"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider bg-[#ECF8F0] text-[#0B4F2E] px-2 py-0.5 rounded-md">
                  {pool.code}
                </span>
                {matchScore !== undefined && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#0B4F2E] text-white px-2 py-0.5 rounded-md">
                    <Sparkles className="w-3 h-3" /> {matchScore}% Match
                  </span>
                )}
              </div>
              <h3 className="font-display font-bold text-base text-[#11241A] mt-1">
                {pool.title}
              </h3>
              <p className="text-xs text-slate-500">{pool.restaurant_name}</p>
            </div>
          </div>
          <CountdownBadge initialSeconds={pool.seconds_remaining} status={pool.status} />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F7F9F7] p-3 text-center">
          <div>
            <div className="text-[11px] text-slate-500">Joined</div>
            <div className="text-sm font-extrabold text-[#11241A] flex items-center justify-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#0B4F2E]" />
              {pool.participant_count}/{pool.max_capacity}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Current Split</div>
            <div className="text-sm font-extrabold text-[#0B4F2E]">
              ₹{pool.current_shared_delivery_fee.toFixed(0)}
              <span className="text-[10px] font-normal text-slate-400 line-through ml-1">
                ₹{pool.solo_delivery_fee.toFixed(0)}
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Max Savings</div>
            <div className="text-sm font-extrabold text-[#16A34A]">
              ₹{pool.estimated_savings.toFixed(0)}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>
              {pool.spots_left > 0
                ? `${pool.spots_left} spot${pool.spots_left > 1 ? 's' : ''} left`
                : 'Pool Full'}
            </span>
            <span>Min {pool.min_participants} needed</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E6EFE8] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0B4F2E] transition-all"
              style={{ width: `${fillPct}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
          <MapPin className="w-3.5 h-3.5 text-[#0B4F2E] shrink-0" />
          <span className="truncate">Pickup: {pool.pickup_point}</span>
        </div>

        {prediction && (
          <div className="mt-2.5 rounded-xl bg-[#ECF8F0] px-3 py-2 text-xs text-[#0B4F2E]">
            <span className="font-bold">Heuristic Outlook:</span> {prediction.probability_percent}% ({prediction.likelihood_label})
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
        {pool.is_member ? (
          <Link
            to={`/pools/${pool.id}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820] transition-colors"
          >
            Open Pool & Cart <ArrowRight className="w-4 h-4" />
          </Link>
        ) : pool.status === 'open' && pool.spots_left > 0 && onJoin ? (
          <>
            <button
              onClick={() => onJoin(pool.id)}
              disabled={joining}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {joining ? 'Joining...' : 'Join Pool'}
            </button>
            <Link
              to={`/pools/${pool.id}`}
              className="rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#0B4F2E] hover:bg-[#ECF8F0] transition-colors"
            >
              View
            </Link>
          </>
        ) : (
          <Link
            to={`/pools/${pool.id}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE8DF] px-4 py-2.5 text-sm font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] transition-colors"
          >
            View Pool Details
          </Link>
        )}
      </div>
    </div>
  );
}
