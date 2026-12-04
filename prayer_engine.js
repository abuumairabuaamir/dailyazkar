/* === Daily Azkar Shared Astronomical Prayer & Qibla Math Engine === */
(function (global) {
    'use strict';

    var KAABA_LAT_DEG = 21.422487;
    var KAABA_LON_DEG = 39.826206;
    var EARTH_RADIUS_KM = 6371.0;

    // Exact verified AlAdhan methods (ID 6 intentionally absent) matching IslamicTimeEngine.kt
    var SUPPORTED_METHODS = {
        0:  { id: 0,  name: 'Shia Ithna-Ashari, Leva Institute, Qum', fajrAngle: 16.0, ishaAngle: 14.0, maghribAngle: 4.0 },
        1:  { id: 1,  name: 'University of Islamic Sciences, Karachi', fajrAngle: 18.0, ishaAngle: 18.0 },
        2:  { id: 2,  name: 'Islamic Society of North America (ISNA)', fajrAngle: 15.0, ishaAngle: 15.0 },
        3:  { id: 3,  name: 'Muslim World League (MWL)', fajrAngle: 18.0, ishaAngle: 17.0 },
        4:  { id: 4,  name: 'Umm Al-Qura University, Makkah', fajrAngle: 18.5, ishaOffsetMin: 90 },
        5:  { id: 5,  name: 'Egyptian General Authority of Survey', fajrAngle: 19.5, ishaAngle: 17.5 },
        7:  { id: 7,  name: 'Institute of Geophysics, University of Tehran', fajrAngle: 17.7, ishaAngle: 14.0, maghribAngle: 4.5 },
        8:  { id: 8,  name: 'Gulf Region', fajrAngle: 19.5, ishaOffsetMin: 90 },
        9:  { id: 9,  name: 'Kuwait', fajrAngle: 18.0, ishaAngle: 17.5 },
        10: { id: 10, name: 'Qatar', fajrAngle: 18.0, ishaOffsetMin: 90 },
        11: { id: 11, name: 'Majlis Ugama Islam Singapura (MUIS)', fajrAngle: 20.0, ishaAngle: 18.0 },
        12: { id: 12, name: 'Union Organization Islamic de France (UOIF)', fajrAngle: 12.0, ishaAngle: 12.0 },
        13: { id: 13, name: 'Diyanet Isleri Baskanligi, Turkey', fajrAngle: 18.0, ishaAngle: 17.0 },
        14: { id: 14, name: 'Spiritual Administration of Muslims of Russia', fajrAngle: 16.0, ishaAngle: 15.0 },
        15: { id: 15, name: 'Moonsighting Committee Worldwide', fajrAngle: 18.0, ishaAngle: 18.0, isMoonsighting: true },
        16: { id: 16, name: 'Dubai', fajrAngle: 18.2, ishaAngle: 18.2 },
        17: { id: 17, name: 'Jabatan Kemajuan Islam Malaysia (JAKIM)', fajrAngle: 20.0, ishaAngle: 18.0 },
        18: { id: 18, name: 'Tunisia', fajrAngle: 18.0, ishaAngle: 18.0 },
        19: { id: 19, name: 'Algeria', fajrAngle: 18.0, ishaAngle: 17.0 },
        20: { id: 20, name: 'Kementerian Agama Republik Indonesia (KEMENAG)', fajrAngle: 20.0, ishaAngle: 18.0 },
        21: { id: 21, name: 'Morocco', fajrAngle: 19.0, ishaAngle: 17.0 },
        22: { id: 22, name: 'Comunidade Islamica de Lisboa (Portugal)', fajrAngle: 18.0, ishaOffsetMin: 77, maghribOffsetMin: 3 },
        23: { id: 23, name: 'Ministry of Awqaf & Islamic Affairs, Jordan', fajrAngle: 18.0, ishaAngle: 18.0, maghribOffsetMin: 5 },
        99: { id: 99, name: 'Custom Method Parameters', fajrAngle: 18.0, ishaAngle: 18.0 }
    };

    function toRad(deg) { return deg * Math.PI / 180.0; }
    function toDeg(rad) { return rad * 180.0 / Math.PI; }
    function sinDeg(d) { return Math.sin(toRad(d)); }
    function cosDeg(d) { return Math.cos(toRad(d)); }
    function tanDeg(d) { return Math.tan(toRad(d)); }
    function asinDeg(x) { return toDeg(Math.asin(Math.max(-1.0, Math.min(1.0, x)))); }
    function acosDeg(x) { return toDeg(Math.acos(Math.max(-1.0, Math.min(1.0, x)))); }
    function atanDeg(x) { return toDeg(Math.atan(x)); }
    function atan2Deg(y, x) { return toDeg(Math.atan2(y, x)); }
    function fixAngle(a) { return ((a % 360.0) + 360.0) % 360.0; }
    function fixHour(a) { return ((a % 24.0) + 24.0) % 24.0; }
    function wrapDayMin(m) { return ((m % 1440) + 1440) % 1440; }

    function computeQiblaBearingDeg(latDeg, lonDeg) {
        var phi1 = toRad(latDeg);
        var phi2 = toRad(KAABA_LAT_DEG);
        var dLon = toRad(KAABA_LON_DEG - lonDeg);
        var y = Math.sin(dLon) * Math.cos(phi2);
        var x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
        var deg = toDeg(Math.atan2(y, x));
        return ((deg % 360.0) + 360.0) % 360.0;
    }

    function computeDistanceToKaabaKm(latDeg, lonDeg) {
        var dLat = toRad(KAABA_LAT_DEG - latDeg);
        var dLon = toRad(KAABA_LON_DEG - lonDeg);
        var a = Math.pow(Math.sin(dLat / 2), 2) +
            Math.cos(toRad(latDeg)) * Math.cos(toRad(KAABA_LAT_DEG)) * Math.pow(Math.sin(dLon / 2), 2);
        var c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
        return EARTH_RADIUS_KM * c;
    }

    function julianDate(year, month, day) {
        var y = year;
        var m = month;
        if (m <= 2) { y -= 1; m += 12; }
        var a = Math.floor(y / 100.0);
        var b = 2 - a + Math.floor(a / 4.0);
        return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
    }

    function sunPosition(jd) {
        var d = jd - 2451545.0;
        var g = fixAngle(357.529 + 0.98560028 * d);
        var q = fixAngle(280.459 + 0.98564736 * d);
        var l = fixAngle(q + 1.915 * sinDeg(g) + 0.020 * sinDeg(2.0 * g));
        var e = 23.439 - 0.00000036 * d;
        var ra = atan2Deg(cosDeg(e) * sinDeg(l), cosDeg(l)) / 15.0;
        var eqt = q / 15.0 - fixHour(ra);
        var decl = asinDeg(sinDeg(e) * sinDeg(l));
        return { decl: decl, eqt: eqt };
    }

    function midDay(jd) {
        var sp = sunPosition(jd + 0.5);
        return fixHour(12.0 - sp.eqt);
    }

    function sunAngleTime(jd, lat, angleDeg, ccw) {
        var t = midDay(jd);
        var sp = sunPosition(jd + (t / 24.0));
        var num = -sinDeg(angleDeg) - sinDeg(sp.decl) * sinDeg(lat);
        var den = cosDeg(sp.decl) * cosDeg(lat);
        if (Math.abs(den) < 1e-9) return NaN;
        var ratio = num / den;
        if (ratio < -1.0 || ratio > 1.0) return NaN;
        var diff = acosDeg(ratio) / 15.0;
        return t + (ccw ? -diff : diff);
    }

    function asrTime(jd, lat, factor) {
        var t = midDay(jd);
        var sp = sunPosition(jd + (t / 24.0));
        var altitudeDeg = atanDeg(1.0 / (factor + tanDeg(Math.abs(lat - sp.decl))));
        return sunAngleTime(jd, lat, -altitudeDeg, false);
    }

    function dayOfYear(year, month, day) {
        var start = new Date(year, 0, 1);
        var cur = new Date(year, month - 1, day);
        return Math.round((cur - start) / 86400000) + 1;
    }

    function resolveCustomOffsetOrAngle(param, jd, lat, lonOffset, sunsetMin) {
        var trimmed = String(param || '').trim().toLowerCase();
        if (!trimmed || trimmed === 'null') return sunsetMin;
        if (trimmed.indexOf('min') !== -1) {
            var num = parseFloat(trimmed.replace(/[^0-9.\-]/g, ''));
            if (isNaN(num)) return sunsetMin;
            return wrapDayMin(sunsetMin + Math.round(num));
        }
        var angle = parseFloat(trimmed);
        if (isNaN(angle)) return sunsetMin;
        var h = sunAngleTime(jd, lat, angle, false);
        if (isNaN(h)) return sunsetMin;
        return wrapDayMin(Math.round((h + lonOffset) * 60.0));
    }

    function calculateMethodTimes(year, month, day, lat, lon, tzHours, methodId, asrSchool, customFajrAngle, customMaghribParam, customIshaParam) {
        var mId = parseInt(methodId, 10);
        if (isNaN(mId)) mId = 1;
        var spec = SUPPORTED_METHODS[mId] || SUPPORTED_METHODS[1];
        var jd = julianDate(year, month, day) - lon / (15.0 * 24.0);

        var fAngle = (mId === 99 && !isNaN(parseFloat(customFajrAngle))) ? parseFloat(customFajrAngle) : spec.fajrAngle;
        var fajrH = sunAngleTime(jd, lat, fAngle, true);
        var sunriseH = sunAngleTime(jd, lat, 0.833, true);
        var dhuhrH = midDay(jd);
        var asrShafiH = asrTime(jd, lat, 1.0);
        var asrHanafiH = asrTime(jd, lat, 2.0);
        var sunsetH = sunAngleTime(jd, lat, 0.833, false);

        var lonOffset = tzHours - lon / 15.0;
        function toMin(hoursUtcLocal) {
            var adjusted = isNaN(hoursUtcLocal) ? 12.0 : (hoursUtcLocal + lonOffset);
            return wrapDayMin(Math.round(adjusted * 60.0));
        }

        var sunriseM = toMin(sunriseH);
        var sunsetM = toMin(sunsetH);
        var dhuhrM = toMin(dhuhrH);
        var rawFajr = isNaN(fajrH) ? wrapDayMin(sunriseM - 90) : toMin(fajrH);

        var maghribM = sunsetM;
        if (mId === 99) {
            maghribM = resolveCustomOffsetOrAngle(customMaghribParam, jd, lat, lonOffset, sunsetM);
        } else if (typeof spec.maghribOffsetMin === 'number') {
            maghribM = wrapDayMin(sunsetM + spec.maghribOffsetMin);
        } else if (typeof spec.maghribAngle === 'number') {
            var mh = sunAngleTime(jd, lat, spec.maghribAngle, false);
            maghribM = isNaN(mh) ? sunsetM : toMin(mh);
        }

        var rawIsha;
        if (mId === 99) {
            var cParam = String(customIshaParam || '18.0');
            var cIsha = resolveCustomOffsetOrAngle(cParam, jd, lat, lonOffset, sunsetM);
            if (cIsha === sunsetM && cParam.toLowerCase().indexOf('min') === -1) {
                var ih99 = sunAngleTime(jd, lat, 18.0, false);
                rawIsha = isNaN(ih99) ? wrapDayMin(sunsetM + 90) : toMin(ih99);
            } else {
                rawIsha = cIsha;
            }
        } else if (typeof spec.ishaOffsetMin === 'number') {
            rawIsha = wrapDayMin(sunsetM + spec.ishaOffsetMin);
        } else if (typeof spec.ishaAngle === 'number') {
            var ih = sunAngleTime(jd, lat, spec.ishaAngle, false);
            rawIsha = isNaN(ih) ? wrapDayMin(sunsetM + 90) : toMin(ih);
        } else {
            rawIsha = wrapDayMin(sunsetM + 90);
        }

        if (spec.isMoonsighting) {
            var absLat = Math.abs(lat);
            if (absLat < 55.0) {
                var doy = dayOfYear(year, month, day);
                var dy = (lat >= 0) ? doy : ((doy + 182) % 365);
                var aF = 75.0 + (28.65 / 55.0) * absLat;
                var bF = 75.0 + (19.44 / 55.0) * absLat;
                var cF = 75.0 + (32.74 / 55.0) * absLat;
                var dF = 75.0 + (48.10 / 55.0) * absLat;
                var fajrOff = dy < 91 ? aF + (bF - aF) / 91.0 * dy
                    : dy < 137 ? bF + (cF - bF) / 46.0 * (dy - 91)
                    : dy < 183 ? cF + (dF - cF) / 46.0 * (dy - 137)
                    : dy < 229 ? dF + (cF - dF) / 46.0 * (dy - 183)
                    : dy < 275 ? cF + (bF - cF) / 46.0 * (dy - 229)
                    : bF + (aF - bF) / 91.0 * (dy - 275);
                rawFajr = wrapDayMin(sunriseM - Math.round(fajrOff));

                var aI = 75.0 + (25.60 / 55.0) * absLat;
                var bI = 75.0 + (2.05 / 55.0) * absLat;
                var cI = 75.0 - (9.21 / 55.0) * absLat;
                var dI = 75.0 + (6.14 / 55.0) * absLat;
                var ishaOff = dy < 91 ? aI + (bI - aI) / 91.0 * dy
                    : dy < 137 ? bI + (cI - bI) / 46.0 * (dy - 91)
                    : dy < 183 ? cI + (dI - cI) / 46.0 * (dy - 137)
                    : dy < 229 ? dI + (cI - dI) / 46.0 * (dy - 183)
                    : dy < 275 ? cI + (bI - cI) / 46.0 * (dy - 229)
                    : bI + (aI - bI) / 91.0 * (dy - 275);
                rawIsha = wrapDayMin(sunsetM + Math.round(ishaOff));
            }
        }

        var asrShafiM = toMin(asrShafiH);
        var asrHanafiM = toMin(asrHanafiH);
        var school = (parseInt(asrSchool, 10) === 0) ? 0 : 1;

        return {
            fajrMin: rawFajr,
            sunriseMin: sunriseM,
            dhuhrMin: dhuhrM,
            asrShafiMin: asrShafiM,
            asrHanafiMin: asrHanafiM,
            asrMin: school === 0 ? asrShafiM : asrHanafiM,
            maghribMin: maghribM,
            ishaMin: rawIsha
        };
    }

    function getTzOffsetHoursForZone(tzName, dateObj) {
        if (!tzName || typeof Intl === 'undefined' || !Intl.DateTimeFormat) return null;
        try {
            var dt = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 12, 0, 0);
            var parts = new Intl.DateTimeFormat('en-US', {
                timeZone: tzName,
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).formatToParts(dt);
            function val(t) {
                for (var i = 0; i < parts.length; i++) {
                    if (parts[i].type === t) return parseInt(parts[i].value, 10);
                }
                return NaN;
            }
            var y = val('year'), m = val('month'), d = val('day'), h = val('hour'), min = val('minute'), s = val('second');
            if (h === 24) h = 0;
            if (isNaN(y) || isNaN(m) || isNaN(d) || isNaN(h)) return null;
            var utcMs = Date.UTC(y, m - 1, d, h, min, s);
            var localUtcMs = Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), dt.getUTCHours(), dt.getUTCMinutes(), dt.getUTCSeconds());
            return (utcMs - localUtcMs) / 3600000.0;
        } catch (e) {
            return null;
        }
    }

    function resolveTzHours(lonDeg, dateObj, savedTimeZone) {
        var tzFromZone = getTzOffsetHoursForZone(savedTimeZone, dateObj);
        if (tzFromZone !== null && !isNaN(tzFromZone)) {
            return tzFromZone;
        }
        var deviceTz = -(dateObj.getTimezoneOffset() / 60.0);
        // Only trust device timezone when coordinates are within +-2.5h of solar longitude
        if (Math.abs((lonDeg / 15.0) - deviceTz) <= 2.5) {
            return deviceTz;
        }
        return null;
    }

    function formatMin24(minOfDay) {
        var m = wrapDayMin(minOfDay);
        var hh = Math.floor(m / 60);
        var mm = m % 60;
        return (hh < 10 ? '0' + hh : String(hh)) + ':' + (mm < 10 ? '0' + mm : String(mm));
    }

    global.DailyAzkarEngine = {
        KAABA_LAT_DEG: KAABA_LAT_DEG,
        KAABA_LON_DEG: KAABA_LON_DEG,
        SUPPORTED_METHODS: SUPPORTED_METHODS,
        computeQiblaBearingDeg: computeQiblaBearingDeg,
        computeDistanceToKaabaKm: computeDistanceToKaabaKm,
        calculateMethodTimes: calculateMethodTimes,
        resolveTzHours: resolveTzHours,
        formatMin24: formatMin24
    };
})(window);
