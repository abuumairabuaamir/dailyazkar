/* === Daily Azkar iPhone PWA Shared Logic === */
(function () {
    'use strict';

    var pwaTranslations = {
        ur: {
            back: 'واپس',
            close: 'بند کریں',
            btn_android: 'اینڈرائیڈ ایپ',
            btn_iphone: 'آئی فون انسٹال',
            android_title: 'اینڈرائیڈ کے لیے ڈیلی اذکار',
            android_desc: 'اینڈرائیڈ ایپ گوگل پلے اسٹور پر دستیاب ہے۔',
            iphone_title: 'آئی فون پر ڈیلی اذکار انسٹال کریں',
            iphone_steps: [
                'آئی فون پر Safari میں Daily Azkar کھولیں۔',
                'شیئر (Share) بٹن دبائیں۔',
                'Add to Home Screen منتخب کریں۔',
                'Add پر ٹیپ کریں۔'
            ]
        },
        ar: {
            back: 'رجوع',
            close: 'إغلاق',
            btn_android: 'تطبيق الأندرويد',
            btn_iphone: 'تثبيت الآيفون',
            android_title: 'Daily Azkar للأندرويد',
            android_desc: 'تطبيق الأندرويد متوفر على Google Play.',
            iphone_title: 'تثبيت Daily Azkar على الآيفون',
            iphone_steps: [
                'افتح Daily Azkar في متصفح Safari على الآيفون.',
                'اضغط على زر المشاركة (Share).',
                'اختر Add to Home Screen (إضافة إلى الشاشة الرئيسية).',
                'اضغط إضافة (Add).'
            ]
        },
        en: {
            back: 'Back',
            close: 'Close',
            btn_android: 'Android App',
            btn_iphone: 'iPhone Install',
            android_title: 'Daily Azkar for Android',
            android_desc: 'Android app is available on Google Play.',
            iphone_title: 'Install Daily Azkar on iPhone',
            iphone_steps: [
                'Open Daily Azkar in Safari on iPhone.',
                'Tap the Share button.',
                'Select Add to Home Screen.',
                'Tap Add.'
            ]
        },
        bn: {
            back: 'ফিরে যান',
            close: 'বন্ধ করুন',
            btn_android: 'অ্যান্ড্রয়েড অ্যাপ',
            btn_iphone: 'আইফোন ইনস্টল',
            android_title: 'অ্যান্ড্রয়েডের জন্য Daily Azkar',
            android_desc: 'অ্যান্ড্রয়েড অ্যাপটি Google Play-তে উপলব্ধ রয়েছে।',
            iphone_title: 'আইফোনে Daily Azkar ইনস্টল করুন',
            iphone_steps: [
                'আইফোনের Safari-তে Daily Azkar খুলুন।',
                'Share বাটনে ট্যাপ করুন।',
                'Add to Home Screen নির্বাচন করুন।',
                'Add ট্যাপ করুন।'
            ]
        },
        hi: {
            back: 'वापस',
            close: 'बंद करें',
            btn_android: 'Android ऐप',
            btn_iphone: 'iPhone इंस्टॉल',
            android_title: 'Android के लिए Daily Azkar',
            android_desc: 'Android ऐप Google Play पर उपलब्ध है।',
            iphone_title: 'iPhone पर Daily Azkar इंस्टॉल करें',
            iphone_steps: [
                'iPhone पर Safari में Daily Azkar खोलें।',
                'Share बटन दबाएँ।',
                'Add to Home Screen चुनें।',
                'Add पर टैप करें।'
            ]
        }
    };

    function isStandalone() {
        if (window.navigator.standalone === true) return true;
        if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
        return false;
    }

    function isIOS() {
        var ua = navigator.userAgent || '';
        if (/Android/i.test(ua)) return false;
        return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function isIOSSafari() {
        if (!isIOS()) return false;
        var ua = navigator.userAgent || '';
        return !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    }

    function isDesktopBrowser() {
        if (isStandalone() || isIOS()) return false;
        var ua = navigator.userAgent || '';
        if (/Android|webOS|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) {
            return false;
        }
        return true;
    }

    function applyModeClasses() {
        var root = document.documentElement;
        var standalone = isStandalone();
        var ios = isIOS();
        var desktop = !standalone && isDesktopBrowser();

        root.classList.toggle('pwa-standalone', standalone);
        root.classList.toggle('pwa-browser', !standalone);
        root.classList.toggle('ios-device', ios);
        root.classList.toggle('ios-safari', isIOSSafari());
        root.classList.toggle('pwa-desktop', desktop);
    }

    function getLang() {
        var lang = localStorage.getItem('selectedLang') || document.documentElement.lang || 'ur';
        return pwaTranslations[lang] ? lang : 'ur';
    }

    function updateLanguage(langCode) {
        var lang = pwaTranslations[langCode] ? langCode : getLang();
        var t = pwaTranslations[lang];

        var backLabels = document.querySelectorAll('.pwa-top-back-label');
        for (var i = 0; i < backLabels.length; i++) {
            backLabels[i].textContent = t.back;
        }

        var androidBtnLbl = document.getElementById('lblInstallAndroid');
        var iphoneBtnLbl = document.getElementById('lblInstallIphone');
        if (androidBtnLbl) androidBtnLbl.textContent = t.btn_android;
        if (iphoneBtnLbl) iphoneBtnLbl.textContent = t.btn_iphone;

        var andTitleEl = document.getElementById('androidModalTitle');
        var andDescEl = document.getElementById('androidModalDesc');
        var andCloseEl = document.getElementById('androidModalCloseBtn');
        if (andTitleEl) andTitleEl.textContent = t.android_title;
        if (andDescEl) andDescEl.textContent = t.android_desc;
        if (andCloseEl) andCloseEl.textContent = t.close;

        var iphTitleEl = document.getElementById('iphoneModalTitle');
        var iphStepsEl = document.getElementById('iphoneModalSteps');
        var iphCloseEl = document.getElementById('iphoneModalCloseBtn');
        if (iphTitleEl) iphTitleEl.textContent = t.iphone_title;
        if (iphCloseEl) iphCloseEl.textContent = t.close;
        if (iphStepsEl && Array.isArray(t.iphone_steps)) {
            iphStepsEl.innerHTML = '';
            for (var s = 0; s < t.iphone_steps.length; s++) {
                var li = document.createElement('li');
                var num = document.createElement('span');
                num.className = 'pwa-install-step-num';
                num.textContent = String(s + 1);
                var txt = document.createElement('span');
                txt.textContent = t.iphone_steps[s];
                li.appendChild(num);
                li.appendChild(txt);
                iphStepsEl.appendChild(li);
            }
        }
    }

    function closeInstallModal(which) {
        var ids = which === 'android'
            ? ['androidInstallModal']
            : (which === 'iphone' ? ['iphoneInstallModal'] : ['androidInstallModal', 'iphoneInstallModal']);
        for (var i = 0; i < ids.length; i++) {
            var el = document.getElementById(ids[i]);
            if (el) el.classList.remove('is-open');
        }
    }

    function openInstallModal(which) {
        if (isStandalone()) {
            closeInstallModal();
            return;
        }
        closeInstallModal();
        var targetId = which === 'android' ? 'androidInstallModal' : 'iphoneInstallModal';
        var el = document.getElementById(targetId);
        if (el) {
            updateLanguage(getLang());
            el.classList.add('is-open');
        }
    }

    function refreshA2HSVisibility() {
        var row = document.getElementById('installActionRow');
        if (!row) return;

        if (isStandalone()) {
            row.classList.add('is-hidden');
            closeInstallModal();
            return;
        }

        var onboarding = document.getElementById('onboardingModal');
        var onboardingOpen = onboarding && window.getComputedStyle(onboarding).display !== 'none';
        if (onboardingOpen) {
            row.classList.add('is-hidden');
            closeInstallModal();
            return;
        }

        row.classList.remove('is-hidden');
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeInstallModal();
        }
    });

    function goBack(fallbackUrl, event) {
        if (event && typeof event.preventDefault === 'function') {
            event.preventDefault();
        }
        var target = fallbackUrl || 'index.html';

        try {
            if (document.referrer) {
                var refUrl = new URL(document.referrer);
                var targetUrl = new URL(target, window.location.href);
                if (
                    refUrl.origin === window.location.origin &&
                    refUrl.pathname === targetUrl.pathname &&
                    window.history.length > 1
                ) {
                    window.history.back();
                    return false;
                }
            }
        } catch (e) {
            // Fall through to deterministic navigation
        }

        window.location.href = target;
        return false;
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        var swPath = window.location.pathname.indexOf('/eid/') !== -1 ? '../sw.js' : './sw.js';
        navigator.serviceWorker.register(swPath).catch(function (err) {
            console.warn('Service Worker registration skipped:', err);
        });
    }

    var fgCheckerStarted = false;
    var REMINDER_STORAGE_KEY = 'dailyAzkarRemindersV1';
    var FIRED_STORAGE_KEY = 'dailyAzkarFiredRemindersV1';

    function showForegroundToast(title, body, targetUrl) {
        var existing = document.getElementById('pwaFgToast');
        if (existing) existing.remove();
        var toast = document.createElement('div');
        toast.id = 'pwaFgToast';
        toast.className = 'pwa-fg-toast';
        var info = document.createElement('div');
        info.className = 'pwa-fg-toast-body';
        var tEl = document.createElement('div');
        tEl.className = 'pwa-fg-toast-title';
        tEl.textContent = title;
        var mEl = document.createElement('div');
        mEl.className = 'pwa-fg-toast-msg';
        mEl.textContent = body;
        info.appendChild(tEl);
        info.appendChild(mEl);

        var actions = document.createElement('div');
        actions.className = 'pwa-fg-toast-actions';
        if (targetUrl) {
            var link = document.createElement('a');
            link.className = 'pwa-fg-toast-btn';
            link.href = targetUrl;
            link.textContent = pwaTranslations[getLang()].back === 'Back' ? 'Open' : '↗';
            actions.appendChild(link);
        }
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pwa-fg-toast-close';
        closeBtn.textContent = '✕';
        closeBtn.onclick = function () { toast.remove(); };
        actions.appendChild(closeBtn);

        toast.appendChild(info);
        toast.appendChild(actions);
        document.body.appendChild(toast);
    }

    function parseHhMm(str) {
        if (!str || typeof str !== 'string') return null;
        var p = str.split(':');
        if (p.length < 2) return null;
        var h = parseInt(p[0], 10), m = parseInt(p[1], 10);
        if (isNaN(h) || isNaN(m)) return null;
        return h * 60 + m;
    }

    function getTodayFiredMap(todayKey) {
        try {
            var raw = localStorage.getItem(FIRED_STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && parsed.date === todayKey && parsed.keys) return parsed;
            }
        } catch (e) {}
        return { date: todayKey, keys: {} };
    }

    function checkForegroundReminders() {
        if (document.hidden) return;
        if (window.location.pathname.indexOf('/eid/') !== -1) return;
        var cfg;
        try { cfg = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || 'null'); } catch (e) { cfg = null; }
        if (!cfg || cfg.foregroundEnabled === false) return;

        var now = new Date();
        var nowMin = now.getHours() * 60 + now.getMinutes();
        var todayKey = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
        var fired = getTodayFiredMap(todayKey);
        var changed = false;

        function fireOnce(id, title, body, url) {
            if (fired.keys[id]) return;
            fired.keys[id] = true;
            changed = true;
            showForegroundToast(title, body, url);
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                try { new Notification(title, { body: body, icon: 'icon-192.png' }); } catch (e) {}
            }
        }

        // Fixed Azkar times (1-minute window while app is open)
        var fixedList = [
            { id: 'morning', obj: cfg.morning, title: 'Daily Azkar', body: 'Morning Azkar', url: 'morning.html' },
            { id: 'evening', obj: cfg.evening, title: 'Daily Azkar', body: 'Evening Azkar', url: 'evening.html' },
            { id: 'sleeping', obj: cfg.sleeping, title: 'Daily Azkar', body: 'Sleeping Azkar', url: 'sleeping.html' }
        ];
        if (now.getDay() === 5 && cfg.friday && cfg.friday.enabled) {
            fixedList.push({ id: 'friday', obj: cfg.friday, title: 'Jumuah', body: 'Surah Al-Kahf & Durood', url: 'juma.html' });
        }
        for (var i = 0; i < fixedList.length; i++) {
            var item = fixedList[i];
            if (item.obj && item.obj.enabled) {
                var targetMin = parseHhMm(item.obj.time);
                if (targetMin !== null && nowMin === targetMin) {
                    fireOnce(item.id, item.title, item.body, item.url);
                }
            }
        }

        // Cached / Bhatkal / India prayer foreground reminders
        var sched = null;
        var mId = parseInt(localStorage.getItem('prayerMethodId'), 10);
        if (mId === -101 && window.BHATKAL_SHAFI_DATA && window.BHATKAL_SHAFI_DATA.months) {
            var mObj = window.BHATKAL_SHAFI_DATA.months[String(now.getMonth() + 1)];
            var row = mObj && (mObj[String(now.getDate())] || ((now.getMonth() === 1 && now.getDate() === 29) ? mObj['28'] : null));
            if (row && row.length >= 6) {
                sched = { fajr: parseHhMm(row[0]), dhuhr: parseHhMm(row[2]), asr: parseHhMm(row[3]), maghrib: parseHhMm(row[4]), isha: parseHhMm(row[5]) };
            }
        } else if ((mId === -102 || mId === -103) && window.IndiaPrayerAPI && typeof window.IndiaPrayerAPI.getTimes === 'function') {
            var iLat = parseFloat(localStorage.getItem('savedLat'));
            var iLon = parseFloat(localStorage.getItem('savedLon'));
            var iAsr = parseInt(localStorage.getItem('asrSchool'), 10) === 0 ? 1 : 2;
            if (isFinite(iLat) && isFinite(iLon)) {
                var iRes = window.IndiaPrayerAPI.getTimes({
                    mode: 'formula',
                    date: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
                    lat: iLat,
                    lng: iLon,
                    utcOffset: 5.5,
                    fajrAngle: mId === -103 ? 18.5 : 18.0,
                    ishaAngle: mId === -103 ? null : 18.0,
                    ishaMinutesAfterMaghrib: mId === -103 ? 90 : null,
                    asrFactor: iAsr
                });
                if (iRes && iRes.ok && iRes.times) {
                    var to24m = function (s12) {
                        var mm = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(s12 || '');
                        if (!mm) return null;
                        var h = parseInt(mm[1], 10);
                        var min = parseInt(mm[2], 10);
                        var ap = mm[3].toUpperCase();
                        if (ap === 'PM' && h !== 12) h += 12;
                        if (ap === 'AM' && h === 12) h = 0;
                        return h * 60 + min;
                    };
                    sched = {
                        fajr: to24m(iRes.times.fajr),
                        dhuhr: to24m(iRes.times.dhuhr),
                        asr: to24m(iRes.times.asr),
                        maghrib: to24m(iRes.times.maghrib),
                        isha: to24m(iRes.times.isha)
                    };
                }
            }
        } else {
            try {
                var cS = JSON.parse(localStorage.getItem('cachedShafi') || 'null');
                var cH = JSON.parse(localStorage.getItem('cachedHanafi') || 'null');
                var asrSchool = parseInt(localStorage.getItem('asrSchool'), 10);
                if (cS && cH) {
                    sched = {
                        fajr: parseHhMm(cS.Fajr),
                        dhuhr: parseHhMm(cS.Dhuhr),
                        asr: parseHhMm(asrSchool === 0 ? cS.Asr : cH.Asr),
                        maghrib: parseHhMm(cS.Maghrib),
                        isha: parseHhMm(cS.Isha)
                    };
                }
            } catch (e) {}
        }

        if (sched && cfg.prayers) {
            var pOffsets = {};
            try { pOffsets = JSON.parse(localStorage.getItem('prayerOffsets') || '{}') || {}; } catch (e) {}
            var pKeys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
            for (var j = 0; j < pKeys.length; j++) {
                var pk = pKeys[j];
                var pCfg = cfg.prayers[pk];
                var pMin = sched[pk];
                if (pCfg && pCfg.enabled && typeof pMin === 'number') {
                    var adjMin = (pMin + (pOffsets[pk] || 0) + 1440) % 1440;
                    if (nowMin === adjMin) {
                        fireOnce('p_' + pk, 'Daily Azkar', pk.toUpperCase() + ' Time', 'index.html');
                    }
                    if (pCfg.pre > 0 && nowMin === ((adjMin - pCfg.pre + 1440) % 1440)) {
                        fireOnce('pre_' + pk, 'Daily Azkar', pk.toUpperCase() + ' in ' + pCfg.pre + ' min', 'index.html');
                    }
                    if (cfg.afterSalah && cfg.afterSalah.enabled && nowMin === ((adjMin + 15) % 1440)) {
                        fireOnce('after_' + pk, 'Daily Azkar', 'After Salah Azkar', 'salah.html');
                    }
                }
            }
            if (cfg.ramadan && cfg.ramadan.enabled && typeof sched.fajr === 'number' && typeof sched.maghrib === 'number') {
                if (nowMin === ((sched.fajr - 20 + 1440) % 1440)) fireOnce('ram_suhoor', 'Daily Azkar', 'Suhoor Reminder (20m left)', 'ramadan.html');
                if (nowMin === sched.maghrib) fireOnce('ram_iftar', 'Daily Azkar', 'Iftar Time', 'ramadan.html');
            }
        }

        if (changed) {
            try { localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(fired)); } catch (e) {}
        }
    }

    function startForegroundChecker() {
        if (fgCheckerStarted) return;
        fgCheckerStarted = true;
        setTimeout(checkForegroundReminders, 2000);
        setInterval(checkForegroundReminders, 30000);
    }

    // Apply mode classes immediately before body paint
    applyModeClasses();

    if (window.matchMedia) {
        var mq = window.matchMedia('(display-mode: standalone)');
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', function () {
                applyModeClasses();
                refreshA2HSVisibility();
            });
        }
    }

    window.addEventListener('DOMContentLoaded', function () {
        applyModeClasses();
        updateLanguage(getLang());
        refreshA2HSVisibility();
    });

    window.addEventListener('pageshow', function () {
        applyModeClasses();
        updateLanguage(getLang());
        refreshA2HSVisibility();
    });

    window.addEventListener('load', function () {
        registerServiceWorker();
        updateLanguage(getLang());
        refreshA2HSVisibility();
        startForegroundChecker();
    });

    window.DailyAzkarPWA = {
        isStandalone: isStandalone,
        isIOS: isIOS,
        isIOSSafari: isIOSSafari,
        isDesktopBrowser: isDesktopBrowser,
        goBack: goBack,
        updateLanguage: updateLanguage,
        openInstallModal: openInstallModal,
        closeInstallModal: closeInstallModal,
        refreshA2HSVisibility: refreshA2HSVisibility,
        showForegroundToast: showForegroundToast
    };
})();
