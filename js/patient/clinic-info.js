/* =====================================
   TanDEM - CLINIC INFO
   Clinic details come from Clinic Settings (clinic-settings.js
   fills every data-clinic field). The services list and starting
   prices come from the owner's Services page.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;

  function isConsultation(name) {
    return String(name || "").toLowerCase().indexOf("consultation") !== -1;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var active = TD.getProcedures().filter(function (p) { return p.active !== false; });

    document.getElementById("serviceList").innerHTML = active.length
      ? active.map(function (p) {
        var price = isConsultation(p.name)
          ? "Consultation fee"
          : "Starts at " + TD.formatPeso(p.price);
        return (
          '<div class="info-row"><span class="label"><strong>' + TD.escapeHtml(p.name) + "</strong>" +
          (p.description ? '<small class="entry-sub">' + TD.escapeHtml(p.description) + "</small>" : "") +
          '</span><span class="value">' + TD.escapeHtml(price) + "</span></div>"
        );
      }).join("")
      : '<p class="text-muted">No services are listed right now. Please call the clinic.</p>';
  });
})();
