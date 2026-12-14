
/* =====================================
   TanDEM - OWNER PATIENT DIRECTORY
   Patient list, statistics, search and sorting.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patients = [];
    var appointments = [];

    function el(id) {
        return document.getElementById(id);
    }

    function esc(value) {
        return TD.escapeHtml(value == null ? "" : value);
    }

    function patientName(patient) {
        return patient.name || patient.fullName || "Unnamed Patient";
    }

    function patientId(patient) {
        return patient.id || "—";
    }

    function formatRegistered(patient) {
        var date = patient.createdAt || patient.registeredAt;
        if (!date) return "—";

        var parsed = new Date(date);
        if (isNaN(parsed.getTime())) return "—";

        return parsed.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

    function isThisMonth(patient) {
        var value = patient.createdAt || patient.registeredAt;
        if (!value) return false;

        var date = new Date(value);
        var now = new Date();

        return !isNaN(date.getTime()) &&
            date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear();
    }

    function hasAppointment(patient) {
        return appointments.some(function (appointment) {
            if (appointment.patientId && patient.id) {
                if (appointment.patientId === patient.id) return true;
            }

            return String(appointment.patientName || "").trim().toLowerCase() ===
                patientName(patient).trim().toLowerCase();
        });
    }

    function hasClinicalRecords(patient) {
        if (!patient.id) return false;

        var getters = [
            TD.getMedicalHistory,
            TD.getDentalCharting,
            TD.getDentalNotes,
            TD.getDentalRecords,
            TD.getTreatmentPlans
        ];

        return getters.some(function (getter) {
            if (typeof getter !== "function") return false;

            var records = getter(patient.id);
            return Array.isArray(records) && records.length > 0;
        });
    }

    function updateStatistics() {
        el("totalPatients").textContent = patients.length;

        el("patientsWithAppointments").textContent =
            patients.filter(hasAppointment).length;

        el("patientsWithRecords").textContent =
            patients.filter(hasClinicalRecords).length;

        el("newPatients").textContent =
            patients.filter(isThisMonth).length;
    }

    function getFilteredPatients() {
        var query = el("patientSearch").value.trim().toLowerCase();
        var sort = el("patientSort").value;

        var result = patients.filter(function (patient) {
            var searchable = [
                patientName(patient),
                patientId(patient),
                patient.email || "",
                patient.phone || ""
            ].join(" ").toLowerCase();

            return !query || searchable.indexOf(query) !== -1;
        });

        result.sort(function (a, b) {
            if (sort === "newest" || sort === "oldest") {
                var dateA = new Date(a.createdAt || a.registeredAt || 0).getTime();
                var dateB = new Date(b.createdAt || b.registeredAt || 0).getTime();

                return sort === "newest" ? dateB - dateA : dateA - dateB;
            }

            return patientName(a).localeCompare(patientName(b));
        });

        return result;
    }

    function renderTable() {
        var body = el("patientsTable");
        var rows = getFilteredPatients();

        if (!rows.length) {
            body.innerHTML =
                '<tr><td colspan="7"><div class="empty-state">' +
                (patients.length
                    ? "No patients match your search."
                    : "No patient records have been registered yet.") +
                "</div></td></tr>";
            return;
        }

        body.innerHTML = rows.map(function (patient) {
            var count = appointments.filter(function (appointment) {
                if (appointment.patientId && patient.id) {
                    if (appointment.patientId === patient.id) return true;
                }

                return String(appointment.patientName || "").trim().toLowerCase() ===
                    patientName(patient).trim().toLowerCase();
            }).length;

            return (
                "<tr>" +
                '<td><span class="table-patient">' + esc(patientName(patient)) + "</span></td>" +
                "<td>" + esc(patientId(patient)) + "</td>" +
                "<td>" + esc(patient.email || "—") + "</td>" +
                "<td>" + esc(patient.phone || "—") + "</td>" +
                "<td>" + count + "</td>" +
                "<td>" + esc(formatRegistered(patient)) + "</td>" +
                '<td><a href="patient-profile.html" class="text-link" data-view="' +
                    esc(patient.id) + '">View Profile</a></td>' +
                "</tr>"
            );
        }).join("");
    }

    function refresh() {
        patients = TD.getPatients();
        appointments = TD.getAppointments();

        if (!Array.isArray(patients)) patients = [];
        if (!Array.isArray(appointments)) appointments = [];

        updateStatistics();
        renderTable();
    }

    document.addEventListener("DOMContentLoaded", function () {
        if (!TD || typeof TD.getPatients !== "function") {
            console.error("TanDEM patient storage functions are unavailable. Check storage.js.");
            return;
        }

        refresh();

        el("patientSearch").addEventListener("input", renderTable);
        el("patientSort").addEventListener("change", renderTable);

        el("clearPatientFilters").addEventListener("click", function () {
            el("patientSearch").value = "";
            el("patientSort").value = "name";
            renderTable();
        });

        el("patientsTable").addEventListener("click", function (event) {
            var link = event.target.closest("[data-view]");
            if (!link) return;

            event.preventDefault();

            var id = link.getAttribute("data-view");
            if (!id) return;

            TD.setSelectedPatient(id);
            window.location.href = "patient-profile.html";
        });
    });
})();
