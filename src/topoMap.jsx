export const NLS_TOPOGRAPHIC_TILE_URL = `${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/maps/topographic/{z}/{y}/{x}.png`;
export function getTopographicStyle() {
  return {
    version: 8,
    sources: {
      'nls-topographic-source': {
        type: 'raster',
        tiles: [NLS_TOPOGRAPHIC_TILE_URL],
        tileSize: 256,
        maxzoom: 18,
        attribution:
          '&copy; <a href="https://www.maanmittauslaitos.fi/en" target="_blank" rel="noreferrer">National Land Survey of Finland (NLS Maastokartta)</a>',
      } },
    layers: [ {
        id: 'topographic-layer',
        type: 'raster',
        source: 'nls-topographic-source',
      } ],
  } }
export default function TopoMap({ isChecked, onChange }) {
  return (
    <label className="weather-control map-toggle flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white transition">
      <input
        type="checkbox"
        checked={isChecked}
        onChange={onChange}
        className="w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer"/>
      <span>Topographic Map</span>
    </label>
  ) }
