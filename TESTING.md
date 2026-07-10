# StorySlip — Testing checklist & notes

## How to test locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Service worker + offline mode require `localhost` or HTTPS.

## Checklist

### Story details
- [ ] Edit title, date, location, photographer, note, contact — the receipt
      preview updates live (debounced) and survives a page reload (localStorage).
- [ ] Tap **📍 GPS**: the browser asks for permission *only then*; on success
      approximate coordinates appear on the slip; on denial a friendly toast shows
      and nothing breaks.

### Captions
- [ ] Add captions up to 10 — the **Add caption** button disables at 10.
- [ ] Delete captions down to 5 — the delete button disables at 5.
- [ ] Reorder by dragging the ⠿ handle (mouse **and** touch) and with ↑ / ↓.
- [ ] Each caption accepts an optional timestamp (time input) that shows as
      `[HH:MM]` on the slip.

### Images
- [ ] Tap a photo box → file picker opens (tap-to-upload fallback).
- [ ] Drag an image file onto a specific caption row → replaces that thumbnail.
- [ ] Drag multiple files anywhere on the page → they fill empty slots, then
      append new captions up to the 10 limit.
- [ ] Remove an image with the ✕ badge.
- [ ] Aspect ratio is preserved (tall and wide photos both look right).
- [ ] Image styles: thermal dither / grayscale / original all render on the slip.

### Quote
- [ ] Quote text, speaker, and optional role/location appear centered with the
      big quotation mark; empty quote hides the whole block.

### Receipt preview
- [ ] Sizes: 58 mm, 80 mm, A4 strip, Letter strip, custom width (40–210 mm) —
      the slip re-lays-out and the size label updates.
- [ ] Black & white vs accent colour (colour picker) modes.
- [ ] Time stamp and barcode doodle toggles.
- [ ] Live clock in the header ticks every second and shows the IANA timezone.

### Export
- [ ] **Export PDF**: roll sizes produce a single custom-size page; A4/Letter
      strips center an 80 mm strip and split across pages when long.
- [ ] **Print**: browser dialog opens with only the receipt (print CSS hides the
      app UI); “Save as PDF” in the dialog works as print-to-PDF.
- [ ] **Save image**: downloads a high-res PNG (~305 dpi).

### Mobile / responsive
- [ ] Portrait phone: single column, collapsible panels, bottom toolbar with
      Preview / PDF / Print / Image, safe-area padding on notched iPhones.
- [ ] Landscape phone and tablets: layout stays usable; ≥880 px shows the
      two-column editor + sticky preview.
- [ ] Tap targets are ≥ 44 px; inputs use 16 px font so iOS doesn’t zoom on focus.

### Offline / PWA
- [ ] First load online, then go offline and reload — the app still opens and
      all editing/exporting works (exports are generated locally).
- [ ] Manifest is installable (Add to Home Screen on iOS/Android); icons and
      favicon display; maskable icon looks right on Android launchers.

### Cloudflare deployment
- [ ] After deploying (see DEPLOYMENT.md), verify HTTPS, service worker
      registration, `_headers` responses, and the favicon on the live URL.

## Automated checks performed in development

- `node --check script.js` and `node --check service-worker.js` (syntax).
- Headless Chromium run: page boot, demo render, caption add/reorder/delete
  limits, size/colour switches, PDF blob generation (valid `%PDF-1.4` header and
  page count), PNG export blob, print-area injection, localStorage persistence.

## Known notes

- Very large photo libraries can exceed localStorage (~5 MB); images are
  downscaled to ≤640 px JPEG before storing, and a toast warns if the quota is
  hit (the session keeps working, it just won't persist).
- On iOS, downloads land in the Files app or open in a preview sheet depending
  on iOS version; the Print button + “Save as PDF/Image” from the share sheet is
  a reliable alternative there.
- The service worker never caches third-party requests; there are none anyway —
  the app makes zero network calls beyond its own files.
