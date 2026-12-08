const STORAGE_KEY_RECORDS = 'dairyflow_milk_records_v1';
const STORAGE_KEY_URL = 'dairyflow_gsheet_webapp_url_v1';
const STORAGE_KEY_SHIFT_CACHE = 'dairyflow_shift_cache_v1';
const STORAGE_KEY_GSHEET_CACHE = 'dairyflow_gsheet_cache_v1';

const DEFAULT_ENV_URL = import.meta.env.VITE_GSHEET_WEBAPP_URL || '';
export const DEFAULT_SPREADSHEET_URL =
  import.meta.env.VITE_GSHEET_SPREADSHEET_URL ||
  'https://docs.google.com/spreadsheets/d/1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY/edit?gid=0#gid=0';

export function extractSpreadsheetId(sheetUrl = DEFAULT_SPREADSHEET_URL) {
  const match = String(sheetUrl).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : '1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY';
}

export function getSheetWebAppUrl() {
  const saved = localStorage.getItem(STORAGE_KEY_URL);
  return (saved !== null ? saved : DEFAULT_ENV_URL).trim();
}

export function setSheetWebAppUrl(url) {
  const clean = (url || '').trim();
  if (clean) {
    localStorage.setItem(STORAGE_KEY_URL, clean);
  } else {
    localStorage.removeItem(STORAGE_KEY_URL);
  }
}

export function getLocalRecords() {
  const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Purge any legacy auto-seeded demo records so only user-entered records remain
    const cleaned = parsed.filter((r) => r && !String(r.id || '').startsWith('demo-'));
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveLocalRecords(records) {
  localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
}

export function clearLocalRecords() {
  localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify([]));
}

function getShiftCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHIFT_CACHE);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function cacheRecordShift(id, shift) {
  if (!id || !shift) return;
  const cache = getShiftCache();
  cache[id] = shift;
  localStorage.setItem(STORAGE_KEY_SHIFT_CACHE, JSON.stringify(cache));
}

function normalizeShift(shift) {
  const s = String(shift || '').trim().toLowerCase();
  if (s === 'morning') return 'Morning';
  if (s === 'evening') return 'Evening';
  return '';
}

function inferShiftFromCreatedAt(createdAt) {
  if (!createdAt) return '';
  const dt = new Date(createdAt);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.getHours() < 14 ? 'Morning' : 'Evening';
}

function normalizeFat(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = parseFloat(val);
  if (Number.isNaN(num) || num <= 0) return null;
  return Number(num.toFixed(2));
}

function normalizeRecord(r, shiftCache = getShiftCache()) {
  const id = String(r.id || crypto.randomUUID());
  const resolvedShift =
    normalizeShift(r.shift) ||
    normalizeShift(shiftCache[id]) ||
    inferShiftFromCreatedAt(r.createdAt);

  return {
    id,
    date: String(r.date || '').slice(0, 10),
    shift: resolvedShift,
    litre: Number(parseFloat(r.litre).toFixed(2)),
    fat: normalizeFat(r.fat),
    createdAt: r.createdAt || new Date().toISOString(),
  };
}

export function getCachedSheetRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_GSHEET_CACHE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const shiftCache = getShiftCache();
    return parsed.map((r) => normalizeRecord(r, shiftCache));
  } catch {
    return [];
  }
}

export function saveCachedSheetRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY_GSHEET_CACHE, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function buildRecord({ id, date, shift, litre, fat, createdAt }) {
  const selectedShift = normalizeShift(shift) || 'Morning';
  const rec = normalizeRecord({
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    date,
    shift: selectedShift,
    litre,
    fat,
    createdAt: createdAt || new Date().toISOString(),
  });
  cacheRecordShift(rec.id, selectedShift);
  return rec;
}

export async function fetchMilkRecords() {
  const shiftCache = getShiftCache();
  const url = getSheetWebAppUrl();
  if (!url) {
    return {
      source: 'local',
      records: getLocalRecords().map((r) => normalizeRecord(r, shiftCache)),
    };
  }

  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Google Sheet request failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Failed to read records from Google Sheet');
  }

  const records = (data.records || []).map((r) => normalizeRecord(r, shiftCache));
  saveCachedSheetRecords(records);
  return { source: 'gsheet', records };
}

