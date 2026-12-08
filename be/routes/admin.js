const fs = require('node:fs/promises');
const path = require('node:path');
const ejs = require('ejs');
const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { exposeCsrfToken } = require('../middleware/csrf');
const sensorService = require('../services/sensorService');
const { getSensorWarnings } = require('../services/warningService');

const ADMIN_BAR_VIEW = path.join(__dirname, '..', 'views', 'partials', 'adminbar.ejs');
const ADMIN_CSS_LINK = '<link rel="stylesheet" href="/admin-assets/admin.css">';

// Sensor warnings panel, filled by /admin-assets/warnings.js. Placed after the
// summary tiles of the frontend's admin page (or right after the admin bar).
const WARNINGS_PANEL = `
        <section class="sensorwarnings" aria-labelledby="warnTitle">
            <h2 id="warnTitle">Sensor warnings</h2>
            <p id="warnSummary" class="warnsummary" role="status">Checking sensors…</p>
            <ul id="warnList" class="warnlist"></ul>
            <p id="warnMissing" class="warnmissing" hidden></p>
        </section>
        <script src="/admin-assets/warnings.js" defer></script>`;
const SUMMARY_MARKER = /<section class="summary" id="summary"><\/section>/i;

// The frontend's admin page. Served only through this router, never as a static file.
function createAdminRouter(frontendDir) {
  const router = express.Router();
  const adminPagePath = path.join(frontendDir, 'admindashboard.html');

  router.get('/admin', requireAdmin, (req, res) => res.redirect('/admindashboard.html'));

  // Teammate's admin dashboard + the admin bar (user, links, logout) and its stylesheet.
  router.get('/admindashboard.html', requireAdmin, exposeCsrfToken, async (req, res, next) => {
    try {
      const [html, bar] = await Promise.all([
        fs.readFile(adminPagePath, 'utf8'),
        ejs.renderFile(ADMIN_BAR_VIEW, {
          username: req.session.admin.username,
          csrfToken: res.locals.csrfToken,
          current: 'dashboard',
        }),
      ]);
      let page = html.replace(/<\/head>/i, () => `    ${ADMIN_CSS_LINK}\n</head>`);
      page = /<body[^>]*>/i.test(page)
        ? page.replace(/<body[^>]*>/i, (tag) => `${tag}\n${bar}`)
        : bar + page;
      page = SUMMARY_MARKER.test(page)
        ? page.replace(SUMMARY_MARKER, (tag) => `${tag}\n${WARNINGS_PANEL}`)
        : page.replace(bar, () => `${bar}\n<div class="roompage">${WARNINGS_PANEL}</div>`);
      res.set('Cache-Control', 'no-store').type('html').send(page);
    } catch (err) {
      next(err);
    }
  });

  // Data for admindashboard.js (replaces the frontend's adminstatus.json).
  router.get('/admin/data/status', requireAdmin, async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store').json(await sensorService.getAdminStatus(20));
    } catch (err) {
      next(err);
    }
  });

  // Sensor warnings from the latest reading of every sensor (read-only).
  router.get('/admin/data/warnings', requireAdmin, async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store').json(await getSensorWarnings());
    } catch (err) {
      next(err);
    }
  });

  // Read-only view of every table in the database.
  router.get('/admin/database', requireAdmin, exposeCsrfToken, async (req, res, next) => {
    try {
      const [rooms, devices, sensors, readings, entryEvents, systemLogs, admins] = await Promise.all([
        sensorService.getRooms(),
        sensorService.getDevicesWithLastReading(),
        sensorService.getLatestPerSensor(),
        sensorService.getRecentReadings(100),
        sensorService.getRecentEntryEvents(50),
        sensorService.getRecentSystemLogs(50),
        sensorService.getAdminList(),
      ]);
      res.set('Cache-Control', 'no-store').render('admin', {
        admin: req.session.admin,
        rooms: rooms.map((r) => ({ ...r, key: sensorService.roomKey(r) })),
        devices,
        sensors,
        readings,
        entryEvents,
        systemLogs,
        admins,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createAdminRouter;
