
/* =====================================
   TanDEM - OWNER MEDICAL HISTORY
   Loads, edits and saves a patient's
   medical history in localStorage.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patient = null;
    var medicalRecord = null;

    function el(id) {
        return document.getElementById(id);
    }

    function setStatus(text, badgeClass) {
        var badge = el("medicalRecordStatus");

        badge.textContent = text;
        badge.className = "badge " + badgeClass;
    }

    function getPatientName(record) {
        return record.name || record.fullName || "Unnamed Patient";
    }

    function loadForm(record) {
        el("bloodType").value = record.bloodType || "";
        el("emergencyContact").value = record.emergencyContact || "";
        el("emergencyPhone").value = record.emergencyPhone || "";
        el("lastUpdated").value = record.lastUpdated || "";

        el("medicalConditions").value = record.medicalConditions || "";
        el("allergies").value = record.allergies || "";
        el("medications").value = record.medications || "";
        el("surgeries").value = record.surgeries || "";
        el("otherHistory").value = record.otherHistory || "";

        el("historyReviewed").checked = record.historyReviewed === true;
    }

    function getFormData() {
        return {
            patientId: patient.id,
            bloodType: el("bloodType").value,
            emergencyContact: el("emergencyContact").value.trim(),
            emergencyPhone: el("emergencyPhone").value.trim(),
            lastUpdated: el("lastUpdated").value,

            medicalConditions: el("medicalConditions").value.trim(),
            allergies: el("allergies").value.trim(),
            medications: el("medications").value.trim(),
            surgeries: el("surgeries").value.trim(),
            otherHistory: el("otherHistory").value.trim(),

            historyReviewed: el("historyReviewed").checked
        };
    }

    function loadMedicalHistory() {
        var records = TD.getMedicalHistory(patient.id);

        if (!Array.isArray(records)) {
            records = [];
        }

        // Use the latest record if more than one exists.
        records.sort(function (a, b) {
            var dateA = new Date(a.updatedAt || a.createdAt || 0).getTime();
            var dateB = new Date(b.updatedAt || b.createdAt || 0).getTime();

            return dateB - dateA;
        });

        medicalRecord = records.length ? records[0] : null;

        if (medicalRecord) {
            loadForm(medicalRecord);
            setStatus("Saved", "badge-success");
        } else {
            loadForm({});
            el("lastUpdated").value = TD.todayIso();
            setStatus("Not Saved", "badge-info");
        }
    }

    function saveMedicalHistory(event) {
        event.preventDefault();

        var data = getFormData();
        var saved;

        setStatus("Saving...", "badge-info");

        if (medicalRecord && medicalRecord.id) {
            saved = TD.saveMedicalHistory(
                Object.assign({}, medicalRecord, data)
            );
        } else {
            saved = TD.saveMedicalHistory(data);
        }

        if (!saved) {
            setStatus("Save Failed", "badge-danger");
            alert("The medical history could not be saved. Please try again.");
            return;
        }

        medicalRecord = saved;

        setStatus("Saved", "badge-success");
    }

    function init() {
        if (!TD || typeof TD.getSelectedPatient !== "function") {
            console.error("TanDEM patient storage functions are unavailable.");
            return;
        }

        patient = TD.getSelectedPatient();

        if (!patient || !patient.id) {
            el("medicalPatientName").textContent =
                "No patient selected. Please return to the Patient Directory.";

            el("medicalHistoryForm").querySelectorAll("input, select, textarea, button")
                .forEach(function (field) {
                    field.disabled = true;
                });

            setStatus("No Patient", "badge-danger");
            return;
        }

        el("medicalPatientName").textContent =
            "Medical information for " + getPatientName(patient) + ".";

        loadMedicalHistory();

        el("medicalHistoryForm").addEventListener(
            "submit",
            saveMedicalHistory
        );

        // Show an unsaved status when the user changes any field.
        el("medicalHistoryForm").addEventListener("input", function () {
            setStatus("Unsaved Changes", "badge-warning");
        });

        el("medicalHistoryForm").addEventListener("change", function () {
            setStatus("Unsaved Changes", "badge-warning");
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
