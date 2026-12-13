/* =====================================
   TanDEM - OWNER PROCEDURES / SERVICES
   Add, edit and (de)activate procedures. Stored in tandemProcedures.
===================================== */

(function () {
  "use strict";

  var TD = window.TD;
  var esc = TD.escapeHtml;
  var list = [];
  var editingId = null;

  function el(id) {
    return document.getElementById(id);
  }

  function render() {
    var body = el("procTable");

    if (!list.length) {
      body.innerHTML = '<tr><td colspan="5"><div class="empty-state"><p>No procedures yet. Add your first one.</p></div></td></tr>';
      return;
    }

    body.innerHTML = list.map(function (p) {
      return (
        "<tr>" +
        '<td><span class="table-patient">' + esc(p.name) + "</span>" +
        '<span class="table-subtext">' + esc(p.description || "No description") + "</span></td>" +
        "<td>" + esc(p.duration) + " min</td>" +
        "<td>" + esc(TD.formatPeso(p.price)) + "</td>" +
        '<td><span class="badge ' + (p.active ? "badge-success" : "badge-neutral") + '">' +
        (p.active ? "Active" : "Inactive") + "</span></td>" +
        '<td><div class="btn-row">' +
        '<button type="button" class="btn btn-outline btn-sm" data-edit="' + esc(p.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-toggle="' + esc(p.id) + '">' +
        (p.active ? "Deactivate" : "Activate") + "</button></div></td>" +
        "</tr>"
      );
    }).join("");
  }

  function persist() {
    TD.saveProcedures(list);
    render();
  }

  function openModal(proc) {
    editingId = proc ? proc.id : null;
    el("procModalTitle").textContent = proc ? "Edit Procedure" : "Add Procedure";

    el("pName").value = proc ? proc.name : "";
    el("pDescription").value = proc ? proc.description || "" : "";
    el("pDuration").value = proc ? proc.duration : 30;
    el("pPrice").value = proc ? proc.price : "";
    el("pActive").checked = proc ? proc.active : true;

    ["pNameGroup", "pDurationGroup", "pPriceGroup"].forEach(function (id) {
      TD.setInvalid(id, false);
    });

    el("procModal").classList.add("show");
    el("pName").focus();
  }

  function closeModal() {
    el("procModal").classList.remove("show");
  }

  function handleSubmit(event) {
    event.preventDefault();

    var name = el("pName").value.trim().replace(/\s+/g, " ");
    var duration = Number(el("pDuration").value);
    var priceRaw = el("pPrice").value;
    var price = Number(priceRaw);

    var duplicate = list.some(function (p) {
      return p.id !== editingId && p.name.toLowerCase() === name.toLowerCase();
    });

    var nameMsg = !name ? "Please enter a name." : duplicate ? "A procedure with this name already exists." : "";
    var durationOk = el("pDuration").value !== "" && duration >= 15 && duration <= 240;
    var priceOk = priceRaw !== "" && price >= 0;

    TD.setInvalid("pNameGroup", Boolean(nameMsg), nameMsg);
    TD.setInvalid("pDurationGroup", !durationOk);
    TD.setInvalid("pPriceGroup", !priceOk);

    if (nameMsg || !durationOk || !priceOk) return;

    var data = {
      name: name,
      description: el("pDescription").value.trim(),
      duration: duration,
      price: price,
      active: el("pActive").checked,
    };

    if (editingId) {
      list.forEach(function (p) {
        if (p.id === editingId) {
          p.name = data.name;
          p.description = data.description;
          p.duration = data.duration;
          p.price = data.price;
          p.active = data.active;
        }
      });
      TD.toast("Procedure updated.");
    } else {
      data.id = "proc_" + Date.now();
      list.push(data);
      TD.toast("Procedure added.");
    }

    persist();
    closeModal();
  }

  document.addEventListener("DOMContentLoaded", function () {
    list = TD.getProcedures();
    render();

    el("addBtn").addEventListener("click", function () { openModal(null); });
    el("procCancel").addEventListener("click", closeModal);
    el("procModal").addEventListener("click", function (event) {
      if (event.target === el("procModal")) closeModal();
    });
    el("procForm").addEventListener("submit", handleSubmit);

    el("procTable").addEventListener("click", function (event) {
      var edit = event.target.closest("[data-edit]");
      if (edit) {
        var id = edit.getAttribute("data-edit");
        openModal(list.filter(function (p) { return p.id === id; })[0]);
        return;
      }

      var toggle = event.target.closest("[data-toggle]");
      if (toggle) {
        var tid = toggle.getAttribute("data-toggle");
        list.forEach(function (p) {
          if (p.id === tid) p.active = !p.active;
        });
        persist();
        TD.toast("Procedure status updated.");
      }
    });
  });
})();
