/* =====================================
   TanDEM - OWNER APPOINTMENTS LIST
   Tabs, search, date filter and the walk-in booking form.
   Cancelled appointments are not listed.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;

  var TABS = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "confirmed", label: "Confirmed" },
    { key: "completed", label: "Completed" },
    { key: "missed", label: "Missed" },
  ];

  var list = [];
  var activeTab = "all";

  function el(id) {
    return document.getElementById(id);
  }

  /* ---------- list ---------- */

  /* the full list is kept for saving; this is only what's shown */
  function listed() {
    return list.filter(function (a) { return a.status !== "cancelled"; });
  }

  function matches(a) {
    if (activeTab !== "all" && a.status !== activeTab) return false;

    var date = el("dateFilter").value;
    if (date && a.date !== date) return false;

    var q = el("searchInput").value.trim().toLowerCase();
    if (q) {
      var hay = (TD.patientName(a) + " " + a.id + " " + a.procedure).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }

    return true;
  }

  function renderTabs() {
    var shown = listed();

    el("tabs").innerHTML = TABS.map(function (tab) {
      var count = tab.key === "all"
        ? shown.length
        : shown.filter(function (a) { return a.status === tab.key; }).length;

      return (
        '<button type="button" class="tab' + (tab.key === activeTab ? " active" : "") +
        '" data-tab="' + tab.key + '">' + tab.label +
        '<span class="tab-count">' + count + "</span></button>"
      );
    }).join("");
  }

  function renderTable() {
    var rows = TD.sortByDateTime(listed().filter(matches), true);
    var body = el("apptTable");

    if (!rows.length) {
      body.innerHTML =
        '<tr><td colspan="7"><div class="empty-state"><p>No appointments match your filters.</p></div></td></tr>';
      return;
    }

    body.innerHTML = rows.map(function (a) {
      return (
        "<tr>" +
        "<td>" + esc(TD.formatDate(a.date)) + "</td>" +
        "<td>" + esc(a.time) + "</td>" +
        '<td><span class="table-patient">' + esc(TD.patientName(a)) + "</span>" +
        '<span class="table-subtext">' + esc(a.id) + "</span></td>" +
        "<td>" + esc(a.procedure) + "</td>" +
        "<td>" + TD.statusBadge(a) + "</td>" +
        "<td>" + TD.paymentBadge(a) + "</td>" +
        '<td><a href="#" class="text-link" data-view="' + esc(a.id) + '">View</a></td>' +
        "</tr>"
      );
    }).join("");
  }

  function render() {
    renderTabs();
    renderTable();
  }

  /* ---------- walk-in modal ---------- */

  function fillProcedures() {
    var select = el("gProcedure");
    select.innerHTML = '<option value="">Select a procedure</option>';

    TD.getProcedures()
      .filter(function (p) { return p.active; })
      .forEach(function (p) {
        var option = document.createElement("option");
        option.value = p.name;
        option.textContent = p.name;
        select.appendChild(option);
      });
  }

  function openModal() {
    el("walkinForm").reset();
    ["gNameGroup", "gProcedureGroup", "gDateGroup", "gTimeGroup"].forEach(function (id) {
      TD.setInvalid(id, false);
    });

    fillProcedures();
    el("gDate").min = TD.todayIso();
    TD.fillTimeSelect(el("gTime"), "", list);

    el("walkinModal").classList.add("show");
    el("gName").focus();
  }

  function closeModal() {
    el("walkinModal").classList.remove("show");
  }

  function onDateChange() {
    var iso = el("gDate").value;
    var problem = TD.dateProblem(iso);

    if (problem) {
      TD.setInvalid("gDateGroup", true, problem);
      TD.fillTimeSelect(el("gTime"), "", list);
      return;
    }

    TD.setInvalid("gDateGroup", false);
    var available = TD.fillTimeSelect(el("gTime"), iso, list);

    if (!available) {
      TD.setInvalid("gDateGroup", true, "No slots left on this date. Please choose another day.");
    }
  }

  /* adds a walk-in to the Patient Directory if the name isn't there yet */
  function addToDirectory(name) {
    var exists = TD.getPatients().some(function (p) {
      return String(p.name || "").toLowerCase() === name.toLowerCase();
    });

    if (!exists) TD.savePatient({ name: name, source: "walk-in" });
  }

  function handleSubmit(event) {
    event.preventDefault();

    var name = el("gName").value.trim().replace(/\s+/g, " ");
    var procedure = el("gProcedure").value;
    var date = el("gDate").value;
    var time = el("gTime").value;

    var nameOk = name.length >= 2 && /^[A-Za-zÀ-ÿ.'\- ]+$/.test(name);
    var dateProblem = TD.dateProblem(date);

    TD.setInvalid("gNameGroup", !nameOk, "Use letters, spaces, periods, hyphens and apostrophes only.");
    TD.setInvalid("gProcedureGroup", !procedure);
    TD.setInvalid("gDateGroup", Boolean(dateProblem), dateProblem);
    TD.setInvalid("gTimeGroup", !dateProblem && !time);

    if (!nameOk || !procedure || dateProblem || !time) return;

    var now = new Date().toISOString();
    var amount = Number(el("gAmount").value);
    var paid = amount > 0;

    var appointment = {
      id: TD.nextId(list),
      patientName: name,
      procedure: procedure,
      date: date,
      time: time,
      notes: el("gNotes").value.trim(),
      status: "confirmed",
      paymentStatus: paid ? "paid" : "unpaid",
      fee: paid ? amount : TD.CONSULTATION_FEE,
      source: "walk-in",
      createdAt: now,
      payment: paid
        ? { method: "Cash (at clinic)", proofName: "", verifiedAt: now }
        : null,
      history: [{ text: "Booked by the clinic", at: now }],
    };

    list.push(appointment);
    TD.saveAppointments(list);
    addToDirectory(name);

    closeModal();
    render();
    TD.toast("Appointment " + appointment.id + " booked for " + name + ".");
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();

    /* the dashboard links here with #pending, #confirmed, ... */
    var hashTab = window.location.hash.slice(1);
    if (TABS.some(function (t) { return t.key === hashTab; })) activeTab = hashTab;

    /* a patient profile links here with ?q=<patient name> to show only their appointments */
    var q = new URLSearchParams(window.location.search).get("q");
    if (q) el("searchInput").value = q;

    render();

    el("tabs").addEventListener("click", function (event) {
      var tab = event.target.closest("[data-tab]");
      if (!tab) return;
      activeTab = tab.getAttribute("data-tab");
      render();
    });

    el("searchInput").addEventListener("input", renderTable);
    el("dateFilter").addEventListener("change", renderTable);

    el("clearFilters").addEventListener("click", function () {
      el("searchInput").value = "";
      el("dateFilter").value = "";
      activeTab = "all";
      render();
    });

    el("apptTable").addEventListener("click", function (event) {
      var view = event.target.closest("[data-view]");
      if (!view) return;
      event.preventDefault();
      TD.open("appointments/appointment-details.html", view.getAttribute("data-view"));
    });

    el("newBtn").addEventListener("click", openModal);
    el("walkinCancel").addEventListener("click", closeModal);
    el("walkinModal").addEventListener("click", function (event) {
      if (event.target === el("walkinModal")) closeModal();
    });
    el("gDate").addEventListener("change", onDateChange);
    el("walkinForm").addEventListener("submit", handleSubmit);

    /* the dashboard's "+ New Appointment" links here with #new */
    if (window.location.hash === "#new") openModal();
  });
})();