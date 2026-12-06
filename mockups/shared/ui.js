/* ==========================================================================
   Kit UI client helpers — production-safe (copied into templates/frontend/UiKit.html).
   No dependencies. Works in Apps Script HTML Service (sidebar, dialog, web app)
   and in a plain browser (mockups use MockServer from mock.js instead of
   google.script.run).

   Safety rule used throughout: data goes into the DOM with textContent or
   attributes via UI.h(), never by concatenating HTML strings.
   ========================================================================== */
(function (global) {
  'use strict';

  const UI = {};

  // ------------------------------------------------------------ DOM
  /**
   * Hyperscript-style element builder.
   *   UI.h('button', { class: 'btn', on: { click: fn }, type: 'button' }, 'Save')
   * Strings/numbers become text nodes (never parsed as HTML). Use `html:` only
   * for trusted static markup you wrote yourself (e.g. an inline SVG icon).
   */
  UI.h = function (tag, attrs) {
    const el = document.createElement(tag);
    const a = attrs || {};
    Object.keys(a).forEach(function (k) {
      const v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v; // trusted, static markup only
      else if (k === 'on') Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
      else if (k === 'dataset') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k in el && typeof v !== 'string' && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    for (let i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  };
  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  UI.$ = function (sel, root) { return (root || document).querySelector(sel); };
  UI.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  UI.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  UI.mount = function (el) { UI.clear(el); for (let i = 1; i < arguments.length; i++) append(el, arguments[i]); return el; };

  /** Escapes text for the rare case you must build an HTML string. */
  UI.escapeHtml = function (value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /** Small static icon set (trusted markup). */
  const ICONS = {
    search: '<path d="M11 19a8 8 0 1 1 5.3-14 8 8 0 0 1-5.3 14Zm10 2-4.4-4.4" />',
    plus: '<path d="M12 5v14M5 12h14" />',
    x: '<path d="M18 6 6 18M6 6l12 12" />',
    check: '<path d="m5 12 5 5L20 7" />',
    menu: '<path d="M4 6h16M4 12h16M4 18h16" />',
    chevron: '<path d="m9 6 6 6-6 6" />',
    down: '<path d="m6 9 6 6 6-6" />',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z" />',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4L4 5Z" />',
    download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" />',
    upload: '<path d="M12 20V9m0 0 4 4m-4-4-4 4M5 4h14" />',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />',
    home: '<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4v-9Z" />',
    users: '<path d="M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8" />',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />',
    calendar: '<path d="M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4h4" />',
    settings: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v18M4 7.5l8 4.5 8-4.5" />',
    card: '<path d="M3 7h18v10H3zM3 11h18M7 15h3" />',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />',
    file: '<path d="M14 3H6v18h12V7l-4-4Zm0 0v4h4" />',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />',
    mail: '<path d="M4 6h16v12H4zM4 7l8 6 8-6" />',
    clock: '<path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />',
    alert: '<path d="M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />',
    info: '<path d="M12 16v-4m0-4h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />',
    grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />',
    copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1" />',
    play: '<path d="m7 4 13 8-13 8V4Z" />',
    pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" />',
    sheet: '<path d="M4 3h16v18H4zM4 9h16M4 15h16M10 3v18" />',
    sun: '<path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />',
    image: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5" /><path d="M15.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />'
  };
  UI.icon = function (name, cls) {
    const span = document.createElement('span');
    span.className = 'icon' + (cls ? ' ' + cls : '');
    span.setAttribute('aria-hidden', 'true');
    // Static markup from ICONS only (own keys; unknown names fall back to "info").
    const path = Object.prototype.hasOwnProperty.call(ICONS, name) ? ICONS[name] : ICONS.info;
    span.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
    span.style.display = 'inline-flex';
    return span;
  };

  // ------------------------------------------------------------ formatting
  // Locale and currency used by every formatter. Production pages set them from the
  // company branding (UI.brand.apply → Settings → Branding); mockups keep these.
  const FORMAT = { locale: 'en-IN', currency: 'INR' };
  function validLocale(tag) {
    try { return typeof tag === 'string' && !!tag && Intl.NumberFormat.supportedLocalesOf([tag]).length > 0; } catch (e) { return false; }
  }
  UI.format = {
    /** Sets the default { locale, currency } for all formatters; invalid values are ignored. */
    setDefaults: function (o) {
      if (o && validLocale(o.locale)) FORMAT.locale = o.locale;
      if (o && /^[A-Z]{3}$/.test(o.currency || '')) FORMAT.currency = o.currency;
    },
    /** The current default locale: pass it to toLocaleString() and Intl in page code. */
    locale: function () { return FORMAT.locale; },
    currency: function () { return FORMAT.currency; },
    money: function (n, currency, locale) {
      if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—';
      try {
        return new Intl.NumberFormat(locale || FORMAT.locale, { style: 'currency', currency: currency || FORMAT.currency, maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n));
      } catch (e) { return String(n); }
    },
    number: function (n, opts) {
      if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—';
      return new Intl.NumberFormat(FORMAT.locale, opts || {}).format(Number(n));
    },
    compact: function (n) {
      if (n === null || n === undefined || isNaN(Number(n))) return '—';
      return new Intl.NumberFormat(FORMAT.locale, { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n));
    },
    percent: function (n, digits) {
      if (n === null || n === undefined || isNaN(Number(n))) return '—';
      return (Number(n) * 100).toFixed(digits === undefined ? 0 : digits) + '%';
    },
    /** ISO string (as returned by google.script.run) → readable date. */
    date: function (iso, opts) {
      if (!iso) return '—';
      // A bare yyyy-MM-dd is a calendar date, not a UTC instant: read it as local midnight so it
      // doesn't show as the day before west of UTC.
      const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
      const d = ymd ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])) : new Date(iso);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString(FORMAT.locale, opts || { day: 'numeric', month: 'short', year: 'numeric' });
    },
    dateTime: function (iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleString(FORMAT.locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    },
    relative: function (iso) {
      if (!iso) return '—';
      const diff = (new Date(iso).getTime() - Date.now()) / 1000;
      const abs = Math.abs(diff);
      const rtf = new Intl.RelativeTimeFormat(FORMAT.locale, { numeric: 'auto' });
      if (abs < 60) return rtf.format(Math.round(diff), 'second');
      if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
      if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
      if (abs < 2592000) return rtf.format(Math.round(diff / 86400), 'day');
      return UI.format.date(iso);
    },
    /** E.164 digits (as stored by normalizePhone_) → readable, e.g. 919876543210 → +91 98765 43210. */
    phone: function (digits) {
      const d = String(digits || '').replace(/\D/g, '');
      if (!d) return '—';
      if (d.length === 12 && d.indexOf('91') === 0) return '+91 ' + d.slice(2, 7) + ' ' + d.slice(7);
      return '+' + d;
    },
    initials: function (name) {
      return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0); }).join('') || '?';
    }
  };

  /** Stable avatar color per name (uses the chart series tokens). */
  UI.avatar = function (name, size) {
    let hash = 0;
    String(name || '').split('').forEach(function (c) { hash = (hash * 31 + c.charCodeAt(0)) >>> 0; });
    return UI.h('span', { class: 'avatar' + (size === 'sm' ? ' avatar-sm' : ''), style: { background: 'var(--series-' + ((hash % 7) + 1) + ')' }, title: name, 'aria-hidden': 'true' }, UI.format.initials(name));
  };

  UI.badge = function (text, variant) {
    return UI.h('span', { class: 'badge' + (variant ? ' badge-' + variant : '') }, text);
  };

  // ------------------------------------------------------------ utilities
  UI.debounce = function (fn, ms) {
    let t;
    return function () {
      const args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms || 250);
    };
  };

  /** localStorage that never throws (private mode, blocked storage, sandbox). */
  UI.storage = {
    get: function (key, fallback) {
      try { const v = global.localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { global.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    remove: function (key) { try { global.localStorage.removeItem(key); } catch (e) { /* ignore */ } }
  };

  /**
   * Saves text returned by the server (e.g. records.export CSV) as a file.
   * Works in HTML Service: the IFRAME sandbox includes allow-downloads.
   * A UTF-8 BOM is added for CSV so Excel shows ₹ and non-Latin text correctly.
   */
  UI.download = function (filename, text, type) {
    const mime = type || 'text/csv;charset=utf-8';
    const blob = new Blob([/csv/.test(mime) ? '﻿' + text : text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.target = '_self'; // pages use <base target="_top">: keep the download in this frame
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  };

  /**
   * Copies text and says whether it worked. HTML Service pages run in a sandboxed frame where the
   * Clipboard API can be refused; then the older copy command is tried, and if the browser blocks
   * that too, the text is shown selected in a dialog so the person can copy it by hand.
   * @param {string} text
   * @param {{success?:string, label?:string, toast?:boolean}} [opts] success = toast text ('Copied');
   *   label = dialog title; toast: false = no success toast
   * @return {Promise<boolean>} true when the text reached the clipboard
   */
  UI.copy = function (text, opts) {
    const o = opts || {};
    const value = String(text === null || text === undefined ? '' : text);
    const copied = function () {
      if (o.toast !== false) UI.toast(o.success || 'Copied', { type: 'success', timeout: 1500 });
      return true;
    };
    const command = function () {
      const ta = UI.h('textarea', { class: 'sr-only', readonly: true, 'aria-hidden': 'true', tabindex: '-1' });
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    };
    const byHand = function () {
      const ta = UI.h('textarea', { class: 'textarea', readonly: true, rows: 3, 'aria-label': o.label || 'Text to copy' });
      ta.value = value;
      UI.modal({ title: o.label || 'Copy this text', body: [UI.h('p', { class: 'muted small' }, 'Your browser did not allow copying. Select the text and press Ctrl+C (⌘C on a Mac).'), ta],
        actions: [{ label: 'Done', variant: 'primary' }] });
      setTimeout(function () { ta.focus(); ta.select(); }, 0);
      return false;
    };
    const clip = global.navigator && global.navigator.clipboard;
    const first = clip && global.isSecureContext !== false ? clip.writeText(value) : Promise.reject(new Error('no clipboard'));
    return first.then(copied, function () { return command() ? copied() : byHand(); });
  };

  UI.uid = function (prefix) { return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9); };

  // ------------------------------------------------------------ theme
  UI.theme = {
    KEY: 'kit-ui-theme',
    get: function () { return UI.storage.get(this.KEY, 'system'); },
    set: function (mode) {
      const root = document.documentElement;
      if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme', mode);
      else root.removeAttribute('data-theme');
      UI.storage.set(this.KEY, mode);
      document.dispatchEvent(new CustomEvent('themechange', { detail: { mode: mode } }));
    },
    effective: function () {
      const m = document.documentElement.getAttribute('data-theme');
      if (m) return m;
      return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    cycle: function () {
      const order = ['system', 'light', 'dark'];
      this.set(order[(order.indexOf(this.get()) + 1) % order.length]);
      return this.get();
    },
    /**
     * ?kit-theme=light|dark|system — or window.KIT_THEME in frames without a
     * URL query (srcdoc) — is applied without being saved. Used by the visual
     * browser's demo frames.
     */
    init: function () {
      let forced = global.KIT_THEME || null;
      try { if (!forced) forced = new URLSearchParams(global.location.search).get('kit-theme'); } catch (e) { /* no URL API */ }
      if (forced === 'light' || forced === 'dark') document.documentElement.setAttribute('data-theme', forced);
      else if (forced === 'system') document.documentElement.removeAttribute('data-theme');
      else this.set(this.get());
    }
  };

  // ------------------------------------------------------------ toasts
  let toastRegion = null;
  UI.toast = function (message, opts) {
    const o = opts || {};
    if (!toastRegion) {
      toastRegion = UI.h('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(toastRegion);
    }
    const icons = { success: '✓', danger: '!', warning: '!', info: 'i' };
    const type = o.type || 'info';
    const close = function () { if (node.parentNode) node.parentNode.removeChild(node); };
    const node = UI.h('div', { class: 'toast toast-' + type },
      UI.h('span', { class: 'toast-icon', 'aria-hidden': 'true' }, icons[type] || 'i'),
      UI.h('span', { class: 'toast-msg' }, message),
      o.action ? UI.h('button', { type: 'button', on: { click: function () { close(); o.action.onClick(); } } }, o.action.label) : null,
      UI.h('button', { type: 'button', 'aria-label': 'Dismiss', on: { click: close } }, '×')
    );
    if (type === 'danger') node.setAttribute('role', 'alert');
    toastRegion.appendChild(node);
    if (o.timeout !== 0) setTimeout(close, o.timeout || (type === 'danger' ? 7000 : 4000));
    return { close: close };
  };

  // ------------------------------------------------------------ overlays
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function trapFocus(container, onEscape) {
    const previous = document.activeElement;
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); onEscape(); return; }
      if (e.key !== 'Tab') return;
      const items = UI.$$(FOCUSABLE, container).filter(function (n) { return n.offsetParent !== null; });
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    container.addEventListener('keydown', onKey);
    setTimeout(function () {
      const target = container.querySelector('[autofocus]') || UI.$$(FOCUSABLE, container)[0];
      if (target) target.focus();
    }, 0);
    return function release() {
      container.removeEventListener('keydown', onKey);
      if (previous && previous.focus) previous.focus();
    };
  }

  /**
   * Modal dialog. body: Node or string. actions: [{label, variant, onClick(close, button) }]
   * (button = the clicked button, e.g. for UI.busy). Returns { close, root, body }.
   */
  UI.modal = function (opts) {
    const o = opts || {};
    const titleId = UI.uid('modal-title');
    let release = function () {};
    const close = function () {
      release();
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      if (o.onClose) o.onClose();
    };
    const bodyEl = UI.h('div', { class: 'modal-body' }, o.body);
    const footer = (o.actions || []).length ? UI.h('div', { class: 'modal-footer' }, o.actions.map(function (a) {
      return UI.h('button', { type: 'button', class: 'btn' + (a.variant ? ' btn-' + a.variant : ''), on: { click: function (e) { a.onClick ? a.onClick(close, e.currentTarget) : close(); } } }, a.label);
    })) : null;
    const modal = UI.h('div', { class: 'modal' + (o.size === 'lg' ? ' modal-lg' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
      UI.h('div', { class: 'modal-header' },
        UI.h('h2', { id: titleId }, o.title || ''),
        UI.h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Close', on: { click: close } }, UI.icon('x'))),
      bodyEl, footer);
    const backdrop = UI.h('div', { class: 'modal-backdrop', on: { mousedown: function (e) { if (e.target === backdrop && o.dismissible !== false) close(); } } }, modal);
    document.body.appendChild(backdrop);
    release = trapFocus(modal, function () { if (o.dismissible !== false) close(); });
    return { close: close, root: modal, body: bodyEl };
  };

  /** Promise<boolean> confirmation, e.g. before deletes. */
  UI.confirm = function (opts) {
    const o = opts || {};
    return new Promise(function (resolve) {
      let answered = false;
      const m = UI.modal({
        title: o.title || 'Are you sure?',
        body: UI.h('p', { class: 'text-2', style: { margin: 0 } }, o.message || ''),
        onClose: function () { if (!answered) resolve(false); },
        actions: [
          { label: o.cancelText || 'Cancel', onClick: function (close) { answered = true; resolve(false); close(); } },
          { label: o.confirmText || 'Confirm', variant: o.danger ? 'danger' : 'primary', onClick: function (close) { answered = true; resolve(true); close(); } }
        ]
      });
      return m;
    });
  };

  /** Side drawer for record details and settings. Returns { close, body, footer }. */
  UI.drawer = function (opts) {
    const o = opts || {};
    const titleId = UI.uid('drawer-title');
    let release = function () {};
    const close = function () {
      release();
      [backdrop, panel].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      if (o.onClose) o.onClose();
    };
    const bodyEl = UI.h('div', { class: 'drawer-body' }, o.body);
    const footerEl = UI.h('div', { class: 'drawer-footer' }, o.footer || null);
    if (!o.footer) footerEl.hidden = true;
    const panel = UI.h('aside', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, style: o.width ? { width: 'min(' + o.width + 'px, 100vw)' } : null },
      UI.h('div', { class: 'drawer-header' },
        UI.h('h2', { id: titleId }, o.title || ''),
        UI.h('button', { type: 'button', class: 'btn btn-ghost btn-icon btn-sm', 'aria-label': 'Close', on: { click: close } }, UI.icon('x'))),
      bodyEl, footerEl);
    const backdrop = UI.h('div', { class: 'drawer-backdrop', on: { click: close } });
    document.body.appendChild(backdrop);
    document.body.appendChild(panel);
    release = trapFocus(panel, close);
    return { close: close, body: bodyEl, footer: footerEl, root: panel };
  };

  /** Dropdown menu anchored to a button. items: [{label, onClick, danger, separator}] */
  UI.menu = function (anchor, items) {
    const rect = anchor.getBoundingClientRect();
    const menu = UI.h('div', { class: 'menu', role: 'menu' }, items.map(function (it) {
      if (it.separator) return UI.h('hr');
      return UI.h('button', { type: 'button', role: 'menuitem', class: it.danger ? 'danger' : '', on: { click: function () { close(); it.onClick(); } } }, it.icon ? UI.icon(it.icon) : null, it.label);
    }));
    menu.style.top = (rect.bottom + global.scrollY + 4) + 'px';
    menu.style.left = Math.max(8, Math.min(rect.left + global.scrollX, global.innerWidth - 200)) + 'px';
    document.body.appendChild(menu);
    function onDoc(e) { if (!menu.contains(e.target) && e.target !== anchor) close(); }
    function onKey(e) {
      const btns = UI.$$('button', menu);
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'Escape') { close(); anchor.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
    }
    function close() {
      document.removeEventListener('mousedown', onDoc);
      menu.removeEventListener('keydown', onKey);
      if (menu.parentNode) menu.parentNode.removeChild(menu);
    }
    setTimeout(function () { document.addEventListener('mousedown', onDoc); }, 0);
    menu.addEventListener('keydown', onKey);
    const first = menu.querySelector('button');
    if (first) first.focus();
    return { close: close };
  };

  /**
   * Keyboard and state for a role="tablist" of role="tab" buttons with data-tab names (WAI-ARIA APG
   * tabs, automatic activation): one tab in the Tab order, ←/→/Home/End move and select.
   * @param {HTMLElement} list the tablist element
   * @param {function(string)} onSelect called with the chosen tab's data-tab
   * @return {{select: function(string)}} select(name) marks a tab without calling onSelect
   */
  UI.tabs = function (list, onSelect) {
    const all = function () { return UI.$$('[role="tab"]', list); };
    const mark = function (name, focus) {
      all().forEach(function (t) {
        const on = t.dataset.tab === name;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
    };
    const choose = function (t, focus) { mark(t.dataset.tab, focus); onSelect(t.dataset.tab); };
    list.addEventListener('click', function (e) {
      const t = e.target.closest('[role="tab"]');
      if (t && list.contains(t)) choose(t, false);
    });
    list.addEventListener('keydown', function (e) {
      const tabs = all(), i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      const j = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      choose(tabs[j], true);
    });
    const first = all().filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || all()[0];
    if (first) mark(first.dataset.tab, false);
    return { select: function (name) { mark(name, false); } };
  };

  // ------------------------------------------------------------ forms
  /** Plain object from a form (checkboxes → booleans, multi-selects → arrays). */
  UI.formData = function (form) {
    const out = {};
    UI.$$('input,select,textarea', form).forEach(function (el) {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') { out[el.name] = el.checked; return; }
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; return; }
      if (el.type === 'file') return;
      if (el.multiple && el.tagName === 'SELECT') { out[el.name] = UI.$$('option', el).filter(function (o) { return o.selected; }).map(function (o) { return o.value; }); return; }
      out[el.name] = el.value;
    });
    return out;
  };

  /** Shows server VALIDATION details ({ field: message }) next to inputs. */
  UI.showFieldErrors = function (form, details) {
    UI.clearFieldErrors(form);
    let first = null;
    Object.keys(details || {}).forEach(function (name) {
      const input = form.querySelector('[name="' + CSS.escape(name) + '"]');
      if (!input) return;
      const field = input.closest('.field') || input.parentNode;
      field.classList.add('has-error');
      input.setAttribute('aria-invalid', 'true');
      const id = UI.uid('err');
      const msg = UI.h('div', { class: 'error-text', id: id }, details[name]);
      const prev = input.getAttribute('aria-describedby'); // keep a help line's id: both are read out
      input.setAttribute('aria-describedby', prev ? prev + ' ' + id : id);
      field.appendChild(msg);
      if (!first) first = input;
    });
    if (first) first.focus();
  };
  UI.clearFieldErrors = function (form) {
    UI.$$('.field.has-error', form).forEach(function (f) { f.classList.remove('has-error'); });
    UI.$$('.error-text', form).forEach(function (n) {
      UI.$$('[aria-describedby]', form).forEach(function (input) {
        const ids = input.getAttribute('aria-describedby').split(/\s+/).filter(function (x) { return x && x !== n.id; });
        if (ids.length) input.setAttribute('aria-describedby', ids.join(' ')); else input.removeAttribute('aria-describedby');
      });
      n.remove();
    });
    UI.$$('[aria-invalid]', form).forEach(function (n) { n.removeAttribute('aria-invalid'); });
  };

  /** Disables a button and shows a spinner while `promise` runs. */
  UI.busy = function (button, promise, busyLabel) {
    const original = Array.prototype.slice.call(button.childNodes);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    UI.mount(button, UI.h('span', { class: 'spinner', 'aria-hidden': 'true' }), busyLabel || 'Working…');
    const restore = function () { button.disabled = false; button.removeAttribute('aria-busy'); UI.mount(button, original); };
    return Promise.resolve(promise).then(function (v) { restore(); return v; }, function (e) { restore(); throw e; });
  };

  // ------------------------------------------------------------ states
  UI.emptyState = function (title, text, action) {
    return UI.h('div', { class: 'empty-state' },
      UI.h('div', { class: 'icon', 'aria-hidden': 'true' }, '∅'),
      UI.h('h3', null, title), text ? UI.h('p', { style: { margin: 0 } }, text) : null,
      action ? UI.h('button', { type: 'button', class: 'btn btn-primary', on: { click: action.onClick } }, action.label) : null);
  };
  UI.errorState = function (error, onRetry) {
    const e = error || {};
    return UI.h('div', { class: 'error-state', role: 'alert' },
      UI.h('div', { class: 'icon', 'aria-hidden': 'true' }, '!'),
      UI.h('h3', null, e.code === 'FORBIDDEN' ? 'No access' : 'Could not load data'),
      UI.h('p', { style: { margin: 0 } }, e.message || 'Something went wrong.'),
      onRetry ? UI.h('button', { type: 'button', class: 'btn', on: { click: onRetry } }, UI.icon('refresh'), 'Try again') : null);
  };
  UI.skeletonRows = function (tbody, rows, cols) {
    UI.clear(tbody);
    for (let r = 0; r < rows; r++) {
      const tr = UI.h('tr');
      for (let c = 0; c < cols; c++) tr.appendChild(UI.h('td', null, UI.h('span', { class: 'skeleton', style: { width: (40 + ((r * 7 + c * 13) % 50)) + '%' } })));
      tbody.appendChild(tr);
    }
  };

  // ------------------------------------------------------------ keyboard
  const shortcuts = [];
  UI.shortcut = function (combo, handler, description) {
    shortcuts.push({ combo: combo.toLowerCase(), handler: handler, description: description });
  };
  UI.shortcuts = function () { return shortcuts.slice(); };
  document.addEventListener('keydown', function (e) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    const key = (e.ctrlKey || e.metaKey ? 'mod+' : '') + (e.shiftKey && e.key.length > 1 ? 'shift+' : '') + e.key.toLowerCase();
    shortcuts.forEach(function (s) {
      if (s.combo === key && (!typing || s.combo.indexOf('mod+') === 0 || s.combo === 'escape')) { e.preventDefault(); s.handler(e); }
    });
  });

  // ------------------------------------------------------------ branding
  /*
   * Company branding from the server (boot.brand, built by Branding.gs): name, logo,
   * primary colour, locale and currency. Whatever colour an admin picks is adjusted so
   * text on it, and links in it, keep at least 4.5:1 contrast (WCAG 2.2 AA) in light and
   * dark themes; the result overrides the --primary tokens of ui.css.
   */
  function hexRgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }
  function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function mixRgb(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }
  function lum(c) {
    const l = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  }
  function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /** Moves c toward `target` in small steps until it has `min` contrast against every colour in `against`. */
  function reach(c, target, against, min) {
    for (let i = 0; i <= 40; i++) {
      const m = mixRgb(c, target, i / 40);
      if (against.every(function (bg) { return ratio(m, bg) >= min; })) return m;
    }
    return target;
  }
  const WHITE = [255, 255, 255], BLACK = [0, 0, 0], DARK_INK = '#0b1220';
  const DEFAULT_COLOR = '#0f766e'; // ui.css's own tokens are hand-tuned for this colour: keep them
  let currentBrand = null;
  const LIGHT_BG = [hexRgb('#ffffff'), hexRgb('#f5f6f8')]; // --surface and --bg in ui.css (light)
  const DARK_BG = [hexRgb('#161a20'), hexRgb('#0e1115')];  // --surface and --bg in ui.css (dark)

  UI.brand = {
    /** Contrast ratio of two #rrggbb colours (1 to 21). */
    contrast: function (a, b) { return ratio(hexRgb(a), hexRgb(b)); },

    /** Light and dark --primary token values for a #rrggbb colour, or null for anything else. */
    palette: function (hex) {
      if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return null;
      const base = hexRgb(hex);
      const p = reach(base, BLACK, LIGHT_BG, 4.5);
      const soft = mixRgb(base, WHITE, 0.88);
      const pd = reach(base, WHITE, DARK_BG, 4.5);
      return {
        light: {
          '--primary': rgbHex(p), '--primary-hover': rgbHex(mixRgb(p, BLACK, 0.15)),
          '--primary-ink': ratio(p, WHITE) >= 4.5 ? '#ffffff' : DARK_INK,
          '--primary-soft': rgbHex(soft), '--primary-soft-ink': rgbHex(reach(p, BLACK, [soft], 4.5))
        },
        dark: {
          '--primary': rgbHex(pd), '--primary-hover': rgbHex(mixRgb(pd, WHITE, 0.2)),
          '--primary-ink': ratio(pd, hexRgb(DARK_INK)) >= ratio(pd, WHITE) ? DARK_INK : '#ffffff',
          '--primary-soft': 'rgba(' + pd.map(Math.round).join(', ') + ', 0.13)',
          '--primary-soft-ink': rgbHex(reach(mixRgb(pd, WHITE, 0.3), WHITE, DARK_BG, 7))
        }
      };
    },

    /**
     * Applies boot.brand: colour tokens (same selectors as ui.css, so the theme switch
     * keeps working) and formatter defaults. Call again with new values for a live preview.
     */
    apply: function (brand) {
      const b = brand || {};
      UI.format.setDefaults({ locale: b.locale, currency: b.currency });
      const knownPresets = ['normal-corporate', 'modern-saas', 'emerald-botanical', 'sunset-agency', 'aurora-executive', 'obsidian-glass', 'champagne-gold', 'neo-brutalist', 'cyber-hud', 'claymorphic'];
      if (b.themePreset && knownPresets.indexOf(b.themePreset) !== -1) {
        document.documentElement.setAttribute('data-theme-preset', b.themePreset);
      } else {
        document.documentElement.removeAttribute('data-theme-preset');
      }
      const pal = String(b.color || '').toLowerCase() === DEFAULT_COLOR ? null : UI.brand.palette(b.color);
      let style = document.getElementById('kit-brand');
      if (!pal) { if (style) style.remove(); return; }
      const decl = function (o) { return Object.keys(o).map(function (k) { return k + ': ' + o[k] + ';'; }).join(' '); };
      if (!style) { style = document.createElement('style'); style.id = 'kit-brand'; document.head.appendChild(style); }
      // Only computed hex/rgba values reach the stylesheet (the input passed the #rrggbb check).
      style.textContent = ':root, :root[data-theme-preset] { ' + decl(pal.light) + ' }\n' +
        '@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]), :root[data-theme-preset]:not([data-theme="light"]) { ' + decl(pal.dark) + ' } }\n' +
        ':root[data-theme="dark"], :root[data-theme-preset][data-theme="dark"] { ' + decl(pal.dark) + ' }';
    },

    /** This page's branding: boot.brand in production (Branding.gs), MockData.brand in mockups. */
    current: function () {
      if (currentBrand) return currentBrand;
      const boot = UI.boot();
      const b = boot.brand;
      // boot.brand (server) → a boot without brand still names the app → sample brand in mockups.
      const found = b && typeof b === 'object' ? b : boot.appName ? { appName: boot.appName }
        : ((global.MockData && global.MockData.brand) || null);
      // Called from <head> (before <body data-boot> exists) there is nothing to read yet: don't cache that.
      if (found || document.body) currentBrand = found || {};
      return found || {};
    },

    /** Applies new branding now (Settings preview, after saving) and lets shells redraw (event "kit:brand"). */
    set: function (brand) {
      currentBrand = Object.assign({}, brand || {});
      UI.brand.apply(currentBrand);
      document.dispatchEvent(new CustomEvent('kit:brand', { detail: currentBrand }));
    },

    /** The logo as an <img> (https: or data:image URL), else the name's first letter on a coloured tile. */
    logo: function (brand, size) {
      const b = brand || {};
      const px = (size || 28) + 'px';
      const src = String(b.logo || '');
      if (/^https:\/\/\S+$/i.test(src) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) {
        return UI.h('img', { class: 'logo-img', src: src, alt: '', style: { width: px, height: px } });
      }
      return UI.h('span', { class: 'logo brand-tile', 'aria-hidden': 'true', style: { width: px, height: px, fontSize: Math.round((size || 28) / 2) + 'px' } },
        UI.format.initials(b.appName || 'App').slice(0, 1) || 'A');
    }
  };

  // ------------------------------------------------------------ pictures (modules/Images.gs, recipe 36)
  /*
   * A picture reference in page data is one of:
   *   https://…                                   a public image URL, shown as it is
   *   data:image/(png|jpeg|webp|gif);base64,…     the bytes themselves (an uploaded logo, a preview)
   *   app-image:<id>                              a private picture of this app: fetched once per page
   *                                               with gasRun('images.get', { id }) (a data: URI)
   * Anything else (javascript:, http:, SVG) is refused and shows the fallback tile. Apps Script
   * cannot serve image files from a web app, so private pictures travel as data: URIs (recipe 36).
   */
  const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  const IMAGE_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const IMAGE_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
  const imageCache = {};

  /** True for an https: URL or a data:image URI of an allowed type. */
  UI.imageSrcOk = function (src) {
    const s = String(src || '');
    return /^https:\/\/[^\s"'<>\\]+$/i.test(s) || IMAGE_DATA.test(s);
  };
  /** The id in "app-image:<id>", or null. */
  UI.imageRef = function (src) {
    const m = /^app-image:([A-Za-z0-9_-]{1,64})$/.exec(String(src || ''));
    return m ? m[1] : null;
  };
  /** Resolves a private picture to a data: URI: one server call per id per page; a failure is retried next time. */
  UI.resolveImage = function (id) {
    if (!imageCache[id]) {
      if (typeof global.gasRun !== 'function') return Promise.reject(new Error('gasRun is not available on this page.'));
      imageCache[id] = global.gasRun('images.get', { id: id }).then(function (r) {
        if (!r || !IMAGE_DATA.test(String(r.dataUri))) throw new Error('The server did not return a picture.');
        return r.dataUri;
      });
      imageCache[id].catch(function () { delete imageCache[id]; });
    }
    return imageCache[id];
  };
  /** Forgets cached private pictures (after an upload replaced or deleted one). */
  UI.forgetImage = function (id) { if (id) delete imageCache[id]; else Object.keys(imageCache).forEach(function (k) { delete imageCache[k]; }); };

  /**
   * A picture box for any reference above. Missing, refused or broken pictures show a tile with
   * `label`'s initials (or a file icon). The box keeps its size while a private picture loads.
   * @param {string} src https URL, data:image URI or app-image:<id>
   * @param {{alt?:string, width?:number|string, height?:number|string, fit?:'cover'|'contain', label?:string, className?:string}} [opts]
   * @return {HTMLElement} <span class="ui-img-box"> with an <img> or the fallback inside
   */
  UI.image = function (src, opts) {
    const o = opts || {};
    const style = {};
    ['width', 'height'].forEach(function (k) { if (o[k]) style[k] = typeof o[k] === 'number' ? o[k] + 'px' : String(o[k]); });
    const box = UI.h('span', { class: 'ui-img-box' + (o.className ? ' ' + o.className : ''), style: style });
    const fallback = function () {
      UI.mount(box, UI.h('span', { class: 'ui-img-fallback', role: o.alt ? 'img' : null, 'aria-label': o.alt || null, 'aria-hidden': o.alt ? null : 'true' },
        o.label ? (UI.format.initials(o.label).slice(0, 2) || '?') : UI.icon('file')));
      box.classList.remove('is-loading');
      box.classList.add('is-missing');
    };
    const id = UI.imageRef(src);
    if (!id && !UI.imageSrcOk(src)) { fallback(); return box; }
    const img = UI.h('img', { alt: o.alt || '', loading: 'lazy', decoding: 'async', style: { objectFit: o.fit || 'cover' } });
    img.addEventListener('error', fallback);
    box.appendChild(img);
    if (id) {
      box.classList.add('is-loading');
      UI.resolveImage(id).then(function (uri) { img.src = uri; box.classList.remove('is-loading'); }, fallback);
    } else {
      img.src = src;
    }
    return box;
  };

  /**
   * Makes a picture file small enough to upload. Pictures that already fit (bytes and longest side)
   * are kept as they are; others are drawn on a canvas at most `maxSide` pixels on the longest side
   * and encoded (canvas.toBlob) as WebP, JPEG or PNG — the first allowed type the browser really
   * produces (toBlob falls back to PNG for types it can't write) — at falling quality, then smaller,
   * until the result is at most `maxBytes`. JPEG gets a white background (no transparency); an
   * animated GIF that must shrink keeps only its first frame.
   * @param {File|Blob} file
   * @param {{maxSide?:number, maxBytes?:number, types?:string[], accept?:string[]}} [opts] defaults 1600 px, 900 KB,
   *   types (allowed results) PNG/JPEG/WebP/GIF, accept (allowed files) = types; a file of an accepted type that is
   *   not an allowed result is always re-encoded (e.g. a GIF for a PNG/JPEG/WebP-only logo)
   * @return {Promise<{name:string, mimeType:string, base64:string, dataUrl:string, bytes:number, width:number, height:number, resized:boolean}>}
   *   rejects with { code: 'VALIDATION', message } for other types or pictures it can't shrink
   */
  UI.prepareImage = function (file, opts) {
    const o = Object.assign({ maxSide: 1600, maxBytes: 900 * 1024, types: IMAGE_TYPES }, opts || {});
    const accept = o.accept || o.types;
    const invalid = function (message) { const e = new Error(message); e.code = 'VALIDATION'; return e; };
    const names = accept.map(function (t) { return { 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'image/webp': 'WebP', 'image/gif': 'GIF' }[t] || t; });
    if (!file || accept.indexOf(file.type) === -1) return Promise.reject(invalid('Use a ' + names.slice(0, -1).join(', ') + (names.length > 1 ? ' or ' : '') + names[names.length - 1] + ' picture.'));
    const readUrl = function (blob) {
      return new Promise(function (resolve, reject) {
        const r = new FileReader();
        r.onload = function () { resolve(String(r.result)); };
        r.onerror = function () { reject(invalid('Could not read the picture.')); };
        r.readAsDataURL(blob);
      });
    };
    const open = function (url) {
      return new Promise(function (resolve, reject) {
        const im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = function () { reject(invalid('This file is not a picture the browser can open.')); };
        im.src = url;
      });
    };
    const named = function (type) { return String(file.name || 'picture').replace(/\.[A-Za-z0-9]{1,5}$/, '') + '.' + IMAGE_EXT[type]; };
    const result = function (blob, url, w, h, resized) {
      return { name: named(blob.type), mimeType: blob.type, base64: url.split(',')[1] || '', dataUrl: url, bytes: blob.size, width: w, height: h, resized: resized };
    };
    const encode = function (im, w, h, type, quality) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      if (type === 'image/jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }
      g.drawImage(im, 0, 0, w, h);
      return new Promise(function (resolve) { c.toBlob(resolve, type, quality); });
    };
    return readUrl(file).then(open).then(function (im) {
      const w0 = im.naturalWidth, h0 = im.naturalHeight;
      if (!w0 || !h0) throw invalid('This picture has no size.');
      if (o.types.indexOf(file.type) !== -1 && file.size <= o.maxBytes && Math.max(w0, h0) <= o.maxSide) return readUrl(file).then(function (url) { return result(file, url, w0, h0, false); });
      const outTypes = ['image/webp', 'image/jpeg', 'image/png'].filter(function (t) { return o.types.indexOf(t) !== -1; });
      const tries = [];
      outTypes.forEach(function (t) { (t === 'image/png' ? [1] : [0.86, 0.72, 0.58]).forEach(function (q) { tries.push([t, q]); }); });
      let side = Math.min(o.maxSide, Math.max(w0, h0));
      const atSize = function (step) {
        const scale = side / Math.max(w0, h0);
        const w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
        const next = function (i) {
          if (i >= tries.length) {
            if (step >= 6 || side < 64) throw invalid('Could not make this picture small enough. Try a smaller one.');
            side = Math.round(side * 0.75);
            return atSize(step + 1);
          }
          return encode(im, w, h, tries[i][0], tries[i][1]).then(function (blob) {
            if (blob && blob.type === tries[i][0] && blob.size <= o.maxBytes) return readUrl(blob).then(function (url) { return result(blob, url, w, h, true); });
            return next(i + 1);
          });
        };
        return next(0);
      };
      return atSize(0);
    });
  };

  /**
   * Opens the file chooser for one picture and prepares it (UI.prepareImage). Call it from a click.
   * Resolves null when the person cancels.
   */
  UI.pickImage = function (opts) {
    const types = (opts && (opts.accept || opts.types)) || IMAGE_TYPES;
    return new Promise(function (resolve, reject) {
      const input = UI.h('input', { type: 'file', accept: types.join(','), class: 'sr-only', tabindex: '-1', 'aria-hidden': 'true' });
      const finish = function () { if (input.parentNode) input.remove(); };
      input.addEventListener('change', function () {
        const f = input.files && input.files[0];
        finish();
        if (!f) { resolve(null); return; }
        UI.prepareImage(f, opts).then(resolve, reject);
      });
      input.addEventListener('cancel', function () { finish(); resolve(null); });
      document.body.appendChild(input);
      input.click();
    });
  };

  // ------------------------------------------------------------ session (password sign-in)
  /*
   * Password sign-in (modules/Accounts.gs). HtmlService pages have no cookies the server can
   * read, so the session token is kept in this page's sessionStorage ("Keep me signed in":
   * localStorage) and sent as the third argument of api(). When storage is blocked (private
   * windows, blocked site data) the token lives in memory for this page only.
   * With Google sign-in (the default) nothing here is used.
   */
  const SESSION_KEY = 'kit-session';
  const TOKEN_RE = /^[0-9a-f]{64}$/;
  let memoryToken = '';
  UI.session = {
    /** The current session token, or ''. */
    token: function () {
      let t = memoryToken;
      try { t = global.sessionStorage.getItem(SESSION_KEY) || global.localStorage.getItem(SESSION_KEY) || memoryToken; } catch (e) { /* storage blocked */ }
      return TOKEN_RE.test(t || '') ? t : '';
    },
    /** Keeps a token from auth.login; `remember` = survive closing the tab (localStorage). */
    set: function (token, remember) {
      memoryToken = TOKEN_RE.test(token || '') ? token : '';
      try {
        global.sessionStorage.removeItem(SESSION_KEY);
        global.localStorage.removeItem(SESSION_KEY);
        if (memoryToken) (remember ? global.localStorage : global.sessionStorage).setItem(SESSION_KEY, memoryToken);
      } catch (e) { /* memory only */ }
    },
    clear: function () { UI.session.set('', false); },
    /** Set by AppShell.html: returns a Promise that page calls wait for (the sign-in screen), or null. */
    ensure: null,
    /** Set by AppShell.html: called on UNAUTHENTICATED; resolves once the user has signed in again. */
    onExpired: null
  };

  // ------------------------------------------------------------ server calls
  /**
   * Calls the single server entry point api(action, payload, sessionToken) from Api.gs and
   * returns a Promise. Resolves with `data`; rejects with { code, message, details }.
   * In mockups (no google.script.run) it calls MockServer from mock.js.
   * With password sign-in, calls wait until the user has signed in, and a call answered
   * UNAUTHENTICATED (session ended) is retried once after signing in again; auth.* calls
   * never wait.
   */
  function gasRun(action, payload) {
    const isAuth = typeof action === 'string' && action.indexOf('auth.') === 0;
    const gate = !isAuth && typeof UI.session.ensure === 'function' ? UI.session.ensure() : null;
    return Promise.resolve(gate).then(function () { return callServer(action, payload); }).catch(function (err) {
      if (err && err.code === 'UNAUTHENTICATED' && !isAuth && typeof UI.session.onExpired === 'function') {
        return Promise.resolve(UI.session.onExpired(err)).then(function () { return callServer(action, payload); });
      }
      throw err;
    });
  }

  // Google: being signed in to several Google accounts at once "isn't supported for Apps Script,
  // add-ons, or web apps" (troubleshooting guide). Calls then fail with permission or authorization
  // messages that mean nothing to the person, so those get the fix Google gives.
  function withAccountHint(message) {
    return /PERMISSION_DENIED|authori[sz]ation is required|HTTP 40[13]|do not have permission|ScriptError|Script function not found|user not signed in|account conflict/i.test(message)
      ? message + ' If you are signed in to more than one Google account, open this page in a private window (or sign out of the other accounts) and try again.'
      : message;
  }

  function callServer(action, payload) {
    return new Promise(function (resolve, reject) {
      const onEnvelope = function (res) {
        if (res && res.ok) resolve(res.data);
        else reject((res && res.error) || { code: 'INTERNAL', message: 'Empty response from server. (A Date in the return value makes google.script.run return null.)' });
      };
      const g = global.google;
      const token = UI.session.token();
      if (g && g.script && g.script.run) {
        g.script.run
          .withSuccessHandler(onEnvelope)
          .withFailureHandler(function (err) {
            const msg = (err && err.message) || '';
            const isMultiAccountErr = /PERMISSION_DENIED|authori[sz]ation is required|HTTP 40[13]|do not have permission|ScriptError|Script function not found|user not signed in|account conflict/i.test(msg);
            const boot = UI.boot();
            const relayUrl = boot && boot.baseUrl;
            // Web App Relay fallback: if google.script.run is blocked by multi-account browser conflict and baseUrl exists, try HTTP POST
            if (isMultiAccountErr && relayUrl && typeof global.fetch === 'function' && /^https?:\/\//.test(relayUrl)) {
              global.fetch(relayUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source: 'api', action: action, payload: payload || {}, sessionToken: token })
              }).then(function (resp) {
                return resp.json();
              }).then(onEnvelope, function () {
                reject({ code: 'NETWORK', message: withAccountHint(msg || 'Request failed. Check your connection and try again.') });
              });
              return;
            }
            // Thrown errors, timeouts, auth problems and the 6-minute limit land here: the server's log
            // never sees them, so the page reports them (not for client.error itself: no loop).
            if (action !== 'client.error' && UI.errors) UI.errors.report({ kind: 'call', message: msg || 'google.script.run failed', action: action, code: 'NETWORK' });
            reject({ code: 'NETWORK', message: withAccountHint(msg || 'Request failed. Check your connection and try again.') });
          })
          .api(action, payload || {}, token);
      } else if (global.MockServer) {
        global.MockServer.handle(action, payload || {}, token).then(onEnvelope, function (err) {
          reject({ code: 'NETWORK', message: (err && err.message) || 'Request failed.' });
        });
      } else {
        reject({ code: 'NO_BACKEND', message: 'No server available (open inside Apps Script or load mock.js).' });
      }
    });
  }

  // ------------------------------------------------------------ sign-in screen
  /**
   * Full-screen sign-in for password accounts (routes auth.* in modules/Accounts.gs): sign in,
   * "forgot password" (code by email) and replacing a temporary password. The page behind it
   * is made inert until the user is signed in. Resolves with the auth.login result.
   * @param {{brand:Object=, allowReset:boolean=, message:string=, login:string=}=} opts
   * @return {Promise<Object>}
   */
  UI.signIn = function (opts) {
    const o = opts || {};
    const h = UI.h;
    const brand = o.brand || UI.brand.current();
    return new Promise(function (resolve) {
      const before = document.activeElement;
      const card = h('div', { class: 'card signin-card' });
      const overlay = h('div', { class: 'signin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'signin-title' }, card);
      // Mockups only: the "STATIC MOCKUP" bar and the mockup's choices under it (mock.js) stay visible and usable above the screen.
      const bars = Array.prototype.filter.call(document.querySelectorAll('.devbar, .mock-switches'), function (el) { return el.parentNode === document.body; });
      if (bars.length) overlay.style.top = bars.reduce(function (n, el) { return n + el.offsetHeight; }, 0) + 'px';
      const others = Array.prototype.filter.call(document.body.children, function (el) {
        return !el.hasAttribute('inert') && bars.indexOf(el) === -1 && !el.classList.contains('toast-region'); // toasts stay readable and dismissable
      });
      others.forEach(function (el) { el.setAttribute('inert', ''); });
      document.body.appendChild(overlay);
      let temporary = ''; // the temporary password, kept in memory only for the forced change

      const head = function (title, text) {
        return [h('div', { class: 'signin-brand' }, UI.brand.logo(brand, 36), h('strong', null, brand.appName || '')),
          h('h1', { class: 'signin-title', id: 'signin-title', tabindex: '-1' }, title), text ? h('p', { class: 'muted signin-text' }, text) : null];
      };
      const input = function (name, label, attrs, help) {
        return h('div', { class: 'field' }, h('label', { class: 'label', for: 'si-' + name }, label),
          h('input', Object.assign({ class: 'input', id: 'si-' + name, name: name }, attrs)), help ? h('div', { class: 'help' }, help) : null);
      };
      const errorBox = function () { return h('div', { class: 'alert alert-danger', role: 'alert', hidden: true }); };
      const fail = function (box, form) {
        return function (err) {
          box.hidden = false;
          UI.mount(box, h('span', { class: 'alert-icon', 'aria-hidden': 'true' }, '!'), h('span', null, err.message));
          if (err.code === 'VALIDATION' && err.details) UI.showFieldErrors(form, err.details);
        };
      };
      const show = function (nodes, form) {
        UI.mount(card, nodes);
        const empty = form && UI.$$('input:not([type=checkbox])', form).filter(function (i) { return !i.value; })[0];
        (empty || UI.$('#signin-title', card)).focus();
      };
      const done = function (res) {
        overlay.remove();
        others.forEach(function (el) { el.removeAttribute('inert'); });
        if (before && typeof before.focus === 'function') before.focus();
        resolve(res);
      };
      const newPasswordFields = function () {
        return [input('password', 'New password', { type: 'password', autocomplete: 'new-password', required: true, minlength: '15' }, 'At least 15 characters. A few unrelated words work well.'),
          input('confirm', 'Repeat new password', { type: 'password', autocomplete: 'new-password', required: true })];
      };
      const mismatch = function (form, d) {
        if (d.password === d.confirm) return false;
        UI.showFieldErrors(form, { confirm: 'The passwords do not match.' });
        return true;
      };

      function signInView(message, login) {
        const box = errorBox();
        const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Sign in');
        const form = h('form', { class: 'stack-sm', novalidate: true },
          input('login', 'Email or username', { type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, value: login || o.login || '' }),
          input('password', 'Password', { type: 'password', autocomplete: 'current-password', required: true }),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'remember' }), 'Keep me signed in on this device'),
          box, submit);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          UI.clearFieldErrors(form);
          box.hidden = true;
          const d = UI.formData(form);
          UI.busy(submit, gasRun('auth.login', { login: d.login, password: d.password, remember: d.remember === true }), 'Signing in…').then(function (res) {
            UI.session.set(res.token, res.remember);
            if (res.mustChange) { temporary = d.password; changeView(res); } else done(res);
          }).catch(fail(box, form));
        });
        const forgot = o.allowReset === false ? null : h('button', { type: 'button', class: 'btn btn-ghost btn-sm', on: { click: function () { forgotView(form.elements.login.value); } } }, 'Forgot password?');
        show([head('Sign in', message || o.message || ''), form, forgot ? h('div', { class: 'signin-foot' }, forgot) : null], form);
      }

      function changeView(res) {
        const box = errorBox();
        const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Save and continue');
        const form = h('form', { class: 'stack-sm', novalidate: true }, newPasswordFields(), box, submit);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          UI.clearFieldErrors(form);
          box.hidden = true;
          const d = UI.formData(form);
          if (mismatch(form, d)) return;
          UI.busy(submit, gasRun('auth.changePassword', { current: temporary, password: d.password }), 'Saving…').then(function () {
            temporary = '';
            res.mustChange = false;
            if (res.user) res.user.mustChange = false;
            done(res);
          }).catch(fail(box, form));
        });
        show([head('Choose a new password', 'You signed in with a temporary password. Choose your own to continue.'), form], form);
      }

      function forgotView(login) {
        const box = errorBox();
        const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Email me a code');
        const form = h('form', { class: 'stack-sm', novalidate: true },
          input('login', 'Email or username', { type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, value: login || '' }), box, submit);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          UI.clearFieldErrors(form);
          box.hidden = true;
          const id = UI.formData(form).login;
          UI.busy(submit, gasRun('auth.requestReset', { login: id }), 'Sending…').then(function () { resetView(id); }).catch(fail(box, form));
        });
        show([head('Reset your password', 'We email an 8-digit code to the address on your account.'), form,
          h('div', { class: 'signin-foot' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', on: { click: function () { signInView('', login); } } }, 'Back to sign in'))], form);
      }

      function resetView(login) {
        const box = errorBox();
        const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Set new password');
        const form = h('form', { class: 'stack-sm', novalidate: true },
          input('code', 'Code from the email', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{8}', maxlength: '8', required: true }),
          newPasswordFields(), box, submit);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          UI.clearFieldErrors(form);
          box.hidden = true;
          const d = UI.formData(form);
          if (mismatch(form, d)) return;
          UI.busy(submit, gasRun('auth.resetPassword', { login: login, code: d.code, password: d.password }), 'Saving…').then(function () {
            signInView('Password changed. Sign in with your new password.', login);
          }).catch(fail(box, form));
        });
        show([head('Check your email', 'If an account matches, a code is on its way. It works once and expires in 30 minutes.'), form,
          h('div', { class: 'signin-foot' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', on: { click: function () { forgotView(login); } } }, 'Send a new code'))], form);
      }

      signInView();
    });
  };

  /** "Change password" dialog for a signed-in password user (account menu). */
  UI.changePassword = function () {
    const h = UI.h;
    const field = function (name, label, auto) {
      return h('div', { class: 'field' }, h('label', { class: 'label', for: 'cp-' + name }, label), h('input', { class: 'input', type: 'password', id: 'cp-' + name, name: name, autocomplete: auto, required: true }));
    };
    const form = h('form', { class: 'stack-sm', novalidate: true }, field('current', 'Current password', 'current-password'), field('password', 'New password', 'new-password'),
      h('div', { class: 'help' }, 'At least 15 characters. Your other signed-in devices will be signed out.'), field('confirm', 'Repeat new password', 'new-password'));
    UI.modal({ title: 'Change password', body: form, actions: [{ label: 'Cancel' }, { label: 'Change password', variant: 'primary', onClick: function (close, button) {
      UI.clearFieldErrors(form);
      const d = UI.formData(form);
      if (d.password !== d.confirm) return UI.showFieldErrors(form, { confirm: 'The passwords do not match.' });
      UI.busy(button, gasRun('auth.changePassword', { current: d.current, password: d.password }), 'Changing…').then(function (r) {
        close();
        UI.toast('Password changed' + (r.otherSessionsEnded ? ' · signed out ' + r.otherSessionsEnded + ' other session(s)' : ''), { type: 'success' });
      }).catch(function (err) { if (err.code === 'VALIDATION') UI.showFieldErrors(form, err.details); else UI.toast(err.message, { type: 'danger' }); });
    } }] });
  };

  /** Reads the boot JSON a template printed into <body data-boot="…">. */
  UI.boot = function () {
    try { return JSON.parse(document.body.getAttribute('data-boot') || '{}'); } catch (e) { return {}; }
  };

  // ------------------------------------------------------------ errors nobody handled
  // A script error or a rejected promise nobody caught leaves the page half-working without a word.
  // UI.errors shows the person one calm message instead and sends a short report to the app's log
  // (route client.error), so the owner hears about it. Errors from scripts of another origin reach
  // window "error" as "Script error." with no details (browser rule), so they are skipped.
  const errorState = { sent: 0, seen: {}, told: false };
  UI.errors = {
    max: 5, // reports per page load
    /**
     * Reports one error: { kind: 'error'|'rejection'|'call'|'resize', message, source?, line?, col?, stack?, action?, code? }.
     * The same error is reported once. No extra message on screen for a failed server call ('call': the
     * page shows its own error state) or a layout loop ('resize': nothing failed).
     */
    report: function (info) {
      const i = info || {};
      const message = String(i.message || '').slice(0, 300);
      if (!message || message === 'Script error.') return;
      const key = (i.kind || 'error') + '|' + message + '|' + (i.line || '') + '|' + (i.action || '');
      if (errorState.seen[key]) return;
      errorState.seen[key] = true;
      if (!errorState.told && i.kind !== 'call' && i.kind !== 'resize' && document.body) {
        errorState.told = true;
        try {
          UI.toast('Something went wrong on this page. If it keeps happening, reload it and tell the app\'s admin.', { type: 'danger' });
        } catch (e) { /* the message itself must never fail again */ }
      }
      if (errorState.sent >= UI.errors.max) return;
      errorState.sent++;
      const boot = UI.boot();
      const stack = i.stack ? String(i.stack).split('\n').slice(0, 6).join('\n') : '';
      callServer('client.error', {
        kind: i.kind || 'error', message: message, page: boot.page || '', source: String(i.source || '').slice(0, 200),
        line: i.line || null, col: i.col || null, stack: stack, action: i.action || '', code: i.code || '',
        userAgent: String((global.navigator && global.navigator.userAgent) || '').slice(0, 200)
      }).catch(function () { /* reporting is best effort */ });
    }
  };
  global.addEventListener('error', function (e) {
    if (!e || typeof e.message !== 'string') return; // a picture or script that failed to load, not a script error
    // "ResizeObserver loop completed with undelivered notifications." means a layout change was put off to the
    // next frame (MDN ResizeObserver, Observation Errors): nothing failed, so no message on screen — still
    // reported, because a loop that keeps going makes the page jump.
    const resize = /^ResizeObserver loop/.test(e.message);
    UI.errors.report({ kind: resize ? 'resize' : 'error', message: e.message, source: e.filename, line: e.lineno, col: e.colno, stack: e.error && e.error.stack });
  });
  global.addEventListener('unhandledrejection', function (e) {
    const r = e ? e.reason : null;
    const message = r && typeof r === 'object' ? (r.message || r.code || 'A promise was rejected') : String(r);
    UI.errors.report({ kind: 'rejection', message: message, code: r && r.code ? String(r.code) : '', stack: r && r.stack });
  });

  /** Progressive enhancement for static markup: search icons on .search wrappers. */
  UI.enhance = function (root) {
    UI.$$('.search', root).forEach(function (s) { if (!s.querySelector('svg')) s.insertBefore(UI.icon('search'), s.firstChild); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { UI.enhance(); });
  else UI.enhance();

  global.UI = UI;
  global.gasRun = gasRun;
  UI.theme.init(); // <html> exists even while <head> scripts run, so no flash of the wrong theme
})(window);
