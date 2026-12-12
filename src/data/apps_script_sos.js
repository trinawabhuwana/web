/**
 * GOOGLE APPS SCRIPT - SOS & LOG PENDAKIAN (UMUM + EMAIL OTP)
 * KPA TRINAWA BHUWANA SMAN 39 JAKARTA
 *
 * Cara Setup / Update:
 * 1. Buka Google Spreadsheet target -> klik menu Ekstensi -> Apps Script.
 * 2. Tempel seluruh kode ini lalu klik Save.
 * 3. Jalankan fungsi `setupSheets()` sekali (izinkan akses Spreadsheet & MailApp jika diminta).
 * 4. Klik Deploy -> Manage Deployments -> Edit (ikon pensil) -> Version: New version -> Deploy
 *    (Pastikan Execute as: Me, Who has access: Anyone).
 */

const SPREADSHEET_ID = "1tRNspv6PdSE5hIVqVQFVZqVWzuYIVw8HL4eMWYTCbT0";
const PHOTO_FOLDER_ID = "1EwE4XngwULkUMx3JIWraJwqDETusvvam"; // Folder Google Drive Foto Close-Up Pendaki
const GOOGLE_CLIENT_ID =
  "761690198074-vdv26m7q36et3di1altjelu89j974705.apps.googleusercontent.com";
const SHEET_PRA_PENDAKIAN = "Data_Pendakian";
const SHEET_LOG_SOS = "Log_Koordinat_SOS";

function getTargetSpreadsheet() {
  if (SPREADSHEET_ID && SPREADSHEET_ID !== "GANTI_DENGAN_ID_SPREADSHEET_ANDA") {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error("SPREADSHEET_ID belum diisi dan script tidak terikat ke Google Sheet aktif.");
  }
  return active;
}

function authorizePermissions() {
  // Jalankan fungsi ini SEKALI di editor Apps Script untuk memicu dialog izin Spreadsheet, Drive, & UrlFetchApp
  const ss = getTargetSpreadsheet();
  const folder = DriveApp.getFolderById(PHOTO_FOLDER_ID);
  const res = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo", { muteHttpExceptions: true });
  Logger.log(
    "OK! Spreadsheet: " +
      ss.getName() +
      " | Folder Foto: " +
      folder.getName() +
      " | UrlFetch HTTP: " +
      res.getResponseCode()
  );
}

function setupSheets() {
  const ss = getTargetSpreadsheet();

  // 1. Sheet Data Pra-Pendakian (tanpa kolom Status Pendakian, tambah Email Terverifikasi)
  let sheetHike = ss.getSheetByName(SHEET_PRA_PENDAKIAN);
  if (!sheetHike) {
    sheetHike = ss.insertSheet(SHEET_PRA_PENDAKIAN);
  }
  const hikeHeaders = [
    "ID Pendaftaran",
    "Timestamp Server",
    "Nama Pendaki",
    "No HP Pendaftar",
    "Email (Google SSO)",
    "Asal Kota",
    "Gunung",
    "Jalur / Basecamp",
    "No HP Darurat 1",
    "Nama Kontak 1",
    "No HP Darurat 2",
    "Nama Kontak 2",
    "Tanggal Berangkat",
    "Tanggal Pulang",
    "Link Foto Close-Up (Drive)",
    "User Consent",
  ];
  sheetHike.getRange(1, 1, 1, hikeHeaders.length).setValues([hikeHeaders]);
  sheetHike
    .getRange(1, 1, 1, hikeHeaders.length)
    .setFontWeight("bold")
    .setBackground("#065143")
    .setFontColor("#FFFFFF");
  sheetHike.setFrozenRows(1);

  // 2. Sheet Log Koordinat / Check-in / SOS
  let sheetLog = ss.getSheetByName(SHEET_LOG_SOS);
  if (!sheetLog) {
    sheetLog = ss.insertSheet(SHEET_LOG_SOS);
  }
  const logHeaders = [
    "Timestamp Server",
    "Waktu Di HP",
    "Nama Pendaki",
    "Email",
    "Asal Kota",
    "Gunung & Jalur",
    "Status / Kondisi",
    "Latitude",
    "Longitude",
    "Akurasi (m)",
    "Elevasi (mdpl)",
    "Link Google Maps",
    "No Darurat 1",
    "No Darurat 2",
    "Catatan Medan",
  ];
  sheetLog.getRange(1, 1, 1, logHeaders.length).setValues([logHeaders]);
  sheetLog
    .getRange(1, 1, 1, logHeaders.length)
    .setFontWeight("bold")
    .setBackground("#B91C1C")
    .setFontColor("#FFFFFF");
  sheetLog.setFrozenRows(1);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  const params = (e && e.parameter) || {};

  // Halaman Konfirmasi 1-Klik untuk Penerima WA Darurat
  if (params.confirm_wa) {
    const token = String(params.confirm_wa).trim();
    const cache = CacheService.getScriptCache();
    const raw = cache.get("wa_tok_" + token);

    if (!raw) {
      return HtmlService.createHtmlOutput(`
        <!doctype html>
        <html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
        <title>Link Kedaluwarsa</title></head>
        <body style="font-family:Arial,sans-serif;background:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;">
          <div style="max-width:420px;background:#fff;border:1px solid #fecaca;border-radius:20px;padding:28px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,0.06);">
            <div style="font-size:42px;">⚠️</div>
            <h2 style="color:#b91c1c;margin:12px 0 8px;">Link Konfirmasi Kedaluwarsa</h2>
            <p style="color:#475569;font-size:14px;line-height:1.6;">Link ini sudah tidak berlaku (lebih dari 30 menit) atau tidak valid. Minta pendaki mengirim ulang link konfirmasi.</p>
          </div>
        </body></html>
      `);
    }

    const info = JSON.parse(raw);
    info.status = "confirmed";
    info.confirmedAt = new Date().toISOString();
    cache.put("wa_tok_" + token, JSON.stringify(info), 1800);

    return HtmlService.createHtmlOutput(`
      <!doctype html>
      <html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
      <title>Kontak Darurat Terkonfirmasi</title></head>
      <body style="font-family:Arial,sans-serif;background:#04342b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;">
        <div style="max-width:440px;background:#fff;border-radius:24px;padding:30px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.3);">
          <div style="width:64px;height:64px;margin:0 auto;border-radius:50%;background:#10b981;color:#fff;font-size:32px;line-height:64px;font-weight:bold;">✓</div>
          <h2 style="color:#065143;margin:16px 0 8px;">Kontak Darurat Terkonfirmasi!</h2>
          <p style="color:#334155;font-size:14px;line-height:1.6;">
            Terima kasih <strong>${info.receiverName || "Kontak Darurat"}</strong>.<br/>
            Nomor Anda (<strong>+${info.phone}</strong>) telah dikonfirmasi aktif sebagai <strong>Kontak Darurat ${info.slot || ""}</strong> untuk pendakian <strong>${info.hikerName || "Pendaki"}</strong>.
          </p>
          <p style="color:#64748b;font-size:12px;margin-top:16px;">Anda sudah dapat menutup halaman ini.</p>
        </div>
      </body></html>
    `);
  }

  return jsonResponse({
    status: "ready",
    message: "API SOS & Log Pendakian (OTP + WA Confirm) KPA Trinawa Bhuwana SMAN 39 Aktif",
  });
}

