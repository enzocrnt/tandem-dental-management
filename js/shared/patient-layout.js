/* =====================================
   TanDEM - PATIENT LAYOUT
   Replaces the top header with a left sidebar.
   Keeps the same ids (headerName, headerAvatar) so each
   page's own script can still fill in the patient's name.
   Must load BEFORE the page's own script.
===================================== */

(function () {
  "use strict";

  var SESSION_KEY = "tandemPatientSession";

  /* ---------- patient session ----------
     No session -> patient login. */
  var session = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch (e) {
    session = null;
  }
  if (!session) {
    window.location.replace("login.html");
    return;
  }

  var header = document.querySelector(".patient-header");
  if (!header) return;

  var ICONS = {
    dashboard: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    book: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };

  function icon(name) {
    return (
      '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ICONS[name] + "</svg>"
    );
  }

  var NAV = [
    { icon: "dashboard", label: "Dashboard", href: "dashboard.html" },
    { icon: "book", label: "Book Appointment", href: "book-appointment.html" },
    { icon: "profile", label: "Profile", href: "profile.html" }
  ];

  /* reuse whatever the page already marked as active */
  var activeLink = header.querySelector(".patient-nav a.active");
  var activeHref = activeLink ? activeLink.getAttribute("href") : "dashboard.html";

  var logoImg = header.querySelector(".patient-brand img");
  var logoSrc = logoImg ? logoImg.getAttribute("src") : "../../assets/images/logo.png";

  var nameNode = header.querySelector("#headerName");
  var avatarNode = header.querySelector("#headerAvatar");
  var name = nameNode ? nameNode.textContent.trim() : "Patient";
  var avatar = avatarNode ? avatarNode.textContent.trim() : "P";

  var links = NAV.map(function (item) {
    var on = item.href === activeHref;
    return (
      '<a href="' + item.href + '" class="sidebar-link' + (on ? " active" : "") + '"' +
      (on ? ' aria-current="page"' : "") + ">" +
      icon(item.icon) + "<span>" + item.label + "</span></a>"
    );
  }).join("");

  var sidebar = document.createElement("aside");
  sidebar.className = "patient-sidebar";
  sidebar.innerHTML =
    '<a href="dashboard.html" class="sidebar-brand">' +
      '<img src="' + logoSrc + '" alt="TanDEM Logo">' +
      "<span>TanDEM</span>" +
    "</a>" +
    '<nav class="sidebar-nav" aria-label="Patient navigation">' + links + "</nav>" +
    '<a href="profile.html" class="sidebar-user">' +
      '<div class="patient-avatar" id="headerAvatar">' + avatar + "</div>" +
      "<div>" +
        '<div class="patient-user-name" id="headerName">' + name + "</div>" +
        '<div class="patient-user-role">Patient</div>' +
      "</div>" +
    "</a>" +
    '<a href="login.html" class="sidebar-link sidebar-logout" id="logoutLink">' +
      icon("logout") + "<span>Log Out</span></a>";

  /* slim bar that only shows on phones/tablets */
  var topbar = document.createElement("header");
  topbar.className = "patient-topbar";
  topbar.innerHTML =
    '<button type="button" class="menu-button" id="menuBtn" aria-label="Open menu">' +
      icon("menu") + "</button>" +
    '<a href="dashboard.html" class="patient-brand">' +
      '<img src="' + logoSrc + '" alt="TanDEM Logo"><span>TanDEM</span></a>';

  var backdrop = document.createElement("div");
  backdrop.className = "sidebar-backdrop";

  document.body.classList.add("patient-layout");
  header.replaceWith(sidebar, topbar, backdrop);

  document.getElementById("menuBtn").addEventListener("click", function () {
    document.body.classList.toggle("sidebar-open");
  });

  document.getElementById("logoutLink").addEventListener("click", function () {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {
      /* storage unavailable: mockup keeps working */
    }
  });

  backdrop.addEventListener("click", function () {
    document.body.classList.remove("sidebar-open");
  });
})();