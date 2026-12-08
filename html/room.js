const names = {
    "common": "Common area",
    "room1": "Room 1",
    "entrance": "Outside",
};

const DAMP_THRESHOLD = 61;     // % relative humidity; change to whatever you agree on
const params = new URLSearchParams(window.location.search);
const roomId = params.get("room") || "common";     // default if none is given

// "good", "warn", "bad", or "" for no judgement
function levelFor(key, value, room) {
    if (room === "entrance") return "";                  // no judgement outdoors
    if (typeof value !== "number" || !Number.isFinite(value)) return "";

    if (key === "temp_c") {
        if (value < 16 || value > 27) return "bad";
        if (value < 18 || value > 24) return "warn";
        return "good";
    }
    if (key === "rh_pct") {
        if (value > DAMP_THRESHOLD) return "bad";
        if (value < 30) return "warn";
        return "good";
    }
    if (key === "surface_c") {
        if (value < 15) return "bad";
        if (value < 19) return "warn";
        return "good";
    }
    return "";
}


// a missing or bad value becomes null, which makes a gap in the line
function valueOrNull(v) {
    return typeof v === "number" && Number.isFinite(v) ? v : null;
}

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

// box for a sensor that has not sent any value yet (no fake numbers)
function addNoData(container, label) {
    const box = document.createElement("div");
    box.className = "stat nodata";
    const l = document.createElement("span");
    l.className = "statlabel";
    l.textContent = label;
    const v = document.createElement("strong");
    v.textContent = "No data yet";
    box.append(l, v);
    container.append(box);
}

// one stat box; a missing or bad value shows "No data yet"
function addStat(container, label, value, unit, level) {
    if (typeof value !== "number" || !Number.isFinite(value)) return addNoData(container, label);
    const box = document.createElement("div");
    box.className = "stat" + (level ? " " + level : "");

    const l = document.createElement("span");
    l.className = "statlabel";
    l.textContent = label;

    const v = document.createElement("strong");
    v.textContent = value + unit;

    box.append(l, v);

    const words = { warn: "Keep an eye on it", bad: "Needs attention" };
    if (words[level]) {
        const hint = document.createElement("span");
        hint.className = "stathint";
        hint.textContent = words[level];
        box.append(hint);
    }
    container.append(box);
}

// one stat box for a true/false value; anything else shows nothing
function addFlag(container, label, value, yesText, noText) {
    if (typeof value !== "boolean") return;
    const box = document.createElement("div");
    box.className = "stat";

    const l = document.createElement("span");
    l.className = "statlabel";
    l.textContent = label;

    const v = document.createElement("strong");
    v.textContent = value ? yesText : noText;

    box.append(l, v);
    container.append(box);
    return box;
}
// shows a number with its unit, or a true/false with words, or nothing if it's missing
function addValue(container, label, value, unit, yesText, noText) {
    if (typeof value === "boolean") {
        return addFlag(container, label, value, yesText || "On", noText || "Off");
    }
    return addStat(container, label, value, unit || "");
}

