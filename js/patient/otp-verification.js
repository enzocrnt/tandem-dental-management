/* =====================================
   TanDEM - OTP VERIFICATION
   Front-end mockup only: no email is really sent, so any
   six-digit code is accepted.

   tandemPendingEmail -> { email, purpose: "register" | "reset", verified }
   - register: marks the account verified, adds the patient to the
     clinic's patient directory, logs them in, opens the dashboard.
   - reset: marks the code as checked and goes back to
     forgot-password.html to set a new password.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var PENDING_KEY = "tandemPendingEmail";

  function el(id) {
    return document.getElementById(id);
  }

  function showAlert(cls, message) {
    el("formAlert").className = "alert " + cls;
    el("formAlert").textContent = message;
  }

  /* the clinic sees the new patient in its directory right away */
  function addToDirectory(account) {
    var exists = TD.getPatients().some(function (p) {
      return String(p.name || "").toLowerCase() === account.name.toLowerCase();
    });
    if (!exists) {
      TD.savePatient({ name: account.name, email: account.email, phone: account.phone });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var pending = TD.load(PENDING_KEY, null);
    var account = pending ? TD.findPatientAccount(pending.email) : null;

    if (!pending || !account) {
      window.location.replace("login.html");
      return;
    }

    el("otpEmail").textContent = account.email;

    el("otp").addEventListener("input", function () {
      this.value = this.value.replace(/\D/g, "").slice(0, 6);
    });

    el("resendOtp").addEventListener("click", function (event) {
      event.preventDefault();
      showAlert("alert-info", "A new code was sent to " + account.email + ".");
    });

    el("otpForm").addEventListener("submit", function (event) {
      event.preventDefault();

      var code = el("otp").value.trim();
      var ok = /^\d{6}$/.test(code);
      TD.setInvalid("otpGroup", !ok);
      if (!ok) return;

      if (pending.purpose === "reset") {
        TD.save(PENDING_KEY, { email: account.email, purpose: "reset", verified: true });
        window.location.href = "forgot-password.html";
        return;
      }

      account.verified = true;
      TD.savePatientAccount(account);
      addToDirectory(account);
      localStorage.removeItem(PENDING_KEY);
      TD.startPatientSession(account);
      window.location.href = "dashboard.html";
    });
  });
})();
