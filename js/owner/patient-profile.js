
/* =====================================
   TanDEM - OWNER PATIENT PROFILE
   Patient information, editing and appointment history.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patient = null;
    var appointments = [];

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

        // Date-only values are parsed locally to avoid timezone shifts.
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

    function appointmentMatches(appointment) {
        if (appointment.patientId && patient.id) {
            if (appointment.patientId === patient.id) return true;
        }

        return String(appointment.patientName || "").trim().toLowerCase() ===
            patientName(patient).trim().toLowerCase();
    }

    function renderPatient() {
        var name = patientName(patient);
        var email = patient.email || "—";
        var initials = TD.initials(name) || "P";

        el("patientName").textContent = name;
        el("patientId").textContent = "Patient ID: " + (patient.id || "—");

        el("patientAvatar").textContent = initials;
        el("summaryName").textContent = name;
        el("summaryEmail").textContent = email;

        el("infoName").textContent = name;
        el("infoEmail").textContent = email;
        el("infoPhone").textContent = patient.phone || "—";
        el("infoBirthdate").textContent =
            formatDate(patient.birthdate || patient.dateOfBirth);
        el("infoAddress").textContent = patient.address || "—";
        el("infoRegistered").textContent =
            formatDate(patient.createdAt || patient.registeredAt);

        el("patientStatus").textContent = patient.status || "Registered";
    }

    function renderAppointments() {
        var body = el("patientAppointments");

        var matching = appointments
            .filter(appointmentMatches)
            .slice()
            .sort(function (a, b) {
                var dateA = String(a.date || "");
                var dateB = String(b.date || "");
                return dateB.localeCompare(dateA);
            });

        if (!matching.length) {
            body.innerHTML =
                '<tr><td colspan="4"><div class="empty-state">' +
                "No appointment history found for this patient." +
                "</div></td></tr>";
            return;
        }

        body.innerHTML = matching.map(function (appointment) {
            return (
                "<tr>" +
                "<td>" + esc(formatDate(appointment.date)) + "</td>" +
                "<td>" + esc(appointment.procedure || "—") + "</td>" +
                "<td>" + TD.statusBadge(appointment) + "</td>" +
                '<td><a href="#" class="text-link" data-appointment="' +
                    esc(appointment.id) + '">View</a></td>' +
                "</tr>"
            );
        }).join("");
    }

    function openEditModal() {
        el("editName").value = patient.name || patient.fullName || "";
        el("editEmail").value = patient.email || "";
        el("editPhone").value = patient.phone || "";
        el("editBirthdate").value =
            patient.birthdate || patient.dateOfBirth || "";
        el("editAddress").value = patient.address || "";

        el("editPatientModal").classList.add("show");
    }

    function closeEditModal() {
        el("editPatientModal").classList.remove("show");
    }

    function savePatientChanges(event) {
        event.preventDefault();

        var name = el("editName").value.trim().replace(/\s+/g, " ");
        var email = el("editEmail").value.trim();
        var phone = el("editPhone").value.trim();

        if (name.length < 2) {
            el("editName").focus();
            alert("Please enter the patient's full name.");
            return;
        }

        if (email && !el("editEmail").checkValidity()) {
            el("editEmail").focus();
            alert("Please enter a valid email address.");
            return;
        }

        var updatedPatient = Object.assign({}, patient, {
            name: name,
            email: email,
            phone: phone,
            birthdate: el("editBirthdate").value,
            address: el("editAddress").value.trim()
        });

        var saved = TD.savePatient(updatedPatient);

        if (!saved) {
            alert("The patient information could not be saved.");
            return;
        }

        patient = saved;
        renderPatient();
        closeEditModal();
    }

    function init() {
        if (!TD || typeof TD.getSelectedPatient !== "function") {
            console.error("TanDEM patient storage functions are unavailable. Check storage.js.");
            return;
        }

        patient = TD.getSelectedPatient();

        if (!patient || !patient.id) {
            el("patientName").textContent = "Patient Not Found";
            el("patientId").textContent =
                "Please return to the Patient Directory and select a patient.";
            el("patientAppointments").innerHTML =
                '<tr><td colspan="4"><div class="empty-state">' +
                "No patient is currently selected." +
                "</div></td></tr>";

            el("editPatientBtn").disabled = true;
            return;
        }

        appointments = TD.getAppointments();

        if (!Array.isArray(appointments)) appointments = [];

        renderPatient();
        renderAppointments();

        el("editPatientBtn").addEventListener("click", openEditModal);
        el("cancelEditPatient").addEventListener("click", closeEditModal);
        el("editPatientForm").addEventListener("submit", savePatientChanges);

        el("editPatientModal").addEventListener("click", function (event) {
            if (event.target === el("editPatientModal")) {
                closeEditModal();
            }
        });

        el("patientAppointments").addEventListener("click", function (event) {
            var link = event.target.closest("[data-appointment]");
            if (!link) return;

            event.preventDefault();

            TD.open(
                "appointments/appointment-details.html",
                link.getAttribute("data-appointment")
            );
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
