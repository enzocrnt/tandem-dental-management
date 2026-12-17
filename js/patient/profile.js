/* =====================================
   TanDEM - PATIENT PROFILE (P9)
   Shows and edits the patient's details in localStorage.

   Storage keys:
   - tandemPatient       -> { name, email, phone }
   - tandemAppointments  -> used for the appointment counts
                            (this patient's own appointments only)
===================================== */

(function () {
  "use strict";

  var KEYS = {
    patient: "tandemPatient",
    appointments: "tandemAppointments",
  };

  var DEFAULT_PATIENT = {
    name: "Patricia Reyes",
    email: "patricia.reyes@email.com",
    phone: "0917 123 4567",
  };

  var patient = null;

  /* ---------- storage helpers ---------- */

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }
  }

  /* ---------- helpers ---------- */

  function el(id) {
    return document.getElementById(id);
  }

  function initials(name) {
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(function (part) {
        return part.charAt(0).toUpperCase();
      })
      .join("");
  }

  function parseDate(isoDate) {
    var parts = isoDate.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function setInvalid(groupId, invalid) {
    el(groupId).classList.toggle("invalid", invalid);
  }

  function showToast(message) {
    var toast = el("toast");
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(function () {
      toast.classList.remove("show");
    }, 2600);
  }

  /* ---------- rendering ---------- */

  function renderPatient() {
    el("headerName").textContent = patient.name;
    el("headerAvatar").textContent = initials(patient.name);

    el("profileAvatar").textContent = initials(patient.name);
    el("profileName").textContent = patient.name;
    el("profileEmail").textContent = patient.email;
    el("profilePhone").textContent = patient.phone;
  }

  function fillForm() {
    el("fullName").value = patient.name;
    el("email").value = patient.email;
    el("phone").value = patient.phone;
  }

  function renderStats() {
    /* only this patient's own appointments are counted */
    var appointments = load(KEYS.appointments, []).filter(function (a) {
      return !a.patientName || a.patientName === patient.name;
    });

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var upcoming = appointments.filter(function (a) {
      return (
        parseDate(a.date) >= today &&
        a.status !== "completed" &&
        a.status !== "cancelled"
      );
    }).length;

    var completed = appointments.filter(function (a) {
      return a.status === "completed";
    }).length;

    el("statUpcoming").textContent = upcoming;
    el("statCompleted").textContent = completed;
    el("statTotal").textContent = appointments.length;
  }

  /* ---------- edit mode ---------- */

  function setEditing(editing) {
    el("fullName").readOnly = !editing;
    el("phone").readOnly = !editing;

    el("formActions").classList.toggle("hidden", !editing);
    el("editBtn").classList.toggle("hidden", editing);

    if (editing) el("fullName").focus();
  }

  /* ---------- validation ---------- */

  function validateName() {
    var value = el("fullName").value.trim();

    if (value.length < 2) {
      el("nameError").textContent = "Please enter your full name.";
      setInvalid("nameGroup", true);
      return false;
    }

    if (!/^[A-Za-zÀ-ÿ.'\- ]+$/.test(value)) {
      el("nameError").textContent =
        "Names can only contain letters, spaces, periods, hyphens and apostrophes.";
      setInvalid("nameGroup", true);
      return false;
    }

    setInvalid("nameGroup", false);
    return true;
  }

  function validatePhone() {
    var value = el("phone").value.replace(/[\s-]/g, "");

    if (!value) {
      el("phoneError").textContent = "Please enter your mobile number.";
      setInvalid("phoneGroup", true);
      return false;
    }

    if (!/^(09\d{9}|\+639\d{9})$/.test(value)) {
      el("phoneError").textContent =
        "Use a valid PH mobile number, e.g. 0917 123 4567 or +63 917 123 4567.";
      setInvalid("phoneGroup", true);
      return false;
    }

    setInvalid("phoneGroup", false);
    return true;
  }

  /* ---------- actions ---------- */

  function handleSave(event) {
    event.preventDefault();

    var nameOk = validateName();
    var phoneOk = validatePhone();

    if (!nameOk || !phoneOk) {
      var firstError = document.querySelector(".form-group.invalid");
      if (firstError) {
        firstError.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    patient.name = el("fullName").value.trim().replace(/\s+/g, " ");
    patient.phone = el("phone").value.trim();

    save(KEYS.patient, patient);

    fillForm();
    renderPatient();
    renderStats();
    setEditing(false);
    showToast("Profile updated.");
  }

  function handleCancel() {
    fillForm();
    setInvalid("nameGroup", false);
    setInvalid("phoneGroup", false);
    setEditing(false);
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    patient = load(KEYS.patient, null);

    if (!patient) {
      patient = DEFAULT_PATIENT;
      save(KEYS.patient, patient);
    }

    fillForm();
    renderPatient();
    renderStats();

    el("editBtn").addEventListener("click", function () {
      setEditing(true);
    });

    el("cancelBtn").addEventListener("click", handleCancel);
    el("profileForm").addEventListener("submit", handleSave);

    /* live re-validation once a field has been flagged */
    el("fullName").addEventListener("input", function () {
      if (el("nameGroup").classList.contains("invalid")) validateName();
    });

    el("phone").addEventListener("input", function () {
      if (el("phoneGroup").classList.contains("invalid")) validatePhone();
    });
  });
})();