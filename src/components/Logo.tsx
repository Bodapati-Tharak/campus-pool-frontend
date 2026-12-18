import { Link } from 'react-router-dom';

export function Logo({ size = 'md', to = '/' }: { size?: 'sm' | 'md' | 'lg'; to?: string }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const titleSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div
        className={`${iconSize} rounded-2xl bg-[#0B4F2E] flex items-center justify-center shadow-sm group-hover:bg-[#073820] transition-colors relative overflow-hidden`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <circle cx="12" cy="14" r="4.2" fill="#DFF3E6" />
          <circle cx="24" cy="14" r="4.2" fill="#86EFAC" />
          <path
            d="M7 25c0-3.2 2.4-5.5 5-5.5 1.7 0 3.2.8 4.1 2.1.9-1.3 2.4-2.1 4.1-2.1 2.6 0 5 2.3 5 5.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="18" cy="9" r="2.2" fill="#FDE047" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className={`font-display font-extrabold tracking-tight text-[#0B4F2E] ${titleSize}`}>
          Campus Pool
        </div>
        {size !== 'sm' && (
          <div className="text-[11px] font-medium text-[#3B6B52] tracking-wide">
            Order Together. Save Together.
          </div>
        )}
      </div>
    </Link>
  );
}
