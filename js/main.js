"use strict";
const $ = (id) => document.getElementById(id);
let unit = "C";
let state = null; // {place, data, demo}

const WEATHER = {
  0:["Clear sky","☀️"],1:["Mainly clear","🌤️"],2:["Partly cloudy","⛅"],3:["Overcast","☁️"],
  45:["Fog","🌫️"],48:["Depositing rime fog","🌫️"],
  51:["Light drizzle","🌦️"],53:["Drizzle","🌦️"],55:["Dense drizzle","🌧️"],
  56:["Freezing drizzle","🌧️"],57:["Freezing drizzle","🌧️"],
  61:["Light rain","🌦️"],63:["Rain","🌧️"],65:["Heavy rain","🌧️"],
  66:["Freezing rain","🌧️"],67:["Freezing rain","🌧️"],
  71:["Light snow","🌨️"],73:["Snow","❄️"],75:["Heavy snow","❄️"],77:["Snow grains","🌨️"],
  80:["Light showers","🌦️"],81:["Showers","🌧️"],82:["Violent showers","⛈️"],
  85:["Snow showers","🌨️"],86:["Snow showers","❄️"],
  95:["Thunderstorm","⛈️"],96:["Thunderstorm with hail","⛈️"],99:["Thunderstorm with hail","⛈️"]
};
const describe = (code) => WEATHER[code] || ["Unknown conditions","🌡️"];
const conv = (c) => unit === "C" ? c : c * 9 / 5 + 32;
const fmtTemp = (c) => c == null || Number.isNaN(c) ? "--°" : Math.round(conv(c)) + "°" + unit;
const timeOf = (iso) => iso ? iso.slice(11, 16) : "--:--";
const dayName = (iso, i) => {
  if (i === 0) return "Today";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "short" });
};
const dateLabel = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function setStatus(msg, cls = "") {
  const el = $("status"); el.textContent = msg; el.className = "status " + cls;
}

