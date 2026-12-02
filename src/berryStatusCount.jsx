import { useContext, useEffect, useState } from 'react';
import UserContext from './components/userContext.jsx';
import { berryStatusExpiresAt, readBerryStatuses } from './savedPlaces.jsx';

const STATUS_COLORS = [
  { option: 'empty at all', label: 'Red', color: 'bg-red-500', text: 'text-red-300' },
  { option: 'available few', label: 'Orange', color: 'bg-orange-500', text: 'text-orange-300' },
  { option: 'available plenty', label: 'Green', color: 'bg-green-500', text: 'text-green-300' },
];
const EVENTS = ['berry_status_updated', 'storage'];
export default function BerryStatusCount() {
  const { user } = useContext(UserContext);
  const [isOpen, setIsOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const counts = { 'empty at all': 0, 'available few': 0, 'available plenty': 0 };
  const now = Date.now();
  Object.values(readBerryStatuses(user)).forEach((status) => {
    const option = status?.statusOption;
    if ((option === 'empty at all' || option === 'available few' || option === 'available plenty') && berryStatusExpiresAt(status) > now) counts[option] += 1;
  });
  const total = counts['empty at all'] + counts['available few'] + counts['available plenty'];
  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    const refreshOnVisible = () => document.visibilityState === 'visible' && refresh();
    EVENTS.forEach((event) => window.addEventListener(event, refresh));
    document.addEventListener('visibilitychange', refreshOnVisible);
    const nextExpiry = Math.min(...Object.values(readBerryStatuses(user))
      .filter((status) => status?.statusOption)
      .map(berryStatusExpiresAt)
      .filter((expiry) => expiry > Date.now()), Infinity);
    const expiryTimer = Number.isFinite(nextExpiry)
      ? window.setTimeout(refresh, nextExpiry - Date.now() + 50) : null;
    return () => {
      EVENTS.forEach((event) => window.removeEventListener(event, refresh));
      document.removeEventListener('visibilitychange', refreshOnVisible);
      if (expiryTimer !== null) window.clearTimeout(expiryTimer);
    };
  }, [user, version]);

  return <div
    className="berry-status-count-box absolute bottom-2 right-2 z-10"
    onClick={(event) => event.stopPropagation()}>
    {isOpen && <div role="dialog" aria-label="Updated point counts" className="absolute bottom-[calc(100%+6px)] right-0 w-16 rounded-lg border border-slate-600 bg-slate-900/95 p-2 text-xs text-slate-100 shadow-xl backdrop-blur-md">
      <div className="space-y-1">
        {STATUS_COLORS.map(({ option, color, text }) => <div key={option} className="flex items-center justify-between">
          <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-label={option} />
          <strong className={text}>{counts[option]}</strong>
        </div>)}
      </div>
    </div>}
    <button
      type="button"
      className="berry-status-counter"
      title="Updated points by status"
      aria-label={`Updated points: ${total}. Open color counts`}
      aria-expanded={isOpen}
      onClick={() => setIsOpen((open) => !open)}
    >{total} Updated</button>
  </div>;
}
