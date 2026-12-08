/**
 * Google Apps Script for DairyFlow — Daily Milk Delivery Dashboard
 * Connected Spreadsheet ID: 1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY
 *
 * Setup Instructions:
 * 1. Open your Google Sheet:
 *    https://docs.google.com/spreadsheets/d/1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY/edit?gid=0#gid=0
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any existing code in Code.gs and paste this entire script.
 * 4. Click Deploy -> New deployment (or Deploy -> Manage deployments -> Edit -> New version).
 * 5. Select type: "Web app".
 * 6. Execute as: "Me".
 * 7. Who has access: "Anyone".
 * 8. Click Deploy, authorize permissions, and copy the Web App URL (ends with /exec).
 * 9. Paste that Web App URL into the DairyFlow "Connect G-Sheet" modal (or VITE_GSHEET_WEBAPP_URL in .env).
 */

const SPREADSHEET_ID = '1pvLVjSaDPPhUHw5Fu0oTk8JC9DUOE8-KwZgYwoaK4tY';
const SHEET_NAME = 'MilkRecords';

function getOrCreateSheet() {
  const ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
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
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

function doGet() {
  try {
    const sheet = getOrCreateSheet();
    const values = sheet.getDataRange().getValues();
    const records = [];

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (!row[1] && !row[2]) continue;
      const rawFat = row[3];
      const hasFat = rawFat !== '' && rawFat !== null && rawFat !== undefined && !isNaN(Number(rawFat));
      records.push({
        id: String(row[0] || 'row-' + (i + 1)),
        date: formatDateCell(row[1]),
        litre: Number(row[2]) || 0,
        fat: hasFat ? Number(rawFat) : null,
        createdAt: row[4] ? String(row[4]) : '',
        shift: row[5] ? String(row[5]).trim() : '',
      });
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, records })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || '{}');
    const action = payload.action || 'add';
    const sheet = getOrCreateSheet();

    if (action === 'add') {
      const record = payload.record || payload;
      const id = record.id || Utilities.getUuid();
      const date = String(record.date || '').slice(0, 10);
      const litre = parseFloat(record.litre);
      const hasFat = record.fat !== '' && record.fat !== null && record.fat !== undefined && !isNaN(parseFloat(record.fat));
      const fat = hasFat ? parseFloat(record.fat) : null;
      const createdAt = record.createdAt || new Date().toISOString();
      const shift = String(record.shift || 'Morning').trim();

      if (!date || isNaN(litre)) {
        throw new Error('Invalid record: date and litre are required.');
      }

      sheet.appendRow([id, date, litre, fat === null ? '' : fat, createdAt, shift]);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(date);

      return ContentService.createTextOutput(
        JSON.stringify({
          ok: true,
          record: { id, date, litre, fat, createdAt, shift },
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'bulkAdd') {
      const items = Array.isArray(payload.records) ? payload.records : [];
      const added = [];
      items.forEach((item) => {
        const id = item.id || Utilities.getUuid();
        const date = String(item.date || '').slice(0, 10);
        const litre = parseFloat(item.litre);
        const hasFat = item.fat !== '' && item.fat !== null && item.fat !== undefined && !isNaN(parseFloat(item.fat));
        const fat = hasFat ? parseFloat(item.fat) : null;
        const createdAt = item.createdAt || new Date().toISOString();
        const shift = String(item.shift || '').trim();
        if (date && !isNaN(litre)) {
          sheet.appendRow([id, date, litre, fat === null ? '' : fat, createdAt, shift]);
          const lastRow = sheet.getLastRow();
          sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(date);
          added.push({ id, date, litre, fat, createdAt, shift });
        }
      });
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, count: added.length })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'update') {
      const rec = payload.record || payload;
      const idToUpdate = String(rec.id || payload.id || '');
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === idToUpdate) {
          const rowNum = i + 1;
          const date = rec.date ? String(rec.date).slice(0, 10) : formatDateCell(values[i][1]);
          const litre = rec.litre !== undefined ? parseFloat(rec.litre) : Number(values[i][2]);
          const hasFat = rec.fat !== '' && rec.fat !== null && rec.fat !== undefined && !isNaN(parseFloat(rec.fat));
          const fat = rec.fat === null || rec.fat === '' ? null : (hasFat ? parseFloat(rec.fat) : null);
          const shift = rec.shift !== undefined ? String(rec.shift || '').trim() : String(values[i][5] || '').trim();

          if (!date || isNaN(litre)) {
            throw new Error('Invalid update: date and litre are required.');
          }

          sheet.getRange(rowNum, 2).setNumberFormat('@').setValue(date);
          sheet.getRange(rowNum, 3).setValue(litre);
          sheet.getRange(rowNum, 4).setValue(fat === null ? '' : fat);
          sheet.getRange(rowNum, 6).setValue(shift);

          return ContentService.createTextOutput(
            JSON.stringify({
              ok: true,
              record: {
                id: idToUpdate,
                date,
                litre,
                fat,
                createdAt: values[i][4] ? String(values[i][4]) : '',
                shift,
              },
            })
          ).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Record not found' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'delete') {
      const idToDelete = String(payload.id || '');
      const values = sheet.getDataRange().getValues();
      for (let i = values.length - 1; i >= 1; i--) {
        if (String(values[i][0]) === idToDelete) {
          sheet.deleteRow(i + 1);
          return ContentService.createTextOutput(
            JSON.stringify({ ok: true, deletedId: idToDelete })
          ).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Record not found' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    throw new Error('Unknown action: ' + action);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
