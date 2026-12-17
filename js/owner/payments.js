/* =====================================
   TanDEM - OWNER PAYMENTS
   Overview of every consultation fee. Cancelled appointments
   are left out unless their payment was already verified.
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

  function el(id) {
    return document.getElementById(id);
  }

  function sum(items) {
    return items.reduce(function (total, a) { return total + Number(a.fee || 0); }, 0);
  }

  function renderStats() {
    var paid = rows.filter(function (a) { return a.paymentStatus === "paid"; });
    var waiting = rows.filter(function (a) { return a.paymentStatus === "for-verification"; });
    var unpaid = rows.filter(function (a) { return a.paymentStatus === "unpaid"; });

    el("statCollected").textContent = TD.formatPeso(sum(paid));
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
        var p = a.payment || {};
        return (TD.patientName(a) + " " + a.id + " " + (p.reference || "")).toLowerCase().indexOf(q) !== -1;
      }),
      true
    );

    var body = el("paymentsTable");

    if (!shown.length) {
      body.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>No payments match your filters.</p></div></td></tr>';
      return;
    }

    body.innerHTML = shown.map(function (a) {
      var p = a.payment || {};
      var verify = a.paymentStatus === "for-verification";

      return (
        "<tr>" +
        '<td><span class="table-patient">' + esc(a.id) + "</span>" +
        '<span class="table-subtext">' + esc(TD.formatDate(a.date)) + " · " + esc(a.procedure) + "</span></td>" +
        "<td>" + esc(TD.patientName(a)) + "</td>" +
        "<td>" + esc(p.method || "—") + "</td>" +
        "<td>" + esc(p.reference || "—") + "</td>" +
        "<td>" + esc(TD.formatPeso(a.fee)) + "</td>" +
        "<td>" + TD.paymentBadge(a) + "</td>" +
        '<td><a href="#" class="text-link" data-go="' + (verify ? "appointments/payment-verification.html" : "appointments/appointment-details.html") +
        '" data-id="' + esc(a.id) + '">' + (verify ? "Verify" : "View") + "</a></td>" +
        "</tr>"
      );
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* a cancelled appointment only stays here if its payment was verified */
    rows = TD.getAppointments().filter(function (a) {
      return !(a.status === "cancelled" && a.paymentStatus !== "paid");
    });

    renderStats();
    renderTabs();
    renderTable();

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