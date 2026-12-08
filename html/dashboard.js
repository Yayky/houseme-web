// Getting the data
async function loadReadings() {
    const status = document.getElementById("status");
    try {
        const response = await fetch("/data/readings", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const readings = await response.json();

        showCards(Array.isArray(readings) ? readings : []);
        status.textContent = "Last updated: " + new Date().toLocaleTimeString();
    } catch (error) {
        console.error(error);
        status.textContent = "Could not load the latest data. Trying again…";
    }
}

// Making the cards for the readings
function showCards(readings) {
    const container = document.getElementById("cards");
    container.innerHTML = "";                          // clear the old cards

    const order = Object.keys(names);                  // same order as in rooms.js
    const rows = readings
        .filter((r) => r && typeof r.room === "string")   // skip rows with no room
        .sort((a, b) => {
            const ia = order.indexOf(a.room);
            const ib = order.indexOf(b.room);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });

    if (rows.length === 0) {
        const p = document.createElement("p");
        p.textContent = "No room data to show right now.";
        container.append(p);
        return;
    }

    rows.forEach((r) => {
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
    card.id = r.room;                                  // so links like dashboard.html#room1 work

    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = "roomdetail.html?room=" + encodeURIComponent(r.room);
    link.textContent = names[r.room] || r.room;
    title.append(link);
    card.append(title);

    addLine(card, r.temp_c, " °C");
    addLine(card, r.rh_pct, " % humidity");
    addLine(card, r.surface_c, " °C floor");

    if (card.querySelectorAll("p").length === 0) {
        const p = document.createElement("p");
        p.className = "nodata";
        p.textContent = "No sensor data yet";
        card.append(p);
    }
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


// The two charts
async function loadCharts() {
    const note = document.getElementById("envNote");
    try {
        const response = await fetch("energy.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const data = await response.json();

        const tariff = Number.isFinite(data.tariff_eur_per_kwh) ? data.tariff_eur_per_kwh : null;
        const all = Array.isArray(data.months) ? data.months : [];

        // each chart only needs its own fields
        const costMonths = all.filter(
            (m) => m && m.month && Number.isFinite(m.kwh) && Number.isFinite(m.baseline_kwh)
        );
        const envMonths = costMonths;

        Chart.defaults.font.family = "Montserrat, sans-serif";
        Chart.defaults.color = "#333503";

        if (tariff !== null && costMonths.length > 0) drawCostChart(costMonths, tariff);
        if (envMonths.length > 0) drawEnvChart(envMonths, note);

        if ((tariff === null || costMonths.length === 0) && envMonths.length === 0) {
            note.textContent = "No energy data to show right now.";
        }
    } catch (error) {
        console.error(error);
        if (note) note.textContent = "Could not load the energy charts right now.";
    }
}

// living costs per month = energy used in that month x price per kWh
function drawCostChart(months, tariff) {
    new Chart(document.getElementById("costChart"), {
        type: "line",
        data: {
            labels: months.map((m) =>
                new Date(m.month + "-01").toLocaleDateString([], { month: "short", timeZone: "UTC" })
            ),
            datasets: [
                {
                    label: "With smart lighting (measured)",
                    data: months.map((m) => Math.round(m.kwh * tariff)),
                    borderColor: "#5f7a3c",
                    backgroundColor: "#5f7a3c",
                    tension: 0.3,
                    borderWidth: 2,
                    pointRadius: 3,
                },
                {
                    label: "Lights left on (baseline)",
                    data: months.map((m) => Math.round(m.baseline_kwh * tariff)),
                    borderColor: "#b4742a",
                    backgroundColor: "#b4742a",
                    borderDash: [6, 4],        // dashed: "what would have been"
                    tension: 0.3,
                    borderWidth: 2,
                    pointRadius: 3,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: { display: true, text: "Living costs per month", font: { size: 15, weight: "600" } },
                legend: { position: "bottom" },    // two lines need a legend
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
                backgroundColor: ["#b4742a", "#5f7a3c"],
                borderRadius: 6,
                barPercentage: 0.9,
                categoryPercentage: 0.5,
                maxBarThickness: 120,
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

    if (baseline > 0) {
        const saved = Math.round((1 - actual / baseline) * 100);
        note.textContent = "Sample data: " + actual + " kWh measured against " + baseline +
            " kWh with the lights left on (" + saved + " % less).";
    }
}

loadCharts();