/**
 * Asemdotts waitlist -> Google Sheet.
 * Paste this whole file into Extensions > Apps Script of the sheet, then deploy it as a Web app
 * (Execute as: Me, Who has access: Anyone). Put the /exec URL in CONFIG.googleSheet in index.html.
 *
 * Each sign-up adds one row to the "Waitlist" tab: Joined at, Email, Pass code, Invited by.
 * Joining again with the same email (any capitals) adds nothing and still counts as joined.
 */
const SHEET_NAME = 'Waitlist';
const HEADERS = ['Joined at', 'Email', 'Pass code', 'Invited by'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const email = String(data.email || '').trim();
    const code = String(data.code || '').trim();
    const ref = String(data.ref || '').trim();

    // Same checks as the page, so nothing odd lands in the sheet.
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid email' });
    if (!/^ASD-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) return reply({ ok: false, error: 'invalid code' });
    if (ref && !/^[A-Z2-9]{8}$/.test(ref)) return reply({ ok: false, error: 'invalid ref' });

    lock.waitLock(10000); // two people joining at once can't both write the same row
    const sheet = getSheet();
    const last = sheet.getLastRow();
    if (last > 1) {
      const emails = sheet.getRange(2, 2, last - 1, 1).getValues();
      const key = email.toLowerCase();
      if (emails.some(r => String(r[0]).toLowerCase() === key)) return reply({ ok: true, already: true });
    }
    // A leading ' keeps a value starting with = + - @ from being read as a formula.
    const safe = v => /^[=+\-@]/.test(v) ? "'" + v : v;
    sheet.appendRow([new Date(), safe(email), code, ref]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

// Opening the /exec URL in a browser shows this, which is a quick way to check the deployment works.
function doGet() {
  return reply({ ok: true, service: 'Asemdotts waitlist', rows: Math.max(0, getSheet().getLastRow() - 1) });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
