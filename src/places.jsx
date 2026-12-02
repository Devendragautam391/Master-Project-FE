import { useState, useRef, useEffect, useCallback, useContext } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, ChevronDown, Trash2 } from 'lucide-react';
import UserContext from './components/userContext.jsx';
import { readSavedPlaces, writeSavedPlaces, fetchSavedPlaces, deleteSavedPlace } from './savedPlaces.jsx';
const isUserPlace = ({ id }) => !id?.startsWith('default-') && !id?.startsWith('nls-');
const getStored = (user) => {
  try {
    const raw = readSavedPlaces(user).filter(isUserPlace);
    const byId = new Map();
    raw.forEach((place) => {
      const id = String(place.id || `spot-${place.coordinates?.[0]}-${place.coordinates?.[1]}`);
      if (!byId.has(id)) byId.set(id, { ...place, id });
    });
    const deduped = [...byId.values()];
    if (deduped.length !== raw.length) writeSavedPlaces(user, deduped);
    return deduped;
  } catch { return []; }
};
function PlaceRow({ place, index, onView, onDelete }) {
  return <div onClick={() => onView(place)} className="rounded-md border transition py-0.5 px-1.5 cursor-pointer shadow-xs flex items-center justify-between gap-1.5 min-h-6.5 bg-slate-950/70 hover:bg-blue-950/50 hover:border-blue-500/60 border-slate-800/90 group">
    <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-0.5">
      <span className="text-gray-400 font-mono text-[10px] shrink-0 leading-none">{index + 1}.</span>
      <span className="font-medium text-[11px] text-slate-200 truncate leading-none" title={place.name}>{place.name}</span>
    </div>
    <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(place.id); }} className="p-0.5 rounded bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 transition cursor-pointer hover:scale-110 active:scale-95 flex items-center justify-center" title="Delete">
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  </div>;
}
export default function Places() {
  const { user } = useContext(UserContext);
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 225 });
  const [savedPlaces, setSavedPlaces] = useState(() => getStored(user));
  const [error, setError] = useState('');
  const btnRef = useRef(null), panelRef = useRef(null);
  const close = useCallback(() => setIsOpen(false), []);
  const updatePos = useCallback(() => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect(), w = Math.min(225, window.innerWidth - 24);
    setPos({ top: r.bottom + 6, left: Math.round(Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12))), width: Math.round(w) });
  }, []);
  useEffect(() => {
    let active = true;
    const sync = () => {
      fetchSavedPlaces(user).then((places) => {
        if (active) setSavedPlaces(places.filter(isUserPlace));
      }).catch((e) => { console.warn('Failed to load saved places:', e); });
    };
    sync();
    ['saved_places_updated', 'storage'].forEach((event) => window.addEventListener(event, sync));
    return () => {
      active = false;
      ['saved_places_updated', 'storage'].forEach((event) => window.removeEventListener(event, sync));
    };
  }, [user]);
  useEffect(() => {
    if (!isOpen) return;
    updatePos();
    const onOut = (e) => {
      if (!panelRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('resize', updatePos); window.addEventListener('scroll', updatePos, true);
    document.addEventListener('mousedown', onOut); document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePos); window.removeEventListener('scroll', updatePos, true);
      document.removeEventListener('mousedown', onOut); document.removeEventListener('keydown', onKey);
    };
  }, [close, isOpen, updatePos]);
  const deletePlace = async (id) => {
    const place = savedPlaces.find((p) => p.id === id);
    if (!place) return;
    setError('');
    try {
      await deleteSavedPlace(user, place);
      const updated = savedPlaces.filter((p) => p.id !== id);
      setSavedPlaces(updated);
      writeSavedPlaces(user, updated);
      window.dispatchEvent(new Event('saved_places_updated'));
    } catch (e) {
      setError('Could not delete this place from the database. Please try again.');
      console.warn('Failed to delete saved place:', e);
    }
  };
  return <><button
          ref={btnRef}
          type="button"
          onClick={() => { if (!isOpen) updatePos(); setIsOpen((open) => !open); }}
          className={`weather-control places-control flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer shadow-sm border ${
              isOpen
                  ? 'bg-blue-950/80 border-blue-500/70 text-white'
                  : 'bg-slate-800 hover:bg-blue-900 hover:border-blue-400 text-slate-200 hover:text-white border-slate-500'
          }`}
          title="Saved locations">
        <MapPin className="w-3.5 h-3.5 text-green-400 shrink-0" />
        <span>Places</span>
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 shrink-0 ${isOpen ? 'rotate-180 text-blue-300' : ''}`} />
      </button>
        {isOpen && createPortal(
            <div
                ref={panelRef}
                style={{ position: 'fixed', top: `${pos.top}px`, left: `${pos.left}px`, width: `${pos.width}px`, zIndex: 9999 }}
                className="max-w-[calc(100vw-24px)] bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-2 text-xs animate-in fade-in zoom-in-95 duration-150 text-slate-100 select-none"
                role="dialog"
                aria-label="Saved locations menu">
              <div className="flex items-center pb-0.5">
                <span className="text-gray-400 font-medium text-[11px] tracking-wide">Saved Location ({savedPlaces.length})</span>
              </div>
              {error && <p role="alert" className="mt-1 text-rose-300">{error}</p>}
              {savedPlaces.length > 0 && (
                  <div className="mt-1 max-h-72 overflow-y-auto space-y-1 border-t border-slate-800/80 pt-1">
                    {savedPlaces.map((place, index) => <PlaceRow key={place.id} place={place} index={index} onView={(place) => { setIsOpen(false); window.dispatchEvent(new CustomEvent('select_location_spot', { detail: place })); }} onDelete={deletePlace} />)}
                  </div>
              )}
            </div>, document.body
        )
  }</>;
}
