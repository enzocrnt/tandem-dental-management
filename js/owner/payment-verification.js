/* =====================================
   TanDEM - OWNER PAYMENT VERIFICATION
   Reads appointments with paymentStatus "for-verification"
   (set by Seb's payment.js).
   Approve -> paymentStatus "paid" (+ booking confirmed if pending)
   Reject  -> paymentStatus "unpaid" so the patient can resubmit
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var selectedId = null;

  function el(id) {
    return document.getElementById(id);
  }

  function queue() {
    return list
      .filter(function (a) { return a.paymentStatus === "for-verification" && a.status !== "cancelled"; })
      .sort(function (a, b) {
        var x = a.payment && a.payment.submittedAt ? new Date(a.payment.submittedAt) : 0;
        var y = b.payment && b.payment.submittedAt ? new Date(b.payment.submittedAt) : 0;
        return x - y;
      });
  }

  function currentFrom(items) {
    var found = items.filter(function (a) { return a.id === selectedId; })[0];
    return found || items[0] || null;
  }

  function renderStats(items) {
    el("statQueue").textContent = items.length;
    el("statAmount").textContent = TD.formatPeso(
      items.reduce(function (sum, a) { return sum + Number(a.fee || 0); }, 0)
    );
    el("statVerified").textContent = list.filter(function (a) {
      return a.paymentStatus === "paid" && a.payment && a.payment.method;
    }).length;
  }

  function renderQueue(items, current) {
    var box = el("queueList");

    if (!items.length) {
      box.innerHTML = '<div class="empty-state"><p>No payments waiting.</p></div>';
      return;
    }

    box.innerHTML = items.map(function (a) {
      var sent = a.payment && a.payment.submittedAt ? TD.timeAgo(a.payment.submittedAt) : "";
      return (
        '<button type="button" class="queue-item' + (current && a.id === current.id ? " active" : "") +
        '" data-select="' + esc(a.id) + '">' +
        '<div class="mini-title">' + esc(TD.patientName(a)) + "</div>" +
        '<div class="mini-meta">' + esc(a.id) + " · " + esc(TD.formatPeso(a.fee)) +
        (sent ? " · " + esc(sent) : "") + "</div></button>"
      );
    }).join("");
  }

  function renderDetail(current) {
    var box = el("verifyDetail");

    if (!current) {
      box.innerHTML =
        '<div class="empty-state"><p>Nothing to verify right now.</p>' +
        '<a href="appointments.html" class="btn btn-primary mt-20">Back to Appointments</a></div>';
      return;
    }

    var p = current.payment || {};

    box.innerHTML =
      '<div class="detail-grid">' +
      '<div class="detail-item"><span class="label">Patient</span><span class="value">' + esc(TD.patientName(current)) + "</span></div>" +
      '<div class="detail-item"><span class="label">Appointment</span><span class="value">' + esc(current.id) + "</span></div>" +
      '<div class="detail-item"><span class="label">Procedure</span><span class="value">' + esc(current.procedure) + "</span></div>" +
      '<div class="detail-item"><span class="label">Schedule</span><span class="value">' + esc(TD.formatDate(current.date)) + " · " + esc(current.time) + "</span></div>" +
      '<div class="detail-item"><span class="label">Amount Due</span><span class="value">' + esc(TD.formatPeso(current.fee)) + "</span></div>" +
      '<div class="detail-item"><span class="label">Payment Method</span><span class="value">' + esc(p.method || "—") + "</span></div>" +
      '<div class="detail-item"><span class="label">Reference No.</span><span class="value">' + esc(p.reference || "—") + "</span></div>" +
      '<div class="detail-item"><span class="label">Submitted</span><span class="value">' + (p.submittedAt ? esc(TD.formatDateTime(p.submittedAt)) : "—") + "</span></div>" +
      "</div>" +
      '<div class="proof-box mt-20"><span class="icon-box icon-green">▤</span>' +
      "<strong>" + esc(p.proofName || "No file name") + "</strong>" +
      '<span class="text-muted" style="font-size:11px">Receipt preview isn\'t available in this mockup.</span></div>' +
      '<div class="alert alert-info mt-20"><span>ⓘ</span><span>Match the reference number and the amount (' +
      esc(TD.formatPeso(current.fee)) + ") with your " + esc(p.method || "payment") + " records before approving.</span></div>" +
      '<div class="btn-row mt-20">' +
      '<button type="button" class="btn btn-success btn-lg" data-action="approve" data-id="' + esc(current.id) + '">Approve Payment</button>' +
      '<button type="button" class="btn btn-danger btn-lg" data-action="reject" data-id="' + esc(current.id) + '">Reject Proof</button>' +
      '<a href="appointment-details.html" class="btn btn-outline btn-lg" data-details="' + esc(current.id) + '">View Appointment</a>' +
      "</div>";
  }

  function render() {
    list = TD.getAppointments();
    var items = queue();
    var current = currentFrom(items);
    selectedId = current ? current.id : null;

    renderStats(items);
    renderQueue(items, current);
    renderDetail(current);
  }

  function find(id) {
    return list.filter(function (a) { return a.id === id; })[0];
  }

  function approve(id) {
    var a = find(id);
    if (!a) return;

    a.paymentStatus = "paid";
    a.payment = a.payment || {};
    a.payment.verifiedAt = new Date().toISOString();
    delete a.payment.rejectedReason;
    delete a.payment.rejectedAt;

    var confirmed = a.status === "pending";
    if (confirmed) a.status = "confirmed";

    TD.addHistory(a, confirmed ? "Payment verified. Appointment confirmed" : "Payment verified");
    TD.saveAppointments(list);

    selectedId = null;
    render();
    TD.toast(confirmed ? "Payment approved. Appointment confirmed." : "Payment approved.");
  }

  function reject(id) {
    var a = find(id);
    if (!a) return;

    TD.dialog(
      {
        title: "Reject this proof of payment?",
        text: "The patient will be asked to upload a new proof.",
        confirmLabel: "Reject Proof",
        danger: true,
        field: { label: "Reason", placeholder: "e.g. Reference number doesn't match", required: true },
      },
      function (reason) {
        a.paymentStatus = "unpaid";
        a.payment = a.payment || {};
        a.payment.rejectedReason = reason;
        a.payment.rejectedAt = new Date().toISOString();

        TD.addHistory(a, "Payment proof rejected: " + reason);
        TD.saveAppointments(list);

        selectedId = null;
        render();
        TD.toast("Proof rejected. The patient can upload again.");
      }
    );
  }

  document.addEventListener("DOMContentLoaded", function () {
    var saved = TD.getSelectedId();
    if (saved) selectedId = saved;

    render();

    document.addEventListener("click", function (event) {
      var select = event.target.closest("[data-select]");
      if (select) {
        selectedId = select.getAttribute("data-select");
        TD.save(TD.KEYS.selected, selectedId);
        render();
        return;
      }

      var action = event.target.closest("[data-action]");
      if (action) {
        var id = action.getAttribute("data-id");
        if (action.getAttribute("data-action") === "approve") approve(id);
        else reject(id);
        return;
      }

      var details = event.target.closest("[data-details]");
      if (details) TD.save(TD.KEYS.selected, details.getAttribute("data-details"));
    });
  });
})();
