/* =====================================
   TanDEM - PATIENT PROFILE
   Same layout as the owner patient profile: a header, tabs
   above one card, and the Overview as a two column grid.
   Tabs (also in the sidebar under Profile, through the hash):
   Overview, Appointments, Payments, Dental History, Issued Documents,
   Document Requests.

   View only: the clinic keeps the contact details and medical
   history. Document requests go to tandemPatientRequests and
   the clinic approves or declines them on Document Requests.
   Once approved, the patient can print it with the clinic's
   letterhead (print-document.js): a certificate or prescription
   prints the latest one the clinic issued on the owner profile.

   Dental History and Issued Documents are read only: the treatments the
   clinic recorded, and the documents it issued to this account.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;

  var TABS = ["Overview", "Appointments", "Payments", "Dental History", "Issued Documents", "Document Requests"];

  /* same document types as the owner Document Requests page */
  var TYPES = [
    ["certificate", "Medical certificate"],
    ["prescription", "Prescription"],
    ["other", "Other document"],
  ];

  /* same fields and labels as the owner profile */
  var CONTACT = [
    ["phone", "Phone"],
    ["email", "Email"],
    ["birthdate", "Date of Birth"],
    ["address", "Address"],
    ["emergencyContact", "Emergency contact"],
    ["emergencyPhone", "Emergency phone"],
  ];

  var HISTORY = [
    ["medicalConditions", "Medical conditions"],
    ["allergies", "Allergies"],
    ["medications", "Current medications"],
    ["surgeries", "Surgeries / hospitalizations"],
  ];

  var account, record, info, health, tab;

  /* ---------- small helpers ---------- */

  function el(id) {
    return document.getElementById(id);
  }

  function slug(t) {
    return t.toLowerCase().replace(/ /g, "-");
  }

  function tabFromHash() {
    var h = window.location.hash.slice(1);
    return TABS.filter(function (t) { return slug(t) === h; })[0] || "Overview";
  }

  function button(label, act, id, cls) {
    return '<button type="button" class="btn btn-sm ' + (cls || "btn-soft") + '" data-act="' + act + '"' +
      (id ? ' data-id="' + esc(id) + '"' : "") + ">" + label + "</button>";
  }

  function head(title, actions) {
    return '<div class="section-head"><h3>' + title + "</h3>" + (actions || "") + "</div>";
  }

  function row(label, value, cls) {
    return '<div class="info-row' + (cls ? " " + cls : "") + '"><span class="label">' + label +
      '</span><span class="value">' + esc(value || "—") + "</span></div>";
  }

  function box(html) {
    return '<div class="overview-box">' + html + "</div>";
  }

  function entries(list, html, empty) {
    return list.map(function (x) { return '<div class="entry">' + html(x) + "</div>"; }).join("") ||
      '<p class="text-muted">' + (empty || "Nothing here yet.") + "</p>";
  }

  function age(iso) {
    var birth = TD.parseDate(iso);
    var now = new Date();
    var years = now.getFullYear() - birth.getFullYear();
    var m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) years--;
    return years;
  }

  function hasAllergy(text) {
    return text && !/^(none|n\/a|no)\b/i.test(String(text).trim());
  }

  function typeLabel(type) {
    var found = TYPES.filter(function (t) { return t[0] === type; })[0];
    return found ? found[1] : "Other document";
  }

  /* what an approved request prints: the latest certificate or
     prescription the clinic issued, or a request slip for anything else */
  function printable(r) {
    if (r.type === "certificate") {
      var c = record.id ? TD.getCertificates(record.id).slice(-1)[0] : null;
      return c ? function () { TDPrint.certificate(info.name, c); } : null;
    }
    if (r.type === "prescription") {
      var rx = record.id ? TD.getPrescriptions(record.id).slice(-1)[0] : null;
      return rx ? function () { TDPrint.prescription(info.name, rx); } : null;
    }
    return function () { TDPrint.requestSlip(info.name, r, typeLabel(r.type)); };
  }

  function toast(message) {
    var box = el("toast");
    if (!box) return;
    box.textContent = message;
    box.classList.add("show");
    setTimeout(function () { box.classList.remove("show"); }, 2600);
  }

  /* ---------- this patient's data ---------- */

  function myAppointments() {
    return TD.getAppointments().filter(function (a) {
      return !a.patientName || a.patientName === account.name;
    });
  }

  function myRequests() {
    return TD.getPatientRequests().filter(function (r) {
      return r.patientName === account.name || (record.id && r.patientId === record.id);
    }).reverse();
  }

  /* treatments the clinic recorded, newest visit first */
  function myTreatments() {
    if (!record.id) return [];
    var all = TD.getAppointments();
    return TD.getTreatmentRecords(record.id).map(function (r) {
      return Object.assign({}, r, { visit: all.filter(function (a) { return a.id === r.appointmentId; })[0] });
    }).sort(function (a, b) {
      return String(b.visit ? b.visit.date : "").localeCompare(String(a.visit ? a.visit.date : ""));
    });
  }

  /* only documents the clinic issued to this patient */
  function myDocuments() {
    if (!record.id) return [];
    function issued(kind, label, list) {
      return list.filter(TD.isIssued).map(function (d) { return Object.assign({ kind: kind, label: label }, d); });
    }
    return issued("rx", "Prescription", TD.getPrescriptions(record.id))
      .concat(issued("cert", "Medical certificate", TD.getCertificates(record.id)))
      .concat(issued("file", "File", TD.getPatientFiles(record.id)))
      .sort(function (a, b) { return String(b.issuedAt || "").localeCompare(String(a.issuedAt || "")); });
  }

  function documentTitle(d) {
    if (d.kind === "rx") return [d.medication, d.strength].filter(Boolean).join(" ");
    if (d.kind === "cert") return TDPrint.certificateProcedures(d).join(", ") || "Medical certificate";
    return d.title;
  }

  function isActive(a) {
    return a.status === "pending" || a.status === "confirmed";
  }

  /* ---------- pieces used by more than one tab ---------- */

  function apptHtml(a) {
    return '<div class="appt-line"><span>' + esc(TD.formatDate(a.date) + " · " + a.time) +
      "<br><strong>" + esc(a.procedure) + "</strong></span>" +
      '<span class="appt-actions">' + TD.statusBadge(a) + button("View", "appt", a.id) + "</span></div>";
  }

  function requestHtml(r) {
    var status = r.status || "pending";
    var cls = status === "approved" ? "badge-success" : status === "declined" ? "badge-danger" : "badge-warning";
    var sent = new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    var ready = status === "approved" && printable(r);
    var note = status === "declined" && r.adminNotes
      ? '<small class="request-reason">Reason: ' + esc(r.adminNotes) + "</small>"
      : status === "approved"
        ? '<small class="entry-sub">' + (ready ? "Ready to print." : "The clinic is still preparing it.") + "</small>"
        : "";
    return (
      '<div class="appt-line"><span><strong>' + esc(typeLabel(r.type)) + "</strong>" +
      '<small class="entry-sub">Sent ' + esc(sent) + "</small>" + note + "</span>" +
      '<span class="appt-actions"><span class="badge ' + cls + '">' +
      esc(status.charAt(0).toUpperCase() + status.slice(1)) + "</span>" +
      (ready ? button("Print", "print", r.id) : "") + "</span></div>"
    );
  }

  /* ---------- tabs ---------- */

  var views = {
    "Overview": function () {
      var recent = TD.sortByDateTime(myAppointments(), true).slice(0, 4);

      return '<div class="overview-grid">' +
        box(head("Contact information") +
          CONTACT.map(function (f) {
            return f[0] === "birthdate"
              ? row(f[1], info.birthdate && TD.formatDate(info.birthdate)) +
                row("Age", info.birthdate && age(info.birthdate) + " years old")
              : row(f[1], info[f[0]]);
          }).join("") +
          row("Date Account Created", info.createdAt && TD.formatDate(info.createdAt.slice(0, 10)))) +
        box(head("Medical history") +
          HISTORY.map(function (f) {
            return f[0] === "allergies" && hasAllergy(health.allergies)
              ? row(f[1], "⚠ " + health.allergies, "allergy-row")
              : row(f[1], health[f[0]]);
          }).join("") +
          '<p class="section-description mt-12">Kept by the clinic. Tell Dr. Tan if anything has changed.</p>') +
        box(head("Recent appointments", button("View all", "tab", "Appointments")) +
          entries(recent, apptHtml, "No appointments yet.")) +
        box(head("Document requests", button("View all", "tab", "Document Requests")) +
          entries(myRequests().slice(0, 3), requestHtml, "No requests yet.")) +
        "</div>";
    },

    "Appointments": function () {
      var all = myAppointments();
      var upcoming = TD.sortByDateTime(all.filter(isActive));
      var past = TD.sortByDateTime(all.filter(function (a) { return !isActive(a); }), true);

      return head("Upcoming", '<a class="btn btn-primary btn-sm" href="book-appointment.html">+ Book Appointment</a>') +
        entries(upcoming, apptHtml, "No upcoming appointments.") +
        head("Past") +
        entries(past, apptHtml, "No past appointments.");
    },

    "Payments": function () {
      var list = TD.sortByDateTime(myAppointments().filter(function (a) {
        var rejected = a.payment && a.payment.rejectedReason;
        return a.paymentStatus !== "unpaid" || a.bill || (rejected && a.status !== "cancelled");
      }), true);

      return head("Payments") +
        '<p class="text-muted chart-hint">The consultation fee is paid online. Procedures are paid at the clinic and shown on the bill.</p>' +
        entries(list, function (a) {
          var p = a.payment || {};
          var lines = [];
          lines.push("Consultation fee " + TD.formatPeso(a.fee) + (p.method ? " · " + p.method : ""));
          if (p.submittedAt) lines.push("Submitted " + TD.formatDateTime(p.submittedAt));
          if (a.bill) {
            lines.push("Bill total " + TD.formatPeso(a.bill.total) +
              ("cash" in a.bill ? " · " + TD.formatPeso(a.bill.cash) + " paid at the clinic" : ""));
          }
          var rejected = a.paymentStatus === "unpaid" && p.rejectedReason;
          return (
            '<div class="appt-line"><span><strong>' + esc(a.procedure) + "</strong> " +
            '<span class="text-muted">· ' + esc(TD.formatDate(a.date)) + "</span>" +
            lines.map(function (t) { return '<small class="entry-sub">' + esc(t) + "</small>"; }).join("") +
            (rejected ? '<small class="request-reason">Rejected: ' + esc(p.rejectedReason) + "</small>" : "") +
            "</span>" +
            '<span class="appt-actions">' + TD.paymentBadge(a) +
            (rejected ? button("Pay Again", "pay", a.id, "btn-primary") : button("View", "appt", a.id)) +
            "</span></div>"
          );
        }, "No payments yet.");
    },

    "Dental History": function () {
      return head("Dental history") +
        '<p class="text-muted chart-hint">Treatments the clinic recorded after your visits. View only.</p>' +
        entries(myTreatments(), function (r) {
          return '<div class="appt-line"><span><strong>' + esc(r.procedure) + "</strong>" + (r.tooth ? " · Tooth " + esc(r.tooth) : "") +
            '<small class="entry-sub">' + esc(r.visit ? TD.formatDate(r.visit.date) + " · " + r.visit.time : "Visit") + "</small>" +
            (r.notes ? '<small class="entry-sub">' + esc(r.notes) + "</small>" : "") + "</span></div>";
        }, "No treatments recorded yet.");
    },

    "Issued Documents": function () {
      return head("Issued documents", button("Request a document", "tab", "Document Requests")) +
        '<p class="text-muted chart-hint">Documents the clinic issued to your account. View only.</p>' +
        entries(myDocuments(), function (d) {
          return '<div class="appt-line"><span><strong>' + esc(documentTitle(d)) + "</strong>" +
            '<small class="entry-sub">' + esc(d.label + " · " + TD.formatDate(d.date)) +
            (d.issuedAt ? " · Issued " + esc(TD.formatDate(d.issuedAt.slice(0, 10))) : "") + "</small>" +
            (d.kind === "file" && d.attachmentName ? '<small class="entry-sub">📎 ' + esc(d.attachmentName) + "</small>" : "") + "</span>" +
            '<span class="appt-actions">' + (d.kind === "file" ? "" : button("Print", "printDoc", d.kind + ":" + d.id)) + "</span></div>";
        }, "No documents issued yet.");
    },

    "Document Requests": function () {
      return '<div class="overview-grid">' +
        box(head("New request") +
          '<form id="docRequestForm" novalidate>' +
          '<div class="form-group" id="docTypeGroup"><label class="form-label required" for="docType">What do you need?</label>' +
          '<select id="docType" class="form-control"><option value="">Select a document</option>' +
          TYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + "</option>"; }).join("") +
          '</select><span class="form-error">Please choose a document.</span></div>' +
          '<div class="form-group mt-12" id="docDetailsGroup"><label class="form-label required" for="docDetails">Details</label>' +
          '<textarea id="docDetails" class="form-control" rows="3" placeholder="For example: certificate for school, covering my visit last week."></textarea>' +
          '<span class="form-error">Please tell the clinic what it\'s for.</span></div>' +
          '<div class="form-actions"><button type="submit" class="btn btn-primary">Send Request</button></div>' +
          "</form>") +
        box(head("Your requests") + entries(myRequests(), requestHtml, "No requests yet.")) +
        "</div>";
    },
  };

  function render() {
    el("profile").innerHTML =
      '<section class="details-header profile-header"><div><h1>' + esc(info.name) + "</h1></div></section>" +
      '<section class="card"><div class="tabs">' + TABS.map(function (t) {
        return '<button type="button" class="tab' + (t === tab ? " active" : "") + '" data-act="tab" data-id="' + t + '">' + t + "</button>";
      }).join("") + '</div><div class="panel">' + views[tab]() + "</div></section>";
  }

  function showTab(t) {
    tab = t;
    if (window.location.hash.slice(1) !== slug(t)) window.location.hash = slug(t);
    render();
  }

  /* ---------- actions ---------- */

  function open(page, id) {
    TD.save(TD.KEYS.selected, id);
    window.location.href = page;
  }

  function sendRequest(event) {
    event.preventDefault();
    var type = el("docType").value;
    var details = el("docDetails").value.trim();
    el("docTypeGroup").classList.toggle("invalid", !type);
    el("docDetailsGroup").classList.toggle("invalid", !details);
    if (!type || !details) return;

    TD.savePatientRequest({
      reference: "REQ-" + String(TD.getPatientRequests().length + 1).padStart(4, "0"),
      patientId: record.id || "",
      patientName: account.name,
      email: info.email,
      phone: info.phone,
      type: type,
      details: details,
      status: "pending",
      date: new Date().toISOString(),
    });

    render();
    toast("Request sent. The clinic will review it.");
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    account = TD.load(TD.KEYS.patient, null) || { name: "Patient" };

    /* the clinic's record for this patient, matched by name like the owner pages */
    record = TD.getPatients().filter(function (p) {
      return String(p.name || "").toLowerCase() === String(account.name || "").toLowerCase();
    })[0] || {};
    health = record.id ? TD.getMedicalHistory(record.id).slice(-1)[0] || {} : {};
    info = Object.assign({}, record, {
      name: record.name || account.name,
      email: record.email || account.email,
      phone: record.phone || account.phone,
    });

    el("headerName").textContent = info.name;
    el("headerAvatar").textContent = TD.initials(info.name);

    tab = tabFromHash();
    render();

    el("profile").addEventListener("click", function (event) {
      var target = event.target.closest("[data-act]");
      if (!target) return;
      var act = target.getAttribute("data-act");
      var id = target.getAttribute("data-id");
      if (act === "tab") showTab(id);
      if (act === "appt") open("appointment-details.html", id);
      if (act === "pay") open("payment.html", id);
      if (act === "printDoc") {
        /* looked up among this patient's own issued documents only */
        var doc = myDocuments().filter(function (d) { return d.kind + ":" + d.id === id; })[0];
        if (!doc) return toast("You can only view documents issued to your account.");
        if (doc.kind === "rx") TDPrint.prescription(info.name, doc);
        if (doc.kind === "cert") TDPrint.certificate(info.name, doc);
      }
      if (act === "print") {
        var request = TD.getPatientRequest(id);
        var run = request && printable(request);
        if (run) run();
      }
    });

    el("profile").addEventListener("submit", function (event) {
      if (event.target.id === "docRequestForm") sendRequest(event);
    });

    window.addEventListener("hashchange", function () {
      tab = tabFromHash();
      render();
    });
  });
})();
