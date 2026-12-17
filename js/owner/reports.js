/* =====================================
   TanDEM - OWNER REPORTS
   Read-only summary of tandemAppointments.
   Collected = paid appointments, dated by verifiedAt.
   Visits = appointment date.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function el(id) {
    return document.getElementById(id);
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  /* [startIso, endIso] inclusive, or null for all time */
  function range(key) {
    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth();
    var first = function (yy, mm) { return TD.toIso(new Date(yy, mm, 1)); };
    var last = function (yy, mm) { return TD.toIso(new Date(yy, mm + 1, 0)); };

    if (key === "month") return [first(y, m), last(y, m)];
    if (key === "last-month") return [first(y, m - 1), last(y, m - 1)];
    if (key === "3m") return [first(y, m - 2), last(y, m)];
    if (key === "year") return [first(y, 0), last(y, 11)];
    return null;
  }

  function inRange(iso, r) {
    return !r || (iso >= r[0] && iso <= r[1]);
  }

  function paidDate(a) {
    return a.paymentStatus === "paid" && a.payment && a.payment.verifiedAt
      ? TD.toIso(new Date(a.payment.verifiedAt))
      : "";
  }

  function bars(items, format) {
    var max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([0]));
    if (!items.length) return '<div class="empty-state"><p>Nothing in this period.</p></div>';

    return items.map(function (i) {
      var pct = max ? Math.round((i.value / max) * 100) : 0;
      return (
        '<div class="bar-row">' +
        '<span class="bar-label">' + esc(i.label) + "</span>" +
        '<span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="bar-value">' + esc(format(i.value)) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  function render() {
    var all = TD.getAppointments();
    var r = range(el("rangeSelect").value);

    var paid = all.filter(function (a) { var d = paidDate(a); return d && inRange(d, r); });
    var visits = all.filter(function (a) { return inRange(a.date, r) && a.date <= TD.todayIso(); });
    var completed = visits.filter(function (a) { return a.status === "completed"; });
    var missed = visits.filter(function (a) { return a.status === "missed"; });
    var cancelled = all.filter(function (a) { return a.status === "cancelled" && inRange(a.date, r); });

    /* counts the whole visit bill once billed, otherwise the consultation fee */
    var revenue = paid.reduce(function (t, a) { return t + TD.amountPaid(a); }, 0);
    el("kRevenue").textContent = TD.formatPeso(revenue);
    el("kRevenueCaption").textContent = plural(paid.length, "payment") + " verified";

    var people = {};
    completed.forEach(function (a) { people[TD.patientName(a)] = true; });
    el("kCompleted").textContent = completed.length;
    el("kCompletedCaption").textContent = plural(Object.keys(people).length, "patient");

    var finished = completed.length + missed.length;
    el("kNoShow").textContent = finished ? Math.round((missed.length / finished) * 100) + "%" : "0%";
    el("kNoShowCaption").textContent = missed.length + " missed of " + plural(finished, "visit");

    el("kCancelled").textContent = cancelled.length;

    /* last 6 months, oldest first (not tied to the period picker) */
    var now = new Date();
    var months = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var key = TD.toIso(d).slice(0, 7);
      months.push({
        label: MONTH_NAMES[d.getMonth()] + " " + d.getFullYear(),
        value: all.filter(function (a) { return paidDate(a).slice(0, 7) === key; })
          .reduce(function (t, a) { return t + TD.amountPaid(a); }, 0)
      });
    }
    el("monthBars").innerHTML = bars(months, TD.formatPeso);

    /* completed visits per procedure (a visit can list several) */
    var byProc = {};
    completed.forEach(function (a) {
      var names = Array.isArray(a.procedures) && a.procedures.length ? a.procedures : String(a.procedure || "Other").split(/\s*,\s*/);
      names.forEach(function (n) { byProc[n] = (byProc[n] || 0) + 1; });
    });
    var procs = Object.keys(byProc)
      .map(function (n) { return { label: n, value: byProc[n] }; })
      .sort(function (a, b) { return b.value - a.value; });
    el("procBars").innerHTML = bars(procs, String);
  }

  document.addEventListener("DOMContentLoaded", function () {
    render();
    el("rangeSelect").addEventListener("change", render);
  });
})();
