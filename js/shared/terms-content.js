/* =====================================
   TanDEM - TERMS AND PRIVACY TEXT
   One copy of the text, used by terms-privacy.html (before log in,
   linked from Create an Account) and terms.html (sidebar page).
   Fills every <ul data-terms="terms"> and <ul data-terms="privacy">.
   Load after clinic-settings.js.
===================================== */

(function () {
  "use strict";

  var s = window.TDClinic ? window.TDClinic.get() : { fee: 800, phone: "the clinic" };
  var fee = window.TDClinic ? window.TDClinic.peso(s.fee) : "₱800.00";

  var TEXT = {
    terms: [
      "Online bookings are confirmed only after the consultation fee of " + fee + " is paid and verified by the clinic.",
      "The consultation fee is counted toward your bill. Procedures are paid at the clinic after your visit. Prices shown online are starting prices.",
      "You can have one active appointment at a time.",
      "Bookings must be made at least two days ahead. Reschedule requests must be sent at least two days before your appointment, so not on the day before or the day itself.",
      "You can cancel your appointment anytime."
    ],
    privacy: [
      "We collect your name, contact details, medical history and dental records only to provide your dental care.",
      "Your information is seen only by the clinic and is handled under the Data Privacy Act of 2012 (Republic Act No. 10173).",
      "You can ask the clinic for a copy of your records through Document Requests in your profile.",
      "For questions, contact the clinic at " + s.phone + "."
    ]
  };

  function fill() {
    document.querySelectorAll("[data-terms]").forEach(function (list) {
      var items = TEXT[list.getAttribute("data-terms")] || [];
      list.innerHTML = "";
      items.forEach(function (text) {
        var li = document.createElement("li");
        li.textContent = text;
        list.appendChild(li);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", fill);
})();
