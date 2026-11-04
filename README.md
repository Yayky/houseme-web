# HouseMe! — website and API

**Owner:** Vivien
**Project board:** https://github.com/users/Yayky/projects/1
**Documents:** https://github.com/Yayky/houseme-docs

Requirement IDs below refer to `docs/ANALYSIS.md` section 6 in the docs repo. How each one is meant to
work is in `docs/DESIGN.md`. When something here disagrees with the design, fix the design too — a
design document nobody updates stops being evidence.

**Requirements owned here:** M12, M13, M18, S5, C2, C3, C5

## What lives here

The public site, the dashboard and the REST API that feeds it.

## Decided already, so you are not guessing

- **No login anywhere.** The dashboard is public; a view selector demonstrates the resident and
  operator views. The page must say it demonstrates roles rather than implementing them (W9).
- **Poll every 5 s with `ETag`**, not every second. Nodes publish every 10 s, so one-second polling
  returns ten identical responses out of eleven.
- **Reads are public, writes need auth** (M18). `/api/admin/*` rejects anonymous requests.
- Endpoint list is in `DESIGN.md` 9.3. Page list is in 9.1.

## Two things to answer first

- Which graphs, over what window? It decides Joensley's retention period.
- Does the dashboard show climate and damp risk at all, or only living costs and environmental
  friendliness? Those two were the ones named, and neither covers problem B.

## Not blocked on hardware

Josip publishes a fake publisher on the real contract in sprint 2. Build against that; real readings
arrive in sprint 3.
