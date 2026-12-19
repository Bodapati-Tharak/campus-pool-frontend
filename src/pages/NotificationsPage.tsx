import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Sparkles } from 'lucide-react';
import { PoolSuggestionBanner } from '../components/PoolSuggestionBanner';
import { useLiveOrdering } from '../hooks/useLiveOrdering';
import { api, extractErrorMessage } from '../services/api';
import type { Notification, PoolSuggestion } from '../types';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [suggestions, setSuggestions] = useState<PoolSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [notifs, suggs] = await Promise.all([
        api.getNotifications(),
        api.getPoolSuggestions(),
      ]);
      setNotifications(notifs);
      setSuggestions(suggs);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useLiveOrdering(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    try {
      const updated = await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
            Notifications & Live Pool Alerts
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Real-time pool suggestions, member joins, dispatch updates, and personal pickup OTP alerts.
          </p>
        </div>
        {notifications.some((n) => !n.is_read) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE8DF] bg-white px-3.5 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#DFF3E6] cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Active Pool Suggestions
          </div>
          {suggestions.map((s) => (
            <PoolSuggestionBanner
              key={s.id}
              suggestion={s}
              onResolved={() => {
                setSuggestions((prev) => prev.filter((item) => item.id !== s.id));
                load();
              }}
            />
          ))}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-[#DCE8DF] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">No notifications yet.</p>
            <p className="text-xs text-slate-400">
              Place a solo order or join a campus pool to receive live updates.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markRead(n.id)}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  n.is_read ? 'bg-white' : 'bg-[#ECF8F0] hover:bg-[#DFF3E6]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0B4F2E]">{n.title}</span>
                    {!n.is_read && (
                      <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                    )}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 uppercase">
                      {n.type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
