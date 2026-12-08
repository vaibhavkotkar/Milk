const STORAGE_KEY_RECORDS = 'dairyflow_milk_records_v1';
const STORAGE_KEY_URL = 'dairyflow_gsheet_webapp_url_v1';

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

function normalizeShift(shift) {
  const s = String(shift || '').trim().toLowerCase();
  if (s === 'morning') return 'Morning';
  if (s === 'evening') return 'Evening';
  return '';
}

function normalizeRecord(r) {
  return {
    id: String(r.id || crypto.randomUUID()),
    date: String(r.date || '').slice(0, 10),
    shift: normalizeShift(r.shift),
    litre: Number(parseFloat(r.litre).toFixed(2)),
    fat: Number(parseFloat(r.fat).toFixed(2)),
    createdAt: r.createdAt || new Date().toISOString(),
  };
}

export async function fetchMilkRecords() {
  const url = getSheetWebAppUrl();
  if (!url) {
    return {
      source: 'local',
      records: getLocalRecords().map(normalizeRecord),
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

  const records = (data.records || []).map(normalizeRecord);
  return { source: 'gsheet', records };
}

export async function addMilkRecord({ date, shift, litre, fat }) {
  const newRecord = normalizeRecord({
    id: crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}`,
    date,
    shift: shift || 'Morning',
    litre,
    fat,
    createdAt: new Date().toISOString(),
  });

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

  return {
    source: 'gsheet',
    record: normalizeRecord({
      ...newRecord,
      ...(data.record || {}),
      shift: (data.record && data.record.shift) || newRecord.shift,
    }),
  };
}

export async function updateMilkRecordShift(id, shift) {
  const cleanShift = normalizeShift(shift);
  if (!cleanShift) {
    throw new Error('Shift must be Morning or Evening.');
  }

  const url = getSheetWebAppUrl();
  if (!url) {
    const current = getLocalRecords();
    const updated = current.map((r) =>
      r.id === id ? { ...r, shift: cleanShift } : r
    );
    saveLocalRecords(updated);
    return { source: 'local', id, shift: cleanShift };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'update', id, shift: cleanShift }),
  });

  if (!res.ok) {
    throw new Error(`Google Sheet update failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    if (String(data.error || '').toLowerCase().includes('action')) {
      throw new Error(
        'Please update Code.gs in your Google Sheet (Extensions → Apps Script) and redeploy a New version to save Delivery Shift updates.'
      );
    }
    throw new Error(data.error || 'Failed to update Delivery Shift in Google Sheet');
  }

  return { source: 'gsheet', id, shift: cleanShift };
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

