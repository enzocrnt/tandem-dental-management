/* TanDEM - OWNER PATIENT DIRECTORY */
(function () {
  "use strict";
  var TD = window.TD, esc = TD.escapeHtml, patients = [], appts = [];
  function el(id) { return document.getElementById(id); }
  function key(name) { return String(name || "").trim().toLowerCase(); }
  function mine(p) {
    return appts.filter(function (a) {
      return a.patientId ? a.patientId === p.id : key(TD.patientName(a)) === key(p.name);
    });
  }

  /* sample details for demo patients: birthdate, phone, address, conditions, allergies, medications, note */
  var SAMPLES = {
    "Patricia Reyes": ["1998-03-14", "0917 123 4567", "Quezon City", "None reported", "Penicillin", "None", "Coffee lover. Asks about whitening. Prefers morning visits."],
    "Liza Mercado": ["1987-11-02", "0918 222 3401", "Pasig City", "Asthma", "None", "Salbutamol inhaler as needed", "Nervous patient. Explain each step before starting."],
    "Paolo Reyes": ["2001-07-25", "0920 555 8812", "Marikina City", "None reported", "None", "None", "College student with a busy schedule. Reschedules often."],
    "Sarah Jennings": ["1993-01-19", "0915 781 2290", "Makati City", "Pregnancy: confirm current status", "Latex", "Prenatal vitamins", "Very organized and brings a list of questions. Use latex-free gloves."],
    "Maya Lim": ["2012-09-08", "0927 340 6675", "San Juan City", "None reported", "None", "None", "Cheerful minor, comes with her mother. Likes stickers."],
    "Elena Rodriguez": ["1961-05-30", "0919 468 1023", "Manila", "Hypertension, type 2 diabetes", "Aspirin", "Amlodipine, Metformin", "Loves to chat. Check blood pressure before procedures."],
    "Marcus Brown": ["1979-12-11", "0916 902 4458", "Taguig City", "Teeth grinding", "None", "None", "Straight to the point. Prefers late lunch slots."],
    "Daniel Cruz": ["1995-04-04", "0921 113 7769", "Caloocan City", "None reported", "Ibuprofen", "None", "Plays basketball. Ask about a mouthguard."]
  };

  function seed() {
    TD.getPatients().forEach(function (p) {
      var s = SAMPLES[p.name];
      if (!s || p.seeded) return;
      TD.savePatient(Object.assign({}, p, { seeded: true, birthdate: p.birthdate || s[0], phone: p.phone || s[1], address: p.address || s[2],
        email: p.email || p.name.toLowerCase().replace(/ /g, ".") + "@email.com" }));
      if (!TD.getMedicalHistory(p.id).length) TD.saveMedicalHistory({ patientId: p.id, medicalConditions: s[3], allergies: s[4], medications: s[5] });
      if (!TD.getDentalNotes(p.id).length) TD.saveDentalNote({ patientId: p.id, date: TD.todayIso(), subject: "Patient background", note: s[6] });
    });
  }

  /* adds appointment patients to the directory and links them by patientId */
  function sync() {
    var all = TD.getPatients(), account = TD.load(TD.KEYS.patient, {}) || {};
    appts = TD.getAppointments();
    appts.forEach(function (a) {
      var name = TD.patientName(a);
      var found = all.filter(function (p) {
        return a.patientId ? p.id === a.patientId : key(p.name) === key(name);
      })[0];
      if (!found) {
        var own = key(name) === key(account.name);
        found = TD.savePatient({ name: name, email: own ? account.email : "", phone: own ? account.phone : "" });
        all.push(found);
      }
      a.patientId = found.id;
    });
    TD.saveAppointments(appts);
    seed();
    patients = TD.getPatients().filter(function (p) { return !p.archived; });
  }

  function age(iso) {
    if (!iso) return "";
    var b = new Date(iso + "T00:00:00"), now = new Date(), y = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) y--;
    return y;
  }
  /* last completed visit and the next pending or confirmed booking */
  function lastVisit(p) {
    return TD.sortByDateTime(mine(p).filter(function (a) { return a.status === "completed"; }), true)[0];
  }
  function nextVisit(p) {
    var today = TD.todayIso();
    return TD.sortByDateTime(mine(p).filter(function (a) {
      return (a.status === "pending" || a.status === "confirmed") && a.date >= today;
    }))[0];
  }
  function when(a) { return a ? TD.formatDate(a.date) : '<span class="text-muted">—</span>'; }

  function render() {
    var q = key(el("patientSearch").value), sort = el("patientSort").value;
    var rows = patients.filter(function (p) {
      return key([p.name, p.id, p.email, p.phone].join(" ")).indexOf(q) !== -1;
    }).sort(function (a, b) {
      if (sort === "name") return String(a.name).localeCompare(String(b.name));
      var d = new Date(a.createdAt) - new Date(b.createdAt);
      return sort === "newest" ? -d : d;
    });
    el("patientsTable").innerHTML = rows.map(function (p) {
      var allergy = (TD.getMedicalHistory(p.id).slice(-1)[0] || {}).allergies, years = age(p.birthdate);
      if (/^(none|n\/a|no)\b/i.test(String(allergy || "").trim())) allergy = ""; /* "None" means no allergy */
      var next = nextVisit(p);
      return '<tr class="patient-row" data-id="' + esc(p.id) + '"><td class="table-patient">' + esc(p.name) +
        (years !== "" ? ' <span class="patient-age">· ' + years + "</span>" : "") +
        (allergy ? ' <span class="allergy-flag" title="Allergies: ' + esc(allergy) + '">⚠</span>' : "") +
        "</td><td>" + esc(p.email || "—") + "</td><td>" + esc(p.phone || "—") +
        "</td><td>" + mine(p).length + "</td><td>" + when(lastVisit(p)) + "</td><td>" + when(next) +
        (next ? " " + TD.statusBadge(next) : "") + "</td></tr>";
    }).join("") || '<tr><td colspan="6"><div class="empty-state">No patients found.</div></td></tr>';
  }

  document.addEventListener("DOMContentLoaded", function () {
    sync();
    var now = new Date();
    el("totalPatients").textContent = patients.length;
    el("patientsWithAppointments").textContent = patients.filter(function (p) { return mine(p).length; }).length;
    el("patientsWithRecords").textContent = patients.filter(function (p) {
      return [TD.getMedicalHistory, TD.getDentalCharting, TD.getDentalNotes]
        .some(function (get) { return get(p.id).length; });
    }).length;
    el("newPatients").textContent = patients.filter(function (p) {
      var d = new Date(p.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    render();
    el("patientSearch").addEventListener("input", render);
    el("patientSort").addEventListener("change", render);
    el("clearPatientFilters").addEventListener("click", function () {
      el("patientSearch").value = "";
      el("patientSort").value = "name";
      render();
    });
    el("patientsTable").addEventListener("click", function (e) {
      var row = e.target.closest("[data-id]");
      if (!row) return;
      TD.setSelectedPatient(row.getAttribute("data-id"));
      window.location.href = "patient-profile.html";
    });
  });
})();