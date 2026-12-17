/* =====================================
   TanDEM - OWNER APPOINTMENT DETAILS
   Confirm / decline bookings, mark visits, cancel,
   record walk-in payments, bill the visit once it is done.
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
      '<div class="info-row"><span class="label">Consultation Fee</span><span class="value">' + esc(TD.formatPeso(appt.fee)) + "</span></div>";

    if (appt.bill) {
      html += '<div class="info-row"><span class="label">Visit Total (paid at clinic)</span><span class="value">' +
        esc(TD.formatPeso(appt.bill.total)) + "</span></div>";
    }

    if (p.method) {
      html +=
        '<div class="info-row"><span class="label">Method</span><span class="value">' + esc(p.method) + "</span></div>";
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

  /* ---------- bill card ---------- */

  function billRow(label, value, cls) {
    return (
      '<div class="info-row' + (cls ? " " + cls : "") + '"><span class="label">' + esc(label) +
      '</span><span class="value">' + esc(value) + "</span></div>"
    );
  }

  /* bill button (create / edit) beside the link to this appointment's row in Payments */
  function billButtons(billButton) {
    var link = TD.inPayments(appt)
      ? '<a class="btn btn-outline" href="' + esc(TD.paymentsUrl(appt.id)) + '">View in Payments</a>'
      : "";
    if (!billButton && !link) return "";
    return '<div class="btn-row bill-actions mt-12">' + billButton + link + "</div>";
  }

  function renderBill() {
    var box = el("billInfo");
    var done = appt.status === "completed";

    if (!appt.bill) {
      box.innerHTML = done
        ? '<p class="text-muted">No bill yet. Add the procedures done and the price quoted at the visit.</p>' +
          billButtons('<button type="button" class="btn btn-primary" data-action="bill">Create Bill</button>')
        : '<p class="text-muted">The bill is filled in once the visit is marked as completed. ' +
          "Until then, only the consultation fee applies.</p>" +
          billButtons("");
      return;
    }

    var html = "prepaid" in appt.bill
      ? breakdownHtml(appt.bill.items, appt.bill.prepaid)
      /* bills saved before the breakdown layout */
      : appt.bill.items.map(function (item) {
        return billRow(item.label, TD.formatSignedPeso(item.amount), item.kind === "credit" ? "bill-credit" : "");
      }).join("") + billRow("Total", TD.formatPeso(appt.bill.total), "bill-total");

    html +=
      billButtons('<button type="button" class="btn btn-outline" data-action="bill">Edit Bill</button>');

    box.innerHTML = html;
  }

  /* ---------- bill form (modal) ---------- */

  /* The bill lists only the procedures done, each with its price.
     The consultation fee the patient already paid counts toward the
     total, so the breakdown shows what was collected in cash:
       Tooth Extraction   ₱2,500
       Consultation Fee     ₱800
       Paid cash on hand  ₱1,700
       Total              ₱2,500 */

  function isConsultation(name) {
    return String(name || "").toLowerCase().indexOf("consultation") !== -1;
  }

  /* billable services: the consultation is already the consultation fee, so it isn't listed */
  function services() {
    return TD.getProcedures().filter(function (p) { return p.active !== false && !isConsultation(p.name); });
  }

  function sumItems(items) {
    return items.reduce(function (t, i) { return t + (Number(i.amount) || 0); }, 0);
  }

  /* the visit total: the procedures, or the consultation alone if nothing else was done */
  function billTotalOf(items, prepaid) {
    return items.length ? sumItems(items) : prepaid;
  }

  function breakdownHtml(items, prepaid) {
    var total = billTotalOf(items, prepaid);
    var html = items.map(function (i) {
      return billRow(i.label || "Item", TD.formatPeso(Number(i.amount) || 0));
    }).join("");

    if (prepaid > 0) html += billRow("Consultation Fee", TD.formatPeso(prepaid));
    html += billRow("Paid cash on hand", TD.formatPeso(Math.max(total - prepaid, 0)));
    html += billRow("Total", TD.formatPeso(total), "bill-total");
    return html;
  }

  /* consultation fee paid before the bill (online, or at booking for a walk-in) */
  function prepaidFee() {
    if (appt.bill && "prepaid" in appt.bill) return Number(appt.bill.prepaid) || 0;
    return appt.paymentStatus === "paid" ? Number(appt.fee || 0) : 0;
  }

  /* starting rows: the saved bill, or the booked procedures with their Services prices */
  function startingRows() {
    if (appt.bill) {
      return appt.bill.items
        .filter(function (i) { return i.kind === "procedure"; })
        .map(function (i) { return { label: i.label, amount: Number(i.amount) }; });
    }

    /* a consultation-only visit starts empty: the consultation fee covers it */
    var booked = (appt.procedures && appt.procedures.length ? appt.procedures : String(appt.procedure || "").split(","))
      .map(function (name) { return name.trim(); })
      .filter(function (name) { return name && !isConsultation(name); });

    return booked.map(function (name) {
      var service = services().filter(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })[0];
      return { label: name, amount: service ? Number(service.price || 0) : 0 };
    });
  }

  function openBillForm() {
    var rows = startingRows();
    var prepaid = prepaidFee();

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay show";

    var options = services().map(function (p, i) {
      return '<option value="' + i + '">' + esc(p.name) + " · " + esc(TD.formatPeso(p.price)) + "</option>";
    }).join("");

    overlay.innerHTML =
      '<div class="modal wide">' +
      "<h3>" + (appt.bill ? "Edit bill" : "Bill this visit") + "</h3>" +
      "<p>Add the procedures done. Prices come from Services and can be changed. Leave it empty for a consultation-only visit. Saving logs the bill as paid.</p>" +
      '<div class="bill-rows" id="billRows"></div>' +
      '<div class="bill-add">' +
      '<select class="form-control" id="billAdd">' +
      '<option value="">+ Add a procedure…</option>' + options +
      '<option value="other">Other item</option>' +
      "</select></div>" +
      '<div class="bill-summary" id="billSummary"></div>' +
      '<div class="bill-error hidden" id="billError"></div>' +
      '<div class="form-actions">' +
      '<button type="button" class="btn btn-outline" data-bill="cancel">Go back</button>' +
      '<button type="button" class="btn btn-primary" data-bill="save">Save Bill</button>' +
      "</div></div>";

    document.body.appendChild(overlay);

    var rowsBox = overlay.querySelector("#billRows");
    var summary = overlay.querySelector("#billSummary");
    var errorBox = overlay.querySelector("#billError");

    function renderSummary() {
      summary.innerHTML = breakdownHtml(rows, prepaid);
    }

    function renderRows() {
      rowsBox.innerHTML = rows.map(function (r, i) {
        return (
          '<div class="bill-row" data-row="' + i + '">' +
          '<input type="text" class="form-control" data-field="label" value="' + esc(r.label) + '" placeholder="Item">' +
          '<div class="bill-amount"><span>₱</span>' +
          '<input type="number" class="form-control" data-field="amount" min="0" step="1" value="' + esc(String(r.amount)) + '"></div>' +
          '<button type="button" class="bill-remove" data-remove="' + i + '" aria-label="Remove">×</button>' +
          "</div>"
        );
      }).join("");
      renderSummary();
    }

    function close() {
      overlay.remove();
    }

    function save() {
      var bad = rows.some(function (r) {
        return !String(r.label).trim() || r.amount === "" || !(Number(r.amount) >= 0);
      });

      if (bad) {
        errorBox.textContent = "Every item needs a name and an amount of 0 or more.";
        errorBox.classList.remove("hidden");
        return;
      }

      var items = rows.map(function (r) {
        return { kind: "procedure", label: String(r.label).trim(), amount: Number(r.amount) };
      });
      var total = billTotalOf(items, prepaid);
      var cash = Math.max(total - prepaid, 0);

      var editing = Boolean(appt.bill);
      /* the patient pays at the visit, so the bill is saved as paid */
      appt.bill = { items: items, prepaid: prepaid, cash: cash, total: total, savedAt: new Date().toISOString() };

      var breakdown = items.map(function (i) {
        return i.label + " " + TD.formatPeso(i.amount);
      }).join(", ") || "Consultation only";

      close();
      commit(
        editing ? "Bill updated." : "Bill saved.",
        (editing ? "Bill updated: " : "Bill paid at clinic: ") + breakdown +
          ". Cash on hand " + TD.formatPeso(cash) + ". Total " + TD.formatPeso(total)
      );
    }

    rowsBox.addEventListener("input", function (event) {
      var row = event.target.closest("[data-row]");
      if (!row) return;
      rows[Number(row.getAttribute("data-row"))][event.target.getAttribute("data-field")] = event.target.value;
      errorBox.classList.add("hidden");
      renderSummary();
    });

    rowsBox.addEventListener("click", function (event) {
      var button = event.target.closest("[data-remove]");
      if (!button) return;
      rows.splice(Number(button.getAttribute("data-remove")), 1);
      renderRows();
    });

    overlay.querySelector("#billAdd").addEventListener("change", function (event) {
      var value = event.target.value;
      if (!value) return;

      if (value === "other") {
        rows.push({ label: "", amount: 0 });
      } else {
        var p = services()[Number(value)];
        rows.push({ label: p.name, amount: Number(p.price || 0) });
      }

      event.target.value = "";
      errorBox.classList.add("hidden");
      renderRows();

      var inputs = rowsBox.querySelectorAll('[data-field="' + (value === "other" ? "label" : "amount") + '"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    overlay.addEventListener("click", function (event) {
      if (event.target === overlay || event.target.closest('[data-bill="cancel"]')) close();
      if (event.target.closest('[data-bill="save"]')) save();
    });

    renderRows();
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
    renderBill();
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

    if (action === "bill") {
      openBillForm();
    }

    if (action === "confirm") {
      appt.status = "confirmed";
      commit("Appointment confirmed.", "Appointment confirmed");
    }

    if (action === "complete") {
      appt.status = "completed";
      commit("Marked as completed.", "Visit marked as completed");
      /* bill the visit right away while the quote is fresh */
      openBillForm();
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
          /* the patient sees this on their appointment and dashboard */
          appt.cancelledBy = "clinic";
          appt.cancelReason = reason || "";
          appt.cancelledAt = new Date().toISOString();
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