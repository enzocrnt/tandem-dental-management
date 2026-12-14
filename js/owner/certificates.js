
(() => {
    const $ = (id) => document.getElementById(id);
    let certificates = [];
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

    function typeLabel(type) {
        return ({
            "dental-attendance": "Dental Attendance",
            treatment: "Treatment Certificate",
            medical: "Medical Certificate",
            other: "Other"
        })[type] || type || "—";
    }

    function populatePatientOptions(selectedId = "") {
        $("certificatePatient").innerHTML =
            `<option value="">Select patient</option>` +
            patients().map(p => `
                <option value="${escapeHTML(p.id)}" ${String(p.id) === String(selectedId) ? "selected" : ""}>
                    ${escapeHTML(p.name)}
                </option>
            `).join("");
    }

    function loadCertificates() {
        certificates = TD.getCertificates() || [];
        render();
    }

    function render() {
        const search = $("certificateSearch").value.trim().toLowerCase();
        const filter = $("certificateStatusFilter").value;

        const filtered = certificates.filter(record => {
            const text = [
                record.id, patientName(record.patientId),
                typeLabel(record.type), record.purpose, record.issuer
            ].join(" ").toLowerCase();

            return text.includes(search) &&
                (filter === "all" || record.status === filter);
        });

        $("totalCertificates").textContent = certificates.length;
        $("draftCertificates").textContent =
            certificates.filter(c => c.status === "draft").length;
        $("issuedCertificates").textContent =
            certificates.filter(c => c.status === "issued").length;
        $("certificatePatients").textContent =
            new Set(certificates.map(c => c.patientId)).size;

        $("certificatesTable").innerHTML = filtered.length
            ? filtered.map(record => `
                <tr>
                    <td>${escapeHTML(record.reference || record.id || "—")}</td>
                    <td>${escapeHTML(patientName(record.patientId))}</td>
                    <td>${escapeHTML(typeLabel(record.type))}</td>
                    <td>${formatDate(record.date)}</td>
                    <td>${escapeHTML(record.issuer || "—")}</td>
                    <td><span class="status-badge ${escapeHTML(record.status || "draft")}">${escapeHTML(record.status || "Draft")}</span></td>
                    <td>
                        <button type="button" class="btn btn-outline btn-sm" data-edit="${escapeHTML(record.id)}">Edit</button>
                        <button type="button" class="btn btn-outline btn-sm" data-delete="${escapeHTML(record.id)}">Delete</button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7"><div class="empty-state">No certificates found.</div></td></tr>`;
    }

    function openModal(record = null) {
        editingId = record?.id || null;
        $("certificateModalTitle").textContent = record ? "Edit Certificate" : "Create Certificate";

        populatePatientOptions(record?.patientId || "");
        $("certificateType").value = record?.type || "";
        $("certificateDate").value = record?.date || today();
        $("visitDate").value = record?.visitDate || "";
        $("certificateStatus").value = record?.status || "draft";
        $("certificatePurpose").value = record?.purpose || "";
        $("certificateIssuer").value = record?.issuer || "";
        $("issuerCredentials").value = record?.credentials || "";

        $("certificateModal").style.display = "flex";
    }

    function closeModal() {
        $("certificateModal").style.display = "none";
        $("certificateForm").reset();
        editingId = null;
    }

    $("newCertificateBtn").addEventListener("click", () => openModal());
    $("cancelCertificate").addEventListener("click", closeModal);
    $("certificateSearch").addEventListener("input", render);
    $("certificateStatusFilter").addEventListener("change", render);

    $("certificatesTable").addEventListener("click", (event) => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            const record = certificates.find(c => String(c.id) === editButton.dataset.edit);
            if (record) openModal(record);
        }

        if (deleteButton) {
            const record = certificates.find(c => String(c.id) === deleteButton.dataset.delete);
            if (record && confirm("Delete this certificate record?")) {
                TD.deleteCertificate(record.id);
                loadCertificates();
            }
        }
    });

    $("certificateForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const record = {
            id: editingId || undefined,
            patientId: $("certificatePatient").value,
            type: $("certificateType").value,
            date: $("certificateDate").value,
            visitDate: $("visitDate").value,
            status: $("certificateStatus").value,
            purpose: $("certificatePurpose").value.trim(),
            issuer: $("certificateIssuer").value.trim(),
            credentials: $("issuerCredentials").value.trim()
        };

        TD.saveCertificate(record);
        closeModal();
        loadCertificates();
    });

    $("certificateModal").addEventListener("click", (event) => {
        if (event.target === $("certificateModal")) closeModal();
    });

    populatePatientOptions();
    loadCertificates();
})();
