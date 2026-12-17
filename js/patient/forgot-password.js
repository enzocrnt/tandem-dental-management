/* =====================================
   TanDEM - FORGOT PASSWORD
   1. Patient enters their email -> OTP page (purpose "reset").
   2. Back here once the code is verified -> set a new password.
   Front-end mockup only: the password is saved in
   tandemPatientAccounts (storage.js).
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var PENDING_KEY = "tandemPendingEmail";

  function el(id) {
    return document.getElementById(id);
  }

  function show(stepId) {
    ["emailStep", "passwordStep", "doneStep"].forEach(function (id) {
      el(id).classList.toggle("hidden", id !== stepId);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var pending = TD.load(PENDING_KEY, null);
    var verified = pending && pending.purpose === "reset" && pending.verified;

    if (verified) {
      el("resetEmail").textContent = pending.email;
      show("passwordStep");
    }

    /* step 1: email */
    el("emailForm").addEventListener("submit", function (event) {
      event.preventDefault();
      el("emailAlert").classList.add("hidden");

      var email = el("email").value.trim().toLowerCase();
      TD.setInvalid("emailGroup", !email);
      if (!email) return;

      var account = TD.findPatientAccount(email);
      if (!account) {
        el("emailAlert").textContent = "We couldn't find an account with that email.";
        el("emailAlert").classList.remove("hidden");
        return;
      }

      TD.save(PENDING_KEY, { email: account.email, purpose: "reset" });
      window.location.href = "otp-verification.html";
    });

    /* step 2: new password */
    el("passwordForm").addEventListener("submit", function (event) {
      event.preventDefault();

      var password = el("password").value;
      var confirm = el("confirmPassword").value;
      var passwordOk = password.length >= 8;
      var confirmOk = confirm && confirm === password;

      TD.setInvalid("passwordGroup", !passwordOk);
      TD.setInvalid("confirmPasswordGroup", !confirmOk);
      if (!passwordOk || !confirmOk) return;

      var account = TD.findPatientAccount(pending.email);
      if (account) {
        account.password = password;
        TD.savePatientAccount(account);
      }

      localStorage.removeItem(PENDING_KEY);
      show("doneStep");
    });
  });
})();
