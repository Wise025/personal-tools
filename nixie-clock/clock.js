"use strict";

const face = document.querySelector("#clock-face");
const time = document.querySelector("#time");
const zone = document.querySelector("#zone");
const period = document.querySelector("#period");
const brightnessButton = document.querySelector("#brightness");
const formatButton = document.querySelector("#format");
const backgroundButton = document.querySelector("#background");
const clockOnlyButton = document.querySelector("#clock-only");
const fullscreenButton = document.querySelector("#fullscreen");
const restoreButton = document.querySelector("#restore");

const WIDTH = 1000;
const HEIGHT = 410;
const TUBE_WIDTH = 156;
const TUBE_HEIGHT = 306;
const CENTERS = [116, 250, 433, 567, 750, 884];
const SEPARATORS = [341.5, 658.5];
const BRIGHTNESS = ["낮음", "중간", "높음"];
const LIGHT = [0.23, 0.59, 0.90];

const DIGITS = [
  "M32 4 C14 4 8 19 8 43 C8 68 14 83 32 83 C50 83 57 68 57 43 C57 19 50 4 32 4 Z",
  "M17 20 L33 5 L33 83",
  "M9 21 C12 0 50 -3 55 18 C61 40 20 52 10 74 Q8 79 8 83 H57",
  "M11 14 C21 -2 55 1 55 22 C55 34 43 42 30 42 C47 42 57 50 57 64 C57 86 23 90 9 73",
  "M47 83 V5 L6 60 H59",
  "M54 5 H15 L11 41 C24 28 57 32 57 58 C57 86 25 91 9 73",
  "M53 12 C34 -7 10 8 9 47 C6 74 16 83 32 83 C48 83 57 72 57 58 C57 33 27 26 10 46",
  "M9 5 H57 L24 83",
  "M32 4 C5 4 3 28 22 38 L43 49 C66 61 60 83 32 83 C3 83 0 61 21 49 L43 37 C63 26 58 4 32 4 Z",
  "M12 75 C33 94 56 79 57 41 C59 14 49 4 33 4 C18 4 8 16 8 30 C8 55 39 62 56 42"
].map((data) => new Path2D(data));

const STACK = [1, 6, 2, 7, 5, 0, 3, 9, 4, 8];
const GLASS = new Path2D(
  "M25 247 C21 236 21 222 21 207 V86 C21 47 40 25 62 22 " +
  "Q72 21 73 15 Q74 9 78 9 Q82 9 83 15 Q84 21 94 22 " +
  "C116 25 135 47 135 86 V207 C135 223 135 238 131 247 Z"
);

function storageGet(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Private browsing may restrict storage. */ }
}

const storedBrightness = Number(storageGet("nixie-brightness", "1"));
let brightness = Number.isInteger(storedBrightness) && BRIGHTNESS[storedBrightness] ? storedBrightness : 1;
let backdrop = storageGet("nixie-backdrop", "on") === "on";
let clockOnly = storageGet("nixie-clock-only", "off") === "on";
let twelveHour = storageGet("nixie-format", "24") === "12";
let pixelScale = 1;
let base;
let reflection;
let timer;
let lastDigits = "";
let tubeCache = new Map();

function layer(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * pixelScale);
  canvas.height = Math.ceil(height * pixelScale);
  const ctx = canvas.getContext("2d");
  ctx.scale(pixelScale, pixelScale);
  return { canvas, ctx };
}

function gradient(ctx, x1, y1, x2, y2, stops) {
  const paint = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [offset, color] of stops) paint.addColorStop(offset, color);
  return paint;
}

function halo(ctx, x, y, radius, color, opacity, compression = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, compression);
  const paint = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
  paint.addColorStop(0, color);
  paint.addColorStop(0.35, color);
  paint.addColorStop(1, "transparent");
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = paint;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

function ellipse(ctx, x, y, width, height, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function line(ctx, data, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(data));
}

