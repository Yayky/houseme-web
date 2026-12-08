// Read-only queries for sensor data (database: houseme).
// Timestamps in the database are UTC (MySQL system time zone is UTC).
const pool = require('../config/database');

// Maps database sensor types to the field names the frontend uses.
const FIELD_BY_SENSOR_TYPE = {
  Temperature: 'temp_c',
  Outdoor_Temperature: 'temp_c',
  Humidity: 'rh_pct',
  Outdoor_Humidity: 'rh_pct',
  Pressure: 'pressure_hpa',
  Outdoor_Pressure: 'pressure_hpa',
  Floor_Temperature: 'surface_c',
  Water_Level: 'water_level',
  Lighting_Level: 'light_level',
  Red_LED: 'red_led',
  Green_LED: 'green_led',
  Buzzer: 'buzzer',
  Solar_Voltage: 'solar_voltage',
};

// On/off sensors (unit "bool"): sent to the frontend as true/false.
const BOOLEAN_FIELDS = new Set(['red_led', 'green_led', 'buzzer']);

// Every known sensor type is drawn in the room charts.
const HISTORY_SENSOR_TYPES = Object.keys(FIELD_BY_SENSOR_TYPE);

// The frontend identifies spaces by fixed keys; map database room names to them.
// Unknown rooms get "room_<id>" so they still appear.
const ROOM_KEY_BY_NAME = {
  'Common area': 'common',
  'Room 1': 'room1',
  Entrance: 'entrance',
};

function roomKey(room) {
  return ROOM_KEY_BY_NAME[room.room_name] || `room_${room.room_id}`;
}

// Finds the database room for a frontend key (e.g. "room1"), or null.
async function findRoomByKey(key) {
  const rooms = await getRooms();
  return rooms.find((r) => roomKey(r) === key) || null;
}

// "2026-12-01 14:26:19" (UTC) -> "2026-12-01T14:26:19Z"
function toIsoUtc(mysqlDatetime) {
  return mysqlDatetime ? mysqlDatetime.replace(' ', 'T') + 'Z' : null;
}

async function getRooms() {
  const [rows] = await pool.execute(
    'SELECT room_id, room_name, room_type, floor FROM Rooms ORDER BY room_id'
  );
  return rows;
}

// Latest value of every sensor (one row per sensor, also sensors without data).
async function getLatestPerSensor() {
  const [rows] = await pool.execute(
    `SELECT s.sensor_id, s.sensor_type, s.unit, s.device_id, s.room_id,
            d.device_name, r.value, r.received_at
       FROM Sensors s
       JOIN Devices d ON d.device_id = s.device_id
       LEFT JOIN Sensor_Readings r
              ON r.reading_id = (SELECT MAX(r2.reading_id)
                                   FROM Sensor_Readings r2
                                  WHERE r2.sensor_id = s.sensor_id)
      ORDER BY s.room_id, s.sensor_id`
  );
  return rows;
}

// Latest readings grouped per room, in the format the dashboard expects:
// [{ room, name, ts, temp_c, rh_pct, pressure_hpa, surface_c, water_level,
//    light_level, red_led, green_led, buzzer, solar_voltage }] (only fields with data)
async function getLatestReadingsByRoom() {
  const [rooms, sensors] = await Promise.all([getRooms(), getLatestPerSensor()]);

  return rooms.map((room) => {
    const entry = { room: roomKey(room), name: room.room_name, ts: null };
    for (const s of sensors) {
      if (s.room_id !== room.room_id || s.value === null) continue;
      const field = FIELD_BY_SENSOR_TYPE[s.sensor_type];
      if (field) entry[field] = BOOLEAN_FIELDS.has(field) ? Number(s.value) !== 0 : Number(s.value);
      const ts = toIsoUtc(s.received_at);
      if (!entry.ts || ts > entry.ts) entry.ts = ts;
    }
    return entry;
  });
}

// History of one room, averaged into time buckets so the chart stays light.
// Returns [{ room, ts, temp_c, rh_pct, pressure_hpa, surface_c, water_level,
// light_level, solar_voltage, red_led, green_led, buzzer }] sorted by time.
// On/off sensors are given as the share of the bucket they were on (0-100 %).
async function getRoomHistory(room, hours, bucketSeconds) {
  const roomId = room.room_id;
  // The window ends at the room's own latest reading (not at "now"), so the
  // chart still shows the most recent data when the devices are not sending.
  // A room without any reading has last_at = NULL and returns no rows.
  const types = HISTORY_SENSOR_TYPES.map(() => '?').join(', ');
  const [rows] = await pool.execute(
    `SELECT s.sensor_type,
            FLOOR(UNIX_TIMESTAMP(r.received_at) / ?) * ? AS bucket,
            AVG(r.value) AS avg_value
       FROM Sensor_Readings r
       JOIN Sensors s ON s.sensor_id = r.sensor_id
       JOIN (SELECT MAX(r2.received_at) AS last_at
               FROM Sensor_Readings r2
               JOIN Sensors s2 ON s2.sensor_id = r2.sensor_id
              WHERE s2.room_id = ?
                AND s2.sensor_type IN (${types})) latest
      WHERE s.room_id = ?
        AND s.sensor_type IN (${types})
        AND r.received_at >  latest.last_at - INTERVAL ? HOUR
        AND r.received_at <= latest.last_at
      GROUP BY s.sensor_type, bucket
      ORDER BY bucket`,
    [bucketSeconds, bucketSeconds, roomId, ...HISTORY_SENSOR_TYPES, roomId, ...HISTORY_SENSOR_TYPES, hours]
  );

  const byBucket = new Map();
  for (const row of rows) {
    const field = FIELD_BY_SENSOR_TYPE[row.sensor_type];
    if (!field) continue;
    const bucket = Number(row.bucket);
    if (!byBucket.has(bucket)) {
      byBucket.set(bucket, { room: roomKey(room), ts: new Date(bucket * 1000).toISOString() });
    }
    const avg = Number(row.avg_value);
    byBucket.get(bucket)[field] = BOOLEAN_FIELDS.has(field)
      ? Math.round(avg * 100)
      : Math.round(avg * 10) / 10;
  }
  return [...byBucket.values()];
}

