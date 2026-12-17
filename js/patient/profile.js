/* =====================================
   TanDEM - PATIENT PROFILE
   View only: the clinic keeps these details on the owner
   patient profile, with the same labels used there.
   Also lets the patient request documents (tandemPatientRequests),
   which the clinic approves or declines on Document Requests.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  /* same document types as the owner Document Requests page */
  var TYPES = [
    ["record", "Copy of dental records"],
    ["certificate", "Dental certificate"],
    ["prescription", "Prescription"],
    ["other", "Other document"],
  ];

  /* same fields and labels as the owner profile */
  var CONTACT = [
    ["name", "Full name"],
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

  function el(id) {
    return document.getElementById(id);
  }

  var esc = TD.escapeHtml;

  function row(label, value, cls) {
    return (
      '<div class="info-row' + (cls ? " " + cls : "") + '"><span class="label">' + esc(label) +
      '</span><span class="value">' + esc(value || "—") + "</span></div>"
    );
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
    return (TYPES.filter(function (t) { return t[0] === type; })[0] || TYPES[3])[1];
  }

  function toast(message) {
    var box = el("toast");
    if (!box) return;
    box.textContent = message;
    box.classList.add("show");
    setTimeout(function () { box.classList.remove("show"); }, 2600);
  }

  /* ---------- contact + medical history ---------- */

  function renderDetails(info, health) {
    el("contactInfo").innerHTML = CONTACT.map(function (f) {
      if (f[0] === "birthdate") {
        return (
          row(f[1], info.birthdate && TD.formatDate(info.birthdate)) +
          row("Age", info.birthdate && age(info.birthdate) + " years old")
        );
      }
      return row(f[1], info[f[0]]);
    }).join("");

    el("medicalInfo").innerHTML = HISTORY.map(function (f) {
      if (f[0] === "allergies" && hasAllergy(health.allergies)) {
        return row(f[1], "⚠ " + health.allergies, "allergy-row");
      }
      return row(f[1], health[f[0]]);
    }).join("");
  }

  /* ---------- document requests ---------- */

  function renderRequests(account, record) {
    var card = document.createElement("section");
    card.className = "card";
    card.innerHTML =
      '<div class="card-header"><div><h2 class="section-title">Document Requests</h2>' +
      '<p class="section-description">Ask the clinic for your records, a certificate or a prescription.</p></div></div>' +
      '<div class="card-body"><form id="docRequestForm" novalidate>' +
      '<div class="form-group" id="docTypeGroup"><label class="form-label required" for="docType">What do you need?</label>' +
      '<select id="docType" class="form-control"><option value="">Select a document</option>' +
      TYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + "</option>"; }).join("") +
      '</select><span class="form-error">Please choose a document.</span></div>' +
      '<div class="form-group mt-12" id="docDetailsGroup"><label class="form-label required" for="docDetails">Details</label>' +
      '<textarea id="docDetails" class="form-control" rows="3" placeholder="For example: certificate for school, covering my visit last week."></textarea>' +
      '<span class="form-error">Please tell the clinic what it\'s for.</span></div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">Send Request</button></div>' +
      '</form><div id="docRequestList" class="mt-20"></div></div>';
    document.querySelector(".profile-layout > .stack:last-child").appendChild(card);

    function mine() {
      return TD.getPatientRequests().filter(function (r) {
        return r.patientName === account.name || (record.id && r.patientId === record.id);
      });
    }

    function list() {
      var items = mine().slice().reverse();
      el("docRequestList").innerHTML = items.length
        ? items.map(function (r) {
          var status = r.status || "pending";
          var cls = status === "approved" ? "badge-success" : status === "declined" ? "badge-danger" : "badge-warning";
          var sent = new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
          var reason = status === "declined" && r.adminNotes
            ? '<br><small class="request-reason">Reason: ' + esc(r.adminNotes) + "</small>"
            : "";
          return (
            '<div class="info-row"><span class="label">' + esc(typeLabel(r.type)) +
            "<br><small>Sent " + esc(sent) + "</small>" + reason + "</span>" +
            '<span class="value"><span class="badge ' + cls + '">' +
            esc(status.charAt(0).toUpperCase() + status.slice(1)) + "</span></span></div>"
          );
        }).join("")
        : '<p class="text-muted">No requests yet.</p>';
    }

    el("docRequestForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var type = el("docType").value;
      var details = el("docDetails").value.trim();
      el("docTypeGroup").classList.toggle("invalid", !type);
      el("docDetailsGroup").classList.toggle("invalid", !details);
      if (!type || !details) return;

      TD.savePatientRequest({
        reference: "REQ-" + String(TD.getPatientRequests().length + 1).padStart(4, "0"),
        patientId: record.id || "",
        patientName: account.name,
        email: record.email || account.email,
        phone: record.phone || account.phone,
        type: type,
        details: details,
        status: "pending",
        date: new Date().toISOString(),
      });

      el("docRequestForm").reset();
      list();
      toast("Request sent. The clinic will review it.");
    });

    list();
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    var account = TD.load(TD.KEYS.patient, null) || { name: "Patient" };

    /* the clinic's record for this patient, matched by name like the owner pages */
    var record = TD.getPatients().filter(function (p) {
      return String(p.name || "").toLowerCase() === String(account.name || "").toLowerCase();
    })[0] || {};
    var health = record.id ? TD.getMedicalHistory(record.id).slice(-1)[0] || {} : {};

    var info = Object.assign({}, record, {
      name: record.name || account.name,
      email: record.email || account.email,
      phone: record.phone || account.phone,
    });

    el("headerName").textContent = el("profileName").textContent = info.name;
    el("headerAvatar").textContent = el("profileAvatar").textContent = TD.initials(info.name);
    el("profileEmail").textContent = info.email || "";
    el("profilePhone").textContent = info.phone || "";

    renderDetails(info, health);
    renderRequests(account, record);

    /* appointment counts */
    var today = TD.todayIso();
    var mine = TD.getAppointments().filter(function (a) {
      return !a.patientName || a.patientName === account.name;
    });
    el("statUpcoming").textContent = mine.filter(function (a) {
      return a.date >= today && (a.status === "pending" || a.status === "confirmed");
    }).length;
    el("statCompleted").textContent = mine.filter(function (a) { return a.status === "completed"; }).length;
    el("statTotal").textContent = mine.length;
  });
})();
