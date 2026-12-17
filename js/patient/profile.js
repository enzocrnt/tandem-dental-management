/* TanDEM - PATIENT PROFILE (view only, the clinic maintains these details) */
(function () {
  "use strict";
  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function el(id) { return document.getElementById(id); }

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

    var mine = load("tandemAppointments", []).filter(function (a) { return !a.patientName || a.patientName === account.name; });
    var now = new Date(), today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    el("statUpcoming").textContent = mine.filter(function (a) { return a.date >= today && a.status !== "completed" && a.status !== "cancelled"; }).length;
    el("statCompleted").textContent = mine.filter(function (a) { return a.status === "completed"; }).length;
    el("statTotal").textContent = mine.length;
  });
})();