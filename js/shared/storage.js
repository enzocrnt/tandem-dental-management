/* =====================================
   TanDEM - SHARED DATA + HELPERS (window.TD)
   Front-end mockup only: everything lives in localStorage.

   Keys (same ones Seb's patient pages use):
   - tandemPatient              -> { name, email, phone }
   - tandemAppointments         -> [ appointment ]
   - tandemSelectedAppointment  -> appointment id

   Owner-side keys:
   - tandemSelectedPatient      -> patient name (for Doms's patient pages)
   - tandemProcedures           -> [ { id, name, description, duration, price, active } ]
   - tandemBlockedDates         -> [ { date, reason, times? } ]
        times missing/empty = the whole day is closed
        times = ["12:00 PM", ...] = only those hours are closed

   Appointment shape:
   { id, patientName, procedure, date "YYYY-MM-DD", time "09:00 AM",
     status: pending | confirmed | completed | cancelled | missed,
     paymentStatus: unpaid | for-verification | paid,
     fee, notes, createdAt, source,
     payment: { method, reference, proofName, submittedAt, verifiedAt, rejectedReason, rejectedAt },
     request: { type: "reschedule" | "cancel", requestedAt, reason } | null,
     history: [ { text, at } ] }
===================================== */

(function () {
  "use strict";

  var KEYS = {
  patient: "tandemPatient",
  appointments: "tandemAppointments",
  selected: "tandemSelectedAppointment",
  selectedPatient: "tandemSelectedPatient",
  selectedPatientId: "tandemSelectedPatientId",
  procedures: "tandemProcedures",
  blocked: "tandemBlockedDates",

  patients: "tandemPatients",
  medicalHistory: "tandemMedicalHistory",
  dentalCharting: "tandemDentalCharting",
  dentalNotes: "tandemDentalNotes",
  dentalRecords: "tandemDentalRecords",
  treatmentPlans: "tandemTreatmentPlans",
  documents: "tandemDocuments",
  prescriptions: "tandemPrescriptions",
  certificates: "tandemCertificates",
  patientRequests: "tandemPatientRequests"
};

  var CONSULTATION_FEE = 800;

  var TIME_SLOTS = [
    "09:00 AM",
    "10:00 AM",
    "11:00 AM",
    "01:00 PM",
    "02:00 PM",
    "03:00 PM",
    "04:00 PM",
  ];

  var MONTHS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];

  var STATUS = {
    pending: { cls: "badge-warning", label: "Pending" },
    confirmed: { cls: "badge-success", label: "Confirmed" },
    completed: { cls: "badge-info", label: "Completed" },
    cancelled: { cls: "badge-neutral", label: "Cancelled" },
    missed: { cls: "badge-danger", label: "Missed" },
  };

  var PAYMENT = {
    unpaid: { cls: "badge-warning", label: "Unpaid" },
    "for-verification": { cls: "badge-info", label: "For Verification" },
    paid: { cls: "badge-success", label: "Paid" },
  };

  /* ---------- storage ---------- */

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }
  }

  /* ---------- formatting ---------- */

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function toIso(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function todayIso() {
    return toIso(new Date());
  }

  function parseDate(iso) {
    var p = iso.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function addDays(iso, n) {
    var d = parseDate(iso);
    d.setDate(d.getDate() + n);
    return toIso(d);
  }

  function formatDate(iso) {
    return parseDate(iso).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  }

  function formatLongDate(iso) {
    return parseDate(iso).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric", year: "numeric",
    });
  }

  function formatDateTime(isoString) {
    return new Date(isoString).toLocaleString("en-US", {
      month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    });
  }

  function formatPeso(amount) {
    return "₱" + Number(amount).toLocaleString("en-PH", {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    });
  }

  function timeAgo(isoString) {
    var mins = Math.round((Date.now() - new Date(isoString).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return mins + (mins === 1 ? " minute ago" : " minutes ago");
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? " hour ago" : " hours ago");
    var days = Math.round(hrs / 24);
    return days + (days === 1 ? " day ago" : " days ago");
  }

  function timeToMinutes(time) {
    var m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time || "");
    if (!m) return 0;
    var h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === "PM") h += 12;
    return h * 60 + Number(m[2]);
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function initials(name) {
    return String(name || "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(function (p) { return p.charAt(0).toUpperCase(); })
      .join("");
  }

  /* ---------- navigation ---------- */

  /* Pages in pages/owner/ use base "", pages in subfolders use "../".
     Each page sets <body data-owner-base="..."> */
  function url(path) {
    return (document.body.getAttribute("data-owner-base") || "") + path;
  }

  function getSelectedId() {
    return load(KEYS.selected, null);
  }

  function open(path, id) {
    if (id) save(KEYS.selected, id);
    window.location.href = url(path);
  }

  /* ---------- seed data ---------- */

  function workday(offset) {
    var d = new Date();
    d.setDate(d.getDate() + offset);
    if (d.getDay() === 0) d.setDate(d.getDate() + (offset < 0 ? -1 : 1));
    return toIso(d);
  }

  function ago(minutes) {
    return new Date(Date.now() - minutes * 60000).toISOString();
  }

  function paidPayment(method, ref, file, minutesAgo) {
    return {
      method: method, reference: ref, proofName: file,
      submittedAt: ago(minutesAgo), verifiedAt: ago(minutesAgo - 30),
    };
  }

  function appt(id, name, procedure, date, time, status, paymentStatus, extra) {
    var a = {
      id: id, patientName: name, procedure: procedure, date: date, time: time,
      status: status, paymentStatus: paymentStatus, fee: CONSULTATION_FEE,
      notes: "", createdAt: ago(2000),
    };
    for (var k in extra || {}) a[k] = extra[k];
    return a;
  }

  function seedAppointments() {
    var today = todayIso();
    return [
      appt("TD-2026-110", "Sarah Jennings", "Dental Cleaning", today, "09:00 AM", "confirmed", "paid",
        { payment: paidPayment("GCash", "5012345001", "receipt-110.png", 3000) }),
      appt("TD-2026-111", "Maya Lim", "Dental Consultation", today, "10:00 AM", "completed", "paid",
        { payment: paidPayment("Maya", "7788123001", "receipt-111.png", 3200) }),
      appt("TD-2026-112", "Elena Rodriguez", "Dental Cleaning", today, "11:00 AM", "missed", "paid",
        { payment: paidPayment("GCash", "5012345002", "receipt-112.png", 3400) }),
      appt("TD-2026-113", "Marcus Brown", "Dental Filling", today, "01:00 PM", "confirmed", "paid",
        { payment: paidPayment("Bank Transfer", "BK20260113", "receipt-113.pdf", 3600) }),
      appt("TD-2026-114", "Daniel Cruz", "Tooth Extraction", today, "02:00 PM", "confirmed", "paid",
        { payment: paidPayment("GCash", "5012345003", "receipt-114.png", 3800) }),

      appt("TD-2026-101", "Patricia Reyes", "Dental Cleaning", "2026-12-18", "09:00 AM", "confirmed", "paid",
        { payment: paidPayment("GCash", "5012345101", "receipt-101.png", 4000) }),
      appt("TD-2026-102", "Patricia Reyes", "Dental Consultation", "2026-12-22", "02:00 PM", "pending", "unpaid", {}),
      appt("TD-2026-088", "Patricia Reyes", "Dental Filling", "2026-11-20", "10:30 AM", "completed", "paid",
        { payment: paidPayment("Maya", "7788123088", "receipt-088.png", 60000) }),

      appt("TD-2026-103", "Sarah Williams", "Dental Cleaning", workday(2), "09:00 AM", "pending", "unpaid",
        { createdAt: ago(10), notes: "Sensitive gums on the lower left." }),
      appt("TD-2026-104", "James Carter", "Tooth Extraction", workday(3), "10:00 AM", "pending", "for-verification",
        { createdAt: ago(90), payment: { method: "GCash", reference: "5012345678901", proofName: "gcash-receipt.png", submittedAt: ago(30) } }),
      appt("TD-2026-105", "Maria Santos", "Dental Filling", workday(4), "11:00 AM", "confirmed", "paid",
        { createdAt: ago(3000), payment: paidPayment("GCash", "5012345105", "receipt-105.png", 2800),
          request: { type: "reschedule", requestedAt: ago(60), reason: "I have a work conflict on that day." } }),
      appt("TD-2026-106", "David Miller", "Dental Consultation", workday(5), "01:00 PM", "confirmed", "paid",
        { createdAt: ago(3100), payment: paidPayment("Maya", "7788123106", "receipt-106.png", 2900),
          request: { type: "reschedule", requestedAt: ago(180), reason: "I have a conflict that afternoon." } }),

      appt("TD-2026-090", "Liza Mercado", "Dental Filling", workday(-3), "03:00 PM", "completed", "paid",
        { payment: paidPayment("GCash", "5012345090", "receipt-090.png", 6000) }),
      appt("TD-2026-091", "Paolo Reyes", "Dental Cleaning", workday(-2), "11:00 AM", "cancelled", "unpaid", {}),
    ];
  }

  function seedProcedures() {
    return [
      { id: "proc_1", name: "Dental Consultation", description: "Check-up and treatment advice.", duration: 30, price: 800, active: true },
      { id: "proc_2", name: "Dental Cleaning", description: "Plaque and tartar removal.", duration: 45, price: 1200, active: true },
      { id: "proc_3", name: "Dental Filling", description: "Repair cavities and damage.", duration: 60, price: 1800, active: true },
      { id: "proc_4", name: "Tooth Extraction", description: "Safe removal of a tooth.", duration: 60, price: 2500, active: true },
    ];
  }

  /* ---------- data access ---------- */

  function getAppointments() {
    var list = load(KEYS.appointments, null);
    if (!list) {
      list = seedAppointments();
      save(KEYS.appointments, list);
    }
    return list;
  }

  function saveAppointments(list) {
    save(KEYS.appointments, list);
  }

  function getProcedures() {
    var list = load(KEYS.procedures, null);
    if (!list) {
      list = seedProcedures();
      save(KEYS.procedures, list);
    }
    return list;
  }

  function saveProcedures(list) {
    save(KEYS.procedures, list);
  }

  function getBlocked() {
    return load(KEYS.blocked, []);
  }

  function saveBlocked(list) {
    save(KEYS.blocked, list);
  }

  /* ---------- closed dates + closed hours ---------- */

  function blockedEntry(iso) {
    return getBlocked().filter(function (b) { return b.date === iso; })[0] || null;
  }

  /* an entry with no times closes the whole day */
  function isFullDay(entry) {
    return Boolean(entry) && (!entry.times || !entry.times.length);
  }

  /* reason text when the WHOLE day is closed, otherwise "" */
  function blockedReason(iso) {
    var hit = blockedEntry(iso);
    return isFullDay(hit) ? hit.reason || "Clinic closed" : "";
  }

  /* list of closed time slots on a date (only for partly closed days) */
  function blockedTimes(iso) {
    var hit = blockedEntry(iso);
    return hit && !isFullDay(hit) ? hit.times.slice() : [];
  }

  function isTimeBlocked(iso, time) {
    return Boolean(blockedReason(iso)) || blockedTimes(iso).indexOf(time) !== -1;
  }

  function nextId(list) {
    var highest = 100;
    list.forEach(function (a) {
      var n = parseInt(String(a.id).split("-").pop(), 10);
      if (!isNaN(n) && n > highest) highest = n;
    });
    return "TD-" + new Date().getFullYear() + "-" + (highest + 1);
  }

  function takenTimes(list, iso, ignoreId) {
    return list
      .filter(function (a) {
        return a.date === iso && a.status !== "cancelled" && a.id !== ignoreId;
      })
      .map(function (a) { return a.time; });
  }

  function patientName(a) {
    return a.patientName || (load(KEYS.patient, null) || {}).name || "Patient";
  }

  function addHistory(a, text) {
    a.history = a.history || [];
    a.history.push({ text: text, at: new Date().toISOString() });
  }

  function counts(list) {
    var today = todayIso();
    var c = { pendingBookings: 0, pendingRequests: 0, today: 0, toVerify: 0 };

    list.forEach(function (a) {
      var active = a.status !== "cancelled";
      if (a.status === "pending") c.pendingBookings++;
      if (a.request && a.request.type === "reschedule" && active) c.pendingRequests++;
      if (a.date === today && active) c.today++;
      if (a.paymentStatus === "for-verification" && active) c.toVerify++;
    });

    return c;
  }

  function sortByDateTime(list, desc) {
    return list.slice().sort(function (a, b) {
      var d = parseDate(a.date) - parseDate(b.date);
      if (!d) d = timeToMinutes(a.time) - timeToMinutes(b.time);
      return desc ? -d : d;
    });
  }

  /* ---------- badges ---------- */

  function statusBadge(a) {
    var m = STATUS[a.status] || STATUS.pending;
    return '<span class="badge ' + m.cls + '">' + m.label + "</span>";
  }

  function paymentBadge(a) {
    var key = a.paymentStatus || "unpaid";
    var m = PAYMENT[key] || PAYMENT.unpaid;
    if (key === "unpaid" && a.payment && a.payment.rejectedReason) {
      m = { cls: "badge-danger", label: "Rejected" };
    }
    return '<span class="badge ' + m.cls + '">' + m.label + "</span>";
  }

  /* ---------- form helpers ---------- */

  function setInvalid(groupId, invalid, message) {
    var group = document.getElementById(groupId);
    if (!group) return;
    group.classList.toggle("invalid", invalid);
    if (invalid && message) {
      var err = group.querySelector(".form-error");
      if (err) err.textContent = message;
    }
  }

  /* "" when the date is bookable, otherwise the reason it isn't */
  function dateProblem(iso) {
    if (!iso) return "Please choose a date.";
    if (iso < todayIso()) return "That date has already passed.";
    if (parseDate(iso).getDay() === 0) return "The clinic is closed on Sundays.";
    var reason = blockedReason(iso);
    if (reason) return "The clinic is closed on that date (" + reason + ").";
    return "";
  }

  /* fills a <select> with time slots for a date; returns the number available */
  function fillTimeSelect(select, iso, list, ignoreId) {
    select.innerHTML = "";

    var first = document.createElement("option");
    first.value = "";
    first.textContent = iso ? "Select a time" : "Choose a date first";
    select.appendChild(first);

    if (!iso) {
      select.disabled = true;
      return 0;
    }

    select.disabled = false;

    var taken = takenTimes(list, iso, ignoreId);
    var closed = blockedTimes(iso);
    var now = new Date();
    var nowMinutes = iso === todayIso() ? now.getHours() * 60 + now.getMinutes() : -1;
    var available = 0;

    TIME_SLOTS.forEach(function (time) {
      var option = document.createElement("option");
      option.value = time;
      option.textContent = time;

      if (taken.indexOf(time) !== -1) {
        option.disabled = true;
        option.textContent = time + " (booked)";
      } else if (closed.indexOf(time) !== -1) {
        option.disabled = true;
        option.textContent = time + " (closed)";
      } else if (timeToMinutes(time) <= nowMinutes) {
        option.disabled = true;
        option.textContent = time + " (passed)";
      } else {
        available++;
      }

      select.appendChild(option);
    });

    return available;
  }


  /* =====================================
     PATIENT + CLINICAL DATA STORAGE
     Shared localStorage helpers for Owner pages.
  ===================================== */

  function makeRecordId(prefix) {
    return prefix + "_" +
      Date.now().toString(36) + "_" +
      Math.random().toString(36).slice(2, 8);
  }

  function getCollection(key) {
    var value = load(key, []);
    return Array.isArray(value) ? value : [];
  }

  function saveCollection(key, records) {
    if (!Array.isArray(records)) {
      throw new TypeError("Collection data must be an array.");
    }

    save(key, records);
    return records;
  }

  function getRecord(key, id) {
    return getCollection(key).find(function (record) {
      return record.id === id;
    }) || null;
  }

  function createRecord(key, prefix, data) {
    var records = getCollection(key);
    var now = new Date().toISOString();

    var record = Object.assign({}, data, {
      id: data.id || makeRecordId(prefix),
      createdAt: data.createdAt || now,
      updatedAt: now
    });

    records.push(record);
    saveCollection(key, records);

    return record;
  }

  function updateRecord(key, id, changes) {
    var records = getCollection(key);
    var index = records.findIndex(function (record) {
      return record.id === id;
    });

    if (index === -1) return null;

    var updated = Object.assign({}, records[index], changes, {
      id: records[index].id,
      createdAt: records[index].createdAt,
      updatedAt: new Date().toISOString()
    });

    records[index] = updated;
    saveCollection(key, records);

    return updated;
  }

  function deleteRecord(key, id) {
    var records = getCollection(key);
    var remaining = records.filter(function (record) {
      return record.id !== id;
    });

    if (remaining.length === records.length) return false;

    saveCollection(key, remaining);
    return true;
  }

  /* ---------- PATIENTS ---------- */

  function getPatients() {
    return getCollection(KEYS.patients);
  }

  function getPatient(id) {
    return getRecord(KEYS.patients, id);
  }

  function savePatient(data) {
    if (!data || typeof data !== "object") {
      throw new TypeError("Patient data is required.");
    }

    if (!String(data.name || "").trim()) {
      throw new Error("Patient name is required.");
    }

    if (data.id) {
      return updateRecord(KEYS.patients, data.id, data);
    }

    return createRecord(KEYS.patients, "PAT", data);
  }

  function deletePatient(id) {
    return deleteRecord(KEYS.patients, id);
  }

  function setSelectedPatient(id) {
    save(KEYS.selectedPatientId, id || null);

    var patient = id ? getPatient(id) : null;

    // Preserve compatibility with older pages that store the patient name.
    save(KEYS.selectedPatient, patient ? patient.name : null);

    return patient;
  }

  function getSelectedPatient() {
    var id = load(KEYS.selectedPatientId, null);

    if (id) {
      var patient = getPatient(id);
      if (patient) return patient;
    }

    // Backward compatibility with the older name-based selection.
    var oldName = load(KEYS.selectedPatient, null);
    if (!oldName) return null;

    return getPatients().find(function (patient) {
      return patient.name === oldName;
    }) || null;
  }

  /* ---------- MEDICAL HISTORY ---------- */

  function getMedicalHistory(patientId) {
    return getCollection(KEYS.medicalHistory).filter(function (item) {
      return item.patientId === patientId;
    });
  }

  function saveMedicalHistory(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    return data.id
      ? updateRecord(KEYS.medicalHistory, data.id, data)
      : createRecord(KEYS.medicalHistory, "MED", data);
  }

  function deleteMedicalHistory(id) {
    return deleteRecord(KEYS.medicalHistory, id);
  }

  /* ---------- DENTAL CHARTING ---------- */

  function getDentalCharting(patientId) {
    return getCollection(KEYS.dentalCharting).filter(function (item) {
      return item.patientId === patientId;
    });
  }

  function saveDentalCharting(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    return data.id
      ? updateRecord(KEYS.dentalCharting, data.id, data)
      : createRecord(KEYS.dentalCharting, "TOOTH", data);
  }

  function deleteDentalCharting(id) {
    return deleteRecord(KEYS.dentalCharting, id);
  }

  /* ---------- DENTAL NOTES ---------- */

  function getDentalNotes(patientId) {
    return getCollection(KEYS.dentalNotes).filter(function (item) {
      return item.patientId === patientId;
    });
  }

  function saveDentalNote(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.note || "").trim()) {
      throw new Error("Note content is required.");
    }

    return data.id
      ? updateRecord(KEYS.dentalNotes, data.id, data)
      : createRecord(KEYS.dentalNotes, "NOTE", data);
  }

  function deleteDentalNote(id) {
    return deleteRecord(KEYS.dentalNotes, id);
  }

  /* ---------- DENTAL RECORDS ---------- */

  function getDentalRecords(patientId) {
    return getCollection(KEYS.dentalRecords).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function saveDentalRecord(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.title || "").trim()) {
      throw new Error("Record title is required.");
    }

    return data.id
      ? updateRecord(KEYS.dentalRecords, data.id, data)
      : createRecord(KEYS.dentalRecords, "REC", data);
  }

  function deleteDentalRecord(id) {
    return deleteRecord(KEYS.dentalRecords, id);
  }

  /* ---------- TREATMENT PLANS ---------- */

  function getTreatmentPlans(patientId) {
    return getCollection(KEYS.treatmentPlans).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function saveTreatmentPlan(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.title || "").trim()) {
      throw new Error("Treatment plan title is required.");
    }

    return data.id
      ? updateRecord(KEYS.treatmentPlans, data.id, data)
      : createRecord(KEYS.treatmentPlans, "PLAN", data);
  }

  function deleteTreatmentPlan(id) {
    return deleteRecord(KEYS.treatmentPlans, id);
  }

  /* ---------- DOCUMENTS ---------- */

  function getDocuments(patientId) {
    return getCollection(KEYS.documents).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function saveDocument(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.title || "").trim()) {
      throw new Error("Document title is required.");
    }

    return data.id
      ? updateRecord(KEYS.documents, data.id, data)
      : createRecord(KEYS.documents, "DOC", data);
  }

  function deleteDocument(id) {
    return deleteRecord(KEYS.documents, id);
  }

  /* ---------- PRESCRIPTIONS ---------- */

  function getPrescriptions(patientId) {
    return getCollection(KEYS.prescriptions).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function savePrescription(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.medication || "").trim()) {
      throw new Error("Medication name is required.");
    }

    return data.id
      ? updateRecord(KEYS.prescriptions, data.id, data)
      : createRecord(KEYS.prescriptions, "RX", data);
  }

  function deletePrescription(id) {
    return deleteRecord(KEYS.prescriptions, id);
  }

  /* ---------- CERTIFICATES ---------- */

  function getCertificates(patientId) {
    return getCollection(KEYS.certificates).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function saveCertificate(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.type || "").trim()) {
      throw new Error("Certificate type is required.");
    }

    return data.id
      ? updateRecord(KEYS.certificates, data.id, data)
      : createRecord(KEYS.certificates, "CERT", data);
  }

  function deleteCertificate(id) {
    return deleteRecord(KEYS.certificates, id);
  }

  /* ---------- PATIENT REQUESTS ---------- */

  function getPatientRequests() {
    return getCollection(KEYS.patientRequests);
  }

  function getPatientRequest(id) {
    return getRecord(KEYS.patientRequests, id);
  }

  function savePatientRequest(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.type || "").trim()) {
      throw new Error("Request type is required.");
    }

    return data.id
      ? updateRecord(KEYS.patientRequests, data.id, data)
      : createRecord(KEYS.patientRequests, "REQ", data);
  }

  function deletePatientRequest(id) {
    return deleteRecord(KEYS.patientRequests, id);
  }

  window.TD = {
    KEYS: KEYS,
    TIME_SLOTS: TIME_SLOTS,
    MONTHS: MONTHS,
    CONSULTATION_FEE: CONSULTATION_FEE,
    load: load, save: save,
    toIso: toIso, todayIso: todayIso, parseDate: parseDate, addDays: addDays,
    formatDate: formatDate, formatLongDate: formatLongDate, formatDateTime: formatDateTime,
    formatPeso: formatPeso, timeAgo: timeAgo, timeToMinutes: timeToMinutes,
    escapeHtml: escapeHtml, initials: initials,
    url: url, getSelectedId: getSelectedId, open: open,
    getAppointments: getAppointments, saveAppointments: saveAppointments,
    getProcedures: getProcedures, saveProcedures: saveProcedures,
    getBlocked: getBlocked, saveBlocked: saveBlocked, blockedReason: blockedReason,
    blockedEntry: blockedEntry, blockedTimes: blockedTimes,
    isTimeBlocked: isTimeBlocked, isFullDay: isFullDay,
    nextId: nextId, takenTimes: takenTimes, patientName: patientName,
    addHistory: addHistory, counts: counts, sortByDateTime: sortByDateTime,
    statusBadge: statusBadge, paymentBadge: paymentBadge,
    setInvalid: setInvalid,
    dateProblem: dateProblem,
    fillTimeSelect: fillTimeSelect,

    // Shared collection helpers
    getCollection: getCollection,
    saveCollection: saveCollection,
    getRecord: getRecord,
    createRecord: createRecord,
    updateRecord: updateRecord,
    deleteRecord: deleteRecord,

    // Patients
    getPatients: getPatients,
    getPatient: getPatient,
    savePatient: savePatient,
    deletePatient: deletePatient,
    setSelectedPatient: setSelectedPatient,
    getSelectedPatient: getSelectedPatient,

    // Clinical records
    getMedicalHistory: getMedicalHistory,
    saveMedicalHistory: saveMedicalHistory,
    deleteMedicalHistory: deleteMedicalHistory,

    getDentalCharting: getDentalCharting,
    saveDentalCharting: saveDentalCharting,
     deleteDentalCharting: deleteDentalCharting,

    getDentalNotes: getDentalNotes,
    saveDentalNote: saveDentalNote,
    deleteDentalNote: deleteDentalNote,

    getDentalRecords: getDentalRecords,
    saveDentalRecord: saveDentalRecord,
    deleteDentalRecord: deleteDentalRecord,

    getTreatmentPlans: getTreatmentPlans,
    saveTreatmentPlan: saveTreatmentPlan,
    deleteTreatmentPlan: deleteTreatmentPlan,

    getDocuments: getDocuments,
    saveDocument: saveDocument,
    deleteDocument: deleteDocument,

    getPrescriptions: getPrescriptions,
    savePrescription: savePrescription,
    deletePrescription: deletePrescription,

    getCertificates: getCertificates,
    saveCertificate: saveCertificate,
    deleteCertificate: deleteCertificate,

    getPatientRequests: getPatientRequests,
    getPatientRequest: getPatientRequest,
    savePatientRequest: savePatientRequest,
    deletePatientRequest: deletePatientRequest
  };
})();