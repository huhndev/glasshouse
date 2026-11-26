// Live status from Gatus, re-checked every 60 seconds: operational while the
// newest result of every check in the site's group passed. Gatus's address
// and the group are read from the status pill's data attributes.
(function () {
  var pill = document.getElementById('statusPill');
  if (!pill) return;

  var BASE = pill.getAttribute('data-base') || '';
  var GROUP = pill.getAttribute('data-group') || '';
  var INTERVAL = 60000;

  var stext = pill.querySelector('.stext');

  function set(state, label) {
    pill.setAttribute('data-state', state);
    if (stext) stext.textContent = label;
  }

  function evaluate(endpoints) {
    var seen = false, problem = false;
    (Array.isArray(endpoints) ? endpoints : []).forEach(function (endpoint) {
      if (endpoint.group !== GROUP) return;
      var results = endpoint.results || [];
      if (!results.length) return;
      seen = true;
      // Gatus lists the results oldest first.
      if (!results[results.length - 1].success) problem = true;
    });
    if (!seen) return 'unknown';
    return problem ? 'degraded' : 'ok';
  }

  function check() {
    if (!BASE || !GROUP) return;
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 6000);
    // The newest result of each check is all the pill needs.
    fetch(BASE + '/api/v1/endpoints/statuses?pageSize=1', {
      signal: ctrl.signal,
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (data) {
        clearTimeout(timer);
        var s = evaluate(data);
        if (s === 'ok') set('ok', 'Operational');
        else if (s === 'degraded') set('degraded', 'Degraded');
        else set('unknown', 'Status');
      })
      .catch(function () {
        clearTimeout(timer);
        // Keep the last known state on a transient failure; only the first check falls back.
        if (pill.getAttribute('data-state') === 'loading') set('unknown', 'Status');
      });
  }

  check();
  setInterval(function () { if (!document.hidden) check(); }, INTERVAL);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();