function drawBase() {
  const { canvas, ctx } = layer(WIDTH, HEIGHT);
  halo(ctx, 500, 296, 502, "#000", 0.86, 0.034);
  const plinth = new Path2D("M46 279 Q52 274 68 274 H932 Q948 274 954 279 L967 293 Q968 298 957 299 H43 Q32 298 33 293 Z");
  ctx.fillStyle = gradient(ctx, 0, 274, 0, 300, [
    [0, "#15121a"], [0.61, "#08070b"], [0.88, "#161019"], [1, "#060408"]
  ]);
  ctx.fill(plinth);
  ctx.strokeStyle = "#44314477";
  ctx.stroke(plinth);
  const front = new Path2D("M33 294 Q39 298 52 298 H948 Q961 298 967 294 V307 Q967 312 956 312 H44 Q33 311 33 307 Z");
  ctx.fillStyle = gradient(ctx, 0, 296, 0, 313, [
    [0, "#1c171e"], [0.17, "#100d14"], [0.66, "#070609"], [1, "#160e18"]
  ]);
  ctx.fill(front);
  line(ctx, "M47 299 H953", "#6e405b50");
  for (const x of [51, 949]) {
    ellipse(ctx, x, 305, 2.7, 2.7, "#100c15", "#59404e");
    line(ctx, `M${x - 1} 306 l2 -2`, "#846269", 0.6);
  }
  return canvas;
}

function drawMesh(ctx) {
  ctx.save();
  const frame = new Path2D("M36 73 Q78 68 120 73 V222 Q78 228 36 222 Z");
  ctx.clip(frame);
  const mesh = new Path2D();
  const radius = 6.2;
  const rowHeight = Math.sqrt(3) * radius;
  for (let column = 0; column < 11; column++) {
    const x = 33 + column * radius * 1.5;
    for (let row = 0; row < 16; row++) {
      const y = 70 + (row + (column % 2) / 2) * rowHeight;
      mesh.moveTo(x + radius, y);
      for (let point = 1; point <= 6; point++) {
        const angle = point * Math.PI / 3;
        mesh.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
      }
    }
  }
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = gradient(ctx, 36, 0, 120, 0, [
    [0, "#402136"], [0.18, "#220d1ae0"], [0.5, "#370f22a2"], [0.83, "#220d1af0"], [1, "#512440"]
  ]);
  ctx.stroke(mesh);
  ctx.restore();
}

