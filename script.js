/* ============================================================
   StorySlip by Storitellah — script.js
   Static, offline-friendly. No backend, no tracking, no uploads:
   everything stays in the browser (localStorage only).
   ============================================================ */
(function () {
  "use strict";

  // ----------------------------------------------------------
  // Constants
  // ----------------------------------------------------------
  var STORAGE_KEY = "storyslip-v1";
  var MIN_CAPTIONS = 5;
  var MAX_CAPTIONS = 10;
  var PREVIEW_PPM = 6;   // pixels per mm for on-screen preview
  var EXPORT_PPM = 12;   // pixels per mm for PDF / PNG / print (~305 dpi)
  var STRIP_WIDTH_MM = 80; // strip width used on A4 / Letter sheet layouts
  var PAGE_SIZES = { a4: { w: 210, h: 297 }, letter: { w: 215.9, h: 279.4 } };
  var THUMB_MAX = 640;   // stored thumbnail max dimension (px)
  var MONO = '"Courier New", ui-monospace, Menlo, Consolas, monospace';

  // ----------------------------------------------------------
  // Tiny helpers
  // ----------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function uid() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  // ----------------------------------------------------------
  // State
  // ----------------------------------------------------------
  var state = null; // filled by load() / demoState()

  function blankCaption() {
    return { id: uid(), text: "", time: "", image: null };
  }

  function defaultSettings() {
    return {
      size: "80", customWidth: 70,
      colormode: "bw", accent: "#d4380d",
      imgstyle: "dither",
      showTime: true, showBarcode: true
    };
  }

  // ---- Demo placeholder thumbnails (drawn locally, no assets) ----
  function makePlaceholder(seed, label) {
    var c = document.createElement("canvas");
    c.width = 320; c.height = 240;
    var x = c.getContext("2d");
    var rnd = hashStr(seed);
    function next() { rnd = (rnd * 1103515245 + 12345) >>> 0; return rnd / 4294967296; }
    var hues = [18, 32, 205, 152, 268, 348];
    var hue = hues[Math.floor(next() * hues.length)];
    x.fillStyle = "hsl(" + hue + ", 38%, 82%)";
    x.fillRect(0, 0, 320, 240);
    // scattered shapes for a playful, photo-ish placeholder
    for (var i = 0; i < 7; i++) {
      x.fillStyle = "hsla(" + (hue + i * 24) + ", 45%, " + (30 + next() * 40) + "%, 0.75)";
      var w = 40 + next() * 150, h = 30 + next() * 120;
      var px = next() * 300 - 20, py = next() * 220 - 10;
      if (next() > 0.5) {
        x.beginPath();
        x.arc(px + w / 2, py + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
        x.fill();
      } else {
        x.fillRect(px, py, w, h);
      }
    }
    // horizon band
    x.fillStyle = "hsla(" + hue + ", 30%, 25%, 0.55)";
    x.fillRect(0, 175, 320, 65);
    // label chip
    x.fillStyle = "rgba(255,253,246,0.92)";
    x.fillRect(12, 190, 12 + label.length * 11, 34);
    x.fillStyle = "#1c1a16";
    x.font = "bold 18px " + MONO;
    x.textBaseline = "middle";
    x.fillText(label, 20, 208);
    return c.toDataURL("image/jpeg", 0.85);
  }

  function demoState() {
    var today = new Date();
    var iso = today.getFullYear() + "-" +
      String(today.getMonth() + 1).padStart(2, "0") + "-" +
      String(today.getDate()).padStart(2, "0");
    return {
      title: "Light in the Lanes",
      date: iso,
      location: "Kibera, Nairobi",
      coords: "",
      photographer: "Storitellah",
      note: "Shot in one golden hour. Five frames, one small street, a whole afternoon of stories.",
      contact: "storitellah.com",
      captions: [
        { id: uid(), text: "The lane wakes up — first light on iron-sheet roofs.", time: "07:12", image: makePlaceholder("demo1", "FRAME 01") },
        { id: uid(), text: "Mama Achieng opens her mandazi stand; the queue is already forming.", time: "07:40", image: makePlaceholder("demo2", "FRAME 02") },
        { id: uid(), text: "Two kids race a homemade wire car past the water point.", time: "09:05", image: makePlaceholder("demo3", "FRAME 03") },
        { id: uid(), text: "A wall of hand-painted signs — every shade of blue in one frame.", time: "10:30", image: makePlaceholder("demo4", "FRAME 04") },
        { id: uid(), text: "Last shot: laughter outside the barber shop as the light goes soft.", time: "17:55", image: makePlaceholder("demo5", "FRAME 05") }
      ],
      quote: {
        text: "We don't take pictures of the place. We take pictures of the people who make it a place.",
        by: "Brian O.",
        role: "Photographer, Kibera"
      },
      settings: defaultSettings()
    };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast("Storage is full — images may be too large to keep saved.");
    }
  }
  var saveDebounced = debounce(save, 400);

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.captions)) return null;
      s.settings = Object.assign(defaultSettings(), s.settings || {});
      s.quote = Object.assign({ text: "", by: "", role: "" }, s.quote || {});
      return s;
    } catch (e) { return null; }
  }

  // ----------------------------------------------------------
  // Live clock (browser local time, updates every second)
  // ----------------------------------------------------------
  function startClock() {
    var dEl = $("clock-date"), tEl = $("clock-time"), zEl = $("clock-zone");
    var zone = "";
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) { /* older browsers */ }
    function tick() {
      var now = new Date();
      dEl.textContent = now.toLocaleDateString(undefined, {
        weekday: "short", year: "numeric", month: "short", day: "numeric"
      });
      tEl.textContent = now.toLocaleTimeString(undefined, {
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      });
      var abbr = "";
      try {
        var parts = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(now);
        var tzPart = parts.find(function (p) { return p.type === "timeZoneName"; });
        abbr = tzPart ? tzPart.value : "";
      } catch (e) { /* ignore */ }
      zEl.textContent = zone ? zone + (abbr && abbr !== zone ? " · " + abbr : "") : abbr;
    }
    tick();
    setInterval(tick, 1000);
  }

  // ----------------------------------------------------------
  // Image intake: file -> downscaled JPEG data URL
  // ----------------------------------------------------------
  function fileToThumb(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error("Not an image")); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var s = Math.min(1, THUMB_MAX / Math.max(img.naturalWidth, img.naturalHeight));
          var w = Math.max(1, Math.round(img.naturalWidth * s));
          var h = Math.max(1, Math.round(img.naturalHeight * s));
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", 0.85));
        } catch (e) { reject(e); }
        finally { URL.revokeObjectURL(url); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
      img.src = url;
    });
  }

  // Cache of decoded Image objects keyed by data URL (rendering needs them synchronously)
  var imgCache = {};
  function getImage(dataUrl) {
    if (!dataUrl) return null;
    var entry = imgCache[dataUrl];
    if (entry) return entry.ready ? entry.img : null;
    var img = new Image();
    entry = { img: img, ready: false };
    imgCache[dataUrl] = entry;
    img.onload = function () { entry.ready = true; requestRender(); };
    img.src = dataUrl;
    return null;
  }

  // ----------------------------------------------------------
  // Receipt-style image processing (grayscale / thermal dither)
  // ----------------------------------------------------------
  var BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  function processThumb(img, targetW, targetH, style) {
    var c = document.createElement("canvas");
    c.width = targetW; c.height = targetH;
    var x = c.getContext("2d");
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, targetW, targetH);
    if (style === "color") return c;
    var d = x.getImageData(0, 0, targetW, targetH);
    var px = d.data;
    for (var y = 0; y < targetH; y++) {
      for (var i = 0; i < targetW; i++) {
        var o = (y * targetW + i) * 4;
        var lum = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
        // gentle contrast boost so prints stay readable
        lum = clamp((lum - 128) * 1.15 + 136, 0, 255);
        var v;
        if (style === "dither") {
          v = lum > ((BAYER[y & 3][i & 3] + 0.5) / 16) * 255 ? 250 : 22;
        } else {
          v = lum;
        }
        px[o] = px[o + 1] = px[o + 2] = v;
      }
    }
    x.putImageData(d, 0, 0);
    return c;
  }

  // ----------------------------------------------------------
  // Receipt renderer (canvas). Draws in two passes:
  // pass 1 measures total height, pass 2 draws for real.
  // ----------------------------------------------------------
  function receiptWidthMm() {
    var s = state.settings;
    if (s.size === "58") return 58;
    if (s.size === "80") return 80;
    if (s.size === "custom") return clamp(Number(s.customWidth) || 70, 40, 210);
    return STRIP_WIDTH_MM; // a4 / letter strips print at 80mm wide
  }

  function drawReceipt(ppm) {
    var wMm = receiptWidthMm();
    var W = Math.round(wMm * ppm);
    var s = state.settings;
    var ink = "#1c1a16";
    var accent = s.colormode === "accent" ? s.accent : ink;
    var pad = Math.round(4.5 * ppm);
    var innerW = W - pad * 2;

    // Fonts sized in mm so every width looks like the same receipt
    function font(mm, bold) { return (bold ? "bold " : "") + Math.round(mm * ppm) + "px " + MONO; }
    var lh = function (mm) { return Math.round(mm * ppm * 1.45); };

    function makePass(ctx) {
      var y = Math.round(6 * ppm);

      function wrap(text, fmm, bold, maxW) {
        ctx.font = font(fmm, bold);
        maxW = maxW || innerW;
        var words = String(text).split(/\s+/).filter(Boolean);
        var lines = [], line = "";
        words.forEach(function (word) {
          // hard-break extremely long words
          while (ctx.measureText(word).width > maxW && word.length > 4) {
            var cut = word.length - 1;
            while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxW) cut--;
            var head = word.slice(0, cut);
            if (line) { lines.push(line); line = ""; }
            lines.push(head);
            word = word.slice(cut);
          }
          var test = line ? line + " " + word : word;
          if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
          else line = test;
        });
        if (line) lines.push(line);
        return lines;
      }

      function text(str, fmm, opts) {
        opts = opts || {};
        var lines = wrap(str, fmm, opts.bold, opts.maxW);
        ctx.font = font(fmm, opts.bold);
        ctx.fillStyle = opts.color || ink;
        ctx.textBaseline = "alphabetic";
        lines.forEach(function (ln) {
          var tx = pad;
          if (opts.align === "center") tx = W / 2 - ctx.measureText(ln).width / 2;
          if (opts.align === "right") tx = W - pad - ctx.measureText(ln).width;
          y += lh(fmm);
          if (!ctx.measureOnly) ctx.fillText(ln, tx, y - lh(fmm) * 0.28);
        });
      }

      function gap(mm) { y += Math.round(mm * ppm); }

      function dashes(color) {
        gap(1.6);
        if (!ctx.measureOnly) {
          ctx.strokeStyle = color || ink;
          ctx.lineWidth = Math.max(1, Math.round(0.28 * ppm));
          ctx.setLineDash([Math.round(1.4 * ppm), Math.round(1.1 * ppm)]);
          ctx.beginPath();
          ctx.moveTo(pad, y);
          ctx.lineTo(W - pad, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        gap(2.6);
      }

      function kv(label, value, fmm) {
        fmm = fmm || 2.9;
        ctx.font = font(fmm, true);
        var labelW = ctx.measureText(label).width;
        var valLines = wrap(value, fmm, false, innerW - labelW - 2 * ppm);
        if (!ctx.measureOnly) {
          ctx.fillStyle = ink;
          ctx.font = font(fmm, true);
          ctx.fillText(label, pad, y + lh(fmm) * 0.72);
          ctx.font = font(fmm, false);
          valLines.forEach(function (ln, i) {
            ctx.fillText(ln, pad + labelW + 2 * ppm, y + lh(fmm) * (0.72 + i));
          });
        }
        y += lh(fmm) * Math.max(1, valLines.length);
      }

      // ---------- Header ----------
      text("* * * MEMORY SLIP * * *", 2.6, { align: "center", color: accent, bold: true });
      gap(1.2);
      var title = (state.title || "Untitled Story").toUpperCase();
      text(title, wMm <= 62 ? 4.4 : 4.8, { align: "center", bold: true });
      gap(0.6);
      text("a photo story receipt", 2.4, { align: "center", color: "#6b665a" });
      dashes(accent);

      // ---------- Meta ----------
      var dateStr = state.date ? formatDate(state.date) : formatDate(null);
      kv("DATE:", dateStr);
      if (s.showTime) kv("PRINTED:", nowStamp());
      if (state.location) kv("PLACE:", state.location);
      if (state.coords) kv("GPS:", state.coords);
      if (state.photographer) kv("PHOTOS:", state.photographer);
      dashes(accent);

      // ---------- Captions ----------
      var caps = state.captions.filter(function (c) { return c.text || c.image; });
      caps.forEach(function (cap, idx) {
        var num = String(idx + 1).padStart(2, "0");
        // number + timestamp row
        ctx.font = font(2.7, true);
        if (!ctx.measureOnly) {
          ctx.fillStyle = accent;
          ctx.fillText("#" + num, pad, y + lh(2.7) * 0.72);
          if (cap.time) {
            ctx.fillStyle = "#6b665a";
            ctx.font = font(2.5, false);
            var t = "[" + cap.time + "]";
            ctx.fillText(t, W - pad - ctx.measureText(t).width, y + lh(2.7) * 0.72);
          }
        }
        y += lh(2.7);
        // thumbnail
        if (cap.image) {
          var img = getImage(cap.image);
          var thumbW = Math.round(innerW * 0.78);
          var ratio = img ? img.naturalHeight / img.naturalWidth : 0.72;
          var thumbH = Math.round(thumbW * clamp(ratio, 0.3, 1.6));
          gap(1);
          if (!ctx.measureOnly) {
            var tx0 = Math.round(W / 2 - thumbW / 2);
            if (img) {
              var proc = processThumb(img, thumbW, thumbH, s.imgstyle);
              ctx.drawImage(proc, tx0, y);
            } else {
              ctx.fillStyle = "#eee8da";
              ctx.fillRect(tx0, y, thumbW, thumbH);
            }
            ctx.strokeStyle = ink;
            ctx.lineWidth = Math.max(1, Math.round(0.25 * ppm));
            ctx.strokeRect(tx0 + 0.5, y + 0.5, thumbW - 1, thumbH - 1);
          }
          y += thumbH;
          gap(1.6);
        }
        if (cap.text) text(cap.text, 2.9);
        gap(idx === caps.length - 1 ? 1 : 3);
      });
      if (caps.length) dashes(accent);

      // ---------- Quote ----------
      if (state.quote.text) {
        gap(0.6);
        text("\u201C", 6.5, { align: "center", color: accent, bold: true });
        gap(-2.5);
        text(state.quote.text, 3.1, { align: "center", bold: true, maxW: innerW * 0.92 });
        gap(1.2);
        if (state.quote.by) {
          var byline = "\u2014 " + state.quote.by + (state.quote.role ? ", " + state.quote.role : "");
          text(byline, 2.6, { align: "center", color: "#6b665a" });
        }
        dashes(accent);
      }

      // ---------- Note / contact ----------
      if (state.note) { text("NOTE: " + state.note, 2.6, { color: "#464238" }); gap(1.6); }
      if (state.contact) { text(state.contact, 2.7, { align: "center", bold: true }); gap(1.2); }

      text("*** THANK YOU FOR REMEMBERING ***", 2.5, { align: "center", color: accent, bold: true });
      gap(1.6);

      // ---------- Barcode doodle + serial ----------
      if (s.showBarcode) {
        var seed = hashStr((state.title || "storyslip") + (state.date || ""));
        var bw = Math.round(innerW * 0.72);
        var bx = Math.round(W / 2 - bw / 2);
        var bh = Math.round(7 * ppm);
        if (!ctx.measureOnly) {
          ctx.fillStyle = ink;
          var cx = bx, r = seed;
          while (cx < bx + bw) {
            r = (r * 1103515245 + 12345) >>> 0;
            var bar = Math.max(1, Math.round(((r >> 8) % 4 + 1) * 0.32 * ppm));
            var spc = Math.max(1, Math.round(((r >> 16) % 3 + 1) * 0.3 * ppm));
            if ((r & 1) === 0) ctx.fillRect(cx, y, bar, bh);
            cx += bar + spc;
          }
        }
        y += bh;
        gap(1.4);
        var serial = "NO. " + (state.date ? state.date.replace(/-/g, "") : "00000000") +
          "-" + String(seed % 10000).padStart(4, "0");
        text(serial, 2.4, { align: "center", color: "#6b665a" });
        gap(1);
      }

      // ---------- Footer credit ----------
      dashes(accent);
      text("StorySlip by Storitellah", 2.7, { align: "center", bold: true });
      text("storitellah.com", 2.5, { align: "center", color: accent });
      gap(2);
      // scissors cut line, sized to the receipt width
      ctx.font = font(2.6, false);
      var dashUnit = "- ";
      var dashCount = Math.max(4, Math.floor((innerW - ctx.measureText("\u2702 ").width) / ctx.measureText(dashUnit).width));
      text("\u2702 " + dashUnit.repeat(dashCount).trim(), 2.6, { align: "center", color: "#9a9484" });
      gap(4);

      return y;
    }

    // Pass 1: measure with a throwaway context
    var probe = document.createElement("canvas");
    probe.width = W; probe.height = 8;
    var mctx = probe.getContext("2d");
    mctx.measureOnly = true;
    var H = Math.ceil(makePass(mctx));

    // Pass 2: draw for real
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fffdf6";
    ctx.fillRect(0, 0, W, H);
    // subtle paper grain
    ctx.fillStyle = "rgba(28,26,22,0.028)";
    var g = hashStr("grain");
    for (var i = 0; i < W * H / 2200; i++) {
      g = (g * 1103515245 + 12345) >>> 0;
      ctx.fillRect((g >> 8) % W, (g >> 4) % H, 1, 1);
    }
    makePass(ctx);
    return { canvas: canvas, wMm: wMm, hMm: H / ppm };
  }

  function formatDate(iso) {
    var d = iso ? new Date(iso + "T12:00:00") : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }).toUpperCase();
  }

  function nowStamp() {
    var now = new Date();
    var t = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    var abbr = "";
    try {
      var parts = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(now);
      var p = parts.find(function (q) { return q.type === "timeZoneName"; });
      abbr = p ? " " + p.value : "";
    } catch (e) { /* ignore */ }
    return t + abbr;
  }

  // ----------------------------------------------------------
  // Preview rendering
  // ----------------------------------------------------------
  var renderQueued = false;
  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      renderPreview();
    });
  }

  function renderPreview() {
    var out = drawReceipt(PREVIEW_PPM);
    var target = $("receipt-canvas");
    target.width = out.canvas.width;
    target.height = out.canvas.height;
    target.getContext("2d").drawImage(out.canvas, 0, 0);
    // fit inside the preview panel, but never above true CSS-mm size
    var scroll = $("preview-scroll");
    var avail = Math.max(180, scroll.clientWidth - 28);
    var cssW = Math.min(avail, out.wMm * 3.9);
    target.style.width = cssW + "px";
    target.style.height = (cssW * out.canvas.height / out.canvas.width) + "px";

    var labels = { "58": "58 mm", "80": "80 mm", a4: "A4 strip · 80 mm", letter: "Letter strip · 80 mm", custom: receiptWidthMm() + " mm" };
    $("preview-size-label").textContent = labels[state.settings.size] || "";
  }

  // ----------------------------------------------------------
  // Minimal PDF writer (JPEG pages, no dependencies)
  // ----------------------------------------------------------
  var MM_TO_PT = 72 / 25.4;

  function buildPdf(pages) {
    // pages: [{ jpeg: Uint8Array, imgW, imgH, pageWmm, pageHmm, xMm, yMm, wMm, hMm }]
    var enc = new TextEncoder();
    var chunks = [];
    var offsets = [];
    var pos = 0;
    function push(part) {
      var bytes = typeof part === "string" ? enc.encode(part) : part;
      chunks.push(bytes);
      pos += bytes.length;
    }
    function obj(n, body) { offsets[n] = pos; push(n + " 0 obj\n" + body + "\nendobj\n"); }

    push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
    var kidsIds = [];
    var nextId = 3;
    var pageDefs = pages.map(function (p) {
      var ids = { page: nextId, img: nextId + 1, content: nextId + 2 };
      nextId += 3;
      kidsIds.push(ids.page + " 0 R");
      return { p: p, ids: ids };
    });

    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [" + kidsIds.join(" ") + "] /Count " + pages.length + " >>");

    pageDefs.forEach(function (def) {
      var p = def.p, ids = def.ids;
      var pw = (p.pageWmm * MM_TO_PT).toFixed(2);
      var ph = (p.pageHmm * MM_TO_PT).toFixed(2);
      obj(ids.page,
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "]" +
        " /Resources << /XObject << /Im" + ids.img + " " + ids.img + " 0 R >> >>" +
        " /Contents " + ids.content + " 0 R >>");
      offsets[ids.img] = pos;
      push(ids.img + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + p.imgW +
        " /Height " + p.imgH + " /ColorSpace /DeviceRGB /BitsPerComponent 8" +
        " /Filter /DCTDecode /Length " + p.jpeg.length + " >>\nstream\n");
      push(p.jpeg);
      push("\nendstream\nendobj\n");
      var w = (p.wMm * MM_TO_PT).toFixed(2);
      var h = (p.hMm * MM_TO_PT).toFixed(2);
      var x = (p.xMm * MM_TO_PT).toFixed(2);
      var y = ((p.pageHmm - p.yMm - p.hMm) * MM_TO_PT).toFixed(2);
      var stream = "q\n" + w + " 0 0 " + h + " " + x + " " + y + " cm\n/Im" + ids.img + " Do\nQ";
      obj(ids.content, "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream");
    });

    var xrefPos = pos;
    var count = nextId;
    var xref = "xref\n0 " + count + "\n0000000000 65535 f \n";
    for (var n = 1; n < count; n++) {
      xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
    }
    push(xref);
    push("trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF");

    var total = chunks.reduce(function (a, c) { return a + c.length; }, 0);
    var outBytes = new Uint8Array(total);
    var o = 0;
    chunks.forEach(function (c) { outBytes.set(c, o); o += c.length; });
    return new Blob([outBytes], { type: "application/pdf" });
  }

  function canvasToJpegBytes(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error("Could not encode image")); return; }
        blob.arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); }, reject);
      }, "image/jpeg", 0.92);
    });
  }

  function sliceCanvas(src, yPx, hPx) {
    var c = document.createElement("canvas");
    c.width = src.width;
    c.height = hPx;
    var x = c.getContext("2d");
    x.fillStyle = "#fffdf6";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(src, 0, yPx, src.width, hPx, 0, 0, src.width, hPx);
    return c;
  }

  function exportFilename(ext) {
    var slug = (state.title || "storyslip").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "storyslip";
    return slug + "-memory-slip." + ext;
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function exportPdf() {
    toast("Building PDF…");
    // wait for any pending thumbnails to decode
    setTimeout(function () {
      var out = drawReceipt(EXPORT_PPM);
      var size = state.settings.size;
      var jobs;
      if (size === "a4" || size === "letter") {
        var page = PAGE_SIZES[size];
        var margin = 10;
        var usableH = page.h - margin * 2;
        var xMm = (page.w - out.wMm) / 2;
        var slices = [];
        var totalPx = out.canvas.height;
        var pxPerMm = out.canvas.width / out.wMm;
        var pageHPx = Math.floor(usableH * pxPerMm);
        for (var yPx = 0; yPx < totalPx; yPx += pageHPx) {
          var hPx = Math.min(pageHPx, totalPx - yPx);
          slices.push({ canvas: sliceCanvas(out.canvas, yPx, hPx), hMm: hPx / pxPerMm });
        }
        jobs = slices.map(function (sl) {
          return canvasToJpegBytes(sl.canvas).then(function (bytes) {
            return {
              jpeg: bytes, imgW: sl.canvas.width, imgH: sl.canvas.height,
              pageWmm: page.w, pageHmm: page.h,
              xMm: xMm, yMm: margin, wMm: out.wMm, hMm: sl.hMm
            };
          });
        });
      } else {
        // roll formats: the PDF page IS the receipt
        jobs = [canvasToJpegBytes(out.canvas).then(function (bytes) {
          return {
            jpeg: bytes, imgW: out.canvas.width, imgH: out.canvas.height,
            pageWmm: out.wMm, pageHmm: out.hMm,
            xMm: 0, yMm: 0, wMm: out.wMm, hMm: out.hMm
          };
        })];
      }
      Promise.all(jobs).then(function (pages) {
        downloadBlob(buildPdf(pages), exportFilename("pdf"));
        toast("PDF exported ✓");
      }).catch(function () { toast("PDF export failed — try again."); });
    }, 60);
  }

  function exportPng() {
    toast("Rendering image…");
    setTimeout(function () {
      var out = drawReceipt(EXPORT_PPM);
      out.canvas.toBlob(function (blob) {
        if (!blob) { toast("Image export failed."); return; }
        downloadBlob(blob, exportFilename("png"));
        toast("Image saved ✓");
      }, "image/png");
    }, 60);
  }

  function printReceipt() {
    var out = drawReceipt(EXPORT_PPM);
    var area = $("print-area");
    area.innerHTML = "";
    var img = new Image();
    img.onload = function () {
      requestAnimationFrame(function () { window.print(); });
    };
    img.src = out.canvas.toDataURL("image/jpeg", 0.92);
    img.style.width = out.wMm + "mm";
    area.appendChild(img);
  }

  // ----------------------------------------------------------
  // Caption editor UI
  // ----------------------------------------------------------
  function renderCaptions() {
    var list = $("caption-list");
    list.innerHTML = "";
    var canDelete = state.captions.length > MIN_CAPTIONS;
    state.captions.forEach(function (cap, idx) {
      var li = document.createElement("li");
      li.className = "caption-item";
      li.dataset.id = cap.id;

      // drag handle
      var handle = document.createElement("button");
      handle.type = "button";
      handle.className = "drag-handle";
      handle.setAttribute("aria-label", "Drag to reorder caption " + (idx + 1));
      handle.textContent = "⠿";
      li.appendChild(handle);

      // thumbnail slot
      var slot = document.createElement("button");
      slot.type = "button";
      slot.className = "thumb-slot";
      slot.setAttribute("aria-label", cap.image ? "Replace image for caption " + (idx + 1) : "Add image to caption " + (idx + 1));
      if (cap.image) {
        var im = document.createElement("img");
        im.src = cap.image;
        im.alt = "";
        slot.appendChild(im);
        var x = document.createElement("button");
        x.type = "button";
        x.className = "thumb-x";
        x.setAttribute("aria-label", "Remove image from caption " + (idx + 1));
        x.textContent = "✕";
        x.addEventListener("click", function (ev) {
          ev.stopPropagation();
          cap.image = null;
          onChange();
          renderCaptions();
        });
        slot.appendChild(x);
      } else {
        slot.textContent = "＋";
      }
      slot.addEventListener("click", function () { pickImageFor(cap.id); });
      li.appendChild(slot);

      // text fields
      var fields = document.createElement("div");
      fields.className = "caption-fields";
      var ta = document.createElement("textarea");
      ta.rows = 2;
      ta.maxLength = 200;
      ta.placeholder = "Caption " + (idx + 1) + "…";
      ta.value = cap.text;
      ta.setAttribute("aria-label", "Caption " + (idx + 1) + " text");
      ta.addEventListener("input", function () { cap.text = ta.value; onChange(); });
      fields.appendChild(ta);

      var trow = document.createElement("div");
      trow.className = "caption-time-row";
      var tl = document.createElement("span");
      tl.className = "tlabel";
      tl.textContent = "⏱";
      var ti = document.createElement("input");
      ti.type = "time";
      ti.value = cap.time || "";
      ti.setAttribute("aria-label", "Optional timestamp for caption " + (idx + 1));
      ti.addEventListener("input", function () { cap.time = ti.value; onChange(); });
      trow.appendChild(tl);
      trow.appendChild(ti);
      fields.appendChild(trow);
      li.appendChild(fields);

      // tools: up / down / delete
      var tools = document.createElement("div");
      tools.className = "caption-tools";
      var up = toolBtn("↑", "Move caption " + (idx + 1) + " up", idx === 0, function () { moveCaption(idx, idx - 1); });
      var down = toolBtn("↓", "Move caption " + (idx + 1) + " down", idx === state.captions.length - 1, function () { moveCaption(idx, idx + 1); });
      var del = toolBtn("🗑", "Delete caption " + (idx + 1), !canDelete, function () {
        state.captions.splice(idx, 1);
        onChange();
        renderCaptions();
      });
      tools.appendChild(up); tools.appendChild(down); tools.appendChild(del);
      li.appendChild(tools);

      // desktop file drag & drop directly onto a caption row
      li.addEventListener("dragover", function (ev) {
        if (ev.dataTransfer && Array.prototype.some.call(ev.dataTransfer.types, function (t) { return t === "Files"; })) {
          ev.preventDefault();
          li.classList.add("img-drop");
        }
      });
      li.addEventListener("dragleave", function () { li.classList.remove("img-drop"); });
      li.addEventListener("drop", function (ev) {
        li.classList.remove("img-drop");
        if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
          ev.preventDefault();
          ev.stopPropagation();
          fileToThumb(ev.dataTransfer.files[0]).then(function (dataUrl) {
            cap.image = dataUrl;
            onChange();
            renderCaptions();
          }).catch(function () { toast("That file doesn't look like an image."); });
        }
      });

      attachDrag(handle, li);
      list.appendChild(li);
    });

    $("caption-count").textContent = state.captions.length + " / " + MAX_CAPTIONS;
    $("btn-add-caption").disabled = state.captions.length >= MAX_CAPTIONS;
  }

  function toolBtn(label, aria, disabled, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.setAttribute("aria-label", aria);
    b.disabled = disabled;
    b.addEventListener("click", onClick);
    return b;
  }

  function moveCaption(from, to) {
    if (to < 0 || to >= state.captions.length) return;
    var item = state.captions.splice(from, 1)[0];
    state.captions.splice(to, 0, item);
    onChange();
    renderCaptions();
  }

  function pickImageFor(capId) {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      fileToThumb(file).then(function (dataUrl) {
        var cap = state.captions.find(function (c) { return c.id === capId; });
        if (cap) { cap.image = dataUrl; onChange(); renderCaptions(); }
      }).catch(function () { toast("Could not read that image."); });
    });
    input.click();
  }

  // ---- Pointer-based reordering (works with touch AND mouse) ----
  function attachDrag(handle, li) {
    handle.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      var list = $("caption-list");
      var startId = li.dataset.id;
      li.classList.add("dragging");
      handle.setPointerCapture(ev.pointerId);
      var lastTarget = null;

      function itemAt(clientY) {
        var items = Array.prototype.slice.call(list.children);
        for (var i = 0; i < items.length; i++) {
          var r = items[i].getBoundingClientRect();
          if (clientY >= r.top && clientY <= r.bottom) return items[i];
        }
        return null;
      }

      function onMove(e) {
        var over = itemAt(e.clientY);
        if (lastTarget && lastTarget !== over) lastTarget.classList.remove("drag-over");
        if (over && over !== li) { over.classList.add("drag-over"); lastTarget = over; }
        else if (over === li && lastTarget) { lastTarget.classList.remove("drag-over"); lastTarget = null; }
      }

      function onUp(e) {
        handle.releasePointerCapture(ev.pointerId);
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onUp);
        li.classList.remove("dragging");
        if (lastTarget) lastTarget.classList.remove("drag-over");
        var over = itemAt(e.clientY);
        if (over && over.dataset.id !== startId) {
          var from = state.captions.findIndex(function (c) { return c.id === startId; });
          var to = state.captions.findIndex(function (c) { return c.id === over.dataset.id; });
          if (from > -1 && to > -1) moveCaption(from, to);
        }
      }

      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onUp);
    });
  }

  // ---- Bulk image intake: fills empty slots, then appends captions ----
  function addImages(files) {
    var queue = Array.prototype.slice.call(files).filter(function (f) { return /^image\//.test(f.type); });
    if (!queue.length) { toast("No images found in that drop."); return; }
    var seq = Promise.resolve();
    queue.forEach(function (file) {
      seq = seq.then(function () {
        return fileToThumb(file).then(function (dataUrl) {
          var empty = state.captions.find(function (c) { return !c.image; });
          if (empty) { empty.image = dataUrl; }
          else if (state.captions.length < MAX_CAPTIONS) {
            var cap = blankCaption();
            cap.image = dataUrl;
            state.captions.push(cap);
          } else {
            toast("All " + MAX_CAPTIONS + " caption slots are full.");
          }
        }).catch(function () { /* skip unreadable file */ });
      });
    });
    seq.then(function () { onChange(); renderCaptions(); });
  }

  // ----------------------------------------------------------
  // Form binding
  // ----------------------------------------------------------
  function bindText(id, key) {
    var el = $(id);
    el.value = state[key] || "";
    el.addEventListener("input", function () { state[key] = el.value; onChange(); });
  }

  function syncFormFromState() {
    $("f-title").value = state.title || "";
    $("f-date").value = state.date || "";
    $("f-location").value = state.location || "";
    $("f-photographer").value = state.photographer || "";
    $("f-note").value = state.note || "";
    $("f-contact").value = state.contact || "";
    $("f-quote").value = state.quote.text || "";
    $("f-quote-by").value = state.quote.by || "";
    $("f-quote-role").value = state.quote.role || "";
    var s = state.settings;
    var sizeInput = document.querySelector('input[name="size"][value="' + s.size + '"]');
    if (sizeInput) sizeInput.checked = true;
    $("f-custom-width").value = s.customWidth;
    $("custom-width-wrap").hidden = s.size !== "custom";
    var cm = document.querySelector('input[name="colormode"][value="' + s.colormode + '"]');
    if (cm) cm.checked = true;
    $("accent-wrap").hidden = s.colormode !== "accent";
    $("f-accent").value = s.accent;
    var ist = document.querySelector('input[name="imgstyle"][value="' + s.imgstyle + '"]');
    if (ist) ist.checked = true;
    $("f-show-time").checked = !!s.showTime;
    $("f-show-barcode").checked = !!s.showBarcode;
  }

  function onChange() {
    saveDebounced();
    requestRender();
  }

  function bindForm() {
    bindText("f-title", "title");
    bindText("f-location", "location");
    bindText("f-photographer", "photographer");
    bindText("f-note", "note");
    bindText("f-contact", "contact");
    $("f-date").addEventListener("input", function () { state.date = this.value; onChange(); });

    $("f-quote").addEventListener("input", function () { state.quote.text = this.value; onChange(); });
    $("f-quote-by").addEventListener("input", function () { state.quote.by = this.value; onChange(); });
    $("f-quote-role").addEventListener("input", function () { state.quote.role = this.value; onChange(); });

    document.querySelectorAll('input[name="size"]').forEach(function (r) {
      r.addEventListener("change", function () {
        state.settings.size = r.value;
        $("custom-width-wrap").hidden = r.value !== "custom";
        onChange();
      });
    });
    $("f-custom-width").addEventListener("input", function () {
      state.settings.customWidth = clamp(Number(this.value) || 70, 40, 210);
      onChange();
    });
    document.querySelectorAll('input[name="colormode"]').forEach(function (r) {
      r.addEventListener("change", function () {
        state.settings.colormode = r.value;
        $("accent-wrap").hidden = r.value !== "accent";
        onChange();
      });
    });
    $("f-accent").addEventListener("input", function () { state.settings.accent = this.value; onChange(); });
    document.querySelectorAll('input[name="imgstyle"]').forEach(function (r) {
      r.addEventListener("change", function () { state.settings.imgstyle = r.value; onChange(); });
    });
    $("f-show-time").addEventListener("change", function () { state.settings.showTime = this.checked; onChange(); });
    $("f-show-barcode").addEventListener("change", function () { state.settings.showBarcode = this.checked; onChange(); });

    $("btn-add-caption").addEventListener("click", function () {
      if (state.captions.length >= MAX_CAPTIONS) return;
      state.captions.push(blankCaption());
      onChange();
      renderCaptions();
    });

    $("bulk-images").addEventListener("change", function () {
      if (this.files && this.files.length) addImages(this.files);
      this.value = "";
    });

    // GPS is optional and only requested when the user taps the button
    $("btn-gps").addEventListener("click", function () {
      if (!navigator.geolocation) { toast("Geolocation is not available on this device."); return; }
      var btn = this;
      btn.disabled = true;
      navigator.geolocation.getCurrentPosition(function (pos) {
        btn.disabled = false;
        var lat = pos.coords.latitude.toFixed(4);
        var lon = pos.coords.longitude.toFixed(4);
        state.coords = lat + ", " + lon;
        toast("Approximate GPS added to the slip.");
        onChange();
      }, function () {
        btn.disabled = false;
        toast("Location not shared — that's fine, the slip works without it.");
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    });

    $("btn-demo").addEventListener("click", function () {
      state = demoState();
      syncFormFromState();
      renderCaptions();
      onChange();
      toast("Demo story loaded.");
    });

    $("btn-clear").addEventListener("click", function () {
      if (!window.confirm("Clear the whole story? This cannot be undone.")) return;
      state = {
        title: "", date: "", location: "", coords: "", photographer: "",
        note: "", contact: "",
        captions: [], quote: { text: "", by: "", role: "" },
        settings: state.settings
      };
      while (state.captions.length < MIN_CAPTIONS) state.captions.push(blankCaption());
      syncFormFromState();
      renderCaptions();
      onChange();
    });

    // Export buttons (desktop panel + mobile bottom bar)
    $("btn-pdf").addEventListener("click", exportPdf);
    $("btn-print").addEventListener("click", printReceipt);
    $("btn-png").addEventListener("click", exportPng);
    $("bar-pdf").addEventListener("click", exportPdf);
    $("bar-print").addEventListener("click", printReceipt);
    $("bar-png").addEventListener("click", exportPng);
    $("bar-preview").addEventListener("click", function () {
      $("preview-col").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // M-Pesa: tap to copy
    $("btn-mpesa").addEventListener("click", function () {
      var num = "+254711254986";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(num).then(function () {
          toast("M-Pesa number copied: " + num);
        }, function () { toast("M-Pesa: " + num); });
      } else {
        toast("M-Pesa: " + num);
      }
    });

    // Page-level drag & drop of image files
    var dragDepth = 0;
    document.addEventListener("dragenter", function (ev) {
      if (ev.dataTransfer && Array.prototype.some.call(ev.dataTransfer.types, function (t) { return t === "Files"; })) {
        dragDepth++;
        $("drop-hint").hidden = false;
        $("panel-captions").open = true;
      }
    });
    document.addEventListener("dragleave", function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) $("drop-hint").hidden = true;
    });
    document.addEventListener("dragover", function (ev) { ev.preventDefault(); });
    document.addEventListener("drop", function (ev) {
      ev.preventDefault();
      dragDepth = 0;
      $("drop-hint").hidden = true;
      if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
        addImages(ev.dataTransfer.files);
      }
    });

    // Keep the preview crisp on rotation / resize
    var onResize = debounce(function () { requestRender(); }, 150);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    // Collapse editor panels by default on small screens (portrait-first)
    if (window.innerWidth < 560) {
      $("panel-quote").open = false;
      $("panel-style").open = false;
    }
  }

  // ----------------------------------------------------------
  // Service worker (offline support)
  // ----------------------------------------------------------
  function registerSW() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("service-worker.js").catch(function () { /* offline mode unavailable */ });
      });
    }
  }

  // ----------------------------------------------------------
  // Boot
  // ----------------------------------------------------------
  function init() {
    state = load() || demoState();
    while (state.captions.length < MIN_CAPTIONS) state.captions.push(blankCaption());
    if (state.captions.length > MAX_CAPTIONS) state.captions.length = MAX_CAPTIONS;
    syncFormFromState();
    bindForm();
    renderCaptions();
    startClock();
    requestRender();
    // keep the printed-at stamp on the slip fresh
    setInterval(function () { if (state.settings.showTime) requestRender(); }, 60000);
    registerSW();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
