/*!
 * Trial form bot check — 13 Dec 2026.
 *
 * Why: on 12 Dec a script called my.daviana.app's trial code endpoint directly,
 * ~5 requests a second from rotating IPs and numbers, and 116 code texts were
 * paid for (69 to Slovenia). The text code step does not stop this: sending
 * the code IS the cost.
 *
 * What: window.sfTrialToken(anchor) returns a promise of a fresh Cloudflare
 * Turnstile token ('' when switched off or anything fails). The trial page adds
 * it to the sign-up POST and to every "send code" POST; the server checks it
 * (salon-crm src/lib/trial/trial-guards.ts).
 *
 * Speed (E14, 10 Dec): Turnstile loading with the page made 57% of iPhone and
 * Facebook-app taps on /trial/ slow. So nothing loads until the visitor submits
 * the form: the script is fetched on the first call only.
 *
 * Switched off while SITEKEY is empty. Fails OPEN on the page — the server
 * decides whether a missing token is refused.
 */
(function () {
  var SITEKEY = '';
  var loading = null, widget = null, host = null, pending = null, timer = null;

  function load() {
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { loading = null; reject(new Error('turnstile-load')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function finish(token) {
    if (timer) { clearTimeout(timer); timer = null; }
    var p = pending; pending = null;
    if (p) p(token || '');
  }

  window.sfTrialToken = function (anchor) {
    if (!SITEKEY) return Promise.resolve('');
    return load().then(function () {
      return new Promise(function (resolve) {
        if (pending) finish('');
        pending = resolve;
        // Long enough for a visitor to tick the box if Cloudflare asks them to.
        timer = setTimeout(function () { finish(''); }, 20000);
        try {
          if (!host) {
            host = document.createElement('div');
            host.style.cssText = 'margin:12px 0;display:flex;justify-content:center';
            if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
            else document.body.appendChild(host);
          }
          if (widget === null) {
            widget = window.turnstile.render(host, {
              sitekey: SITEKEY,
              appearance: 'interaction-only',
              execution: 'execute',
              callback: function (t) { finish(t); },
              'error-callback': function () { finish(''); return true; },
              'expired-callback': function () { finish(''); },
              'before-interactive-callback': function () {
                // A visible challenge: give the visitor time to answer it.
                if (timer) { clearTimeout(timer); timer = setTimeout(function () { finish(''); }, 120000); }
              }
            });
          } else {
            window.turnstile.reset(widget);
          }
          window.turnstile.execute(widget);
        } catch (e) { finish(''); }
      });
    }).catch(function () { return ''; });
  };
})();
