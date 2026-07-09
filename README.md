# StorySlip by Storitellah

**StorySlip** is a small, playful storytelling tool that turns a photo story into a
**narrow receipt-style printable memory slip** — a little printed archive, a visual
receipt, a memory ticket.

Made by [Storitellah](https://storitellah.com).

## What it does

Fill in a story — title, date, location, photographer, 5–10 captions with small
thumbnails, a quote — and StorySlip renders it live as a thermal-receipt-inspired
slip that you can:

- **Export as PDF** (page size matches the receipt, or an A4/Letter strip layout)
- **Print** (browser print dialog, so print-to-PDF also works)
- **Save as an image** (high-resolution PNG)

## Features

- **Story details** — project title, date, location, photographer, optional project
  note and contact/website.
- **Captions** — 5 to 10 entries, each with text, optional timestamp, and an
  optional thumbnail. Drag to reorder (touch and mouse), or use the ↑ ↓ buttons.
- **Images** — drag and drop anywhere on the page, drop directly onto a caption, or
  tap a photo box to upload. Images are downscaled locally, keep their aspect ratio,
  and can be styled as **thermal dither**, **grayscale**, or **original colour**.
- **Quote block** — quote text, speaker name, optional role or location.
- **Receipt sizes** — 58 mm, 80 mm, A4 strip, Letter strip, or a custom width
  (40–210 mm).
- **Colour modes** — clean black & white, or an optional accent colour.
- **Live date & time** — browser local time with timezone, updating every second.
  The slip carries a "printed at" time stamp.
- **Optional GPS** — location permission is *only* requested if you tap the GPS
  button; approximate coordinates are then added next to your location name.
- **Playful extras** — barcode doodle, serial number, torn-paper edges, scissors
  cut line.

## Privacy

- No backend, no login, no tracking, no analytics.
- Images never leave your device — they are stored in your browser only
  (`localStorage`), and exports are generated locally.
- Works offline after the first visit (service worker).

## Running locally

It's a fully static site — any static file server works:

```bash
# from the repo root
python3 -m http.server 8000
# then open http://localhost:8000
```

(Opening `index.html` directly from disk also works, but the service worker /
offline mode needs `http://localhost` or HTTPS.)

## Project structure

```
index.html          App markup (header, editors, preview, support, footer)
styles.css          Mobile-first receipt-inspired styling + print rules
script.js           State, editors, canvas receipt renderer, PDF/PNG/print export
manifest.json       Web app manifest (installable PWA)
service-worker.js   Offline cache for the app shell
favicon.svg / .ico  Favicons
icons/              App icons (192, 512, maskable, apple-touch)
tools/make_icons.py Regenerates the PNG/ICO icons (requires Pillow)
DEPLOYMENT.md       Cloudflare Pages deployment guide
TESTING.md          Testing checklist and notes
```

The PDF exporter is dependency-free: the receipt is rendered to a canvas at
~305 dpi and embedded as a JPEG in a minimal hand-built PDF, so everything keeps
working offline.

## Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md) for the step-by-step Cloudflare Pages guide
(the short version: push to GitHub, connect the repo in Cloudflare Pages, no build
command, output directory `/`).

## Demo content

On first visit the app loads a demo story — *"Light in the Lanes"* — with five
sample captions, generated placeholder thumbnails, and a sample quote, so the
receipt preview is never empty. Use **↺ Load demo story** to bring it back at any
time, or **🗑 Clear all** to start fresh.

## Support the creator

- Patreon: [patreon.com/kiberastories](https://patreon.com/kiberastories)
- Ko-fi: [ko-fi.com/kiberastories](https://ko-fi.com/kiberastories)
- M-Pesa: +254 711 254 986

---

**StorySlip** by [Storitellah](https://storitellah.com)
