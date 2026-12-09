const IndiaPrayerAPI = (() => {
  const CONFIG_URL = "./india-config.json";
  const CONFIG_CACHE_KEY = "india_prayer_api_config_v25";
  const CHART_CACHE_KEY = "india_prayer_api_bhatkal_chart_v25";

  let config = null;
  let bhatkalChart = null;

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

  function distanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function checkBhatkalZone({ lat, lng, label = "" }) {
    const bCfg = config?.bhatkalFixedChart || {};
    const center = bCfg.zoneCenter || { lat: 13.9714, lng: 74.5634, label: "Bhatkal, Karnataka" };
    const radiusKm = Number(bCfg.zoneRadiusKm) || 65;
    const keywords = Array.isArray(bCfg.keywords)
      ? bCfg.keywords.map((k) => String(k).toLowerCase())
      : ["bhatkal", "shiroor", "byndoor", "kundapura", "murdeshwar", "honnavar", "baindur"];

    const hasLatLng = typeof lat === "number" && !Number.isNaN(lat) && typeof lng === "number" && !Number.isNaN(lng);
    const dist = hasLatLng ? distanceKm(lat, lng, center.lat, center.lng) : null;
    const labelLower = String(label || "").toLowerCase();
    const matchedKeyword = keywords.find((kw) => labelLower.includes(kw)) || null;

    const inZone = Boolean((dist !== null && dist <= radiusKm) || matchedKeyword);

    return {
      inZone,
      distanceKm: dist !== null ? Number(dist.toFixed(1)) : null,
      radiusKm,
      matchedKeyword,
      chartAvailable: Boolean(bhatkalChart)
    };
  }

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
    // Apparent solar time minus mean solar time (in hours)
    let diff = q / 15 - fixHour(RA);
    if (diff > 12) diff -= 24;
    if (diff < -12) diff += 24;
    return { declination, equationOfTime: diff };
  }

  // Depression angle below horizon (e.g., 18 for Fajr/Isha, 0.833 for Sunrise/Sunset)
  function hourAngle(lat, decl, angle) {
    const latR = toRad(lat);
    const declR = toRad(decl);
    const altR = toRad(-Math.abs(angle));
    const cosV =
      (Math.sin(altR) - Math.sin(latR) * Math.sin(declR)) /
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

  function normalizeTime(val) {
    if (!val || typeof val !== "string") return "--:--";
    const s = val.trim();
    if (/AM|PM/i.test(s)) return s.toUpperCase();
    const parts = s.split(":");
    if (parts.length >= 2) {
      let h = Number(parts[0]);
      const m = Number(parts[1]);
      if (!Number.isNaN(h) && !Number.isNaN(m)) {
        const period = h >= 12 ? "PM" : "AM";
        h = h % 12 || 12;
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
      }
    }
    return s;
  }

  async function loadBhatkalChart() {
    const cfg = config?.bhatkalFixedChart;
    if (!cfg || !cfg.enabled) return null;

    let cached = null;
    try {
      const raw = localStorage.getItem(cfg.cacheKey || CHART_CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (_) {}

    try {
      const res = await fetch(`${cfg.jsonPath}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Bhatkal chart not found");
      bhatkalChart = await res.json();
      try {
        localStorage.setItem(cfg.cacheKey || CHART_CACHE_KEY, JSON.stringify(bhatkalChart));
      } catch (_) {}
      return bhatkalChart;
    } catch (_) {
      bhatkalChart = cached;
      return bhatkalChart;
    }
  }

  function findBhatkalRow(date) {
    if (!bhatkalChart) return null;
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

    if (!Array.isArray(bhatkalChart)) {
      for (const k of keys) {
        if (bhatkalChart[k]) return bhatkalChart[k];
      }
      for (const container of ["days", "timetable", "dates"]) {
        if (bhatkalChart[container] && typeof bhatkalChart[container] === "object") {
          for (const k of keys) {
            if (bhatkalChart[container][k]) return bhatkalChart[container][k];
          }
        }
      }
    }

    if (Array.isArray(bhatkalChart)) {
      return (
        bhatkalChart.find(
          (row) =>
            keys.includes(row.date) ||
            keys.includes(row.key) ||
            (Number(row.month) === date.getMonth() + 1 && Number(row.day) === date.getDate())
        ) || null
      );
    }

    return null;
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
      config = await res.json();
      try {
        localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(config));
      } catch (_) {}
      source = "network";
    } catch (_) {
      config = cachedConfig || fallbackConfig;
      source = cachedConfig ? "cache" : "fallback";
    }

    try {
      await loadBhatkalChart();
    } catch (_) {}

    return { config, source };
  }

  function calculateFormula({
    date = new Date(),
    lat,
    lng,
    utcOffset = 5.5,
    fajrAngle = 18.0,
    ishaAngle = 18.0,
    ishaMinutesAfterMaghrib = null,
    asrFactor = 2,
    offsets = {}
  }) {
    // Evaluate sun position near local solar noon (0.5 day) for accurate daily declination & EoT
    const jdNoon =
      julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) +
      0.5 -
      lng / 360;
    const { declination, equationOfTime } = sunPosition(jdNoon);

    // Transit (Dhuhr) = 12:00 + timezone - longitude/15 - EoT (where EoT = Apparent - Mean)
    const dhuhr = 12 + utcOffset - lng / 15 - equationOfTime;
    const horizon = 0.833;

    const fajrHA = hourAngle(lat, declination, fajrAngle);
    const sunriseHA = hourAngle(lat, declination, horizon);
    const sunsetHA = hourAngle(lat, declination, horizon);

    const fajr = fajrHA !== null ? dhuhr - fajrHA : null;
    const sunrise = sunriseHA !== null ? dhuhr - sunriseHA : null;
    const maghrib = sunsetHA !== null ? dhuhr + sunsetHA : null;
    const asr = asrTime(lat, declination, asrFactor, dhuhr);

    let isha = null;
    if (
      ishaMinutesAfterMaghrib !== null &&
      ishaMinutesAfterMaghrib !== "" &&
      !Number.isNaN(Number(ishaMinutesAfterMaghrib)) &&
      maghrib !== null
    ) {
      isha = maghrib + Number(ishaMinutesAfterMaghrib) / 60;
    } else if (ishaAngle !== null && ishaAngle !== "" && !Number.isNaN(Number(ishaAngle))) {
      const ishaHA = hourAngle(lat, declination, Number(ishaAngle));
      isha = ishaHA !== null ? dhuhr + ishaHA : null;
    }

    const addOffset = (val, key) =>
      val === null ? null : val + (Number(offsets[key]) || 0) / 60;

    const hrs = {
      fajr: addOffset(fajr, "fajr"),
      sunrise: addOffset(sunrise, "sunrise"),
      dhuhr: addOffset(dhuhr, "dhuhr"),
      asr: addOffset(asr, "asr"),
      maghrib: addOffset(maghrib, "maghrib"),
      isha: addOffset(isha, "isha")
    };

    return {
      fajr: format12h(hrs.fajr),
      sunrise: format12h(hrs.sunrise),
      dhuhr: format12h(hrs.dhuhr),
      asr: format12h(hrs.asr),
      maghrib: format12h(hrs.maghrib),
      isha: format12h(hrs.isha)
    };
  }

  function getTimes(params = {}) {
    const {
      mode = "formula",
      date = new Date(),
      lat,
      lng,
      utcOffset = 5.5,
      fajrAngle = 18.0,
      ishaAngle = 18.0,
      ishaMinutesAfterMaghrib = null,
      asrFactor = 2,
      offsets = {}
    } = params;

    if (mode === "fixed_chart") {
      const row = findBhatkalRow(date);
      if (row) {
        return {
          api: "indian-standard-prayer-times",
          country: "IN",
          mode: "fixed_chart",
          times: {
            fajr: normalizeTime(row.fajr),
            sunrise: normalizeTime(row.sunrise),
            dhuhr: normalizeTime(row.dhuhr),
            asr: normalizeTime(row.asr),
            maghrib: normalizeTime(row.maghrib),
            isha: normalizeTime(row.isha)
          }
        };
      }
    }

    return {
      api: "indian-standard-prayer-times",
      country: "IN",
      mode: "formula",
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

  async function searchIndiaLocations(query) {
    const q = (query || "").trim();
    if (q.length < 2) return [];
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=7&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("Location search failed");
    const list = await res.json();
    return list.map((item, idx) => ({
      id: item.place_id || idx,
      label: item.display_name.split(",").slice(0, 3).join(",").trim(),
      lat: Number(item.lat),
      lng: Number(item.lon)
    }));
  }

  function getDeviceLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation unavailable"));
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
    checkBhatkalZone,
    searchIndiaLocations,
    getDeviceLocation,
    getConfig: () => config
  };
})();
