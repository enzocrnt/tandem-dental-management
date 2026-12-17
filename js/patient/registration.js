/* =====================================
   TanDEM - PATIENT REGISTRATION
   Front-end mockup only: saves the new account in
   tandemPatientAccounts (storage.js) as not verified yet,
   then sends the patient to the OTP page to verify the email.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  function el(id) {
    return document.getElementById(id);
  }

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  /* Philippine mobile number: 09XXXXXXXXX, spaces allowed */
  var MOBILE = /^09\d{9}$/;

  document.addEventListener("DOMContentLoaded", function () {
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

    el("registerForm").addEventListener("submit", function (event) {
      event.preventDefault();
      el("formAlert").classList.add("hidden");

      var first = el("firstName").value.trim().replace(/\s+/g, " ");
      var last = el("lastName").value.trim().replace(/\s+/g, " ");
      var email = el("email").value.trim().toLowerCase();
      var phone = el("contactNumber").value.replace(/\s+/g, "");
      var password = el("password").value;
      var confirm = el("confirmPassword").value;

      var emailMsg = !email
        ? "Please enter your email address."
        : !EMAIL.test(email)
          ? "Please enter a valid email address."
          : TD.findPatientAccount(email)
            ? "An account with this email already exists."
            : "";
      var phoneMsg = !phone
        ? "Please enter your contact number."
        : !MOBILE.test(phone)
          ? "Use an 11-digit mobile number starting with 09."
          : "";
      var passwordMsg = !password
        ? "Please enter a password."
        : password.length < 8
          ? "Use at least 8 characters."
          : "";
      var confirmBad = !confirm || confirm !== password;

      TD.setInvalid("firstNameGroup", !first);
      TD.setInvalid("lastNameGroup", !last);
      TD.setInvalid("emailGroup", Boolean(emailMsg), emailMsg);
      TD.setInvalid("contactGroup", Boolean(phoneMsg), phoneMsg);
      TD.setInvalid("passwordGroup", Boolean(passwordMsg), passwordMsg);
      TD.setInvalid("confirmPasswordGroup", confirmBad);
      TD.setInvalid("termsGroup", !el("terms").checked);

      var firstError = document.querySelector(".form-group.invalid");
      if (firstError) {
        firstError.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      TD.savePatientAccount({
        name: first + " " + last,
        email: email,
        phone: phone.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3"),
        password: password,
        verified: false,
      });

      TD.save("tandemPendingEmail", { email: email, purpose: "register" });
      window.location.href = "otp-verification.html";
    });
  });
})();
