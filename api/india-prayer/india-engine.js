const IndiaPrayerAPI = (() => {
  const CONFIG_URL = "./india-config.json";
  const CONFIG_CACHE_KEY = "india_prayer_api_config_v40";

  let config = null;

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

  // ---------------------------------------------------------------------
  // India region, date and input validation helpers
  // ---------------------------------------------------------------------
  const INDIA_BOUNDS = { latMin: 6.0, latMax: 37.3, lngMin: 68.0, lngMax: 97.6 };
  const ANGLE_MIN = 5;
  const ANGLE_MAX = 30;
  const ISHA_MINUTES_MAX = 180;
  const OFFSET_ABS_MAX = 180;
  const EMPTY_TIMES = { fajr: "--:--", sunrise: "--:--", dhuhr: "--:--", asr: "--:--", maghrib: "--:--", isha: "--:--" };

  const isBlank = (v) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");

  function isWithinIndiaRegion(lat, lng) {
    const la = Number(lat);
    const ln = Number(lng);
    if (isBlank(lat) || isBlank(lng) || !Number.isFinite(la) || !Number.isFinite(ln)) return false;
    return la >= INDIA_BOUNDS.latMin && la <= INDIA_BOUNDS.latMax && ln >= INDIA_BOUNDS.lngMin && ln <= INDIA_BOUNDS.lngMax;
  }

  // Calendar date in India Standard Time (independent of device timezone).
  function getIndiaToday() {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());
      const g = (t) => Number(parts.find((p) => p.type === t).value);
      return new Date(g("year"), g("month") - 1, g("day"));
    } catch (_) {
      const t = new Date(Date.now() + 5.5 * 3600 * 1000);
      return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
    }
  }

  const mkError = (code, message) => ({ code, message });

  function validateInputs(p) {
    const { date, lat, lng, fajrAngle, ishaAngle, ishaMinutesAfterMaghrib, asrFactor, offsets, utcOffset } = p;
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      return mkError("INVALID_DATE", "The date is not valid.");
    }
    const yr = date.getFullYear();
    if (yr < 1900 || yr > 2100) {
      return mkError("DATE_RANGE", "Dates are supported from 1900 to 2100 only.");
    }
    if (isBlank(lat) || isBlank(lng)) {
      return mkError("MISSING_COORDS", "Latitude and longitude are required.");
    }
    const la = Number(lat);
    const ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) {
      return mkError("INVALID_COORDS", "Latitude and longitude must be numbers.");
    }
    if (la < -90 || la > 90) return mkError("LAT_RANGE", "Latitude must be between -90 and 90.");
    if (ln < -180 || ln > 180) return mkError("LNG_RANGE", "Longitude must be between -180 and 180.");
    if (!p.allowOutsideIndia && !isWithinIndiaRegion(la, ln)) {
      return mkError("OUTSIDE_INDIA", "These coordinates are outside India. India methods use Indian Standard Time (UTC+5:30) and are only valid for locations in India.");
    }
    if (typeof utcOffset !== "number" || !Number.isFinite(utcOffset) || utcOffset < -12 || utcOffset > 14) {
      return mkError("INVALID_UTC_OFFSET", "The UTC offset is not valid.");
    }
    const fa = Number(fajrAngle);
    if (isBlank(fajrAngle) || !Number.isFinite(fa) || fa < ANGLE_MIN || fa > ANGLE_MAX) {
      return mkError("FAJR_ANGLE", `Fajr angle must be a number between ${ANGLE_MIN} and ${ANGLE_MAX} degrees.`);
    }
    if (!isBlank(ishaMinutesAfterMaghrib)) {
      const im = Number(ishaMinutesAfterMaghrib);
      if (!Number.isFinite(im) || im < 0 || im > ISHA_MINUTES_MAX) {
        return mkError("ISHA_MINUTES", `Isha minutes after Maghrib must be between 0 and ${ISHA_MINUTES_MAX}.`);
      }
    } else {
      const ia = Number(ishaAngle);
      if (isBlank(ishaAngle) || !Number.isFinite(ia) || ia < ANGLE_MIN || ia > ANGLE_MAX) {
        return mkError("ISHA_ANGLE", `Isha angle must be a number between ${ANGLE_MIN} and ${ANGLE_MAX} degrees.`);
      }
    }
    if (asrFactor !== 1 && asrFactor !== 2) {
      return mkError("ASR_FACTOR", "Asr shadow factor must be 1 (Shafi/Maliki/Hanbali) or 2 (Hanafi).");
    }
    const off = offsets && typeof offsets === "object" ? offsets : {};
    for (const k of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) {
      if (isBlank(off[k])) continue;
      const n = Number(off[k]);
      if (!Number.isFinite(n) || Math.abs(n) > OFFSET_ABS_MAX) {
        return mkError("OFFSET", `The ${k} offset must be a number between -${OFFSET_ABS_MAX} and ${OFFSET_ABS_MAX} minutes.`);
      }
    }
    return null;
  }

  // Julian Date at 0h UT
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

  // High-precision NOAA Solar Position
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

    return { config, source };
  }

  // Two-pass iterative calculation (evaluates sun position at each prayer's exact instant)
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

  const pick = (params, k, d) => (params[k] === undefined ? d : params[k]);

  function errorResult(err) {
    return {
      api: "indian-standard-prayer-times",
      country: "IN",
      ok: false,
      mode: "error",
      error: err,
      times: Object.assign({}, EMPTY_TIMES)
    };
  }

  function getTimes(params = {}) {
    const p = {
      mode: pick(params, "mode", "formula"),
      date: pick(params, "date", getIndiaToday()),
      lat: params.lat,
      lng: params.lng,
      utcOffset: pick(params, "utcOffset", 5.5),
      fajrAngle: pick(params, "fajrAngle", 18.0),
      ishaAngle: pick(params, "ishaAngle", 18.0),
      ishaMinutesAfterMaghrib: pick(params, "ishaMinutesAfterMaghrib", null),
      asrFactor: pick(params, "asrFactor", 2),
      offsets: pick(params, "offsets", {}),
      allowOutsideIndia: params.allowOutsideIndia === true
    };

    if (p.mode !== "formula") {
      return errorResult(mkError("INVALID_MODE", "Mode must be 'formula'."));
    }
    const verr = validateInputs(p);
    if (verr) return errorResult(verr);

    const lat = Number(p.lat);
    const lng = Number(p.lng);
    const times = calculateFormula({
      date: p.date,
      lat,
      lng,
      utcOffset: p.utcOffset,
      fajrAngle: Number(p.fajrAngle),
      ishaAngle: isBlank(p.ishaAngle) ? null : Number(p.ishaAngle),
      ishaMinutesAfterMaghrib: isBlank(p.ishaMinutesAfterMaghrib) ? null : Number(p.ishaMinutesAfterMaghrib),
      asrFactor: p.asrFactor,
      offsets: p.offsets
    });

    return {
      api: "indian-standard-prayer-times",
      country: "IN",
      ok: true,
      mode: "formula",
      times
    };
  }

  async function searchIndiaLocations(query, opts = {}) {
    const q = (query || "").trim();
    if (q.length < 2) return [];
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=7&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: opts.signal });
    if (!res.ok) throw new Error("Location search failed (HTTP " + res.status + ")");
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error("Location search returned an unexpected response");
    return list
      .map((item, idx) => ({
        id: item.place_id || idx,
        label: String(item.display_name || "").split(",").slice(0, 3).join(",").trim(),
        lat: Number(item.lat),
        lng: Number(item.lon)
      }))
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng) && r.label);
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
    searchIndiaLocations,
    getDeviceLocation,
    getConfig: () => config,
    getIndiaToday,
    isWithinIndiaRegion,
    validateInputs
  };
})();

if (typeof window !== "undefined") window.IndiaPrayerAPI = IndiaPrayerAPI;
