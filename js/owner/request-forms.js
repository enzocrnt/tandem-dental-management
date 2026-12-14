
(() => {
    const $ = (id) => document.getElementById(id);

    let requests = [];
    let selectedRequestId = null;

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

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? escapeHTML(value)
            : date.toLocaleDateString("en-PH", {
                year: "numeric",
                month: "short",
                day: "numeric"
            });
    };

    const getPatients = () => TD.getPatients() || [];

    function getPatientName(request) {
        const patient = getPatients().find(p =>
            String(p.id) === String(request.patientId)
        );

        return request.patientName ||
            patient?.name ||
            "Unknown Patient";
    }

    function getRequestType(request) {
        return request.type || request.requestType || "other";
    }

    function getTypeLabel(type) {
        return ({
            record: "Dental Record Request",
            certificate: "Certificate Request",
            prescription: "Prescription Request",
            other: "Other Request"
        })[type] || "Other Request";
    }

    function loadRequests() {
        requests = TD.getPatientRequests() || [];
        render();
    }

    function render() {
        const search = $("requestSearch").value.trim().toLowerCase();
        const typeFilter = $("requestTypeFilter").value;
        const statusFilter = $("requestStatusFilter").value;

        const filtered = requests.filter(request => {
            const type = getRequestType(request);
            const status = request.status || "pending";

            const searchable = [
                request.id,
                request.reference,
                getPatientName(request),
                getTypeLabel(type),
                request.description,
                request.details
            ].join(" ").toLowerCase();

            return searchable.includes(search) &&
                (typeFilter === "all" || type === typeFilter) &&
                (statusFilter === "all" || status === statusFilter);
        });

        $("totalRequests").textContent = requests.length;
        $("pendingRequests").textContent =
            requests.filter(r => (r.status || "pending") === "pending").length;
        $("approvedRequests").textContent =
            requests.filter(r => r.status === "approved").length;
        $("declinedRequests").textContent =
            requests.filter(r => r.status === "declined").length;

        $("requestsTable").innerHTML = filtered.length
            ? filtered.map(request => {
                const id = request.id;
                const status = request.status || "pending";

                return `
                    <tr>
                        <td>${escapeHTML(request.reference || id || "—")}</td>
                        <td>${escapeHTML(getPatientName(request))}</td>
                        <td>${escapeHTML(getTypeLabel(getRequestType(request)))}</td>
                        <td>${formatDate(request.date || request.createdAt)}</td>
                        <td>
                            <span class="status-badge ${escapeHTML(status)}">
                                ${escapeHTML(status)}
                            </span>
                        </td>
                        <td>
                            <button
                                type="button"
                                class="btn btn-outline btn-sm"
                                data-view="${escapeHTML(id)}">
                                View
                            </button>
                        </td>
                    </tr>
                `;
            }).join("")
            : `
                <tr>
                    <td colspan="6">
                        <div class="empty-state">No requests found.</div>
                    </td>
                </tr>
            `;

        if (selectedRequestId && !requests.some(
            r => String(r.id) === String(selectedRequestId)
        )) {
            selectedRequestId = null;
            renderDetails(null);
        }
    }

    function renderDetails(request) {
        if (!request) {
            $("requestDetails").innerHTML = `
                <div class="empty-state">
                    Select a request to view its information.
                </div>
            `;
            return;
        }

        const status = request.status || "pending";
        const type = getRequestType(request);

        $("requestDetails").innerHTML = `
            <div class="request-detail-content">
                <div class="card-header">
                    <div>
                        <h3>${escapeHTML(getTypeLabel(type))}</h3>
                        <p class="section-description">
                            Request ${escapeHTML(request.reference || request.id || "")}
                        </p>
                    </div>
                    <span class="status-badge ${escapeHTML(status)}">
                        ${escapeHTML(status)}
                    </span>
                </div>

                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Patient</label>
                        <p>${escapeHTML(getPatientName(request))}</p>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Date Submitted</label>
                        <p>${formatDate(request.date || request.createdAt)}</p>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <p>${escapeHTML(request.email || "—")}</p>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Contact Number</label>
                        <p>${escapeHTML(request.phone || request.contactNumber || "—")}</p>
                    </div>

                    <div class="form-group full">
                        <label class="form-label">Request Details</label>
                        <p>${escapeHTML(request.description || request.details || request.message || "No additional details provided.")}</p>
                    </div>

                    ${request.adminNotes ? `
                        <div class="form-group full">
                            <label class="form-label">Clinic Notes</label>
                            <p>${escapeHTML(request.adminNotes)}</p>
                        </div>
                    ` : ""}
                </div>

                <div class="form-group mt-20">
                    <label class="form-label" for="requestAdminNotes">
                        Review Notes
                    </label>
                    <textarea
                        id="requestAdminNotes"
                        class="form-control"
                        rows="3"
                        placeholder="Add notes about this request..."
                    >${escapeHTML(request.adminNotes || "")}</textarea>
                </div>

                <div class="form-actions">
                    <button
                        type="button"
                        class="btn btn-outline"
                        id="declineRequest"
                        ${status === "declined" ? "disabled" : ""}>
                        Decline
                    </button>

                    <button
                        type="button"
                        class="btn btn-primary"
                        id="approveRequest"
                        ${status === "approved" ? "disabled" : ""}>
                        Approve
                    </button>

                    <button
                        type="button"
                        class="btn btn-outline"
                        id="saveRequestNotes">
                        Save Notes
                    </button>
                </div>
            </div>
        `;

        $("approveRequest").addEventListener("click", () => {
            updateRequest(request, "approved");
        });

        $("declineRequest").addEventListener("click", () => {
            updateRequest(request, "declined");
        });

        $("saveRequestNotes").addEventListener("click", () => {
            updateRequest(request, status);
        });
    }

    function updateRequest(request, status) {
        const updated = {
            ...request,
            status,
            adminNotes: $("requestAdminNotes").value.trim(),
            reviewedAt: new Date().toISOString()
        };

        TD.savePatientRequest(updated);

        selectedRequestId = request.id;
        loadRequests();

        const refreshed = requests.find(
            r => String(r.id) === String(request.id)
        );

        renderDetails(refreshed || null);
    }

    $("requestsTable").addEventListener("click", (event) => {
        const button = event.target.closest("[data-view]");
        if (!button) return;

        selectedRequestId = button.dataset.view;

        const request = requests.find(
            r => String(r.id) === String(selectedRequestId)
        );

        renderDetails(request || null);
    });

    $("requestSearch").addEventListener("input", render);
    $("requestTypeFilter").addEventListener("change", render);
    $("requestStatusFilter").addEventListener("change", render);

    loadRequests();
})();
