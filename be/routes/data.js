// Read-only data endpoints for the dashboard charts and cards.
// Same-origin, GET only, never modify data, never expose database details.
const express = require('express');
const sensorService = require('../services/sensorService');

const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

function parseIntInRange(value, min, max, fallback) {
  if (value === undefined) return fallback;
  if (!/^\d{1,6}$/.test(String(value))) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

// Latest values per room.
router.get('/readings', async (req, res, next) => {
  try {
    res.json(await sensorService.getLatestReadingsByRoom());
  } catch (err) {
    next(err);
  }
});

// History of one room: /data/history?room=room1&hours=24
router.get('/history', async (req, res, next) => {
  const key = typeof req.query.room === 'string' ? req.query.room : '';
  const hours = parseIntInRange(req.query.hours, 1, 168, 24);
  if (!/^[a-z0-9_]{1,32}$/.test(key) || hours === null) {
    return res.status(400).json({ error: 'Invalid room or hours parameter.' });
  }
  // About 150-300 points per chart, whatever the time range.
  const bucketSeconds = hours <= 1 ? 30 : hours <= 24 ? 300 : 1800;
  try {
    const room = await sensorService.findRoomByKey(key);
    if (!room) return res.json([]); // unknown space: no history (same as the frontend expects)
    res.json(await sensorService.getRoomHistory(room, hours, bucketSeconds));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
