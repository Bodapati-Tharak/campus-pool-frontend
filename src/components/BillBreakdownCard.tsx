import { Info, Sparkles } from 'lucide-react';
import type { BillBreakdown } from '../types';

export function BillBreakdownCard({
  bill,
  title = 'Individual Bill Calculation',
}: {
  bill: BillBreakdown;
  title?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-display font-bold text-base text-[#0B4F2E]">{title}</h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DFF3E6] px-2.5 py-1 text-xs font-bold text-[#0B4F2E]">
          <Sparkles className="w-3.5 h-3.5" />
          {bill.active_participants}/{bill.max_capacity} Split
        </span>
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between text-slate-700">
          <span>Your Personal Food Subtotal</span>
          <span className="font-semibold text-[#11241A]">₹{bill.food_subtotal.toFixed(2)}</span>
        </div>

        <div className="flex justify-between text-slate-700">
          <span>
            Shared Delivery ({bill.active_participants} student{bill.active_participants > 1 ? 's' : ''})
          </span>
          <div className="text-right">
            <span className="line-through text-xs text-slate-400 mr-2">
              ₹{bill.solo_delivery_fee.toFixed(0)}
            </span>
            <span className="font-bold text-[#0B4F2E]">₹{bill.shared_delivery_fee.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex justify-between text-slate-700">
          <span>Platform Coordination Fee</span>
          <span className="font-semibold text-[#11241A]">₹{bill.platform_fee.toFixed(2)}</span>
        </div>

        <div className="border-t border-dashed border-slate-200 my-2 pt-3 flex justify-between items-center">
          <div>
            <div className="text-xs text-slate-500">Solo Order Total</div>
            <div className="text-sm font-semibold text-slate-400 line-through">
              ₹{bill.solo_total.toFixed(2)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-[#0B4F2E]">Campus Pool Total</div>
            <div className="text-xl font-extrabold text-[#0B4F2E]">
              ₹{bill.pool_total.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] p-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#0B4F2E]">Your Instant Delivery Savings</span>
        <span className="text-base font-extrabold text-[#16A34A]">
          Save ₹{bill.savings_amount.toFixed(2)}
        </span>
      </div>

      {bill.active_participants < bill.max_capacity && bill.food_subtotal > 0 && (
        <div className="mt-2 text-xs text-[#3B6B52] font-medium">
          At full pool ({bill.max_capacity} students), your total drops to{' '}
          <span className="font-bold text-[#0B4F2E]">₹{bill.projected_full_total.toFixed(2)}</span>{' '}
          (saving ₹{bill.projected_full_savings.toFixed(2)}).
        </div>
      )}

      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
          <Info className="w-3.5 h-3.5 text-[#0B4F2E]" />
          Calculation Assumptions
        </div>
        <ul className="space-y-1 text-xs text-slate-500">
          {bill.assumptions.map((a, i) => (
            <li key={i}>• {a}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
