/* =====================================
   TanDEM - OWNER APPOINTMENT DETAILS
   Confirm / decline bookings, mark visits, cancel,
   record walk-in payments.
   Reads the appointment id from tandemSelectedAppointment.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var appt = null;

  function el(id) {
    return document.getElementById(id);
  }

  /* ---------- activity log ---------- */

  function events(a) {
    var ev = [];

    if (a.createdAt) {
      ev.push({
        text: a.source === "walk-in" ? "Walk-in booking created" : "Booking submitted by patient",
        at: a.createdAt,
      });
    }

    if (a.payment && a.payment.submittedAt) {
      ev.push({
        text: "Payment proof submitted" + (a.payment.method ? " (" + a.payment.method + ")" : ""),
        at: a.payment.submittedAt,
      });
    }

    if (a.request && a.request.requestedAt) {
      ev.push({
        text: (a.request.type === "cancel" ? "Cancellation" : "Reschedule") + " requested by patient",
        at: a.request.requestedAt,
      });
    }

    (a.history || []).forEach(function (h) {
      ev.push(h);
    });

    return ev.sort(function (x, y) { return new Date(x.at) - new Date(y.at); });
  }

  function renderLog() {
    var items = events(appt);

    el("activityLog").innerHTML = items.length
      ? items.map(function (e) {
          return (
            '<div class="log-item"><div class="log-text">' + esc(e.text) + "</div>" +
            '<div class="log-time">' + esc(TD.formatDateTime(e.at)) + "</div></div>"
          );
        }).join("")
      : '<p class="text-muted">No activity yet.</p>';
  }

  /* ---------- payment card ---------- */

  function renderPayment() {
    var p = appt.payment || {};
    var html =
      '<div class="info-row"><span class="label">Status</span><span class="value">' + TD.paymentBadge(appt) + "</span></div>" +
      '<div class="info-row"><span class="label">Amount</span><span class="value">' + esc(TD.formatPeso(appt.fee)) + "</span></div>";

    if (p.method) {
      html +=
        '<div class="info-row"><span class="label">Method</span><span class="value">' + esc(p.method) + "</span></div>" +
        '<div class="info-row"><span class="label">Reference No.</span><span class="value">' + esc(p.reference || "—") + "</span></div>";
    }

    if (p.proofName) {
      html += '<div class="info-row"><span class="label">Proof</span><span class="value">' + esc(p.proofName) + "</span></div>";
    }

    if (p.rejectedReason) {
      html +=
        '<div class="alert alert-danger mt-12"><span>!</span><span>Last proof rejected: ' +
        esc(p.rejectedReason) + "</span></div>";
    }

    if (appt.paymentStatus === "for-verification" && appt.status !== "cancelled") {
      html +=
        '<a href="payment-verification.html" class="btn btn-primary btn-block mt-12" data-verify="1">Verify Payment</a>';
    }

    if (appt.source === "walk-in" && appt.paymentStatus === "unpaid" && appt.status !== "cancelled") {
      html += '<button type="button" class="btn btn-primary btn-block mt-12" data-action="pay">Record Payment</button>';
    }

    el("paymentInfo").innerHTML = html;
  }

  /* ---------- actions ---------- */

  function renderActions() {
    var box = el("actionButtons");
    var hint = el("actionsHint");
    var today = TD.todayIso();
    var paid = appt.paymentStatus === "paid";
    var started = appt.date <= today;
    var html = "";

    if (appt.status === "pending") {
      hint.textContent = paid
        ? "Payment is verified. You can confirm this booking."
        : "A booking is confirmed once its payment is verified.";

      html +=
        '<button type="button" class="btn btn-success" data-action="confirm"' + (paid ? "" : " disabled") + ">Confirm Appointment</button>" +
        '<button type="button" class="btn btn-danger" data-action="decline">Decline Booking</button>';
    } else if (appt.status === "confirmed") {
      hint.textContent = started
        ? "Record how this visit went."
        : "Complete and missed options open on the appointment day.";

      html +=
        '<button type="button" class="btn btn-success" data-action="complete"' + (started ? "" : " disabled") + ">Mark as Completed</button>" +
        '<button type="button" class="btn btn-outline" data-action="missed"' + (started ? "" : " disabled") + ">Mark as Missed</button>" +
        '<button type="button" class="btn btn-danger" data-action="cancel">Cancel Appointment</button>';
    } else {
      hint.textContent = "";
      html = '<p class="text-muted">This appointment is ' + esc(appt.status) + ". No further actions.</p>";
    }

    box.innerHTML = html;
  }

  function renderRequestNotice() {
    var notice = el("requestNotice");

    if (!appt.request || appt.request.type !== "reschedule" || appt.status === "cancelled") {
      notice.classList.add("hidden");
      return;
    }

    el("requestNoticeText").innerHTML =
      "The patient asked to reschedule this appointment. " +
      '<a href="../requests/rescheduling-decision.html" class="text-link">Review request →</a>';

    notice.classList.remove("hidden");
  }

  /* ---------- render ---------- */

  function render() {
    el("dtTitle").textContent = appt.procedure;
    el("dtIdLine").textContent = "Appointment ID: " + appt.id;
    el("dtBadges").innerHTML = TD.statusBadge(appt) + TD.paymentBadge(appt);

    el("dtPatient").innerHTML =
      '<a href="#" class="text-link" id="patientLink" style="font-size:13px">' + esc(TD.patientName(appt)) + "</a>";
    el("dtProcedure").textContent = appt.procedure;
    el("dtDate").textContent = TD.formatLongDate(appt.date);
    el("dtTime").textContent = appt.time;
    el("dtFee").textContent = TD.formatPeso(appt.fee);
    el("dtSource").textContent = appt.source === "walk-in" ? "Walk-in / phone-in" : "Patient portal";
    el("dtNotes").textContent = appt.notes ? appt.notes : "No notes added.";

    renderRequestNotice();
    renderActions();
    renderPayment();
    renderLog();
  }

  function commit(message, historyText) {
    TD.addHistory(appt, historyText);
    TD.saveAppointments(list);
    render();
    TD.toast(message);
  }

  /* ---------- action handlers ---------- */

  function recordPayment() {
    TD.dialog(
      {
        title: "Record payment",
        confirmLabel: "Save",
        field: { label: "Amount paid (₱)", placeholder: "e.g. 1500", required: true },
      },
      function (value) {
        var amount = Number(value);

        if (!(amount > 0)) {
          TD.toast("Enter a valid amount, numbers only.");
          return;
        }

        appt.fee = amount;
        appt.paymentStatus = "paid";
        appt.payment = {
          method: "Cash (at clinic)",
          reference: "—",
          verifiedAt: new Date().toISOString(),
        };
        commit("Payment recorded.", "Cash payment recorded");
      }
    );
  }

  function handleAction(action) {
    if (action === "pay") {
      recordPayment();
    }

    if (action === "confirm") {
      appt.status = "confirmed";
      commit("Appointment confirmed.", "Appointment confirmed");
    }

    if (action === "complete") {
      appt.status = "completed";
      commit("Marked as completed.", "Visit marked as completed");
    }

    if (action === "missed") {
      appt.status = "missed";
      commit("Marked as missed.", "Patient marked as missed");
    }

    if (action === "decline" || action === "cancel") {
      var decline = action === "decline";

      TD.dialog(
        {
          title: decline ? "Decline this booking?" : "Cancel this appointment?",
          text: "The patient will see the appointment as cancelled.",
          confirmLabel: decline ? "Decline Booking" : "Cancel Appointment",
          cancelLabel: "Go back",
          danger: true,
          field: { label: "Reason (optional)", placeholder: "e.g. Dentist unavailable on this date" },
        },
        function (reason) {
          appt.status = "cancelled";
          appt.request = null;
          commit(
            decline ? "Booking declined." : "Appointment cancelled.",
            (decline ? "Booking declined" : "Appointment cancelled by the clinic") +
              (reason ? ": " + reason : "")
          );
        }
      );
    }
  }

  /* ---------- open the patient's profile ---------- */

  function openPatient() {
    var name = TD.patientName(appt);
    var match = TD.getPatients().filter(function (p) {
      return String(p.name || "").toLowerCase() === name.toLowerCase();
    })[0];

    if (match) {
      TD.setSelectedPatient(match.id);
    } else {
      /* clear the last selection so another patient's file doesn't open */
      TD.setSelectedPatient(null);
    }

    window.location.href = TD.url("patients/patient-profile.html");
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();
    var id = TD.getSelectedId();

    appt = list.filter(function (a) { return a.id === id; })[0];

    if (!appt) {
      el("detailsView").classList.add("hidden");
      el("notFound").classList.remove("hidden");
      return;
    }

    render();

    document.addEventListener("click", function (event) {
      var button = event.target.closest("[data-action]");
      if (button && !button.disabled) {
        handleAction(button.getAttribute("data-action"));
        return;
      }

      if (event.target.closest("#patientLink")) {
        event.preventDefault();
        openPatient();
      }
    });
  });
})();