function drawTube(digit) {
  const { canvas, ctx } = layer(TUBE_WIDTH, TUBE_HEIGHT);
  const strength = LIGHT[brightness];

  halo(ctx, 78, 279, 75, "#eb1947", 0.2 * strength, 0.22);
  ellipse(ctx, 78, 279, 62, 15, "#07060b", "#302039");
  ellipse(ctx, 78, 275, 61, 14, "#110c17", "#6742608c");
  ellipse(ctx, 78, 273, 54, 11, "#07060b", "#0b0612");

  ctx.fillStyle = gradient(ctx, 21, 0, 135, 0, [
    [0, "#16101ce6"], [0.1, "#171224ef"], [0.23, "#100a19e6"],
    [0.52, "#0a050df2"], [0.78, "#190b1cf2"], [1, "#0d0711f2"]
  ]);
  ctx.fill(GLASS);

  ctx.save();
  ctx.clip(GLASS);
  halo(ctx, 79, 139, 64, "#bd082f", 0.53 * strength, 1.16);
  halo(ctx, 76, 199, 64, "#a31649", 0.27 * strength, 0.53);

  // The cathodes are mounted between two mica spacers with a perforated anode around them.
  ellipse(ctx, 78, 66, 42, 11, "#38213150", "#86678074");
  line(ctx, "M37 65 Q78 75 119 65 M39 71 Q77 81 117 72", "#946d8b66");
  ctx.fillStyle = gradient(ctx, 36, 0, 120, 0, [
    [0, "#b0205038"], [0.25, "#b2255521"], [0.7, "#52112943"], [1, "#b02b4d4f"]
  ]);
  ctx.fillRect(35, 68, 86, 149);
  halo(ctx, 79, 145, 65, "#d7183c", 0.45 * strength, 1.22);

  ellipse(ctx, 78, 219, 45, 13, "#22111c", "#86536599");
  ellipse(ctx, 78, 224, 37, 8, "#0d0811", "#4c293f");
  for (let i = 0; i < STACK.length; i++) {
    const pin = 39 + i * 8.5;
    const joint = 49 + i * 6.4;
    line(ctx, `M${pin} 252 V232 Q${pin} 227 ${joint} 216 L${joint} ${188 + i % 4 * 5}`, i % 2 ? "#512d48" : "#a16b9a85", 1.35);
    ellipse(ctx, pin, 247, 1.7, 2.8, "#ab799668");
  }

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  function positionElectrode(depth) {
    ctx.translate(42 + (depth - 4.5) * 0.66, 85 + (depth - 4.5) * 1.08);
    ctx.scale(1.07 + depth * 0.006, 1.20 + depth * 0.012);
  }

  for (const [depth, number] of STACK.entries()) {
    if (number === digit) continue;
    ctx.save();
    positionElectrode(depth);
    lineDigit(ctx, number, "#160916aa", 2.1);
    lineDigit(ctx, number, depth > 4 ? "#84556e85" : "#82506960", 1.05);
    ctx.restore();
  }

  // The discharge shines through gaps between the front cathodes.
  ctx.save();
  positionElectrode(STACK.indexOf(digit));
  ctx.globalCompositeOperation = "screen";
  lineDigit(ctx, digit, `rgba(255,29,47,${0.12 * strength})`, 14, "#ff1236", 20 * pixelScale * strength);
  lineDigit(ctx, digit, `rgba(255,52,47,${0.27 * strength})`, 8, "#ff263b", 11 * pixelScale * strength);
  lineDigit(ctx, digit, `rgba(255,88,32,${0.95 * strength})`, 4.8, "#ff3328", 5 * pixelScale);
  lineDigit(ctx, digit, `rgba(255,176,75,${strength})`, 2.6);
  lineDigit(ctx, digit, `rgba(255,227,148,${strength})`, 0.95);
  ctx.restore();

  drawMesh(ctx);
  line(ctx, "M36 73 V222 M120 73 V222", "#8e55747c", 1.35);
  line(ctx, "M36 73 Q78 68 120 73 M36 222 Q78 228 120 222", "#b3728693", 1.15);
  line(ctx, "M30 200 V89 Q30 50 54 36", "#7772bc76", 1.4);
  line(ctx, "M29 129 V82 Q30 54 44 43", "#a59ed188", 2);
  line(ctx, "M124 199 V85 Q124 54 108 40", "#d050883d", 2);
  line(ctx, "M132 171 V90 Q132 64 124 51", "#ec6a9c55", 1.2);

  ctx.fillStyle = gradient(ctx, 22, 0, 134, 0, [
    [0, "#635faf4d"], [0.07, "#706ba626"], [0.16, "#826db321"],
    [0.24, "#ab89bd11"], [0.34, "#fff0f500"], [0.7, "#cf698d00"],
    [0.87, "#e05f9320"], [0.95, "#d4528d55"], [1, "#42193780"]
  ]);
  ctx.fillRect(21, 14, 114, 234);
  ctx.restore();

  ctx.strokeStyle = gradient(ctx, 25, 21, 132, 98, [
    [0, "#4d476d"], [0.29, "#b2afd2ba"], [0.64, "#81507d95"], [1, "#a052808f"]
  ]);
  ctx.lineWidth = 1.2;
  ctx.stroke(GLASS);
  line(ctx, "M32 81 Q32 40 63 26 Q73 24 76 16", "#a9a2e188");
  line(ctx, "M97 28 Q119 36 128 70", "#e39bc33f", 1);
  line(ctx, "M113 48 Q129 62 130 91", "#cc669979", 2);

  const collar = new Path2D("M22 235 Q78 250 134 235 L134 260 Q134 269 120 273 Q78 284 36 273 Q22 269 22 260 Z");
  ctx.fillStyle = gradient(ctx, 22, 0, 134, 0, [
    [0, "#0d0a11"], [0.045, "#665868"], [0.11, "#271d2b"], [0.28, "#2b212b"],
    [0.52, "#36202c"], [0.76, "#251421"], [0.93, "#755064"], [1, "#110915"]
  ]);
  ctx.fill(collar);
  ctx.strokeStyle = "#100812";
  ctx.stroke(collar);
  line(ctx, "M26 237 Q77 253 131 237", "#b383a883", 1.15);
  line(ctx, "M23 257 Q77 277 133 257", "#09060e", 1.3);
  line(ctx, "M22 261 Q77 280 134 261", "#9f708c5c");
  line(ctx, "M29 266 Q78 282 127 266", "#ad739938");

  return canvas;
}

