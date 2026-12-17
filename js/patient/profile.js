/* TanDEM - PATIENT PROFILE (view only, the clinic maintains these details)
   Also lets the patient request documents (tandemPatientRequests),
   which the clinic reviews on the owner Document Requests page. */
(function () {
  "use strict";
  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function el(id) { return document.getElementById(id); }

  var TYPES = [["record", "Copy of dental records"], ["certificate", "Dental certificate"],
    ["prescription", "Prescription"], ["other", "Other"]];

  function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function typeLabel(type) {
    return (TYPES.filter(function (t) { return t[0] === type; })[0] || TYPES[3])[1];
  }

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
      return load("tandemPatientRequests", []).filter(function (r) {
        return r.patientName === account.name || (record.id && r.patientId === record.id);
      });
    }

    function list() {
      var items = mine().slice().reverse();
      el("docRequestList").innerHTML = items.length
        ? items.map(function (r) {
          var status = r.status || "pending";
          var cls = status === "approved" ? "badge-success" : status === "declined" ? "badge-danger" : "badge-warning";
          return '<div class="info-row"><span class="label">' + esc(typeLabel(r.type)) + "<br><small>" +
            esc(new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })) +
            (r.adminNotes ? " · Clinic: " + esc(r.adminNotes) : "") + '</small></span><span class="value"><span class="badge ' + cls + '">' +
            esc(status.charAt(0).toUpperCase() + status.slice(1)) + "</span></span></div>";
        }).join("")
        : '<p class="text-muted">No requests yet.</p>';
    }

    el("docRequestForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var type = el("docType").value, details = el("docDetails").value.trim();
      el("docTypeGroup").classList.toggle("invalid", !type);
      el("docDetailsGroup").classList.toggle("invalid", !details);
      if (!type || !details) return;

      var all = load("tandemPatientRequests", []);
      var now = new Date().toISOString();
      all.push({
        id: "REQ_" + Date.now().toString(36),
        reference: "REQ-" + String(all.length + 1).padStart(4, "0"),
        patientId: record.id || "",
        patientName: account.name,
        email: record.email || account.email,
        phone: record.phone || account.phone,
        type: type,
        details: details,
        status: "pending",
        date: now,
        createdAt: now,
        updatedAt: now,
      });
      localStorage.setItem("tandemPatientRequests", JSON.stringify(all));
      el("docRequestForm").reset();
      list();
      var toast = el("toast");
      if (toast) {
        toast.textContent = "Request sent. The clinic will review it.";
        toast.classList.add("show");
        setTimeout(function () { toast.classList.remove("show"); }, 2600);
      }
    });

    list();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var account = load("tandemPatient", { name: "Patricia Reyes", email: "patricia.reyes@email.com", phone: "0917 123 4567" });
    var record = load("tandemPatients", []).filter(function (p) { return p.name === account.name; })[0] || {};
    var health = load("tandemMedicalHistory", []).filter(function (h) { return h.patientId === record.id; }).pop() || {};
    var name = record.name || account.name, email = record.email || account.email, phone = record.phone || account.phone;
    var initials = name.split(" ").slice(0, 2).map(function (w) { return w.charAt(0); }).join("");

    el("headerName").textContent = el("profileName").textContent = name;
    el("headerAvatar").textContent = el("profileAvatar").textContent = initials;
    el("profileEmail").textContent = el("email").value = email;
    el("profilePhone").textContent = el("phone").value = phone;
    el("fullName").value = name;
    el("editBtn").classList.add("hidden");
    el("profileForm").addEventListener("submit", function (e) { e.preventDefault(); });

    var card = document.createElement("section");
    card.className = "card";
    card.innerHTML = '<div class="card-header"><div><h2 class="section-title">Health Information</h2>' +
      '<p class="section-description">Updated by the clinic. Tell Dr. Tan if anything has changed.</p></div></div><div class="card-body"></div>';
    [["Birthdate", record.birthdate], ["Address", record.address], ["Conditions", health.medicalConditions],
      ["Allergies", health.allergies], ["Medications", health.medications]].forEach(function (item) {
      var row = document.createElement("div");
      row.className = "info-row";
      row.innerHTML = '<span class="label">' + item[0] + '</span><span class="value"></span>';
      row.lastChild.textContent = item[1] || "—";
      card.lastChild.appendChild(row);
    });
    document.querySelector(".profile-layout > .stack:last-child").appendChild(card);

    renderRequests(account, record);

    var mine = load("tandemAppointments", []).filter(function (a) { return !a.patientName || a.patientName === account.name; });
    var now = new Date(), today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    el("statUpcoming").textContent = mine.filter(function (a) { return a.date >= today && a.status !== "completed" && a.status !== "cancelled"; }).length;
    el("statCompleted").textContent = mine.filter(function (a) { return a.status === "completed"; }).length;
    el("statTotal").textContent = mine.length;
  });
})();