function handleCreateWaConfirm(data) {
  const phone = String(data.phone || "").replace(/[^0-9]/g, "");
  const receiverName = String(data.receiverName || "Kontak Darurat").trim();
  const hikerName = String(data.hikerName || "Pendaki").trim();
  const slot = String(data.slot || "1").trim();

  if (!phone || phone.length < 10) {
    return jsonResponse({ status: "error", message: "Nomor WA tidak valid." });
  }

  const token = Utilities.getUuid().replace(/-/g, "");
  const cache = CacheService.getScriptCache();
  cache.put(
    "wa_tok_" + token,
    JSON.stringify({
      status: "pending",
      phone: phone,
      receiverName: receiverName,
      hikerName: hikerName,
      slot: slot,
      createdAt: new Date().toISOString(),
    }),
    1800
  );

  return jsonResponse({
    status: "success",
    type: "create_wa_confirm",
    token: token,
  });
}

function handleCheckWaConfirm(data) {
  const token = String(data.token || "").trim();
  if (!token) {
    return jsonResponse({ status: "error", message: "Token tidak ditemukan." });
  }

  const cache = CacheService.getScriptCache();
  const raw = cache.get("wa_tok_" + token);
  if (!raw) {
    return jsonResponse({ status: "success", confirmed: false, expired: true });
  }

  const info = JSON.parse(raw);
  return jsonResponse({
    status: "success",
    confirmed: info.status === "confirmed",
    phone: info.phone,
  });
}

function handleVerifyGoogleSso(data) {
  const idToken = String(data.idToken || "").trim();
  if (!idToken) {
    return jsonResponse({ status: "error", message: "Google ID Token tidak ditemukan." });
  }

  const res = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );

  if (res.getResponseCode() !== 200) {
    return jsonResponse({
      status: "error",
      message: "Token Google tidak valid atau kedaluwarsa. Silakan login Google ulang.",
    });
  }

  const info = JSON.parse(res.getContentText());
  const email = String(info.email || "").trim().toLowerCase();
  const emailVerified = info.email_verified === true || info.email_verified === "true";

  if (!email || !emailVerified) {
    return jsonResponse({
      status: "error",
      message: "Email pada akun Google Anda belum terverifikasi.",
    });
  }

  if (GOOGLE_CLIENT_ID && info.aud !== GOOGLE_CLIENT_ID) {
    return jsonResponse({
      status: "error",
      message: "Client ID token Google tidak sesuai dengan aplikasi ini.",
    });
  }

  // Simpan sesi verifikasi selama 30 menit
  const verifyToken = Utilities.getUuid();
  const cache = CacheService.getScriptCache();
  cache.put("verified_" + email, verifyToken, 1800);

  return jsonResponse({
    status: "success",
    type: "verify_google_sso",
    email: email,
    name: String(info.name || "").trim(),
    verifyToken: verifyToken,
    message: "Akun Google berhasil diverifikasi!",
  });
}

