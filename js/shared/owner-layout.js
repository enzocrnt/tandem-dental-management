/* =====================================
   TanDEM - OWNER LAYOUT
   Shared sidebar, top bar, toast and dialog.
   Also hides unpaid portal bookings from every owner page.
   Requires storage.js to load first.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  /* ---------- owner session ----------
     No session -> owner login, then back to this page. */
  if (!TD.load(TD.KEYS.ownerSession, null)) {
    var here = window.location.pathname.split("/pages/owner/")[1] || "dashboard.html";
    window.location.replace(TD.url("login.html") + "?next=" + encodeURIComponent(here));
    return;
  }

  function logout() {
    try {
      localStorage.removeItem(TD.KEYS.ownerSession);
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }
    window.location.href = TD.url("login.html");
  }

  /* ---------- paid bookings only ----------
     Owner pages see walk-ins (booked by the clinic) and portal
     bookings once proof of payment has been sent. Unpaid ones stay
     in storage and still hold their time slot. */

  var readAll = TD.getAppointments;
  var writeAll = TD.saveAppointments;
  var baseNextId = TD.nextId;
  var baseFillTimeSelect = TD.fillTimeSelect;

  function isVisible(a) {
    return a.source === "walk-in" || (a.paymentStatus || "unpaid") !== "unpaid";
  }

  function hiddenNotIn(list) {
    var ids = {};
    list.forEach(function (a) { ids[a.id] = true; });
    return readAll().filter(function (a) { return !isVisible(a) && !ids[a.id]; });
  }

  TD.getAppointments = function () {
    return readAll().filter(isVisible);
  };

  /* keep the hidden bookings when an owner page saves its list */
  TD.saveAppointments = function (list) {
    writeAll(list.concat(hiddenNotIn(list)));
  };

  /* avoid reusing a hidden booking's ID */
  TD.nextId = function (list) {
    return baseNextId(list.concat(hiddenNotIn(list)));
  };

  /* avoid double-booking a slot held by a hidden booking */
  TD.fillTimeSelect = function (select, iso, list, ignoreId) {
    return baseFillTimeSelect(select, iso, list.concat(hiddenNotIn(list)), ignoreId);
  };

  /* ---------- layout ---------- */

  var ICONS = {
    dashboard: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    appointments: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    payments: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    patients: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    documents: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    services: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21a2 2 0 0 0 4 0"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };

  function icon(name) {
    return (
      '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ICONS[name] + "</svg>"
    );
  }

  /* Sidebar groups. A group with `children` opens into sub-tabs.
     `pages` lists extra pages (detail screens) that belong to an item. */
  var NAV = [
    { key: "dashboard", label: "Dashboard", href: "dashboard.html" },
    {
      key: "appointments", label: "Appointments",
      children: [
        { label: "All Appointments", href: "appointments/appointments.html", pages: ["appointments/appointment-details.html"] },
        { label: "Calendar", href: "schedule/schedule.html" },
        { label: "Reschedule Requests", href: "requests/rescheduling-requests.html", pages: ["requests/rescheduling-decision.html"], count: "reschedule" }
      ]
    },
    {
      key: "patients", label: "Patients",
      children: [
        { label: "Patient Directory", href: "patients/patients.html" },
        /* the open patient's sections, shown only on the patient profile */
        { label: "Overview", href: "patients/patient-profile.html#overview", profile: true },
        { label: "Tooth Chart", href: "patients/patient-profile.html#tooth-chart", profile: true },
        { label: "Notes", href: "patients/patient-profile.html#notes", profile: true },
        { label: "Documents", href: "patients/patient-profile.html#documents", profile: true }
      ]
    },
    {
      key: "payments", label: "Billing",
      children: [
        { label: "Payments", href: "payments/payments.html" },
        { label: "Verify Payments", href: "appointments/payment-verification.html", count: "verify" }
      ]
    },
    {
      key: "documents", label: "Documents",
      children: [
        { label: "Overview", href: "documents/documents.html" },
        { label: "Prescriptions", href: "documents/prescriptions.html" },
        { label: "Certificates", href: "documents/certificates.html" },
        { label: "Patient Requests", href: "request-forms/request-forms.html", count: "docRequests" }
      ]
    },
    { key: "reports", label: "Reports", href: "reports/reports.html" },
    {
      key: "services", label: "Clinic",
      children: [
        { label: "Services", href: "services/procedures.html" },
        { label: "Settings", href: "clinic/settings.html" }
      ]
    }
  ];

  /* true when the current page is this item (or one of its detail pages) */
  function isCurrent(item) {
    var path = window.location.pathname;
    return [item.href].concat(item.pages || []).some(function (href) {
      if (!href) return false;
      var parts = href.split("#"), file = parts[0];
      if (path.slice(-("/pages/owner/" + file).length) !== "/pages/owner/" + file) return false;
      /* a link to one section of a page (page.html#notes); no hash means the first section */
      return !parts[1] || parts[1] === (window.location.hash.slice(1) || "overview");
    });
  }

  function onProfile() {
    return /\/patients\/patient-profile\.html$/.test(window.location.pathname);
  }

  function navCounts() {
    var c = TD.counts(TD.getAppointments());
    var docs = (TD.getPatientRequests ? TD.getPatientRequests() : []).filter(function (r) {
      return (r.status || "pending") === "pending";
    }).length;
    return { reschedule: c.pendingRequests, verify: c.toVerify, docRequests: docs };
  }

  var OPEN_KEY = "tandemOwnerNavOpen";

  function pendingDocRequests() {
    return (TD.getPatientRequests ? TD.getPatientRequests() : []).filter(function (r) {
      return (r.status || "pending") === "pending";
    });
  }

  /* everything waiting on the owner, newest first.
     Used by the bell panel and the dashboard. */
  function ownerNotifications() {
    var esc = TD.escapeHtml;
    var events = [];

    TD.getAppointments().forEach(function (a) {
      var name = esc(TD.patientName(a));
      var active = a.status !== "cancelled";

      if (a.createdAt && a.source !== "walk-in" && a.status === "pending") {
        events.push({ at: a.createdAt, icon: "appointments", go: "appointments/appointment-details.html", id: a.id,
          html: "<strong>New booking</strong> from " + name + " for " + esc(a.procedure) + "." });
      }
      if (active && a.payment && a.payment.submittedAt && a.paymentStatus === "for-verification") {
        events.push({ at: a.payment.submittedAt, icon: "payments", go: "appointments/payment-verification.html", id: a.id,
          html: "<strong>Payment proof</strong> submitted by " + name + "." });
      }
      if (active && a.request && a.request.type === "reschedule" && a.request.requestedAt) {
        events.push({ at: a.request.requestedAt, icon: "appointments", go: "requests/rescheduling-decision.html", id: a.id,
          html: "<strong>Reschedule request</strong> from " + name + "." });
      }
    });

    pendingDocRequests().forEach(function (r) {
      events.push({ at: r.createdAt || r.date, icon: "documents", go: "request-forms/request-forms.html", id: "",
        html: "<strong>Document request</strong> from " + esc(r.patientName || "a patient") + "." });
    });

    return events.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
  }

  function notificationHtml(e) {
    return (
      '<button type="button" class="notification-item" data-go="' + e.go + '" data-id="' + TD.escapeHtml(e.id) + '">' +
      '<span class="notification-icon">' + icon(e.icon) + "</span>" +
      '<span><span class="notification-text">' + e.html + "</span>" +
      '<span class="notification-time">' + TD.escapeHtml(TD.timeAgo(e.at)) + "</span></span></button>"
    );
  }

  var toastTimer = null;

  function toast(message) {
    var node = document.getElementById("toast");

    if (!node) {
      node = document.createElement("div");
      node.id = "toast";
      node.className = "toast";
      document.body.appendChild(node);
    }

    node.textContent = message;
    node.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.classList.remove("show");
    }, 2600);
  }

  function dialog(opts, onConfirm) {
    var overlay = document.createElement("div");
    overlay.className = "modal-overlay show";

    var modal = document.createElement("div");
    modal.className = "modal";

    var title = document.createElement("h3");
    title.textContent = opts.title;
    modal.appendChild(title);

    if (opts.text) {
      var text = document.createElement("p");
      text.textContent = opts.text;
      modal.appendChild(text);
    }

    var input = null;
    var group = null;

    if (opts.field) {
      group = document.createElement("div");
      group.className = "form-group mt-12";

      var label = document.createElement("label");
      label.className = "form-label" + (opts.field.required ? " required" : "");
      label.textContent = opts.field.label;

      input = document.createElement("textarea");
      input.className = "form-control";
      input.placeholder = opts.field.placeholder || "";

      var error = document.createElement("span");
      error.className = "form-error";
      error.textContent = "Please fill this in.";

      group.appendChild(label);
      group.appendChild(input);
      group.appendChild(error);
      modal.appendChild(group);
    }

    var actions = document.createElement("div");
    actions.className = "form-actions";

    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn btn-outline";
    cancel.textContent = opts.cancelLabel || "Go back";

    var confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "btn " + (opts.danger ? "btn-danger" : "btn-primary");
    confirm.textContent = opts.confirmLabel || "Confirm";

    actions.appendChild(cancel);
    actions.appendChild(confirm);
    modal.appendChild(actions);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
    }

    cancel.addEventListener("click", close);

    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) close();
    });

    confirm.addEventListener("click", function () {
      var value = input ? input.value.trim() : "";

      if (opts.field && opts.field.required && !value) {
        group.classList.add("invalid");
        input.focus();
        return;
      }

      close();
      onConfirm(value);
    });

    if (input) input.focus();
  }

  function renderHeader() {
    var host = document.getElementById("ownerHeader");
    if (!host) return;

    var active = document.body.getAttribute("data-nav");
    var notes = ownerNotifications();
    var doctor = window.TDClinic ? window.TDClinic.get().doctorName : "Dr. Michelle Tan";
    var alerts = notes.length;

    var badge = navCounts();
    var opened = TD.load(OPEN_KEY, {});

    function countPill(key) {
      var n = key ? badge[key] : 0;
      return n ? '<span class="sidebar-count">' + n + "</span>" : "";
    }

    function link(item, cls, iconHtml, force) {
      var on = force || isCurrent(item);
      return (
        '<a href="' + TD.url(item.href) + '" class="' + cls + (on ? " active" : "") + '"' +
        (on ? ' aria-current="page"' : "") + ">" + iconHtml +
        "<span>" + item.label + "</span>" + countPill(item.count) + "</a>"
      );
    }

    var links = NAV.map(function (item) {
      if (!item.children) {
        return link(item, "sidebar-link", icon(item.key), item.key === active);
      }

      var children = item.children.filter(function (c) { return !c.profile || onProfile(); });
      var hasCurrent = children.some(isCurrent) || item.key === active;
      var open = hasCurrent || opened[item.key];
      var total = item.children.reduce(function (sum, c) { return sum + (c.count ? badge[c.count] : 0); }, 0);
      var id = "subnav-" + item.key;

      return (
        '<div class="sidebar-group' + (open ? " open" : "") + (hasCurrent ? " current" : "") + '">' +
          '<button type="button" class="sidebar-link sidebar-toggle" data-group="' + item.key + '" aria-expanded="' + (open ? "true" : "false") + '" aria-controls="' + id + '">' +
            icon(item.key) + "<span>" + item.label + "</span>" +
            (open || !total ? "" : '<span class="sidebar-count">' + total + "</span>") +
            '<svg class="sidebar-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' +
          "</button>" +
          '<div class="sidebar-sub" id="' + id + '">' +
            children.map(function (child, i) {
              var html = link(child, "sidebar-sublink" + (child.profile ? " sidebar-section" : ""), "");
              /* label the open patient's sections with their name */
              if (child.profile && !children[i - 1].profile) {
                var who = TD.getSelectedPatient && TD.getSelectedPatient();
                html = '<div class="sidebar-subhead">' + TD.escapeHtml(who ? who.name : "Patient") + "</div>" + html;
              }
              return html;
            }).join("") +
          "</div>" +
        "</div>"
      );
    }).join("");

    var sidebar = document.createElement("aside");
    sidebar.className = "owner-sidebar";
    sidebar.innerHTML =
      '<a href="' + TD.url("dashboard.html") + '" class="sidebar-brand">' +
        '<img src="' + TD.url("../../assets/images/logo.png") + '" alt="TanDEM Logo">' +
        "<span>TanDEM</span>" +
      "</a>" +
      '<nav class="sidebar-nav" aria-label="Owner navigation">' + links + "</nav>" +
      '<a href="' + TD.url("login.html") + '" class="sidebar-link sidebar-logout" id="logoutLink">' +
        icon("logout") + "<span>Log Out</span></a>";

    var topbar = document.createElement("header");
    topbar.className = "owner-topbar";
    topbar.innerHTML =
      '<button type="button" class="menu-button" id="menuBtn" aria-label="Open menu">' +
        icon("menu") + "</button>" +
      '<div class="topbar-actions">' +
        '<button type="button" class="notification-button" id="notifyBtn" aria-label="Notifications">' +
          icon("bell") + (alerts ? '<span class="notification-dot">' + (alerts > 9 ? "9+" : alerts) + "</span>" : "") +
        "</button>" +
        '<div class="notification-panel" id="notifyPanel" hidden>' +
          '<div class="notification-panel-head"><strong>Notifications</strong><span>' + alerts + " waiting</span></div>" +
          '<div class="notification-panel-list">' +
            (notes.length ? notes.slice(0, 8).map(notificationHtml).join("") : '<p class="notification-empty">You\'re all caught up.</p>') +
          "</div>" +
        "</div>" +
        '<div class="owner-profile">' +
          '<div class="owner-avatar">' + TD.escapeHtml(TD.initials(doctor.replace(/^Dr\.?\s*/i, ""))) + "</div>" +
          "<div>" +
            '<div class="owner-profile-name">' + TD.escapeHtml(doctor) + "</div>" +
            '<div class="owner-profile-role">Clinic Owner</div>' +
          "</div>" +
        "</div>" +
      "</div>";

    var backdrop = document.createElement("div");
    backdrop.className = "sidebar-backdrop";

    document.body.classList.add("owner-layout");
    host.replaceWith(sidebar, topbar, backdrop);

    /* keep the highlighted section in step when the page hash changes */
    function markSections() {
      Array.prototype.forEach.call(sidebar.querySelectorAll(".sidebar-section"), function (a) {
        var on = a.getAttribute("href").split("#")[1] === (window.location.hash.slice(1) || "overview");
        a.classList.toggle("active", on);
        if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
    }
    window.addEventListener("hashchange", function () {
      markSections();
      document.body.classList.remove("sidebar-open"); /* phone menu closes after picking a section */
    });
    window.addEventListener("td:section", markSections);

    sidebar.addEventListener("click", function (event) {
      var toggle = event.target.closest(".sidebar-toggle");
      if (!toggle) return;
      var group = toggle.parentNode;
      var open = !group.classList.contains("open");
      group.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      var state = TD.load(OPEN_KEY, {});
      state[toggle.getAttribute("data-group")] = open;
      TD.save(OPEN_KEY, state);
    });

    document.getElementById("menuBtn").addEventListener("click", function () {
      document.body.classList.toggle("sidebar-open");
    });

    backdrop.addEventListener("click", function () {
      document.body.classList.remove("sidebar-open");
    });

    document.getElementById("logoutLink").addEventListener("click", function (event) {
      event.preventDefault();
      logout();
    });

    var panel = document.getElementById("notifyPanel");
    var bell = document.getElementById("notifyBtn");
    bell.setAttribute("aria-expanded", "false");
    bell.setAttribute("aria-controls", "notifyPanel");

    TD.toggleNotifications = function (show) {
      panel.hidden = show === undefined ? !panel.hidden : !show;
      bell.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
    };

    bell.addEventListener("click", function (event) {
      event.stopPropagation();
      TD.toggleNotifications();
    });

    panel.addEventListener("click", function (event) {
      var item = event.target.closest("[data-go]");
      if (item) TD.open(item.getAttribute("data-go"), item.getAttribute("data-id"));
    });

    document.addEventListener("click", function (event) {
      if (!panel.hidden && !panel.contains(event.target) && !event.target.closest("[data-open-notifications]")) {
        TD.toggleNotifications(false);
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden) {
        TD.toggleNotifications(false);
        bell.focus();
      }
    });
  }

  TD.toast = toast;
  TD.dialog = dialog;
  TD.icon = icon;
  TD.ownerNotifications = ownerNotifications;
  TD.notificationHtml = notificationHtml;
  TD.pendingDocRequests = pendingDocRequests;

  document.addEventListener("DOMContentLoaded", renderHeader);
})();