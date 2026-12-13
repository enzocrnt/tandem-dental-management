/* =====================================
   TanDEM - OWNER SCHEDULE
   Weekly calendar (Mon - Sat) + closed dates (tandemBlockedDates).
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var weekStart = "";

  function el(id) {
    return document.getElementById(id);
  }

  /* Monday of the week containing iso (Sundays show the coming week) */
  function mondayOf(iso) {
    var d = TD.parseDate(iso);
    var day = d.getDay();
    d.setDate(d.getDate() + (day === 0 ? 1 : 1 - day));
    return TD.toIso(d);
  }

  function shortDate(iso) {
    return TD.parseDate(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function chipClass(status) {
    return status === "pending" ? " chip-pending"
      : status === "completed" ? " chip-completed"
      : status === "missed" ? " chip-missed" : "";
  }

  /* ---------- week grid ---------- */

  function renderWeek() {
    var days = [];
    for (var i = 0; i < 6; i++) days.push(TD.addDays(weekStart, i));

    var today = TD.todayIso();
    var names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    el("weekLabel").textContent = shortDate(days[0]) + " – " + shortDate(days[5]) + ", " + days[5].slice(0, 4);

    var html = '<div class="wg-head corner"></div>';

    days.forEach(function (iso, i) {
      var closed = TD.blockedReason(iso);
      html +=
        '<div class="wg-head' + (iso === today ? " today" : "") + '">' + names[i] +
        "<small>" + esc(shortDate(iso)) + (closed ? " · Closed" : "") + "</small></div>";
    });

    var total = 0;

    TD.TIME_SLOTS.forEach(function (time) {
      html += '<div class="wg-time">' + time + "</div>";

      days.forEach(function (iso) {
        var closed = Boolean(TD.blockedReason(iso));
        var items = list.filter(function (a) {
          return a.date === iso && a.time === time && a.status !== "cancelled";
        });

        total += items.length;

        html += '<div class="wg-cell' + (closed ? " closed" : "") + '">' +
          items.map(function (a) {
            return (
              '<a href="#" class="chip' + chipClass(a.status) + '" data-view="' + esc(a.id) + '">' +
              esc(TD.patientName(a)) + "<small>" + esc(a.procedure) + "</small></a>"
            );
          }).join("") + "</div>";
      });
    });

    el("weekGrid").innerHTML = html;
    el("weekSummary").textContent =
      total + (total === 1 ? " appointment" : " appointments") + " this week.";
  }

  /* ---------- closed dates ---------- */

  function renderBlocked() {
    var blocked = TD.getBlocked().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var box = el("blockedList");

    if (!blocked.length) {
      box.innerHTML = '<div class="empty-state"><p>No closed dates.</p></div>';
      return;
    }

    box.innerHTML = blocked.map(function (b) {
      return (
        '<div class="blocked-item"><div><strong>' + esc(TD.formatLongDate(b.date)) + "</strong><br>" +
        '<span class="text-muted">' + esc(b.reason || "Clinic closed") + "</span></div>" +
        '<button type="button" class="btn btn-outline btn-sm" data-unblock="' + esc(b.date) + '">Reopen</button></div>'
      );
    }).join("");
  }

  function handleBlock(event) {
    event.preventDefault();

    var date = el("blockDate").value;
    var blocked = TD.getBlocked();
    var message = "";

    if (!date) message = "Please choose a date.";
    else if (date < TD.todayIso()) message = "That date has already passed.";
    else if (TD.parseDate(date).getDay() === 0) message = "Sundays are already closed.";
    else if (blocked.some(function (b) { return b.date === date; })) message = "That date is already closed.";

    TD.setInvalid("blockDateGroup", Boolean(message), message);
    if (message) return;

    blocked.push({ date: date, reason: el("blockReason").value.trim() });
    TD.saveBlocked(blocked);

    var existing = list.filter(function (a) {
      return a.date === date && a.status !== "cancelled" && a.status !== "completed";
    }).length;

    el("blockForm").reset();
    renderBlocked();
    renderWeek();

    TD.toast(
      existing
        ? "Date closed. " + existing + " existing appointment" + (existing === 1 ? " needs" : "s need") + " rescheduling."
        : "Date closed."
    );
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();
    weekStart = mondayOf(TD.todayIso());

    renderWeek();
    renderBlocked();

    el("blockDate").min = TD.todayIso();

    el("prevWeek").addEventListener("click", function () {
      weekStart = TD.addDays(weekStart, -7);
      renderWeek();
    });

    el("nextWeek").addEventListener("click", function () {
      weekStart = TD.addDays(weekStart, 7);
      renderWeek();
    });

    el("thisWeek").addEventListener("click", function () {
      weekStart = mondayOf(TD.todayIso());
      renderWeek();
    });

    el("blockForm").addEventListener("submit", handleBlock);

    el("blockedList").addEventListener("click", function (event) {
      var button = event.target.closest("[data-unblock]");
      if (!button) return;

      var date = button.getAttribute("data-unblock");
      TD.saveBlocked(TD.getBlocked().filter(function (b) { return b.date !== date; }));
      renderBlocked();
      renderWeek();
      TD.toast("Date reopened.");
    });

    el("weekGrid").addEventListener("click", function (event) {
      var chip = event.target.closest("[data-view]");
      if (!chip) return;
      event.preventDefault();
      TD.open("appointments/appointment-details.html", chip.getAttribute("data-view"));
    });
  });
})();
