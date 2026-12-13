/* =====================================
   TanDEM - OWNER DASHBOARD
   Everything is read from tandemAppointments.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var currentFilter = "all";

  function el(id) {
    return document.getElementById(id);
  }

  /* ---------- stats ---------- */

  function renderStats() {
    var c = TD.counts(list);
    el("statBookings").textContent = c.pendingBookings;
    el("statRequests").textContent = c.pendingRequests;
    el("statToday").textContent = c.today;
    el("statPayments").textContent = c.toVerify;
  }

  /* ---------- today's table ---------- */

  function renderToday() {
    var today = TD.todayIso();

    var rows = list
      .filter(function (a) { return a.date === today && a.status !== "cancelled"; })
      .sort(function (a, b) { return TD.timeToMinutes(a.time) - TD.timeToMinutes(b.time); });

    if (currentFilter !== "all") {
      rows = rows.filter(function (a) { return a.status === currentFilter; });
    }

    var body = el("appointmentsTable");

    if (!rows.length) {
      body.innerHTML =
        '<tr><td colspan="5"><div class="empty-state"><p>No appointments in this category.</p></div></td></tr>';
      return;
    }

    body.innerHTML = rows.map(function (a) {
      return (
        "<tr>" +
        "<td>" + esc(a.time) + "</td>" +
        '<td><span class="table-patient">' + esc(TD.patientName(a)) + "</span>" +
        '<span class="table-subtext">' + esc(a.id) + "</span></td>" +
        "<td>" + esc(a.procedure) + "</td>" +
        "<td>" + TD.statusBadge(a) + "</td>" +
        '<td><a href="#" class="text-link" data-view="' + esc(a.id) + '">View</a></td>' +
        "</tr>"
      );
    }).join("");
  }

  /* ---------- upcoming ---------- */

  function renderUpcoming() {
    var today = TD.todayIso();

    var upcoming = TD.sortByDateTime(
      list.filter(function (a) {
        return a.date > today && (a.status === "pending" || a.status === "confirmed");
      })
    ).slice(0, 5);

    var box = el("upcomingList");

    if (!upcoming.length) {
      box.innerHTML = '<div class="empty-state"><p>No upcoming appointments.</p></div>';
      return;
    }

    box.innerHTML = upcoming.map(function (a) {
      var d = TD.parseDate(a.date);
      return (
        '<div class="mini-item">' +
        '<div class="date-chip"><span class="month">' + TD.MONTHS[d.getMonth()] + "</span>" +
        '<span class="day">' + d.getDate() + "</span></div>" +
        '<div class="mini-info"><div class="mini-title">' + esc(TD.patientName(a)) + " · " + esc(a.procedure) + "</div>" +
        '<div class="mini-meta">' + esc(TD.formatLongDate(a.date)) + " · " + esc(a.time) + "</div></div>" +
        TD.statusBadge(a) +
        '<a href="#" class="text-link" data-view="' + esc(a.id) + '">View</a>' +
        "</div>"
      );
    }).join("");
  }

  /* ---------- action required ---------- */

  function actionItems() {
    var items = [];
    var active = list.filter(function (a) { return a.status !== "cancelled"; });

    active.forEach(function (a) {
      if (a.paymentStatus === "for-verification") {
        items.push({
          id: a.id, go: "appointments/payment-verification.html",
          name: "Payment Verification", badge: "badge-info", label: "For Review",
          desc: esc(TD.patientName(a)) + " submitted payment proof.",
          button: "Verify Payment",
        });
      }
    });

    active.forEach(function (a) {
      if (!a.request) return;
      var cancel = a.request.type === "cancel";
      items.push({
        id: a.id,
        go: cancel ? "requests/cancellation-decision.html" : "requests/rescheduling-decision.html",
        name: cancel ? "Cancellation Request" : "Rescheduling Request",
        badge: "badge-warning", label: "Pending",
        desc: esc(TD.patientName(a)) + (cancel ? " asked to cancel " : " asked to reschedule ") +
          esc(a.procedure) + ".",
        button: "Review Request",
      });
    });

    active.forEach(function (a) {
      if (a.status !== "pending") return;
      items.push({
        id: a.id, go: "appointments/appointment-details.html",
        name: "New Booking", badge: "badge-warning", label: "Pending",
        desc: esc(TD.patientName(a)) + " · " + esc(a.procedure) + "<br>" +
          esc(TD.formatDate(a.date)) + " · " + esc(a.time),
        button: "Review Booking",
      });
    });

    return items;
  }

  function renderActions() {
    var items = actionItems();
    el("pendingBadge").textContent = items.length + " Pending";

    var box = el("actionList");

    if (!items.length) {
      box.innerHTML = '<div class="empty-state"><p>You\'re all caught up.</p></div>';
      return;
    }

    box.innerHTML = items.slice(0, 5).map(function (item) {
      return (
        '<div class="action-item">' +
        '<div class="action-top"><span class="action-name">' + item.name + "</span>" +
        '<span class="badge ' + item.badge + '">' + item.label + "</span></div>" +
        '<p class="action-description">' + item.desc + "</p>" +
        '<div class="action-buttons"><button type="button" class="btn btn-primary btn-sm" ' +
        'data-go="' + item.go + '" data-id="' + esc(item.id) + '">' + item.button + "</button></div>" +
        "</div>"
      );
    }).join("");
  }

  /* ---------- notifications ---------- */

  function renderNotifications() {
    var events = [];

    list.forEach(function (a) {
      var name = esc(TD.patientName(a));

      if (a.createdAt && a.source !== "walk-in") {
        events.push({ at: a.createdAt, icon: "▣", html: "<strong>New booking request</strong> received from " + name + "." });
      }
      if (a.payment && a.payment.submittedAt && a.paymentStatus === "for-verification") {
        events.push({ at: a.payment.submittedAt, icon: "₱", html: "<strong>Payment proof submitted</strong> for appointment " + esc(a.id) + "." });
      }
      if (a.request && a.request.requestedAt) {
        events.push({
          at: a.request.requestedAt, icon: "↻",
          html: "<strong>" + (a.request.type === "cancel" ? "Cancellation" : "Rescheduling") +
            " request</strong> submitted by " + name + ".",
        });
      }
    });

    events.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    events = events.slice(0, 4);

    var box = el("notificationList");

    if (!events.length) {
      box.innerHTML = '<div class="empty-state"><p>No new notifications.</p></div>';
      return;
    }

    box.innerHTML = events.map(function (e) {
      return (
        '<div class="notification-item"><div class="notification-icon">' + e.icon + "</div>" +
        '<div><p class="notification-text">' + e.html + "</p>" +
        '<p class="notification-time">' + esc(TD.timeAgo(e.at)) + "</p></div></div>"
      );
    }).join("");
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();

    renderStats();
    renderToday();
    renderUpcoming();
    renderActions();
    renderNotifications();

    var buttons = document.querySelectorAll(".filter-button");

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        buttons.forEach(function (b) { b.classList.remove("active"); });
        button.classList.add("active");
        currentFilter = button.getAttribute("data-filter");
        renderToday();
      });
    });

    document.addEventListener("click", function (event) {
      var view = event.target.closest("[data-view]");
      if (view) {
        event.preventDefault();
        TD.open("appointments/appointment-details.html", view.getAttribute("data-view"));
        return;
      }

      var go = event.target.closest("[data-go]");
      if (go) {
        TD.open(go.getAttribute("data-go"), go.getAttribute("data-id"));
      }
    });
  });
})();
