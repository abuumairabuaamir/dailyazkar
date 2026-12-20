(function () {
    const STORAGE_KEY = 'themeMode';
    const PALETTE_KEY = 'themePalette';
    const GLOBAL_SCALE_KEY = 'globalFontScale';
    const SUPPORTED_MODES = ['dark', 'light', 'system'];
    const SUPPORTED_PALETTES = [
        'royal_emerald',
        'deep_forest',
        'midnight_navy',
        'burgundy_gold',
        'charcoal_emerald',
        'sandstone_olive'
    ];
    const THEME_META_COLORS = {
        royal_emerald: { dark: '#09221B', light: '#FAF7F0' },
        deep_forest: { dark: '#071B12', light: '#FDFBF5' },
        midnight_navy: { dark: '#0B1324', light: '#F7F8FC' },
        burgundy_gold: { dark: '#1F0B11', light: '#FCF7F6' },
        charcoal_emerald: { dark: '#141718', light: '#F6F7F7' },
        sandstone_olive: { dark: '#1C1913', light: '#FAF6ED' }
    };
    const SCALE_DEFAULT = 1.0;
    const SCALE_MIN = 0.80;
    const SCALE_MAX = 1.35;
    const listeners = [];

    function normalizeMode(val) {
        if (!val || typeof val !== 'string') return null;
        const clean = val.trim().toLowerCase();
        return SUPPORTED_MODES.indexOf(clean) >= 0 ? clean : null;
    }

    function normalizePalette(val) {
        if (!val || typeof val !== 'string') return null;
        const clean = val.trim().toLowerCase();
        return SUPPORTED_PALETTES.indexOf(clean) >= 0 ? clean : null;
    }

    function normalizeScale(val) {
        const num = parseFloat(val);
        if (isNaN(num) || !isFinite(num)) return null;
        const clamped = Math.max(SCALE_MIN, Math.min(SCALE_MAX, num));
        return Math.round(clamped * 100) / 100;
    }

    function getMode() {
        let mode = normalizeMode(localStorage.getItem(STORAGE_KEY));
        if (!mode && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.getThemeMode === 'function') {
            try {
                mode = normalizeMode(window.DailyAzkarBridge.getThemeMode());
                if (mode) localStorage.setItem(STORAGE_KEY, mode);
            } catch (e) {}
        }
        return mode || 'dark';
    }

    function getPalette() {
        let pal = normalizePalette(localStorage.getItem(PALETTE_KEY));
        if (!pal && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.getThemePalette === 'function') {
            try {
                pal = normalizePalette(window.DailyAzkarBridge.getThemePalette());
                if (pal) localStorage.setItem(PALETTE_KEY, pal);
            } catch (e) {}
        }
        return pal || 'royal_emerald';
    }

    function getFontScale() {
        let sc = normalizeScale(localStorage.getItem(GLOBAL_SCALE_KEY));
        if (!sc && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.getGlobalFontScale === 'function') {
            try {
                sc = normalizeScale(window.DailyAzkarBridge.getGlobalFontScale());
                if (sc) localStorage.setItem(GLOBAL_SCALE_KEY, String(sc));
            } catch (e) {}
        }
        return sc || SCALE_DEFAULT;
    }

    function resolveTheme(mode) {
        const m = normalizeMode(mode) || getMode();
        if (m === 'light') return 'light';
        if (m === 'dark') return 'dark';
        if (window.DailyAzkarBridge && typeof window.DailyAzkarBridge.getResolvedTheme === 'function') {
            try {
                const nativeRes = window.DailyAzkarBridge.getResolvedTheme();
                if (nativeRes === 'light' || nativeRes === 'dark') return nativeRes;
            } catch (e) {}
        }
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    }

    function applyThemeDom(mode, forcedResolved, palette) {
        const m = normalizeMode(mode) || getMode();
        const p = normalizePalette(palette) || getPalette();
        const resolved = (forcedResolved === 'light' || forcedResolved === 'dark')
            ? forcedResolved
            : resolveTheme(m);

        document.documentElement.setAttribute('data-theme', resolved);
        document.documentElement.setAttribute('data-theme-mode', m);
        document.documentElement.setAttribute('data-theme-id', p);

        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            const pair = THEME_META_COLORS[p] || THEME_META_COLORS.royal_emerald;
            meta.setAttribute('content', resolved === 'light' ? pair.light : pair.dark);
        }

        for (let i = 0; i < listeners.length; i++) {
            try { listeners[i](m, resolved, p, getFontScale()); } catch (e) {}
        }
        return resolved;
    }

    function scaleInlineFontNodes(rootNode) {
        if (!rootNode || !rootNode.querySelectorAll) return;
        const nodes = rootNode.querySelectorAll('[style*="font-size"]');
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (!el || !el.style) continue;
            // Preserve Azkar Arabic Typography isolation & image/icon elements
            if (el.id === 'azkarFontPreview' || el.closest && el.closest('#globalFontPreviewBox')) continue;
            if (el.classList && (el.classList.contains('arabic') || el.classList.contains('arabic-clean'))) {
                if (el.closest && el.closest('.card') && window.AzkarTypography) continue;
            }
            const curFs = el.style.fontSize;
            if (!curFs || curFs.indexOf('--global-font-scale') >= 0) continue;
            const pxMatch = /^(\d+(?:\.\d+)?)px$/i.exec(curFs.trim());
            if (pxMatch) {
                el.setAttribute('data-base-fs', pxMatch[1]);
                el.style.fontSize = 'calc(' + pxMatch[1] + 'px * var(--global-font-scale, 1))';
            }
        }
    }

    function applyFontScaleDom(scale) {
        const s = normalizeScale(scale) || getFontScale();
        const root = document.documentElement;
        root.style.setProperty('--global-font-scale', String(s));
        root.setAttribute('data-font-scale', String(Math.round(s * 100)));
        if (document.body) {
            scaleInlineFontNodes(document.body);
        }
        for (let i = 0; i < listeners.length; i++) {
            try { listeners[i](getMode(), resolveTheme(getMode()), getPalette(), s); } catch (e) {}
        }
        return s;
    }

    function setFontScale(scale, skipBridge) {
        const clean = normalizeScale(scale) || SCALE_DEFAULT;
        try { localStorage.setItem(GLOBAL_SCALE_KEY, String(clean)); } catch (e) {}
        if (!skipBridge && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.setGlobalFontScale === 'function') {
            try { window.DailyAzkarBridge.setGlobalFontScale(clean); } catch (e) {}
        }
        return applyFontScaleDom(clean);
    }

    function setMode(mode, skipBridge) {
        const clean = normalizeMode(mode) || 'dark';
        try { localStorage.setItem(STORAGE_KEY, clean); } catch (e) {}
        let forced = null;
        if (!skipBridge && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.setThemeMode === 'function') {
            try {
                const res = window.DailyAzkarBridge.setThemeMode(clean);
                if (res === 'light' || res === 'dark') forced = res;
            } catch (e) {}
        }
        return applyThemeDom(clean, forced, getPalette());
    }

    function setPalette(palette, skipBridge) {
        const clean = normalizePalette(palette) || 'royal_emerald';
        try { localStorage.setItem(PALETTE_KEY, clean); } catch (e) {}
        if (!skipBridge && window.DailyAzkarBridge && typeof window.DailyAzkarBridge.setThemePalette === 'function') {
            try { window.DailyAzkarBridge.setThemePalette(clean); } catch (e) {}
        }
        return applyThemeDom(getMode(), null, clean);
    }

    function toggle() {
        const curResolved = resolveTheme(getMode());
        const nextMode = (curResolved === 'light') ? 'dark' : 'light';
        return setMode(nextMode, false);
    }

    window.__applyNativeTheme = function (mode, resolved, palette) {
        const cleanMode = normalizeMode(mode);
        const cleanPal = normalizePalette(palette);
        if (cleanPal) {
            try { localStorage.setItem(PALETTE_KEY, cleanPal); } catch (e) {}
        }
        if (cleanMode) {
            try { localStorage.setItem(STORAGE_KEY, cleanMode); } catch (e) {}
            applyThemeDom(cleanMode, resolved, cleanPal || getPalette());
        } else if (cleanPal) {
            applyThemeDom(getMode(), resolved, cleanPal);
        }
    };

    window.__applyGlobalFontScale = function (scale) {
        const clean = normalizeScale(scale);
        if (clean) {
            try { localStorage.setItem(GLOBAL_SCALE_KEY, String(clean)); } catch (e) {}
            applyFontScaleDom(clean);
        }
    };

    window.DailyTheme = {
        getMode: getMode,
        getPalette: getPalette,
        getResolved: function () { return resolveTheme(getMode()); },
        getFontScale: getFontScale,
        setMode: setMode,
        setPalette: setPalette,
        setFontScale: setFontScale,
        applyScaleOnNode: scaleInlineFontNodes,
        apply: function () {
            applyFontScaleDom(getFontScale());
            return applyThemeDom(getMode(), null, getPalette());
        },
        toggle: toggle,
        onChange: function (cb) {
            if (typeof cb === 'function') listeners.push(cb);
        }
    };

    applyThemeDom(getMode(), null, getPalette());
    applyFontScaleDom(getFontScale());

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            scaleInlineFontNodes(document.body);
        });
    } else if (document.body) {
        scaleInlineFontNodes(document.body);
    }

    if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onSysChange = function () {
            if (getMode() === 'system') applyThemeDom('system', null, getPalette());
        };
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', onSysChange);
        } else if (typeof mq.addListener === 'function') {
            mq.addListener(onSysChange);
        }
    }
})();
