/* =====================================
   TanDEM - PAY CONSULTATION FEE (P8)
   Validates the payment form, marks the appointment
   "for-verification" in localStorage, then redirects
   to the payment feedback page. The clinic only sees
   the booking after this step.

   Adds to the appointment object (optional field):
   - payment: { method, proofName, submittedAt }
===================================== */

(function () {
  "use strict";

  var KEYS = {
    patient: "tandemPatient",
    appointments: "tandemAppointments",
    selected: "tandemSelectedAppointment",
    blocked: "tandemBlockedDates",
  };

  var MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
  var ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/pdf",
  ];

  var METHODS = {
    gcash: {
      label: "GCash",
      name: "Tan Dental Clinic",
      number: "0917 000 1234",
      note: "Scan the QR code or send to this number.",
    },
    maya: {
      label: "Maya",
      name: "Tan Dental Clinic",
      number: "0918 000 5678",
      note: "Scan the QR code or send to this number.",
    },
    bank: {
      label: "Bank Transfer",
      name: "Michelle Tan · Sample Bank",
      number: "0123 4567 8901",
      note: "Use your name as the transfer remarks.",
    },
  };

  var appointments = [];
  var appointment = null;
  var selectedFile = null;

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

  /* ---------- formatting helpers ---------- */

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

  function formatLongDate(isoDate) {
    return parseDate(isoDate).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatPeso(amount) {
    return (
      "₱" +
      Number(amount).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function formatFileSize(bytes) {
    if (bytes < 1024 * 1024) {
      return Math.max(1, Math.round(bytes / 1024)) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function setInvalid(groupId, invalid) {
    var group = el(groupId);
    if (group) group.classList.toggle("invalid", invalid);
  }

  /* the clinic may have closed this slot while it was unpaid
     (and therefore not visible to the clinic) */
  function isSlotClosed(appt) {
    return load(KEYS.blocked, []).some(function (b) {
      return (
        b.date === appt.date &&
        (!b.times || !b.times.length || b.times.indexOf(appt.time) !== -1)
      );
    });
  }

  /* ---------- payment method ---------- */

  function getMethod() {
    var checked = document.querySelector('input[name="method"]:checked');
    return checked ? checked.value : "";
  }

  function renderMethod() {
    var method = METHODS[getMethod()];
    if (!method) return;

    el("payTitle").textContent = method.label;
    el("payAccountName").textContent = method.name;
    el("payAccountNumber").textContent = method.number;
    el("payNote").textContent =
      method.note + " Send exactly " + formatPeso(appointment.fee) + ".";
  }

  /* ---------- proof upload ---------- */

  function showProofError(message) {
    el("proofError").textContent = message;
    setInvalid("proofGroup", true);
  }

  function clearFile() {
    selectedFile = null;
    el("proofInput").value = "";
    el("filePreview").classList.remove("show");
  }

  function acceptFile(file) {
    if (!file) return;

    if (ALLOWED_TYPES.indexOf(file.type) === -1) {
      clearFile();
      showProofError("Please upload a PNG, JPG, WEBP or PDF file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      clearFile();
      showProofError("That file is too large. The limit is 5 MB.");
      return;
    }

    selectedFile = file;
    el("fileName").textContent = file.name;
    el("fileSize").textContent = " · " + formatFileSize(file.size);
    el("filePreview").classList.add("show");
    setInvalid("proofGroup", false);
  }

  /* ---------- validation ---------- */

  function validateProof() {
    if (!selectedFile) {
      showProofError("Please upload your proof of payment.");
      return false;
    }

    setInvalid("proofGroup", false);
    return true;
  }

  /* ---------- submit ---------- */

  function handleSubmit(event) {
    event.preventDefault();

    var methodOk = Boolean(getMethod());
    setInvalid("methodGroup", !methodOk);

    var proofOk = validateProof();

    if (!methodOk || !proofOk) {
      var firstError = document.querySelector(".form-group.invalid");
      if (firstError) {
        firstError.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    var button = el("submitBtn");
    button.disabled = true;
    button.textContent = "Submitting…";

    appointment.paymentStatus = "for-verification";
    appointment.payment = {
      method: METHODS[getMethod()].label,
      proofName: selectedFile.name,
      submittedAt: new Date().toISOString(),
    };

    save(KEYS.appointments, appointments);
    save(KEYS.selected, appointment.id);

    /* short delay so the mockup feels like a real submit */
    setTimeout(function () {
      window.location.href = "payment-feedback.html";
    }, 700);
  }

  /* ---------- init ---------- */

  function showOnly(sectionId) {
    ["payView", "notFound", "unavailable"].forEach(function (id) {
      el(id).classList.toggle("hidden", id !== sectionId);
    });
  }

  function showUnavailable(message) {
    el("unavailableText").textContent = message;
    showOnly("unavailable");
  }

  document.addEventListener("DOMContentLoaded", function () {
    /* header */
    var patient = load(KEYS.patient, null);
    if (patient) {
      el("headerName").textContent = patient.name;
      el("headerAvatar").textContent = initials(patient.name);
    }

    /* find the appointment being paid for */
    var selectedId = load(KEYS.selected, null);
    appointments = load(KEYS.appointments, []);

    appointment = appointments.filter(function (a) {
      return a.id === selectedId;
    })[0];

    if (!appointment) {
      showOnly("notFound");
      return;
    }

    if (appointment.status === "cancelled") {
      showUnavailable("This appointment was cancelled, so no payment is needed.");
      return;
    }

    if (appointment.paymentStatus !== "unpaid") {
      showUnavailable(
        appointment.paymentStatus === "paid"
          ? "This appointment has already been paid."
          : "Your proof of payment is already with the clinic for verification.",
      );
      return;
    }

    if (isSlotClosed(appointment)) {
      showUnavailable(
        "The clinic has since closed this time slot. Please don't send payment. Cancel this appointment and book another time.",
      );
      return;
    }

    /* summary */
    el("sumId").textContent = appointment.id;
    el("sumProcedure").textContent = appointment.procedure;
    el("sumDate").textContent = formatLongDate(appointment.date);
    el("sumTime").textContent = appointment.time;
    el("sumFee").textContent = formatPeso(appointment.fee);
    el("consultationFee").textContent = formatPeso(appointment.fee);

    /* the clinic rejected the last proof: show why before they upload again */
    var rejected = appointment.payment && appointment.payment.rejectedReason;
    if (rejected) {
      el("rejectedNoticeText").textContent =
        "The clinic rejected your last proof of payment. Reason: " +
        String(rejected).replace(/\.+$/, "") +
        ". Please upload a new one.";
      el("rejectedNotice").classList.remove("hidden");
    }

    renderMethod();

    /* method change */
    document.querySelectorAll('input[name="method"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        setInvalid("methodGroup", false);
        renderMethod();
      });
    });

    /* upload: click / choose */
    el("proofInput").addEventListener("change", function (event) {
      acceptFile(event.target.files[0]);
    });

    /* upload: drag and drop */
    var box = el("uploadBox");

    ["dragenter", "dragover"].forEach(function (name) {
      box.addEventListener(name, function (event) {
        event.preventDefault();
        box.classList.add("dragover");
      });
    });

    ["dragleave", "drop"].forEach(function (name) {
      box.addEventListener(name, function (event) {
        event.preventDefault();
        box.classList.remove("dragover");
      });
    });

    box.addEventListener("drop", function (event) {
      var files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length) acceptFile(files[0]);
    });

    el("removeFile").addEventListener("click", clearFile);

    el("paymentForm").addEventListener("submit", handleSubmit);
  });
})();