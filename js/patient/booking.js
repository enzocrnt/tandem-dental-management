/* =====================================
   TanDEM - BOOK APPOINTMENT (P6)
   Saves the new booking to localStorage and sends the patient
   straight to the payment page (payment is required right away).

   Rules:
   - Only one active appointment at a time. An appointment is
     "active" until it is completed, missed or cancelled.
   - Closed dates and closed hours set by the owner
     (tandemBlockedDates) can't be booked.
===================================== */

(function () {
  "use strict";

  var KEYS = {
    patient: "tandemPatient",
    appointments: "tandemAppointments",
    selected: "tandemSelectedAppointment",
    blocked: "tandemBlockedDates",
    procedures: "tandemProcedures",
  };

  var CLINIC = window.TDClinic ? window.TDClinic.get() : null;
  var CONSULTATION_FEE = CLINIC ? CLINIC.fee : 800;

  var TIME_SLOTS = CLINIC ? window.TDClinic.sortSlots(CLINIC.slots) : [
    "09:00 AM",
    "10:00 AM",
    "11:00 AM",
    "01:00 PM",
    "02:00 PM",
    "03:00 PM",
    "04:00 PM",
  ];

  var selectedTime = "";

  /* ---------- storage helpers ---------- */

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

  /* ---------- date helpers ---------- */

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function toIso(date) {
    return (
      date.getFullYear() +
      "-" +
      pad(date.getMonth() + 1) +
      "-" +
      pad(date.getDate())
    );
  }

  function parseDate(isoDate) {
    var parts = isoDate.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function formatLongDate(isoDate) {
    return parseDate(isoDate).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function initials(name) {
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(function (part) {
        return part.charAt(0).toUpperCase();
      })
      .join("");
  }

  /* ---------- closed dates + hours (set by the owner) ---------- */

  function blockedEntry(isoDate) {
    return (
      load(KEYS.blocked, []).filter(function (b) {
        return b.date === isoDate;
      })[0] || null
    );
  }

  /* reason when the whole day is closed, otherwise "" */
  function closedDayReason(isoDate) {
    var entry = blockedEntry(isoDate);
    if (entry && (!entry.times || !entry.times.length)) {
      return entry.reason || "Clinic closed";
    }
    return "";
  }

  /* closed hours on a partly closed day */
  function closedTimes(isoDate) {
    var entry = blockedEntry(isoDate);
    return entry && entry.times && entry.times.length ? entry.times : [];
  }

  /* ---------- DOM refs ---------- */

  var form, dateInput, slotsBox, timeHint;
  var sumProcedure, sumDate, sumTime;

  /* ---------- procedures (from the owner's Services page) ---------- */

  var PROC_ICONS = [
    ["icon-blue", "☺"],
    ["icon-green", "✦"],
    ["icon-orange", "◆"],
    ["icon-red", "✚"],
  ];

  function escapeText(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function formatPeso(amount) {
    return "₱" + Number(amount || 0).toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  /* starting price shown on each card, so patients have an idea of the cost.
     The consultation itself is covered by the consultation fee paid online. */
  function priceText(p) {
    if (String(p.name || "").toLowerCase().indexOf("consultation") !== -1) {
      return "Covered by the consultation fee";
    }
    return Number(p.price) > 0 ? "Starts at " + formatPeso(p.price) : "";
  }

  /* Rebuilds the procedure cards from the owner's active services.
     If the owner list was never saved, the cards in the HTML stay. */
  function renderProcedures() {
    var list = window.TD ? window.TD.getProcedures() : load(KEYS.procedures, null);
    if (!Array.isArray(list)) return;

    var grid = document.querySelector("#procedureGroup .option-grid");
    if (!grid) return;

    var active = list.filter(function (p) { return p.active; });

    if (!active.length) {
      grid.innerHTML =
        '<p class="text-muted">No procedures are open for online booking right now. Please call the clinic.</p>';
      return;
    }

    grid.innerHTML = active.map(function (p, i) {
      var ic = PROC_ICONS[i % PROC_ICONS.length];
      var meta = p.description || "";
      return (
        '<label class="option-card">' +
        '<input type="checkbox" name="procedure" value="' + escapeText(p.name) + '" />' +
        '<div class="option-card-body">' +
        '<div class="icon-box ' + ic[0] + '">' + ic[1] + "</div>" +
        '<div><div class="option-title">' + escapeText(p.name) + "</div>" +
        '<div class="option-desc">' + escapeText(meta) + "</div>" +
        (priceText(p) ? '<div class="option-price">' + escapeText(priceText(p)) + "</div>" : "") +
        "</div>" +
        "</div></label>"
      );
    }).join("");
  }

  function getProcedureList() {
    return Array.prototype.map.call(
      document.querySelectorAll('input[name="procedure"]:checked'),
      function (input) {
        return input.value;
      },
    );
  }

  /* joined string keeps the dashboard and owner pages working */
  function getProcedure() {
    return getProcedureList().join(", ");
  }

  /* ---------- summary ---------- */

  function updateSummary() {
    sumProcedure.textContent = getProcedure() || "—";
    sumDate.textContent = dateInput.value
      ? formatLongDate(dateInput.value)
      : "—";
    sumTime.textContent = selectedTime || "—";
  }

  /* ---------- validation ---------- */

  function setInvalid(groupId, invalid) {
    var group = document.getElementById(groupId);
    if (group) group.classList.toggle("invalid", invalid);
  }

  function validateDate() {
    var errorBox = document.getElementById("dateError");

    if (!dateInput.value) {
      errorBox.textContent = "Please choose a date.";
      setInvalid("dateGroup", true);
      return false;
    }

    var chosen = parseDate(dateInput.value);

    if (dateInput.value < dateInput.min) {
      errorBox.textContent =
        "Next-day booking is unavailable. Please pick a later date.";
      setInvalid("dateGroup", true);
      return false;
    }

    if (chosen.getDay() === 0) {
      errorBox.textContent =
        "The clinic is closed on Sundays. Please pick another day.";
      setInvalid("dateGroup", true);
      return false;
    }

    var closedReason = closedDayReason(dateInput.value);

    if (closedReason) {
      errorBox.textContent =
        "The clinic is closed on that date (" +
        closedReason +
        "). Please pick another day.";
      setInvalid("dateGroup", true);
      return false;
    }

    setInvalid("dateGroup", false);
    return true;
  }

  /* ---------- time slots ---------- */

  function takenTimes(isoDate) {
    var appointments = load(KEYS.appointments, []);
    return appointments
      .filter(function (a) {
        return a.date === isoDate && a.status !== "cancelled";
      })
      .map(function (a) {
        return a.time;
      });
  }

  function renderSlots() {
    slotsBox.innerHTML = "";
    selectedTime = "";
    setInvalid("timeGroup", false);

    var validDate =
      dateInput.value && parseDate(dateInput.value).getDay() !== 0;

    if (!validDate) {
      timeHint.textContent = "Select a date to see available times.";
      updateSummary();
      return;
    }

    var taken = takenTimes(dateInput.value);
    var closed = closedTimes(dateInput.value);
    var availableCount = 0;

    TIME_SLOTS.forEach(function (time) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "time-slot";
      button.textContent = time;
      button.setAttribute("data-time", time);

      if (taken.indexOf(time) !== -1) {
        button.disabled = true;
        button.title = "Already booked";
      } else if (closed.indexOf(time) !== -1) {
        button.disabled = true;
        button.title = "The clinic is closed at this hour";
      } else {
        availableCount++;
        button.addEventListener("click", function () {
          selectedTime = time;
          slotsBox.querySelectorAll(".time-slot").forEach(function (slot) {
            slot.classList.toggle("selected", slot === button);
          });
          setInvalid("timeGroup", false);
          updateSummary();
        });
      }

      slotsBox.appendChild(button);
    });

    timeHint.textContent = availableCount
      ? availableCount +
        " slot" +
        (availableCount === 1 ? "" : "s") +
        " available."
      : "No slots available on this date. Please choose another day.";

    updateSummary();
  }

  /* ---------- one active appointment rule ----------
     An appointment is active until it is completed, missed or
     cancelled, even if its date has already passed. */

  function findActiveAppointment() {
    var patient = load(KEYS.patient, null);

    return load(KEYS.appointments, []).filter(function (a) {
      var isMine = !a.patientName || !patient || a.patientName === patient.name;

      return isMine && (a.status === "pending" || a.status === "confirmed");
    })[0];
  }

  /* ---------- booking ---------- */

  function nextAppointmentId(appointments) {
    var highest = 100;

    appointments.forEach(function (a) {
      var number = parseInt(String(a.id).split("-").pop(), 10);
      if (!isNaN(number) && number > highest) highest = number;
    });

    return "TD-" + new Date().getFullYear() + "-" + (highest + 1);
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (findActiveAppointment()) {
      document
        .getElementById("activeNotice")
        .scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    var procedure = getProcedure();
    var dateOk = validateDate();
    var timeOk = Boolean(selectedTime);

    setInvalid("procedureGroup", !procedure);
    setInvalid("timeGroup", dateOk && !timeOk);

    if (!procedure || !dateOk || !timeOk) {
      var firstError = document.querySelector(".form-group.invalid");
      if (firstError) {
        firstError.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    openConfirm();
  }

  /* ---------- confirm popup ---------- */

  function openConfirm() {
    document.getElementById("cmProcedure").textContent = getProcedure();
    document.getElementById("cmDate").textContent = formatLongDate(
      dateInput.value,
    );
    document.getElementById("cmTime").textContent = selectedTime;

    document.getElementById("confirmModal").classList.add("show");
  }

  function closeConfirm() {
    document.getElementById("confirmModal").classList.remove("show");
  }

  function createBooking() {
    /* safety net: re-check the one-active-booking rule right before saving */
    if (findActiveAppointment()) {
      closeConfirm();
      document
        .getElementById("activeNotice")
        .scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    var button = document.getElementById("confirmSubmit");
    button.disabled = true;
    button.textContent = "Taking you to payment…";

    var appointments = load(KEYS.appointments, []);
    var notes = document.getElementById("notes").value.trim();

    /* who booked: the owner pages and the patient directory match on these */
    var patient = load(KEYS.patient, {}) || {};
    var record = window.TD
      ? window.TD.getPatients().filter(function (p) {
          return String(p.name || "").toLowerCase() === String(patient.name || "").toLowerCase();
        })[0]
      : null;

    var appointment = {
      id: nextAppointmentId(appointments),
      patientName: patient.name || "",
      patientId: record ? record.id : "",
      procedure: getProcedure(),
      procedures: getProcedureList(),
      date: dateInput.value,
      time: selectedTime,
      notes: notes,
      status: "pending",
      paymentStatus: "unpaid",
      fee: CONSULTATION_FEE,
      createdAt: new Date().toISOString(),
    };

    appointments.push(appointment);
    save(KEYS.appointments, appointments);
    save(KEYS.selected, appointment.id);

    /* payment is required right away: skip the dashboard entirely */
    window.location.href = "payment.html";
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    form = document.getElementById("bookingForm");
    dateInput = document.getElementById("appointmentDate");
    slotsBox = document.getElementById("timeSlots");
    timeHint = document.getElementById("timeHint");
    sumProcedure = document.getElementById("sumProcedure");
    sumDate = document.getElementById("sumDate");
    sumTime = document.getElementById("sumTime");

    /* header */
    var patient = load(KEYS.patient, null);
    if (patient) {
      document.getElementById("headerName").textContent = patient.name;
      document.getElementById("headerAvatar").textContent = initials(
        patient.name,
      );
    }

    /* one active appointment rule */
    var active = findActiveAppointment();

    if (active) {
      document.getElementById("activeNoticeText").textContent =
        formatLongDate(active.date) + " · " + active.time;
      document.getElementById("activeNotice").classList.remove("hidden");
      document.getElementById("submitBtn").disabled = true;

      document
        .getElementById("activeNoticeLink")
        .addEventListener("click", function (event) {
          event.preventDefault();
          save(KEYS.selected, active.id);
          window.location.href = "appointment-details.html";
        });
    }

    /* earliest bookable date = 2 days from now (next-day booking is unavailable) */
    var earliest = new Date();
    earliest.setDate(earliest.getDate() + 2);
    dateInput.min = toIso(earliest);

    renderProcedures();

    /* events */
    document
      .querySelectorAll('input[name="procedure"]')
      .forEach(function (radio) {
        radio.addEventListener("change", function () {
          setInvalid("procedureGroup", false);
          updateSummary();
        });
      });

    dateInput.addEventListener("change", function () {
      if (validateDate()) {
        renderSlots();
      } else {
        slotsBox.innerHTML = "";
        selectedTime = "";
        timeHint.textContent = "Select a date to see available times.";
        updateSummary();
      }
    });

    form.addEventListener("submit", handleSubmit);

    /* confirm modal */
    var modal = document.getElementById("confirmModal");

    document
      .getElementById("confirmBack")
      .addEventListener("click", closeConfirm);

    document
      .getElementById("confirmSubmit")
      .addEventListener("click", createBooking);

    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeConfirm();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeConfirm();
    });

    updateSummary();
  });
})();