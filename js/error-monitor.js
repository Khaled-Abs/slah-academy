/* SLAH Academy — error monitoring (Sentry, M3).
   Inert unless CONFIG.SENTRY_DSN is set: without a DSN this file does nothing
   (no script loaded, no request, no console output).
   Strict PII policy: no user context, no IP, no network/DOM breadcrumbs,
   no query strings — see beforeSend/beforeBreadcrumb below. */
(function () {
  'use strict';
  try {
    var dsn = (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.SENTRY_DSN) || '';
    if (!dsn) return; // no DSN → total no-op

    var s = document.createElement('script');
    s.src = 'js/vendor/sentry-bundle.min.js?v=11.27.0';
    s.async = true;
    s.onload = function () { start(dsn); };
    s.onerror = function () { /* stay silent, never break the page */ };
    (document.head || document.documentElement).appendChild(s);
  } catch (e) { /* stay silent */ }

  function start(dsn) {
    try {
      var S = window.Sentry;
      if (!S || typeof S.init !== 'function') return;

      function noQuery(u) {
        try { return String(u).split('?')[0]; } catch (_) { return u; }
      }

      /* Drop anything identifying or request-shaped before the event leaves. */
      function scrubEvent(e) {
        try {
          delete e.user; // never send id, ip, email or any user object
          if (e.request) {
            delete e.request.headers;
            delete e.request.cookies;
            delete e.request.env;
            delete e.request.query_string;
            if (e.request.url) e.request.url = noQuery(e.request.url);
          }
          if (e.breadcrumbs) {
            for (var i = 0; i < e.breadcrumbs.length; i++) {
              var d = e.breadcrumbs[i] && e.breadcrumbs[i].data;
              if (d) {
                delete d.query_string;
                delete d.arguments; // console crumbs serialize raw args (objects, error stacks with URLs)
                if (d.url) d.url = noQuery(d.url);
                if (d.to) d.to = noQuery(d.to);
                if (d.from) d.from = noQuery(d.from);
              }
            }
          }
          if (e.exception && e.exception.values) {
            for (var j = 0; j < e.exception.values.length; j++) {
              var st = e.exception.values[j].stacktrace;
              if (st && st.frames) {
                for (var k = 0; k < st.frames.length; k++) {
                  var f = st.frames[k];
                  if (f.filename) f.filename = noQuery(f.filename);
                }
              }
            }
          }
          if (e.extra && 'arguments' in e.extra) delete e.extra.arguments; // console arg serialization
        } catch (_) { /* never block reporting */ }
        return e;
      }

      /* No network or DOM breadcrumbs (strict PII policy); strip query strings
         from what remains (navigation, console, error crumbs). */
      function scrubCrumb(b) {
        try {
          var c = String(b.category || '');
          if (c.indexOf('fetch') === 0 || c.indexOf('xhr') === 0 ||
              c.indexOf('http') === 0 || c.indexOf('ui.') === 0) return null;
          var d = b.data;
          if (d) {
            delete d.query_string;
            delete d.arguments; // console crumbs serialize raw args (objects, error stacks with URLs)
            if (d.url) d.url = noQuery(d.url);
            if (d.to) d.to = noQuery(d.to);
            if (d.from) d.from = noQuery(d.from);
          }
        } catch (_) { /* never block reporting */ }
        return b;
      }

      S.init({
        dsn: dsn,
        environment: 'production',
        sendDefaultPii: false,     // no IP, no user agent defaults
        autoSessionTracking: false, // no session telemetry
        sendClientReports: false,   // no SDK telemetry
        maxBreadcrumbs: 20,
        integrations: function (ints) {
          var keep = [];
          for (var i = 0; i < ints.length; i++) {
            var n = ints[i] && ints[i].name;
            if (n === 'BrowserSession') continue; // no session state
            keep.push(ints[i]);
          }
          return keep; // GlobalHandlers + BrowserApiErrors stay on:
          // uncaught errors and unhandled rejections are captured on every page
        },
        beforeSend: scrubEvent,
        beforeBreadcrumb: scrubCrumb
      });

      /* Caught errors: the app reports failures via console.error (27 sites),
         which nothing aggregates. This patch is the single capture point.
         WeakSet + message cache prevent double-reporting the same error;
         Sentry's Dedupe integration merges anything that still slips through. */
      var seen = new WeakSet();
      var seenText = [];
      var orig = console.error;
      console.error = function () {
        try {
          var args = Array.prototype.slice.call(arguments);
          var err = null;
          for (var i = 0; i < args.length; i++) {
            if (args[i] instanceof Error) { err = args[i]; break; }
          }
          if (err) {
            if (!seen.has(err)) { seen.add(err); S.captureException(err); }
          } else {
            var parts = [];
            for (var j = 0; j < args.length; j++) {
              if (typeof args[j] === 'string') parts.push(args[j]); // strings only: never serialize objects
            }
            var msg = parts.join(' ').slice(0, 300);
            if (msg && seenText.indexOf(msg) === -1) {
              seenText.push(msg);
              if (seenText.length > 50) seenText.shift();
              S.captureMessage(msg, { level: 'error' });
            }
          }
        } catch (_) { /* never break the caller */ }
        try { orig.apply(console, arguments); } catch (_) {}
      };
    } catch (_) { /* stay silent */ }
  }
})();
