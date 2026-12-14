
(() => {
    const $ = (id) => document.getElementById(id);

    const escapeHTML = (value = "") =>
        String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

    const formatDate = (value) => {
        if (!value) return "—";

        const date = new Date(`${value}T00:00:00`);

        return Number.isNaN(date.getTime())
            ? escapeHTML(value)
            : date.toLocaleDateString("en-PH", {
                year: "numeric",
                month: "short",
                day: "numeric"
            });
    };

    const patients = () => TD.getPatients() || [];

    function getPatientName(patientId) {
        const patient = patients().find(
            p => String(p.id) === String(patientId)
        );

        return patient?.name || "Unknown Patient";
    }

    function getDocuments() {
        const prescriptions = (TD.getPrescriptions() || []).map(record => ({
            id: record.id,
            title: record.medicationName || "Prescription",
            patientId: record.patientId,
            type: "prescription",
            date: record.date,
            status: record.status || "draft",
            reference: record.reference || record.id,
            destination: "prescriptions.html"
        }));

        const certificates = (TD.getCertificates() || []).map(record => ({
            id: record.id,
            title: getCertificateLabel(record.type),
            patientId: record.patientId,
            type: "certificate",
            date: record.date,
            status: record.status || "draft",
            reference: record.reference || record.id,
            destination: "certificates.html"
        }));

        const otherDocuments = (TD.getDocuments() || []).map(record => ({
            id: record.id,
            title: record.title || record.name || "Document",
            patientId: record.patientId,
            type: "other",
            date: record.date || record.createdAt,
            status: record.status || "recorded",
            reference: record.id,
            destination: null
        }));

        return [...prescriptions, ...certificates, ...otherDocuments]
            .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    }

    function getCertificateLabel(type) {
        return ({
            "dental-attendance": "Dental Attendance Certificate",
            treatment: "Treatment Certificate",
            medical: "Medical Certificate",
            other: "Other Certificate"
        })[type] || "Medical Certificate";
    }

    function formatType(type) {
        return ({
            prescription: "Prescription",
            certificate: "Certificate",
            other: "Other Document"
        })[type] || type;
    }

    function render() {
        const documents = getDocuments();

        const search = $("documentSearch").value.trim().toLowerCase();
        const filter = $("documentTypeFilter").value;

        const filtered = documents.filter(document => {
            const text = [
                document.title,
                getPatientName(document.patientId),
                document.reference,
                formatType(document.type)
            ].join(" ").toLowerCase();

            return text.includes(search) &&
                (filter === "all" || document.type === filter);
        });

        const now = new Date();
        const recentCount = documents.filter(document => {
            if (!document.date) return false;

            const date = new Date(document.date);
            return date.getMonth() === now.getMonth() &&
                date.getFullYear() === now.getFullYear();
        }).length;

        $("totalDocuments").textContent = documents.length;
        $("totalPrescriptions").textContent =
            documents.filter(d => d.type === "prescription").length;
        $("totalCertificates").textContent =
            documents.filter(d => d.type === "certificate").length;
        $("recentDocuments").textContent = recentCount;

        $("documentsTable").innerHTML = filtered.length
            ? filtered.map(document => `
                <tr>
                    <td>
                        <strong>${escapeHTML(document.title)}</strong>
                        <div class="table-subtext">${escapeHTML(document.reference || "")}</div>
                    </td>
                    <td>${escapeHTML(getPatientName(document.patientId))}</td>
                    <td>${escapeHTML(formatType(document.type))}</td>
                    <td>${formatDate(document.date)}</td>
                    <td>
                        <span class="status-badge ${escapeHTML(document.status)}">
                            ${escapeHTML(document.status)}
                        </span>
                    </td>
                    <td>
                        ${document.destination
                            ? `<a href="${document.destination}" class="btn btn-outline btn-sm">View</a>`
                            : `<span class="text-muted">—</span>`
                        }
                    </td>
                </tr>
            `).join("")
            : `
                <tr>
                    <td colspan="6">
                        <div class="empty-state">
                            No documents found.
                        </div>
                    </td>
                </tr>
            `;
    }

    $("documentSearch").addEventListener("input", render);
    $("documentTypeFilter").addEventListener("change", render);

    render();
})();
