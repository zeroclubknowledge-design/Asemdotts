/**
 * Asemdotts waitlist -> Google Sheet.
 * Paste this whole file into Extensions > Apps Script of the sheet, then deploy it as a Web app
 * (Execute as: Me, Who has access: Anyone). Put the /exec URL in CONFIG.googleSheet in waitlist.html.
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
// With ?ref=XXXXXXXX (a pass code without "ASD-" and the dash) it answers the invites dashboard:
// how many people that pass brought in, by day, and its rank. It never returns anyone's email.
function doGet(e) {
  const sheet = getSheet();
  const rows = Math.max(0, sheet.getLastRow() - 1);
  const ref = String((e && e.parameter && e.parameter.ref) || '').trim().toUpperCase();
  if (!ref) return reply({ ok: true, service: 'Asemdotts waitlist', rows: rows });
  if (!/^[A-Z2-9]{8}$/.test(ref)) return reply({ ok: false, error: 'invalid ref' });

  const data = rows ? sheet.getRange(2, 1, rows, 4).getValues() : [];
  const perRef = {};
  const days = {};
  for (const r of data) {
    const by = String(r[3] || '').toUpperCase();
    if (!by) continue;
    perRef[by] = (perRef[by] || 0) + 1;
    if (by === ref && r[0] instanceof Date) {
      const d = Utilities.formatDate(r[0], 'UTC', 'yyyy-MM-dd');
      days[d] = (days[d] || 0) + 1;
    }
  }
  const invited = perRef[ref] || 0;
  const counts = Object.keys(perRef).map(k => perRef[k]);
  return reply({
    ok: true,
    ref: ref,
    invited: invited,
    rank: invited ? 1 + counts.filter(n => n > invited).length : null, // ties share a rank
    inviters: counts.length,
    total: rows,
    days: Object.keys(days).sort().map(d => ({ day: d, joined: days[d] }))
  });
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
