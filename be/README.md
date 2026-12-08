# HouseMe! backend

Express + EJS + MySQL (mysql2). Serves the static frontend from `../html`,
provides read-only data endpoints for the dashboard and a login-protected admin page.

## Run locally

Requires Node.js 22 or newer, Fontys VPN and the SSH tunnel to MySQL (`127.0.0.1:3307`).

```bash
npm install
cp .env.example .env        # fill in DB_PASSWORD and SESSION_SECRET
npm run db:inspect          # read-only check: DB login, TLS, grants, schema
npm run dev                 # http://127.0.0.1:3000
```

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/`, `/dashboard.html`, `/roomdetail.html?room=<key>` | public | Frontend pages |
| `GET /data/readings` | public, read-only | Latest values per room (replaces `readings.json`) |
| `GET /data/history?room=<key>&hours=<1-168>` | public, read-only | Averaged history of one room (replaces `history.json`) |
| `GET /login`, `POST /login` | public | Frontend `login.html` with CSRF token filled in by the server (+ rate limit) |
| `POST /logout` | admin | Destroys the session |
| `GET /admin`, `GET /admindashboard.html` | admin | Frontend admin dashboard, with logout bar |
| `GET /admin/data/status` | admin, read-only | System_Logs errors (replaces `adminstatus.json`) |
| `GET /admin/database` | admin | "All data": read-only view of all tables |
| `/admin-assets/admin.css` | public | Styles of the admin bar and the All data page |
| `GET /health` | public | `ok` if the database query works |

Room keys used by the frontend (`room1`, `common`, `entrance`) are mapped
from `Rooms.room_name` in `services/sensorService.js`. `energy.json` is still sample
data: the database has no energy table yet.

## Frontend files changed by the backend team

`login.html` (real POST form, no client-side password check), `room.js` / `dashboard.js` /
`admindashboard.js` (fetch URLs point to `/data/...` and `/admin/data/status`, `DEMO = false`).
Keep these when a new frontend version is copied in.

## Admin accounts

Stored in `houseme.Admins`. `utils/password.js` accepts Argon2id hashes and the
legacy unsalted SHA-256 hex hashes currently in the table. To migrate an account,
create an Argon2id hash with `npm run hash-password` and update `password_hash`.

## Database access

The app connects as `web_reader@192.168.2.10` with `SELECT` on `houseme.*` only,
over TLS verified against `certs/mysql-ca.pem` (public CA certificate of the MySQL server).
The application never writes to the database.

## Folder structure

```
config/database.js     MySQL connection pool (env based)
middleware/            auth (requireAdmin), CSRF
routes/                auth, admin, data
services/              SQL queries (parameterized)
utils/securityLog.js   JSON security event log (stdout)
views/                 EJS templates (All data page, admin bar)
public/admin.css       admin page styles
utils/html.js          fills login.html with CSRF token / error
scripts/               db:inspect, hash-password
```

## Sensor warnings (admin)

`GET /admin/data/warnings` (admin session required) evaluates the latest reading of
every sensor and is shown as a panel on the admin dashboard. Limits are in
`config/sensorThresholds.js`. Categories: abnormal value (Warning/Critical),
probable sensor fault, no recent data (older than 10 minutes) and sensors that
never sent data. Nothing is stored; a warning disappears when the next reading is normal.