// ---- Admin overview (read-only) ----

async function getDevicesWithLastReading() {
  const [rows] = await pool.execute(
    `SELECT d.device_id, d.device_name, d.status, d.last_seen,
            COUNT(DISTINCT s.sensor_id) AS sensor_count,
            MAX(r.received_at) AS last_reading_at
       FROM Devices d
       LEFT JOIN Sensors s ON s.device_id = d.device_id
       LEFT JOIN Sensor_Readings r ON r.sensor_id = s.sensor_id
      GROUP BY d.device_id, d.device_name, d.status, d.last_seen
      ORDER BY d.device_id`
  );
  return rows;
}

async function getRecentReadings(limit) {
  const [rows] = await pool.execute(
    `SELECT r.reading_id, r.received_at, r.value, s.sensor_id, s.sensor_type, s.unit,
            d.device_name, rm.room_name
       FROM Sensor_Readings r
       JOIN Sensors s ON s.sensor_id = r.sensor_id
       JOIN Devices d ON d.device_id = s.device_id
       LEFT JOIN Rooms rm ON rm.room_id = s.room_id
      ORDER BY r.reading_id DESC
      LIMIT ?`,
    [String(limit)]
  );
  return rows;
}

async function getRecentEntryEvents(limit) {
  const [rows] = await pool.execute(
    `SELECT e.event_id, e.occurred_at, e.access_granted, d.device_name
       FROM Entry_Events e
       JOIN Devices d ON d.device_id = e.device_id
      ORDER BY e.occurred_at DESC
      LIMIT ?`,
    [String(limit)]
  );
  return rows;
}

async function getRecentSystemLogs(limit) {
  const [rows] = await pool.execute(
    `SELECT l.log_id, l.created_at, l.error_type, l.message, d.device_name
       FROM System_Logs l
       LEFT JOIN Devices d ON d.device_id = l.device_id
      ORDER BY l.created_at DESC
      LIMIT ?`,
    [String(limit)]
  );
  return rows;
}

// Errors for the admin dashboard, in the format of the frontend's adminstatus.json:
// { errors_24h, errors: [{ ts, node, message }] }; node = room key of the device.
async function getAdminStatus(limit) {
  const [[countRow], [logs], rooms, [deviceRooms]] = await Promise.all([
    pool.execute(
      'SELECT COUNT(*) AS n FROM System_Logs WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 24 HOUR'
    ),
    pool.execute(
      `SELECT log_id, created_at, error_type, message, device_id
         FROM System_Logs
        WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 24 HOUR
        ORDER BY created_at DESC
        LIMIT ?`,
      [String(limit)]
    ),
    getRooms(),
    pool.execute(
      'SELECT device_id, MIN(room_id) AS room_id FROM Sensors WHERE room_id IS NOT NULL GROUP BY device_id'
    ),
  ]);

  const keyByDevice = new Map();
  for (const d of deviceRooms) {
    const room = rooms.find((r) => r.room_id === d.room_id);
    if (room) keyByDevice.set(d.device_id, roomKey(room));
  }

  return {
    errors_24h: Number(countRow[0].n),
    errors: logs.map((l) => ({
      ts: toIsoUtc(l.created_at),
      node: keyByDevice.get(l.device_id) || null,
      message: l.message ? `${l.error_type}: ${l.message}` : l.error_type,
    })),
  };
}

async function getAdminList() {
  // Never select password_hash for display.
  const [rows] = await pool.execute(
    'SELECT admin_id, username, created_at FROM Admins ORDER BY admin_id'
  );
  return rows;
}

module.exports = {
  roomKey,
  getRooms,
  findRoomByKey,
  getAdminStatus,
  getLatestPerSensor,
  getLatestReadingsByRoom,
  getRoomHistory,
  getDevicesWithLastReading,
  getRecentReadings,
  getRecentEntryEvents,
  getRecentSystemLogs,
  getAdminList,
};
