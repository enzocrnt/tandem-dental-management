/* =====================================
   TanDEM - SHARED DATA + HELPERS (window.TD)
   Front-end mockup only: everything lives in localStorage.

   Keys (same ones Seb's patient pages use):
   - tandemPatient              -> { name, email, phone }
   - tandemAppointments         -> [ appointment ]
   - tandemSelectedAppointment  -> appointment id

   Owner-side keys:
   - tandemSelectedPatient      -> patient name (for Doms's patient pages)
   - tandemProcedures           -> [ { id, name, description, price, active } ]
   - tandemBlockedDates         -> [ { date, reason, times? } ]
        times missing/empty = the whole day is closed
        times = ["12:00 PM", ...] = only those hours are closed
   - tandemBaselineVersion      -> version of the baseline data last applied

   Patient log in (front-end mockup, swap for real auth with a backend):
   - tandemPatientAccounts      -> [ { name, email, phone, password, verified } ]
   - tandemPatientSession       -> { email, at } while logged in
   - tandemTreatmentPlans       -> [ { patientId, title, date, procedures, teeth, status, details } ]
   - tandemTreatmentRecords     -> [ { patientId, appointmentId, procedure, tooth, notes } ]
   - tandemPatientFiles         -> [ { patientId, title, date, attachmentName, status } ]
     (prescriptions, certificates and files: status unissued | issued, issuedAt)

   BASELINE / RESET
   - TD.resetDemo() puts the app back to its base form: no active
     booking, no requests, no payments to verify, no notifications.
     Only PAST appointments remain, as reference logs.
   - It runs every time the patient login page loads (see login.js)
     and once automatically whenever BASELINE_VERSION changes.

   Appointment shape:
   { id, patientName, procedure, date "YYYY-MM-DD", time "09:00 AM",
     status: pending | confirmed | completed | cancelled | missed,
     paymentStatus: unpaid | for-verification | paid,
     fee, notes, createdAt, source,
     payment: { method, proofName, submittedAt, verifiedAt, rejectedReason, rejectedAt },
     bill: { items: [ { kind, label, amount } ], total, savedAt } | missing
        kind: consultation | procedure | credit (credit amounts are negative)
        filled in by the clinic after the visit, with the quoted prices.
        The patient pays at the visit, so a saved bill counts as paid in full.
     request: { type: "reschedule", date, time, requestedAt } | null,
     cancelledBy: "patient" | "clinic", cancelReason, cancelledAt (once cancelled)
     (patients cancel instantly, so there is no "cancel" request)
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
  version: "tandemBaselineVersion",
  ownerSession: "tandemOwnerSession",
  patientSession: "tandemPatientSession",
  patientAccounts: "tandemPatientAccounts",

  patients: "tandemPatients",
  medicalHistory: "tandemMedicalHistory",
  dentalCharting: "tandemDentalCharting",
  dentalNotes: "tandemDentalNotes",
  prescriptions: "tandemPrescriptions",
  certificates: "tandemCertificates",
  patientRequests: "tandemPatientRequests",
  treatmentPlans: "tandemTreatmentPlans",
  treatmentRecords: "tandemTreatmentRecords",
  patientFiles: "tandemPatientFiles"
};

  /* bump this number to force one more automatic reset */
  var BASELINE_VERSION = "2";

  /* fee and time slots come from Clinic > Settings (clinic-settings.js) */
  var CLINIC = window.TDClinic ? window.TDClinic.get() : null;

  var CONSULTATION_FEE = CLINIC ? CLINIC.fee : 800;

  var DEFAULT_PATIENT = {
    name: "Patricia Reyes",
    email: "patricia.reyes@email.com",
    phone: "0917 123 4567",
  };

  /* demo patient log in for the mockup (not a real credential) */
  var DEMO_PASSWORD = "tandem123";

  var TIME_SLOTS = CLINIC ? window.TDClinic.sortSlots(CLINIC.slots) : [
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

  /* ---------- baseline data (past logs only) ---------- */

  /* a working day `offset` days from today (Sundays are skipped) */
  function workday(offset) {
    var d = new Date();
    d.setDate(d.getDate() + offset);
    if (d.getDay() === 0) d.setDate(d.getDate() + (offset < 0 ? -1 : 1));
    return toIso(d);
  }

  /* ISO timestamp: `dayShift` days from the iso date, at `hour`:00 */
  function stamp(iso, dayShift, hour) {
    var d = parseDate(addDays(iso, dayShift));
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  }

  /* builds one finished appointment (completed, missed or cancelled)
     with its payment and activity log. Leave `name` empty for the
     signed-in patient's own visits. */
  function pastAppt(o) {
    var date = workday(-o.ago);
    var hour = Math.floor(timeToMinutes(o.time) / 60);
    var cancelled = o.status === "cancelled";

    var a = {
      id: o.id,
      procedure: o.procedure,
      date: date,
      time: o.time,
      status: o.status,
      paymentStatus: cancelled ? "unpaid" : "paid",
      fee: CONSULTATION_FEE,
      notes: o.notes || "",
      createdAt: stamp(date, -3, 10),
      history: [],
    };

    if (o.name) a.patientName = o.name;

    if (cancelled) {
      a.history.push({ text: "Appointment cancelled by the clinic", at: stamp(date, -1, 15) });
    } else {
      a.payment = {
        method: o.method,
        proofName: o.file,
        submittedAt: stamp(date, -3, 11),
        verifiedAt: stamp(date, -3, 12),
      };
      a.history.push({ text: "Payment verified. Appointment confirmed", at: stamp(date, -3, 12) });
      a.history.push({
        text: o.status === "missed" ? "Patient marked as missed" : "Visit marked as completed",
        at: stamp(date, 0, hour + 1),
      });
    }

    return a;
  }

  /* Base form: nothing active, nothing pending. Past logs only. */
  function seedAppointments() {
    return [
      /* signed-in patient (Patricia Reyes) */
      pastAppt({ id: "TD-2026-075", ago: 75, time: "09:00 AM", procedure: "Dental Cleaning",
        status: "completed", method: "GCash", file: "receipt-075.png" }),
      pastAppt({ id: "TD-2026-088", ago: 27, time: "10:00 AM", procedure: "Dental Filling",
        status: "completed", method: "GCash", file: "receipt-088.png" }),

      /* other patients (owner reference logs) */
      pastAppt({ id: "TD-2026-090", ago: 3, time: "03:00 PM", name: "Liza Mercado", procedure: "Dental Filling",
        status: "completed", method: "GCash", file: "receipt-090.png" }),
      pastAppt({ id: "TD-2026-091", ago: 2, time: "11:00 AM", name: "Paolo Reyes", procedure: "Dental Cleaning",
        status: "cancelled" }),
      pastAppt({ id: "TD-2026-092", ago: 5, time: "09:00 AM", name: "Sarah Jennings", procedure: "Dental Cleaning",
        status: "completed", method: "GCash", file: "receipt-092.png" }),
      pastAppt({ id: "TD-2026-093", ago: 6, time: "10:00 AM", name: "Maya Lim", procedure: "Dental Consultation",
        status: "completed", method: "GCash", file: "receipt-093.png" }),
      pastAppt({ id: "TD-2026-094", ago: 8, time: "11:00 AM", name: "Elena Rodriguez", procedure: "Dental Cleaning",
        status: "missed", method: "GCash", file: "receipt-094.png" }),
      pastAppt({ id: "TD-2026-095", ago: 10, time: "01:00 PM", name: "Marcus Brown", procedure: "Dental Filling",
        status: "completed", method: "GCash", file: "receipt-095.png" }),
      pastAppt({ id: "TD-2026-096", ago: 12, time: "02:00 PM", name: "Daniel Cruz", procedure: "Tooth Extraction",
        status: "completed", method: "GCash", file: "receipt-096.png" }),
    ];
  }

  function seedProcedures() {
    return [
      { id: "proc_1", name: "Dental Consultation", description: "Check-up and treatment advice.", price: 800, active: true },
      { id: "proc_2", name: "Dental Cleaning", description: "Plaque and tartar removal.", price: 1200, active: true },
      { id: "proc_3", name: "Dental Filling", description: "Repair cavities and damage.", price: 1800, active: true },
      { id: "proc_4", name: "Tooth Extraction", description: "Safe removal of a tooth.", price: 2500, active: true },
    ];
  }

  /* Puts the app back to its base form. Clinical records (patient
     directory, notes, prescriptions...) are left untouched. */
  function resetDemo() {
    save(KEYS.appointments, seedAppointments());
    save(KEYS.blocked, []);
    save(KEYS.patientRequests, []);
    save(KEYS.patient, DEFAULT_PATIENT);

    try {
      localStorage.removeItem(KEYS.selected);
      localStorage.removeItem(KEYS.patientSession);
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }

    save(KEYS.version, BASELINE_VERSION);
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

  /* ---------- billing ---------- */

  /* what the visit costs: the bill total once the clinic has billed it,
     otherwise just the consultation fee from booking */
  function billTotal(a) {
    return a.bill ? Number(a.bill.total || 0) : Number(a.fee || 0);
  }

  /* money actually received for this appointment: the whole bill once
     it is saved, otherwise the consultation fee if it was verified */
  function amountPaid(a) {
    if (a.bill) return Number(a.bill.total || 0);
    return a.paymentStatus === "paid" ? Number(a.fee || 0) : 0;
  }

  /* Payments lists every appointment except cancelled ones that were never paid */
  function inPayments(a) {
    return !(a.status === "cancelled" && a.paymentStatus !== "paid");
  }

  /* Payments page opened on one appointment (its row is highlighted) */
  function paymentsUrl(id) {
    return url("payments/payments.html?appt=" + encodeURIComponent(id));
  }

  /* -₱800.00 shows as −₱800.00 */
  function formatSignedPeso(amount) {
    var n = Number(amount || 0);
    return n < 0 ? "−" + formatPeso(-n) : formatPeso(n);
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

  /* ---------- PATIENT ACCOUNTS (log in) ---------- */

  /* registered accounts; the demo patient is always there */
  function getPatientAccounts() {
    var list = load(KEYS.patientAccounts, null);
    if (!Array.isArray(list)) {
      list = [Object.assign({}, DEFAULT_PATIENT, { password: DEMO_PASSWORD, verified: true })];
      save(KEYS.patientAccounts, list);
    }
    return list;
  }

  function findPatientAccount(email) {
    var key = String(email || "").trim().toLowerCase();
    return getPatientAccounts().filter(function (a) {
      return String(a.email || "").toLowerCase() === key;
    })[0] || null;
  }

  /* adds a new account or updates the one with the same email */
  function savePatientAccount(account) {
    var list = getPatientAccounts();
    var key = String(account.email || "").toLowerCase();
    var index = list.findIndex(function (a) { return String(a.email || "").toLowerCase() === key; });
    if (index === -1) list.push(account);
    else list[index] = Object.assign({}, list[index], account);
    save(KEYS.patientAccounts, list);
    return account;
  }

  /* logs the patient in: the patient pages read tandemPatient for the name */
  function startPatientSession(account) {
    save(KEYS.patient, { name: account.name, email: account.email, phone: account.phone });
    save(KEYS.patientSession, { email: account.email, at: new Date().toISOString() });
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

    if (!String(data.subject || data.note || "").trim()) {
      throw new Error("Note subject is required.");
    }

    return data.id
      ? updateRecord(KEYS.dentalNotes, data.id, data)
      : createRecord(KEYS.dentalNotes, "NOTE", data);
  }

  function deleteDentalNote(id) {
    return deleteRecord(KEYS.dentalNotes, id);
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
      throw new Error("Plan title is required.");
    }

    return data.id
      ? updateRecord(KEYS.treatmentPlans, data.id, data)
      : createRecord(KEYS.treatmentPlans, "PLAN", data);
  }

  /* ---------- TREATMENT HISTORY ---------- */
  /* one record per procedure done at a completed visit:
     { patientId, appointmentId, procedure, tooth, notes } */

  function getTreatmentRecords(patientId) {
    return getCollection(KEYS.treatmentRecords).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function saveTreatmentRecord(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.procedure || "").trim()) {
      throw new Error("Procedure is required.");
    }

    /* the visit must be a completed appointment of this patient */
    var visit = getAppointments().filter(function (a) { return a.id === data.appointmentId; })[0];
    var owner = visit && (visit.patientId
      ? visit.patientId === data.patientId
      : (getPatient(data.patientId) || {}).name === patientName(visit));
    if (!owner) {
      throw new Error("Pick one of this patient's visits.");
    }
    if (visit.status !== "completed") {
      throw new Error("Treatments can only be recorded for a completed visit.");
    }

    return data.id
      ? updateRecord(KEYS.treatmentRecords, data.id, data)
      : createRecord(KEYS.treatmentRecords, "TRT", data);
  }

  /* ---------- PATIENT FILES (attached documents, e.g. X-rays) ---------- */

  function getPatientFiles(patientId) {
    return getCollection(KEYS.patientFiles).filter(function (item) {
      return !patientId || item.patientId === patientId;
    });
  }

  function savePatientFile(data) {
    if (!data || !data.patientId) {
      throw new Error("A patient must be selected.");
    }

    if (!String(data.title || "").trim()) {
      throw new Error("Document title is required.");
    }

    if (!data.attachmentName) {
      throw new Error("Please attach a file.");
    }

    return data.id
      ? updateRecord(KEYS.patientFiles, data.id, data)
      : createRecord(KEYS.patientFiles, "FILE", data);
  }

  function deletePatientFile(id) {
    return deleteRecord(KEYS.patientFiles, id);
  }

  /* ---------- ISSUING DOCUMENTS ---------- */
  /* prescriptions, certificates and files are saved as unissued.
     Issuing makes one visible on the patient's own account, once. */

  function isIssued(doc) {
    return !!doc && doc.status === "issued";
  }

  function issueDocument(key, id, patientId) {
    var doc = getRecord(key, id);
    if (!doc || doc.patientId !== patientId) {
      throw new Error("This document does not belong to the selected patient.");
    }

    if (isIssued(doc)) {
      throw new Error("This document was already issued.");
    }

    var patient = getPatient(patientId);
    if (!patient || !findPatientAccount(patient.email)) {
      throw new Error("This patient has no registered account to receive documents.");
    }

    return updateRecord(key, id, { status: "issued", issuedAt: new Date().toISOString() });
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
    /* portal requests may come from a patient not yet in the directory */
    if (!data || (!data.patientId && !data.patientName)) {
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

  /* One-time automatic reset whenever the baseline version changes
     (also covers the very first launch). */
  if (load(KEYS.version, null) !== BASELINE_VERSION) {
    resetDemo();
  }

  window.TD = {
    KEYS: KEYS,
    TIME_SLOTS: TIME_SLOTS,
    MONTHS: MONTHS,
    CONSULTATION_FEE: CONSULTATION_FEE,
    BASELINE_VERSION: BASELINE_VERSION,
    resetDemo: resetDemo,
    load: load, save: save,
    toIso: toIso, todayIso: todayIso, parseDate: parseDate, addDays: addDays,
    formatDate: formatDate, formatLongDate: formatLongDate, formatDateTime: formatDateTime,
    formatPeso: formatPeso, timeAgo: timeAgo, timeToMinutes: timeToMinutes,
    formatSignedPeso: formatSignedPeso,
    billTotal: billTotal, amountPaid: amountPaid,
    inPayments: inPayments, paymentsUrl: paymentsUrl,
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

    // Patient log in
    DEMO_PASSWORD: DEMO_PASSWORD,
    getPatientAccounts: getPatientAccounts,
    findPatientAccount: findPatientAccount,
    savePatientAccount: savePatientAccount,
    startPatientSession: startPatientSession,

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


    getPrescriptions: getPrescriptions,
    savePrescription: savePrescription,
    deletePrescription: deletePrescription,

    getCertificates: getCertificates,
    saveCertificate: saveCertificate,
    deleteCertificate: deleteCertificate,

    getTreatmentPlans: getTreatmentPlans,
    saveTreatmentPlan: saveTreatmentPlan,

    getTreatmentRecords: getTreatmentRecords,
    saveTreatmentRecord: saveTreatmentRecord,

    getPatientFiles: getPatientFiles,
    savePatientFile: savePatientFile,
    deletePatientFile: deletePatientFile,

    isIssued: isIssued,
    issueDocument: issueDocument,

    getPatientRequests: getPatientRequests,
    getPatientRequest: getPatientRequest,
    savePatientRequest: savePatientRequest,
    deletePatientRequest: deletePatientRequest
  };
})();