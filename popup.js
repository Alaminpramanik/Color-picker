/* ============================================================
   Color Picker & Detector — popup logic
   Tabs: Picker | Palette | Contrast | Convert
   ============================================================ */

const $ = (id) => document.getElementById(id);
const toast = $("toast");
const MAX_HISTORY = 16;

/* ---------------- Color math ---------------- */
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

function toHex(r, g, b) {
  const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function hexToRgb(hex) {
  hex = hex.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const n = parseInt(hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// Parse any CSS color (hex / rgb() / named) using the browser itself.
function parseColor(input) {
  input = input.trim();
  if (!input) return null;
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillStyle = input;
  const computed = ctx.fillStyle; // normalized to #rrggbb or rgba(...)
  // Reject if invalid: setting an invalid value leaves "#000" only when input wasn't black.
  if (computed === "#000000" && !/^#?0{3,6}$|black/i.test(input)) {
    // double-check with a sentinel
    ctx.fillStyle = "#fff";
    ctx.fillStyle = input;
    if (ctx.fillStyle === "#ffffff") return null;
  }
  if (computed.startsWith("#")) return hexToRgb(computed);
  const m = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return { r: +m[1], g: +m[2], b: +m[3] };
  return null;
}

/* ---------------- Shared UI ---------------- */
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 1400);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied ${text}`);
  } catch { showToast("Copy failed"); }
}

// Normalize ANY incoming color (hex / rgb / rgba / named) into a clean
// opaque #RRGGBB before displaying, so HEX/RGB/HSL and the swatch are always valid.
function normalizeHex(color) {
  const rgb = parseColor(color) || { r: 0, g: 0, b: 0 };
  return toHex(rgb.r, rgb.g, rgb.b);
}

function fillValues({ swatchEl, hexEl, rgbEl, hslEl }, color) {
  const hex = normalizeHex(color);
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  if (swatchEl) swatchEl.style.background = hex;
  hexEl.textContent = hex.toUpperCase();
  rgbEl.textContent = `rgb(${r}, ${g}, ${b})`;
  hslEl.textContent = `hsl(${h}, ${s}%, ${l}%)`;
}

/* ---------------- Tabs ---------------- */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    $(`tab-${tab.dataset.tab}`).classList.add("active");
  });
});

// Click-to-copy for any .copy-btn
document.querySelectorAll(".copy-btn").forEach((btn) => {
  btn.addEventListener("click", () => copyText($(btn.dataset.target).textContent));
});

/* ============================================================
   TAB 1 — PICKER
   ============================================================ */
const pickerEls = { swatchEl: $("swatch"), hexEl: $("hexVal"), rgbEl: $("rgbVal"), hslEl: $("hslVal") };

async function getHistory() {
  const { history = [] } = await chrome.storage.local.get("history");
  return history;
}
async function addToHistory(hex) {
  let history = await getHistory();
  history = history.filter((c) => c.toLowerCase() !== hex.toLowerCase());
  history.unshift(hex);
  history = history.slice(0, MAX_HISTORY);
  await chrome.storage.local.set({ history });
  renderHistory(history);
}
function renderHistory(history) {
  const el = $("history");
  el.innerHTML = "";
  if (!history.length) {
    el.innerHTML = '<p class="empty">No colors picked yet.</p>';
    $("clearBtn").classList.add("hidden");
    return;
  }
  $("clearBtn").classList.remove("hidden");
  history.forEach((hex) => {
    const sw = document.createElement("div");
    sw.className = "history-swatch";
    sw.style.background = hex;
    sw.title = `${hex.toUpperCase()} — click to copy`;
    sw.addEventListener("click", () => {
      fillValues(pickerEls, hex);
      $("result").classList.remove("hidden");
      copyText(hex.toUpperCase());
    });
    el.appendChild(sw);
  });
}

async function pickColor() {
  if (!window.EyeDropper) { $("unsupported").classList.remove("hidden"); return; }
  try {
    const { sRGBHex } = await new EyeDropper().open();
    const hex = normalizeHex(sRGBHex);
    fillValues(pickerEls, hex);
    $("result").classList.remove("hidden");
    await addToHistory(hex);
    await copyText(hex.toUpperCase());
  } catch { /* cancelled */ }
}

$("pickBtn").addEventListener("click", pickColor);
$("clearBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ history: [] });
  renderHistory([]);
});
if (!window.EyeDropper) $("unsupported").classList.remove("hidden");
getHistory().then(renderHistory);

/* ============================================================
   TAB 2 — PALETTE
   Opens the full-page extractor in a new tab. A popup gets
   destroyed on Linux when the OS file dialog opens, so file
   upload is unreliable inside it — a real tab is not.
   ============================================================ */
$("openPaletteBtn").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("palette.html") });
});

/* ============================================================
   TAB 3 — CONTRAST (WCAG)
   ============================================================ */
function relativeLuminance({ r, g, b }) {
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1), l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2), darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function setGrade(id, pass) {
  const el = $(id);
  el.classList.toggle("pass", pass);
  el.classList.toggle("fail", !pass);
  el.querySelector("b").textContent = pass ? "PASS" : "FAIL";
}

function updateContrast() {
  const fg = $("fgHex").value, bg = $("bgHex").value;
  const c1 = parseColor(fg), c2 = parseColor(bg);
  if (!c1 || !c2) return;
  const ratio = contrastRatio(c1, c2);
  $("ratioNum").textContent = ratio.toFixed(2);

  const pv = $("contrastPreview");
  pv.style.color = fg;
  pv.style.background = bg;

  setGrade("gradeAANormal", ratio >= 4.5);
  setGrade("gradeAAANormal", ratio >= 7);
  setGrade("gradeAALarge", ratio >= 3);
  setGrade("gradeAAALarge", ratio >= 4.5);
}

function wireContrastPair(colorId, hexId) {
  const colorEl = $(colorId), hexEl = $(hexId);
  colorEl.addEventListener("input", () => {
    hexEl.value = colorEl.value.toUpperCase();
    updateContrast();
  });
  hexEl.addEventListener("input", () => {
    const c = parseColor(hexEl.value);
    if (c) colorEl.value = toHex(c.r, c.g, c.b);
    updateContrast();
  });
}
wireContrastPair("fgColor", "fgHex");
wireContrastPair("bgColor", "bgHex");
updateContrast();

/* ============================================================
   TAB 4 — CONVERT
   ============================================================ */
const convEls = { swatchEl: $("convSwatch"), hexEl: $("convHex"), rgbEl: $("convRgb"), hslEl: $("convHsl") };

$("convInput").addEventListener("input", (e) => {
  const c = parseColor(e.target.value);
  if (!c) {
    $("convResult").classList.add("hidden");
    $("convError").classList.toggle("hidden", e.target.value.trim() === "");
    return;
  }
  $("convError").classList.add("hidden");
  fillValues(convEls, toHex(c.r, c.g, c.b));
  $("convResult").classList.remove("hidden");
});
