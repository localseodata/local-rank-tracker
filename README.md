# Local Rank Tracker

**Local Rank Tracker is a free, open-source, self-hosted geogrid rank tracker for local businesses.** It checks where a business ranks on Google Maps, Apple Maps and Bing Maps from every point of a grid around it and draws the ranks on a street map, so you can see which neighborhoods it wins and where it disappears. It also watches the business's Google reviews, checks its citations, and turns all of it into a white-label client report. Deploy it in one click and own it for good.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-rank-tracker&env=LSD_API_KEY&envDescription=Your%20Local%20SEO%20Data%20API%20key.%20New%20accounts%20get%20400%20free%20credits.&envLink=https%3A%2F%2Flocalseodata.com%2Fsignup&project-name=local-rank-tracker&repository-name=local-rank-tracker&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-rank-tracker)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Flocalseodata%2Flocal-rank-tracker)

The only setting is `LSD_API_KEY`, a [Local SEO Data](https://localseodata.com/signup) API key. New accounts get 400 free credits, enough for eight 5x5 keyword scans.

![Geogrid rank tracking for a plumber in Buffalo: share of local voice, average rank, Google rating and citation score, then each keyword's grid drawn on an OpenStreetMap street map with the rank at every point](docs/dashboard.png)

<sub>Screens show sample data.</sub>

## What it does

- **Rankings on a real map.** Each keyword is scanned from a 3x3 to 9x9 grid around the business and every point is drawn on an OpenStreetMap street map, numbered with the rank from there: green in the map pack, amber on page one of Maps, red further down, grey where it isn't in the top 20.
- **Google, Apple and Bing Maps.** Pick the maps to scan for each business. Apple Maps is the default map on every iPhone and Bing Maps feeds Copilot and Windows search, and few rank trackers show either. A comparison table puts each keyword's share of voice on all three side by side.
- **The numbers agencies report on.** Share of local voice (SoLV, the share of points in the top 3), average rank where found (ARP) and average rank across every point (ATRP), per keyword and averaged, with the change since the last scan.
- **The exact listing, every time.** Adding a business looks it up on Google first and tracks that place, not one with a similar name. The first scan fixes the grid's centre on the business's coordinates, so every scan after it covers exactly the same points.
- **Weekly scans and alerts.** Turn on weekly tracking and get an email, Slack message or webhook when share of voice moves 10 points or the average rank moves a place. It runs on your Local SEO Data account, so there's nothing to schedule on your host.
- **Review alerts.** A daily check of the newest Google reviews alerts you to every new review, sooner on 3 stars or fewer, and when the rating moves. The dashboard shows the rating, the star split and which reviews have no reply.
- **Citation health.** Checks name, address and phone on 18 core directories plus the ones for the business's industry against its Google listing, and lists what to fix with a link to each listing.
- **White-label client reports.** Every business gets a private report link with your logo and colour that saves as a PDF. Reports never mention Local SEO Data.
- **History and CSV.** Every scan is kept, with a trend per keyword and a CSV export of all of them.
- **No surprise spend.** Every button shows its credit cost, and the tracker won't start a scan your balance can't cover.

![Share of local voice for four plumbing keywords on Google Maps, Apple Maps and Bing Maps side by side](docs/maps-comparison.png)

<p>
  <img src="docs/keyword-map.png" alt="One keyword's geogrid on a street map, with SoLV, ARP, ATRP and points found, and the scans before it" width="49%">
  <img src="docs/client-report.png" alt="White-label local search report with the business's rankings on maps, reviews and citations" width="49%">
</p>

## What it costs to run

You pay only for the data, at Local SEO Data's per-call prices (1 credit = $0.005):

| Action | Credits | Cost |
|---|---|---|
| Find a business on Google | 5 | $0.025 |
| Scan one keyword, 5x5 grid (3x3: 18, 7x7: 98, 9x9: 162) | 50 | $0.25 |
| Scan one keyword on Apple Maps or Bing Maps, 5x5 (3 credits a point, grids up to 11x11) | 75 | $0.375 |
| Weekly scans of 10 keywords, 5x5 | ~2,175 a month | ~$10.90 |
| Daily review check | ~60 a month | ~$0.30 |
| Read the 20 newest reviews now | 2 | $0.01 |
| Citation check | up to 58 | up to $0.29 |

Grid points that can't be checked are refunded.

## Deploy

**Vercel, Netlify or Render:** click a button above and paste your key. Each one sets up a Postgres database for you.

**Docker:**

```bash
docker run -p 3000:3000 \
  -e LSD_API_KEY=sk_live_your_key \
  -v rank-tracker-data:/app/data \
  ghcr.io/localseodata/local-rank-tracker
```

Then open http://localhost:3000 and sign in with the same key. Without a database URL the tracker stores everything in SQLite in `/app/data`, so keep the volume.

**From source:**

```bash
npm install
LSD_API_KEY=sk_live_your_key npm run dev
```

### Settings

| Variable | |
|---|---|
| `LSD_API_KEY` | Required. Your Local SEO Data API key. You also sign in with it, so only people with the key can spend its credits. |
| `DATABASE_URL` | Optional. Postgres connection string. `POSTGRES_URL` and `NETLIFY_DATABASE_URL` are read too, which is how the deploy buttons connect storage. Without one, SQLite in `./data`. |
| `DATA_DIR` | Optional. Where the SQLite file goes. |
| `MAP_TILE_URL` | Optional. Map tiles, as `https://…/{z}/{x}/{y}.png`. Defaults to OpenStreetMap's own tile server. |
| `MAP_TILE_ATTRIBUTION` | Optional. The credit line for your tiles (HTML). |
| `DEMO_MODE` | Optional. Set to `true` to let anyone browse the businesses and results without signing in. Visitors can't add, edit, scan or change settings. |

### Map tiles

The maps use [Leaflet](https://leafletjs.com) and, by default, [OpenStreetMap](https://www.openstreetmap.org/copyright)'s tiles, which are free for light use under the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). A dashboard a team keeps open all day should use a tile provider instead: set `MAP_TILE_URL` and `MAP_TILE_ATTRIBUTION` to one from MapTiler, Stadia Maps, Carto, Thunderforest or your own server. For example, Carto's light map:

```bash
MAP_TILE_URL=https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png
MAP_TILE_ATTRIBUTION='&copy; OpenStreetMap contributors &copy; CARTO'
```

## How it works

| Step | API call |
|---|---|
| Find the business's Google listing | [`POST /v1/business/profile`](https://localseodata.com/docs/business-profile) |
| Scan a keyword across the grid | [`POST /v1/geogrid/scan`](https://localseodata.com/docs/geogrid-scan), collected from `/v1/geogrid/status` |
| Read the newest reviews | [`POST /v1/reviews/google`](https://localseodata.com/docs) |
| Check citations | [`POST /v1/audit/citation`](https://localseodata.com/docs/citation-audit) |
| Weekly scans, daily review checks and alerts | [`/v1/monitors`](https://localseodata.com/docs/monitors) |

The code is small on purpose: `lib/lsd.ts` is the API client, `lib/scans.ts` runs and collects scans, `lib/monitor.ts` sets up the weekly and daily monitors and copies their results in, `lib/grid.ts` holds the grid maths and scoring (and is unit tested), `components/geogrid-map.tsx` draws a grid on the map, and `lib/db.ts` stores it all in SQLite or Postgres.

Prefer to ask in plain English? Connect [Local SEO Data's MCP server](https://localseodata.com/docs/mcp-server) to ChatGPT, Claude or Cursor and ask for the same thing.

## FAQ

### What is a geogrid rank tracker?

A normal rank tracker checks Google from one place. A geogrid rank tracker checks it from many points laid out in a grid around the business, because Google Maps results change with where the searcher is standing. The result is a map of where the business shows up in the map pack and where it doesn't.

### What are SoLV, ARP and ATRP?

SoLV (share of local voice) is the share of grid points where the business is in the top 3, the map pack that gets most of the calls. ARP is its average rank at the points where it was found. ATRP is the average across every point, counting "not in the top 20" as 21, so it falls when the business vanishes from part of the map.

### Is there a free local rank tracker?

This one. The software is free and MIT licensed. You only pay for the data each scan uses, $0.25 for a 5x5 keyword scan, and new Local SEO Data accounts get 400 free credits.

### Does it track Apple Maps and Bing Maps rankings?

Yes. Tick Apple Maps or Bing Maps in a business's grid settings and every scan, weekly scan and client report covers them too, each on its own map. Apple and Bing scans find the business by name, since a Google place ID means nothing there, so use the name it has on those maps. They cost 3 credits a point instead of 2.

### Can I use it for clients?

Yes. Add as many businesses as you like, put your logo and colour on the reports, and send each client a report link that saves as a PDF. Results also export to CSV.

### How is it different from Local Falcon or BrightLocal?

Those are hosted subscriptions. This runs on your own host with your data in your own database, and you pay per scan instead of per month. It covers geogrid rank tracking, review alerts, citation checks and reports; it doesn't build citations or send review requests.

### Where is my data stored?

On your own deployment: Postgres if your host provides one, otherwise SQLite. Only you can sign in, with your API key.

Tracking AI recommendations too? The [Local AI Visibility Tracker](https://github.com/localseodata/local-ai-visibility-tracker) does for ChatGPT, Gemini and Google AI Mode what this does for Google Maps.

## License

MIT
