const STORAGE_PREFIX = 'econplay_';

export function normalizeText(value) {
  return typeof value === 'string' ? value.normalize('NFC') : value;
}

export function normalizeData(value) {
  if (typeof value === 'string') return value.normalize('NFC');
  if (Array.isArray(value)) return value.map(normalizeData);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [normalizeText(key), normalizeData(item)]));
  }
  return value;
}

export function hasData(key) {
  return localStorage.getItem(`${STORAGE_PREFIX}${key}`) !== null;
}

export function getData(key, fallback = []) {
  try {
    const stored = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return normalizeData(stored ? JSON.parse(stored) : fallback);
  } catch (error) {
    console.error(`Unable to read ${key}`, error);
    return fallback;
  }
}

export function saveData(key, value) {
  localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(normalizeData(value)));
}

export function updateRecord(key, record) {
  const records = getData(key, []);
  const normalizedRecord = normalizeData(record);
  const index = records.findIndex(item => item.id === normalizedRecord.id);
  if (index === -1) records.push(normalizedRecord);
  else records[index] = normalizedRecord;
  saveData(key, records);
  return normalizedRecord;
}

export function deleteRecord(key, id) {
  const remaining = getData(key, []).filter(item => item.id !== id);
  saveData(key, remaining);
  return remaining;
}

export function createId(items) {
  return items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}
