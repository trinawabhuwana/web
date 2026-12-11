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
  // Jalankan fungsi ini SEKALI di editor Apps Script untuk memicu dialog izin Spreadsheet, MailApp, & Google Drive
  const ss = getTargetSpreadsheet();
  const folder = DriveApp.getFolderById(PHOTO_FOLDER_ID);
  const quota = MailApp.getRemainingDailyQuota();
  Logger.log(
    "OK! Spreadsheet: " +
      ss.getName() +
      " | Folder Foto: " +
      folder.getName() +
      " | Sisa kuota email harian: " +
      quota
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
    "Email (Terverifikasi OTP)",
    "Asal Kota",
    "Gunung",
    "Jalur / Basecamp",
    "No HP Darurat 1",
    "Nama Kontak 1",
    "No HP Darurat 2",
    "Nama Kontak 2",
    "Jumlah Tim",
    "Golongan Darah",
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

function handleSendOtp(data) {
  const email = String(data.email || "").trim().toLowerCase();
  const nama = String(data.nama || "Pendaki").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ status: "error", message: "Format email tidak valid." });
  }

  // Generate 6-digit OTP
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const cache = CacheService.getScriptCache();
  // Simpan selama 10 menit (600 detik)
  cache.put("otp_" + email, otp, 600);

  const subject = `Kode OTP Verifikasi Pendakian (${otp}) — SOS Trinawa Bhuwana`;
  const htmlBody = `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #065143, #04342b); padding: 24px; text-align: center; color: #ffffff;">
        <h1 style="margin: 0; font-size: 18px; text-transform: uppercase; letter-spacing: 1px;">SOS &amp; GPS PENDAKIAN</h1>
        <p style="margin: 4px 0 0; font-size: 12px; color: #FF8000; font-weight: bold;">KPA TRINAWA BHUWANA SMAN 39 JAKARTA</p>
      </div>
      <div style="padding: 24px; color: #334155; line-height: 1.6;">
        <p style="margin-top: 0; font-size: 14px;">Halo <strong>${nama}</strong>,</p>
        <p style="font-size: 13px;">Gunakan kode OTP berikut untuk memverifikasi email Anda sebelum menyimpan data pra-pendakian:</p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 2px dashed #065143; border-radius: 12px; text-align: center;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #065143; font-family: monospace;">${otp}</span>
        </div>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">Kode berlaku selama <strong>10 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
      </div>
    </div>
  `;

  MailApp.sendEmail({
    to: email,
    subject: subject,
    htmlBody: htmlBody,
  });

  return jsonResponse({
    status: "success",
    type: "send_otp",
    message: "Kode OTP 6 digit telah dikirim ke email Anda.",
  });
}

function handleVerifyOtp(data) {
  const email = String(data.email || "").trim().toLowerCase();
  const inputOtp = String(data.otp || "").trim();

  if (!email || !inputOtp) {
    return jsonResponse({ status: "error", message: "Email dan kode OTP wajib diisi." });
  }

  const cache = CacheService.getScriptCache();
  const savedOtp = cache.get("otp_" + email);

  if (!savedOtp) {
    return jsonResponse({
      status: "error",
      message: "Kode OTP sudah kedaluwarsa atau belum dikirim. Silakan kirim ulang OTP.",
    });
  }

  if (savedOtp !== inputOtp) {
    return jsonResponse({
      status: "error",
      message: "Kode OTP salah. Periksa kembali inbox/spam email Anda.",
    });
  }

  // Buat token verifikasi sementara (berlaku 30 menit) & hapus OTP agar single-use
  const verifyToken = Utilities.getUuid();
  cache.remove("otp_" + email);
  cache.put("verified_" + email, verifyToken, 1800);

  return jsonResponse({
    status: "success",
    type: "verify_otp",
    verifyToken: verifyToken,
    message: "Email berhasil diverifikasi!",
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

    if (data.action === "send_otp") {
      return handleSendOtp(data);
    }

    if (data.action === "verify_otp") {
      return handleVerifyOtp(data);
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
          message: "Verifikasi OTP email belum valid atau sudah kedaluwarsa. Silakan verifikasi ulang OTP.",
        });
      }

      // Validasi server-side bahwa kedua nomor WA benar-benar sudah diklik konfirmasinya oleh penerima
      const waRaw1 = data.waToken1 ? cache.get("wa_tok_" + String(data.waToken1).trim()) : null;
      const waRaw2 = data.waToken2 ? cache.get("wa_tok_" + String(data.waToken2).trim()) : null;
      const wa1 = waRaw1 ? JSON.parse(waRaw1) : null;
      const wa2 = waRaw2 ? JSON.parse(waRaw2) : null;

      if (!wa1 || wa1.status !== "confirmed" || !wa2 || wa2.status !== "confirmed") {
        return jsonResponse({
          status: "error",
          message: "Kedua kontak darurat WA harus sudah mengklik link konfirmasi terlebih dahulu.",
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
          data.jumlahTim || "1",
          data.golDarah || "-",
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