export async function addMilkRecord(input) {
  const newRecord = input?.id ? normalizeRecord(input) : buildRecord(input);
  const selectedShift = newRecord.shift || 'Morning';

  cacheRecordShift(newRecord.id, selectedShift);

  const url = getSheetWebAppUrl();
  if (!url) {
    const current = getLocalRecords();
    const updated = [...current, newRecord];
    saveLocalRecords(updated);
    return { source: 'local', record: newRecord };
  }

  // text/plain avoids CORS preflight OPTIONS in Google Apps Script Web Apps
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'add', record: newRecord }),
  });

  if (!res.ok) {
    throw new Error(`Google Sheet save failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Google Sheet rejected the record');
  }

  const savedRecord = normalizeRecord({
    ...newRecord,
    ...(data.record || {}),
    shift: (data.record && data.record.shift) || selectedShift,
  });
  cacheRecordShift(savedRecord.id, savedRecord.shift);

  return {
    source: 'gsheet',
    record: savedRecord,
  };
}

export async function updateMilkRecord(id, { date, shift, litre, fat }) {
  const selectedShift = normalizeShift(shift) || 'Morning';
  const normalizedFat = normalizeFat(fat);
  const normalizedLitre = Number(parseFloat(litre).toFixed(2));
  const cleanDate = String(date || '').slice(0, 10);

  cacheRecordShift(id, selectedShift);

  const url = getSheetWebAppUrl();
  if (!url) {
    const current = getLocalRecords();
    let updatedItem = null;
    const nextList = current.map((r) => {
      if (r.id !== id) return r;
      updatedItem = normalizeRecord({
        ...r,
        date: cleanDate,
        shift: selectedShift,
        litre: normalizedLitre,
        fat: normalizedFat,
      });
      return updatedItem;
    });
    saveLocalRecords(nextList);
    if (!updatedItem) {
      throw new Error('Record not found.');
    }
    return { source: 'local', record: updatedItem };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'update',
      record: {
        id,
        date: cleanDate,
        shift: selectedShift,
        litre: normalizedLitre,
        fat: normalizedFat,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Google Sheet update failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    if (String(data.error || '').toLowerCase().includes('action')) {
      throw new Error(
        'Please update Code.gs in your Google Sheet (Extensions → Apps Script) and deploy a New version to edit records in G-Sheet.'
      );
    }
    throw new Error(data.error || 'Failed to update record in Google Sheet');
  }

  const savedRecord = normalizeRecord({
    id,
    date: cleanDate,
    litre: normalizedLitre,
    fat: normalizedFat,
    shift: selectedShift,
    ...(data.record || {}),
    shift: (data.record && data.record.shift) || selectedShift,
  });
  cacheRecordShift(savedRecord.id, savedRecord.shift);

  return { source: 'gsheet', record: savedRecord };
}

export async function deleteMilkRecord(id) {
  const url = getSheetWebAppUrl();
  if (!url) {
    const current = getLocalRecords();
    const updated = current.filter((r) => r.id !== id);
    saveLocalRecords(updated);
    return { source: 'local', deletedId: id };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'delete', id }),
  });

  if (!res.ok) {
    throw new Error(`Google Sheet delete failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Failed to delete record from Google Sheet');
  }

  return { source: 'gsheet', deletedId: id };
}

export async function testSheetConnection(url) {
  const clean = (url || '').trim();
  if (!clean) {
    throw new Error('Please enter a valid Google Apps Script Web App URL.');
  }
  if (clean.includes('docs.google.com/spreadsheets')) {
    throw new Error(
      'That is the Google Sheet edit link. Please deploy the Apps Script inside that sheet (Extensions → Apps Script → Deploy → Web app) and paste the resulting https://script.google.com/macros/s/.../exec URL here.'
    );
  }
  const res = await fetch(clean, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Could not reach Web App URL.`);
  }
  const data = await res.json();
  if (!data.ok || !Array.isArray(data.records)) {
    throw new Error(data.error || 'Unexpected response format from Google Apps Script.');
  }
  return data.records.length;
}

export async function pushLocalRecordsToSheet(url) {
  const local = getLocalRecords();
  if (local.length === 0) return 0;

  const res = await fetch(url.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'bulkAdd', records: local }),
  });

  if (!res.ok) {
    throw new Error(`Bulk sync failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Bulk sync rejected by Google Sheet');
  }
  return data.count || local.length;
}

