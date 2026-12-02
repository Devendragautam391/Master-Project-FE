import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';

export default function SearchLocation({ map }) {
  const [places, setPlaces] = useState([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}finnishPlaces.json`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error(`Unable to load Finnish places (${response.status})`);
          return response.json();
        })
        .then((data) => {
          if (!Array.isArray(data)) throw new Error('Finnish places data must be an array');
          setPlaces(data.filter((place) => typeof place.name === 'string' && Number.isFinite(place.lat) && Number.isFinite(place.lng)));
        })
        .catch((error) => {
          if (error.name !== 'AbortError') console.warn('Failed to load Finnish places:', error);
        });
    return () => controller.abort();
  }, []);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const firstQueryWord = normalizedQuery.split(/[^\p{L}\p{N}]+/u).filter(Boolean)[0] || '';
  const suggestions = useMemo(() => {
    if (!firstQueryWord) return [];
    return places.filter((city) => {
      const cityWords = city.name.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      return cityWords[0]?.startsWith(firstQueryWord);
    });
  }, [firstQueryWord, places]);
  const goToCity = (city) => {
    if (!city) return;
    setQuery(city.name);
    setMessage('');
    setShowSuggestions(false);
    if (!map) return;
    map.setMaxBounds(null);
    map.stop();
    map.jumpTo({ center: [city.lng, city.lat], zoom: 15 });
  };
  const search = (event) => {
    event.preventDefault();
    setShowSuggestions(false);
    event.currentTarget.querySelector('input')?.blur();
    if (!normalizedQuery) return;
    const city = places.find((item) => item.name.toLocaleLowerCase() === normalizedQuery)
        || suggestions[0];
    if (city) goToCity(city);
    else setMessage('Not Found');
  };

  return <div className="relative z-30 ml-8 w-48 shrink-0 sm:ml-12 sm:w-80">
    <form onSubmit={search} className="location-search-form relative flex h-8 items-center gap-1 rounded-xl border border-slate-400 bg-linear-to-br from-slate-700 to-slate-600 px-2 shadow-[0_5px_18px_rgba(2,6,23,.35),inset_0_1px_rgba(255,255,255,.12)]">
      <input type="text" value={query} onChange={(event) => { setQuery(event.target.value); setMessage(''); setShowSuggestions(true); }} onKeyDown={(event) => { if (event.key === 'Enter') setShowSuggestions(false); }} onFocus={() => { if (query.trim()) setShowSuggestions(true); }} placeholder="Search a Finnish place" aria-label="Search a Finnish place" className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-xs text-slate-100 outline-none placeholder:text-slate-400 sm:text-sm" />
      {message && <span role="status" title={message} className="absolute right-8 top-1/2 max-w-[55%] -translate-y-1/2 truncate bg-slate-700 px-1 text-[10px] text-red-300 sm:text-xs">{message}</span>}
      <button type="button" onClick={() => { setQuery(''); setMessage(''); setShowSuggestions(false); }} aria-label="Clear search" className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center text-orange-300 hover:text-orange-200"><X className="h-4 w-4" /></button>
    </form>
    {showSuggestions && suggestions.length > 0 && <ul className="absolute left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-600 bg-slate-900/95 p-1 shadow-xl">
      {suggestions.map((city) => <li key={city.name}><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => goToCity(city)} className="w-full rounded-md px-3 py-2 text-left text-xs text-slate-100 hover:bg-slate-700 sm:text-sm">{city.name}</button></li>)}
    </ul>}
  </div>;
}
