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

  /* ---------- walk-in modal ----------
     Same steps as the patient booking page, but the clinic can
     book today or tomorrow (the patient page starts 2 days out)
     and picks a patient who already has an account. */

  var picked = null; /* the chosen patient record */
  var pickedTime = "";

  function patients() {
    return TD.getPatients().filter(function (p) { return !p.archived; });
  }

  /* pending or confirmed: a patient can only have one at a time, like on the booking page */
  function activeAppointment(p) {
    return TD.getAppointments().filter(function (a) {
      return (a.patientId === p.id || TD.patientName(a) === p.name) &&
        (a.status === "pending" || a.status === "confirmed");
    })[0];
  }

  function renderResults() {
    var q = el("gPatient").value.trim().toLowerCase();
    var box = el("gPatientResults");

    if (!q || (picked && el("gPatient").value === picked.name)) {
      box.classList.add("hidden");
      return;
    }

    var found = patients().filter(function (p) {
      return [p.name, p.email, p.phone].join(" ").toLowerCase().indexOf(q) !== -1;
    }).slice(0, 6);

    box.innerHTML = found.length
      ? found.map(function (p) {
        return '<button type="button" class="patient-result" data-patient="' + esc(p.id) + '">' +
          "<strong>" + esc(p.name) + "</strong>" +
          "<span>" + esc([p.email, p.phone].filter(Boolean).join(" · ") || "No contact details") + "</span></button>";
      }).join("")
      : '<p class="patient-empty">No patient found. Ask them to create an account first.</p>';
    box.classList.remove("hidden");
  }

  function pickPatient(id) {
    picked = TD.getPatient(id);
    el("gPatient").value = picked.name;
    el("gPatientResults").classList.add("hidden");

    var active = activeAppointment(picked);
    TD.setInvalid("gPatientGroup", Boolean(active), active
      ? picked.name + " already has an appointment on " + TD.formatDate(active.date) + " · " + active.time + "."
      : "");
    el("gPatientHint").textContent = active ? "" : [picked.email, picked.phone].filter(Boolean).join(" · ");
  }

  function renderProcedures() {
    var icons = [["icon-blue", "☺"], ["icon-green", "✦"], ["icon-orange", "◆"], ["icon-red", "✚"]];
    var active = TD.getProcedures().filter(function (p) { return p.active; });

    el("gProcedures").innerHTML = active.length
      ? active.map(function (p, i) {
        var ic = icons[i % icons.length];
        var meta = [p.description, p.duration ? p.duration + " mins" : ""].filter(Boolean).join(" · ");
        return '<label class="option-card"><input type="checkbox" name="gProcedure" value="' + esc(p.name) + '">' +
          '<div class="option-card-body"><div class="icon-box ' + ic[0] + '">' + ic[1] + "</div>" +
          '<div><div class="option-title">' + esc(p.name) + '</div><div class="option-desc">' + esc(meta) + "</div></div>" +
          "</div></label>";
      }).join("")
      : '<p class="text-muted">No active procedures. Add one under Clinic › Services.</p>';
  }

  function pickedProcedures() {
    return Array.prototype.map.call(
      document.querySelectorAll('input[name="gProcedure"]:checked'),
      function (input) { return input.value; }
    );
  }

  /* slot buttons built from the shared time select, so booked, closed
     and already-passed hours are worked out in one place */
  function renderSlots() {
    var iso = el("gDate").value;
    var problem = iso ? TD.dateProblem(iso) : "";
    var box = el("gSlots");

    pickedTime = "";
    TD.setInvalid("gTimeGroup", false);
    TD.setInvalid("gDateGroup", Boolean(problem), problem);

    if (!iso || problem) {
      box.innerHTML = "";
      el("gTimeHint").textContent = "Select a date to see available times.";
      return;
    }

    var available = TD.fillTimeSelect(el("gTime"), iso, list);

    box.innerHTML = Array.prototype.slice.call(el("gTime").options, 1).map(function (o) {
      var reason = o.disabled ? o.textContent.replace(o.value, "").replace(/[()\s]/g, "") : "";
      return '<button type="button" class="time-slot" data-time="' + esc(o.value) + '"' +
        (o.disabled ? ' disabled title="' + esc(reason.charAt(0).toUpperCase() + reason.slice(1)) + '"' : "") +
        ">" + esc(o.value) + "</button>";
    }).join("");

    el("gTimeHint").textContent = available
      ? available + " slot" + (available === 1 ? "" : "s") + " available."
      : "No slots left on this date. Please choose another day.";
  }

  function openModal() {
    el("walkinForm").reset();
    ["gPatientGroup", "gProcedureGroup", "gDateGroup", "gTimeGroup"].forEach(function (id) {
      TD.setInvalid(id, false);
    });

    picked = null;
    el("gPatientResults").classList.add("hidden");
    el("gPatientHint").textContent = "Not in the list? Ask the patient to create an account first.";
    renderProcedures();
    el("gDate").min = TD.todayIso();
    renderSlots();

    el("walkinModal").classList.add("show");
    el("gPatient").focus();
  }

  function closeModal() {
    el("walkinModal").classList.remove("show");
  }

  function handleSubmit(event) {
    event.preventDefault();

    var procedures = pickedProcedures();
    var date = el("gDate").value;
    var dateProblem = TD.dateProblem(date);
    var active = picked && activeAppointment(picked);
    var patientOk = picked && el("gPatient").value === picked.name && !active;

    TD.setInvalid("gPatientGroup", !patientOk, active
      ? picked.name + " already has an appointment on " + TD.formatDate(active.date) + " · " + active.time + "."
      : "Please choose a patient from the list.");
    TD.setInvalid("gProcedureGroup", !procedures.length);
    TD.setInvalid("gDateGroup", Boolean(dateProblem), dateProblem);
    TD.setInvalid("gTimeGroup", !dateProblem && !pickedTime);

    if (!patientOk || !procedures.length || dateProblem || !pickedTime) {
      var first = el("walkinForm").querySelector(".invalid");
      if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    var now = new Date().toISOString();
    var paid = el("gPaid").checked;

    var appointment = {
      id: TD.nextId(list),
      patientId: picked.id,
      patientName: picked.name,
      procedure: procedures.join(", "),
      procedures: procedures,
      date: date,
      time: pickedTime,
      notes: el("gNotes").value.trim(),
      status: "confirmed",
      paymentStatus: paid ? "paid" : "unpaid",
      fee: TD.CONSULTATION_FEE,
      source: "walk-in",
      createdAt: now,
      payment: paid
        ? { method: "Cash (at clinic)", proofName: "", verifiedAt: now }
        : null,
      history: [{ text: "Booked by the clinic", at: now }],
    };

    list.push(appointment);
    TD.saveAppointments(list);

    closeModal();
    render();
    TD.toast("Appointment " + appointment.id + " booked for " + picked.name + ".");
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
    el("gDate").addEventListener("change", renderSlots);
    el("gPatient").addEventListener("input", function () {
      if (picked && el("gPatient").value !== picked.name) picked = null;
      TD.setInvalid("gPatientGroup", false);
      renderResults();
    });
    el("gPatientResults").addEventListener("click", function (event) {
      var row = event.target.closest("[data-patient]");
      if (row) pickPatient(row.getAttribute("data-patient"));
    });
    el("gProcedures").addEventListener("change", function () {
      TD.setInvalid("gProcedureGroup", false);
    });
    el("gSlots").addEventListener("click", function (event) {
      var slot = event.target.closest("[data-time]");
      if (!slot || slot.disabled) return;
      pickedTime = slot.getAttribute("data-time");
      el("gSlots").querySelectorAll(".time-slot").forEach(function (b) {
        b.classList.toggle("selected", b === slot);
      });
      TD.setInvalid("gTimeGroup", false);
    });
    el("walkinForm").addEventListener("submit", handleSubmit);

    /* the dashboard's "+ New Appointment" links here with #new */
    if (window.location.hash === "#new") openModal();
  });
})();