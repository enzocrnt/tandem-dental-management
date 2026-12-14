
(() => {
    const $ = (id) => document.getElementById(id);
    const patient = TD.getSelectedPatient();

    if (!patient) {
        $("plansPatientName").textContent = "No patient selected. Please return to the Patient Directory.";
        $("newPlanBtn").disabled = true;
        return;
    }

    $("plansPatientName").textContent = `Treatment plans for ${patient.name || "Selected Patient"}`;

    let editingId = null;
    let plans = [];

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

    const formatCurrency = (value) =>
        `₱${Number(value || 0).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;

    const statusLabel = (status) => ({
        proposed: "Proposed",
        approved: "Approved",
        "in-progress": "In Progress",
        completed: "Completed",
        declined: "Declined"
    }[status] || status || "Proposed");

    function loadPlans() {
        plans = TD.getTreatmentPlans(patient.id) || [];
        render();
    }

    function render() {
        const search = $("planSearch").value.trim().toLowerCase();
        const filter = $("planStatusFilter").value;

        const filtered = plans.filter(plan => {
            const text = [
                plan.title, plan.procedures, plan.notes, plan.status
            ].join(" ").toLowerCase();

            return text.includes(search) &&
                (filter === "all" || plan.status === filter);
        });

        $("totalPlans").textContent = plans.length;
        $("proposedPlans").textContent =
            plans.filter(p => p.status === "proposed").length;
        $("activePlans").textContent =
            plans.filter(p => p.status === "in-progress").length;
        $("completedPlans").textContent =
            plans.filter(p => p.status === "completed").length;

        $("treatmentPlansTable").innerHTML = filtered.length
            ? filtered.map(plan => `
                <tr>
                    <td>
                        <strong>${escapeHTML(plan.title)}</strong>
                        ${plan.notes ? `<div class="table-subtext">${escapeHTML(plan.notes)}</div>` : ""}
                    </td>
                    <td>${formatDate(plan.date)}</td>
                    <td>${escapeHTML(plan.procedures || "—")}</td>
                    <td>${formatCurrency(plan.cost)}</td>
                    <td><span class="status-badge ${escapeHTML(plan.status || "proposed")}">${escapeHTML(statusLabel(plan.status))}</span></td>
                    <td>
                        <button type="button" class="btn btn-outline btn-sm" data-edit="${escapeHTML(plan.id)}">Edit</button>
                        <button type="button" class="btn btn-outline btn-sm" data-delete="${escapeHTML(plan.id)}">Delete</button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="6"><div class="empty-state">No treatment plans found.</div></td></tr>`;
    }

    function openModal(plan = null) {
        editingId = plan?.id || null;
        $("planModalTitle").textContent = plan ? "Edit Treatment Plan" : "Create Treatment Plan";
        $("planTitle").value = plan?.title || "";
        $("planDate").value = plan?.date || today();
        $("planStatus").value = plan?.status || "proposed";
        $("planProcedures").value = plan?.procedures || "";
        $("planCost").value = plan?.cost ?? "";
        $("planReviewDate").value = plan?.reviewDate || "";
        $("planNotes").value = plan?.notes || "";
        $("planModal").style.display = "flex";
    }

    function closeModal() {
        $("planModal").style.display = "none";
        $("treatmentPlanForm").reset();
        editingId = null;
    }

    $("newPlanBtn").addEventListener("click", () => openModal());
    $("cancelPlan").addEventListener("click", closeModal);
    $("planSearch").addEventListener("input", render);
    $("planStatusFilter").addEventListener("change", render);

    $("treatmentPlansTable").addEventListener("click", (event) => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            const plan = plans.find(p => String(p.id) === editButton.dataset.edit);
            if (plan) openModal(plan);
        }

        if (deleteButton) {
            const plan = plans.find(p => String(p.id) === deleteButton.dataset.delete);
            if (plan && confirm(`Delete "${plan.title}"?`)) {
                TD.deleteTreatmentPlan(plan.id);
                loadPlans();
            }
        }
    });

    $("treatmentPlanForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const record = {
            id: editingId || undefined,
            patientId: patient.id,
            title: $("planTitle").value.trim(),
            date: $("planDate").value,
            status: $("planStatus").value,
            procedures: $("planProcedures").value.trim(),
            cost: Number($("planCost").value || 0),
            reviewDate: $("planReviewDate").value,
            notes: $("planNotes").value.trim()
        };

        TD.saveTreatmentPlan(record);
        closeModal();
        loadPlans();
    });

    $("planModal").addEventListener("click", (event) => {
        if (event.target === $("planModal")) closeModal();
    });

    loadPlans();
})();
