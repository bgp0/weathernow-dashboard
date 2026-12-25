# WeatherNow — Live Weather Dashboard

![WeatherNow dashboard](screenshot.png)

A responsive weather dashboard that searches any city and shows current conditions, a hand-drawn 24-hour temperature chart, and a 7-day forecast. It uses the free [Open-Meteo](https://open-meteo.com/) APIs — no API key, no backend, no build step, and zero external dependencies.

## Overview

WeatherNow loads Cairo by default. Type a city name to search (with a picker when several places match), or tap a preset chip — Cairo, Dubai, London, Istanbul, or Tokyo. Temperatures can be switched between °C and °F at any time, and every value on the page, including the chart, re-renders in the selected unit.

If the live API cannot be reached, the page does not break: it shows a clearly labelled demo dataset ("Demo data — live API unreachable") so the layout and interactions can still be explored, and it recovers as soon as a search succeeds.

## Features

- **City search** via the Open-Meteo Geocoding API, returning up to 5 matches with region and country so same-named cities can be told apart
- **Preset city chips** for Cairo, Dubai, London, Istanbul, and Tokyo (coordinates built in, so they skip the geocoding step)
- **Current conditions card** — temperature, condition label and icon, feels-like temperature, humidity, wind speed, sunrise, and sunset
- **24-hour temperature chart** drawn manually on a `<canvas>` (no chart library): gradient area fill, gridlines, min/max labels, hour labels every 3 hours, and a pointer tooltip showing the hour, temperature, and rain probability
- **7-day forecast cards** with weekday, date, condition icon/label, and high/low temperatures; today is highlighted
- **°C / °F toggle** that converts current, hourly, and daily values
- **Weather-code mapping** covering the full WMO weather-code set returned by Open-Meteo (clear, fog, drizzle, rain, snow, showers, thunderstorms, hail, …) to a human label and icon
- **Graceful error states** — "no city found" messaging, and a labelled demo fallback dataset when the network or API fails
- **Responsive glassmorphism design** — deep blue/teal gradient, frosted-glass cards, system fonts only

## Tech & design decisions

- **Vanilla HTML/CSS/JavaScript.** No framework, bundler, CDN, web font, or image assets; the whole app is three small files.
- **Open-Meteo** was chosen because it is free, needs no API key or signup, supports CORS from the browser, and returns current, hourly, and daily data in a single forecast request with `timezone=auto`, so times are shown in the selected city's local timezone.
- **Canvas chart by hand** instead of a charting library keeps the page dependency-free and demonstrates the coordinate mapping (value → pixel), gradient fill, and nearest-point tooltip logic directly.
- **Unit conversion is client-side.** The API is always queried in °C (its default); °F values are computed locally, so toggling never refetches.
- **Demo fallback** keeps the UI demonstrable offline. It is always labelled as demo data in the status line — it is never presented as live weather.

## Project structure

```
weathernow-dashboard/
├── index.html        # Page structure: search, current card, chart, forecast
├── css/
│   └── style.css     # Gradient/glass design, responsive layout
├── js/
│   └── main.js       # Geocoding + forecast fetch, rendering, canvas chart, unit toggle
├── screenshot.png    # Dashboard screenshot (1400×900)
├── README.md
└── LICENSE           # MIT
```

## Getting started

No installation or build step is required.

**Option 1 — open the file:** download/clone the repo and open `index.html` in a browser. (An internet connection is needed for live data; without one, the labelled demo dataset is shown.)

**Option 2 — serve locally:**

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

**Option 3 — GitHub Pages:** enable Pages for the repository (Settings → Pages → deploy from the `main` branch, root folder) and open the published URL. The site is fully static.

## How the API works

1. **Geocoding** — turning a typed name into coordinates:

   ```
   https://geocoding-api.open-meteo.com/v1/search?name=Cairo&count=5&language=en&format=json
   ```

   Each result includes `name`, `admin1` (region), `country`, `latitude`, and `longitude`.

2. **Forecast** — one request for everything the dashboard shows:

   ```
   https://api.open-meteo.com/v1/forecast?latitude=30.0444&longitude=31.2357
     &current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m
     &hourly=temperature_2m,precipitation_probability
     &daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset
     &timezone=auto
   ```

   The numeric `weather_code` values follow the WMO weather interpretation codes; `js/main.js` maps each code to a label and icon.

## Usage

1. Open the page — Cairo loads automatically.
2. Search for a city (e.g. "Alexandria") and, if several matches appear, pick the right one.
3. Or tap a preset chip for an instant switch.
4. Hover or tap along the chart to read hour-by-hour temperatures and rain chances.
5. Use the °C/°F toggle in the header to switch units.

## Roadmap

- [ ] Remember the last viewed city and unit in `localStorage`
- [ ] Hourly precipitation bars under the temperature line
- [ ] Arabic (RTL) interface option
- [ ] "Use my location" via the browser Geolocation API
- [ ] Air-quality panel from Open-Meteo's air-quality API

## Disclaimer

Weather data is provided by [Open-Meteo](https://open-meteo.com/) under its terms; forecasts are estimates and should not be relied on for safety-critical decisions. The demo fallback dataset is sample data for layout purposes only and is always labelled as such in the app.

## License

MIT — see [LICENSE](LICENSE).
