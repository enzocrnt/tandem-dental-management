/* =====================================
   TanDEM - OWNER LAYOUT (header, toast, dialog)
   Every owner page has <div id="ownerHeader"></div> and sets
   <body data-nav="..." data-owner-base="...">.
   To add a nav link (e.g. Documents), add one line to NAV below.
   Needs storage.js loaded first.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  var NAV = [
    { key: "dashboard", label: "Dashboard", href: "dashboard.html" },
    { key: "appointments", label: "Appointments", href: "appointments/appointments.html" },
    { key: "requests", label: "Requests", href: "requests/rescheduling-requests.html" },
    { key: "schedule", label: "Schedule", href: "schedule/schedule.html" },
    { key: "payments", label: "Payments", href: "payments/payments.html" },
    { key: "patients", label: "Patients", href: "patients/patients.html" },
    { key: "services", label: "Services", href: "services/procedures.html" },
  ];

  /* ---------- toast ---------- */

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

  /* ---------- confirm dialog (optional text field) ----------
     TD.dialog({ title, text, confirmLabel, danger, field: { label, placeholder, required } },
               function (value) { ... }) */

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

  /* ---------- header ---------- */

  function renderHeader() {
    var host = document.getElementById("ownerHeader");
    if (!host) return;

    var active = document.body.getAttribute("data-nav");
    var c = TD.counts(TD.getAppointments());
    var alerts = c.pendingBookings + c.pendingRequests + c.toVerify;

    var links = NAV.map(function (item) {
      return (
        '<a href="' + TD.url(item.href) + '"' +
        (item.key === active ? ' class="active"' : "") + ">" +
        item.label + "</a>"
      );
    }).join("");

    var header = document.createElement("header");
    header.className = "owner-header";
    header.innerHTML =
      '<a href="' + TD.url("dashboard.html") + '" class="owner-brand">' +
      '<img src="' + TD.url("../../assets/images/logo.png") + '" alt="TanDEM Logo">' +
      "<span>TanDEM</span></a>" +
      '<nav class="owner-nav">' + links + "</nav>" +
      '<div class="owner-header-actions">' +
      '<button type="button" class="notification-button" id="notifyBtn" aria-label="Notifications">♧' +
      (alerts ? '<span class="notification-dot"></span>' : "") +
      "</button>" +
      '<div class="owner-profile"><div class="owner-avatar">MT</div>' +
      '<div><div class="owner-profile-name">Dr. Michelle Tan</div>' +
      '<div class="owner-profile-role">Clinic Owner</div></div></div>' +
      "</div>";

    host.replaceWith(header);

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
