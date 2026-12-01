
// Getting the data
async function loadReadings() {
    try {
        const response = await fetch("readings.json");
        if (!response.ok) throw new Error("Server said " + response.status);
        const readings = await response.json();

        showCards(readings);
        document.getElementById("status").textContent =
            "Last updated: " + new Date().toLocaleTimeString();
    } catch (error) {
        console.error(error);
        document.getElementById("status").textContent =
            "Could not load the latest data. Trying again…";
    }
}

// Making the cards for the readings
function showCards(readings) {
    const container = document.getElementById("cards");
    container.innerHTML = "";                         // clear the old cards

    readings
        .filter((r) => r && typeof r.room === "string")   // skip rows with no room
        .forEach((r) => {
            try {
                container.append(buildCard(r));
            } catch (error) {
                console.error("Bad reading for", r.room, error);   // one bad card won't stop the rest
            }
        });
}

function buildCard(r) {
    const card = document.createElement("article");
    card.className = "card";
    card.id = r.room;                                 // so links like dashboard.html#room1 work

    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = "roomdetail.html?room=" + encodeURIComponent(r.room);
    link.textContent = names[r.room] || r.room;
    title.append(link);
    card.append(title);

    addLine(card, r.temp_c, " °C");
    addLine(card, r.rh_pct, " % humidity");
    addLine(card, r.surface_c, " °C floor");

    return card;
}

// Missing or bad value: show nothing
function addLine(card, value, unit) {
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    const p = document.createElement("p");
    p.textContent = value + unit;
    card.append(p);
}

loadReadings();
setInterval(loadReadings, 5000);


async function loadCharts() {
    const note = document.getElementById("chartsNote");
    try {
        const response = await fetch("energy.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const data = await response.json();

        // only keep months that have real numbers
        const months = data.months.filter(
            (m) => m && m.month && Number.isFinite(m.kwh) && Number.isFinite(m.baseline_kwh)
        );

        Chart.defaults.font.family = "Montserrat, sans-serif";
        Chart.defaults.color = "#333503";

        drawCostChart(months, data.tariff_eur_per_kwh);
        drawEnvChart(months, note);
    } catch (error) {
        console.error(error);
        note.textContent = "Could not load the energy charts right now.";
    }
}

// living costs per month = energy used in that month x price per kWh
function drawCostChart(months, tariff) {
    new Chart(document.getElementById("costChart"), {
        type: "line",                      // change to "bar" if you prefer bars
        data: {
            labels: months.map((m) =>
                new Date(m.month + "-01").toLocaleDateString([], { month: "short", timeZone: "UTC" })
            ),
            datasets: [{
                label: "Living costs (€)",
                data: months.map((m) => Math.round(m.kwh * tariff)),
                borderColor: "#b4532a",
                backgroundColor: "#b4532a",
                tension: 0.3,
                borderWidth: 2,
                pointRadius: 3,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: { display: true, text: "Living costs per month", font: { size: 15, weight: "600" } },
                legend: { display: false },
            },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, title: { display: true, text: "€ per month" }, grid: { color: "#e9e1d1" } },
            },
        },
    });
}

// bars: energy with lights left on (baseline) vs measured, over all months shown
function drawEnvChart(months, note) {
    const baseline = months.reduce((sum, m) => sum + m.baseline_kwh, 0);
    const actual = months.reduce((sum, m) => sum + m.kwh, 0);

    new Chart(document.getElementById("envChart"), {
        type: "bar",
        data: {
            labels: ["Lights left on (baseline)", "Measured"],
            datasets: [{
                data: [baseline, actual],
                backgroundColor: ["#b8ad94", "#5f7a3c"],
                borderRadius: 6,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: { display: true, text: "Energy used over " + months.length + " months (kWh)", font: { size: 15, weight: "600" } },
                legend: { display: false },
            },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, title: { display: true, text: "kWh" }, grid: { color: "#e9e1d1" } },
            },
        },
    });

    const saved = Math.round((1 - actual / baseline) * 100);
    note.textContent = "Sample data: " + actual + " kWh measured against " + baseline +
        " kWh with the lights left on (" + saved + " % less).";
}

loadCharts();