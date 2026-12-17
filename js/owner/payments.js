/* =====================================
   TanDEM - OWNER PAYMENTS
   Overview of every consultation fee and visit bill. Once a visit
   is billed, its amount is the bill total (paid in full at the clinic).
   Cancelled appointments are left out unless their payment was
   already verified.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;

  var TABS = [
    { key: "all", label: "All" },
    { key: "paid", label: "Paid" },
    { key: "for-verification", label: "For Verification" },
    { key: "unpaid", label: "Unpaid" },
  ];

  var rows = [];
  var activeTab = "all";

  /* opened from an appointment's "View in Payments" button */
  var focusId = new URLSearchParams(window.location.search).get("appt") || "";

  function el(id) {
    return document.getElementById(id);
  }

  function sum(items) {
    return items.reduce(function (total, a) { return total + Number(a.fee || 0); }, 0);
  }

  function sumPaid(items) {
    return items.reduce(function (total, a) { return total + TD.amountPaid(a); }, 0);
  }

  function renderStats() {
    var paid = rows.filter(function (a) { return a.paymentStatus === "paid"; });
    var waiting = rows.filter(function (a) { return a.paymentStatus === "for-verification"; });
    var unpaid = rows.filter(function (a) { return a.paymentStatus === "unpaid"; });

    el("statCollected").textContent = TD.formatPeso(sumPaid(paid));
    el("statCollectedCaption").textContent = paid.length + (paid.length === 1 ? " payment" : " payments") + " verified";
    el("statWaiting").textContent = TD.formatPeso(sum(waiting));
    el("statWaitingCaption").textContent = waiting.length + (waiting.length === 1 ? " proof" : " proofs") + " submitted";
    el("statUnpaid").textContent = unpaid.length;
  }

  function renderTabs() {
    el("tabs").innerHTML = TABS.map(function (tab) {
      var count = tab.key === "all"
        ? rows.length
        : rows.filter(function (a) { return a.paymentStatus === tab.key; }).length;

      return (
        '<button type="button" class="tab' + (tab.key === activeTab ? " active" : "") +
        '" data-tab="' + tab.key + '">' + tab.label +
        '<span class="tab-count">' + count + "</span></button>"
      );
    }).join("");
  }

  function renderTable() {
    var q = el("searchInput").value.trim().toLowerCase();

    var shown = TD.sortByDateTime(
      rows.filter(function (a) {
        if (activeTab !== "all" && a.paymentStatus !== activeTab) return false;
        if (!q) return true;
        return (TD.patientName(a) + " " + a.id).toLowerCase().indexOf(q) !== -1;
      }),
      true
    );

    var body = el("paymentsTable");

    if (!shown.length) {
      body.innerHTML = '<tr><td colspan="6"><div class="empty-state"><p>No payments match your filters.</p></div></td></tr>';
      return;
    }

    body.innerHTML = shown.map(function (a) {
      var p = a.payment || {};
      var verify = a.paymentStatus === "for-verification";

      return (
        "<tr" + (a.id === focusId ? ' class="row-focus" id="focusRow"' : "") + ">" +
        '<td><span class="table-patient">' + esc(a.id) + "</span>" +
        '<span class="table-subtext">' + esc(TD.formatDate(a.date)) + " · " + esc(a.procedure) + "</span></td>" +
        "<td>" + esc(TD.patientName(a)) + "</td>" +
        "<td>" + esc(p.method || "—") + "</td>" +
        "<td>" + esc(TD.formatPeso(TD.billTotal(a))) +
        '<span class="table-subtext">' + (a.bill ? "Visit bill" : "Consultation fee") + "</span></td>" +
        "<td>" + TD.paymentBadge(a) + "</td>" +
        '<td><div class="row-actions">' +
        '<a href="#" class="text-link" data-go="appointments/appointment-details.html" data-id="' + esc(a.id) + '">View Appointment</a>' +
        (verify
          ? '<a href="#" class="text-link" data-go="appointments/payment-verification.html" data-id="' + esc(a.id) + '">Verify</a>'
          : "") +
        "</div></td>" +
        "</tr>"
      );
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* a cancelled appointment only stays here if its payment was verified */
    rows = TD.getAppointments().filter(TD.inPayments);

    if (focusId) el("searchInput").value = focusId;

    renderStats();
    renderTabs();
    renderTable();

    var focusRow = el("focusRow");
    if (focusRow) focusRow.scrollIntoView({ behavior: "smooth", block: "center" });

    el("tabs").addEventListener("click", function (event) {
      var tab = event.target.closest("[data-tab]");
      if (!tab) return;
      activeTab = tab.getAttribute("data-tab");
      renderTabs();
      renderTable();
    });

    el("searchInput").addEventListener("input", renderTable);

    el("paymentsTable").addEventListener("click", function (event) {
      var link = event.target.closest("[data-go]");
      if (!link) return;
      event.preventDefault();
      TD.open(link.getAttribute("data-go"), link.getAttribute("data-id"));
    });
  });
})();