/* ---------- Demo fallback (only used when the live API is unreachable) ---------- */
function demoData(place) {
  const today = new Date(); const isoDay = (offset) => {
    const d = new Date(today); d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const hourlyTemps = [14,13,13,12,12,13,15,17,19,21,22,23,24,24,23,22,21,20,19,18,17,16,15,15];
  return {
    timezone: "Demo timezone",
    current: { time: isoDay(0) + "T12:00", temperature_2m: 23, relative_humidity_2m: 38, apparent_temperature: 24, weather_code: 1, wind_speed_10m: 14 },
    hourly: {
      time: [0, 1].flatMap(d => hourlyTemps.map((_, i) => isoDay(d) + "T" + String(i).padStart(2, "0") + ":00")),
      temperature_2m: [...hourlyTemps, ...hourlyTemps],
      precipitation_probability: [...hourlyTemps, ...hourlyTemps].map(() => 0)
    },
    daily: {
      time: [0,1,2,3,4,5,6].map(isoDay),
      weather_code: [1,0,2,0,1,3,2],
      temperature_2m_max: [24,25,23,24,26,22,23],
      temperature_2m_min: [13,14,13,12,15,13,14],
      sunrise: [0,1,2,3,4,5,6].map(i => isoDay(i) + "T06:52"),
      sunset: [0,1,2,3,4,5,6].map(i => isoDay(i) + "T17:08")
    },
    _demoPlace: place
  };
}

/* ---------- Rendering ---------- */
function render() {
  if (!state) return;
  const { place, data, demo } = state;
  const cur = data.current;
  const [label, icon] = describe(cur.weather_code);
  $("placeName").textContent = place.name;
  $("placeMeta").textContent = [place.country, data.timezone].filter(Boolean).join(" · ");
  $("weatherIcon").textContent = icon;
  $("currentTemp").textContent = fmtTemp(cur.temperature_2m);
  $("weatherLabel").textContent = label;
  $("feelsLike").textContent = "Feels like " + fmtTemp(cur.apparent_temperature);
  $("humidity").textContent = Math.round(cur.relative_humidity_2m) + "%";
  $("wind").textContent = Math.round(cur.wind_speed_10m) + " km/h";
  $("sunrise").textContent = timeOf(data.daily.sunrise[0]);
  $("sunset").textContent = timeOf(data.daily.sunset[0]);

  // Daily cards
  $("dailyCards").innerHTML = data.daily.time.slice(0, 7).map((day, i) => {
    const [l, ic] = describe(data.daily.weather_code[i]);
    return `<div class="day${i === 0 ? " today" : ""}">
      <div class="dow">${dayName(day, i)}</div><div class="date">${dateLabel(day)}</div>
      <div class="icon" aria-hidden="true">${ic}</div><div class="label">${l}</div>
      <div class="temps">${fmtTemp(data.daily.temperature_2m_max[i])} <span>/ ${fmtTemp(data.daily.temperature_2m_min[i])}</span></div>
    </div>`;
  }).join("");

  drawChart(next24(data));
  if (demo) setStatus("Demo data — live API unreachable. Showing a sample dataset for " + place.name + "; check your connection and search again.", "demo");
}

function next24(data) {
  const times = data.hourly.time, temps = data.hourly.temperature_2m;
  let start = times.findIndex(t => t >= data.current.time.slice(0, 13) + ":00");
  if (start < 0) start = 0;
  const points = [];
  for (let i = start; i < Math.min(start + 24, times.length); i++) {
    points.push({ time: times[i], temp: temps[i], rain: data.hourly.precipitation_probability ? data.hourly.precipitation_probability[i] : null });
  }
  return points;
}

let chartPoints = [], chartGeom = null;
function drawChart(points) {
  chartPoints = points;
  const canvas = $("tempChart"), ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const pad = { l: 44, r: 16, t: 26, b: 36 };
  ctx.clearRect(0, 0, W, H);
  if (!points.length) return;
  const vals = points.map(p => conv(p.temp));
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < 4) { max += 2; min -= 2; }
  $("chartRange").textContent = Math.round(min) + "° – " + Math.round(max) + "°" + unit;
  const x = i => pad.l + (W - pad.l - pad.r) * (points.length === 1 ? 0 : i / (points.length - 1));
  const y = v => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / (max - min));
  chartGeom = { x, y, vals };

  // Gridlines + y labels
  ctx.font = "12px system-ui, sans-serif"; ctx.textAlign = "right";
  for (let g = 0; g <= 4; g++) {
    const v = min + (max - min) * g / 4, yy = y(v);
    ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
    ctx.fillStyle = "#a9c6de"; ctx.fillText(Math.round(v) + "°", pad.l - 8, yy + 4);
  }
  // Area fill
  const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
  grad.addColorStop(0, "rgba(56,189,248,.45)"); grad.addColorStop(1, "rgba(45,212,191,.04)");
  ctx.beginPath();
  points.forEach((p, i) => i === 0 ? ctx.moveTo(x(i), y(vals[i])) : ctx.lineTo(x(i), y(vals[i])));
  ctx.lineTo(x(points.length - 1), H - pad.b); ctx.lineTo(x(0), H - pad.b); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  // Line
  ctx.beginPath();
  points.forEach((p, i) => i === 0 ? ctx.moveTo(x(i), y(vals[i])) : ctx.lineTo(x(i), y(vals[i])));
  ctx.strokeStyle = "#2dd4bf"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke();
  // Points + hour labels every 3h
  ctx.textAlign = "center";
  points.forEach((p, i) => {
    ctx.beginPath(); ctx.arc(x(i), y(vals[i]), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#0e7490"; ctx.lineWidth = 2; ctx.stroke();
    if (i % 3 === 0 || i === points.length - 1) {
      ctx.fillStyle = "#a9c6de"; ctx.fillText(p.time.slice(11, 16), x(i), H - 12);
    }
  });
  // Min / max labels
  const iMax = vals.indexOf(Math.max(...vals)), iMin = vals.indexOf(Math.min(...vals));
  ctx.fillStyle = "#fde68a"; ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(Math.round(vals[iMax]) + "°", x(iMax), y(vals[iMax]) - 12);
  ctx.fillStyle = "#bae6fd";
  ctx.fillText(Math.round(vals[iMin]) + "°", x(iMin), y(vals[iMin]) > H - pad.b - 24 ? y(vals[iMin]) - 12 : y(vals[iMin]) + 20);
}

