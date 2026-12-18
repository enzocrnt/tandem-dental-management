/* TanDEM - OWNER PATIENT PAGE (tabs, tooth chart, treatment history and plans, prescriptions, certificates) */
(function () {
  "use strict";
  var TD = window.TD, esc = TD.escapeHtml, p, tab = "Overview";
  var TABS = ["Overview", "Tooth Chart", "Treatment History", "Treatment Plans", "Notes", "Documents"];
  var STATUS = [["healthy", "Healthy"], ["watch", "Observe"], ["caries", "Caries"], ["restored", "Restored"],
    ["missing", "Missing"], ["extracted", "Extracted"], ["other", "Other"]];
  function statusLabel(v) { return v ? (STATUS.filter(function (x) { return x[0] === v; })[0] || [v, v])[1] : "No status"; }

  /* TOOTH DRAWINGS (FDI numbering). Each shape is drawn as an upper tooth:
     roots at the top, crown at the bottom. Lower teeth are the same shape flipped. */
  var SHAPES = {
    molar: { w: 48, roots: ["M10 55C8 35 9 18 13 6C16 12 18 30 20 52Z", "M21 52C22 34 23 18 25 8C27 18 27 34 28 52Z", "M38 55C40 35 39 18 35 6C32 12 30 30 28 52Z"],
      crown: "M6 52Q24 46 42 52Q46 70 42 88Q38 96 33 92Q28 97 24 93Q20 97 15 92Q10 96 6 88Q2 70 6 52Z" },
    premolar: { w: 38, roots: ["M13 54C11 34 14 16 19 5C24 16 27 34 25 54Z"],
      crown: "M6 52Q19 46 32 52Q36 70 32 86Q26 96 19 90Q12 96 6 86Q2 70 6 52Z" },
    canine: { w: 34, roots: ["M11 54C9 32 12 12 17 2C22 12 25 32 23 54Z"],
      crown: "M5 52Q17 46 29 52Q32 68 27 82Q22 92 17 97Q12 92 7 82Q2 68 5 52Z" },
    incisor: { w: 32, roots: ["M11 54C10 34 13 16 16 6C19 16 22 34 21 54Z"],
      crown: "M5 52Q16 47 27 52Q30 70 28 92Q16 96 4 92Q2 70 5 52Z" }
  };
  function shapeOf(n) {
    var d = Number(String(n).slice(1));
    return d >= 6 ? "molar" : d >= 4 ? "premolar" : d === 3 ? "canine" : "incisor";
  }
  function toothSvg(n, lower) {
    var sh = SHAPES[shapeOf(n)];
    return '<svg viewBox="0 0 ' + sh.w + ' 100" width="' + sh.w + '" height="100" aria-hidden="true"><g' +
      (lower ? ' transform="translate(0 100) scale(1 -1)"' : "") + ">" +
      sh.roots.map(function (r) { return '<path class="root" d="' + r + '"/>'; }).join("") +
      '<path class="crown" d="' + sh.crown + '"/>' +
      '<path class="cross" d="M8 58L' + (sh.w - 8) + ' 90M' + (sh.w - 8) + ' 58L8 90"/></g></svg>';
  }
  var HISTORY = [["medicalConditions", "Medical conditions", "area"], ["allergies", "Allergies", "area"],
    ["medications", "Current medications", "area"], ["surgeries", "Surgeries / hospitalizations", "area"]];
  /* fields: [name, label, type, required, placeholder] */
  var RX = [["date", "Date", "date", 1], ["medication", "Medication", "", 1, "e.g. Amoxicillin"], ["strength", "Strength", "", 0, "e.g. 500 mg"],
    ["quantity", "Quantity", "", 0, "e.g. 21 capsules"], ["directions", "Directions", "area", 1, "e.g. Take 1 capsule every 8 hours for 7 days, after meals."]];

  function certFields() {
    var names = TD.getProcedures().filter(function (x) { return x.active; }).map(function (x) { return x.name; });
    return [["date", "Date", "date", 1], ["procedures", "Procedures done", { checks: names }, 1],
      ["remarks", "Remarks", "area", 0, "e.g. Patient is advised to rest for one day and may return to school or work the next day."]];
  }
  /* older certificates kept up to three procedure fields */
  function procedures(c) { return c.procedures || [c.procedure1, c.procedure2, c.procedure3].filter(Boolean); }
  var NOTE = [["subject", "Subject", "", 1, "e.g. Tooth sensitivity"], ["date", "Date", "date", 1],
    ["note", "Description", "area", 0, "e.g. Sensitive to cold on the lower left molars. Recommended desensitizing toothpaste."], ["attachment", "Attachment", "file"]];
  var ALL_TEETH = "18 17 16 15 14 13 12 11 21 22 23 24 25 26 27 28 48 47 46 45 44 43 42 41 31 32 33 34 35 36 37 38".split(" ");
  /* this patient's appointments, newest first */
  function visits(onlyCompleted) {
    return TD.sortByDateTime(TD.getAppointments().filter(function (a) {
      return (a.patientId ? a.patientId === p.id : TD.patientName(a) === p.name) && (!onlyCompleted || a.status === "completed");
    }), true);
  }
  function visitLabel(a) { return a ? TD.formatDate(a.date) + " · " + a.time + " · " + a.procedure : "Visit not found"; }
  function treatmentFields(list, current) {
    var names = TD.getProcedures().filter(function (x) { return x.active; }).map(function (x) { return x.name; });
    if (current && names.indexOf(current) === -1) names.unshift(current);
    return [["appointmentId", "Visit", list.map(function (a) { return [a.id, visitLabel(a)]; }), 1],
      ["procedure", "Procedure done", names, 1],
      ["tooth", "Tooth", [["", "None"]].concat(ALL_TEETH), 0],
      ["condition", "Tooth status after", [["", "No change"]].concat(STATUS), 0],
      ["notes", "Clinical notes", "area", 0, "e.g. Composite filling on the chewing surface. No pain reported."]];
  }
  /* treatment records with their visit, newest visit first */
  function treatments() {
    var all = TD.getAppointments();
    return TD.getTreatmentRecords(p.id).map(function (r) {
      return Object.assign({}, r, { visit: all.filter(function (a) { return a.id === r.appointmentId; })[0] });
    }).sort(function (a, b) {
      return String(b.visit ? b.visit.date : "").localeCompare(String(a.visit ? a.visit.date : "")) || String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }
  function treatmentTitle(r) {
    return "<strong>" + esc(r.procedure) + "</strong>" + (r.tooth ? " · Tooth " + esc(r.tooth) : "") +
      ' <span class="text-muted">· ' + esc(r.visit ? TD.formatDate(r.visit.date) + " · " + r.visit.time : "Visit not found") + "</span>";
  }
  /* treatments done on one tooth, shown in its tooth chart popup */
  function toothTreatments(n) {
    var list = treatments().filter(function (r) { return String(r.tooth) === String(n); });
    return list.length ? '<div class="tooth-history"><span class="form-label">Treatments</span>' + entries(list, function (r) {
      return treatmentTitle(r) + (r.notes ? "<br>" + esc(r.notes) : "");
    }) + "</div>" : "";
  }
  var PLAN_STATUS = [["planned", "Planned", "badge-info"], ["in-progress", "In progress", "badge-warning"], ["completed", "Completed", "badge-success"]];
  function planFields() {
    var names = TD.getProcedures().filter(function (x) { return x.active; }).map(function (x) { return x.name; });
    return [["title", "Plan", "", 1, "e.g. Root canal and crown on tooth 36"], ["date", "Date", "date", 1],
      ["status", "Status", PLAN_STATUS], ["teeth", "Teeth", "", 0, "e.g. 36, 37"],
      ["procedures", "Planned procedures", { checks: names }, 0],
      ["details", "Details", "area", 0, "e.g. Start the root canal on the next visit, then fit the crown two weeks after."]];
  }
  function planBadge(x) {
    var st = PLAN_STATUS.filter(function (s) { return s[0] === x.status; })[0] || PLAN_STATUS[0];
    return '<span class="badge ' + st[2] + '">' + st[1] + "</span>";
  }
  var INFO = [["name", "Full name", "", 1], ["phone", "Phone"], ["email", "Email"], ["birthdate", "Date of Birth", "date"], ["address", "Address"],
    ["emergencyContact", "Emergency contact"], ["emergencyPhone", "Emergency phone"]];

  function history() { return TD.getMedicalHistory(p.id).slice(-1)[0] || {}; }
  function button(label, action, id, style) {
    return ' <button type="button" class="btn ' + (style || "btn-outline") + ' btn-sm" data-act="' + action + '" data-id="' + esc(id || "") + '">' + label + "</button>";
  }
  /* section title with its action button on the right, same spot on every tab */
  function head(title, action) { return '<div class="section-head"><h3>' + title + "</h3>" + (action || "") + "</div>"; }
  function edit(action) { return button("Edit", action, "", "btn-soft"); }
  function add(label, action) { return button("+ " + label, action, "", "btn-primary"); }
  function age(iso) {
    var b = new Date(iso + "T00:00:00"), now = new Date(), y = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) y--;
    return y;
  }
  function entries(list, html) { return list.map(function (x) { return '<div class="entry">' + html(x) + "</div>"; }).join("") || '<p class="text-muted">Nothing recorded yet.</p>'; }
  function row(label, value) { return '<div class="info-row"><span class="label">' + label + '</span><span class="value">' + esc(value || "—") + "</span></div>"; }
  /* one entry's title on the left, its buttons on the right */
  function line(title, actions) { return '<div class="entry-line"><span>' + title + '</span><span class="entry-actions">' + actions + "</span></div>"; }
  function noteTitle(n) { return "<strong>" + esc(n.subject || "General note") + '</strong> <span class="text-muted">· ' + esc(TD.formatDate(n.date)) + "</span>"; }
  function noteHtml(n) { return noteTitle(n) + (n.note ? "<br>" + esc(n.note) : "") + clip(n); }
  function clip(n) { return n.attachmentName ? '<div class="attachment">📎 ' + esc(n.attachmentName) + "</div>" : ""; }
  function issueBadge(x) {
    return TD.isIssued(x)
      ? '<span class="badge badge-success" title="' + esc(x.issuedAt ? "Issued " + TD.formatDateTime(x.issuedAt) : "Issued") + '">Issued</span>'
      : '<span class="badge badge-neutral">Unissued</span>';
  }
  var FILE = [["title", "Title", "", 1, "e.g. Panoramic X-ray"], ["date", "Date", "date", 1], ["attachment", "File", "file", 1]];
  var DOC_KEYS = { rx: TD.KEYS.prescriptions, cert: TD.KEYS.certificates, file: TD.KEYS.patientFiles };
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
          }).join("") + row("Date Account Created", p.createdAt && TD.formatDate(p.createdAt.slice(0, 10)))) +
        box(head("Medical history", edit("history")) + HISTORY.map(function (f) {
          return f[0] === "allergies" && h.allergies && !/^(none|n\/a|no)\b/i.test(h.allergies.trim())
            ? '<div class="info-row allergy-row"><span class="label">' + f[1] + '</span><span class="value">⚠ ' + esc(h.allergies) + "</span></div>"
            : row(f[1], h[f[0]]);
        }).join("")) +
        box(head("Recent appointments", '<a class="btn btn-soft btn-sm" href="' +
          TD.url("appointments/appointments.html?q=" + encodeURIComponent(p.name)) + '">View all</a>') + entries(appts, function (a) {
          return '<div class="appt-line"><span>' + esc(TD.formatDate(a.date) + " · " + a.time) + "<br><strong>" + esc(a.procedure) + "</strong></span>" +
            '<span class="appt-actions">' + TD.statusBadge(a) + button("View", "appt", a.id, "btn-soft") + "</span></div>";
        })) +
        box(head("Latest notes", button("View all", "tab", "Notes", "btn-soft")) + entries(TD.getDentalNotes(p.id).slice(-3).reverse(), noteHtml)) +
        "</div>";
    },
    "Tooth Chart": function () {
      var counts = {};
      function tooth(n, lower) {
        var last = teeth(n).slice(-1)[0], st = last ? last.condition : "";
        if (st) counts[st] = (counts[st] || 0) + 1;
        var tip = "Tooth " + n + " · " + (st ? statusLabel(st) + (last.notes ? ": " + last.notes : "") : "No status");
        return '<button type="button" class="tooth ' + esc(st) + '" data-act="tooth" data-id="' + n + '" title="' + esc(tip) + '">' +
          (lower ? '<span class="tooth-no">' + n + "</span>" + toothSvg(n, true) : toothSvg(n) + '<span class="tooth-no">' + n + "</span>") + "</button>";
      }
      function arch(right, left, lower) {
        return '<div class="arch' + (lower ? " lower" : "") + '"><div class="quadrant">' + right.split(" ").map(function (n) { return tooth(n, lower); }).join("") +
          '</div><div class="quadrant">' + left.split(" ").map(function (n) { return tooth(n, lower); }).join("") + "</div></div>";
      }
      var chart = arch("18 17 16 15 14 13 12 11", "21 22 23 24 25 26 27 28") + arch("48 47 46 45 44 43 42 41", "31 32 33 34 35 36 37 38", true);
      return head("Tooth chart") +
        '<p class="text-muted chart-hint">Click a tooth to record its status. Each tooth shows its latest entry.</p>' +
        '<div class="chart-wrap"><div class="chart">' +
        '<div class="chart-side"><span>Patient\'s right</span><span>Patient\'s left</span></div>' +
        '<div class="jaw-label">Upper</div>' + chart.replace('<div class="arch lower">', '<div class="jaw-label">Lower</div><div class="arch lower">') +
        "</div></div>" +
        '<div class="chart-legend">' + STATUS.map(function (x) {
          return '<span class="legend-item ' + x[0] + '"><i></i>' + x[1] + (counts[x[0]] ? " <b>" + counts[x[0]] + "</b>" : "") + "</span>";
        }).join("") + '<span class="legend-item"><i></i>No status</span></div>';
    },
    "Treatment History": function () {
      return head("Treatment history", add("Record treatment", "treatment")) +
        '<p class="text-muted chart-hint">Procedures done at each completed visit. A tooth status saved here also updates the tooth chart.</p>' +
        entries(treatments(), function (r) {
          return line(treatmentTitle(r), button("Edit", "treatment", r.id, "btn-soft")) + esc(r.notes || "");
        });
    },
    "Treatment Plans": function () {
      var plans = TD.getTreatmentPlans(p.id).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      return head("Treatment plans", add("Add plan", "plan")) +
        '<p class="text-muted chart-hint">Doctor-defined plans for this patient. Update the status as the treatment goes on.</p>' +
        entries(plans, function (x) {
          var sub = [x.teeth && "Teeth: " + x.teeth, x.procedures && x.procedures.length && "Procedures: " + x.procedures.join(", ")].filter(Boolean);
          return line("<strong>" + esc(x.title) + '</strong> <span class="text-muted">· ' + esc(TD.formatDate(x.date)) + "</span> " + planBadge(x),
            button("Edit", "plan", x.id, "btn-soft")) +
            sub.map(function (t) { return '<span class="text-muted">' + esc(t) + "</span><br>"; }).join("") + esc(x.details || "");
        });
    },
    "Notes": function () {
      return head("Dental notes", add("Add note", "note")) + entries(TD.getDentalNotes(p.id).reverse(), function (n) {
        return line(noteTitle(n), button("Edit", "note", n.id, "btn-soft") + button("Delete", "noteDelete", n.id, "btn-soft-danger")) + esc(n.note || "") + clip(n);
      });
    },
    "Documents": function () {
      var boxes = [["rx", "Prescriptions", TD.getPrescriptions(p.id), "New"], ["cert", "Medical Certificates", TD.getCertificates(p.id), "New"],
        ["file", "Attached files", TD.getPatientFiles(p.id), "Attach file"]];
      return '<p class="text-muted chart-hint">New documents are saved as unissued. Issue one to make it visible on the patient\'s account.</p>' +
        '<div class="overview-grid">' + boxes.map(function (d) {
        return '<div class="overview-box">' + head(d[1], add(d[3], d[0])) + entries(d[2].reverse(), function (x) {
          var title = d[0] === "cert" ? procedures(x).join(", ") : d[0] === "file" ? x.title : [x.medication, x.strength].filter(Boolean).join(" ");
          return line("<strong>" + esc(title) + '</strong> <span class="text-muted">· ' + esc(TD.formatDate(x.date)) + "</span> " + issueBadge(x),
            (TD.isIssued(x) ? "" : button("Issue", "issue", d[0] + ":" + x.id, "btn-primary")) +
            (d[0] === "file" ? "" : button("Print", d[0] + "Print", x.id, "btn-soft")) +
            button("Edit", d[0], x.id, "btn-soft") + button("Delete", d[0] + "Delete", x.id, "btn-soft-danger")) +
            (d[0] === "rx" && x.directions ? '<span class="text-muted">' + esc(x.directions) + "</span>" : "") +
            (d[0] === "cert" && x.remarks ? '<span class="text-muted">' + esc(x.remarks) + "</span>" : "") +
            (d[0] === "file" ? clip(x) : "");
        }) + "</div>";
      }).join("") + "</div>";
    }
  };

  function slug(t) { return t.toLowerCase().replace(/ /g, "-"); }
  function tabFromHash() {
    var h = window.location.hash.slice(1);
    return TABS.filter(function (t) { return slug(t) === h; })[0] || "Overview";
  }
  /* switch section without waiting for the hashchange event */
  function showTab(t) {
    tab = t;
    if (window.location.hash.slice(1) !== slug(t)) window.history.replaceState(null, "", "#" + slug(t));
    window.dispatchEvent(new Event("td:section"));
    render();
  }

  function render() {
    document.getElementById("profile").innerHTML =
      '<section class="details-header profile-header"><h1>' + esc(p.name) + '</h1><div class="btn-row">' +
      button("+ Note", "quick", "note") + button("+ Prescription", "quick", "rx") + button("+ Certificate", "quick", "cert") +
      button("Remove patient", "remove", "", "btn-outline btn-remove") + "</div></section>" +
      /* section tabs above the card, same sections as the sidebar under Patients */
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
        var attrs = ' class="form-control" name="' + name + '"' + req + (f[4] ? ' placeholder="' + esc(f[4]) + '"' : "");
        if (type && type.checks) {
          var picked = values[name] || [];
          return '<div class="form-group full"><span class="form-label' + (f[3] ? " required" : "") + '">' + f[1] + '</span><div class="check-grid">' +
            (type.checks.map(function (o) {
              return '<label class="check-option"><input type="checkbox" name="' + name + '" value="' + esc(o) + '"' + (picked.indexOf(o) !== -1 ? " checked" : "") + "><span>" + esc(o) + "</span></label>";
            }).join("") || '<span class="text-muted">No services set up yet.</span>') + "</div></div>";
        }
        var input = Array.isArray(type)
          ? "<select" + attrs + ">" + type.map(function (o) {
              var v = Array.isArray(o) ? o[0] : o, text = Array.isArray(o) ? o[1] : o;
              return '<option value="' + esc(v) + '"' + (v === values[name] ? " selected" : "") + ">" + esc(text) + "</option>";
            }).join("") + "</select>"
          : type === "area" ? "<textarea" + attrs + ">" + value + "</textarea>"
          : type === "file" ? '<span class="file-pick"><span class="btn btn-soft">📎 Choose file</span>' +
            '<input type="file" hidden name="' + name + '"><span class="file-name">' + (value || "No file attached") + "</span>" +
            '<button type="button" class="file-clear"' + (value ? "" : " hidden") + ">Remove</button></span>"
          : '<input type="' + (type || "text") + '"' + attrs + ' value="' + value + '">';
        return '<label class="form-group' + (type === "area" || type === "file" ? " full" : "") + '"><span class="form-label' + (f[3] ? " required" : "") + '">' + f[1] + "</span>" + input + "</label>";
      }).join("") +
      '<div class="form-actions form-group full"><button type="button" class="btn btn-outline">Cancel</button><button class="btn btn-primary">Save</button></div></form></div>';
    document.body.appendChild(box);
    box.querySelector(".btn-outline").onclick = function () { box.remove(); };
    /* file picker: show the chosen name, let the doctor remove it */
    Array.prototype.forEach.call(box.querySelectorAll(".file-pick"), function (pick) {
      var input = pick.querySelector("input"), label = pick.querySelector(".file-name"), clear = pick.querySelector(".file-clear");
      pick.dataset.value = values[input.name] || "";
      input.onchange = function () {
        if (!input.files[0]) return;
        pick.dataset.value = label.textContent = input.files[0].name;
        clear.hidden = false;
      };
      clear.onclick = function (e) {
        e.preventDefault();
        input.value = "";
        pick.dataset.value = "";
        label.textContent = "No file attached";
        clear.hidden = true;
      };
    });
    box.querySelector("form").onsubmit = function (e) {
      e.preventDefault();
      var data = {};
      fields.forEach(function (f) {
        var input = e.target.elements[f[0]];
        if (f[2] === "file") { data[f[0]] = input.closest(".file-pick").dataset.value; return; }
        if (f[2] && f[2].checks) {
          data[f[0]] = Array.prototype.map.call(box.querySelectorAll('input[name="' + f[0] + '"]:checked'), function (c) { return c.value; });
          return;
        }
        data[f[0]] = input.value.trim();
      });
      if (fields.some(function (f) { return f[3] && (!data[f[0]] || !data[f[0]].length); })) return TD.toast("Please fill in the required fields.");
      try { onSave(data); } catch (err) { return TD.toast(err.message); }
      box.remove();
      render();
      TD.toast("Saved.");
    };
    return box;
  }

  function documentForm(title, fields, list, id, save) {
    var old = list.filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso() };
    form(title, fields, Object.assign({}, old, { procedures: procedures(old) }), function (data) {
      data.patientId = p.id;
      data.status = old.status || "unissued"; /* the patient sees it only once it is issued */
      if (old.id) data.id = old.id;
      save(data);
    });
  }

  var actions = {
    /* sections are picked from the tabs or the sidebar (Patients > Overview, ...) through the page hash */
    tab: function (id) { window.location.hash = slug(id); },
    /* header shortcuts: open the section the record lives on, then its form ready to fill */
    quick: function (kind) {
      showTab(kind === "note" ? "Notes" : "Documents");
      actions[kind]();
    },
    appt: function (id) { TD.open("appointments/appointment-details.html", id); },
    info: function () { form("Edit patient", INFO, p, function (d) { p = TD.savePatient(Object.assign({}, p, d)); }); },
    history: function () {
      var h = history();
      form("Medical history", HISTORY, h, function (d) { TD.saveMedicalHistory(Object.assign({}, h, d, { patientId: p.id })); });
    },
    note: function (id) {
      var old = TD.getDentalNotes(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso() };
      form(old.id ? "Edit note" : "New note", NOTE, Object.assign({}, old, { attachment: old.attachmentName }), function (d) {
        var note = Object.assign({}, old, d, { patientId: p.id, attachmentName: d.attachment });
        delete note.attachment;
        TD.saveDentalNote(note);
      });
    },
    treatment: function (id) {
      var list = visits(true);
      if (!list.length) return TD.toast("Treatments are recorded after a completed visit.");
      var old = TD.getTreatmentRecords(p.id).filter(function (x) { return x.id === id; })[0] ||
        { appointmentId: list[0].id, procedure: list[0].procedure.split(",")[0].trim() };
      form(old.id ? "Edit treatment" : "Record treatment", treatmentFields(list, old.procedure), old, function (d) {
        var saved = TD.saveTreatmentRecord(Object.assign({}, old, d, { patientId: p.id }));
        /* a new status for the treated tooth goes on the tooth chart too */
        if (d.tooth && d.condition && (d.condition !== old.condition || d.tooth !== old.tooth)) {
          TD.saveDentalCharting({ patientId: p.id, toothNumber: d.tooth, condition: d.condition,
            notes: saved.procedure + (saved.notes ? ": " + saved.notes : "") });
        }
      });
    },
    plan: function (id) {
      var old = TD.getTreatmentPlans(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso(), status: "planned" };
      form(old.id ? "Edit treatment plan" : "New treatment plan", planFields(), old, function (d) {
        TD.saveTreatmentPlan(Object.assign({}, old, d, { patientId: p.id }));
      });
    },
    noteDelete: function (id) {
      TD.dialog({ title: "Delete this note?", confirmLabel: "Delete", danger: true }, function () {
        TD.deleteDentalNote(id); render(); TD.toast("Deleted.");
      });
    },
    tooth: function (n) {
      var list = teeth(n), last = list.slice(-1)[0] || {};
      var box = form("Tooth " + n + " · " + shapeOf(n).charAt(0).toUpperCase() + shapeOf(n).slice(1), [["condition", "Status", STATUS], ["notes", "Note", "area", 0, "e.g. Small cavity on the chewing surface."]], { condition: last.condition }, function (d) {
        d.patientId = p.id;
        d.toothNumber = n;
        TD.saveDentalCharting(d); /* new entry each time keeps the history */
      }, (list.length ? '<div class="tooth-history"><span class="form-label">History</span>' + entries(list.slice().reverse(), function (t) {
        return '<span class="legend-item ' + esc(t.condition) + '"><i></i>' + esc(statusLabel(t.condition)) + '</span> <span class="text-muted">· ' +
          esc(TD.formatDate(t.createdAt.slice(0, 10))) + "</span>" + (t.notes ? "<br>" + esc(t.notes) : "");
      }) + "</div>" : "") + toothTreatments(n));
      /* reset: back to the plain tooth color, saved as a "No status" entry so the history stays */
      if (!last.condition) return;
      var reset = document.createElement("button");
      reset.type = "button";
      reset.className = "btn btn-soft-danger btn-sm tooth-reset";
      reset.textContent = "Reset to no status";
      box.querySelector(".modal h3").appendChild(reset);
      reset.onclick = function () {
        TD.saveDentalCharting({ patientId: p.id, toothNumber: n, condition: "", notes: "" });
        box.remove();
        render();
        TD.toast("Tooth " + n + " reset.");
      };
    },
    rx: function (id) { documentForm("Prescription", RX, TD.getPrescriptions(p.id), id, TD.savePrescription); },
    cert: function (id) {
      documentForm("Medical certificate", certFields(), TD.getCertificates(p.id), id, function (d) { d.type = "dental"; TD.saveCertificate(d); });
    },
    file: function (id) {
      var old = TD.getPatientFiles(p.id).filter(function (x) { return x.id === id; })[0] || { date: TD.todayIso() };
      form(old.id ? "Edit attached file" : "Attach a file", FILE, Object.assign({}, old, { attachment: old.attachmentName }), function (d) {
        var doc = Object.assign({}, old, d, { patientId: p.id, attachmentName: d.attachment, status: old.status || "unissued" });
        delete doc.attachment;
        TD.savePatientFile(doc);
      });
    },
    fileDelete: function (id) {
      TD.dialog({ title: "Delete this file?", confirmLabel: "Delete", danger: true }, function () {
        TD.deletePatientFile(id); render(); TD.toast("Deleted.");
      });
    },
    /* id is "rx:<id>", "cert:<id>" or "file:<id>" */
    issue: function (ref) {
      var kind = ref.split(":")[0], id = ref.slice(kind.length + 1);
      TD.dialog({ title: "Issue this document to " + p.name + "?", text: "It will appear on the patient's account under Issued Documents. A document can only be issued once.", confirmLabel: "Issue" }, function () {
        try { TD.issueDocument(DOC_KEYS[kind], id, p.id); } catch (err) { return TD.toast(err.message); }
        render();
        TD.toast("Issued to " + p.name + ".");
      });
    },
    rxDelete: function (id) {
      TD.dialog({ title: "Delete this prescription?", confirmLabel: "Delete", danger: true }, function () {
        TD.deletePrescription(id); render(); TD.toast("Deleted.");
      });
    },
    certDelete: function (id) {
      TD.dialog({ title: "Delete this certificate?", confirmLabel: "Delete", danger: true }, function () {
        TD.deleteCertificate(id); render(); TD.toast("Deleted.");
      });
    },
    rxPrint: function (id) {
      /* same letterhead the patient prints from an approved request (print-document.js) */
      TDPrint.prescription(p.name, TD.getRecord(TD.KEYS.prescriptions, id));
    },
    certPrint: function (id) {
      TDPrint.certificate(p.name, TD.getRecord(TD.KEYS.certificates, id));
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
    tab = tabFromHash();
    render();
    window.addEventListener("hashchange", function () { tab = tabFromHash(); render(); });
    document.getElementById("profile").addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (b) actions[b.getAttribute("data-act")](b.getAttribute("data-id"));
    });
  });
})();