/* TanDEM - OWNER PATIENT PAGE (tabs, tooth chart, prescriptions, certificates) */
(function () {
  "use strict";
  var TD = window.TD, esc = TD.escapeHtml, p, tab = "Overview";
  var TABS = ["Overview", "Tooth Chart", "Notes", "Treatment Plans", "Files", "Documents"];
  var STATUS = ["healthy", "watch", "caries", "restored", "missing", "extracted", "other"];
  var HISTORY = [["medicalConditions", "Medical conditions", "area"], ["allergies", "Allergies", "area"],
    ["medications", "Current medications", "area"], ["surgeries", "Surgeries / hospitalizations", "area"]];
  var CLINIC = window.TDClinic.get();
  var DOCTOR = CLINIC.doctorFullName, LICENSE = CLINIC.license;
  var RX = [["date", "Date", "date", 1], ["medication", "Medication", "", 1], ["strength", "Strength"],
    ["quantity", "Quantity"], ["directions", "Directions", "area", 1], ["status", "Status", ["draft", "issued"]]];

  function certFields() {
    var names = TD.getProcedures().filter(function (x) { return x.active; }).map(function (x) { return x.name; });
    var optional = [""].concat(names);
    return [["date", "Date", "date", 1], ["procedure1", "Procedure", optional, 1], ["procedure2", "2nd procedure (optional)", optional],
      ["procedure3", "3rd procedure (optional)", optional], ["remarks", "Remarks", "area"], ["status", "Status", ["draft", "issued"]]];
  }
  function procedures(c) { return [c.procedure1, c.procedure2, c.procedure3].filter(Boolean); }
  var NOTE = [["date", "Date", "date", 1], ["type", "Type", ["consultation", "examination", "procedure", "follow-up", "other"]],
    ["note", "Note", "area", 1], ["recordedBy", "Recorded by"]];
  var PLAN = [["title", "Plan title", "", 1], ["date", "Date", "date", 1],
    ["status", "Status", ["proposed", "approved", "in-progress", "completed", "declined"]],
    ["cost", "Estimated cost (₱)", "number"], ["reviewDate", "Review date", "date"],
    ["procedures", "Procedures", "area"], ["notes", "Notes", "area"]];
  var FILE = [["title", "Title", "", 1], ["date", "Date", "date", 1],
    ["type", "Type", ["document", "imaging", "laboratory", "referral", "other"]],
    ["attachment", "Attachment", "file"], ["description", "Description", "area"]];
  var INFO = [["name", "Full name", "", 1], ["phone", "Phone"], ["email", "Email"], ["birthdate", "Date of Birth", "date"], ["address", "Address"],
    ["emergencyContact", "Emergency contact"], ["emergencyPhone", "Emergency phone"]];

  function history() { return TD.getMedicalHistory(p.id).slice(-1)[0] || {}; }
  function button(label, action, id, style) {
    return ' <button type="button" class="btn ' + (style || "btn-outline") + ' btn-sm" data-act="' + action + '" data-id="' + esc(id || "") + '">' + label + "</button>";
  }
  /* section title with its action button on the right, same spot on every tab */
  function head(title, action) { return '<div class="section-head"><h3>' + title + "</h3>" + (action || "") + "</div>"; }
  function edit(action) { return button("Edit", action, "", "btn-primary"); }
  function add(label, action) { return button("+ " + label, action, "", "btn-primary"); }
  function age(iso) {
    var b = new Date(iso + "T00:00:00"), now = new Date(), y = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) y--;
    return y;
  }
  function entries(list, html) { return list.map(function (x) { return '<div class="entry">' + html(x) + "</div>"; }).join("") || '<p class="text-muted">Nothing recorded yet.</p>'; }
  function row(label, value) { return '<div class="info-row"><span class="label">' + label + '</span><span class="value">' + esc(value || "—") + "</span></div>"; }
  function noteHtml(n) { return "<strong>" + esc(n.date + " · " + n.type) + "</strong><br>" + esc(n.note); }
  function teeth(n) { return TD.getDentalCharting(p.id).filter(function (t) { return String(t.toothNumber) === n; }); }

  var views = {
    "Overview": function () {
      var h = history();
      var appts = TD.sortByDateTime(TD.getAppointments().filter(function (a) {
        return a.patientId ? a.patientId === p.id : TD.patientName(a) === p.name;
      }), true).slice(0, 5);
      function box(html) { return '<div class="overview-box">' + html + "</div>"; }
      return '<div class="overview-grid">' +
        box(head("Contact information", edit("info")) +
          INFO.slice(1).map(function (f) {
            return f[0] === "birthdate" ? row(f[1], p.birthdate && TD.formatDate(p.birthdate)) + row("Age", p.birthdate && age(p.birthdate) + " years old") : row(f[1], p[f[0]]);
          }).join("")) +
        box(head("Medical history", edit("history")) + HISTORY.map(function (f) {
          return f[0] === "allergies" && h.allergies
            ? '<div class="info-row allergy-row"><span class="label">' + f[1] + '</span><span class="value">⚠ ' + esc(h.allergies) + "</span></div>"
            : row(f[1], h[f[0]]);
        }).join("")) +
        box(head("Recent appointments") + entries(appts, function (a) {
          return '<div class="appt-line"><span>' + esc(TD.formatDate(a.date) + " · " + a.time) + "<br><strong>" + esc(a.procedure) + "</strong></span>" +
            '<span class="appt-actions">' + TD.statusBadge(a) + button("View", "appt", a.id) + "</span></div>";
        })) +
        box(head("Latest notes", button("View all", "tab", "Notes")) + entries(TD.getDentalNotes(p.id).slice(-3).reverse(), noteHtml)) +
        "</div>";
    },
    "Tooth Chart": function () {
      return '<p class="text-muted">Click a tooth to add a note. Colors show its latest status.</p>' +
        ["18 17 16 15 14 13 12 11 21 22 23 24 25 26 27 28", "48 47 46 45 44 43 42 41 31 32 33 34 35 36 37 38"].map(function (arch, i) {
          return "<h3>" + (i ? "Lower" : "Upper") + ' arch</h3><div class="arch">' + arch.split(" ").map(function (n) {
            var last = teeth(n).slice(-1)[0], s = last ? last.condition : "";
            return '<button type="button" class="tooth ' + esc(s) + '" data-act="tooth" data-id="' + n + '" title="' + esc(s || "No entry") + '">' + n + "</button>";
          }).join("") + "</div>";
        }).join("") + '<p class="text-muted">Green healthy · orange observe/other · red caries · blue restored · gray missing/extracted</p>';
    },
    "Notes": function () {
      return head("Dental notes", add("Add note", "note")) + entries(TD.getDentalNotes(p.id).reverse(), function (n) {
        return '<div class="entry-line"><strong>' + esc(n.date + " · " + n.type) + '</strong><span class="entry-actions">' +
          button("Edit", "note", n.id, "btn-primary") + button("Delete", "noteDelete", n.id, "btn-danger") + "</span></div>" + esc(n.note) +
          (n.recordedBy ? '<br><span class="text-muted">Recorded by ' + esc(n.recordedBy) + "</span>" : "");
      });
    },
    "Treatment Plans": function () {
      return head("Treatment plans", add("New plan", "plan")) + entries(TD.getTreatmentPlans(p.id).reverse(), function (x) {
        return "<strong>" + esc(x.title) + "</strong> · " + esc(x.status || "proposed") +
          (x.cost ? " · " + esc(TD.formatPeso(x.cost)) : "") + button("Edit", "plan", x.id) + button("Delete", "planDelete", x.id) +
          "<br>" + esc((x.date || "") + (x.reviewDate ? " · review " + x.reviewDate : "")) +
          (x.procedures ? "<br>" + esc(x.procedures) : "") + (x.notes ? '<br><span class="text-muted">' + esc(x.notes) + "</span>" : "");
      });
    },
    "Files": function () {
      return head("Files", add("Add file", "file")) + entries(TD.getDentalRecords(p.id).reverse(), function (x) {
        return "<strong>" + esc(x.title) + "</strong> · " + esc(x.type || "other") + " · " + esc(x.date || "") +
          button("Edit", "file", x.id) + button("Delete", "fileDelete", x.id) +
          (x.attachmentName ? "<br>📎 " + esc(x.attachmentName) : "") +
          (x.description ? '<br><span class="text-muted">' + esc(x.description) + "</span>" : "");
      });
    },
    "Documents": function () {
      return [["rx", "Prescriptions", TD.getPrescriptions(p.id), "medication"], ["cert", "Certificates", TD.getCertificates(p.id), "procedure1"]].map(function (d) {
        return head(d[1], add("New", d[0])) + entries(d[2].reverse(), function (x) {
          return esc(x.date + " · " + (d[0] === "cert" ? procedures(x).join(", ") : x[d[3]]) + " · " + x.status) +
            (x.status === "issued" ? button("Print", d[0] + "Print", x.id) : button("Edit draft", d[0], x.id));
        });
      }).join("");
    }
  };

  function render() {
    document.getElementById("profile").innerHTML =
      '<section class="details-header profile-header"><h1>' + esc(p.name) + '</h1><div class="btn-row">' +
      button("+ Note", "note") + button("+ Prescription", "rx") + button("+ Certificate", "cert") +
      button("Remove patient", "remove", "", "btn-danger") + "</div></section>" +
      '<section class="card"><div class="tabs">' + TABS.map(function (t) {
        return '<button type="button" class="tab' + (t === tab ? " active" : "") + '" data-act="tab" data-id="' + t + '">' + t + "</button>";
      }).join("") + '</div><div class="panel">' + views[tab]() + "</div></section>";
  }

  /* one popup for every form */
  function form(title, fields, values, onSave, extra) {
    var box = document.createElement("div");
    box.className = "modal-overlay show";
    box.innerHTML = '<div class="modal wide"><h3>' + esc(title) + "</h3>" + (extra || "") + '<form class="form-grid mt-20">' +
      fields.map(function (f) {
        var name = f[0], type = f[2], value = esc(values[name] || ""), req = f[3] ? " required" : "";
        var attrs = ' class="form-control" name="' + name + '"' + req;
        var input = Array.isArray(type)
          ? "<select" + attrs + ">" + type.map(function (o) { return "<option" + (o === values[name] ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select>"
          : type === "area" ? "<textarea" + attrs + ">" + value + "</textarea>"
          : type === "file" ? '<input type="file"' + attrs + ">" + (value ? '<span class="text-muted">Current: ' + value + "</span>" : "")
          : '<input type="' + (type || "text") + '"' + attrs + ' value="' + value + '">';
        return '<label class="form-group' + (type === "area" ? " full" : "") + '"><span class="form-label' + (f[3] ? " required" : "") + '">' + f[1] + "</span>" + input + "</label>";
      }).join("") +
      '<div class="form-actions form-group full"><button type="button" class="btn btn-outline">Cancel</button><button class="btn btn-primary">Save</button></div></form></div>';
    document.body.appendChild(box);
    box.querySelector(".btn-outline").onclick = function () { box.remove(); };
    box.querySelector("form").onsubmit = function (e) {
      e.preventDefault();
      var data = {};
      fields.forEach(function (f) {
        var input = e.target.elements[f[0]];
        if (f[2] === "file") { if (input.files[0]) data[f[0]] = input.files[0].name; return; }
        data[f[0]] = input.value.trim();
      });
      if (fields.some(function (f) { return f[3] && !data[f[0]]; })) return TD.toast("Please fill in the required fields.");
      onSave(data);
      box.remove();
      render();
      TD.toast("Saved.");
    };
  }

  function documentForm(title, fields, list, id, save) {
    var old = list.filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso(), status: "draft" };
    form(title, fields, old, function (data) {
      data.patientId = p.id;
      if (old.id) data.id = old.id;
      save(data);
      tab = "Documents";
    });
  }

  function print(title, body, date) {
    var area = document.getElementById("printArea") || document.body.appendChild(document.createElement("div"));
    area.id = "printArea";
    area.innerHTML = '<header><img alt="" src="../../../assets/images/clinic-logo.png"><h2>' + esc(CLINIC.clinicName) + '</h2></header>' +
      '<div class="doctor">' + esc(DOCTOR) + "<br>Doctor of Dental Medicine</div><h3>" + title + "</h3>" + body +
      "<p>Acknowledged and signed on <b><u>" + esc(TD.formatDate(date)) + "</u></b>.</p>" +
      '<div class="sign">' + esc(DOCTOR) + "<br>License No.: #" + esc(LICENSE) + "</div>" +
      "<footer>Address: " + esc(CLINIC.address) + "<br>Contact No.: " + esc(CLINIC.phone) + " Email: " + esc(CLINIC.email) + "</footer>";
    var img = area.querySelector("img");
    img.onload = function () { window.print(); };
    img.onerror = function () { img.onerror = function () { window.print(); }; img.src = "../../../assets/images/logo.png"; };
  }

  var actions = {
    tab: function (id) { tab = id; render(); },
    appt: function (id) { TD.open("appointments/appointment-details.html", id); },
    info: function () { form("Edit patient", INFO, p, function (d) { p = TD.savePatient(Object.assign({}, p, d)); }); },
    history: function () {
      var h = history();
      form("Medical history", HISTORY, h, function (d) { TD.saveMedicalHistory(Object.assign({}, h, d, { patientId: p.id })); });
    },
    note: function (id) {
      var old = TD.getDentalNotes(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso() };
      form(old.id ? "Edit note" : "New note", NOTE, old, function (d) {
        TD.saveDentalNote(Object.assign({}, old, d, { patientId: p.id }));
      });
    },
    noteDelete: function (id) {
      TD.dialog({ title: "Delete this note?", confirmLabel: "Delete", danger: true }, function () {
        TD.deleteDentalNote(id); render(); TD.toast("Deleted.");
      });
    },
    tooth: function (n) {
      var list = teeth(n), last = list.slice(-1)[0] || {};
      form("Tooth " + n, [["condition", "Status", STATUS], ["notes", "Note", "area"]], { condition: last.condition }, function (d) {
        d.patientId = p.id;
        d.toothNumber = n;
        TD.saveDentalCharting(d); /* new entry each time keeps the history */
      }, entries(list.slice().reverse(), function (t) { return esc(t.createdAt.slice(0, 10) + " · " + t.condition + " · " + t.notes); }));
    },
    plan: function (id) {
      var old = TD.getTreatmentPlans(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso(), status: "proposed" };
      form(old.id ? "Edit treatment plan" : "New treatment plan", PLAN, old, function (d) {
        d.patientId = p.id;
        d.cost = Number(d.cost || 0);
        if (old.id) d.id = old.id;
        TD.saveTreatmentPlan(d);
      });
    },
    planDelete: function (id) {
      TD.dialog({ title: "Delete this treatment plan?", confirmLabel: "Delete", danger: true }, function () {
        TD.deleteTreatmentPlan(id); render(); TD.toast("Deleted.");
      });
    },
    file: function (id) {
      var old = TD.getDentalRecords(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso(), type: "document" };
      var values = Object.assign({}, old, { attachment: old.attachmentName });
      form(old.id ? "Edit file" : "Add file", FILE, values, function (d) {
        var record = Object.assign({}, old, d, { patientId: p.id, attachmentName: d.attachment || old.attachmentName || "", addedBy: old.addedBy || "Clinic" });
        delete record.attachment;
        TD.saveDentalRecord(record);
      });
    },
    fileDelete: function (id) {
      TD.dialog({ title: "Delete this file?", confirmLabel: "Delete", danger: true }, function () {
        TD.deleteDentalRecord(id); render(); TD.toast("Deleted.");
      });
    },
    rx: function (id) { documentForm("Prescription", RX, TD.getPrescriptions(p.id), id, TD.savePrescription); },
    cert: function (id) {
      documentForm("Dental certificate", certFields(), TD.getCertificates(p.id), id, function (d) { d.type = "dental"; TD.saveCertificate(d); });
    },
    rxPrint: function (id) {
      var r = TD.getRecord(TD.KEYS.prescriptions, id);
      print("PRESCRIPTION", "<p>Patient: <b><u>" + esc(p.name) + "</u></b></p><p>℞ " + esc(r.medication + " " + r.strength) + "</p><p>Quantity: " + esc(r.quantity) + "</p><p>" + esc(r.directions) + "</p>", r.date);
    },
    certPrint: function (id) {
      var c = TD.getRecord(TD.KEYS.certificates, id);
      print("DENTAL CERTIFICATE", "<p>This is to certify that <b><u>" + esc(p.name) + "</u></b> has undergone the following dental procedures:</p><ol>" +
        procedures(c).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") +
        "</ol><p><b>Remarks:</b></p><p>" + esc(c.remarks) + "</p>", c.date);
    },
    remove: function () {
      var booked = TD.getAppointments().some(function (a) {
        return a.patientId === p.id && (a.status === "pending" || a.status === "confirmed");
      });
      if (booked) return TD.toast("Cancel or complete this patient's active appointment first.");
      TD.dialog({ title: "Remove " + p.name + "?", text: "They will be removed from the Patient Directory. Their records are kept in storage.", confirmLabel: "Remove patient", danger: true }, function () {
        TD.savePatient(Object.assign({}, p, { archived: true }));
        window.location.href = "patients.html";
      });
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    p = TD.getSelectedPatient();
    if (!p) {
      document.getElementById("profile").innerHTML = '<div class="empty-state">No patient selected. Go back to the Patient Directory.</div>';
      return;
    }
    render();
    document.getElementById("profile").addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (b) actions[b.getAttribute("data-act")](b.getAttribute("data-id"));
    });
  });
})();