/**
 * Generate ID Pendaftaran: LLREG-YY-MM-NNNN (contoh: LLREG-26-12-0001)
 * Nomor urut otomatis bertambah berdasarkan pendaftar di bulan & tahun yang sama.
 */
function generateRegistrationId(sheet, now) {
  const yy = Utilities.formatDate(now, "Asia/Jakarta", "yy");
  const mm = Utilities.formatDate(now, "Asia/Jakarta", "MM");
  const prefix = `LLREG-${yy}-${mm}-`;

  const lastRow = sheet.getLastRow();
  let maxSeq = 0;

  if (lastRow > 1) {
    const existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < existingIds.length; i++) {
      const val = String(existingIds[i][0] || "").trim();
      if (val.startsWith(prefix)) {
        const seqPart = parseInt(val.slice(prefix.length), 10);
        if (!isNaN(seqPart) && seqPart > maxSeq) {
          maxSeq = seqPart;
        }
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return `${prefix}${nextSeq}`;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    if (data.action === "verify_google_sso") {
      return handleVerifyGoogleSso(data);
    }

    if (data.action === "create_wa_confirm") {
      return handleCreateWaConfirm(data);
    }

    if (data.action === "check_wa_confirm") {
      return handleCheckWaConfirm(data);
    }

    const ss = getTargetSpreadsheet();
    const now = new Date();

    if (data.action === "register_hike") {
      const email = String(data.email || "").trim().toLowerCase();
      const token = String(data.verifyToken || "").trim();
      const cache = CacheService.getScriptCache();
      const savedToken = cache.get("verified_" + email);

      if (!email || !token || savedToken !== token) {
        return jsonResponse({
          status: "error",
          message: "Sesi login Google belum valid atau kedaluwarsa. Silakan login Google ulang.",
        });
      }

      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        let sheet = ss.getSheetByName(SHEET_PRA_PENDAKIAN);
        if (!sheet) {
          setupSheets();
          sheet = ss.getSheetByName(SHEET_PRA_PENDAKIAN);
        }

        const regId = generateRegistrationId(sheet, now);

        // Upload Foto Close-Up (terkompresi JPEG) ke Google Drive Folder
        let photoUrl = "-";
        if (data.photoBase64) {
          const folder = DriveApp.getFolderById(PHOTO_FOLDER_ID);
          const cleanName = String(data.nama || "Pendaki")
            .replace(/[^a-zA-Z0-9 ]/g, "")
            .trim()
            .replace(/\s+/g, "_");
          const fileName = `Foto_${regId}_${cleanName}.jpg`;
          const decoded = Utilities.base64Decode(data.photoBase64);
          const blob = Utilities.newBlob(decoded, data.photoMimeType || "image/jpeg", fileName);
          const file = folder.createFile(blob);
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          photoUrl = file.getUrl();
        }

        sheet.appendRow([
          regId,
          now,
          data.nama || "-",
          "'" + String(data.noHpPendaftar || "-"),
          email,
          data.asalKota || "-",
          data.gunungFinal || data.gunung || "-",
          data.jalur || "-",
          "'" + String(data.targetPhone1 || "-"),
          data.targetName1 || "-",
          "'" + String(data.targetPhone2 || "-"),
          data.targetName2 || "-",
          data.tglNaik || "-",
          data.tglTurun || "-",
          photoUrl,
          data.userConsent ? "Ya, Data Benar" : "Tidak",
        ]);

        return jsonResponse({
          status: "success",
          type: "register_hike",
          regId: regId,
          photoUrl: photoUrl,
          spreadsheetName: ss.getName(),
          sheetName: SHEET_PRA_PENDAKIAN,
        });
      } finally {
        lock.releaseLock();
      }
    }

    if (data.action === "log_sos") {
      let sheet = ss.getSheetByName(SHEET_LOG_SOS);
      if (!sheet) {
        setupSheets();
        sheet = ss.getSheetByName(SHEET_LOG_SOS);
      }

      const lat = data.lat !== null && data.lat !== undefined ? Number(data.lat) : "";
      const lng = data.lng !== null && data.lng !== undefined ? Number(data.lng) : "";
      const mapsLink = lat !== "" && lng !== "" ? `https://maps.google.com/?q=${lat},${lng}` : "-";

      sheet.appendRow([
        now,
        data.timestamp || "-",
        data.nama || "-",
        data.email || "-",
        data.asalKota || "-",
        data.gunung || "-",
        data.status || "SOS",
        lat,
        lng,
        data.accuracy !== null && data.accuracy !== undefined ? data.accuracy : "-",
        data.altitude !== null && data.altitude !== undefined ? data.altitude : "-",
        mapsLink,
        "'" + String(data.targetPhone1 || "-"),
        "'" + String(data.targetPhone2 || "-"),
        data.note || "-",
      ]);

      return jsonResponse({
        status: "success",
        type: "log_sos",
        spreadsheetName: ss.getName(),
        sheetName: SHEET_LOG_SOS,
      });
    }

    return jsonResponse({ status: "error", message: "Action tidak dikenali" });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  }
}
