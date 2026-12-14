
/* =====================================
   TanDEM - OWNER DENTAL NOTES
   Add, edit, filter and delete patient notes.
===================================== */

(function () {
    "use strict";

    var TD = window.TD;
    var patient = null;
    var notes = [];
    var editingNoteId = null;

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
            consultation: "Consultation",
            examination: "Examination",
            procedure: "Procedure",
            "follow-up": "Follow-up",
            other: "Other"
        };

        return labels[type] || "Other";
    }

    function loadNotes() {
        notes = TD.getDentalNotes(patient.id);

        if (!Array.isArray(notes)) notes = [];

        notes.sort(function (a, b) {
            return String(b.date || b.createdAt || "")
                .localeCompare(String(a.date || a.createdAt || ""));
        });
    }

    function renderNotes() {
        var container = el("dentalNotesList");
        var filter = el("notesFilter").value;

        var visible = notes.filter(function (note) {
            return filter === "all" || note.type === filter;
        });

        if (!visible.length) {
            container.innerHTML =
                '<div class="empty-state"><p>' +
                (notes.length
                    ? "No notes match the selected type."
                    : "No clinical notes have been recorded yet.") +
                "</p></div>";
            return;
        }

        container.innerHTML = visible.map(function (note) {
            return (
                '<article class="card" style="margin-bottom:14px">' +
                    '<div class="card-body">' +
                        '<div class="row" style="justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
                            '<div>' +
                                '<h3>' + esc(typeLabel(note.type)) + '</h3>' +
                                '<p class="section-description">' + esc(formatDate(note.date)) +
                                (note.recordedBy ? " · " + esc(note.recordedBy) : "") +
                                '</p>' +
                            '</div>' +
                            '<span class="badge badge-info">' + esc(typeLabel(note.type)) + '</span>' +
                        '</div>' +

                        '<div style="margin-top:14px">' +
                            '<strong>Clinical Findings</strong>' +
                            '<p>' + esc(note.note || note.clinicalFindings || "—") + '</p>' +
                        '</div>' +

                        (note.treatmentProvided
                            ? '<div style="margin-top:12px"><strong>Treatment or Procedure</strong><p>' +
                                esc(note.treatmentProvided) + '</p></div>'
                            : '') +

                        (note.clinicalPlan
                            ? '<div style="margin-top:12px"><strong>Plan and Recommendations</strong><p>' +
                                esc(note.clinicalPlan) + '</p></div>'
                            : '') +

                        (note.followUpDate
                            ? '<div style="margin-top:12px"><strong>Follow-up Date</strong><p>' +
                                esc(formatDate(note.followUpDate)) + '</p></div>'
                            : '') +

                        '<div class="form-actions">' +
                            '<button type="button" class="btn btn-outline btn-sm" data-edit-note="' +
                                esc(note.id) + '">Edit</button>' +
                            '<button type="button" class="btn btn-outline btn-sm" data-delete-note="' +
                                esc(note.id) + '">Delete</button>' +
                        '</div>' +
                    '</div>' +
                '</article>'
            );
        }).join("");
    }

    function resetForm() {
        editingNoteId = null;
        el("dentalNotesForm").reset();
        el("noteDate").value = TD.todayIso();

        var button = el("dentalNotesForm").querySelector('[type="submit"]');
        button.textContent = "Save Clinical Note";
    }

    function editNote(id) {
        var note = notes.find(function (item) {
            return String(item.id) === String(id);
        });

        if (!note) return;

        editingNoteId = note.id;

        el("noteDate").value = note.date || "";
        el("noteType").value = note.type || "";
        el("clinicalFindings").value =
            note.note || note.clinicalFindings || "";
        el("treatmentProvided").value = note.treatmentProvided || "";
        el("clinicalPlan").value = note.clinicalPlan || "";
        el("followUpDate").value = note.followUpDate || "";
        el("recordedBy").value = note.recordedBy || "";

        var button = el("dentalNotesForm").querySelector('[type="submit"]');
        button.textContent = "Update Clinical Note";

        el("dentalNotesForm").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function saveNote(event) {
        event.preventDefault();

        var findings = el("clinicalFindings").value.trim();

        if (!el("noteDate").value || !el("noteType").value || !findings) {
            alert("Please complete the date, note type, and clinical findings.");
            return;
        }

        var data = {
            patientId: patient.id,
            date: el("noteDate").value,
            type: el("noteType").value,
            note: findings,
            clinicalFindings: findings,
            treatmentProvided: el("treatmentProvided").value.trim(),
            clinicalPlan: el("clinicalPlan").value.trim(),
            followUpDate: el("followUpDate").value,
            recordedBy: el("recordedBy").value.trim()
        };

        if (editingNoteId) {
            data.id = editingNoteId;
        }

        var saved = TD.saveDentalNote(data);

        if (!saved) {
            alert("The clinical note could not be saved.");
            return;
        }

        loadNotes();
        renderNotes();
        resetForm();
    }

    function deleteNote(id) {
        var note = notes.find(function (item) {
            return String(item.id) === String(id);
        });

        if (!note) return;

        if (!confirm("Delete this clinical note?")) return;

        TD.deleteDentalNote(id);

        if (String(editingNoteId) === String(id)) {
            resetForm();
        }

        loadNotes();
        renderNotes();
    }

    function init() {
        if (!TD || typeof TD.getSelectedPatient !== "function") {
            console.error("TanDEM patient storage functions are unavailable.");
            return;
        }

        patient = TD.getSelectedPatient();

        if (!patient || !patient.id) {
            el("notesPatientName").textContent =
                "No patient selected. Return to the Patient Directory.";

            el("dentalNotesForm").querySelectorAll("input, select, textarea, button")
                .forEach(function (field) {
                    field.disabled = true;
                });

            return;
        }

        el("notesPatientName").textContent =
            "Clinical notes for " + patientName(patient) + ".";

        el("noteDate").value = TD.todayIso();

        loadNotes();
        renderNotes();

        el("dentalNotesForm").addEventListener("submit", saveNote);

        el("dentalNotesForm").addEventListener("reset", function () {
            editingNoteId = null;
            window.setTimeout(function () {
                el("noteDate").value = TD.todayIso();
                el("dentalNotesForm").querySelector('[type="submit"]').textContent =
                    "Save Clinical Note";
            }, 0);
        });

        el("notesFilter").addEventListener("change", renderNotes);

        el("dentalNotesList").addEventListener("click", function (event) {
            var editButton = event.target.closest("[data-edit-note]");
            var deleteButton = event.target.closest("[data-delete-note]");

            if (editButton) {
                editNote(editButton.getAttribute("data-edit-note"));
            }

            if (deleteButton) {
                deleteNote(deleteButton.getAttribute("data-delete-note"));
            }
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
