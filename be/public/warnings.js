// Sensor warnings panel on the admin dashboard. Data comes from the backend
// (/admin/data/warnings); all text is inserted with textContent, never as HTML.
(function () {
    const summary = document.getElementById("warnSummary");
    const list = document.getElementById("warnList");
    const missingNote = document.getElementById("warnMissing");
    if (!summary || !list || !missingNote) return;

    const LEVEL_TEXT = { critical: "Critical", warning: "Warning" };
    const CATEGORY_TEXT = {
        abnormal_value: "Abnormal value",
        sensor_fault: "Sensor fault",
        stale_data: "No recent data",
    };

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function timeText(iso) {
        const t = new Date(iso);
        if (Number.isNaN(t.getTime())) return "unknown time";
        return t.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    }

    function render(data) {
        list.innerHTML = "";
        const alerts = Array.isArray(data.alerts) ? data.alerts : [];
        const critical = alerts.filter((a) => a.level === "critical").length;
        const warning = alerts.length - critical;

        summary.className = "warnsummary " + (critical ? "critical" : warning ? "warning" : "ok");
        summary.textContent = alerts.length === 0
            ? "All sensor values are within normal limits."
            : critical + " critical, " + warning + " warning";

        alerts.forEach((a) => {
            const li = el("li", "warnitem " + (a.level === "critical" ? "critical" : "warning")
                + (a.category === "stale_data" ? " stale" : ""));

            const head = el("div", "warnhead");
            head.append(el("span", "warnbadge", LEVEL_TEXT[a.level] || "Warning"));
            head.append(el("strong", "", a.room + " · " + a.sensor));
            head.append(el("span", "warncategory", CATEGORY_TEXT[a.category] || ""));

            const value = a.value + (a.unit ? " " + a.unit : "");
            const detail = el("div", "warndetail",
                (a.category === "stale_data" ? "Last value " : "Value ") + value + " · measured " + timeText(a.ts));

            li.append(head, detail, el("div", "warnmessage", a.message || ""));
            list.append(li);
        });

        const missing = Array.isArray(data.missing) ? data.missing : [];
        missingNote.hidden = missing.length === 0;
        missingNote.textContent = missing.length
            ? "No data received yet from: " + missing.map((m) => m.room + " – " + m.sensor).join(", ")
            : "";
    }

    async function load() {
        try {
            const response = await fetch("/admin/data/warnings", { cache: "no-store" });
            if (response.status === 401) {
                summary.className = "warnsummary warning";
                summary.textContent = "Session expired. Log in again to see sensor warnings.";
                return;
            }
            if (!response.ok) throw new Error("Server said " + response.status);
            render(await response.json());
        } catch (error) {
            console.error(error);
            summary.className = "warnsummary warning";
            summary.textContent = "Could not load sensor warnings. Trying again…";
        }
    }

    load();
    setInterval(load, 10000);
})();