function lineDigit(ctx, number, color, width, shadowColor = "transparent", shadowBlur = 0) {
  ctx.strokeStyle = color;
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = shadowBlur;
  ctx.lineWidth = width;
  ctx.stroke(DIGITS[number]);
}

function drawSeparators(ctx) {
  for (const x of SEPARATORS) {
    for (const y of [135, 170]) {
      halo(ctx, x, y, 18, "#ff2549", 0.27 * LIGHT[brightness]);
      ellipse(ctx, x, y, 4, 4, "#260d1b", "#713444");
      ellipse(ctx, x, y, 2.3, 2.3, ["#a7443d", "#d76350", "#fc9661"][brightness]);
    }
  }
}

function drawReflection(ctx, tubes) {
  const { canvas, ctx: floor } = reflection;
  floor.clearRect(0, 0, WIDTH, 90);
  floor.save();
  floor.translate(0, 1);
  floor.scale(1, -0.44);
  for (const [index, tube] of tubes.entries()) {
    floor.drawImage(tube, CENTERS[index] - TUBE_WIDTH / 2, -277, TUBE_WIDTH, TUBE_HEIGHT);
  }
  floor.restore();
  floor.save();
  floor.globalCompositeOperation = "destination-in";
  floor.fillStyle = gradient(floor, 0, 0, 0, 90, [
    [0, "#00000038"], [0.35, "#00000024"], [0.75, "#0000000b"], [1, "#00000000"]
  ]);
  floor.fillRect(0, 0, WIDTH, 90);
  floor.restore();
  ctx.drawImage(canvas, 0, 312, WIDTH, 90);
}

function draw(digits) {
  if (digits === lastDigits) return;
  lastDigits = digits;
  const ctx = face.getContext("2d");
  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  const tubes = [...digits].map((digit) => {
    const number = Number(digit);
    if (!tubeCache.has(number)) tubeCache.set(number, drawTube(number));
    return tubeCache.get(number);
  });
  if (backdrop) {
    halo(ctx, 500, 273, 480, "#6e0b40", 0.22 * LIGHT[brightness], 0.145);
    drawReflection(ctx, tubes);
  }
  ctx.drawImage(base, 0, 0, WIDTH, HEIGHT);
  drawSeparators(ctx);
  for (const [index, tube] of tubes.entries()) {
    ctx.drawImage(tube, CENTERS[index] - TUBE_WIDTH / 2, 1, TUBE_WIDTH, TUBE_HEIGHT);
  }
}

function renderTime() {
  const now = new Date();
  const localHour = now.getHours();
  const displayedHour = twelveHour ? localHour % 12 || 12 : localHour;
  const digits = [displayedHour, now.getMinutes(), now.getSeconds()]
    .map((value) => String(value).padStart(2, "0"));
  draw(digits.join(""));
  time.textContent = digits.join(":") + (twelveHour ? (localHour < 12 ? " 오전" : " 오후") : "");
  time.dateTime = [localHour, now.getMinutes(), now.getSeconds()]
    .map((value) => String(value).padStart(2, "0")).join(":");
  period.hidden = !twelveHour;
  period.textContent = localHour < 12 ? "AM" : "PM";
  const offset = -now.getTimezoneOffset();
  const absolute = Math.abs(offset);
  const hours = String(Math.floor(absolute / 60)).padStart(2, "0");
  const minutes = String(absolute % 60).padStart(2, "0");
  zone.textContent = `UTC${offset < 0 ? "−" : "+"}${hours}:${minutes}`;
}

