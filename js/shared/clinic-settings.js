/* =====================================
   TanDEM - CLINIC SETTINGS (window.TDClinic)
   One place for the details the owner edits on
   Clinic > Settings. Stored in tandemClinicSettings.
   Load this before storage.js (owner) or the page
   script (patient).

   Any element with data-clinic="key" is filled in on load:
   fee, hours, hoursShort, doctor, clinicName, address, phone, email
===================================== */

(function () {
  "use strict";

  var KEY = "tandemClinicSettings";

  var DEFAULTS = {
    clinicName: "M.B. Tan Dental Clinic",
    doctorName: "Dr. Michelle Tan",
    doctorFullName: "Michelle Lorraine B. Tan",
    license: "053002",
    address: "1013 Estrada Street Malate Manila",
    phone: "+639171633061",
    email: "michloleng@gmail.com",
    fee: 800,
    slots: ["09:00 AM", "10:00 AM", "11:00 AM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM"]
  };

  /* every slot the settings page can offer, 7 AM to 7 PM */
  var ALL_SLOTS = [
    "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
    "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM"
  ];

  function get() {
    var saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      saved = {};
    }
    var s = Object.assign({}, DEFAULTS, saved);
    if (!Array.isArray(s.slots) || !s.slots.length) s.slots = DEFAULTS.slots.slice();
    s.fee = Number(s.fee) || DEFAULTS.fee;
    return s;
  }

  function save(settings) {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }
  }

  function minutes(time) {
    var m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time || "");
    if (!m) return 0;
    var h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === "PM") h += 12;
    return h * 60 + Number(m[2]);
  }

  function label(totalMinutes) {
    var h = Math.floor(totalMinutes / 60), m = totalMinutes % 60;
    var suffix = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 || 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
  }

  function sortSlots(slots) {
    return slots.slice().sort(function (a, b) { return minutes(a) - minutes(b); });
  }

  /* "9:00 AM – 5:00 PM": first slot to one hour after the last */
  function hoursRange(settings) {
    var slots = sortSlots((settings || get()).slots);
    return label(minutes(slots[0])) + " – " + label(minutes(slots[slots.length - 1]) + 60);
  }

  function peso(amount) {
    return "₱" + Number(amount).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fill(root) {
    var s = get();
    var text = {
      fee: peso(s.fee),
      hours: "Monday to Saturday, " + hoursRange(s),
      doctor: s.doctorName,
      clinicName: s.clinicName,
      address: s.address,
      phone: s.phone,
      email: s.email
    };

    (root || document).querySelectorAll("[data-clinic]").forEach(function (node) {
      var key = node.getAttribute("data-clinic");
      if (key === "hoursShort") {
        node.textContent = "";
        node.appendChild(document.createTextNode("Mon – Sat"));
        node.appendChild(document.createElement("br"));
        node.appendChild(document.createTextNode(hoursRange(s)));
      } else if (text[key] != null) {
        node.textContent = text[key];
      }
    });
  }

  window.TDClinic = {
    KEY: KEY,
    DEFAULTS: DEFAULTS,
    ALL_SLOTS: ALL_SLOTS,
    get: get,
    save: save,
    sortSlots: sortSlots,
    hoursRange: hoursRange,
    peso: peso,
    fill: fill
  };

  document.addEventListener("DOMContentLoaded", function () { fill(); });
})();
