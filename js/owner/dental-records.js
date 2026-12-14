
/* =====================================
   TanDEM - OWNER DENTAL RECORDS
   Patient record library and metadata management.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patient = null;
    var records = [];

    function el(id) {
        return document.getElementById(id);
    }

    function esc(value) {
        return TD.escapeHtml(value == null ? "" : value);
    }

    function patientName(record) {
        return record.name || record.fullName || "Unnamed Patient";
    }

    function formatDate(value) {
        if (!value) return "—";

        var date = /^\d{4}-\d{2}-\d{2}$/.test(value)
            ? TD.parseDate(value)
            : new Date(value);

        if (isNaN(date.getTime())) return "—";

        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

    function typeLabel(type) {
        var labels = {
            document: "Document",
            imaging: "Imaging",
            laboratory: "Laboratory",
            referral: "Referral",
            other: "Other"
        };

        return labels[type] || "Other";
    }

    function loadRecords() {
        records = TD.getDentalRecords(patient.id);

        if (!Array.isArray(records)) records = [];

        records.sort(function (a, b) {
            return String(b.date || b.createdAt || "")
                .localeCompare(String(a.date || a.createdAt || ""));
        });
    }

    function updateStatistics() {
        el("totalRecords").textContent = records.length;

        el("documentRecords").textContent = records.filter(function (record) {
            return record.type === "document";
        }).length;

        el("imagingRecords").textContent = records.filter(function (record) {
            return record.type === "imaging";
        }).length;

        el("otherRecords").textContent = records.filter(function (record) {
            return ["laboratory", "referral", "other"].indexOf(record.type) !== -1;
        }).length;
    }

    function renderRecords() {
        var body = el("recordsTable");
        var query = el("recordSearch").value.trim().toLowerCase();
        var filter = el("recordTypeFilter").value;

        var visible = records.filter(function (record) {
            var matchesType = filter === "all" || record.type === filter;

            var searchable = [
                record.title,
                record.description,
                record.type,
                record.addedBy,
                record.attachmentName
            ].join(" ").toLowerCase();

            return matchesType && (!query || searchable.indexOf(query) !== -1);
        });

        if (!visible.length) {
            body.innerHTML =
                '<tr><td colspan="6"><div class="empty-state">' +
                (records.length
                    ? "No records match your search or filter."
                    : "No records have been added yet.") +
                "</div></td></tr>";
            return;
        }

        body.innerHTML = visible.map(function (record) {
            return (
                "<tr>" +
                    '<td><span class="table-patient">' + esc(record.title) + "</span>" +
                    (record.attachmentName
                        ? '<span class="table-subtext">' + esc(record.attachmentName) + "</span>"
                        : "") +
                    "</td>" +
                    "<td><span class=\"badge badge-info\">" +
                        esc(typeLabel(record.type)) + "</span></td>" +
                    "<td>" + esc(formatDate(record.date)) + "</td>" +
                    "<td>" + esc(record.description || "—") + "</td>" +
                    "<td>" + esc(record.addedBy || "Clinic") + "</td>" +
                    '<td><button type="button" class="btn btn-outline btn-sm" data-delete-record="' +
                        esc(record.id) + '">Delete</button></td>' +
                "</tr>"
            );
        }).join("");
    }

    function refresh() {
        loadRecords();
        updateStatistics();
        renderRecords();
    }

    function openModal() {
        el("recordForm").reset();
        el("recordDate").value = TD.todayIso();
        el("recordModal").classList.add("show");
    }

    function closeModal() {
        el("recordModal").classList.remove("show");
    }

    function saveRecord(event) {
        event.preventDefault();

        var title = el("recordTitle").value.trim();
        var type = el("recordType").value;
        var date = el("recordDate").value;

        if (!title || !type || !date) {
            alert("Please complete the record title, type, and date.");
            return;
        }

        var file = el("recordFile").files[0] || null;

        var data = {
            patientId: patient.id,
            title: title,
            type: type,
            date: date,
            description: el("recordDescription").value.trim(),
            attachmentName: file ? file.name : "",
            addedBy: "Clinic"
        };

        var saved = TD.saveDentalRecord(data);

        if (!saved) {
            alert("The patient record could not be saved.");
            return;
        }

        closeModal();
        refresh();
    }

    function deleteRecord(id) {
        var record = records.find(function (item) {
            return String(item.id) === String(id);
        });

        if (!record) return;

        if (!confirm("Delete the record \"" + record.title + "\"?")) return;

        TD.deleteDentalRecord(id);
        refresh();
    }

    function init() {
        if (!TD || typeof TD.getSelectedPatient !== "function") {
            console.error("TanDEM patient storage functions are unavailable.");
            return;
        }

        patient = TD.getSelectedPatient();

        if (!patient || !patient.id) {
            el("recordsPatientName").textContent =
                "No patient selected. Return to the Patient Directory.";

            el("addRecordBtn").disabled = true;
            return;
        }

        el("recordsPatientName").textContent =
            "Clinical documents and supporting records for " +
            patientName(patient) + ".";

        el("recordDate").value = TD.todayIso();

        refresh();

        el("addRecordBtn").addEventListener("click", openModal);
        el("cancelRecord").addEventListener("click", closeModal);
        el("recordForm").addEventListener("submit", saveRecord);

        el("recordModal").addEventListener("click", function (event) {
            if (event.target === el("recordModal")) {
                closeModal();
            }
        });

        el("recordSearch").addEventListener("input", renderRecords);
        el("recordTypeFilter").addEventListener("change", renderRecords);

        el("recordsTable").addEventListener("click", function (event) {
            var button = event.target.closest("[data-delete-record]");
            if (!button) return;

            deleteRecord(button.getAttribute("data-delete-record"));
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
