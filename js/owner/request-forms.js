/* =====================================
   TanDEM - OWNER DOCUMENT REQUESTS
   Same layout as Payment Verification: a queue of pending
   requests (tandemPatientRequests) and the selected one's details.
   Approve -> status "approved"
   Decline -> status "declined" with a reason the patient sees
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var requests = [];
  var selectedId = null;

  var TYPES = {
    record: "Copy of dental records",
    certificate: "Dental certificate",
    prescription: "Prescription",
    other: "Other document"
  };

  function el(id) {
    return document.getElementById(id);
  }

  function statusOf(r) {
    return r.status || "pending";
  }

  /* pending requests, oldest first */
  function queue() {
    return requests
      .filter(function (r) { return statusOf(r) === "pending"; })
      .sort(function (a, b) { return new Date(a.createdAt || a.date) - new Date(b.createdAt || b.date); });
  }

  function currentFrom(items) {
    return items.filter(function (r) { return r.id === selectedId; })[0] || items[0] || null;
  }

  function renderStats(items) {
    el("statQueue").textContent = items.length;
    el("statApproved").textContent = requests.filter(function (r) { return statusOf(r) === "approved"; }).length;
    el("statDeclined").textContent = requests.filter(function (r) { return statusOf(r) === "declined"; }).length;
  }

  function renderQueue(items, current) {
    var box = el("queueList");

    if (!items.length) {
      box.innerHTML = '<div class="empty-state"><p>No requests waiting.</p></div>';
      return;
    }

    box.innerHTML = items.map(function (r) {
      var sent = r.createdAt || r.date;
      return (
        '<button type="button" class="queue-item' + (current && r.id === current.id ? " active" : "") +
        '" data-select="' + esc(r.id) + '">' +
        '<div class="mini-title">' + esc(r.patientName || "Patient") + "</div>" +
        '<div class="mini-meta">' + esc(TYPES[r.type] || TYPES.other) +
        (sent ? " · " + esc(TD.timeAgo(sent)) : "") + "</div></button>"
      );
    }).join("");
  }

  function item(label, value) {
    return '<div class="detail-item"><span class="label">' + label + '</span><span class="value">' + esc(value || "—") + "</span></div>";
  }

  function renderDetail(current) {
    var box = el("requestDetail");

    if (!current) {
      box.innerHTML = '<div class="empty-state"><p>Nothing to review right now.</p></div>';
      return;
    }

    var sent = current.createdAt || current.date;

    box.innerHTML =
      '<div class="detail-grid">' +
      item("Patient", current.patientName) +
      item("Document", TYPES[current.type] || TYPES.other) +
      item("Email", current.email) +
      item("Contact Number", current.phone || current.contactNumber) +
      item("Submitted", sent ? TD.formatDateTime(sent) : "") +
      "</div>" +
      '<div class="alert alert-info mt-20"><span>ⓘ</span><span>' +
      esc(current.details || current.description || "No details given.") + "</span></div>" +
      '<div class="btn-row mt-20">' +
      '<button type="button" class="btn btn-success btn-lg" data-action="approve" data-id="' + esc(current.id) + '">Approve Request</button>' +
      '<button type="button" class="btn btn-danger btn-lg" data-action="decline" data-id="' + esc(current.id) + '">Decline</button>' +
      "</div>";
  }

  function render() {
    requests = TD.getPatientRequests() || [];
    var items = queue();
    var current = currentFrom(items);
    selectedId = current ? current.id : null;

    renderStats(items);
    renderQueue(items, current);
    renderDetail(current);
  }

  function find(id) {
    return requests.filter(function (r) { return r.id === id; })[0];
  }

  function update(r, changes, message) {
    TD.savePatientRequest(Object.assign({}, r, changes, { reviewedAt: new Date().toISOString() }));
    selectedId = null;
    render();
    TD.toast(message);
  }

  function approve(id) {
    var r = find(id);
    if (r) update(r, { status: "approved" }, "Request approved.");
  }

  function decline(id) {
    var r = find(id);
    if (!r) return;

    TD.dialog(
      {
        title: "Decline this request?",
        text: "The patient will see your reason on their profile.",
        confirmLabel: "Decline",
        danger: true,
        field: { label: "Reason", placeholder: "e.g. Please visit the clinic to claim this in person", required: true },
      },
      function (reason) {
        update(r, { status: "declined", adminNotes: reason }, "Request declined.");
      }
    );
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* the dashboard opens a specific request through the shared selection */
    var saved = TD.getSelectedId();
    if (saved) selectedId = saved;

    render();

    document.addEventListener("click", function (event) {
      var select = event.target.closest("[data-select]");
      if (select) {
        selectedId = select.getAttribute("data-select");
        render();
        return;
      }

      var action = event.target.closest("[data-action]");
      if (action) {
        var id = action.getAttribute("data-id");
        if (action.getAttribute("data-action") === "approve") approve(id);
        else decline(id);
      }
    });
  });
})();
