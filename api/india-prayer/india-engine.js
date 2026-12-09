const IndiaPrayerAPI = (() => {
  const CONFIG_URL = "./india-config.json";
  const CONFIG_CACHE_KEY = "india_prayer_api_config_v33";
  const CHART_CACHE_KEY = "india_prayer_api_bhatkal_chart_v33";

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
      chartAvailable: Boolean(window.BHATKAL_SHAFI_DATA || bhatkalChart)
    };
  }

  function findRegionalOverride({ lat, lng, label = "" }) {
    const list = Array.isArray(config?.regionalOverrides) ? config.regionalOverrides : [];
    const hasLatLng = typeof lat === "number" && !Number.isNaN(lat) && typeof lng === "number" && !Number.isNaN(lng);
    const labelLower = String(label || "").toLowerCase();

    for (const item of list) {
      if (!item || !item.enabled) continue;
      const kws = Array.isArray(item.keywords) ? item.keywords.map((k) => String(k).toLowerCase()) : [];
      const kwMatch = kws.some((kw) => kw && labelLower.includes(kw));
      let distMatch = false;
      if (hasLatLng && item.center && typeof item.center.lat === "number" && typeof item.center.lng === "number") {
        const d = distanceKm(lat, lng, item.center.lat, item.center.lng);
        distMatch = d <= (Number(item.radiusKm) || 40);
      }
      if (kwMatch || distMatch) return item;
    }
    return null;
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

  function sunPositionNOAA(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const L0 = fixAngle(280.46646 + T * (36000.76983 + T * 0.0003032));
    const M = fixAngle(357.52911 + T * (35999.05029 - 0.0001537 * T));
    const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);

    const C =
      Math.sin(toRad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
      Math.sin(toRad(2 * M)) * (0.019993 - 0.000101 * T) +
      Math.sin(toRad(3 * M)) * 0.000289;

    const trueLong = L0 + C;
    const omega = 125.04 - 1934.136 * T;
    const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(toRad(omega));

    const eps0 =
      23.0 +
      (26.0 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60.0) /
        60.0;
    const eps = eps0 + 0.00256 * Math.cos(toRad(omega));

    const declination = toDeg(
      Math.asin(Math.sin(toRad(eps)) * Math.sin(toRad(lambda)))
    );

    const y = Math.tan(toRad(eps / 2.0)) * Math.tan(toRad(eps / 2.0));
    const eqTimeMin =
      4.0 *
      toDeg(
        y * Math.sin(2.0 * toRad(L0)) -
          2.0 * e * Math.sin(toRad(M)) +
          4.0 * e * y * Math.sin(toRad(M)) * Math.cos(2.0 * toRad(L0)) -
          0.5 * y * y * Math.sin(4.0 * toRad(L0)) -
          1.25 * e * e * Math.sin(2.0 * toRad(M))
      );

    return {
      declination,
      equationOfTime: eqTimeMin / 60.0
    };
  }

  function hourAngle(lat, decl, depressionDeg) {
    const latR = toRad(lat);
    const declR = toRad(decl);
    const altR = toRad(-Math.abs(depressionDeg));
    const cosV =
      (Math.sin(altR) - Math.sin(latR) * Math.sin(declR)) /
      (Math.cos(latR) * Math.cos(declR));
    if (cosV < -1 || cosV > 1) return null;
    return toDeg(Math.acos(cosV)) / 15.0;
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
    return dhuhr + toDeg(Math.acos(cosV)) / 15.0;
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

  function normalizeTime(val, offsetMins = 0) {
    if (!val || typeof val !== "string") return "--:--";
    const s = val.trim();
    const parts = s.replace(/\s*(AM|PM)\s*/i, "").split(":");
    if (parts.length >= 2) {
      let h = Number(parts[0]);
      const m = Number(parts[1]);
      if (!Number.isNaN(h) && !Number.isNaN(m)) {
        if (/PM/i.test(s) && h !== 12) h += 12;
        if (/AM/i.test(s) && h === 12) h = 0;
        let total = (h * 60 + m + (Number(offsetMins) || 0)) % 1440;
        if (total < 0) total += 1440;
        let finalH = Math.floor(total / 60);
        const finalM = total % 60;
        const period = finalH >= 12 ? "PM" : "AM";
        finalH = finalH % 12 || 12;
        return `${String(finalH).padStart(2, "0")}:${String(finalM).padStart(2, "0")} ${period}`;
      }
    }
    return s;
  }

  async function loadBhatkalChart() {
    if (window.BHATKAL_SHAFI_DATA) {
      bhatkalChart = window.BHATKAL_SHAFI_DATA;
      return bhatkalChart;
    }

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
    const sourceChart = window.BHATKAL_SHAFI_DATA || bhatkalChart;
    if (!sourceChart) return null;

    // 1. Support window.BHATKAL_SHAFI_DATA.months["1"]["1"] = [Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha]
    if (sourceChart.months) {
      const m = String(date.getMonth() + 1);
      const d = date.getDate();
      const mObj = sourceChart.months[m];
      if (mObj) {
        const arr = mObj[String(d)] || ((m === "2" && d === 29) ? mObj["28"] : null);
        if (Array.isArray(arr) && arr.length >= 6) {
          return {
            fajr: arr[0],
            sunrise: arr[1],
            dhuhr: arr[2],
            asr: arr[3],
            maghrib: arr[4],
            isha: arr[5]
          };
        }
      }
    }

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

    if (!Array.isArray(sourceChart)) {
      for (const k of keys) {
        if (sourceChart[k]) return sourceChart[k];
      }
      for (const container of ["days", "timetable", "dates"]) {
        if (sourceChart[container] && typeof sourceChart[container] === "object") {
          for (const k of keys) {
            if (sourceChart[container][k]) return sourceChart[container][k];
          }
        }
      }
    }

    if (Array.isArray(sourceChart)) {
      return (
        sourceChart.find(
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
    const jd0 =
      julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) -
      lng / 360.0;

    const evalAt = (dayFraction, fn) => {
      const { declination, equationOfTime } = sunPositionNOAA(jd0 + dayFraction);
      const dhuhr = 12.0 + utcOffset - lng / 15.0 - equationOfTime;
      return fn(declination, dhuhr);
    };

    const horizon = 0.833;
    const dhuhr = evalAt(0.5, (_, d) => d);

    const fajr = evalAt(5.0 / 24.0, (decl, d) => {
      const ha = hourAngle(lat, decl, fajrAngle);
      return ha !== null ? d - ha : null;
    });

    const sunrise = evalAt(6.0 / 24.0, (decl, d) => {
      const ha = hourAngle(lat, decl, horizon);
      return ha !== null ? d - ha : null;
    });

    const asr = evalAt(15.0 / 24.0, (decl, d) => asrTime(lat, decl, asrFactor, d));

    const maghrib = evalAt(18.0 / 24.0, (decl, d) => {
      const ha = hourAngle(lat, decl, horizon);
      return ha !== null ? d + ha : null;
    });

    let isha = null;
    if (
      ishaMinutesAfterMaghrib !== null &&
      ishaMinutesAfterMaghrib !== "" &&
      !Number.isNaN(Number(ishaMinutesAfterMaghrib)) &&
      maghrib !== null
    ) {
      isha = maghrib + Number(ishaMinutesAfterMaghrib) / 60.0;
    } else if (ishaAngle !== null && ishaAngle !== "" && !Number.isNaN(Number(ishaAngle))) {
      isha = evalAt(19.5 / 24.0, (decl, d) => {
        const ha = hourAngle(lat, decl, Number(ishaAngle));
        return ha !== null ? d + ha : null;
      });
    }

    const addOffset = (val, key) =>
      val === null ? null : val + (Number(offsets[key]) || 0) / 60.0;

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
      label = "",
      utcOffset = 5.5,
      fajrAngle = 18.0,
      ishaAngle = 18.0,
      ishaMinutesAfterMaghrib = null,
      asrFactor = 2,
      offsets = {},
      useRegionalOverride = true
    } = params;

    if (mode === "fixed_chart") {
      const row = findBhatkalRow(date);
      if (row) {
        return {
          api: "indian-standard-prayer-times",
          country: "IN",
          mode: "fixed_chart",
          times: {
            fajr: normalizeTime(row.fajr, offsets.fajr),
            sunrise: normalizeTime(row.sunrise, offsets.sunrise),
            dhuhr: normalizeTime(row.dhuhr, offsets.dhuhr),
            asr: normalizeTime(row.asr, offsets.asr),
            maghrib: normalizeTime(row.maghrib, offsets.maghrib),
            isha: normalizeTime(row.isha, offsets.isha)
          }
        };
      }
    }

    const override = useRegionalOverride ? findRegionalOverride({ lat, lng, label }) : null;
    const effFajrAngle = override?.fajrAngle ?? fajrAngle;
    const effIshaAngle = override ? (override.ishaAngle ?? null) : ishaAngle;
    const effIshaPlus = override ? (override.ishaMinutesAfterMaghrib ?? null) : ishaMinutesAfterMaghrib;
    const mergedOffsets = Object.assign({}, override?.offsets || {}, offsets || {});

    return {
      api: "indian-standard-prayer-times",
      country: "IN",
      mode: "formula",
      appliedOverride: override ? override.id : null,
      times: calculateFormula({
        date,
        lat,
        lng,
        utcOffset,
        fajrAngle: effFajrAngle,
        ishaAngle: effIshaAngle,
        ishaMinutesAfterMaghrib: effIshaPlus,
        asrFactor,
        offsets: mergedOffsets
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
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
      );
    });
  }

  return {
    init,
    getTimes,
    checkBhatkalZone,
    findRegionalOverride,
    searchIndiaLocations,
    getDeviceLocation,
    getConfig: () => config
  };
})();
