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

  /* sample treatment history for the demo patients' completed visits: [tooth, status after, note] */
  var TREATED = {
    "Dental Cleaning": ["", "", "Scaling and polishing. Mild plaque on the lower front teeth."],
    "Dental Filling": ["36", "restored", "Composite filling on the chewing surface. No pain reported."],
    "Tooth Extraction": ["48", "extracted", "Removed a partially erupted wisdom tooth. Gauze and aftercare given."],
    "Dental Consultation": ["", "", "Check-up and cleaning advice. No treatment needed yet."]
  };

  function seedTreatments() {
    TD.getPatients().forEach(function (p) {
      if (!SAMPLES[p.name] || p.seededTreatments) return;
      if (!TD.getTreatmentRecords(p.id).length) {
        mine(p).filter(function (a) { return a.status === "completed" && TREATED[a.procedure]; }).forEach(function (a) {
          var t = TREATED[a.procedure];
          TD.saveTreatmentRecord({ patientId: p.id, appointmentId: a.id, procedure: a.procedure, tooth: t[0], condition: t[1], notes: t[2] });
          if (t[0]) TD.saveDentalCharting({ patientId: p.id, toothNumber: t[0], condition: t[1], notes: a.procedure + ": " + t[2] });
        });
      }
      if (p.name === "Patricia Reyes" && !TD.getTreatmentPlans(p.id).length) {
        TD.saveTreatmentPlan({ patientId: p.id, title: "Teeth whitening", date: TD.todayIso(), status: "planned",
          procedures: [], details: "Patient asked about whitening. Plan it after the next cleaning." });
      }
      TD.savePatient(Object.assign({}, TD.getPatient(p.id), { seededTreatments: true }));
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
    seedTreatments();
    patients = TD.getPatients().filter(function (p) { return !p.archived; });
  }

  /* last completed visit */
  function lastVisit(p) {
    return TD.sortByDateTime(mine(p).filter(function (a) { return a.status === "completed"; }), true)[0];
  }
  function when(a) { return a ? TD.formatDate(a.date) : '<span class="text-muted">—</span>'; }

  function render() {
    var q = key(el("patientSearch").value), sort = el("patientSort").value;
    var digits = q.replace(/\D/g, "");
    var rows = patients.filter(function (p) {
      /* phone matches with or without spaces, e.g. 0919468 finds 0919 468 1023 */
      return key([p.name, p.email, p.phone].join(" ")).indexOf(q) !== -1 ||
        (digits.length > 2 && String(p.phone || "").replace(/\D/g, "").indexOf(digits) !== -1);
    }).sort(function (a, b) {
      var byName = String(a.name).localeCompare(String(b.name));
      if (sort === "count") return mine(b).length - mine(a).length || byName;
      if (sort === "visit") {
        var la = lastVisit(a), lb = lastVisit(b);
        if (!la || !lb) return (la ? -1 : 0) + (lb ? 1 : 0) || byName; /* never visited goes last */
        return (lb.date > la.date ? 1 : lb.date < la.date ? -1 : 0) || byName;
      }
      return byName;
    });
    el("patientsTable").innerHTML = rows.map(function (p) {
      return '<tr class="patient-row" data-id="' + esc(p.id) + '"><td class="table-patient">' + esc(p.name) + "</td><td>" + esc(p.email || "—") + "</td><td>" + esc(p.phone || "—") +
        "</td><td>" + mine(p).length + "</td><td>" + when(lastVisit(p)) + "</td></tr>";
    }).join("") || '<tr><td colspan="5"><div class="empty-state">No patients found.</div></td></tr>';
  }

  document.addEventListener("DOMContentLoaded", function () {
    sync();
    var today = TD.todayIso();
    el("totalPatients").textContent = patients.length;
    el("patientsWithAppointments").textContent = patients.filter(function (p) { return mine(p).length; }).length;
    el("patientsUpcoming").textContent = patients.filter(function (p) {
      return mine(p).some(function (a) { return (a.status === "pending" || a.status === "confirmed") && a.date >= today; });
    }).length;
    el("patientsWithAllergies").textContent = patients.filter(function (p) {
      var allergy = String((TD.getMedicalHistory(p.id).slice(-1)[0] || {}).allergies || "").trim();
      return allergy && !/^(none|n\/a|no)\b/i.test(allergy); /* "None" means no allergy */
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