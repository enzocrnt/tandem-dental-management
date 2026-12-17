/* =====================================
   TanDEM - OWNER DASHBOARD
   Reads tandemAppointments, tandemPatients and
   tandemPatientRequests. Notifications come from the
   shared owner layout (TD.ownerNotifications).
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var currentFilter = "all";
  var showAllActions = false;

  function el(id) {
    return document.getElementById(id);
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  /* the bill total once a visit is billed, otherwise the consultation fee */
  function sumFees(items) {
    return items.reduce(function (total, a) { return total + TD.amountPaid(a); }, 0);
  }

  /* ---------- stats ---------- */

  function renderStats() {
    var c = TD.counts(list);
    var docs = TD.pendingDocRequests().length;

    el("statBookings").textContent = c.pendingBookings;
    el("statRequests").textContent = c.pendingRequests + docs;
    el("statRequestsCaption").textContent =
      plural(c.pendingRequests, "reschedule") + " · " + plural(docs, "document");
    el("statToday").textContent = c.today;
    el("statPayments").textContent = c.toVerify;

    /* send the card to whichever queue has something waiting */
    if (!c.pendingRequests && docs) el("statRequestsLink").href = "request-forms/request-forms.html";

    document.querySelectorAll("[data-icon]").forEach(function (box) {
      box.innerHTML = TD.icon(box.getAttribute("data-icon"));
    });
  }

  function renderInsights() {
    var today = TD.todayIso();
    var month = today.slice(0, 7);

    var paid = list.filter(function (a) {
      return a.paymentStatus === "paid" && a.payment && a.payment.verifiedAt;
    });
    var paidOn = function (prefix) {
      return paid.filter(function (a) { return TD.toIso(new Date(a.payment.verifiedAt)).indexOf(prefix) === 0; });
    };

    var todayPaid = paidOn(today);
    var monthPaid = paidOn(month);
    el("statCollectedToday").textContent = TD.formatPeso(sumFees(todayPaid));
    el("statCollectedTodayCaption").textContent = plural(todayPaid.length, "payment") + " verified";
    el("statCollectedMonth").textContent = TD.formatPeso(sumFees(monthPaid));
    el("statCollectedMonthCaption").textContent = plural(monthPaid.length, "payment") + " verified";

    var patients = TD.getPatients().filter(function (p) { return !p.archived; });
    var fresh = patients.filter(function (p) { return String(p.createdAt || "").slice(0, 7) === month; });
    el("statPatients").textContent = patients.length;
    el("statPatientsCaption").textContent = fresh.length + " new this month";

    var now = new Date();
    var nowMinutes = now.getHours() * 60 + now.getMinutes();
    var next = list
      .filter(function (a) {
        return a.date === today && a.status === "confirmed" && TD.timeToMinutes(a.time) + 60 > nowMinutes;
      })
      .sort(function (a, b) { return TD.timeToMinutes(a.time) - TD.timeToMinutes(b.time); })[0];

    el("nextUp").innerHTML = next
      ? '<div class="stat-label">Next Up</div>' +
        '<div class="insight-value">' + esc(next.time) + "</div>" +
        '<div class="stat-caption"><a href="#" class="text-link" data-view="' + esc(next.id) + '">' +
        esc(TD.patientName(next)) + "</a> · " + esc(next.procedure) + "</div>"
      : '<div class="stat-label">Next Up</div><div class="insight-value">—</div>' +
        '<div class="stat-caption">No more patients today</div>';
  }

  /* ---------- today's table ---------- */

  function quickActions(a) {
    if (a.status === "pending" && a.paymentStatus === "paid") {
      return '<button type="button" class="btn btn-success btn-sm" data-quick="confirm" data-id="' + esc(a.id) + '">Confirm</button>';
    }
    if (a.status === "confirmed") {
      return '<button type="button" class="btn btn-success btn-sm" data-quick="complete" data-id="' + esc(a.id) + '">Complete</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-quick="missed" data-id="' + esc(a.id) + '">Missed</button>';
    }
    return "";
  }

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
        '<td><div class="row-actions">' + quickActions(a) +
        '<a href="#" class="text-link" data-view="' + esc(a.id) + '">View</a></div></td>' +
        "</tr>"
      );
    }).join("");
  }

  var QUICK = {
    confirm: { status: "confirmed", toast: "Appointment confirmed.", log: "Appointment confirmed" },
    complete: { status: "completed", toast: "Marked as completed.", log: "Visit marked as completed" },
    missed: { status: "missed", toast: "Marked as missed.", log: "Patient marked as missed" }
  };

  function runQuick(action, id) {
    var step = QUICK[action];
    var appt = list.filter(function (a) { return a.id === id; })[0];
    if (!step || !appt) return;

    appt.status = step.status;
    TD.addHistory(appt, step.log);
    TD.saveAppointments(list);
    TD.toast(step.toast);
    renderAll();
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
          button: "Verify Payment"
        });
      }
    });

    active.forEach(function (a) {
      if (!a.request || a.request.type !== "reschedule") return;
      items.push({
        id: a.id, go: "requests/rescheduling-decision.html",
        name: "Reschedule Request", badge: "badge-warning", label: "Pending",
        desc: esc(TD.patientName(a)) + " asked to reschedule " + esc(a.procedure) + ".",
        button: "Review Request"
      });
    });

    active.forEach(function (a) {
      if (a.status !== "pending") return;
      items.push({
        id: a.id, go: "appointments/appointment-details.html",
        name: "New Booking", badge: "badge-warning", label: "Pending",
        desc: esc(TD.patientName(a)) + " · " + esc(a.procedure) + "<br>" +
          esc(TD.formatDate(a.date)) + " · " + esc(a.time),
        button: "Review Booking"
      });
    });

    TD.pendingDocRequests().forEach(function (r) {
      items.push({
        id: "", go: "request-forms/request-forms.html",
        name: "Document Request", badge: "badge-warning", label: "Pending",
        desc: esc(r.patientName || "A patient") + " requested a document.",
        button: "Review Request"
      });
    });

    return items;
  }

  function renderActions() {
    var items = actionItems();
    el("pendingBadge").textContent = items.length + " Pending";

    var box = el("actionList");
    var more = el("actionMore");

    if (!items.length) {
      box.innerHTML = '<div class="empty-state"><p>You\'re all caught up.</p></div>';
      more.classList.add("hidden");
      return;
    }

    var shown = showAllActions ? items : items.slice(0, 5);

    box.innerHTML = shown.map(function (item) {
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

    more.classList.toggle("hidden", items.length <= 5);
    more.textContent = showAllActions ? "Show fewer" : "Show all " + items.length;
    more.setAttribute("aria-expanded", showAllActions ? "true" : "false");
  }

  /* ---------- notifications ---------- */

  function renderNotifications() {
    var events = TD.ownerNotifications().slice(0, 4);
    var box = el("notificationList");

    box.innerHTML = events.length
      ? events.map(TD.notificationHtml).join("")
      : '<div class="empty-state"><p>No new notifications.</p></div>';
  }

  /* ---------- init ---------- */

  function renderAll() {
    renderStats();
    renderInsights();
    renderToday();
    renderUpcoming();
    renderActions();
    renderNotifications();
  }

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();
    renderAll();

    var buttons = document.querySelectorAll(".filter-button");

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        buttons.forEach(function (b) { b.classList.remove("active"); });
        button.classList.add("active");
        currentFilter = button.getAttribute("data-filter");
        renderToday();
      });
    });

    el("actionMore").addEventListener("click", function () {
      showAllActions = !showAllActions;
      renderActions();
    });

    document.querySelector("main").addEventListener("click", function (event) {
      var quick = event.target.closest("[data-quick]");
      if (quick) {
        runQuick(quick.getAttribute("data-quick"), quick.getAttribute("data-id"));
        return;
      }

      if (event.target.closest("[data-open-notifications]")) {
        event.stopPropagation();
        TD.toggleNotifications(true);
        return;
      }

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
