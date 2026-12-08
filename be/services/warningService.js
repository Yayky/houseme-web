// Sensor warnings for the admin dashboard, computed from the latest reading of
// every sensor (read-only, nothing is stored). A warning disappears by itself as
// soon as the newest reading is normal again.
const pool = require('../config/database');
const { SENSOR_RULES } = require('../config/sensorThresholds');
const { roomKey } = require('./sensorService');

const LEVEL_ORDER = { critical: 0, warning: 1 };

// Latest reading per sensor with its age, measured on the database clock
// (the same clock that sets received_at).
async function getLatestSensorStates() {
  const [rows] = await pool.execute(
    `SELECT s.sensor_id, s.sensor_type, s.unit, s.room_id,
            rm.room_name, d.device_name,
            r.value, r.received_at,
            TIMESTAMPDIFF(SECOND, r.received_at, UTC_TIMESTAMP()) AS age_seconds
       FROM Sensors s
       JOIN Devices d ON d.device_id = s.device_id
       LEFT JOIN Rooms rm ON rm.room_id = s.room_id
       LEFT JOIN Sensor_Readings r
              ON r.reading_id = (SELECT MAX(r2.reading_id)
                                   FROM Sensor_Readings r2
                                  WHERE r2.sensor_id = s.sensor_id)
      ORDER BY s.room_id, s.sensor_id`
  );
  return rows;
}

function outside(value, range, side) {
  if (!range) return false;
  if (side === 'low') return range.min !== undefined && value < range.min;
  return range.max !== undefined && value > range.max;
}

function formatLimit(rule, value) {
  return `${value}${rule.unit || ''}`;
}

// Returns { level, category, message } or null when the value is normal.
function evaluate(rule, value) {
  if (!rule) return null;

  if (outside(value, rule.valid, 'low') || outside(value, rule.valid, 'high')) {
    return {
      level: 'warning',
      category: 'sensor_fault',
      message: 'Value outside the sensor\'s possible range: probable sensor fault',
    };
  }
  for (const level of ['critical', 'warning']) {
    const range = rule[level];
    if (outside(value, range, 'low')) {
      return {
        level,
        category: 'abnormal_value',
        message: `${rule.low || 'Value too low'} (below ${formatLimit(rule, range.min)})`,
      };
    }
    if (outside(value, range, 'high')) {
      return {
        level,
        category: 'abnormal_value',
        message: `${rule.high || 'Value too high'} (above ${formatLimit(rule, range.max)})`,
      };
    }
  }
  return null;
}

function toIsoUtc(mysqlDatetime) {
  return mysqlDatetime ? mysqlDatetime.replace(' ', 'T') + 'Z' : null;
}

async function getSensorWarnings() {
  const states = await getLatestSensorStates();
  const alerts = [];

  for (const s of states) {
    const rule = SENSOR_RULES[s.sensor_type];
    const room = s.room_name || 'No room';
    const sensor = rule ? rule.label : s.sensor_type;

    // Never received any reading: nothing to judge, no warning.
    if (s.value === null) continue;

    const value = Number(s.value);
    const base = {
      room,
      room_key: s.room_id ? roomKey({ room_id: s.room_id, room_name: s.room_name }) : null,
      sensor,
      device: s.device_name,
      value: rule && rule.boolean ? (value !== 0 ? 'On' : 'Off') : value,
      unit: rule ? (rule.boolean ? '' : (rule.unit || '').trim()) : (s.unit || ''),
      ts: toIsoUtc(s.received_at),
      age_seconds: Number(s.age_seconds),
    };

    // Only abnormal values give a warning (no warning for old or missing data);
    // the measurement time is shown with every warning.
    const result = evaluate(rule, value);
    if (result) alerts.push({ ...base, ...result });
  }

  // Critical first, then real problems before sensor faults.
  const categoryOrder = { abnormal_value: 0, sensor_fault: 1 };
  alerts.sort((a, b) => (LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
    || (categoryOrder[a.category] - categoryOrder[b.category])
    || a.room.localeCompare(b.room));

  return {
    counts: {
      critical: alerts.filter((a) => a.level === 'critical').length,
      warning: alerts.filter((a) => a.level === 'warning').length,
    },
    alerts,
    missing: [],
  };
}

module.exports = { getSensorWarnings };
