import { CheckCircle2, Circle, MapPin, Phone, Truck } from 'lucide-react';
import type { Delivery } from '../types';

const ALL_STAGES = [
  { stage: 1, label: 'Pool Formed', desc: 'Group order window locked with students' },
  { stage: 2, label: 'Restaurant Confirmed', desc: 'Kitchen accepted consolidated pool order' },
  { stage: 3, label: 'Food Preparation', desc: 'Individual student bags packed & labeled' },
  { stage: 4, label: 'Rider Assigned', desc: 'Delivery partner assigned for campus gate drop' },
  { stage: 5, label: 'Rider on the Way', desc: 'En route to your campus pickup pavilion' },
  { stage: 6, label: 'Arrived at Campus Pickup Point', desc: 'Ready for personal 6-digit OTP pickup' },
  { stage: 7, label: 'Order Collected', desc: 'All student orders verified & collected' },
];

export function DeliveryStepper({ delivery }: { delivery: Delivery }) {
  const historyByStage = new Map(delivery.stage_history.map((h) => [h.stage, h]));

  return (
    <div className="bg-white rounded-2xl border border-[#DCE8DF] p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#3B6B52]">
            Live Delivery Status
          </div>
          <h3 className="font-display font-bold text-lg text-[#0B4F2E] mt-0.5">
            {delivery.stage_label}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {delivery.eta_minutes > 0 ? (
            <span className="rounded-full bg-[#DFF3E6] px-3 py-1 text-xs font-bold text-[#0B4F2E]">
              ETA ~{delivery.eta_minutes} mins
            </span>
          ) : (
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
              {delivery.current_stage === 7 ? 'Completed' : 'At Pickup Gate'}
            </span>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 my-4 bg-[#F7F9F7] rounded-xl p-3.5 border border-[#E6EFE8]">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-[#0B4F2E] mt-0.5 shrink-0" />
          <div>
            <div className="text-xs text-slate-500">Campus Pickup Point</div>
            <div className="text-sm font-semibold text-[#11241A]">{delivery.pickup_point}</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Truck className="w-4 h-4 text-[#0B4F2E] mt-0.5 shrink-0" />
          <div>
            <div className="text-xs text-slate-500">Assigned Rider</div>
            <div className="text-sm font-semibold text-[#11241A] flex items-center gap-2">
              {delivery.rider_name || 'Assigning...'}
              {delivery.rider_phone && (
                <span className="inline-flex items-center gap-1 text-xs font-normal text-slate-500">
                  <Phone className="w-3 h-3" /> {delivery.rider_phone}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 mt-4">
        {ALL_STAGES.map((s) => {
          const done = s.stage <= delivery.current_stage;
          const active = s.stage === delivery.current_stage;
          const ev = historyByStage.get(s.stage);

          return (
            <div key={s.stage} className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                {done ? (
                  <CheckCircle2
                    className={`w-5 h-5 ${
                      active ? 'text-[#16A34A]' : 'text-[#0B4F2E]'
                    }`}
                  />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300" />
                )}
              </div>
              <div className="flex-1 pb-2 border-b border-slate-50 last:border-b-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      done ? 'text-[#11241A]' : 'text-slate-400'
                    }`}
                  >
                    {s.stage}. {s.label}
                  </span>
                  {ev && (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
                <p className={`text-xs mt-0.5 ${done ? 'text-slate-600' : 'text-slate-400'}`}>
                  {ev ? ev.note : s.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
