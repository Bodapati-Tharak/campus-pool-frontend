import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MISCONFIGURED_API_MESSAGE,
  api,
  getLiveWebSocketUrl,
  isMisconfiguredProductionApi,
} from '../services/api';
import type { LiveOrderingSummary } from '../types';

export type LiveConnectionMode = 'websocket' | 'polling';

export function useLiveOrdering(onLiveEvent?: (reason: string, summary: LiveOrderingSummary) => void) {
  const [summary, setSummary] = useState<LiveOrderingSummary | null>(null);
  const [connectionMode, setConnectionMode] = useState<LiveConnectionMode>('polling');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [error, setError] = useState<string>('');
  const onEventRef = useRef(onLiveEvent);
  onEventRef.current = onLiveEvent;

  const fetchSummary = useCallback(async (triggerCallback = false) => {
    if (isMisconfiguredProductionApi()) {
      setError(MISCONFIGURED_API_MESSAGE);
      return;
    }
    try {
      const data = await api.getLiveSummary();
      setSummary(data);
      setLastUpdated(new Date().toLocaleTimeString());
      setError('');
      if (triggerCallback && onEventRef.current) {
        onEventRef.current('poll', data);
      }
    } catch {
      setError('Live metrics sync delayed — retrying automatically.');
    }
  }, []);

  useEffect(() => {
    if (isMisconfiguredProductionApi()) {
      setError(MISCONFIGURED_API_MESSAGE);
      return;
    }
    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    fetchSummary(false);

    const connectWs = () => {
      if (disposed) return;
      try {
        ws = new WebSocket(getLiveWebSocketUrl());
        ws.onopen = () => {
          if (disposed) return;
          setConnectionMode('websocket');
          setError('');
          if (pingTimer) window.clearInterval(pingTimer);
          pingTimer = window.setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send('ping');
            }
          }, 25000);
        };

        ws.onmessage = (event) => {
          if (disposed) return;
          try {
            const msg = JSON.parse(event.data);
            if ((msg.event === 'live_snapshot' || msg.event === 'live_update') && msg.summary) {
              const incoming = msg.summary as LiveOrderingSummary;
              setSummary(incoming);
              setLastUpdated(new Date().toLocaleTimeString());
              if (msg.event === 'live_update' && onEventRef.current) {
                onEventRef.current(msg.reason || 'update', incoming);
              }
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          if (disposed) return;
          setConnectionMode('polling');
          if (pingTimer) {
            window.clearInterval(pingTimer);
            pingTimer = null;
          }
          reconnectTimer = window.setTimeout(connectWs, 3500);
        };

        ws.onerror = () => {
          if (ws && ws.readyState !== WebSocket.CLOSED) {
            ws.close();
          }
        };
      } catch {
        setConnectionMode('polling');
      }
    };

    connectWs();

    // Reliable periodic polling fallback (every 4s while WS is disconnected, 12s otherwise)
    const pollInterval = window.setInterval(() => {
      if (disposed) return;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        fetchSummary(true);
      }
    }, 4000);

    return () => {
      disposed = true;
      window.clearInterval(pollInterval);
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [fetchSummary]);

  return {
    summary,
    connectionMode,
    lastUpdated,
    error,
    refresh: () => fetchSummary(false),
  };
}