// the numbers on the left
async function loadRoom() {
    const title = document.getElementById("roomTitle");
    const status = document.getElementById("roomStatus");
    const data = document.getElementById("roomData");

    title.textContent = names[roomId] || "Unknown space";
    document.title = (names[roomId] || "Space") + " | HouseMe!";

    try {
        const response = await fetch("/data/readings", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const readings = await response.json();

        const r = Array.isArray(readings)
            ? readings.find((x) => x && x.room === roomId)
            : null;
        data.innerHTML = "";

        if (!r) {
            status.textContent = "No data for this space right now.";
            return;
        }

        addStat(data, "Temperature: ", r.temp_c, " °C", levelFor("temp_c", r.temp_c, roomId));
        addStat(data, "Humidity: ", r.rh_pct, " %", levelFor("rh_pct", r.rh_pct, roomId));
        addStat(data, "Air pressure: ", r.pressure_hpa, " hPa");

        // only the common area has the light and motion sensors
                if (roomId === "room1") {
            const row = document.createElement("div");
            row.className = "statrow";
            addStat(row, "Floor temperature: ", r.surface_c, " °C", levelFor("surface_c", r.surface_c, roomId));
            addValue(row, "Water level: ", r.water_level, "", "Water detected", "Dry");
            addValue(row, "Lighting level: ", r.light_level, " %");
            data.append(row);
        }
        if (roomId === "common") {
            const row = document.createElement("div");
            row.className = "statrow";
            addValue(row, "Water level: ", r.water_level, "", "Water detected", "Dry");
            addValue(row, "Lighting level: ", r.light_level, " %");
            data.append(row);
        }
        if (roomId === "entrance") {
            // the two LEDs side by side
            const leds = document.createElement("div");
            leds.className = "statrow inline";
            const red = addValue(leds, "Red LED: ", r.red_led, "", "On", "Off");
            if (red) red.classList.add("led", "led-red", r.red_led ? "is-on" : "is-off");

            const green = addValue(leds, "Green LED: ", r.green_led, "", "On", "Off");
            if (green) green.classList.add("led", "led-green", green && r.green_led ? "is-on" : "is-off");
            data.append(leds);

            // the rest as normal boxes
            const row = document.createElement("div");
            row.className = "statrow";
            addValue(row, "Buzzer: ", r.buzzer, "", "On", "Off");
            addValue(row, "Solar voltage: ", r.solar_voltage, " V");
            data.append(row);
        }

        status.textContent = "Last updated: " + new Date().toLocaleTimeString();
    } catch (error) {
        console.error(error);
        status.textContent = "Could not load the latest data. Trying again…";
    }
}

// the chart
let chart;
let extraCharts = [];

// Extra charts under the main one. "rooms" = where that sensor exists.
const EXTRA_CHARTS = [
    { title: "Air pressure", axis: "hPa", rooms: ["common", "room1", "entrance"],
      lines: [{ key: "pressure_hpa", label: "Air pressure (hPa)", color: "#6b5b95" }] },
    { title: "Lighting level", axis: "%", rooms: ["common", "room1"], min: 0, max: 100,
      lines: [{ key: "light_level", label: "Lighting level (%)", color: "#d4a017" }] },
    { title: "Water level", axis: "level", rooms: ["common", "room1"], min: 0,
      lines: [{ key: "water_level", label: "Water level", color: "#2e86c1" }] },
    { title: "Solar voltage", axis: "V", rooms: ["entrance"], min: 0,
      lines: [{ key: "solar_voltage", label: "Solar voltage (V)", color: "#b4742a" }] },
    { title: "LEDs and buzzer (share of time on)", axis: "% on", rooms: ["entrance"], min: 0, max: 100, step: true,
      lines: [
          { key: "red_led", label: "Red LED", color: "#c0392b" },
          { key: "green_led", label: "Green LED", color: "#3a8c71" },
          { key: "buzzer", label: "Buzzer", color: "#333503" },
      ] },
];

function hasAny(rows, keys) {
    return rows.some((r) => keys.some((k) => valueOrNull(r[k]) !== null));
}

function chartLabels(rows) {
    return rows.map((r) =>
        new Date(r.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );
}

async function loadHistory() {
    const message = document.getElementById("chartMessage");
    try {
        const response = await fetch("/data/history?room=" + encodeURIComponent(roomId), { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const all = await response.json();

        const rows = (Array.isArray(all) ? all : [])
            .filter((r) => r && r.room === roomId && r.ts && !Number.isNaN(new Date(r.ts).getTime()))
            .sort((a, b) => new Date(a.ts) - new Date(b.ts));

        drawExtraCharts(rows);

        if (!hasAny(rows, ["temp_c", "rh_pct", "surface_c"])) {
            if (chart) { chart.destroy(); chart = null; }
            message.textContent = "No temperature or humidity history for this space yet.";
            return;
        }
        message.textContent = "";

        drawChart(rows);
    } catch (error) {
        console.error(error);
        message.textContent = "Could not load the history right now.";
    }
}

function drawChart(rows) {
    const labels = chartLabels(rows);
    const showDamp = roomId !== "entrance";     // no damp threshold outdoors

    if (chart) chart.destroy();

    Chart.defaults.font.family = "Text, sans-serif";
    Chart.defaults.color = "#333503";

    const datasets = [
        {
            label: "Temperature (°C)",
            data: rows.map((r) => valueOrNull(r.temp_c)),
            borderColor: "#b4882a",
            backgroundColor: "#b4882a",
            yAxisID: "yTemp",
        },
    ];
    if (roomId === "room1" || hasAny(rows, ["surface_c"])) {
        datasets.push({
            label: "Floor temperature (°C)",
            data: rows.map((r) => valueOrNull(r.surface_c)),
            borderColor: "#8e5a2b",
            backgroundColor: "#8e5a2b",
            borderDash: [3, 3],
            yAxisID: "yTemp",
        });
    }
    datasets.push({
        label: "Humidity (%)",
        data: rows.map((r) => valueOrNull(r.rh_pct)),
        borderColor: "#3a8c71",
        backgroundColor: "#3a8c71",
        yAxisID: "yHum",
        segment: showDamp
            ? {
                  // red wherever the line is above the damp threshold
                  borderColor: (ctx) =>
                      ctx.p0.parsed.y > DAMP_THRESHOLD || ctx.p1.parsed.y > DAMP_THRESHOLD
                          ? "#c0392b"
                          : undefined,
              }
            : {},
    });
    if (showDamp) {
        datasets.push({
            label: "Damp threshold (" + DAMP_THRESHOLD + "%)",
            data: rows.map(() => DAMP_THRESHOLD),
            borderColor: "#c0392b",
            backgroundColor: "#c0392b",
            borderDash: [6, 6],
            borderWidth: 1.5,
            pointRadius: 0,
            pointHoverRadius: 0,
            yAxisID: "yHum",
        });
    }

    chart = new Chart(document.getElementById("historyChart"), {
        type: "line",
        data: { labels: labels, datasets: datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            spanGaps: false,           // missing data shows as a gap
            tension: 0.1,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 2,
            interaction: { mode: "index", intersect: false },
            plugins: {
                tooltip: {
                    filter: (item) => item.dataset.label.indexOf("Damp threshold") === -1,
                },
                title: {
                    display: true,
                    text: "Last 24 hours: temperature and humidity",
                    color: "#333503",
                    font: { size: 15 },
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

// one chart per other sensor group; "No data yet" until the sensor sends something
function drawExtraCharts(rows) {
    let wrap = document.getElementById("extraCharts");
    if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = "extraCharts";
        wrap.className = "extracharts";
        document.querySelector(".roomlayout").append(wrap);
    }
    extraCharts.forEach((c) => c.destroy());
    extraCharts = [];
    wrap.innerHTML = "";

    const labels = chartLabels(rows);
    EXTRA_CHARTS.filter((g) => g.rooms.includes(roomId)).forEach((g) => {
        const box = document.createElement("div");
        box.className = "chartbox small";
        wrap.append(box);

        if (!hasAny(rows, g.lines.map((l) => l.key))) {
            const h = document.createElement("h3");
            h.textContent = g.title;
            const p = document.createElement("p");
            p.className = "chartnote";
            p.textContent = "No data yet for this sensor.";
            box.append(h, p);
            box.classList.add("empty");
            return;
        }

        const canvas = document.createElement("canvas");
        box.append(canvas);
        extraCharts.push(new Chart(canvas, {
            type: "line",
            data: {
                labels: labels,
                datasets: g.lines.map((l) => ({
                    label: l.label,
                    data: rows.map((r) => valueOrNull(r[l.key])),
                    borderColor: l.color,
                    backgroundColor: l.color,
                    stepped: g.step ? "middle" : false,
                })),
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                spanGaps: false,
                tension: 0.1,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 2,
                interaction: { mode: "index", intersect: false },
                plugins: {
                    title: { display: true, text: "Last 24 hours: " + g.title.toLowerCase(), color: "#333503", font: { size: 15 } },
                    legend: { display: g.lines.length > 1, position: "bottom" },
                },
                scales: {
                    x: { grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
                    y: {
                        min: g.min, max: g.max,
                        title: { display: true, text: g.axis },
                        grid: { color: "#e9e1d1" },
                    },
                },
            },
        }));
    });
}


// Only run room functionality on the room details page
if (document.getElementById("roomTabs")) {
    buildTabs();
    loadRoom();
    setInterval(loadRoom, 5000);

    loadHistory();
    setInterval(loadHistory, 60000);
}