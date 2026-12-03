const LIMIT = 61;     // % humidity; above this a room is "Humid"

// which board belongs to which space
const letters = { common: "A", room1: "B", room2: "C", entrance: "D" };

const STALE_AFTER_S = 30;    // no data for 30 s = offline (from the design)
const DEMO = true;           // true: fake data, so treat the newest reading as "now"

// the four boards and what they have on them
const devices = [
    { letter: "A", room: "common",   covers: "Common area",
      sensors: "Climate, floor temp, light, motion ×2, CO₂, leak, lighting, whole-model power" },
    { letter: "B", room: "room1",    covers: "Room 1",
      sensors: "Climate, floor temp, leak, lighting, room power" },
    { letter: "C", room: "room2",    covers: "Room 2",
      sensors: "Climate, floor temp, leak, lighting, room power" },
    { letter: "D", room: "entrance", covers: "Entrance (outside)",
      sensors: "Outdoor climate, card reader, entry LEDs, buzzer, solar power" },
];

function addCell(row, text, className) {
    const td = document.createElement("td");
    td.textContent = text;
    if (className) td.className = className;
    row.append(td);
}

// "8 s ago", "11 min ago", "2 h ago"
function ageText(seconds) {
    if (!Number.isFinite(seconds)) return "no data";
    if (seconds < 90) return Math.round(seconds) + " s ago";
    if (seconds < 5400) return Math.round(seconds / 60) + " min ago";
    return Math.round(seconds / 3600) + " h ago";
}

// the errors list. Returns the number of errors, or null if there is no error data
async function loadErrors() {
    const list = document.getElementById("errors");
    list.innerHTML = "";

    try {
        const response = await fetch("adminstatus.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const data = await response.json();

        const errors = Array.isArray(data.errors) ? data.errors : [];
        const count = Number.isFinite(data.errors_24h) ? data.errors_24h : errors.length;

        if (errors.length === 0) {
            const li = document.createElement("li");
            li.textContent = "No errors reported.";
            list.append(li);
            return count;
        }

        errors.forEach((e) => {
            const device = devices.find((d) => d.room === e.node);    // gives the letter A to D
            const time = new Date(e.ts);
            const hhmm = Number.isNaN(time.getTime())
                ? ""
                : time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " ";

            const li = document.createElement("li");
            li.textContent = hhmm + (device ? device.letter : "?") + " " + (e.message || "");
            list.append(li);
        });
        return count;
    } catch (error) {
        console.error(error);
        const li = document.createElement("li");
        li.textContent = "No error data available.";
        list.append(li);
        return null;
    }
}

// the devices table. Returns how many are online and the age of the newest reading
function showDevices(readings) {
    const tbody = document.getElementById("devices");
    tbody.innerHTML = "";

    // what counts as "now"
    const times = readings
        .filter((r) => r)
        .map((r) => new Date(r.ts).getTime())
        .filter(Number.isFinite);
    const now = DEMO && times.length ? Math.max(...times) : Date.now();

    let online = 0;
    let newest = Infinity;

    devices.forEach((d) => {
        const r = readings.find((x) => x && x.room === d.room);
        const age = r ? (now - new Date(r.ts).getTime()) / 1000 : NaN;
        const isOnline = Number.isFinite(age) && age <= STALE_AFTER_S;

        if (isOnline) online++;
        if (Number.isFinite(age) && age < newest) newest = age;

        const tr = document.createElement("tr");
        addCell(tr, d.letter);
        addCell(tr, d.covers);
        addCell(tr, d.sensors);
        addCell(tr, isOnline ? "● Online" : "● Offline", isOnline ? "ok" : "bad");
        addCell(tr, ageText(age));
        tbody.append(tr);
    });

    return { online: online, total: devices.length, newest: newest };
}

// one tile in the summary
function addTile(box, label, value, level) {
    const div = document.createElement("div");
    div.className = "stat " + level;

    const l = document.createElement("span");
    l.className = "statlabel";
    l.textContent = label;

    const v = document.createElement("strong");
    v.textContent = value;

    div.append(l, v);
    box.append(div);
}

// the four tiles at the top
function showSummary(humid, errorCount, dev) {
    const box = document.getElementById("summary");
    box.innerHTML = "";

    addTile(box, "Damp warnings", String(humid), humid === 0 ? "good" : "warn");
    addTile(box, "Errors (24 h)",
            errorCount === null ? "n/a" : String(errorCount),
            errorCount === null ? "" : errorCount === 0 ? "good" : "bad");
    addTile(box, "Devices online", dev.online + " of " + dev.total,
            dev.online === dev.total ? "good" : "bad");
    addTile(box, "Last update", ageText(dev.newest === Infinity ? NaN : dev.newest), "");
}

// the rooms table
async function loadRooms() {
    const status = document.getElementById("status");
    const tbody = document.getElementById("rows");

    try {
        const response = await fetch("readings.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Server said " + response.status);
        const readings = await response.json();

        tbody.innerHTML = "";
        let humid = 0;                       // how many rooms are over the limit

        readings.forEach((r) => {
            if (!r || typeof r.room !== "string") return;     // skip rows with no room

            const tr = document.createElement("tr");
            addCell(tr, names[r.room] || r.room);
            addCell(tr, Number.isFinite(r.temp_c) ? r.temp_c + " °C" : "no data");
            addCell(tr, Number.isFinite(r.rh_pct) ? r.rh_pct + " %" : "no data");

            if (r.room === "entrance") {
                addCell(tr, "n/a");                           // no damp flag outdoors
                addCell(tr, "");
            } else if (Number.isFinite(r.rh_pct) && r.rh_pct > LIMIT) {
                humid++;
                addCell(tr, "● Humid", "warn");
                addCell(tr, "Above " + LIMIT + " %");
            } else {
                addCell(tr, "● OK", "ok");
                addCell(tr, "");
            }

            addCell(tr, letters[r.room] || "");
            tbody.append(tr);
        });

        const dev = showDevices(readings);
        const errorCount = await loadErrors();
        showSummary(humid, errorCount, dev);

        status.textContent = "Last updated: " + new Date().toLocaleTimeString();
    } catch (error) {
        console.error(error);
        status.textContent = "Could not load the latest data. Trying again…";
    }
}

loadRooms();
setInterval(loadRooms, 5000);