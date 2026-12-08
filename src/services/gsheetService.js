const STORAGE_KEY_RECORDS = 'dairyflow_milk_records_v1';
const STORAGE_KEY_URL = 'dairyflow_gsheet_webapp_url_v1';
const STORAGE_KEY_SEEDED = 'dairyflow_demo_seeded_v1';

const DEFAULT_ENV_URL = import.meta.env.VITE_GSHEET_WEBAPP_URL || '';
export const DEFAULT_SPREADSHEET_URL =
  import.meta.env.VITE_GSHEET_SPREADSHEET_URL ||
  'https://docs.google.com/spreadsheets/d/1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY/edit?gid=0#gid=0';

export function extractSpreadsheetId(sheetUrl = DEFAULT_SPREADSHEET_URL) {
  const match = String(sheetUrl).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : '1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY';
}

function generateDemoRecords() {
  // Multi-month sample records relative to current date so Monthly Bar Chart is immediately rich
  const now = new Date();
  const samples = [];
  const samplePattern = [
    { offsetDays: 45, shift: 'Morning', litre: 14.5, fat: 4.4 },
    { offsetDays: 42, shift: 'Evening', litre: 15.2, fat: 4.6 },
    { offsetDays: 38, shift: 'Morning', litre: 16.0, fat: 4.5 },
    { offsetDays: 34, shift: 'Evening', litre: 14.8, fat: 4.7 },
    { offsetDays: 28, shift: 'Morning', litre: 17.25, fat: 4.8 },
    { offsetDays: 22, shift: 'Evening', litre: 16.5, fat: 4.5 },
    { offsetDays: 16, shift: 'Morning', litre: 18.0, fat: 4.6 },
    { offsetDays: 10, shift: 'Evening', litre: 15.75, fat: 4.4 },
    { offsetDays: 4, shift: 'Morning', litre: 17.5, fat: 4.7 },
    { offsetDays: 2, shift: 'Evening', litre: 16.25, fat: 4.6 },
    { offsetDays: 1, shift: 'Morning', litre: 18.4, fat: 4.8 },
  ];

  samplePattern.forEach((item, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() - item.offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    samples.push({
      id: `demo-${idx + 1}`,
      date: `${yyyy}-${mm}-${dd}`,
      shift: item.shift,
      litre: item.litre,
      fat: item.fat,
      createdAt: d.toISOString(),
    });
  });

  return samples;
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
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  if (!localStorage.getItem(STORAGE_KEY_SEEDED)) {
    const demo = generateDemoRecords();
    localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(demo));
    localStorage.setItem(STORAGE_KEY_SEEDED, '1');
    return demo;
  }
  return [];
}

function saveLocalRecords(records) {
  localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
}

export function clearLocalRecords() {
  localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEY_SEEDED, '1');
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
    record: normalizeRecord(data.record || newRecord),
  };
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

