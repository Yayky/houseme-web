const names = {
    "common": "Common area",
    "room1": "Room 1",
    "room2": "Room 2",
    "entrance": "Outside",
};

const params = new URLSearchParams(window.location.search);
const roomId = params.get("room") || "common";        // default if none is given

// the buttons at the top for switching space
function buildTabs() {
    const nav = document.getElementById("roomTabs");
    Object.entries(names).forEach(([id, label]) => {
        const a = document.createElement("a");
        a.href = "roomdetail.html?room=" + encodeURIComponent(id);
        a.textContent = label;
        if (id === roomId) a.setAttribute("aria-current", "page");
        nav.append(a);
    });
}

function addStat(container, label, value, unit) {
    if (typeof value !== "number" || !Number.isFinite(value)) return;   // missing: show nothing
    const box = document.createElement("div");
    box.className = "stat";

    const l = document.createElement("span");
    l.className = "statlabel";
    l.textContent = label;

    const v = document.createElement("strong");
    v.textContent = value + unit;

    box.append(l, v);
    container.append(box);
}

async function loadRoom() {
    const title = document.getElementById("roomTitle");
    const status = document.getElementById("roomStatus");
    const data = document.getElementById("roomData");

    title.textContent = names[roomId] || "Unknown space";
    document.title = (names[roomId] || "Space") + " | HouseMe!";

    try {
        const response = await fetch("readings.json");
        if (!response.ok) throw new Error("Server said " + response.status);
        const readings = await response.json();

        const r = readings.find((x) => x && x.room === roomId);
        data.innerHTML = "";

        if (!r) {
            status.textContent = "No data for this space right now.";
            return;
        }

        addStat(data, "Temperature: ", r.temp_c, " °C");
        addStat(data, "Humidity: ", r.rh_pct, " %");
        addStat(data, "Floor temperature: ", r.surface_c, " °C");
        addStat(data, "Air pressure: ", r.pressure_hpa, " hPa");

    status.textContent = "Last updated: " + new Date().toLocaleTimeString();
    
    } catch (error) {
        console.error(error);
        status.textContent = "Could not load the latest data. Trying again…";
    }
}
buildTabs();
loadRoom();
setInterval(loadRoom, 5000);



let chart;

// a missing or bad value becomes null, which makes a gap in the line
function valueOrNull(v) {
    return typeof v === "number" && Number.isFinite(v) ? v : null;
}

async function loadHistory() {
    try {
        const response = await fetch("history.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const all = await response.json();

        const rows = all
            .filter((r) => r && r.room === roomId && r.ts)
            .sort((a, b) => new Date(a.ts) - new Date(b.ts));

        drawChart(rows);
    } catch (error) {
        console.error(error);
    }
}

function drawChart(rows) {
    const labels = rows.map((r) =>
        new Date(r.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );

    if (chart) chart.destroy();

    Chart.defaults.font.family = "Text, sans-serif";
    Chart.defaults.color = "#333503";

    chart = new Chart(document.getElementById("historyChart"), {
        type: "line",
        data: {
            labels: labels,
            datasets: [
                {
                    label: "Temperature (°C)",
                    data: rows.map((r) => valueOrNull(r.temp_c)),
                    borderColor: "#b4882a",
                    backgroundColor: "#b4882a",
                    yAxisID: "yTemp",
                },
                {
                    label: "Humidity (%)",
                    data: rows.map((r) => valueOrNull(r.rh_pct)),
                    borderColor: "#3a8c71",
                    backgroundColor: "#3a8c71",
                    yAxisID: "yHum",
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            spanGaps: false,          // missing data shows as a gap
            tension: 0.1,             // slightly smooth lines
            borderWidth: 2,
            pointRadius: 0,           // no dots on every point
            pointHoverRadius: 2,      // dot appears on hover
            interaction: { mode: "index", intersect: false },
            plugins: {
                title: {
                    display: true,
                    text: "Last 24 hours: temperature and humidity",
                    font: { size: 15, color: "#333503" },
                },
                legend: { position: "bottom" },
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { maxTicksLimit: 8, maxRotation: 0 },
                },
                yTemp: {
                    position: "left",
                    title: { display: true, text: "°C" },
                    grid: { color: "#e9e1d1" },
                },
                yHum: {
                    position: "right",
                    title: { display: true, text: "%" },
                    grid: { drawOnChartArea: false },   // only one set of grid lines
                },
            },
        },
    });
}
loadHistory();
setInterval(loadHistory, 60000);   // once a minute is enough for a history chart