$("tempChart").addEventListener("pointermove", (e) => {
  if (!chartPoints.length || !chartGeom) return;
  const rect = e.target.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (e.target.width / rect.width);
  let best = 0, bestDist = Infinity;
  chartPoints.forEach((p, i) => { const d = Math.abs(chartGeom.x(i) - px); if (d < bestDist) { bestDist = d; best = i; } });
  const p = chartPoints[best];
  $("chartTip").textContent = p.time.slice(11, 16) + " — " + fmtTemp(p.temp) +
    (p.rain != null ? " · rain chance " + Math.round(p.rain) + "%" : "");
});

/* ---------- Data fetching ---------- */
async function loadPlace(place) {
  setStatus("Loading weather for " + place.name + "…");
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + encodeURIComponent(place.latitude) +
    "&longitude=" + encodeURIComponent(place.longitude) +
    "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
    "&hourly=temperature_2m,precipitation_probability" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Forecast API returned " + res.status);
    const data = await res.json();
    if (!data.current || !data.hourly || !data.daily) throw new Error("Unexpected forecast response");
    state = { place, data, demo: false };
    render();
    setStatus("Live data for " + place.name + (place.country ? ", " + place.country : "") + " · updated " + timeOf(data.current.time) + " local time.");
  } catch (err) {
    state = { place, data: demoData(place), demo: true };
    render(); // render() sets the clearly-labelled demo status
  }
}

async function searchCity(query) {
  const box = $("suggestions");
  setStatus("Searching for “" + query + "”…");
  const url = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(query) + "&count=5&language=en&format=json";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Geocoding API returned " + res.status);
    const data = await res.json();
    const results = data.results || [];
    if (!results.length) {
      box.hidden = true;
      setStatus("No city found for “" + query + "”. Try another spelling.", "error");
      return;
    }
    if (results.length === 1) { box.hidden = true; loadPlace(results[0]); return; }
    box.innerHTML = "";
    results.forEach(r => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = [r.name, r.admin1, r.country].filter(Boolean).join(", ");
      b.addEventListener("click", () => { box.hidden = true; loadPlace(r); });
      box.appendChild(b);
    });
    box.hidden = false;
    setStatus("Pick the right place:");
  } catch (err) {
    box.hidden = true;
    // Network failure: still show something useful, clearly labelled as demo.
    const place = { name: query, country: "", latitude: 30.0444, longitude: 31.2357 };
    state = { place, data: demoData(place), demo: true };
    render();
  }
}

/* ---------- Events ---------- */
$("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("cityInput").value.trim();
  if (q) searchCity(q);
});
document.querySelectorAll(".chip").forEach(chip => {
  chip.addEventListener("click", () => {
    $("suggestions").hidden = true;
    loadPlace({ name: chip.dataset.city, country: chip.dataset.country, latitude: chip.dataset.lat, longitude: chip.dataset.lon });
  });
});
function setUnit(u) {
  unit = u;
  $("unitC").classList.toggle("active", u === "C");
  $("unitF").classList.toggle("active", u === "F");
  render();
}
$("unitC").addEventListener("click", () => setUnit("C"));
$("unitF").addEventListener("click", () => setUnit("F"));
window.addEventListener("resize", () => { if (state) drawChart(next24(state.data)); });

// Default load: Cairo
loadPlace({ name: "Cairo", country: "Egypt", latitude: 30.0444, longitude: 31.2357 });
