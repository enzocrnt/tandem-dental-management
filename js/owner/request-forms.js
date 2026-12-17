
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

    /* the patient's record, by id or (for older requests) by name */
    function findPatient(request) {
        return getPatients().find(p => String(p.id) === String(request.patientId)) ||
            getPatients().find(p => p.name === request.patientName) ||
            null;
    }

    /* open the patient's profile; kind "rx" or "cert" also opens that form there,
       and saving it marks this request approved */
    function openPatient(request, kind) {
        const patient = findPatient(request);
        if (!patient) {
            TD.toast("No patient record found for " + getPatientName(request) + ".");
            return;
        }
        TD.setSelectedPatient(patient.id);
        if (kind) {
            sessionStorage.setItem("tandemFulfilRequest", JSON.stringify({ id: request.id, kind }));
        }
        window.location.href = TD.url("patients/patient-profile.html" + (kind ? "#documents" : ""));
    }

    /* status as a colored badge, like on the patient side */
    function statusBadge(status) {
        const cls = status === "approved" ? "badge-success" : status === "declined" ? "badge-danger" : "badge-warning";
        return `<span class="badge ${cls}">${escapeHTML(status.charAt(0).toUpperCase() + status.slice(1))}</span>`;
    }

    function loadRequests() {
        requests = TD.getPatientRequests() || [];
        render();
    }

    function render() {
        const search = $("requestSearch").value.trim().toLowerCase();
        const statusFilter = $("requestStatusFilter").value;

        const filtered = requests.filter(request => {
            const type = getRequestType(request);
            const status = request.status || "pending";

            const searchable = [
                getPatientName(request),
                getTypeLabel(type),
                request.description,
                request.details
            ].join(" ").toLowerCase();

            return searchable.includes(search) &&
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
                        <td>${escapeHTML(getPatientName(request))}</td>
                        <td>${escapeHTML(getTypeLabel(getRequestType(request)))}</td>
                        <td>${formatDate(request.date || request.createdAt)}</td>
                        <td>${statusBadge(status)}</td>
                        <td>
                            <div class="row-actions" style="justify-content:center">
                                <button
                                    type="button"
                                    class="btn btn-outline btn-sm"
                                    data-view="${escapeHTML(id)}">
                                    View
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join("")
            : `
                <tr>
                    <td colspan="5">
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

        /* one main action per request type:
           certificates and prescriptions are approved by creating them,
           record and other requests are approved by hand */
        const creates = ({
            certificate: ["cert", "Create Certificate"],
            prescription: ["rx", "Create Prescription"]
        })[type];
        const showCreate = creates && status === "pending";
        const showApprove = !creates && status !== "approved";

        $("requestDetails").innerHTML = `
            <div class="request-detail-content">
                <div class="card-header">
                    <div>
                        <h3>${escapeHTML(getTypeLabel(type))}</h3>
                    </div>
                    ${statusBadge(status)}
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
                    ${type === "record" ? `
                        <button
                            type="button"
                            class="btn btn-outline"
                            id="openRecord">
                            Open Patient Record
                        </button>
                    ` : ""}

                    <button
                        type="button"
                        class="btn btn-outline"
                        id="declineRequest"
                        ${status === "declined" ? "disabled" : ""}>
                        Decline
                    </button>

                    <button
                        type="button"
                        class="btn btn-outline"
                        id="saveRequestNotes">
                        Save Notes
                    </button>

                    ${showCreate ? `
                        <button
                            type="button"
                            class="btn btn-primary"
                            id="createDocument">
                            ${creates[1]}
                        </button>
                    ` : ""}

                    ${showApprove ? `
                        <button
                            type="button"
                            class="btn btn-primary"
                            id="approveRequest">
                            Approve
                        </button>
                    ` : ""}
                </div>
            </div>
        `;

        if (type === "record") {
            $("openRecord").addEventListener("click", () => openPatient(request));
        }

        if (showCreate) {
            $("createDocument").addEventListener("click", () => {
                /* keep any review notes typed before leaving the page */
                TD.savePatientRequest({ ...request, adminNotes: $("requestAdminNotes").value.trim() });
                openPatient(request, creates[0]);
            });
        }

        if (showApprove) {
            $("approveRequest").addEventListener("click", () => {
                updateRequest(request, "approved");
            });
        }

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
    $("requestStatusFilter").addEventListener("change", render);

    loadRequests();

    /* the patient profile links here with ?request=<id> to open that request */
    const linked = new URLSearchParams(window.location.search).get("request");
    const linkedRequest = linked && requests.find(r => String(r.id) === linked);
    if (linkedRequest) {
        selectedRequestId = linkedRequest.id;
        renderDetails(linkedRequest);
        $("requestDetails").scrollIntoView({ block: "start" });
    }
})();
