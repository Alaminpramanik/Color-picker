/* ============================================================
   Palette Extractor — full-page version (palette.html)
   Reliable on Linux: a full tab is NOT destroyed when the OS
   file dialog opens (unlike the popup). Also supports drag & drop
   and paste.
   ============================================================ */

const $ = (id) => document.getElementById(id);
const canvas = $("workCanvas");
const toast = $("toast");

let lastSource = null; // keep last decoded image to re-extract on count change

/* ---- helpers ---- */
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function toHex(r, g, b) {
  const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 1400);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); showToast(`Copied ${text}`); }
  catch { showToast("Copy failed"); }
}
function status(msg, isError) {
  const el = $("palStatus");
  if (!msg) { el.classList.add("hidden"); return; }
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
  el.classList.remove("hidden");
}

/* ---- core extraction ---- */
function extractPalette(img, count) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const iw = img.width || img.naturalWidth;
  const ih = img.height || img.naturalHeight;
  const scale = Math.min(1, 120 / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * scale));
  const h = Math.max(1, Math.round(ih * scale));
  canvas.width = w; canvas.height = h;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 125) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let e = buckets.get(key);
    if (!e) { e = { r: 0, g: 0, b: 0, n: 0 }; buckets.set(key, e); }
    e.r += r; e.g += g; e.b += b; e.n++;
  }

  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((e) => toHex(e.r / e.n, e.g / e.n, e.b / e.n));
}

function renderPalette(colors) {
  const el = $("palette");
  el.innerHTML = "";
  colors.forEach((hex) => {
    const item = document.createElement("div");
    item.className = "pal-item";
    item.title = "Click to copy";
    item.innerHTML =
      `<div class="pal-color" style="background:${hex}"></div>` +
      `<div class="pal-hex">${hex.toUpperCase()}</div>`;
    item.addEventListener("click", () => copyText(hex.toUpperCase()));
    el.appendChild(item);
  });
}

/* ---- file handling ---- */
async function handleImageFile(file) {
  status("");
  if (!file) return;
  if (!file.type || !file.type.startsWith("image/")) {
    status("That is not an image file.", true);
    return;
  }

  const url = URL.createObjectURL(file);
  $("preview").src = url;
  $("work").classList.remove("hidden");
  $("countRow").classList.remove("hidden");
  status("Processing…");

  try {
    let source;
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(file);
    } else {
      source = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("decode failed"));
        img.src = url;
      });
    }
    lastSource = source;
    const count = parseInt($("countSel").value, 10);
    const colors = extractPalette(source, count);
    if (!colors.length) { status("No colors detected.", true); return; }
    status("");
    renderPalette(colors);
  } catch (err) {
    console.error("Palette error:", err);
    status("Could not process image: " + (err && err.message ? err.message : err), true);
  }
}

/* ---- wire up: file input ---- */
$("imgInput").addEventListener("change", (e) => {
  handleImageFile(e.target.files[0]);
  e.target.value = "";
});

/* ---- wire up: drag & drop ---- */
const dz = $("dropzone");
["dragenter", "dragover"].forEach((evt) =>
  dz.addEventListener(evt, (e) => { e.preventDefault(); dz.classList.add("dragover"); })
);
["dragleave", "drop"].forEach((evt) =>
  dz.addEventListener(evt, (e) => { e.preventDefault(); dz.classList.remove("dragover"); })
);
dz.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) handleImageFile(file);
});

/* ---- wire up: paste ---- */
document.addEventListener("paste", (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const it of items) {
    if (it.type.startsWith("image/")) {
      handleImageFile(it.getAsFile());
      break;
    }
  }
});

/* ---- wire up: count change re-extracts ---- */
$("countSel").addEventListener("change", () => {
  if (lastSource) renderPalette(extractPalette(lastSource, parseInt($("countSel").value, 10)));
});
