/* =====================================
   TanDEM - OWNER RESCHEDULING REQUESTS
   Used by rescheduling-requests.html (list) and
   rescheduling-decision.html (decision).
   Patient requests live on appointment.request = { type: "reschedule", ... }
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

  function renderTabCounts() {
    var c = TD.counts(list);
    el("countReschedule").textContent = c.reschedule;
    el("countCancel").textContent = c.cancel;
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
        '<td class="cell-truncate">' + esc(a.request.reason || "No reason given") + "</td>" +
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
    el("dcRequested").textContent = appt.request.requestedAt ? TD.formatDateTime(appt.request.requestedAt) : "—";
    el("dcPayment").innerHTML = TD.paymentBadge(appt);
    el("dcReason").textContent = appt.request.reason || "The patient didn't give a reason.";

    var dateInput = el("newDate");
    var timeSelect = el("newTime");

    dateInput.min = TD.todayIso();
    TD.fillTimeSelect(timeSelect, "", list, appt.id);

    dateInput.addEventListener("change", function () {
      var problem = TD.dateProblem(dateInput.value);

      if (problem) {
        TD.setInvalid("newDateGroup", true, problem);
        TD.fillTimeSelect(timeSelect, "", list, appt.id);
        return;
      }

      TD.setInvalid("newDateGroup", false);
      var available = TD.fillTimeSelect(timeSelect, dateInput.value, list, appt.id);
      if (!available) {
        TD.setInvalid("newDateGroup", true, "No slots left on this date. Please choose another day.");
      }
    });

    el("approveBtn").addEventListener("click", function () {
      var problem = TD.dateProblem(dateInput.value);
      var time = timeSelect.value;

      TD.setInvalid("newDateGroup", Boolean(problem), problem);
      TD.setInvalid("newTimeGroup", !problem && !time);

      if (problem || !time) return;

      var oldText = TD.formatDate(appt.date) + " " + appt.time;

      appt.date = dateInput.value;
      appt.time = time;
      appt.lastRequestDecision = { type: TYPE, decision: "approved", at: new Date().toISOString() };
      appt.request = null;

      TD.addHistory(appt, "Reschedule approved: " + oldText + " → " + TD.formatDate(appt.date) + " " + appt.time);
      TD.saveAppointments(list);

      TD.toast("Rescheduled to " + TD.formatDate(appt.date) + " at " + appt.time + ".");
      setTimeout(function () {
        window.location.href = "rescheduling-requests.html";
      }, 900);
    });

    el("declineBtn").addEventListener("click", function () {
      TD.dialog(
        {
          title: "Decline this request?",
          text: "The appointment stays at its current schedule.",
          confirmLabel: "Decline Request",
          danger: true,
          field: { label: "Reason", placeholder: "e.g. No other slots available that week", required: true },
        },
        function (reason) {
          appt.lastRequestDecision = { type: TYPE, decision: "declined", reason: reason, at: new Date().toISOString() };
          appt.request = null;

          TD.addHistory(appt, "Reschedule request declined: " + reason);
          TD.saveAppointments(list);

          TD.toast("Request declined.");
          setTimeout(function () {
            window.location.href = "rescheduling-requests.html";
          }, 900);
        }
      );
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();

    if (el("requestsTable")) {
      renderTabCounts();
      renderList();
    }

    if (el("decisionView")) {
      initDecision();
    }
  });
})();
