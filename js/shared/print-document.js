/* =====================================
   TanDEM - PRINT A CLINIC DOCUMENT (window.TDPrint)
   One letterhead for prescriptions and certificates, used by the
   owner patient profile and by the patient's approved document
   requests. Styles: #printArea in css/patient-profile.css.
   Load after clinic-settings.js and storage.js.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;

  /* assets folder, worked out from where this script was loaded */
  var me = document.currentScript ? document.currentScript.src : "";
  var ASSETS = me.replace(/js\/shared\/print-document\.js.*$/, "assets/images/");

  function certificateProcedures(c) {
    return c.procedures || [c.procedure1, c.procedure2, c.procedure3].filter(Boolean);
  }

  function print(title, body, date) {
    var clinic = window.TDClinic.get();
    var doctor = clinic.doctorFullName;
    var area = document.getElementById("printArea") || document.body.appendChild(document.createElement("div"));
    area.id = "printArea";
    area.innerHTML =
      '<header><img alt="" src="' + ASSETS + 'clinic-logo.png"><h2>' + esc(clinic.clinicName) + "</h2></header>" +
      '<div class="doctor">' + esc(doctor) + "<br>Doctor of Dental Medicine</div><h3>" + title + "</h3>" + body +
      "<p>Acknowledged and signed on <b><u>" + esc(TD.formatDate(date)) + "</u></b>.</p>" +
      '<div class="sign">' + esc(doctor) + "<br>License No.: #" + esc(clinic.license) + "</div>" +
      "<footer>Address: " + esc(clinic.address) + "<br>Contact No.: " + esc(clinic.phone) + " Email: " + esc(clinic.email) + "</footer>";
    var img = area.querySelector("img");
    img.onload = function () { window.print(); };
    img.onerror = function () {
      img.onerror = function () { window.print(); };
      img.src = ASSETS + "logo.png";
    };
  }

  function prescription(patientName, r) {
    print(
      "PRESCRIPTION",
      "<p>Patient: <b><u>" + esc(patientName) + "</u></b></p>" +
      "<p>℞ " + esc([r.medication, r.strength].filter(Boolean).join(" ")) + "</p>" +
      "<p>Quantity: " + esc(r.quantity || "") + "</p><p>" + esc(r.directions || "") + "</p>",
      r.date
    );
  }

  function certificate(patientName, c) {
    print(
      "MEDICAL CERTIFICATE",
      "<p>This is to certify that <b><u>" + esc(patientName) + "</u></b> has undergone the following dental procedures:</p><ol>" +
      certificateProcedures(c).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") +
      "</ol><p><b>Remarks:</b></p><p>" + esc(c.remarks || "") + "</p>",
      c.date
    );
  }

  /* an approved request for any other document */
  function requestSlip(patientName, request, label) {
    print(
      "DOCUMENT REQUEST",
      "<p>Patient: <b><u>" + esc(patientName) + "</u></b></p>" +
      "<p>Document: " + esc(label) + "</p>" +
      "<p>Details: " + esc(request.details || "") + "</p>" +
      "<p>This request has been approved by the clinic.</p>",
      (request.updatedAt || request.createdAt || new Date().toISOString()).slice(0, 10)
    );
  }

  window.TDPrint = {
    certificateProcedures: certificateProcedures,
    prescription: prescription,
    certificate: certificate,
    requestSlip: requestSlip
  };
})();
