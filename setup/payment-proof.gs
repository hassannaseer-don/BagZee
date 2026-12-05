/**
 * bag.Ze order receiver and admin data source (Google Apps Script).
 *
 * - Saves each website order as a row in the Google Sheet this script is attached to
 * - Saves the payment screenshot in the Drive folder "bag.Ze payment proofs" and emails you
 * - Gives docs/admin.html the order list, only with the admin password
 *
 * The password is NOT written here. Add it in Project Settings > Script properties as ADMIN_KEY.
 * Setup is in setup/README.md.
 */
var OWNER_EMAIL = 'hassannaseer533@gmail.com';
var FOLDER_NAME = 'bag.Ze payment proofs';
var MAX_IMAGE_CHARS = 3000000; // about 2 MB of image data
var HEADERS = ['Time', 'Name', 'Phone', 'City', 'Address', 'Payment', 'Advance via', 'Total (PKR)', 'Due now (PKR)', 'Items', 'Screenshot', 'Order ID', 'Status'];
var STATUSES = ['New', 'Confirmed', 'Dispatched', 'Delivered', 'Cancelled'];
var MAX_TRIES = 10; // wrong passwords allowed per 15 minutes

function clean(v) {
  v = String(v == null ? '' : v).slice(0, 600);
  return /^[=+\-@]/.test(v) ? "'" + v : v; // stops spreadsheet formulas from running
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  else sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  return sheet;
}

function findRow(sheet, id) {
  var last = sheet.getLastRow();
  if (!id || last < 2) return 0;
  var ids = sheet.getRange(2, 12, last - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function checkKey(key) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real || real.length < 10) return 'setup';
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails')) || 0;
  if (fails >= MAX_TRIES) return 'locked';
  if (key !== real) { cache.put('fails', String(fails + 1), 900); return 'denied'; }
  return '';
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.action === 'list' || d.action === 'status') {
      var problem = checkKey(String(d.key || ''));
      if (problem) return reply({ ok: false, error: problem });
      return d.action === 'list' ? listOrders() : setStatus(String(d.id || ''), String(d.status || ''));
    }
    return saveOrder(d);
  } catch (err) {
    return reply({ ok: false, error: 'server' });
  }
}

function saveOrder(d) {
  if (!d.name || !d.phone || !d.items) return reply({ ok: false, error: 'incomplete' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getSheet();
    var id = String(d.orderId || '').replace(/[^a-z0-9]/gi, '').slice(0, 40) || String(Date.now());
    if (findRow(sheet, 'o' + id)) return reply({ ok: true, duplicate: true });
    var link = '';
    var shot = String(d.screenshot || '');
    if (/^data:image\/jpeg;base64,/.test(shot) && shot.length < MAX_IMAGE_CHARS) {
      var folders = DriveApp.getFoldersByName(FOLDER_NAME);
      var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
      var blob = Utilities.newBlob(Utilities.base64Decode(shot.split(',')[1]), 'image/jpeg', 'proof-' + Date.now() + '.jpg');
      link = folder.createFile(blob).getUrl();
    }
    sheet.appendRow([new Date(), clean(d.name), clean(d.phone), clean(d.city), clean(d.address), clean(d.payment),
      clean(d.advanceVia), Number(d.total) || 0, Number(d.dueNow) || 0, clean(d.items), link, 'o' + id, 'New']);
  } finally {
    lock.releaseLock();
  }
  MailApp.sendEmail(OWNER_EMAIL, 'New bag.Ze order from ' + clean(d.name),
    'Name: ' + clean(d.name) + '\nPhone: ' + clean(d.phone) + '\nCity: ' + clean(d.city) + '\nAddress: ' + clean(d.address) +
    '\nPayment: ' + clean(d.payment) + (d.advanceVia ? ' (advance via ' + clean(d.advanceVia) + ')' : '') +
    '\nTotal: PKR ' + (Number(d.total) || 0) + '\nDue now: PKR ' + (Number(d.dueNow) || 0) +
    '\nItems: ' + clean(d.items) + '\nScreenshot: ' + (link || 'none'));
  return reply({ ok: true });
}

function listOrders() {
  var sheet = getSheet(), last = sheet.getLastRow();
  if (last < 2) return reply({ ok: true, orders: [] });
  var first = Math.max(2, last - 299);
  var orders = sheet.getRange(first, 1, last - first + 1, HEADERS.length).getValues().map(function (r) {
    return { time: new Date(r[0]).getTime(), name: String(r[1]), phone: String(r[2]), city: String(r[3]), address: String(r[4]),
      payment: String(r[5]), advanceVia: String(r[6]), total: Number(r[7]) || 0, dueNow: Number(r[8]) || 0,
      items: String(r[9]), screenshot: String(r[10]), id: String(r[11]), status: String(r[12] || 'New') };
  });
  return reply({ ok: true, orders: orders.reverse() });
}

function setStatus(id, status) {
  if (STATUSES.indexOf(status) === -1) return reply({ ok: false, error: 'bad status' });
  var sheet = getSheet(), row = findRow(sheet, id);
  if (!row) return reply({ ok: false, error: 'not found' });
  sheet.getRange(row, 13).setValue(status);
  return reply({ ok: true });
}
