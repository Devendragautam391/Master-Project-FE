import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Marker } from 'maplibre-gl';
import { Activity, Check, Copy, Navigation2, Save, X } from 'lucide-react';
import UserContext from './components/userContext.jsx';
import { readSavedPlaces, saveAndSyncPlace } from './savedPlaces.jsx';

const PIN = `
  <svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 24 24"
    fill="#22c55e" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
    <circle cx="12" cy="10" r="3.2" fill="#fff" stroke="none"/>
  </svg>`;
const showMarker = (ref, map, point) => {
  ref.current ||= new Marker({ element: Object.assign(document.createElement('div'), {
    className: 'location-click-marker pointer-events-none', innerHTML: `<div class="click-marker-content">${PIN}</div>`,
  }), anchor: 'bottom' });
  ref.current.setLngLat(point).addTo(map);
};
const time = () => new Intl.DateTimeFormat('en-GB').format(new Date());
const coordinates = (place) => Array.isArray(place?.coordinates) && place.coordinates.length >= 2 && place.coordinates.slice(0, 2).every((value) => typeof value === 'number') ? place.coordinates : null;
export default function Location({ map }) {
  const { user } = useContext(UserContext);
  const [activePoint, setActivePoint] = useState(null), [name, setName] = useState('');
  const [isCopied, setIsCopied] = useState(false), [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const clickMarkerRef = useRef(null);
  const close = useCallback(() => {
    setActivePoint(null); clickMarkerRef.current?.remove(); clickMarkerRef.current = null;
  }, []);
  const setPoint = useCallback(({ lng, lat, dateTime, name = '', saved = false }) => {
    setName(name); setSaveError(''); setIsCopied(false); setIsSaved(saved); setActivePoint({ lng, lat, dateTime });
  }, []);
  const selectPlace = useCallback((place) => {
    const point = coordinates(place);
    if (!point) return;
    const [lng, lat] = point;
    setPoint({ lng, lat, name: place.name || '', saved: true, dateTime: place.savedAt || time() });
    showMarker(clickMarkerRef, map, point);
    map.flyTo({ center: [lng, lat], zoom: 12, essential: true, duration: 1200 });
  }, [map, setPoint]);
  useEffect(() => {
    if (!map) return;
    const selectEvent = (event) => selectPlace(event.detail);
    const handleMapClick = (event) => {
      const target = event.originalEvent?.target;
      if (target?.closest?.('.maplibregl-ctrl,.weather-toolbar,.weather-widget,.location-info-box,.status-info-box,.saved-location-marker,.berry-status-count-box')) return;
      if (map.getLayer?.('bilberry-points') && map.queryRenderedFeatures(event.point, { layers: ['bilberry-points'] }).length) return close();
      window.dispatchEvent(new Event('general_location_selected'));
      const { lng, lat } = event.lngLat;
      setPoint({ lng, lat, dateTime: new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()) });
      showMarker(clickMarkerRef, map, [lng, lat]);
    };
    window.addEventListener('select_location_spot', selectEvent);
    window.addEventListener('blueberry_point_selected', close);
    map.on('click', handleMapClick);
    return () => {
      window.removeEventListener('select_location_spot', selectEvent);
      window.removeEventListener('blueberry_point_selected', close);
      map.off('click', handleMapClick);
      clickMarkerRef.current?.remove(); clickMarkerRef.current = null;
    };
  }, [close, map, selectPlace, setPoint]);
  const copy = async () => {
    if (!activePoint || !navigator.clipboard?.writeText) return;
    const { lng, lat } = activePoint;
    try {
      await navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
      setIsCopied(true); setTimeout(() => setIsCopied(false), 2000);
    } catch (error) {
      console.warn('Failed to copy coordinates to the clipboard:', error);
    } };
  const save = async () => {
    if (!activePoint) return;
    const { lng, lat, dateTime } = activePoint;
    const nameToSave = name.trim() || `Location (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`;
    const place = { id: `spot-${Date.now()}`, name: nameToSave, coordinates: [lng, lat], zoom: Math.round(map?.getZoom() || 12), savedAt: dateTime };
    try {
      const places = readSavedPlaces(user);
      const normalizedName = nameToSave.toLocaleLowerCase();
      if (places.some((saved) => String(saved.name || '').trim().toLocaleLowerCase() === normalizedName)) return setSaveError('This name is already used. Please use a different one.');
      if (places.some((saved) => saved.coordinates?.[0] === lng && saved.coordinates?.[1] === lat && saved.name !== nameToSave)) return setSaveError('This place is already saved. Please use a different one.');
      setSaveError('');
      await saveAndSyncPlace(user, place, places);
      setIsSaved(true); setTimeout(() => setIsSaved(false), 2500);
    } catch (error) {
      console.warn('Failed to save location:', error);
      setSaveError('Could not save this place to the database. Please try again.');
    } };
  if (!activePoint) return null;
  const { lng, lat, dateTime } = activePoint;
  const coords = `${lat.toFixed(6)}° N, ${lng.toFixed(6)}° E`;
  const button = 'flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[10px] font-semibold shadow-md transition cursor-pointer';
  return <div className="location-info-box fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[95%] sm:w-150 max-w-[95vw] bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-3.5 sm:p-4 text-xs text-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-200 select-none">
        <button type="button" onClick={close} className="w-7 h-7 mb-2.5 rounded-full bg-slate-800 hover:bg-rose-600 text-white border-2 border-slate-500 shadow-md flex items-center justify-center cursor-pointer" title="Close location box" aria-label="Close"><X className="w-4 h-4" /></button>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-7 space-y-2.5 min-w-0">
            <div className="flex items-center gap-2"><span className="text-slate-400 font-semibold w-24 shrink-0">Name</span><input type="text" value={name} onChange={(event) => { setName(event.target.value); setSaveError(''); }} className="flex-1 min-w-0 bg-slate-950/90 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-medium text-xs focus:outline-none focus:border-purple-500" autoFocus /></div>
            <div className="flex items-center gap-2"><span className="text-slate-400 font-semibold w-24 shrink-0">Coordinates</span><span className="flex-1 font-mono text-slate-200 truncate bg-slate-950/40 px-2.5 py-1 rounded-md border border-slate-800/80 select-all">{coords}</span></div>
            <div className="flex items-center gap-2"><span className="text-slate-400 font-semibold w-24 shrink-0">Date &amp; Time</span><span className="flex-1 font-mono text-slate-300 truncate bg-slate-950/40 px-2.5 py-1 rounded-md border border-slate-800/80">{dateTime}</span></div>
          </div>
          <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
            <button type="button" onClick={save} className={`${button} border ${isSaved ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500' : 'bg-purple-600 hover:bg-purple-500 border-purple-500/50'}`}>{isSaved ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}<span>{isSaved ? 'Saved!' : 'Save'}</span></button>
            <button type="button" disabled className={`${button} bg-slate-800/60 border border-slate-700/70 text-gray-400 cursor-not-allowed pointer-events-none opacity-85`} title="Location status"><Activity className="w-3 h-3" /><span>Status</span></button>
            <button type="button" onClick={copy} className={`${button} border ${isCopied ? 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-500/60 text-emerald-300' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'}`}>{isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}<span>{isCopied ? 'Copied!' : 'Copy'}</span></button>
            <button type="button" onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank')} className={`${button} bg-blue-600/30 hover:bg-blue-600 border border-blue-500/50 text-blue-300`} title="Directions via Google Maps"><Navigation2 className="w-3 h-3" /><span>Direction</span></button>
          </div>
        </div>
          {saveError && <p role="alert" className="mt-2 text-center text-rose-300">{saveError}</p>}
      </div>
}
