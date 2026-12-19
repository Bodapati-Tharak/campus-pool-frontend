import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, MapPin, Navigation, Users } from 'lucide-react';
import { useUserContext } from '../context/UserContext';
import { api, extractErrorMessage } from '../services/api';
import type { University } from '../types';

export function UniversitiesPage() {
  const { student, refreshProfile } = useUserContext();
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCampusId, setBusyCampusId] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await api.getUniversities();
      setUniversities(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSelectCampus = async (campusId: number, hostelId?: number, uniName?: string) => {
    setBusyCampusId(campusId);
    setMsg('');
    setError('');
    try {
      await api.updateMe({
        campus_id: campusId,
        hostel_id: hostelId ?? null,
      });
      await refreshProfile();
      await load();
      setMsg(`Active university switched to ${uniName || 'selected campus'}! Pools and orders are now isolated to this campus.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyCampusId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3E8] border border-[#FCD9B6] px-3 py-1 text-[11px] font-bold text-[#C2410C]">
            DEMO DATA • Strict University Isolation
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E] mt-2">
            Demo Universities & Campuses
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Choose any university and campus below to explore its hostels, pickup gate, active pools, and participating students. Students from different universities cannot accidentally join each other&apos;s pools.
          </p>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl bg-[#DFF3E6] border border-[#16A34A] p-3.5 text-xs font-bold text-[#0B4F2E]">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-52 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {universities.map((uni) => {
            const primaryCampus = uni.campuses[0];
            const isSelected = Boolean(primaryCampus && student?.campus_id === primaryCampus.id);
            return (
              <div
                key={uni.id}
                data-testid={`university-card-${uni.short_code}`}
                className={`rounded-3xl bg-white border p-6 shadow-sm transition-all ${
                  isSelected
                    ? 'border-[#16A34A] ring-2 ring-[#16A34A]/20'
                    : 'border-[#DCE8DF] hover:border-[#0B4F2E]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#DFF3E6] text-[#0B4F2E] shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-extrabold text-[#0B4F2E]">
                          {uni.name}
                        </h2>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {uni.short_code}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {uni.location}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DFF3E6] px-2.5 py-1 text-[11px] font-bold text-[#0B4F2E] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 mt-3">{uni.description}</p>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-2xl bg-[#F7F9F7] border border-[#DCE8DF] p-3">
                    <div className="text-[11px] font-semibold text-slate-500">Open Pools</div>
                    <div className="text-xl font-extrabold text-[#0B4F2E]">{uni.active_pools_count}</div>
                  </div>
                  <div className="rounded-2xl bg-[#F7F9F7] border border-[#DCE8DF] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3" /> Students Active
                    </div>
                    <div className="text-xl font-extrabold text-[#11241A]">
                      {uni.participating_students_count}
                    </div>
                  </div>
                </div>

                {primaryCampus && (
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                    <div className="text-xs text-slate-700 flex items-start gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#0B4F2E]">Pickup Point:</strong>{' '}
                        {primaryCampus.pickup_point_name}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {primaryCampus.hostels.map((h) => (
                        <span
                          key={h.id}
                          className="rounded-lg bg-[#ECF8F0] border border-[#CBE9D5] px-2.5 py-1 text-[11px] font-semibold text-[#0B4F2E]"
                        >
                          {h.name} ({h.block_code})
                        </span>
                      ))}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={isSelected || busyCampusId === primaryCampus.id}
                        onClick={() =>
                          handleSelectCampus(
                            primaryCampus.id,
                            primaryCampus.hostels[0]?.id,
                            uni.name
                          )
                        }
                        className={`w-full rounded-xl py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#DFF3E6] text-[#0B4F2E] cursor-default'
                            : 'bg-[#0B4F2E] text-white hover:bg-[#073820]'
                        }`}
                      >
                        {isSelected
                          ? 'Currently Selected Campus'
                          : busyCampusId === primaryCampus.id
                          ? 'Switching...'
                          : `Select ${uni.short_code} Campus`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
