/* =====================================
   TanDEM - OWNER SCHEDULE
   Weekly calendar (Mon - Sat) + closed dates and
   closed hours (tandemBlockedDates).

   Entry: { date, reason, times? }
   - no times  -> whole day closed
   - times []  -> only those hours closed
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
      var fullClosed = TD.blockedReason(iso);
      var partClosed = TD.blockedTimes(iso).length;
      var note = fullClosed ? " · Closed" : partClosed ? " · Some hours closed" : "";

      html +=
        '<div class="wg-head' + (iso === today ? " today" : "") + '">' + names[i] +
        "<small>" + esc(shortDate(iso)) + note + "</small></div>";
    });

    var total = 0;

    TD.TIME_SLOTS.forEach(function (time) {
      html += '<div class="wg-time">' + time + "</div>";

      days.forEach(function (iso) {
        var closed = TD.isTimeBlocked(iso, time);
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

  /* ---------- closed dates + hours list ---------- */

  function renderBlocked() {
    var blocked = TD.getBlocked().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var box = el("blockedList");

    if (!blocked.length) {
      box.innerHTML = '<div class="empty-state"><p>No closed dates or hours.</p></div>';
      return;
    }

    box.innerHTML = blocked.map(function (b) {
      var scope = TD.isFullDay(b) ? "Whole day" : b.times.join(", ");
      var reason = b.reason ? esc(b.reason) + " · " : "";

      return (
        '<div class="blocked-item"><div><strong>' + esc(TD.formatLongDate(b.date)) + "</strong><br>" +
        '<span class="text-muted">' + reason + esc(scope) + "</span></div>" +
        '<button type="button" class="btn btn-outline btn-sm" data-unblock="' + esc(b.date) + '">Reopen</button></div>'
      );
    }).join("");
  }

  /* ---------- close form ---------- */

  function closeMode() {
    var checked = document.querySelector('input[name="closeMode"]:checked');
    return checked ? checked.value : "day";
  }

  function selectedTimes() {
    var boxes = el("blockTimes").querySelectorAll("input[type=checkbox]:checked");
    return Array.prototype.map.call(boxes, function (box) { return box.value; });
  }

  function renderTimeChoices() {
    el("blockTimes").innerHTML = TD.TIME_SLOTS.map(function (time) {
      return (
        '<label class="checkbox-row"><input type="checkbox" value="' + esc(time) + '"> ' +
        esc(time) + "</label>"
      );
    }).join("");
  }

  function updateMode() {
    var hours = closeMode() === "hours";
    el("blockTimesGroup").classList.toggle("hidden", !hours);
    if (!hours) TD.setInvalid("blockTimesGroup", false);
  }

  function handleBlock(event) {
    event.preventDefault();

    var date = el("blockDate").value;
    var mode = closeMode();
    var times = mode === "hours" ? selectedTimes() : [];
    var reason = el("blockReason").value.trim();
    var blocked = TD.getBlocked();
    var existing = blocked.filter(function (b) { return b.date === date; })[0] || null;
    var message = "";
    var timesMessage = "";

    if (!date) message = "Please choose a date.";
    else if (date < TD.todayIso()) message = "That date has already passed.";
    else if (TD.parseDate(date).getDay() === 0) message = "Sundays are already closed.";
    else if (existing && TD.isFullDay(existing)) message = "That date is already closed for the whole day.";

    if (mode === "hours" && !times.length) timesMessage = "Select at least one hour.";

    TD.setInvalid("blockDateGroup", Boolean(message), message);
    TD.setInvalid("blockTimesGroup", Boolean(timesMessage), timesMessage);
    if (message || timesMessage) return;

    if (mode === "day") {
      /* a whole-day closure replaces any partial closure on that date */
      blocked = blocked.filter(function (b) { return b.date !== date; });
      blocked.push({ date: date, reason: reason });
    } else if (existing) {
      /* merge new hours into the existing partial closure */
      times.forEach(function (t) {
        if (existing.times.indexOf(t) === -1) existing.times.push(t);
      });
      existing.times.sort(function (a, b) { return TD.timeToMinutes(a) - TD.timeToMinutes(b); });
      if (reason) existing.reason = reason;
    } else {
      blocked.push({ date: date, reason: reason, times: times });
    }

    TD.saveBlocked(blocked);

    var affected = list.filter(function (a) {
      return a.date === date &&
        a.status !== "cancelled" && a.status !== "completed" &&
        (mode === "day" || times.indexOf(a.time) !== -1);
    }).length;

    el("blockForm").reset();
    updateMode();
    renderBlocked();
    renderWeek();

    var what = mode === "day" ? "Date closed." : "Hours closed.";

    TD.toast(
      affected
        ? what + " " + affected + " existing appointment" + (affected === 1 ? " needs" : "s need") + " rescheduling."
        : what
    );
  }

  /* ---------- init ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getAppointments();
    weekStart = mondayOf(TD.todayIso());

    renderTimeChoices();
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

    document.querySelectorAll('input[name="closeMode"]').forEach(function (radio) {
      radio.addEventListener("change", updateMode);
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