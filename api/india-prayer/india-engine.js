const IndiaPrayerEngine = (() => {
  const CONFIG_FILE = "./india-config.json";
  const CACHE_KEY = "india_prayer_config_cache_v1";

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

  async function loadConfig(fallbackConfig) {
    let cached = null;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (_) {}

    try {
      const res = await fetch(`${CONFIG_FILE}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Config fetch failed");
      const data = await res.json();
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      return { config: data, source: "network" };
    } catch (_) {
      if (cached) return { config: cached, source: "cache" };
      return { config: fallbackConfig, source: "fallback" };
    }
  }

  function calculate({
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

    const applyOffset = (val, key) =>
      val === null ? null : val + (Number(offsets[key]) || 0) / 60;

    const adjusted = {
      fajr: applyOffset(fajr, "fajr"),
      sunrise: applyOffset(sunrise, "sunrise"),
      dhuhr: applyOffset(dhuhr, "dhuhr"),
      asr: applyOffset(asr, "asr"),
      maghrib: applyOffset(maghrib, "maghrib"),
      isha: applyOffset(isha, "isha")
    };

    return {
      fajr: format12h(adjusted.fajr),
      sunrise: format12h(adjusted.sunrise),
      dhuhr: format12h(adjusted.dhuhr),
      asr: format12h(adjusted.asr),
      maghrib: format12h(adjusted.maghrib),
      isha: format12h(adjusted.isha)
    };
  }

  return { loadConfig, calculate };
})();
