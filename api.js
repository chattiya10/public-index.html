/**
 * Frontend API bridge for Cloudflare Pages -> Cloudflare Worker (D1)
 * Drop this file next to Student.html / Portal.html / Quiz_builder.html / Register.html
 * and set WORKER_URL to your deployed Worker URL (e.g. https://classroom-d1.yourname.workers.dev).
 *
 * Provides:
 *   1. window.apiCall(fnName, ...args)  -> Promise<result>
 *   2. Drop-in google.script.run polyfill (only when NOT running inside Google Apps Script)
 */

(function () {
  window.D1_CONFIG = window.D1_CONFIG || {
    WORKER_URL: 'https://classroom-d1-api.chattriya14.workers.dev',
  };

  async function apiCall(fnName, args) {
    const base = String((window.D1_CONFIG && window.D1_CONFIG.WORKER_URL) || '').replace(/\/+$/, '');
    if (!base || base.includes('PUT_YOUR_WORKER_SUBDOMAIN')) {
      throw new Error('กรุณาตั้งค่า window.D1_CONFIG.WORKER_URL ใน api.js');
    }
    const headers = { 'content-type': 'application/json' };
    try {
      const tok = sessionStorage.getItem('session_token') || localStorage.getItem('session_token') || '';
      if (tok) headers['x-session-token'] = tok;
    } catch (e) {}

    const res = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fn: fnName, args: Array.isArray(args) ? args : [] }),
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok) {
      throw new Error((data && data.error) || `HTTP ${res.status}`);
    }
    return data;
  }

  window.apiCall = (fnName, ...args) => apiCall(fnName, args);

  // Polyfill google.script.run when hosted on Cloudflare Pages
  if (!window.google || !window.google.script || !window.google.script.run) {
    function createRunner(onOk, onErr) {
      return new Proxy({}, {
        get(_, prop) {
          if (prop === 'withSuccessHandler') {
            return (fn) => createRunner(fn, onErr);
          }
          if (prop === 'withFailureHandler') {
            return (fn) => createRunner(onOk, fn);
          }
          return (...args) => {
            apiCall(String(prop), args)
              .then((res) => { if (typeof onOk === 'function') onOk(res); })
              .catch((err) => { if (typeof onErr === 'function') onErr(err); });
          };
        },
      });
    }

    window.google = window.google || {};
    window.google.script = window.google.script || {};
    window.google.script.run = createRunner(null, null);
  }
})();
