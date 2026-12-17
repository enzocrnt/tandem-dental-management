/* =====================================
   TanDEM - PATIENT DASHBOARD (P5)
   Front-end mockup only: data lives in localStorage.

   Data comes from storage.js (window.TD). On a fresh launch the
   patient starts with NO active booking: only past appointments
   (reference logs) are shown, and there are no notifications.
   Only this patient's own appointments are listed.

   Storage keys shared across patient pages:
   - tandemPatient              -> { name, email, phone }
   - tandemAppointments         -> [ { id, procedure, date, time, status, paymentStatus, fee } ]
   - tandemSelectedAppointment  -> appointment id
===================================== */

(function () {
  "use strict";

  var KEYS = {
    patient: "tandemPatient",
    appointments: "tandemAppointments",
    selected: "tandemSelectedAppointment",
  };

  var DEFAULT_PATIENT = {
    name: "Patricia Reyes",
    email: "patricia.reyes@email.com",
    phone: "0917 123 4567",
  };

  var STATUS_BADGES = {
    pending: { cls: "badge-warning", label: "Pending Approval" },
    confirmed: { cls: "badge-success", label: "Confirmed" },
    completed: { cls: "badge-info", label: "Completed" },
    cancelled: { cls: "badge-danger", label: "Cancelled" },
    missed: { cls: "badge-danger", label: "Missed" },
  };

  var PAYMENT_BADGES = {
    unpaid: { cls: "badge-warning", label: "Payment Due" },
    "for-verification": { cls: "badge-info", label: "Verifying Payment" },
    paid: { cls: "badge-success", label: "Paid" },
  };

  var MONTHS = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];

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

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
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

  /* ---------- rendering ---------- */

  function appointmentRow(appt) {
    var date = parseDate(appt.date);
    var status = STATUS_BADGES[appt.status] || STATUS_BADGES.pending;
    var payment = PAYMENT_BADGES[appt.paymentStatus] || PAYMENT_BADGES.unpaid;
    var needsPayment =
      appt.paymentStatus === "unpaid" && appt.status !== "cancelled";

    /* a cancelled booking that was never paid has no payment to show */
    var hidePaymentBadge =
      appt.status === "cancelled" && appt.paymentStatus === "unpaid";

    return (
      '<div class="appt-item">' +
      '<div class="appt-date">' +
      '<span class="month">' +
      MONTHS[date.getMonth()] +
      "</span>" +
      '<span class="day">' +
      date.getDate() +
      "</span>" +
      "</div>" +
      '<div class="appt-info">' +
      '<div class="appt-title">' +
      escapeHtml(appt.procedure) +
      "</div>" +
      '<div class="appt-meta">' +
      escapeHtml(formatLongDate(appt.date)) +
      " · " +
      escapeHtml(appt.time) +
      " · " +
      escapeHtml(appt.id) +
      "</div>" +
      "</div>" +
      '<div class="appt-actions">' +
      '<span class="badge ' +
      status.cls +
      '">' +
      status.label +
      "</span>" +
      (hidePaymentBadge
        ? ""
        : '<span class="badge ' +
          payment.cls +
          '">' +
          payment.label +
          "</span>") +
      (needsPayment
        ? '<button class="btn btn-primary btn-sm" data-action="pay" data-id="' +
          escapeHtml(appt.id) +
          '">Pay Now</button>'
        : "") +
      '<button class="btn btn-outline btn-sm" data-action="view" data-id="' +
      escapeHtml(appt.id) +
      '">View</button>' +
      "</div>" +
      "</div>"
    );
  }

  function renderList(containerId, appointments, emptyMessage) {
    var container = document.getElementById(containerId);
    if (!container) return;

    if (!appointments.length) {
      container.innerHTML =
        '<div class="empty-state"><p>' + emptyMessage + "</p></div>";
      return;
    }

    container.innerHTML = appointments.map(appointmentRow).join("");
  }

  function renderNotifications(appointments, patientName) {
    var container = document.getElementById("notificationList");
    if (!container) return;

    var notifications = [];

    appointments.forEach(function (appt) {
      // Only show notifications for the current patient.
      if (appt.patientName && appt.patientName !== patientName) return;

      if (appt.status === "pending") {
        notifications.push({
          title: "Booking Pending",
          message:
            "Your appointment request for " +
            appt.procedure +
            " is waiting for clinic approval.",
          date: appt.date,
        });
      }

      if (appt.paymentStatus === "for-verification") {
        notifications.push({
          title: "Payment Under Verification",
          message:
            "Your payment proof for " + appt.procedure + " is being reviewed.",
          date: appt.date,
        });
      }

      if (appt.payment && appt.payment.rejectedReason) {
        notifications.push({
          title: "Payment Proof Rejected",
          message:
            "Your payment proof was rejected. Reason: " +
            appt.payment.rejectedReason,
          date: appt.payment.rejectedAt || appt.date,
        });
      }

      /* cancelling is instant, so reschedule is the only request type */
      if (appt.lastRequestDecision) {
        var decision = appt.lastRequestDecision;
        var approved = decision.decision === "approved";

        notifications.push({
          title: "Reschedule Request " + (approved ? "Approved" : "Declined"),
          message: approved
            ? "Your reschedule request for " +
              appt.procedure +
              " has been approved."
            : "Your reschedule request for " +
              appt.procedure +
              " was declined." +
              (decision.reason ? " Reason: " + decision.reason : ""),
          date: decision.at || appt.date,
        });
      }

      if (appt.status === "cancelled" && appt.cancelledBy === "clinic") {
        notifications.push({
          title: "Appointment Cancelled by the Clinic",
          message:
            "Your appointment for " +
            appt.procedure +
            " was cancelled." +
            (appt.cancelReason ? " Reason: " + appt.cancelReason : ""),
          date: appt.cancelledAt || appt.date,
        });
      }
    });

    if (!notifications.length) {
      container.innerHTML =
        '<div class="empty-state"><p>No new notifications.</p></div>';
      return;
    }

    notifications.sort(function (a, b) {
      return new Date(b.date) - new Date(a.date);
    });

    container.innerHTML = notifications
      .map(function (item) {
        return (
          '<div class="notification-item">' +
          "<strong>" +
          escapeHtml(item.title) +
          "</strong>" +
          "<p>" +
          escapeHtml(item.message) +
          "</p>" +
          '<span class="notification-date">' +
          escapeHtml(
            new Date(item.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
          ) +
          "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ---------- navigation actions ---------- */

  function goToDetails(id) {
    save(KEYS.selected, id);
    window.location.href = "appointment-details.html";
  }

  function goToPayment(id) {
    save(KEYS.selected, id);
    window.location.href = "payment.html";
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    var patient = load(KEYS.patient, null);
    if (!patient) {
      patient = DEFAULT_PATIENT;
      save(KEYS.patient, patient);
    }

    /* storage.js seeds the base form (past logs only) when empty */
    var allAppointments = window.TD
      ? window.TD.getAppointments()
      : load(KEYS.appointments, []);

    /* this patient's own appointments only */
    var appointments = allAppointments.filter(function (a) {
      return !a.patientName || a.patientName === patient.name;
    });

    /* greeting + header */
    var firstName = patient.name.split(" ")[0];
    var welcome = document.getElementById("welcomeName");
    var headerName = document.getElementById("headerName");
    var headerAvatar = document.getElementById("headerAvatar");
    if (welcome) welcome.textContent = firstName;
    if (headerName) headerName.textContent = patient.name;
    if (headerAvatar) headerAvatar.textContent = initials(patient.name);

    /* split into upcoming and past */
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var upcoming = appointments
      .filter(function (a) {
        return (
          parseDate(a.date) >= today &&
          a.status !== "completed" &&
          a.status !== "cancelled"
        );
      })
      .sort(function (a, b) {
        return parseDate(a.date) - parseDate(b.date);
      });

    var past = appointments
      .filter(function (a) {
        return upcoming.indexOf(a) === -1;
      })
      .sort(function (a, b) {
        return parseDate(b.date) - parseDate(a.date);
      });

    renderList("upcomingList", upcoming, "No upcoming appointments yet.");
    renderList("pastList", past.slice(0, 3), "No past appointments.");

    renderNotifications(appointments, patient.name);

    var showMorePast = document.getElementById("showMorePast");

    if (past.length > 3 && showMorePast) {
      showMorePast.classList.remove("hidden");

      showMorePast.addEventListener("click", function () {
        renderList("pastList", past, "No past appointments.");
        showMorePast.classList.add("hidden");
      });
    }

    /* payment due alert */
    var unpaid = upcoming.filter(function (a) {
      return a.paymentStatus === "unpaid";
    })[0];

    var alertBox = document.getElementById("paymentAlert");
    var alertLink = document.getElementById("paymentAlertLink");
    var quickPay = document.getElementById("quickPay");

    if (unpaid && alertBox) {
      alertBox.classList.remove("hidden");
    }

    function payHandler(event) {
      event.preventDefault();
      var target = unpaid || upcoming[0];
      if (target) {
        goToPayment(target.id);
      } else {
        window.location.href = "book-appointment.html";
      }
    }

    if (alertLink) alertLink.addEventListener("click", payHandler);
    if (quickPay) quickPay.addEventListener("click", payHandler);

    /* view / pay buttons inside the lists */
    document.querySelectorAll("[data-action]").forEach(function (button) {
      button.addEventListener("click", function () {
        var id = button.getAttribute("data-id");
        if (button.getAttribute("data-action") === "pay") {
          goToPayment(id);
        } else {
          goToDetails(id);
        }
      });
    });
  });
})();