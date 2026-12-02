import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowLeft, Check, Copy, Navigation2, Save, Sparkles, X } from 'lucide-react';
import UserContext from './components/userContext.jsx';
import { readSavedPlaces, saveAndSyncPlace, userIdForApi, readBerryStatuses, writeBerryStatuses, fetchBerryStatuses, saveBerryStatus, berryStatusExpiresAt } from './savedPlaces.jsx';
const OPTIONS = [{ value: 'empty at all', label: 'Empty at all', color: 'bg-red-500', ring: 'ring-red-400' }, { value: 'available few', label: 'Available few', color: 'bg-orange-500', ring: 'ring-orange-400' }, { value: 'available plenty', label: 'Available Plenty', color: 'bg-green-500', ring: 'ring-green-400' }];
const box = 'status-info-box fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl p-3.5 sm:p-4 text-xs text-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-200 select-none';
const action = 'flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[10px] font-semibold shadow-md transition cursor-pointer';
const icon = 'w-3 h-3';
const row = 'flex items-center gap-1', baseLabelClass = 'text-slate-400 font-semibold w-24 shrink-0';
const value = 'flex-1 font-mono truncate bg-slate-950/40 px-2.5 py-1 rounded-md border border-slate-800/80';
const circleBtn = 'w-7 h-7 rounded-full bg-slate-800 text-white border-2 border-slate-500 flex items-center justify-center cursor-pointer';
const pill = 'flex items-center gap-1.5 px-3 py-1 rounded-full border font-semibold';
const formatDate = (date, options) => new Intl.DateTimeFormat('en-GB', options).format(date);
const separator = 'border-t border-slate-800/80 pt-1';
const Info = ({ label, children, className = '', labelClass = '' }) => <div className={`${row} ${className}`}><span className={`${baseLabelClass} ${labelClass}`}>{label}</span>{children}</div>;
const ActionButton = ({ onClick, className, Icon, children }) => <button type="button" onClick={onClick} className={`${action} ${className}`}><Icon className={icon} /><span>{children}</span></button>;
export function Status({ selectedFeature, onClose, map }) {
  const { user } = useContext(UserContext);
  const [name, setName] = useState(''), [isCopied, setIsCopied] = useState(false), [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState(''), [view, setView] = useState('main'), [selectedOption, setSelectedOption] = useState('');
  const [spotStatus, setSpotStatus] = useState(null), [clock, setClock] = useState(Date.now());
  const p = selectedFeature?.properties || {}, { eventDate, date, locality, municipality } = p;
  const [lng, lat] = selectedFeature?.geometry?.coordinates || [26, 64];
  const nLng = Number(lng), nLat = Number(lat), obsId = String(p.id || `FIN-BIO-${nLat.toFixed(5)}-${nLng.toFixed(5)}`);
  const dateTime = useMemo(() => formatDate(new Date()), [selectedFeature]);
  const rawDate = eventDate || date, parsedDate = new Date(rawDate);
  const observationDateTime = !rawDate ? 'Unknown' : Number.isNaN(parsedDate.getTime()) ? String(rawDate) : formatDate(parsedDate);
  const coords = `${nLat.toFixed(6)}° N, ${nLng.toFixed(6)}° E`, placeLabel = locality ? `${locality}${municipality ? `, ${municipality}` : ''}` : '', location = placeLabel || (municipality ? `${municipality}, Finland` : 'Finland');
  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => { void fetchBerryStatuses(user).catch((e) => console.warn('Failed to load berry statuses:', e)); }, [user]);
  const expiresAt = berryStatusExpiresAt(spotStatus), daysRemaining = expiresAt === null ? 0 : Math.max(0, Math.ceil((expiresAt - clock) / 86_400_000));
  const isStatusLocked = !!spotStatus?.statusOption && expiresAt !== null && expiresAt > clock;
  const loadStatus = useCallback(async () => {
    const apply = (status) => { setSpotStatus(status); setSelectedOption(status?.statusOption || ''); };
    const local = readBerryStatuses(user)[obsId] || null;
    if (local) apply(local);
    const userId = userIdForApi(user);
    if (!userId) return;
    try {
      const response = await fetch(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/berry-status/${encodeURIComponent(obsId)}?user_id=${encodeURIComponent(userId)}`);
      const status = response.ok ? (await response.json())?.status : null;
      const statusOption = status?.statusOption || status?.status_option;
      if (statusOption) {
        const normalized = { ...local, ...status, statusOption, observationId: status.observationId || obsId };
        apply(normalized);
        const all = readBerryStatuses(user); all[obsId] = normalized; writeBerryStatuses(user, all);
        window.dispatchEvent(new CustomEvent('berry_status_updated', { detail: normalized }));
      } else if (!local) apply(null);
    } catch (error) {
      if (!local) apply(null);
      console.warn('Failed to load berry status:', error);
    }
  }, [obsId, user]);
  useEffect(() => {
    if (!selectedFeature) return;
    window.dispatchEvent(new Event('blueberry_point_selected'));
    setView('main');
    const berryId = `berry-${p.id || ''}`;
    const saved = readSavedPlaces(user).find((item) => item.locationId === berryId || item.id === berryId);
    setName(saved?.name || placeLabel || (municipality ? `${municipality} Bilberry Spot` : 'Wild Blueberry Observation'));
    setIsCopied(false); setSaveError(''); setIsSaved(Boolean(saved));
    void loadStatus();
  }, [selectedFeature, p.id, loadStatus, user]);
  if (!selectedFeature) return null;
  const copy = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(`${nLat.toFixed(6)}, ${nLng.toFixed(6)}`);
      setIsCopied(true); setTimeout(() => setIsCopied(false), 2000);
    } catch (error) { console.warn('Failed to copy coordinates:', error); }
  };
  const save = async () => {
    const id = `berry-${p.id || Date.now()}`;
    const place = { id, name: name.trim() || `Blueberry Spot (${nLat.toFixed(4)}°N, ${nLng.toFixed(4)}°E)`, coordinates: [lng, lat], zoom: Math.round(map?.getZoom() || 12), savedAt: dateTime, count: 1 };
    try {
      const existing = readSavedPlaces(user), normalizedName = place.name.trim().toLocaleLowerCase();
      if (existing.some((item) => item.id !== id && String(item.name || '').trim().toLocaleLowerCase() === normalizedName)) {
        setSaveError('This name is already used. Please use a different one.'); return;
      }
      if (existing.some((item) => item.id !== id && item.coordinates?.[0] === lng && item.coordinates?.[1] === lat && item.name !== place.name)) {
        setSaveError('This place is already saved. Please use a different one.'); return;
      }
      setSaveError(''); await saveAndSyncPlace(user, place, existing);
      setIsSaved(true); setTimeout(() => setIsSaved(false), 2500);
    } catch (error) {
      console.warn('Failed to save blueberry location:', error);
      setSaveError('Could not save this place to the database. Please try again.');
    } };
  const saveStatus = async () => {
    if (!selectedOption || isStatusLocked) return;
    const now = new Date(), status = { observationId: obsId, statusOption: selectedOption, updatedAt: formatDate(now), savedAt: now.toISOString(), observedDate: observationDateTime, location };
    try { setSpotStatus(await saveBerryStatus(user, status) || status); } catch (error) { console.warn('Failed to save berry status:', error); setSpotStatus(status); }
    setClock(Date.now());
    setView('main');
  };
  const statusDateTime = spotStatus?.savedAt
    ? formatDate(new Date(spotStatus.savedAt), { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    : String(spotStatus?.updatedAt || '').replace(/:\d{2}(?=\s*(?:Z|GMT|[+-]\d{2}:?\d{2})?$)/, '');
  const statusBadge = spotStatus?.statusOption && <span title={statusDateTime} className="whitespace-nowrap text-gray-400 font-mono text-[10px] sm:text-xs">[{statusDateTime}]</span>;
  const details = <div className="grid sm:grid-cols-12 gap-4 items-center">
    <div className="sm:col-span-7 space-y-2.5 min-w-0">
      <Info label="Name"><input value={name} onChange={(e) => { setName(e.target.value); setSaveError(''); }} className={`${value} text-white font-medium focus:outline-none focus:border-purple-500`} /></Info>
      <Info label="Coordinates"><span className={`${value} text-slate-200 select-all`}>{coords}</span></Info>
      <Info label="Date & Time"><span className={`${value} text-slate-300`}>{dateTime}</span></Info>
    </div>
    <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
      <ActionButton onClick={save} Icon={isSaved ? Check : Save} className={`border ${isSaved ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500' : 'bg-purple-600 hover:bg-purple-500 border-purple-500/50'}`}>{isSaved ? 'Saved!' : 'Save'}</ActionButton>
      <ActionButton onClick={() => setView('status')} Icon={Activity} className="bg-amber-200/80 hover:bg-amber-100 border border-amber-300 text-amber-950 hover:text-amber-900 hover:scale-[1.03]">Status</ActionButton>
      <ActionButton onClick={copy} Icon={isCopied ? Check : Copy} className={`border ${isCopied ? 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-500/60 text-emerald-300' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'}`}>{isCopied ? 'Copied!' : 'Copy'}</ActionButton>
      <ActionButton onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${nLat},${nLng}`, '_blank')} Icon={Navigation2} className="bg-blue-600/30 hover:bg-blue-600 border border-blue-500/50 text-blue-300">Direction</ActionButton>
    </div>
  </div>;
  return <div className={`${box} ${view === 'main' ? 'w-[95%] sm:w-150' : 'w-72 sm:w-80'}`}>{view === 'main' ? <>
    <div className="flex items-center justify-between mb-2.5">
      <button type="button" onClick={onClose} className={`${circleBtn} hover:bg-rose-600 shadow-md`} title="Close" aria-label="Close"><X /></button>
      <div className="flex flex-wrap items-center justify-end gap-2">{spotStatus?.statusOption && <span className={`${pill} bg-amber-950/80 border-amber-500/40 text-amber-300`}><b className="capitalize">{spotStatus.statusOption}</b>{statusBadge}</span>}<span
          className={`${pill} bg-purple-950/80 border-purple-500/40 text-purple-300`}><Sparkles />Blueberry Observation</span></div>
    </div>{details}{saveError && <p role="alert" className="mt-2 text-center text-rose-300">{saveError}</p>}
  </> : <div className="space-y-2">
    <div className="flex items-center gap-2 border-b border-slate-800 pb-1"><button type="button" onClick={() => setView('main')} className={`${circleBtn} hover:text-red-400`}><ArrowLeft /></button><h3 className="text-sm font-bold text-white flex items-center gap-1.5"><Activity />Observation Status</h3></div>
    <div className="bg-slate-950/80 px-1 py-2 rounded-xl border border-slate-800 space-y-1.5">
      <Info label="Observed Date:" labelClass="w-20"><span className="flex-1 font-mono text-slate-200 truncate">{observationDateTime}</span></Info>
      <Info label="Location:" labelClass="w-20" className={separator}><span className="flex-1 text-slate-200 truncate">{location}</span></Info>
      {spotStatus?.statusOption && <Info label="Current Status:" labelClass="w-20" className={separator}><span className="flex-1 text-right"><b className="text-amber-300 capitalize">{spotStatus.statusOption}</b> {statusBadge}</span></Info>}
    </div>
    {isStatusLocked ? <div className="rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-center font-semibold text-amber-200">Status changes are restricted for {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'}.</div> : <>
      <div><span className="mb-2 block font-semibold text-slate-300">Choose option</span><div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((option) => <button type="button" key={option.value} onClick={() => setSelectedOption(option.value)} aria-label={option.label} aria-pressed={selectedOption === option.value} className="flex flex-col items-center gap-1.5 text-center text-[10px] leading-tight text-slate-300">
          <span className={`flex h-6 w-6 items-center justify-center rounded-full ${option.color} ${selectedOption === option.value ? `ring-2 ring-offset-2 ring-offset-slate-900 ${option.ring}` : ''}`}><span className={`h-1.5 w-1.5 rounded-full ${selectedOption === option.value ? 'bg-black' : 'bg-transparent'}`} /></span><span>{option.label}</span>
        </button>)}
      </div></div>
      <button type="button" onClick={saveStatus} disabled={!selectedOption} className="w-fit py-1 px-3 rounded-lg bg-linear-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 hover:scale-[1.03] border border-amber-300 text-slate-950 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"><Check
          className={icon} />Save and update</button>
    </>}
  </div>}
</div>;
}
