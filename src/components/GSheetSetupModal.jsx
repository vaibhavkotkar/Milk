import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Unplug,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  DEFAULT_SPREADSHEET_URL,
  extractSpreadsheetId,
  getSheetWebAppUrl,
  setSheetWebAppUrl,
  testSheetConnection,
  pushLocalRecordsToSheet,
  clearLocalRecords,
  getLocalRecords,
} from '../services/gsheetService';

const SPREADSHEET_ID = extractSpreadsheetId(DEFAULT_SPREADSHEET_URL);

const APPS_SCRIPT_SNIPPET = `const SPREADSHEET_ID = '${SPREADSHEET_ID}';
const SHEET_NAME = 'MilkRecords';

function getOrCreateSheet() {
  const ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['id', 'date', 'litre', 'fat', 'createdAt', 'shift']);
    sheet.getRange(1, 1, 1, 6).setFontWeight('bold');
  } else if (!sheet.getRange(1, 6).getValue()) {
    sheet.getRange(1, 6).setValue('shift').setFontWeight('bold');
  }
  return sheet;
}

function formatDateCell(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  const str = String(val || '').trim();
  return /^\\d{4}-\\d{2}-\\d{2}/.test(str) ? str.slice(0, 10) : str;
}

function doGet() {
  const sheet = getOrCreateSheet();
  const values = sheet.getDataRange().getValues();
  const records = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r[1] && !r[2]) continue;
    records.push({
      id: String(r[0] || 'row-' + (i + 1)),
      date: formatDateCell(r[1]),
      litre: Number(r[2]) || 0,
      fat: Number(r[3]) || 0,
      createdAt: r[4] ? String(r[4]) : '',
      shift: r[5] ? String(r[5]).trim() : '',
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, records }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents || '{}');
  const action = payload.action || 'add';
  const sheet = getOrCreateSheet();

  if (action === 'add') {
    const rec = payload.record || payload;
    const id = rec.id || Utilities.getUuid();
    const date = String(rec.date || '').slice(0, 10);
    const litre = parseFloat(rec.litre);
    const fat = parseFloat(rec.fat);
    const createdAt = rec.createdAt || new Date().toISOString();
    const shift = String(rec.shift || 'Morning').trim();
    sheet.appendRow([id, date, litre, fat, createdAt, shift]);
    const lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(date);
    return ContentService.createTextOutput(JSON.stringify({ ok: true, record: { id, date, litre, fat, createdAt, shift } }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'bulkAdd') {
    const items = Array.isArray(payload.records) ? payload.records : [];
    items.forEach((rec) => {
      const id = rec.id || Utilities.getUuid();
      const date = String(rec.date || '').slice(0, 10);
      const shift = String(rec.shift || '').trim();
      sheet.appendRow([id, date, parseFloat(rec.litre), parseFloat(rec.fat), rec.createdAt || new Date().toISOString(), shift]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(date);
    });
    return ContentService.createTextOutput(JSON.stringify({ ok: true, count: items.length }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'update') {
    const idToUpdate = String(payload.id || '');
    const newShift = String(payload.shift || '').trim();
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === idToUpdate) {
        sheet.getRange(i + 1, 6).setValue(newShift);
        return ContentService.createTextOutput(JSON.stringify({ ok: true, id: idToUpdate, shift: newShift }))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }
  }

  if (action === 'delete') {
    const values = sheet.getDataRange().getValues();
    for (let i = values.length - 1; i >= 1; i--) {
      if (String(values[i][0]) === String(payload.id || '')) {
        sheet.deleteRow(i + 1);
        return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
      }
    }
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unsupported action' }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export default function GSheetSetupModal({
  isOpen,
  onClose,
  onConnected,
  onRefreshData,
}) {
  const [urlInput, setUrlInput] = useState(() => getSheetWebAppUrl());
  const [copied, setCopied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [status, setStatus] = useState(null);

  if (!isOpen) return null;

  const localCount = getLocalRecords().length;
  const currentlyConnected = Boolean(getSheetWebAppUrl());

  function handleCopy() {
    navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleConnect(e) {
    e.preventDefault();
    setStatus(null);
    setTesting(true);
    try {
      const count = await testSheetConnection(urlInput);
      setSheetWebAppUrl(urlInput);
      setStatus({
        type: 'success',
        text: `Connected! Found ${count} existing record(s) in your Google Sheet.`,
      });
      await onConnected();
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setTesting(false);
    }
  }

  async function handlePushLocal() {
    if (!urlInput.trim()) return;
    setPushing(true);
    setStatus(null);
    try {
      const pushed = await pushLocalRecordsToSheet(urlInput);
      setStatus({
        type: 'success',
        text: `Uploaded ${pushed} local record(s) into your Google Sheet.`,
      });
      await onRefreshData();
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setPushing(false);
    }
  }

  async function handleDisconnect() {
    setSheetWebAppUrl('');
    setUrlInput('');
    setStatus({ type: 'success', text: 'Switched back to Local Browser Mode.' });
    await onConnected();
  }

  async function handleClearDemo() {
    if (!window.confirm('Clear all locally stored records?')) return;
    clearLocalRecords();
    setStatus({ type: 'success', text: 'Local records cleared.' });
    await onRefreshData();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Google Sheet Setup">
      <div className="modal-panel">
        <div className="modal-header">
          <h3 className="modal-title">Connect Google Sheet (G-Sheet)</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <ol className="steps-list">
          <li>
            Open your linked{' '}
            <a
              href={DEFAULT_SPREADSHEET_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--primary)', fontWeight: 600 }}
            >
              Google Sheet <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
            </a>{' '}
            and click <strong>Extensions &rarr; Apps Script</strong>.
          </li>
          <li>
            Replace the code with the script below (also saved in{' '}
            <code>google-apps-script/Code.gs</code>).
          </li>
          <li>
            Click <strong>Deploy &rarr; New deployment &rarr; Web app</strong>, set{' '}
            <strong>Execute as: Me</strong> and <strong>Who has access: Anyone</strong>.
          </li>
          <li>Copy the Web App URL and paste it below.</li>
        </ol>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Apps Script (Code.gs)
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            {copied ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
            <span>{copied ? 'Copied!' : 'Copy Script'}</span>
          </button>
        </div>
        <pre className="code-block">{APPS_SCRIPT_SNIPPET}</pre>

        <form onSubmit={handleConnect} style={{ marginTop: '1rem' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="gsheet-url">
              Google Apps Script Web App URL
            </label>
            <input
              id="gsheet-url"
              type="url"
              className="input-control"
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              required
            />
          </div>

          {status && (
            <div
              className={`alert ${status.type === 'success' ? 'alert-success' : 'alert-error'}`}
              style={{ marginTop: '0.85rem' }}
            >
              {status.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
              <span>{status.text}</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" disabled={testing}>
              {testing ? 'Testing Connection...' : 'Test & Connect G-Sheet'}
            </button>

            {currentlyConnected && localCount > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={pushing}
                onClick={handlePushLocal}
              >
                <UploadCloud size={16} />
                <span>{pushing ? 'Uploading...' : `Push ${localCount} Local Records`}</span>
              </button>
            )}

            {currentlyConnected ? (
              <button type="button" className="btn btn-secondary" onClick={handleDisconnect}>
                <Unplug size={16} />
                <span>Disconnect</span>
              </button>
            ) : (
              localCount > 0 && (
                <button type="button" className="btn btn-secondary" onClick={handleClearDemo}>
                  <Trash2 size={16} />
                  <span>Clear Local Records</span>
                </button>
              )
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

