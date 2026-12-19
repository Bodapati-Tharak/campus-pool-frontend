import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FastForward,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  api,
  createSessionApi,
  extractErrorMessage,
  generateUniqueSessionId,
} from '../services/api';
import type {
  AdminOverview,
  Campus,
  LiveOrderingSummary,
  Notification,
  OTPInfo,
  Order,
  Pool,
  PoolSuggestion,
  Restaurant,
  RestaurantDetail,
  Student,
  University,
} from '../types';

const SIM_PARTICIPANTS_KEY = 'campus_pool_simulator_participants';

interface SimParticipantRef {
  sessionId: string;
  label: string;
}

interface SimParticipantSnapshot {
  ref: SimParticipantRef;
  student: Student | null;
  orders: Order[];
  suggestions: PoolSuggestion[];
  otpsByOrderId: Record<number, OTPInfo>;
  notifications: Notification[];
  error?: string;
}

export function SimulatorPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restDetails, setRestDetails] = useState<Record<number, RestaurantDetail>>({});
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [liveSummary, setLiveSummary] = useState<LiveOrderingSummary | null>(null);
  const [campusPools, setCampusPools] = useState<Pool[]>([]);

  const [selectedUniId, setSelectedUniId] = useState<number | ''>('');
  const [selectedCampusId, setSelectedCampusId] = useState<number | ''>('');
  const [selectedRestId, setSelectedRestId] = useState<number | ''>('');

  const [participantRefs, setParticipantRefs] = useState<SimParticipantRef[]>(() => {
    try {
      const raw = localStorage.getItem(SIM_PARTICIPANTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [snapshots, setSnapshots] = useState<SimParticipantSnapshot[]>([]);
  const [newParticipantName, setNewParticipantName] = useState('');
  const [selectedActorIdx, setSelectedActorIdx] = useState<number>(0);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [lastCreatedPoolCode, setLastCreatedPoolCode] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [actionLog, setActionLog] = useState<string[]>([]);

  const logAction = (line: string) => {
    const ts = new Date().toLocaleTimeString();
    setActionLog((prev) => [`[${ts}] ${line}`, ...prev].slice(0, 20));
  };

  useEffect(() => {
    try {
      localStorage.setItem(SIM_PARTICIPANTS_KEY, JSON.stringify(participantRefs));
    } catch {
      // ignore
    }
  }, [participantRefs]);

  const selectedUniversity = useMemo(
    () => universities.find((u) => u.id === selectedUniId) || universities[0] || null,
    [universities, selectedUniId]
  );

  const availableCampuses: Campus[] = selectedUniversity?.campuses || [];

  const selectedCampus = useMemo(
    () => availableCampuses.find((c) => c.id === selectedCampusId) || availableCampuses[0] || null,
    [availableCampuses, selectedCampusId]
  );

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === selectedRestId) || restaurants[0] || null,
    [restaurants, selectedRestId]
  );

  const loadRestaurantDetail = useCallback(
    async (restaurantId: number): Promise<RestaurantDetail> => {
      if (restDetails[restaurantId]) return restDetails[restaurantId];
      const detail = await api.getRestaurantDetail(restaurantId, selectedCampus?.id);
      setRestDetails((prev) => ({ ...prev, [restaurantId]: detail }));
      return detail;
    },
    [restDetails, selectedCampus?.id]
  );

  const refreshParticipants = useCallback(async (refs: SimParticipantRef[]) => {
    if (refs.length === 0) {
      setSnapshots([]);
      return;
    }
    const results = await Promise.all(
      refs.map(async (ref): Promise<SimParticipantSnapshot> => {
        const sApi = createSessionApi(ref.sessionId);
        try {
          const student = await sApi.initSession(ref.label);
          const [orders, suggestions, notifications] = await Promise.all([
            sApi.getOrders(),
            sApi.getPoolSuggestions(),
            sApi.getNotifications(),
          ]);
          const otpsByOrderId: Record<number, OTPInfo> = {};
          await Promise.all(
            orders
              .filter((o) => o.status === 'paid')
              .slice(0, 6)
              .map(async (o) => {
                try {
                  otpsByOrderId[o.id] = await sApi.getMyOrderOTP(o.id);
                } catch {
                  // OTP not generated yet
                }
              })
          );
          return { ref, student, orders, suggestions, otpsByOrderId, notifications };
        } catch (err) {
          return {
            ref,
            student: null,
            orders: [],
            suggestions: [],
            otpsByOrderId: {},
            notifications: [],
            error: extractErrorMessage(err),
          };
        }
      })
    );
    setSnapshots(results);
  }, []);

  const loadAll = useCallback(
    async (campusIdOverride?: number) => {
      setError('');
      try {
        const [unis, rests, ov, live] = await Promise.all([
          api.getUniversities(),
          api.getRestaurants(),
          api.getAdminOverview(),
          api.getLiveSummary(),
        ]);
        setUniversities(unis);
        setRestaurants(rests);
        setOverview(ov);
        setLiveSummary(live);

        const activeUniId =
          selectedUniId && unis.some((u) => u.id === selectedUniId)
            ? selectedUniId
            : unis[0]?.id ?? '';
        if (activeUniId && activeUniId !== selectedUniId) setSelectedUniId(activeUniId);

        const activeUni = unis.find((u) => u.id === activeUniId);
        const activeCampusId =
          campusIdOverride ||
          (selectedCampusId && activeUni?.campuses.some((c) => c.id === selectedCampusId)
            ? selectedCampusId
            : activeUni?.campuses[0]?.id ?? '');
        if (activeCampusId && activeCampusId !== selectedCampusId) {
          setSelectedCampusId(activeCampusId);
        }

        const activeRestId =
          selectedRestId && rests.some((r) => r.id === selectedRestId)
            ? selectedRestId
            : rests[0]?.id ?? '';
        if (activeRestId && activeRestId !== selectedRestId) setSelectedRestId(activeRestId);

        if (activeCampusId) {
          const pools = await api.getPools({ campus_id: Number(activeCampusId) });
          setCampusPools(pools);
        }
        await refreshParticipants(participantRefs);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [selectedUniId, selectedCampusId, selectedRestId, participantRefs, refreshParticipants]
  );

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUniversityChange = async (uniId: number) => {
    setSelectedUniId(uniId);
    const uni = universities.find((u) => u.id === uniId);
    const nextCampusId = uni?.campuses[0]?.id;
    setSelectedCampusId(nextCampusId ?? '');
    if (nextCampusId) {
      try {
        const pools = await api.getPools({ campus_id: nextCampusId });
        setCampusPools(pools);
        logAction(`Switched simulator view to ${uni?.name} (${uni?.campuses[0]?.name}).`);
      } catch (err) {
        setError(extractErrorMessage(err));
      }
    }
  };

  const handleCampusChange = async (campusId: number) => {
    setSelectedCampusId(campusId);
    try {
      const pools = await api.getPools({ campus_id: campusId });
      setCampusPools(pools);
      const campus = availableCampuses.find((c) => c.id === campusId);
      logAction(`Selected campus: ${campus?.name || `#${campusId}`}.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const createParticipant = async (customName?: string) => {
    if (!selectedCampus) return null;
    const label =
      (customName || newParticipantName).trim() ||
      `Demo Student ${participantRefs.length + 1}`;
    const sessionId = generateUniqueSessionId('sim');
    const sApi = createSessionApi(sessionId);
    await sApi.initSession(label);
    const firstHostelId = selectedCampus.hostels[0]?.id ?? null;
    await sApi.updateMe({
      campus_id: selectedCampus.id,
      hostel_id: firstHostelId,
      upi_id: `${label.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'student'}@okaxis`,
    });
    const nextRef: SimParticipantRef = { sessionId, label };
    const updated = [...participantRefs, nextRef];
    setParticipantRefs(updated);
    setSelectedActorIdx(updated.length - 1);
    setNewParticipantName('');
    await refreshParticipants(updated);
    logAction(`Created independent session "${label}" on ${selectedCampus.name}.`);
    return { ref: nextRef, allRefs: updated };
  };

  const ensureAtLeastTwoParticipants = async (): Promise<SimParticipantRef[]> => {
    let refs = [...participantRefs];
    if (refs.length < 2 && selectedCampus) {
      const needed = 2 - refs.length;
      for (let i = 0; i < needed; i++) {
        const label = `Demo Student ${refs.length + 1}`;
        const sessionId = generateUniqueSessionId('sim');
        const sApi = createSessionApi(sessionId);
        await sApi.initSession(label);
        await sApi.updateMe({
          campus_id: selectedCampus.id,
          hostel_id: selectedCampus.hostels[i % Math.max(1, selectedCampus.hostels.length)]?.id ?? null,
          upi_id: `sim${refs.length + 1}@okaxis`,
        });
        refs = [...refs, { sessionId, label }];
        logAction(`Created independent participant "${label}" (${selectedCampus.short_code}).`);
      }
      setParticipantRefs(refs);
    }
    return refs;
  };

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    setError('');
    setMsg('');
    try {
      await fn();
      await loadAll(selectedCampus?.id);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddParticipant = () =>
    runAction('add-participant', async () => {
      const res = await createParticipant();
      if (res) {
        setMsg(`Created independent demo participant "${res.ref.label}" with its own X-Session-ID.`);
      }
    });

  const handleMoveActorToSelectedCampus = (ref: SimParticipantRef) =>
    runAction(`move-${ref.sessionId}`, async () => {
      if (!selectedCampus) return;
      const sApi = createSessionApi(ref.sessionId);
      await sApi.updateMe({
        campus_id: selectedCampus.id,
        hostel_id: selectedCampus.hostels[0]?.id ?? null,
      });
      logAction(`Moved ${ref.label} to ${selectedCampus.name}.`);
      setMsg(`${ref.label} is now assigned to ${selectedCampus.name}.`);
    });

  // Workflow B Step 1: Create Pool before ordering & add item
  const handleCreatePoolBeforeOrdering = () =>
    runAction('wf-b-create', async () => {
      if (!selectedCampus || !selectedRestaurant) return;
      const refs = await ensureAtLeastTwoParticipants();
      const actor = refs[Math.min(selectedActorIdx, refs.length - 1)];
      const sApi = createSessionApi(actor.sessionId);
      await sApi.updateMe({
        campus_id: selectedCampus.id,
        hostel_id: selectedCampus.hostels[0]?.id ?? null,
      });
      const detail = await loadRestaurantDetail(selectedRestaurant.id);
      const item = detail.menu_items[0];
      if (!item) throw new Error('Selected restaurant has no menu items.');

      const pool = await sApi.createPool({
        restaurant_id: selectedRestaurant.id,
        title: `Sim Pool — ${selectedCampus.short_code} ${selectedRestaurant.name}`,
        hostel_id: selectedCampus.hostels[0]?.id ?? null,
        min_participants: 2,
        max_capacity: 5,
        window_minutes: 25,
      });
      await sApi.addCartItem(pool.id, { menu_item_id: item.id, quantity: 1 });
      setLastCreatedPoolCode(pool.code);
      setJoinCodeInput(pool.code);
      logAction(`${actor.label} created Pool ${pool.code} at ${selectedRestaurant.name} and added "${item.name}".`);
      setMsg(`Pool ${pool.code} created! Share invite code ${pool.code} with another demo participant.`);
    });

  // Workflow B Step 2: Join pool with invite code & add distinct item
  const handleJoinByCode = () =>
    runAction('wf-b-join', async () => {
      const code = joinCodeInput.trim().toUpperCase();
      if (!code || !selectedCampus) {
        throw new Error('Enter a valid pool invite code first.');
      }
      const refs = await ensureAtLeastTwoParticipants();
      const actor = refs[Math.min(selectedActorIdx, refs.length - 1)];
      const sApi = createSessionApi(actor.sessionId);
      const pool = await sApi.getPoolByCode(code);
      await sApi.updateMe({
        campus_id: pool.campus_id,
        hostel_id: pool.hostel_id ?? null,
      });
      await sApi.joinPool(pool.id);
      const detail = await loadRestaurantDetail(pool.restaurant_id);
      const pick = detail.menu_items[1] || detail.menu_items[0];
      if (pick) {
        await sApi.addCartItem(pool.id, { menu_item_id: pick.id, quantity: 1 });
      }
      logAction(`${actor.label} joined Pool ${pool.code} via invite code and added "${pick?.name}".`);
      setMsg(`${actor.label} joined Pool ${pool.code}! Live counts and shared delivery fee recalculated.`);
    });

  // Workflow B Step 3: Pay individual pool cart
  const handlePayOrder = (ref: SimParticipantRef, order: Order) =>
    runAction(`pay-${order.id}`, async () => {
      const sApi = createSessionApi(ref.sessionId);
      await sApi.payOrder({
        order_id: order.id,
        upi_id: `${ref.label.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'sim'}@okaxis`,
      });
      logAction(`${ref.label} completed simulated UPI payment for Order #${order.id} (₹${order.bill.pool_total.toFixed(0)}).`);
      setMsg(`Payment confirmed for ${ref.label}'s Order #${order.id}! Pickup OTP generated.`);
    });

  // Workflow A Step 1: Place a solo order (triggers pool suggestion if compatible exists!)
  const handlePlaceSoloOrder = (actorOverrideIdx?: number) =>
    runAction('wf-a-solo', async () => {
      if (!selectedCampus || !selectedRestaurant) return;
      const refs = await ensureAtLeastTwoParticipants();
      const idx = actorOverrideIdx !== undefined ? actorOverrideIdx : Math.min(selectedActorIdx, refs.length - 1);
      const actor = refs[idx];
      const sApi = createSessionApi(actor.sessionId);
      await sApi.updateMe({
        campus_id: selectedCampus.id,
        hostel_id: selectedCampus.hostels[0]?.id ?? null,
      });
      const detail = await loadRestaurantDetail(selectedRestaurant.id);
      const item = detail.menu_items[idx % detail.menu_items.length];
      if (!item) throw new Error('No menu items available.');

      const draft = await sApi.addSoloCartItem({
        restaurant_id: selectedRestaurant.id,
        menu_item_id: item.id,
        quantity: 1,
      });
      const paid = await sApi.checkoutSoloOrder(draft.id, {
        upi_id: `${actor.label.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'solo'}@okaxis`,
      });
      const suggestions = await sApi.getPoolSuggestions();
      logAction(
        `${actor.label} placed SOLO Order #${paid.id} ("${item.name}", ₹${paid.bill.pool_total.toFixed(0)}) at ${selectedRestaurant.name}. Pending suggestions: ${suggestions.filter((s) => s.status === 'pending').length}.`
      );
      setMsg(
        suggestions.some((s) => s.status === 'pending')
          ? `Solo Order #${paid.id} placed AND automatic post-order pool suggestion triggered for ${actor.label}!`
          : `Solo Order #${paid.id} placed for ${actor.label}. Place a second solo order from another participant at ${selectedRestaurant.name} to trigger the automatic pool suggestion!`
      );
    });

  // One-click Workflow A complete multi-student demo
  const handleSimulateTwoSoloOrders = () =>
    runAction('wf-a-two-solo', async () => {
      if (!selectedCampus || !selectedRestaurant) return;
      const refs = await ensureAtLeastTwoParticipants();
      const detail = await loadRestaurantDetail(selectedRestaurant.id);
      const [p1, p2] = refs;
      for (const [i, ref] of [p1, p2].entries()) {
        const sApi = createSessionApi(ref.sessionId);
        await sApi.updateMe({
          campus_id: selectedCampus.id,
          hostel_id: selectedCampus.hostels[0]?.id ?? null,
        });
        const item = detail.menu_items[i % detail.menu_items.length];
        const draft = await sApi.addSoloCartItem({
          restaurant_id: selectedRestaurant.id,
          menu_item_id: item.id,
          quantity: 1,
        });
        await sApi.checkoutSoloOrder(draft.id, { upi_id: `sim${i + 1}@okaxis` });
        logAction(`[Workflow A] ${ref.label} placed solo order for "${item.name}" at ${selectedRestaurant.name}.`);
      }
      setMsg(
        `Two independent solo orders placed on ${selectedCampus.short_code} at ${selectedRestaurant.name}! Inspect the triggered pool suggestion below and accept or decline.`
      );
    });

  const handleRespondSuggestion = (
    ref: SimParticipantRef,
    suggestionId: number,
    decision: 'accept' | 'decline'
  ) =>
    runAction(`sugg-${decision}-${suggestionId}`, async () => {
      const sApi = createSessionApi(ref.sessionId);
      const res =
        decision === 'accept'
          ? await sApi.acceptPoolSuggestion(suggestionId)
          : await sApi.declinePoolSuggestion(suggestionId);
      logAction(`${ref.label} ${decision}ed suggestion #${suggestionId}: ${res.message}`);
      setMsg(res.message);
    });

  const handleAdvanceDelivery = (poolId: number) =>
    runAction(`adv-${poolId}`, async () => {
      const del = await api.adminAdvanceDelivery(poolId);
      logAction(`Pool #${poolId} delivery advanced to Stage ${del.current_stage}/7: ${del.stage_label}.`);
      setMsg(`Pool #${poolId} delivery advanced to Stage ${del.current_stage}/7: ${del.stage_label}`);
    });

  const handleConfirmedReset = () =>
    runAction('reset-demo', async () => {
      await api.adminResetDemo();
      setParticipantRefs([]);
      setSnapshots([]);
      setLastCreatedPoolCode('');
      setJoinCodeInput('');
      setConfirmReset(false);
      localStorage.removeItem(SIM_PARTICIPANTS_KEY);
      logAction('Database reset cleanly to initial seeded demo state.');
      setMsg('All demo data reset to the clean initial state (8 universities, 10 restaurants, 80 menu items).');
    });

  const removeParticipantLocal = (sessionId: string) => {
    const next = participantRefs.filter((r) => r.sessionId !== sessionId);
    setParticipantRefs(next);
    setSnapshots((prev) => prev.filter((s) => s.ref.sessionId !== sessionId));
    setSelectedActorIdx(0);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-80 rounded-3xl bg-white border border-[#DCE8DF] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3E8] border border-[#FCD9B6] px-3 py-1 text-[11px] font-bold text-[#C2410C]">
            <ShieldCheck className="w-3.5 h-3.5" /> Hackathon Demonstration Console • No Login Required
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E] mt-2">
            Campus Pool Interactive Simulator
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Every action below executes real FastAPI &amp; PostgreSQL operations across isolated browser session IDs (`X-Session-ID`). Demonstrate Workflow A (after ordering), Workflow B (before ordering), live counts, OTPs, and delivery stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadAll(selectedCampus?.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Live DB
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Reset Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2">
              <span className="text-xs font-bold text-red-800">Confirm reset all DB data?</span>
              <button
                type="button"
                disabled={busyAction === 'reset-demo'}
                onClick={handleConfirmedReset}
                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busyAction === 'reset-demo' ? 'Resetting...' : 'Yes, Reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="rounded-2xl bg-[#DFF3E6] border border-[#16A34A] p-4 text-sm font-bold text-[#0B4F2E]">
          {msg}
        </div>
      )}

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Universities', value: universities.length, icon: Building2 },
          { label: 'Live Open Pools', value: liveSummary?.open_pools_count ?? overview?.active_pools_count ?? 0, icon: Users },
          { label: 'Students Ordering', value: liveSummary?.total_students_ordering ?? 0, icon: Sparkles },
          { label: 'Available Slots', value: liveSummary?.total_available_slots ?? 0, icon: ShoppingBag },
          { label: 'Total Saved', value: `₹${(overview?.total_estimated_savings ?? 0).toFixed(0)}`, icon: Truck },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl bg-white border border-[#DCE8DF] p-4">
              <Icon className="w-4 h-4 text-[#16A34A] mb-1.5" />
              <div className="font-display text-xl font-extrabold text-[#0B4F2E]">{kpi.value}</div>
              <div className="text-[11px] font-semibold text-slate-500">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Step 1: Select University, Campus, Restaurant */}
      <section className="rounded-3xl bg-white border border-[#DCE8DF] p-6 space-y-4 shadow-sm">
        <h2 className="font-display font-bold text-lg text-[#0B4F2E]">
          1. Select Demo University, Campus &amp; Restaurant
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">University</label>
            <select
              value={selectedUniId}
              onChange={(e) => handleUniversityChange(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.short_code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Campus</label>
            <select
              value={selectedCampusId}
              onChange={(e) => handleCampusChange(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {availableCampuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} • {c.hostels.length} hostels
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Restaurant</label>
            <select
              value={selectedRestId}
              onChange={(e) => setSelectedRestId(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-2.5 text-sm font-semibold"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (Solo del. ₹{r.delivery_fee_solo})
                </option>
              ))}
            </select>
          </div>
        </div>
        {selectedCampus && (
          <div className="text-xs text-slate-600 bg-[#F7F9F7] border border-[#E6EFE8] rounded-xl px-4 py-2.5">
            <strong>Pickup Gate:</strong> {selectedCampus.pickup_point_name} &nbsp;|&nbsp;{' '}
            <strong>Hostels:</strong> {selectedCampus.hostels.map((h) => h.name).join(', ')}
          </div>
        )}
      </section>

      {/* Step 2: Independent Participants & Actions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#DCE8DF] p-6 space-y-4 shadow-sm">
          <h2 className="font-display font-bold text-lg text-[#0B4F2E] flex items-center gap-2">
            <UserPlus className="w-5 h-5" /> 2. Independent Demo Participants
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddParticipant();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newParticipantName}
              onChange={(e) => setNewParticipantName(e.target.value)}
              placeholder="Participant name (e.g. Riya)"
              className="flex-1 rounded-xl border border-[#DCE8DF] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F2E] px-4 py-2 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          {participantRefs.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Active Actor</label>
              <select
                value={selectedActorIdx}
                onChange={(e) => setSelectedActorIdx(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE8DF] bg-white px-3 py-2 text-sm font-semibold"
              >
                {participantRefs.map((ref, idx) => (
                  <option key={ref.sessionId} value={idx}>
                    {ref.label} ({ref.sessionId.slice(0, 12)}…)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
              Workflow B — Pool Before Ordering
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCreatePoolBeforeOrdering}
              className="w-full rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#073820] disabled:opacity-60 cursor-pointer"
            >
              {busyAction === 'wf-b-create'
                ? 'Creating Pool...'
                : 'Create Pool + Add Item (Active Actor)'}
            </button>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder={lastCreatedPoolCode || 'Invite code (e.g. CP-4012)'}
                className="flex-1 rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs font-bold"
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleJoinByCode}
                className="rounded-xl bg-[#DFF3E6] px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#CBE9D5] disabled:opacity-60 cursor-pointer"
              >
                Join by Code
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <div className="text-xs font-bold uppercase tracking-wider text-[#C2410C]">
              Workflow A — Post-Order Automatic Matching
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handlePlaceSoloOrder()}
              className="w-full rounded-xl border border-[#FCD9B6] bg-[#FFF3E8] px-4 py-2.5 text-xs font-bold text-[#C2410C] hover:bg-[#FFE6CC] disabled:opacity-60 cursor-pointer"
            >
              {busyAction === 'wf-a-solo'
                ? 'Placing Solo Order...'
                : 'Place 1 Solo Order (Active Actor)'}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSimulateTwoSoloOrders}
              className="w-full rounded-xl bg-[#C2410C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#9A3412] disabled:opacity-60 cursor-pointer"
            >
              {busyAction === 'wf-a-two-solo'
                ? 'Simulating 2 Solo Orders...'
                : 'Simulate 2 Students Solo Ordering (Triggers Suggestion)'}
            </button>
          </div>
        </section>

        {/* Live Participant Carts, Bills, Suggestions & OTPs */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-[#DCE8DF] p-6 space-y-4 shadow-sm">
          <h2 className="font-display font-bold text-lg text-[#0B4F2E]">
            3. Individual Carts, Bills, Suggestions &amp; Pickup OTPs
          </h2>

          {snapshots.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F9F7] border border-dashed border-[#CBE9D5] p-8 text-center text-sm text-slate-600">
              Click <strong>Add</strong> or any workflow button to create independent demo participants on the live backend. Each participant keeps a separate cart, bill, notification feed, and private pickup OTP.
            </div>
          ) : (
            <div className="space-y-4">
              {snapshots.map((snap) => (
                <div
                  key={snap.ref.sessionId}
                  className="rounded-2xl border border-[#DCE8DF] bg-[#F7F9F7] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-sm text-[#0B4F2E]">
                        {snap.ref.label}
                        {snap.student?.campus_name && (
                          <span className="ml-2 text-[11px] font-semibold text-slate-500">
                            • {snap.student.campus_name}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {snap.ref.sessionId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedCampus && snap.student?.campus_id !== selectedCampus.id && (
                        <button
                          type="button"
                          onClick={() => handleMoveActorToSelectedCampus(snap.ref)}
                          className="rounded-lg border border-[#DCE8DF] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B4F2E] cursor-pointer"
                        >
                          Move to {selectedCampus.short_code}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeParticipantLocal(snap.ref.sessionId)}
                        title="Remove from simulator list"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {snap.error && (
                    <div className="text-xs text-red-600 font-semibold">{snap.error}</div>
                  )}

                  {/* Pending Pool Suggestions */}
                  {snap.suggestions
                    .filter((s) => s.status === 'pending')
                    .map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl bg-[#FFF3E8] border border-[#FCD9B6] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="text-xs text-[#9A3412]">
                          <strong>Post-Order Pool Suggestion:</strong> Order #{s.order_id} matches{' '}
                          {s.compatible_count} nearby order(s) at {s.restaurant_name}. Fee drops ₹
                          {s.solo_delivery_fee.toFixed(0)} → ₹{s.estimated_shared_fee.toFixed(0)} (save ₹
                          {s.estimated_savings.toFixed(0)}).
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleRespondSuggestion(snap.ref, s.id, 'accept')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Accept
                          </button>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleRespondSuggestion(snap.ref, s.id, 'decline')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" /> Decline
                          </button>
                        </div>
                      </div>
                    ))}

                  {/* Individual Orders & Bills */}
                  {snap.orders.length === 0 ? (
                    <div className="text-xs text-slate-500">No orders yet for this participant.</div>
                  ) : (
                    <div className="space-y-2">
                      {snap.orders.slice(0, 4).map((o) => {
                        const otp = snap.otpsByOrderId[o.id];
                        return (
                          <div
                            key={o.id}
                            className="rounded-xl bg-white border border-[#E6EFE8] p-3 text-xs space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#11241A]">
                                Order #{o.id} • {o.restaurant_name}{' '}
                                <span className="ml-1 rounded-full bg-[#DFF3E6] px-2 py-0.5 text-[10px] font-bold text-[#0B4F2E]">
                                  {o.pool_code || 'SOLO'} • {o.status.toUpperCase()}
                                </span>
                              </span>
                              <span className="font-extrabold text-[#0B4F2E]">
                                ₹{o.bill.pool_total.toFixed(0)} (Saved ₹{o.bill.savings_amount.toFixed(0)})
                              </span>
                            </div>
                            <div className="text-slate-600">
                              Items: {o.items.map((it) => `${it.quantity}x ${it.item_name_snapshot}`).join(', ') || 'Empty cart'}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span>
                                Food ₹{o.bill.food_subtotal.toFixed(0)} + Platform ₹{o.bill.platform_fee.toFixed(0)} +
                                Delivery ₹{o.bill.shared_delivery_fee.toFixed(0)} (solo ₹{o.bill.solo_delivery_fee.toFixed(0)})
                              </span>
                              <div className="flex items-center gap-2">
                                {otp && (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F2E] px-2 py-0.5 text-[10px] font-bold text-white">
                                    <KeyRound className="w-3 h-3" /> OTP: {otp.otp_code}
                                  </span>
                                )}
                                {o.status === 'cart' && o.items.length > 0 && (
                                  <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() => handlePayOrder(snap.ref, o)}
                                    className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#15803D] cursor-pointer"
                                  >
                                    Pay ₹{o.bill.pool_total.toFixed(0)}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Campus Pools & Delivery Stage Controls */}
      <section className="rounded-3xl bg-white border border-[#DCE8DF] p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg text-[#0B4F2E]">
            4. Live Pools &amp; Shared Delivery Stage Simulator ({selectedCampus?.name || 'All'})
          </h2>
          <Link to="/pools" className="text-xs font-bold text-[#16A34A] hover:underline">
            Open full Pools page →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F7F9F7] text-[#3B6B52] uppercase">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Restaurant</th>
                <th className="p-3">Members</th>
                <th className="p-3">Delivery Split Formula</th>
                <th className="p-3">Status / Stage</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campusPools.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-bold text-[#0B4F2E]">
                    <Link to={`/pools/${p.id}`} className="hover:underline">
                      {p.code}
                    </Link>
                  </td>
                  <td className="p-3 font-semibold">{p.restaurant_name}</td>
                  <td className="p-3">
                    {p.participant_count}/{p.max_capacity} joined
                  </td>
                  <td className="p-3 font-semibold text-[#0B4F2E]">
                    ₹{p.solo_delivery_fee.toFixed(0)} ÷ {Math.max(1, p.participant_count)} = ₹
                    {p.current_shared_delivery_fee.toFixed(2)} each
                  </td>
                  <td className="p-3">
                    {p.delivery_stage
                      ? `Stage ${p.delivery_stage}/7: ${p.delivery_stage_label}`
                      : p.status.toUpperCase()}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      disabled={busyAction !== null || p.delivery_stage === 7}
                      onClick={() => handleAdvanceDelivery(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F2E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#073820] disabled:opacity-40 cursor-pointer"
                    >
                      <FastForward className="w-3 h-3" /> Advance Stage
                    </button>
                  </td>
                </tr>
              ))}
              {campusPools.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-500">
                    No pools on this campus yet. Create one in Section 2 above!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Action Log */}
      {actionLog.length > 0 && (
        <section className="rounded-3xl bg-[#0B4F2E] text-[#E8F5EC] p-5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#86EFAC]">
            Live Backend Event Log
          </div>
          <div className="font-mono text-[11px] space-y-1 max-h-48 overflow-y-auto">
            {actionLog.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
