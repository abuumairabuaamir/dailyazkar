const IndiaPrayerAPI = (() => {
  const CONFIG_URL = "./india-config.json";
  const CONFIG_CACHE_KEY = "abuumair_india_api_config_v11";
  const CHART_CACHE_KEY = "abuumair_bhatkal_shafi_chart_v11";

  let activeConfig = null;
  let bhatkalChartData = null;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  const fixAngle = (a) => {
    a = a - 360 * Math.floor(a / 360);
    return a < 0 ? a + 360 : a;
  };

  const fixHour = (h) => {
    h = h - 24 * Math.floor(h / 24);
    return h < 0 ? h + 24 : h;
  };

  function julianDate(y, m, d) {
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return (
      Math.floor(365.25 * (y + 4716)) +
      Math.floor(30.6001 * (m + 1)) +
      d +
      B -
      1524.5
    );
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(
      q + 1.915 * Math.sin(toRad(g)) + 0.02 * Math.sin(toRad(2 * g))
    );
    const e = 23.439 - 0.00000036 * D;
    const RA =
      toDeg(
        Math.atan2(
          Math.cos(toRad(e)) * Math.sin(toRad(L)),
          Math.cos(toRad(L))
        )
      ) / 15;
    const declination = toDeg(
      Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L)))
    );
    const equationOfTime = q / 15 - fixHour(RA);
    return { declination, equationOfTime };
  }

  function hourAngle(lat, decl, angle) {
    const latR = toRad(lat);
    const declR = toRad(decl);
    const angR = toRad(angle);
    const cosV =
      (-Math.sin(angR) - Math.sin(latR) * Math.sin(declR)) /
      (Math.cos(latR) * Math.cos(declR));
    if (cosV < -1 || cosV > 1) return null;
    return toDeg(Math.acos(cosV)) / 15;
  }

  function asrTime(lat, decl, factor, dhuhr) {
    const latR = toRad(lat);
    const declR = toRad(decl);
    const cotTheta = factor + Math.tan(Math.abs(latR - declR));
    const altR = Math.atan(1 / cotTheta);
    const cosV =
      (Math.sin(altR) - Math.sin(latR) * Math.sin(declR)) /
      (Math.cos(latR) * Math.cos(declR));
    if (cosV < -1 || cosV > 1) return null;
    return dhuhr + toDeg(Math.acos(cosV)) / 15;
  }

  function format12h(hourFloat) {
    if (hourFloat === null || Number.isNaN(hourFloat)) return "--:--";
    const totalMin = Math.round(fixHour(hourFloat) * 60) % 1440;
    let h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const period = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
  }

  function normalizeTimeString(val) {
    if (!val || typeof val !== "string") return "--:--";
    const trimmed = val.trim();
    if (/AM|PM/i.test(trimmed)) return trimmed.toUpperCase();
    const parts = trimmed.split(":");
    if (parts.length >= 2) {
      let h = Number(parts[0]);
      const m = Number(parts[1]);
      if (!Number.isNaN(h) && !Number.isNaN(m)) {
        const period = h >= 12 ? "PM" : "AM";
        h = h % 12 || 12;
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
      }
    }
    return trimmed;
  }

  async function init(fallbackConfig) {
    let cachedConfig = null;
    try {
      const raw = localStorage.getItem(CONFIG_CACHE_KEY);
      if (raw) cachedConfig = JSON.parse(raw);
    } catch (_) {}

    let source = "fallback";
    try {
      const res = await fetch(`${CONFIG_URL}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Config fetch failed");
      activeConfig = await res.json();
      localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(activeConfig));
      source = "network";
    } catch (_) {
      activeConfig = cachedConfig || fallbackConfig;
      source = cachedConfig ? "cache" : "fallback";
    }

    await loadBhatkalChart();
    return { config: activeConfig, source };
  }

  async function loadBhatkalChart() {
    const chartCfg = activeConfig?.bhatkalChart;
    if (!chartCfg || !chartCfg.enabled) return null;

    let cached = null;
    try {
      const raw = localStorage.getItem(CHART_CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (_) {}

    try {
      const res = await fetch(`${chartCfg.jsonPath}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Chart fetch failed");
      bhatkalChartData = await res.json();
      localStorage.setItem(CHART_CACHE_KEY, JSON.stringify(bhatkalChartData));
      return bhatkalChartData;
    } catch (_) {
      bhatkalChartData = cached;
      return bhatkalChartData;
    }
  }

  function findBhatkalEntry(date) {
    if (!bhatkalChartData) return null;
    const yyyy = String(date.getFullYear());
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const m = String(date.getMonth() + 1);
    const d = String(date.getDate());

    const keys = [
      `${yyyy}-${mm}-${dd}`,
      `${mm}-${dd}`,
      `${dd}-${mm}`,
      `${m}-${d}`,
      `${d}-${m}`,
      `${mm}/${dd}`,
      `${dd}/${mm}`
    ];

    if (!Array.isArray(bhatkalChartData)) {
      for (const k of keys) {
        if (bhatkalChartData[k]) return bhatkalChartData[k];
      }
      if (bhatkalChartData.days && typeof bhatkalChartData.days === "object") {
        for (const k of keys) {
          if (bhatkalChartData.days[k]) return bhatkalChartData.days[k];
        }
      }
      if (bhatkalChartData.timetable && typeof bhatkalChartData.timetable === "object") {
        for (const k of keys) {
          if (bhatkalChartData.timetable[k]) return bhatkalChartData.timetable[k];
        }
      }
    }

    if (Array.isArray(bhatkalChartData)) {
      return (
        bhatkalChartData.find(
          (row) =>
            keys.includes(row.date) ||
            keys.includes(row.key) ||
            (Number(row.month) === date.getMonth() + 1 && Number(row.day) === date.getDate())
        ) || null
      );
    }

    return null;
  }

  function calculateFormula({
    date = new Date(),
    lat,
    lng,
    utcOffset = 5.5,
    fajrAngle = 18,
    ishaAngle = 18,
    ishaMinutesAfterMaghrib = null,
    asrFactor = 2,
    offsets = {}
  }) {
    const jd =
      julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) -
      lng / 360;
    const { declination, equationOfTime } = sunPosition(jd);

    const dhuhr = 12 + utcOffset - equationOfTime - lng / 15;
    const horizon = 0.833;

    const fajrHA = hourAngle(lat, declination, fajrAngle);
    const sunriseHA = hourAngle(lat, declination, horizon);
    const sunsetHA = hourAngle(lat, declination, horizon);

    const fajr = fajrHA !== null ? dhuhr - fajrHA : null;
    const sunrise = sunriseHA !== null ? dhuhr - sunriseHA : null;
    const maghrib = sunsetHA !== null ? dhuhr + sunsetHA : null;
    const asr = asrTime(lat, declination, asrFactor, dhuhr);

    let isha = null;
    if (typeof ishaMinutesAfterMaghrib === "number" && !Number.isNaN(ishaMinutesAfterMaghrib) && maghrib !== null) {
      isha = maghrib + ishaMinutesAfterMaghrib / 60;
    } else {
      const ishaHA = hourAngle(lat, declination, ishaAngle);
      isha = ishaHA !== null ? dhuhr + ishaHA : null;
    }

    const withOffset = (val, key) =>
      val === null ? null : val + (Number(offsets[key]) || 0) / 60;

    const finalHours = {
      fajr: withOffset(fajr, "fajr"),
      sunrise: withOffset(sunrise, "sunrise"),
      dhuhr: withOffset(dhuhr, "dhuhr"),
      asr: withOffset(asr, "asr"),
      maghrib: withOffset(maghrib, "maghrib"),
      isha: withOffset(isha, "isha")
    };

    return {
      fajr: format12h(finalHours.fajr),
      sunrise: format12h(finalHours.sunrise),
      dhuhr: format12h(finalHours.dhuhr),
      asr: format12h(finalHours.asr),
      maghrib: format12h(finalHours.maghrib),
      isha: format12h(finalHours.isha)
    };
  }

  function getTimes(options = {}) {
    const {
      mode = "formula",
      date = new Date(),
      lat,
      lng,
      utcOffset = 5.5,
      fajrAngle = 18,
      ishaAngle = 18,
      ishaMinutesAfterMaghrib = null,
      asrFactor = 2,
      offsets = {}
    } = options;

    if (mode === "fixed_chart") {
      const entry = findBhatkalEntry(date);
      if (entry) {
        return {
          sourceMode: "fixed_chart (bhatkal_shafi.json)",
          times: {
            fajr: normalizeTimeString(entry.fajr),
            sunrise: normalizeTimeString(entry.sunrise),
            dhuhr: normalizeTimeString(entry.dhuhr),
            asr: normalizeTimeString(entry.asr),
            maghrib: normalizeTimeString(entry.maghrib),
            isha: normalizeTimeString(entry.isha)
          }
        };
      }
    }

    return {
      sourceMode: "formula",
      times: calculateFormula({
        date,
        lat,
        lng,
        utcOffset,
        fajrAngle,
        ishaAngle,
        ishaMinutesAfterMaghrib,
        asrFactor,
        offsets
      })
    };
  }

  async function searchLocations(query) {
    const q = (query || "").trim().toLowerCase();
    const localCities = activeConfig?.cities || [];
    const localMatches = q
      ? localCities.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.state && c.state.toLowerCase().includes(q))
        )
      : localCities;

    if (!q || q.length < 2) {
      return localMatches.map((c) => ({
        id: c.id,
        label: `${c.name}, ${c.state}`,
        lat: c.lat,
        lng: c.lng,
        source: "india-config"
      }));
    }

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=6&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("Search failed");
      const places = await res.json();

      const remoteMatches = places.map((p, idx) => ({
        id: `osm_${p.place_id || idx}`,
        label: p.display_name.split(",").slice(0, 3).join(",").trim(),
        lat: Number(p.lat),
        lng: Number(p.lon),
        source: "india-search"
      }));

      return [...localMatches.map((c) => ({
        id: c.id,
        label: `${c.name}, ${c.state}`,
        lat: c.lat,
        lng: c.lng,
        source: "india-config"
      })), ...remoteMatches];
    } catch (_) {
      return localMatches.map((c) => ({
        id: c.id,
        label: `${c.name}, ${c.state}`,
        lat: c.lat,
        lng: c.lng,
        source: "india-config"
      }));
    }
  }

  function detectDeviceLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation not supported"));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4))
          });
        },
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  return {
    init,
    getTimes,
    searchLocations,
    detectDeviceLocation,
    getConfig: () => activeConfig
  };
})();
