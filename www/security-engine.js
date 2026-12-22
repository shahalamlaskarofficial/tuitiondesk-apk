/* Copyright (c) 2026 Shah Alam Laskar — TuitionDesk Shield Security Engine v1.0.
   All Rights Reserved. Unauthorized copying, tampering, or decompilation is prohibited. */

(function () {
  "use strict";

  const PINNED_HOST = "wkskegizvofmluzagipd.supabase.co";
  const LEASE_KEY = "td_shield_lease_v1";
  const MAX_OFFLINE_MS = 24 * 60 * 60 * 1000; // 24-hour offline lease
  const HEARTBEAT_MS = 5 * 60 * 1000;       // Re-verify every 5 minutes

  let _supa = null;
  let _getDeviceId = null;
  let _getRole = null;
  let _fpPromise = null;
  let _locked = false;
  let _timer = null;

  // ---------- 1. Stable Hardware Fingerprint (SHA-256) ----------
  function getWebGLRenderer() {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (!gl) return "no-gl";
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      if (!ext) return String(gl.getParameter(gl.RENDERER) || "gl");
      return String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "gl");
    } catch (e) {
      return "gl-err";
    }
  }

  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, "0");
  }

  async function sha256Hex(text) {
    try {
      if (window.crypto && crypto.subtle) {
        const bytes = new TextEncoder().encode(text);
        const buf = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(buf))
          .map(function (b) { return b.toString(16).padStart(2, "0"); })
          .join("");
      }
    } catch (e) {}
    return fallbackHash(text) + fallbackHash(text.split("").reverse().join(""));
  }

  function getFingerprint() {
    if (_fpPromise) return _fpPromise;
    _fpPromise = (async function () {
      const tz = (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone : "IST";
      const traits = [
        "td-shield-v1",
        screen.width + "x" + screen.height,
        Math.round((window.devicePixelRatio || 1) * 100),
        navigator.hardwareConcurrency || 0,
        navigator.maxTouchPoints || 0,
        navigator.platform || "",
        tz || "",
        getWebGLRenderer()
      ].join("|");
      return sha256Hex(traits);
    })();
    return _fpPromise;
  }

  // ---------- 2. Cache Wipe & Full-Screen Lockout ----------
  function wipeSensitiveStorage() {
    try {
      const keys = Object.keys(localStorage);
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].indexOf("td_cache_") === 0 || keys[i] === LEASE_KEY) {
          localStorage.removeItem(keys[i]);
        }
      }
    } catch (e) {}
  }

  function engageLock(code, message, allowSignOut) {
    if (_locked) return;
    _locked = true;
    wipeSensitiveStorage();

    if (_supa && allowSignOut !== false) {
      try { _supa.auth.signOut(); } catch (e) {}
    }

    let overlay = document.getElementById("td-shield-lock");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "td-shield-lock";
      document.body.appendChild(overlay);
    }

    overlay.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:linear-gradient(160deg,#0f1029,#1e1b4b);" +
      "display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,sans-serif;";

    const safeMsg = String(message || "Access blocked by TuitionDesk Shield.")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const safeCode = String(code || "SECURITY_LOCK")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    overlay.innerHTML =
      '<div style="width:100%;max-width:360px;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.5);">' +
        '<div style="background:#991b1b;color:#fff;padding:22px;text-align:center;">' +
          '<div style="font-size:32px;">🛡️</div>' +
          '<div style="font-size:17px;font-weight:800;margin-top:8px;">TuitionDesk Shield</div>' +
          '<div style="font-size:11px;opacity:0.85;margin-top:2px;letter-spacing:0.06em;">' + safeCode + '</div>' +
        '</div>' +
        '<div style="padding:20px;text-align:center;">' +
          '<p style="font-size:13px;line-height:1.55;color:#1e293b;font-weight:600;margin:0 0 18px;">' + safeMsg + '</p>' +
          '<button id="td-shield-reload" style="width:100%;background:#1e1b4b;color:#fff;border:none;border-radius:12px;padding:13px;font-size:13px;font-weight:800;cursor:pointer;">Reload &amp; Re-Verify</button>' +
        '</div>' +
      '</div>';

    const btn = document.getElementById("td-shield-reload");
    if (btn) btn.addEventListener("click", function () { location.reload(); });
  }

  // ---------- 3. Domain Pinning & Runtime Tamper Guard ----------
  function verifyEnvironment() {
    const cfg = window.TUITIONDESK_CONFIG || {};
    const url = String(cfg.SUPABASE_URL || "").trim();

    // Pin Supabase host so nobody can redirect the app to a cloned server
    if (url && url.indexOf("https://" + PINNED_HOST) !== 0) {
      engageLock("DOMAIN_TAMPER", "Unauthorized backend endpoint detected. Official TuitionDesk build required.", false);
      return false;
    }

    // Prevent iframe embedding / clickjacking
    try {
      if (window.top !== window.self) {
        engageLock("FRAME_BLOCKED", "TuitionDesk cannot run inside an embedded frame.", false);
        return false;
      }
    } catch (e) {}

    // Freeze config against runtime modification
    try { Object.freeze(window.TUITIONDESK_CONFIG); } catch (e) {}

    // Disable right-click & DevTools shortcuts if opened in desktop browser
    document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    document.addEventListener("keydown", function (e) {
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["I", "J", "C", "i", "j", "c"].indexOf(e.key) !== -1) ||
        (e.ctrlKey && ["U", "u"].indexOf(e.key) !== -1)
      ) {
        e.preventDefault();
      }
    });
    return true;
  }

  // ---------- 4. Signed Offline Lease & Server Heartbeat ----------
  async function saveLease(serverTimeMs, fp) {
    try {
      const sig = await sha256Hex(serverTimeMs + "|" + fp + "|" + PINNED_HOST);
      localStorage.setItem(LEASE_KEY, JSON.stringify({ t: serverTimeMs, s: sig }));
    } catch (e) {}
  }

  async function verifyOfflineLease(fp) {
    try {
      const raw = localStorage.getItem(LEASE_KEY);
      if (!raw) return true; // Fresh login; wait for first online verify
      const obj = JSON.parse(raw);
      const expected = await sha256Hex(obj.t + "|" + fp + "|" + PINNED_HOST);
      if (obj.s !== expected) {
        engageLock("LEASE_TAMPER", "Security lease signature mismatch. Connect to the internet and sign in again.");
        return false;
      }
      const now = Date.now();
      // Clock rolled backwards before last verified server time
      if (now < obj.t - 3600000) {
        engageLock("CLOCK_ROLLBACK", "Device clock appears rolled back. Enable Automatic Date & Time and reconnect.");
        return false;
      }
      if (now - obj.t > MAX_OFFLINE_MS) {
        engageLock("OFFLINE_LEASE_EXPIRED", "Offline verification window (24h) expired. Connect to the internet to verify your license.", false);
        return false;
      }
    } catch (e) {}
    return true;
  }

  async function checkNow() {
    if (_locked || !_supa) return;
    try {
      const sessRes = await _supa.auth.getSession();
      if (!sessRes.data || !sessRes.data.session) return;

      const fp = await getFingerprint();
      const deviceId = _getDeviceId ? _getDeviceId() : (localStorage.getItem("td_device_id") || "");
      const role = _getRole ? _getRole() : (localStorage.getItem("td_role") || "owner");

      if (!navigator.onLine) {
        await verifyOfflineLease(fp);
        return;
      }

      const res = await _supa.rpc("verify_security_session", {
        p_device_id: deviceId,
        p_fingerprint: fp,
        p_client_time_ms: Date.now(),
        p_role: role
      });

      if (res.error) return; // Temporary network hiccup; offline lease still protects
      const data = res.data || {};
      if (data.ok) {
        if (data.server_time_ms) await saveLease(data.server_time_ms, fp);
      } else {
        engageLock(data.code || "ACCESS_DENIED", data.message || "Session verification failed.", data.code !== "CLOCK_TAMPER");
      }
    } catch (e) {
      const fp = await getFingerprint();
      await verifyOfflineLease(fp);
    }
  }

  // ---------- 5. Genuine AES-256-GCM Helper (Ready for Encrypted Storage) ----------
  async function deriveAesKey(salt) {
    const fp = await getFingerprint();
    const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fp + "|" + salt));
    return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }

  async function encryptJSON(salt, obj) {
    const key = await deriveAesKey(salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    const combined = new Uint8Array(iv.length + enc.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(enc), iv.length);
    return btoa(String.fromCharCode.apply(null, combined));
  }

  async function decryptJSON(salt, b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const key = await deriveAesKey(salt);
    const dec = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    return JSON.parse(new TextDecoder().decode(dec));
  }

  function attach(supabaseClient, getDeviceIdFn, getRoleFn) {
    _supa = supabaseClient;
    _getDeviceId = getDeviceIdFn;
    _getRole = getRoleFn;
    checkNow();
    clearInterval(_timer);
    _timer = setInterval(checkNow, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") checkNow();
    });
  }

  verifyEnvironment();

  window.TuitionDeskShield = {
    attach: attach,
    checkNow: checkNow,
    getFingerprint: getFingerprint,
    wipeSensitiveStorage: wipeSensitiveStorage,
    encryptJSON: encryptJSON,
    decryptJSON: decryptJSON
  };
})();
