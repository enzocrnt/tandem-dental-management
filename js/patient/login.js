/* =====================================
   TanDEM - PATIENT LOGIN
   Launching the patient side (this page) resets the app to its
   base form: no active booking, no requests, no notifications.
   Past appointments stay as reference logs.
   The reset itself lives in storage.js -> TD.resetDemo().
===================================== */

(function () {
  "use strict";

  if (window.TD && typeof window.TD.resetDemo === "function") {
    window.TD.resetDemo();
  }
})();