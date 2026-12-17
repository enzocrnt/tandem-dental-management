/* =====================================
   TanDEM - OWNER RESCHEDULING REQUESTS
   Used by rescheduling-requests.html (list) and
   rescheduling-decision.html (decision).
   The patient picks the new schedule:
   appointment.request = { type: "reschedule", date, time, requestedAt }
   The owner only approves or declines it.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var TYPE = "reschedule";
  var list = [];

  function el(id) {
    return document.getElementById(id);
  }

  function requests() {
    return list.filter(function (a) {
      return a.request && a.request.type === TYPE && a.status !== "cancelled";
    });
  }

  function requestedSchedule(a) {
    var r = a.request;
    return r.date && r.time ? TD.formatLongDate(r.date) + " · " + r.time : "Not specified";
  }

  /* "" when the requested slot can still be booked */
  function slotProblem(a) {
    var r = a.request;
    if (!r.date || !r.time) return "This request has no new schedule. Please decline it.";

    var problem = TD.dateProblem(r.date);
    if (problem) return problem;

    var select = document.createElement("select");
    TD.fillTimeSelect(select, r.date, list, a.id);

    var open = Array.prototype.some.call(select.options, function (o) {
      return o.value === r.time && !o.disabled;
    });

    return open ? "" : "The requested time is no longer available.";
  }

  /* ---------- list page ---------- */

  function renderList() {
    var rows = requests().sort(function (a, b) {
      return new Date(a.request.requestedAt || 0) - new Date(b.request.requestedAt || 0);
    });

    var body = el("requestsTable");

    if (!rows.length) {
      body.innerHTML =
        '<tr><td colspan="6"><div class="empty-state"><p>No rescheduling requests right now.</p></div></td></tr>';
      return;
    }

    body.innerHTML = rows.map(function (a) {
      return (
        "<tr>" +
        '<td><span class="table-patient">' + esc(TD.patientName(a)) + "</span>" +
        '<span class="table-subtext">' + esc(a.id) + "</span></td>" +
        "<td>" + esc(a.procedure) + "</td>" +
        "<td>" + esc(TD.formatDate(a.date)) + " · " + esc(a.time) + "</td>" +
        "<td>" + esc(requestedSchedule(a)) + "</td>" +
        "<td>" + (a.request.requestedAt ? esc(TD.timeAgo(a.request.requestedAt)) : "—") + "</td>" +
        '<td><a href="#" class="text-link" data-review="' + esc(a.id) + '">Review</a></td>' +
        "</tr>"
      );
    }).join("");

    body.addEventListener("click", function (event) {
      var link = event.target.closest("[data-review]");
      if (!link) return;
      event.preventDefault();
      TD.open("requests/rescheduling-decision.html", link.getAttribute("data-review"));
    });
  }

  /* ---------- decision page ---------- */

  function finish(message) {
    TD.saveAppointments(list);
    el("approveBtn").disabled = true;
    el("declineBtn").disabled = true;
    TD.toast(message);
    setTimeout(function () {
      window.location.href = "rescheduling-requests.html";
    }, 900);
  }

  function initDecision() {
    var id = TD.getSelectedId();
    var appt = list.filter(function (a) { return a.id === id; })[0];

    if (!appt || !appt.request || appt.request.type !== TYPE || appt.status === "cancelled") {
      el("decisionView").classList.add("hidden");
      el("notFound").classList.remove("hidden");
      return;
    }

    el("dcBadges").innerHTML = '<span class="badge badge-warning">Pending</span>' + TD.statusBadge(appt);
    el("dcPatient").textContent = TD.patientName(appt);
    el("dcId").textContent = appt.id;
    el("dcProcedure").textContent = appt.procedure;
    el("dcSchedule").textContent = TD.formatLongDate(appt.date) + " · " + appt.time;
    el("dcNewSchedule").textContent = requestedSchedule(appt);
    el("dcRequested").textContent = appt.request.requestedAt ? TD.formatDateTime(appt.request.requestedAt) : "—";
    el("dcPayment").innerHTML = TD.paymentBadge(appt);

    function showProblem() {
      var problem = slotProblem(appt);
      el("dcProblem").classList.toggle("hidden", !problem);
      el("dcProblemText").textContent = problem;
      el("approveBtn").disabled = Boolean(problem);
      return problem;
    }

    showProblem();

    el("approveBtn").addEventListener("click", function () {
      /* check again: the slot may have been taken since the page loaded */
      if (showProblem()) return;

      var oldText = TD.formatDate(appt.date) + " " + appt.time;

      appt.date = appt.request.date;
      appt.time = appt.request.time;
      appt.lastRequestDecision = { type: TYPE, decision: "approved", at: new Date().toISOString() };
      appt.request = null;

      TD.addHistory(appt, "Reschedule approved: " + oldText + " → " + TD.formatDate(appt.date) + " " + appt.time);
      finish("Rescheduled to " + TD.formatDate(appt.date) + " at " + appt.time + ".");
    });

    el("declineBtn").addEventListener("click", function () {
      TD.dialog(
        {
          title: "Decline this request?",
          text: "The appointment stays at its current schedule.",
          confirmLabel: "Decline Request",
          danger: true,
          field: { label: "Reason", placeholder: "e.g. Dentist unavailable at that time", required: true },
        },
        function (reason) {
          appt.lastRequestDecision = { type: TYPE, decision: "declined", reason: reason, at: new Date().toISOString() };
          appt.request = null;

          TD.addHistory(appt, "Reschedule request declined: " + reason);
          finish("Request declined.");
        }
      );
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();

    if (el("requestsTable")) {
      renderList();
    }

    if (el("decisionView")) {
      initDecision();
    }
  });
})();