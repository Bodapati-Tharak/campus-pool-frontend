import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function CountdownBadge({
  initialSeconds,
  status,
}: {
  initialSeconds: number;
  status: string;
}) {
  const [seconds, setSeconds] = useState(Math.max(0, initialSeconds));

  useEffect(() => {
    setSeconds(Math.max(0, initialSeconds));
  }, [initialSeconds]);

  useEffect(() => {
    if (status !== 'open' || seconds <= 0) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, seconds > 0]);

  if (status !== 'open') {
    const label =
      status === 'ordered'
        ? 'Dispatched'
        : status === 'completed'
          ? 'Completed'
          : status === 'cancelled'
            ? 'Cancelled'
            : 'Locked';
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
        <Clock className="w-3.5 h-3.5" />
        {label}
      </span>
    );
  }

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const urgent = mins < 5;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
        urgent
          ? 'bg-amber-100 text-amber-800 border border-amber-200'
          : 'bg-[#DFF3E6] text-[#0B4F2E]'
      }`}
    >
      <Clock className="w-3.5 h-3.5" />
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} left
    </span>
  );
}
