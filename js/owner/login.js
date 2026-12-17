/* =====================================
   TanDEM - OWNER LOGIN
   Front-end mockup only: checks the demo owner account and
   stores tandemOwnerSession. Every owner page checks that
   session in owner-layout.js and sends you here without it.
   Swap this for real authentication once there is a backend.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  /* demo account for the mockup (not a real credential) */
  var DEMO_OWNER = { email: "owner@tandem.test", password: "tandem123" };

  function el(id) {
    return document.getElementById(id);
  }

  /* only allow going back to an owner page */
  function nextPage() {
    var next = new URLSearchParams(window.location.search).get("next") || "";
    return /^[a-z0-9\-\/]+\.html$/i.test(next) && next !== "login.html" ? next : "dashboard.html";
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (TD.load(TD.KEYS.ownerSession, null)) {
      window.location.replace(nextPage());
      return;
    }

    el("togglePassword").addEventListener("click", function () {
      var input = el("password");
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      this.textContent = show ? "Hide" : "Show";
      this.setAttribute("aria-pressed", show ? "true" : "false");
    });

    el("ownerLoginForm").addEventListener("submit", function (event) {
      event.preventDefault();

      var email = el("email").value.trim().toLowerCase();
      var password = el("password").value;

      TD.setInvalid("emailGroup", !email);
      TD.setInvalid("passwordGroup", !password);
      el("formAlert").classList.add("hidden");
      if (!email || !password) return;

      if (email !== DEMO_OWNER.email || password !== DEMO_OWNER.password) {
        el("formAlert").textContent = "That email and password don't match a clinic account.";
        el("formAlert").classList.remove("hidden");
        return;
      }

      TD.save(TD.KEYS.ownerSession, { email: email, at: new Date().toISOString() });
      window.location.href = nextPage();
    });
  });
})();
