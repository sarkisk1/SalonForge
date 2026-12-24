/* Daviana marketing-site analytics: PostHog EU, same project as the client portal (223925).
   Publishable write-only project key (same trust model as a Stripe pk_). No cookies:
   state lives in sessionStorage and is gone when the tab closes. No session recording
   (Clarity already does that). Form values are never sent - only that a form was submitted. */
(function () {
  var KEY = "phc_BqD4S9B2Poy5pTsCaYkABG3tkTcqHDsrXV78K3ePGGjc";
  var q = [];                                         // events raised before the library has loaded
  function cap(name, props, opt) { if (window.posthog && posthog.__loaded) posthog.capture(name, props, opt); else q.push([name, props, opt]); }

  // Time on page: one time_on_page event at 5, 15 and 30 seconds of the page being visible.
  // $pageleave can't be trusted for this: closing the page inside the Instagram or Facebook
  // iPhone browser rarely sends one (86% of iPhone ad visits had none, 2026-12-22), so those
  // visits looked like 0 seconds. Sent at once, not batched, so closing the page can't lose it.
  var MARKS = [5, 15, 30], seen = 0;
  var tick = setInterval(function () {
    if (document.visibilityState === "hidden") return;
    seen++;
    if (seen === MARKS[0]) {
      cap("time_on_page", { seconds: MARKS.shift() }, { send_instantly: true });
      if (!MARKS.length) clearInterval(tick);
    }
  }, 1000);

  // The existing forms already announce a successful submit to Google/Meta. Piggy-back on
  // that instead of editing five form handlers: same trigger, so counts line up with Ads.
  var g = window.gtag;
  window.gtag = function () {
    try {
      if (arguments[0] === "event") {
        var name = arguments[1], p = arguments[2] || {};
        if (name === "generate_lead") cap("lead_submitted", { form: p.event_category });
        // Every other on-page event the forms already raise (quiz_start, quiz_step, quiz_skip,
        // skip_to_quiz, video_play, recall_requested; 'conversion' is the Ads duplicate of
        // generate_lead) is mirrored so the trial funnel can be read step by step in PostHog.
        else if (name !== "conversion") cap(name, { form: p.event_category, label: p.event_label });
      }
    } catch (e) {}
    return g && g.apply(this, arguments);
  };

  var CONV = /^(\/(es|fr|de|it|ru)\/)?\/?(trial|demo|pricing|free|contact|welcome)\//.test(location.pathname.replace(/^\/(es|fr|de|it|ru)\//, "/"));
  var RECORD = CONV || Math.random() < 0.25;

  // 24 Dec 2026: the trial page prints the owner's mobile and email back to them ("We've texted
  // a code to +44..."), and that text was readable in replays. Every text node goes through here:
  // emails and phone numbers are starred out, everything else is recorded as it is.
  // Anything inside [data-ph-mask] is starred out whole.
  function maskText(text, el) {
    if (!text) return text;
    try { if (el && el.closest && el.closest("textarea, [data-ph-mask]")) return text.replace(/\S/g, "*"); } catch (e) {}
    return text.replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, "*****@*****")
      .replace(/(?:\+|\b0)\d(?:[\s().-]?\d){7,13}/g, "**********");
  }

  var s = document.createElement("script");
  s.async = true; s.src = "https://eu-assets.i.posthog.com/static/array.js";
  s.onload = function () {
    if (!window.posthog || !posthog.init) return;
    posthog.init(KEY, {
      api_host: "https://eu.i.posthog.com", ui_host: "https://eu.posthog.com",
      defaults: "2025-05-24", persistence: "sessionStorage", person_profiles: "identified_only",
      // Session replay (typed text masked; phone numbers and emails printed on the page starred out by maskText): every visit to a
      // conversion page (trial/demo/pricing/free/contact, any language), 1 in 4 elsewhere, so the
      // replay quota lasts the month. Heatmaps ride on the same stream.
      disable_session_recording: !RECORD, respect_dnt: true, capture_pageview: true, capture_pageleave: true,
      session_recording: { maskAllInputs: true, maskTextSelector: "*", maskTextFn: maskText, recordCrossOriginIframes: false },
      enable_heatmaps: true,
      before_send: function (ev) { if (ev && ev.event === "$pageview") window.__phPV = true; return ev; },
      autocapture: { dom_event_allowlist: ["click", "submit"], capture_copied_text: false },
      loaded: function (ph) {
        ph.register({ site: "marketing", page_lang: document.documentElement.lang || "en" });
        try { window.__phId = ph.get_distinct_id(); } catch (e) {}   // sent with form posts so the worker can stitch server-side events to this browser
        while (q.length) { var e = q.shift(); ph.capture(e[0], e[1], e[2]); }
        // posthog-js does not raise the first $pageview when it is initialised from this loader
        // (verified: zero events on a bare page). If the library has not sent one shortly after
        // load, send it ourselves. The before_send flag stops a double count if a library
        // update starts doing it again.
        setTimeout(function () { if (!window.__phPV) ph.capture("$pageview"); }, 1500);
      }
    });
  };
  // Loaded via the sf-later helper in <head>: first interaction or 3 s after load, so the
  // third-party tags stay off the critical path (PageSpeed mobile LCP 10.3 s on 2026-10-02).
  (window.sfLater || function (f) { f(); })(function () { document.head.appendChild(s); });
})();
