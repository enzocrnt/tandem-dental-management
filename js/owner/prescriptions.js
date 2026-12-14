
(() => {
    const $ = (id) => document.getElementById(id);
    let prescriptions = [];
    let editingId = null;

    const escapeHTML = (value = "") =>
        String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;",
            '"': "&quot;", "'": "&#39;"
        })[char]);

    const today = () => new Date().toISOString().slice(0, 10);

    const formatDate = (value) => {
        if (!value) return "—";
        const date = new Date(`${value}T00:00:00`);
        return Number.isNaN(date.getTime())
            ? escapeHTML(value)
            : date.toLocaleDateString("en-PH", {
                year: "numeric", month: "short", day: "numeric"
            });
    };

    const patients = () => TD.getPatients() || [];

    function patientName(id) {
        const found = patients().find(p => String(p.id) === String(id));
        return found?.name || "Unknown Patient";
    }

    function populatePatientOptions(selectedId = "") {
        $("prescriptionPatient").innerHTML =
            `<option value="">Select patient</option>` +
            patients().map(p => `
                <option value="${escapeHTML(p.id)}" ${String(p.id) === String(selectedId) ? "selected" : ""}>
                    ${escapeHTML(p.name)}
                </option>
            `).join("");
    }

    function loadPrescriptions() {
        prescriptions = TD.getPrescriptions() || [];
        render();
    }

    function render() {
        const search = $("prescriptionSearch").value.trim().toLowerCase();
        const filter = $("prescriptionStatusFilter").value;

        const filtered = prescriptions.filter(record => {
            const text = [
                record.id,
                patientName(record.patientId),
                record.medication,
                record.prescribedBy
            ].join(" ").toLowerCase();

            return text.includes(search) &&
                (filter === "all" || record.status === filter);
        });

        $("totalPrescriptions").textContent = prescriptions.length;
        $("issuedPrescriptions").textContent =
            prescriptions.filter(p => p.status === "issued").length;
        $("draftPrescriptions").textContent =
            prescriptions.filter(p => p.status === "draft").length;
        $("prescriptionPatients").textContent =
            new Set(prescriptions.map(p => p.patientId)).size;

        $("prescriptionsTable").innerHTML = filtered.length
            ? filtered.map(record => `
                <tr>
                    <td>${escapeHTML(record.reference || record.id || "—")}</td>
                    <td>${escapeHTML(patientName(record.patientId))}</td>
                    <td>${formatDate(record.date)}</td>
                    <td>
                        <strong>${escapeHTML(record.medication || "")}</strong>
                        <div class="table-subtext">${escapeHTML(record.strength || "")}</div>
                    </td>
                    <td>${escapeHTML(record.prescribedBy || "—")}</td>
                    <td>
                        <span class="status-badge ${escapeHTML(record.status || "draft")}">
                            ${escapeHTML(record.status || "Draft")}
                        </span>
                    </td>
                    <td>
                        <button type="button" class="btn btn-outline btn-sm" data-edit="${escapeHTML(record.id)}">Edit</button>
                        <button type="button" class="btn btn-outline btn-sm" data-delete="${escapeHTML(record.id)}">Delete</button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7"><div class="empty-state">No prescriptions found.</div></td></tr>`;
    }

    function openModal(record = null) {
        editingId = record?.id || null;
        $("prescriptionModalTitle").textContent =
            record ? "Edit Prescription" : "New Prescription";

        populatePatientOptions(record?.patientId || "");
        $("prescriptionDate").value = record?.date || today();
        $("prescriptionStatus").value = record?.status || "draft";
        $("medicationName").value = record?.medication || "";
        $("medicationStrength").value = record?.strength || "";
        $("medicationForm").value = record?.form || "";
        $("medicationDirections").value = record?.directions || "";
        $("medicationQuantity").value = record?.quantity || "";
        $("prescriptionInstructions").value = record?.instructions || "";
        $("prescribedBy").value = record?.prescribedBy || "";

        $("prescriptionModal").style.display = "flex";
    }

    function closeModal() {
        $("prescriptionModal").style.display = "none";
        $("prescriptionForm").reset();
        editingId = null;
    }

    $("newPrescriptionBtn").addEventListener("click", () => openModal());
    $("cancelPrescription").addEventListener("click", closeModal);
    $("prescriptionSearch").addEventListener("input", render);
    $("prescriptionStatusFilter").addEventListener("change", render);

    $("prescriptionsTable").addEventListener("click", (event) => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            const record = prescriptions.find(
                p => String(p.id) === editButton.dataset.edit
            );
            if (record) openModal(record);
        }

        if (deleteButton) {
            const record = prescriptions.find(
                p => String(p.id) === deleteButton.dataset.delete
            );

            if (record && confirm("Delete this prescription record?")) {
                TD.deletePrescription(record.id);
                loadPrescriptions();
            }
        }
    });

    $("prescriptionForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const record = {
            id: editingId || undefined,
            patientId: $("prescriptionPatient").value,
            date: $("prescriptionDate").value,
            status: $("prescriptionStatus").value,
            medication: $("medicationName").value.trim(),
            strength: $("medicationStrength").value.trim(),
            form: $("medicationForm").value.trim(),
            directions: $("medicationDirections").value.trim(),
            quantity: $("medicationQuantity").value.trim(),
            instructions: $("prescriptionInstructions").value.trim(),
            prescribedBy: $("prescribedBy").value.trim()
        };

        TD.savePrescription(record);
        closeModal();
        loadPrescriptions();
    });

    $("prescriptionModal").addEventListener("click", (event) => {
        if (event.target === $("prescriptionModal")) closeModal();
    });

    populatePatientOptions();
    loadPrescriptions();
})();
