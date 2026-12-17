/* =====================================
   TanDEM - PATIENT NAME IN THE SIDEBAR
   For simple pages that have no script of their own
   (Clinic Info, Terms of Service).
===================================== */

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var patient = window.TD ? window.TD.load(window.TD.KEYS.patient, null) : null;
    if (!patient) return;
    var name = document.getElementById("headerName");
    var avatar = document.getElementById("headerAvatar");
    if (name) name.textContent = patient.name;
    if (avatar) avatar.textContent = window.TD.initials(patient.name);
  });
})();