function tick() {
  clearTimeout(timer);
  renderTime();
  timer = setTimeout(tick, 1015 - Date.now() % 1000);
}

function resize() {
  const width = face.getBoundingClientRect().width;
  const scale = Math.min(3, Math.max(0.75, width * (window.devicePixelRatio || 1) / WIDTH));
  if (base && Math.abs(scale - pixelScale) < 0.02) return;
  pixelScale = scale;
  face.width = Math.ceil(WIDTH * scale);
  face.height = Math.ceil(HEIGHT * scale);
  base = drawBase();
  reflection = layer(WIDTH, 90);
  tubeCache.clear();
  lastDigits = "";
  renderTime();
}

function updateControls() {
  document.body.classList.toggle("no-backdrop", !backdrop);
  backgroundButton.setAttribute("aria-pressed", String(backdrop));
  brightnessButton.setAttribute("aria-label", `밝기 ${BRIGHTNESS[brightness]}. 눌러서 변경`);
  for (const [index, bar] of [...brightnessButton.querySelectorAll(".levels i")].entries()) {
    bar.classList.toggle("on", index <= brightness);
  }
  formatButton.setAttribute("aria-pressed", String(twelveHour));
  document.querySelector("#format-label").textContent = twelveHour ? "12시간" : "24시간";
}

brightnessButton.addEventListener("click", () => {
  brightness = (brightness + 1) % BRIGHTNESS.length;
  storageSet("nixie-brightness", String(brightness));
  tubeCache.clear();
  lastDigits = "";
  updateControls();
  tick();
  keepAwake();
});

formatButton.addEventListener("click", () => {
  twelveHour = !twelveHour;
  storageSet("nixie-format", twelveHour ? "12" : "24");
  updateControls();
  tick();
  keepAwake();
});

backgroundButton.addEventListener("click", () => {
  backdrop = !backdrop;
  storageSet("nixie-backdrop", backdrop ? "on" : "off");
  lastDigits = "";
  updateControls();
  tick();
  keepAwake();
});

let returnFocus = clockOnlyButton;

function setImmersive(active, moveFocus = true) {
  document.body.classList.toggle("immersive", active);
  restoreButton.hidden = !active;
  if (moveFocus) (active ? restoreButton : returnFocus).focus({ preventScroll: true });
}

clockOnlyButton.addEventListener("click", () => {
  clockOnly = true;
  storageSet("nixie-clock-only", "on");
  returnFocus = clockOnlyButton;
  setImmersive(true);
  keepAwake();
});

fullscreenButton.addEventListener("click", async () => {
  returnFocus = fullscreenButton;
  setImmersive(true);
  try { await document.documentElement.requestFullscreen?.(); } catch { /* The installed iPad app uses standalone mode. */ }
  keepAwake();
});

async function restore() {
  if (clockOnly) {
    clockOnly = false;
    storageSet("nixie-clock-only", "off");
  }
  if (document.fullscreenElement) await document.exitFullscreen();
  setImmersive(false);
}

restoreButton.addEventListener("click", restore);
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !clockOnly) setImmersive(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("immersive") && !document.fullscreenElement) {
    restore();
  }
});

let wakeLock;
let requestingWakeLock = false;
async function keepAwake() {
  if (!navigator.wakeLock || document.hidden || requestingWakeLock || (wakeLock && !wakeLock.released)) return;
  requestingWakeLock = true;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
  } catch {
    // The browser or device can suspend a screen wake lock.
  } finally {
    requestingWakeLock = false;
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    tick();
    keepAwake();
  }
});
window.addEventListener("pageshow", () => {
  tick();
  keepAwake();
});

if (navigator.standalone || window.matchMedia("(display-mode: standalone)").matches) {
  document.body.classList.add("home-screen");
}
updateControls();
setImmersive(clockOnly, false);
resize();
new ResizeObserver(resize).observe(face);
tick();
keepAwake();
