/* =====================================
   TanDEM - OWNER CLINIC SETTINGS
   Edits tandemClinicSettings through window.TDClinic.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var C = window.TDClinic;
  var TEXT = ["clinicName", "doctorName", "doctorFullName", "license", "address", "phone", "email"];
  var REQUIRED = ["clinicName", "doctorName", "doctorFullName"];

  function el(id) {
    return document.getElementById(id);
  }

  function checkedSlots() {
    return Array.prototype.map.call(
      document.querySelectorAll('input[name="slot"]:checked'),
      function (input) { return input.value; }
    );
  }

  function updatePreview() {
    var slots = checkedSlots();
    el("hoursPreview").textContent = slots.length
      ? "Monday to Saturday, " + C.hoursRange({ slots: slots }) + " (" + slots.length + " slots)"
      : "No slots selected";
  }

  function fillForm(s) {
    TEXT.forEach(function (key) { el(key).value = s[key] || ""; });
    el("fee").value = s.fee;

    el("slotGrid").innerHTML = C.ALL_SLOTS.map(function (time) {
      var on = s.slots.indexOf(time) !== -1;
      return (
        '<label class="slot-option"><input type="checkbox" name="slot" value="' + time + '"' + (on ? " checked" : "") + ">" +
        "<span>" + time + "</span></label>"
      );
    }).join("");

    updatePreview();
  }

  function handleSubmit(event) {
    event.preventDefault();

    var next = C.get();
    var ok = true;

    TEXT.forEach(function (key) { next[key] = el(key).value.trim(); });

    REQUIRED.forEach(function (key) {
      var bad = !next[key];
      TD.setInvalid(key + "Group", bad);
      if (bad) ok = false;
    });

    var fee = Number(el("fee").value);
    TD.setInvalid("feeGroup", !(fee > 0));
    if (!(fee > 0)) ok = false;

    var slots = checkedSlots();
    TD.setInvalid("slotsGroup", !slots.length);
    if (!slots.length) ok = false;

    if (!ok) {
      TD.toast("Please fix the highlighted fields.");
      return;
    }

    next.fee = fee;
    next.slots = C.sortSlots(slots);
    C.save(next);
    C.fill();

    var name = document.querySelector(".owner-profile-name");
    if (name) name.textContent = next.doctorName;
    var avatar = document.querySelector(".owner-avatar");
    if (avatar) avatar.textContent = TD.initials(next.doctorName.replace(/^Dr\.?\s*/i, ""));

    TD.toast("Settings saved.");
  }

  document.addEventListener("DOMContentLoaded", function () {
    fillForm(C.get());

    el("slotGrid").addEventListener("change", updatePreview);
    el("settingsForm").addEventListener("submit", handleSubmit);

    el("resetBtn").addEventListener("click", function () {
      TD.dialog(
        { title: "Restore default settings?", text: "The form goes back to the original clinic details. Nothing is saved until you press Save Settings.", confirmLabel: "Restore" },
        function () { fillForm(Object.assign({}, C.DEFAULTS, { slots: C.DEFAULTS.slots.slice() })); }
      );
    });
  });
})();
