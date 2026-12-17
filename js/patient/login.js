/* =====================================
   TanDEM - PATIENT LOGIN
   Launching the patient side (this page) resets the app to its
   base form: no active booking, no requests, no notifications.
   Past appointments stay as reference logs. Opening this page
   also logs the patient out.
   The reset itself lives in storage.js -> TD.resetDemo().

   Front-end mockup only: accounts live in tandemPatientAccounts
   (storage.js). Every patient page checks tandemPatientSession in
   patient-layout.js and sends you here without it.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var REMEMBER_KEY = "tandemRememberEmail";

  if (TD && typeof TD.resetDemo === "function") {
    TD.resetDemo();
  }

  function el(id) {
    return document.getElementById(id);
  }

  function showAlert(message) {
    el("formAlert").textContent = message;
    el("formAlert").classList.remove("hidden");
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* remembered email */
    var remembered = TD.load(REMEMBER_KEY, "");
    if (remembered) {
      el("email").value = remembered;
      el("remember").checked = true;
    }

    /* show / hide password */
    document.querySelectorAll("[data-toggle-password]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = el(button.getAttribute("data-toggle-password"));
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.textContent = show ? "Hide" : "Show";
        button.setAttribute("aria-pressed", show ? "true" : "false");
      });
    });

    el("loginForm").addEventListener("submit", function (event) {
      event.preventDefault();

      var email = el("email").value.trim().toLowerCase();
      var password = el("password").value;

      TD.setInvalid("emailGroup", !email);
      TD.setInvalid("passwordGroup", !password);
      el("formAlert").classList.add("hidden");
      if (!email || !password) return;

      var account = TD.findPatientAccount(email);
      if (!account || account.password !== password) {
        showAlert("That email and password don't match an account.");
        return;
      }

      if (!account.verified) {
        /* registered but never entered the code: finish verification first */
        TD.save("tandemPendingEmail", { email: account.email, purpose: "register" });
        window.location.href = "otp-verification.html";
        return;
      }

      if (el("remember").checked) TD.save(REMEMBER_KEY, account.email);
      else localStorage.removeItem(REMEMBER_KEY);

      TD.startPatientSession(account);
      window.location.href = "dashboard.html";
    });
  });
})();
