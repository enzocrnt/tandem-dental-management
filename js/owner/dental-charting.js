
/* =====================================
   TanDEM - OWNER DENTAL CHARTING
   Interactive adult dental chart.
   Saves individual tooth entries per patient.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patient = null;
    var chartRecords = [];
    var selectedTooth = null;

    function el(id) {
        return document.getElementById(id);
    }

    function setStatus(text, badgeClass) {
        var badge = el("chartStatus");
        badge.textContent = text;
        badge.className = "badge " + badgeClass;
    }

    function getPatientName(record) {
        return record.name || record.fullName || "Unnamed Patient";
    }

    function findToothRecord(toothNumber) {
        return chartRecords.find(function (record) {
            return String(record.toothNumber) === String(toothNumber);
        }) || null;
    }

    function updateToothButtons() {
        document.querySelectorAll("[data-tooth]").forEach(function (button) {
            var number = button.getAttribute("data-tooth");
            var record = findToothRecord(number);

            button.classList.toggle("selected", String(number) === String(selectedTooth));
            button.classList.toggle("has-condition", Boolean(
                record && record.condition &&
                record.condition !== "healthy"
            ));

            button.title = record
                ? "Tooth " + number + ": " + record.condition
                : "Tooth " + number + ": No entry";

            button.setAttribute(
                "aria-label",
                "Tooth " + number + (record ? ", " + record.condition : "")
            );
        });
    }

    function selectTooth(toothNumber) {
        selectedTooth = String(toothNumber);

        var record = findToothRecord(selectedTooth);

        el("selectedTooth").value = selectedTooth;
        el("toothCondition").value = record ? record.condition || "" : "";
        el("toothNotes").value = record ? record.notes || "" : "";

        updateToothButtons();
    }

    function loadChart() {
        chartRecords = TD.getDentalCharting(patient.id);

        if (!Array.isArray(chartRecords)) {
            chartRecords = [];
        }

        updateToothButtons();
    }

    function saveTooth(event) {
        event.preventDefault();

        if (!selectedTooth) {
            alert("Please select a tooth first.");
            return;
        }

        var condition = el("toothCondition").value;
        var notes = el("toothNotes").value.trim();

        if (!condition) {
            alert("Please select a charting status.");
            el("toothCondition").focus();
            return;
        }

        var existing = findToothRecord(selectedTooth);

        var data = {
            patientId: patient.id,
            toothNumber: selectedTooth,
            condition: condition,
            notes: notes
        };

        if (existing && existing.id) {
            data.id = existing.id;
        }

        setStatus("Saving...", "badge-info");

        var saved = TD.saveDentalCharting(data);

        if (!saved) {
            setStatus("Save Failed", "badge-danger");
            alert("The tooth entry could not be saved.");
            return;
        }

        loadChart();
        selectTooth(selectedTooth);
        setStatus("Saved", "badge-success");
    }

    function clearTooth() {
        if (!selectedTooth) {
            alert("Please select a tooth first.");
            return;
        }

        var existing = findToothRecord(selectedTooth);

        if (existing && existing.id) {
            TD.deleteDentalCharting(existing.id);
        }

        chartRecords = chartRecords.filter(function (record) {
            return String(record.toothNumber) !== String(selectedTooth);
        });

        el("toothCondition").value = "";
        el("toothNotes").value = "";

        updateToothButtons();
        setStatus("Saved", "badge-success");
    }

    function init() {
        if (!TD || typeof TD.getSelectedPatient !== "function") {
            console.error("TanDEM patient storage functions are unavailable.");
            return;
        }

        patient = TD.getSelectedPatient();

        if (!patient || !patient.id) {
            el("chartPatientName").textContent =
                "No patient selected. Please return to the Patient Directory.";

            document.querySelectorAll("#toothForm input, #toothForm select, #toothForm textarea, #toothForm button")
                .forEach(function (field) {
                    field.disabled = true;
                });

            document.querySelectorAll("[data-tooth]").forEach(function (button) {
                button.disabled = true;
            });

            setStatus("No Patient", "badge-danger");
            return;
        }

        el("chartPatientName").textContent =
            "Dental chart for " + getPatientName(patient) + ".";

        loadChart();
        setStatus("Saved", "badge-success");

        document.querySelectorAll("[data-tooth]").forEach(function (button) {
            button.addEventListener("click", function () {
                selectTooth(button.getAttribute("data-tooth"));
            });
        });

        el("toothForm").addEventListener("submit", saveTooth);
        el("clearTooth").addEventListener("click", clearTooth);

        el("toothForm").addEventListener("input", function () {
            if (selectedTooth) {
                setStatus("Unsaved Changes", "badge-warning");
            }
        });

        el("toothForm").addEventListener("change", function () {
            if (selectedTooth) {
                setStatus("Unsaved Changes", "badge-warning");
            }
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
