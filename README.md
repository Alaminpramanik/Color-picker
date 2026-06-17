# 🎨 Color Picker & Detector — Chrome Extension

Ek complete color tool — screen se color pick karo, image se palette nikaalo, contrast check karo, aur formats convert karo. Sab kuch ek hi popup me.

## ✨ Saare Features

### 💧 Picker
- Screen pe **kahin bhi** se exact pixel ka color pick karo (native `EyeDropper` API).
- HEX, RGB, HSL teeno values + auto-copy.
- **Recent history** — last 16 colors save, click karke reuse.

### 🖼️ Palette
- Koi bhi **image upload** karo → uske **dominant colors** (top 9) automatically nikal aate hain.
- Har swatch pe click = HEX copy.

### 🌗 Contrast (WCAG)
- Do colors (text + background) chuno.
- **Contrast ratio** + live preview.
- **WCAG AA / AAA** pass/fail — Normal aur Large text dono ke liye.

### ✍️ Convert
- Koi bhi color type karo — HEX (`#7c5cff`), RGB (`rgb(124,92,255)`), ya naam (`tomato`).
- Live HEX / RGB / HSL me convert + copy.

### ⌨️ Shortcut
- **Ctrl+Shift+K** (Mac: ⌘+Shift+K) se popup turant kholo.

## Install (Load unpacked)
1. `chrome://extensions` kholo.
2. Top-right **Developer mode** ON karo.
3. **Load unpacked** → ye `color picker` folder select karo.
4. Toolbar me 🎨 icon pin kar lo.

## Note
- Eyedropper ke liye **Chrome / Edge 95+** chahiye.
- Fully **local** — koi data kahin send nahi hota. History sirf browser ke local storage me.

## Files
- `manifest.json` — config (Manifest V3 + keyboard command)
- `popup.html` / `popup.css` / `popup.js` — UI aur saari logic
- `icons/` — extension icons
