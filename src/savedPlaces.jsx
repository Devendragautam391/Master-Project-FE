const STORAGE_PREFIX = 'user_saved_places:';
const BERRY_STATUS_STORAGE_PREFIX = 'user_berry_statuses:';
const LEGACY_BERRY_STATUS_KEY = 'blueberry_observation_statuses';
const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const storageKey = (prefix, user) => {
  const id = userIdForApi(user);
  return id ? `${prefix}${encodeURIComponent(id.trim().toLocaleLowerCase())}` : null;
};
const readStorage = (key, fallback, isValid) => {
  if (!key) return fallback;
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || 'null');
    return isValid(parsed) ? parsed : fallback;
  } catch { return fallback; } };
const writeStorage = (key, value) => { if (!key) return false; localStorage.setItem(key, JSON.stringify(value)); return true; };
const requestJson = async (url, errorMessage, options) => {
  const response = await fetch(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}${url}`, options);
  if (!response.ok) throw new Error(errorMessage);
  return response.json();
};
const postJson = (url, body, errorMessage) => requestJson(url, errorMessage, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export const userIdForApi = (user) => {
  const id = user?.id ?? user?._id ?? user?.user_id ?? user?.email;
  return id == null || String(id).trim() === '' ? null : String(id);
};
export const savedPlacesStorageKey = (user) => storageKey(STORAGE_PREFIX, user);
export const berryStatusStorageKey = (user) => storageKey(BERRY_STATUS_STORAGE_PREFIX, user);
export const readSavedPlaces = (user) => readStorage(savedPlacesStorageKey(user), [], Array.isArray);
export const writeSavedPlaces = (user, places) => writeStorage(savedPlacesStorageKey(user), places);
export const readBerryStatuses = (user) => /** @type {Record<string, { statusOption?: string, savedAt?: string, updatedAt?: string }>} */ (readStorage(berryStatusStorageKey(user), {}, isPlainObject));
export const writeBerryStatuses = (user, statuses) => writeStorage(berryStatusStorageKey(user), statuses || {});
export const mapSavedPlace = (place) => ({ ...place, id: String(place.favorite_id ?? place.id ?? place.location_id), locationId: String(place.location_id ?? place.locationId ?? place.id), savedAt: place.created_at ?? place.savedAt });
export async function fetchSavedPlaces(user) {
  const userId = userIdForApi(user); if (!userId) return readSavedPlaces(user);
  const { data } = await requestJson(`/api/favourites?user_id=${encodeURIComponent(userId)}`, 'Could not load saved places');
  const places = (Array.isArray(data) ? data : []).map(mapSavedPlace); writeSavedPlaces(user, places); return places;
}
export async function savePlace(user, place) {
  const userId = userIdForApi(user); if (!userId) throw new Error('Sign in to save places');
  const locationId = String(place.locationId ?? place.id);
  const result = await postJson('/api/favourites', { user_id: userId, location_id: locationId, name: place.name, coordinates: place.coordinates, zoom: place.zoom }, 'Could not save place to the database');
  return mapSavedPlace(result.data ?? { ...place, location_id: locationId });
}
export async function saveAndSyncPlace(user, place, existingPlaces) {
  const saved = await savePlace(user, place);
  writeSavedPlaces(user, [saved, ...existingPlaces.filter((item) => item.locationId !== saved.locationId)]);
  window.dispatchEvent(new Event('saved_places_updated')); return saved;
}
export async function deleteSavedPlace(user, place) {
  const userId = userIdForApi(user); if (!userId) throw new Error('Sign in to delete places');
  const response = await fetch(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/favourites/${encodeURIComponent(place.id)}?user_id=${encodeURIComponent(userId)}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) throw new Error('Could not delete place from the database');
}
const normalizeStatus = (status) => {
  const observationId = String(status?.observationId ?? status?.observation_id ?? '');
  return observationId ? { observationId, statusOption: status?.statusOption ?? status?.status_option ?? '', updatedAt: status?.updatedAt ?? status?.updated_at ?? '', observedDate: status?.observedDate ?? status?.observed_date ?? '', location: status?.location ?? '', savedAt: status?.savedAt ?? status?.saved_at ?? '' } : null;
};
export function berryStatusExpiresAt(status) {
  const { savedAt, updatedAt = '' } = status || {}, savedTimestamp = new Date(savedAt).getTime();
  if (savedAt && Number.isFinite(savedTimestamp)) return savedTimestamp + 7 * 86_400_000;
  const raw = String(updatedAt || ''), match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  const timestamp = match ? new Date(+match[3], +match[2] - 1, +match[1], +(match[4] || 0), +(match[5] || 0), +(match[6] || 0)).getTime() : new Date(raw).getTime();
  return Number.isFinite(timestamp) ? timestamp + 7 * 86_400_000 : null;
}
export async function fetchBerryStatuses(user) {
  const cached = readBerryStatuses(user), seeded = Object.keys(cached).length === 0 ? readStorage(LEGACY_BERRY_STATUS_KEY, {}, isPlainObject) : cached;
  const userId = userIdForApi(user);
  const data = userId ? (await requestJson(`/api/berry-status?user_id=${encodeURIComponent(userId)}`, 'Could not load berry statuses')).data : [];
  const remote = (Array.isArray(data) ? data : []).reduce((all, item) => {
    const status = normalizeStatus(item); if (status && !all[status.observationId]) all[status.observationId] = status;
    return all;
  }, {});
  const merged = { ...seeded, ...remote };
  writeBerryStatuses(user, merged); window.dispatchEvent(new Event('berry_status_updated'));
  return merged;
}
export async function saveBerryStatus(user, status) {
  const normalized = normalizeStatus(status);
  if (!normalized) return null;
  const statuses = readBerryStatuses(user); statuses[normalized.observationId] = normalized; writeBerryStatuses(user, statuses);
  window.dispatchEvent(new CustomEvent('berry_status_updated', { detail: normalized }));
  const userId = userIdForApi(user); if (!userId) return normalized;
  const result = await postJson('/api/berry-status', { user_id: userId, ...normalized }, 'Could not save berry status');
  return normalizeStatus(result.status) || normalized;
}
