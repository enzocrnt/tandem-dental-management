/* =====================================
   TanDEM - OWNER LAYOUT
   Shared sidebar, top bar, toast and dialog.
   Also hides unpaid portal bookings from every owner page.
   Requires storage.js to load first.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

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
    { key: "patients", label: "Patients", href: "patients/patients.html", pages: ["patients/patient-profile.html"] },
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
    {
      key: "services", label: "Clinic",
      children: [
        { label: "Services", href: "services/procedures.html" }
      ]
    }
  ];

  /* true when the current page is this item (or one of its detail pages) */
  function isCurrent(item) {
    var path = window.location.pathname;
    return [item.href].concat(item.pages || []).some(function (href) {
      return href && path.slice(-("/pages/owner/" + href).length) === "/pages/owner/" + href;
    });
  }

  function navCounts() {
    var c = TD.counts(TD.getAppointments());
    var docs = (TD.getPatientRequests ? TD.getPatientRequests() : []).filter(function (r) {
      return (r.status || "pending") === "pending";
    }).length;
    return { reschedule: c.pendingRequests, verify: c.toVerify, docRequests: docs };
  }

  var OPEN_KEY = "tandemOwnerNavOpen";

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
    var counts = TD.counts(TD.getAppointments());
    var alerts = counts.pendingBookings + counts.pendingRequests + counts.toVerify;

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

      var hasCurrent = item.children.some(isCurrent) || item.key === active;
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
            item.children.map(function (child) { return link(child, "sidebar-sublink", ""); }).join("") +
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
      '<a href="' + TD.url("../patient/login.html") + '" class="sidebar-link sidebar-logout">' +
        icon("logout") + "<span>Log Out</span></a>";

    var topbar = document.createElement("header");
    topbar.className = "owner-topbar";
    topbar.innerHTML =
      '<button type="button" class="menu-button" id="menuBtn" aria-label="Open menu">' +
        icon("menu") + "</button>" +
      '<div class="topbar-actions">' +
        '<button type="button" class="notification-button" id="notifyBtn" aria-label="Notifications">' +
          icon("bell") + (alerts ? '<span class="notification-dot"></span>' : "") +
        "</button>" +
        '<div class="owner-profile">' +
          '<div class="owner-avatar">MT</div>' +
          "<div>" +
            '<div class="owner-profile-name">Dr. Michelle Tan</div>' +
            '<div class="owner-profile-role">Clinic Owner</div>' +
          "</div>" +
        "</div>" +
      "</div>";

    var backdrop = document.createElement("div");
    backdrop.className = "sidebar-backdrop";

    document.body.classList.add("owner-layout");
    host.replaceWith(sidebar, topbar, backdrop);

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

    document.getElementById("notifyBtn").addEventListener("click", function () {
      toast(
        alerts
          ? alerts + " item" + (alerts === 1 ? "" : "s") + " need your attention. Check the dashboard."
          : "You're all caught up."
      );
    });
  }

  TD.toast = toast;
  TD.dialog = dialog;

  document.addEventListener("DOMContentLoaded", renderHeader);
})();