(function () {
    const FONT_KEY = 'azkarArabicFont';
    const SIZE_KEY = 'azkarArabicSize';
    const DEFAULT_FONT = 'amiri';
    const DEFAULT_SIZE = 23;
    const MIN_SIZE = 18;
    const MAX_SIZE = 38;

    const FONT_MAP = {
        amiri: {
            family: "'Amiri', serif",
            lineHeight: '1.9'
        },
        uthman: {
            family: "'AzkarUthman', 'Amiri', serif",
            lineHeight: '2.05'
        },
        scheherazade: {
            family: "'AzkarScheherazade', 'Amiri', serif",
            lineHeight: '2.1'
        },
        noto_naskh: {
            family: "'AzkarNotoNaskh', 'Amiri', serif",
            lineHeight: '1.98'
        }
    };

    const styleEl = document.createElement('style');
    styleEl.id = 'azkar-typography-style';
    styleEl.textContent = [
        "@font-face { font-family: 'AzkarUthman'; src: url('fonts/arabi_quran.ttf'); }",
        "@font-face { font-family: 'AzkarScheherazade'; src: url('fonts/scheherazade_new.ttf'); }",
        "@font-face { font-family: 'AzkarNotoNaskh'; src: url('fonts/noto_naskh_arabic.ttf'); }",
        ".card .arabic {",
        "  font-family: var(--azkar-ar-font, 'Amiri', serif) !important;",
        "  font-size: var(--azkar-ar-size, 23px) !important;",
        "  line-height: var(--azkar-ar-line-height, 1.9) !important;",
        "  font-weight: normal !important;",
        "  overflow-wrap: break-word;",
        "  word-wrap: break-word;",
        "}",
        ".card .arabic-clean {",
        "  font-family: var(--azkar-ar-font, 'Amiri', serif) !important;",
        "  font-size: var(--azkar-ar-clean-size, 25px) !important;",
        "  line-height: var(--azkar-ar-line-height, 1.9) !important;",
        "  font-weight: normal !important;",
        "  overflow-wrap: break-word;",
        "}",
        ".card .arabic.arabic-tasbeeh {",
        "  font-size: var(--azkar-ar-tasbeeh-size, 38px) !important;",
        "  line-height: 1.75 !important;",
        "}",
        "#azkarFontPreview {",
        "  font-family: var(--azkar-ar-font, 'Amiri', serif) !important;",
        "  font-size: var(--azkar-ar-size, 23px) !important;",
        "  line-height: var(--azkar-ar-line-height, 1.9) !important;",
        "  font-weight: normal !important;",
        "  direction: rtl;",
        "}"
    ].join('\n');
    (document.head || document.documentElement).appendChild(styleEl);

    function normalizeFont(f) {
        if (!f || typeof f !== 'string') return null;
        const c = f.trim().toLowerCase();
        return FONT_MAP[c] ? c : null;
    }

    function normalizeSize(s) {
        const n = parseInt(s, 10);
        if (isNaN(n)) return null;
        return Math.max(MIN_SIZE, Math.min(MAX_SIZE, n));
    }

    function readFromBridge() {
        if (window.DailyAzkarBridge && typeof window.DailyAzkarBridge.getAzkarTypographyJson === 'function') {
            try {
                return JSON.parse(window.DailyAzkarBridge.getAzkarTypographyJson());
            } catch (e) {}
        }
        return null;
    }

    function getFont() {
        let f = normalizeFont(localStorage.getItem(FONT_KEY));
        if (!f) {
            const b = readFromBridge();
            f = normalizeFont(b && b.font);
            if (f) try { localStorage.setItem(FONT_KEY, f); } catch (e) {}
        }
        return f || DEFAULT_FONT;
    }

    function getSize() {
        let s = normalizeSize(localStorage.getItem(SIZE_KEY));
        if (!s) {
            const b = readFromBridge();
            s = normalizeSize(b && b.size);
            if (s) try { localStorage.setItem(SIZE_KEY, String(s)); } catch (e) {}
        }
        return s || DEFAULT_SIZE;
    }

    function applyDom(fontKey, sizePx) {
        const f = normalizeFont(fontKey) || getFont();
        const s = normalizeSize(sizePx) || getSize();
        const spec = FONT_MAP[f] || FONT_MAP[DEFAULT_FONT];
        const root = document.documentElement;
        root.style.setProperty('--azkar-ar-font', spec.family);
        root.style.setProperty('--azkar-ar-line-height', spec.lineHeight);
        root.style.setProperty('--azkar-ar-size', s + 'px');
        root.style.setProperty('--azkar-ar-clean-size', (s + 2) + 'px');
        root.style.setProperty('--azkar-ar-tasbeeh-size', Math.round(s * 1.65) + 'px');
        return { font: f, size: s };
    }

    function setSettings(fontKey, sizePx, skipBridge) {
        const f = normalizeFont(fontKey) || getFont();
        const s = normalizeSize(sizePx) || getSize();
        try {
            localStorage.setItem(FONT_KEY, f);
            localStorage.setItem(SIZE_KEY, String(s));
        } catch (e) {}
        if (!skipBridge && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.setAzkarTypography === 'function') {
            try { window.DailyAzkarBridge.setAzkarTypography(f, s); } catch (e) {}
        }
        return applyDom(f, s);
    }

    function resetDefaults() {
        return setSettings(DEFAULT_FONT, DEFAULT_SIZE, false);
    }

    window.__applyAzkarTypography = function (fontKey, sizePx) {
        return setSettings(fontKey, sizePx, true);
    };

    window.AzkarTypography = {
        getFont: getFont,
        getSize: getSize,
        setFont: function (f) { return setSettings(f, getSize(), false); },
        setSize: function (s) { return setSettings(getFont(), s, false); },
        setSettings: setSettings,
        reset: resetDefaults,
        DEFAULT_FONT: DEFAULT_FONT,
        DEFAULT_SIZE: DEFAULT_SIZE,
        MIN_SIZE: MIN_SIZE,
        MAX_SIZE: MAX_SIZE
    };

    applyDom(getFont(), getSize());
})();
