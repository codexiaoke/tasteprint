// Tasteprint 试用页面小调参条模板（仅用于 .tasteprint/preview/，交付时自动不带走）
(() => {
  const DATA = /*__TASTEPRINT_DATA__*/null;
  if (!DATA || DATA.kind !== 'tasteprint-preview-data') return;
  const STORAGE_KEY = 'tasteprint-preview:' + (location.pathname || 'local');
  const LABELS = {
    mode: { light: '浅色', dark: '深色' },
    density: { compact: '紧凑', standard: '标准', comfortable: '宽松' },
    neutral: { cool: '偏冷', neutral: '中性', warm: '偏暖' },
    contrast: { soft: '柔和', standard: '标准', strong: '强烈' },
    motion: { none: '无', restrained: '克制', rich: '丰富' },
    dataState: { normal: '正常', long: '超长内容', empty: '空状态' }
  };

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      // When preview-bar.js is regenerated with updated initial knobs, invalidate stale cached knobs while preserving corner.
      if (DATA.initialSig && parsed._sig !== DATA.initialSig) {
        return parsed.corner === 'bl' || parsed.corner === 'br' ? { corner: parsed.corner } : null;
      }
      return parsed;
    } catch { return null; }
  }

  function saveState(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, _sig: DATA.initialSig || '' })); } catch {}
  }

  let state = { corner: 'br', ...DATA.initial, ...(loadSaved() || {}) };
  if (!DATA.maps.density[state.density]) state.density = DATA.initial.density;
  if (!DATA.maps.radius[String(state.radius)]) state.radius = DATA.initial.radius;
  if (!DATA.maps.motion[state.motion]) state.motion = DATA.initial.motion;
  if (!LABELS.neutral[state.neutral]) state.neutral = DATA.initial.neutral;
  if (!LABELS.contrast[state.contrast]) state.contrast = DATA.initial.contrast;
  if (state.mode !== 'light' && state.mode !== 'dark') state.mode = DATA.initial.mode;
  if (!LABELS.dataState[state.dataState]) state.dataState = 'normal';
  if (state.corner !== 'br' && state.corner !== 'bl') state.corner = 'br';

  const reducedMotionQuery = typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  const appliedKeys = new Set();

  function syncGroup(active, vars) {
    const root = document.documentElement.style;
    for (const [k, v] of Object.entries(vars || {})) {
      if (active) {
        root.setProperty(k, v);
        appliedKeys.add(k);
      } else if (appliedKeys.has(k)) {
        root.removeProperty(k);
        appliedKeys.delete(k);
      }
    }
  }

  function applyDataState(kind) {
    document.documentElement.dataset.tpState = kind;
    for (const el of document.querySelectorAll('[data-tp-when]')) {
      const allowed = el.getAttribute('data-tp-when').split(/\s+/);
      el.hidden = !allowed.includes(kind);
    }
    for (const el of document.querySelectorAll('[data-tp-long]')) {
      if (!Object.hasOwn(el.dataset, 'tpNormal')) el.dataset.tpNormal = el.textContent;
      el.textContent = kind === 'long' ? el.dataset.tpLong : el.dataset.tpNormal;
    }
  }

  function apply() {
    document.documentElement.dataset.theme = state.mode;
    // Only write inline --tp-* overrides when a knob diverges from initial (or reduced-motion forces none),
    // so page-level :root / [data-theme] token extensions and surface overrides are never clobbered on load.
    syncGroup(state.density !== DATA.initial.density, DATA.maps.density[state.density]);
    syncGroup(String(state.radius) !== String(DATA.initial.radius), DATA.maps.radius[String(state.radius)]);
    const reduced = Boolean(reducedMotionQuery && reducedMotionQuery.matches);
    const motionVars = reduced
      ? (DATA.maps.motion.none || DATA.maps.motion[state.motion])
      : DATA.maps.motion[state.motion];
    syncGroup(reduced || state.motion !== DATA.initial.motion, motionVars);
    const paletteChanged = state.neutral !== DATA.initial.neutral || state.contrast !== DATA.initial.contrast;
    const key = state.neutral + '|' + state.contrast + '|' + state.mode;
    syncGroup(paletteChanged, DATA.maps.palette[key] || DATA.maps.palette[DATA.initial.neutral + '|' + DATA.initial.contrast + '|light']);
    applyDataState(state.dataState);
    saveState(state);
    render();
    try {
      window.dispatchEvent(new CustomEvent('tasteprint:change', {
        detail: { state: { ...state }, knobs: knobsPayload() }
      }));
    } catch {}
  }

  function knobsPayload() {
    return {
      density: state.density,
      radius: Number(state.radius),
      neutral: state.neutral,
      accent: state.accent,
      contrast: state.contrast,
      motion: state.motion
    };
  }

  function summaryText() {
    return [
      '我把试用页调成了这组风格：',
      LABELS.mode[state.mode] + '、' + LABELS.density[state.density] + '、圆角 ' + state.radius + '×、' +
        LABELS.neutral[state.neutral] + '灰、对比度' + LABELS.contrast[state.contrast] + '、动效' + LABELS.motion[state.motion] + '。',
      JSON.stringify(knobsPayload())
    ].join('\n');
  }

  let open = false;
  let host = null;
  let shadow = null;
  let fallbackBox = null;
  let toastText = '';

  function setState(patch) {
    state = { ...state, ...patch };
    apply();
  }

  function reset() {
    state = { corner: state.corner, ...DATA.initial };
    apply();
  }

  function copySummary() {
    const text = summaryText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        toastText = '已复制，直接粘贴到对话即可';
        render();
        setTimeout(() => { toastText = ''; render(); }, 2200);
      }).catch(() => showFallback(text));
    } else {
      showFallback(text);
    }
  }

  function showFallback(text) {
    toastText = '请手动复制下方设定';
    render();
    if (fallbackBox) {
      fallbackBox.hidden = false;
      fallbackBox.value = text;
      fallbackBox.focus();
      fallbackBox.select();
    }
  }

  function rowHtml(label, key, options) {
    const btns = options.map(([val, text]) => {
      const active = String(state[key]) === String(val);
      return '<button type="button" data-k="' + key + '" data-v="' + val + '" aria-pressed="' + active + '">' + text + '</button>';
    }).join('');
    return '<div class="row"><span class="lbl">' + label + '</span><div class="grp">' + btns + '</div></div>';
  }

  function render() {
    if (!shadow) return;
    const isDark = state.mode === 'dark';
    const bg = isDark ? '#18181A' : '#FFFFFF';
    const fg = isDark ? '#F1F1F3' : '#18181B';
    const muted = isDark ? '#A1A1AA' : '#52525B';
    const border = isDark ? '#2E2E32' : '#E4E4E7';
    const activeBg = isDark ? '#F4F4F5' : '#18181B';
    const activeFg = isDark ? '#18181B' : '#FFFFFF';
    const radiiOpts = DATA.radii.map(r => [String(r), r + '×']);

    const posCss = state.corner === 'bl' ? 'left:14px;right:auto;' : 'right:14px;left:auto;';
    const swapLabel = state.corner === 'bl' ? '移到右下角' : '移到左下角';

    const swapIcon = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5h12M10 2l4 3-4 3M14 11H2M6 8l-4 3 4 3"/></svg>';

    shadow.innerHTML = '<style>' +
      ':host{position:fixed;' + posCss + 'bottom:14px;z-index:2147483647;font:12px/1.4 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:' + fg + ';}' +
      '*{box-sizing:border-box;font-family:inherit;}' +
      '.dock{display:inline-flex;align-items:center;height:28px;border-radius:999px;border:1px solid ' + border + ';background:' + bg + ';box-shadow:0 4px 16px rgba(0,0,0,.14);opacity:.92;transition:opacity .15s ease;}' +
      '.dock:hover,.dock:focus-within{opacity:1;}' +
      '.pill{display:inline-flex;align-items:center;height:26px;padding:0 10px 0 12px;border:none;border-radius:999px 0 0 999px;background:transparent;color:' + fg + ';cursor:pointer;font-weight:500;font-size:12px;}' +
      '.swap{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:none;border-left:1px solid ' + border + ';border-radius:0 999px 999px 0;background:transparent;color:' + muted + ';cursor:pointer;}' +
      '.swap:hover{color:' + fg + ';}' +
      '.panel{width:336px;background:' + bg + ';border:1px solid ' + border + ';border-radius:10px;padding:12px;box-shadow:0 8px 30px rgba(0,0,0,.22);}' +
      '.head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:10px;font-weight:600;font-size:12.5px;}' +
      '.head-acts{display:inline-flex;align-items:center;gap:4px;}' +
      '.close{border:none;background:transparent;color:' + muted + ';cursor:pointer;padding:2px 6px;border-radius:4px;font-size:11.5px;}' +
      '.close:hover{color:' + fg + ';}' +
      '.row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;}' +
      '.lbl{color:' + muted + ';white-space:nowrap;font-size:11.5px;}' +
      '.grp{display:flex;gap:3px;flex-wrap:nowrap;justify-content:flex-end;}' +
      'button[data-k]{height:24px;padding:0 6px;border-radius:5px;border:1px solid ' + border + ';background:transparent;color:' + fg + ';cursor:pointer;font-size:11.5px;white-space:nowrap;}' +
      'button[aria-pressed="true"]{background:' + activeBg + ';color:' + activeFg + ';border-color:' + activeBg + ';}' +
      '.foot{display:flex;gap:6px;margin-top:10px;padding-top:9px;border-top:1px solid ' + border + ';}' +
      '.act{flex:1;height:28px;border-radius:6px;border:1px solid ' + border + ';background:transparent;color:' + fg + ';cursor:pointer;font-weight:500;font-size:12px;}' +
      '.act.pri{background:' + activeBg + ';color:' + activeFg + ';border-color:' + activeBg + ';}' +
      '.toast{margin-top:6px;font-size:11.5px;color:' + muted + ';}' +
      'textarea{width:100%;margin-top:6px;height:66px;font-size:11px;border:1px solid ' + border + ';border-radius:5px;padding:5px;background:transparent;color:' + fg + ';resize:none;}' +
      '</style>' +
      (open ? (
        '<div class="panel" role="dialog" aria-label="Tasteprint 样式调参">' +
          '<div class="head"><span>调样式</span><span class="head-acts"><button type="button" class="close" data-act="swap" title="' + swapLabel + '">' + (state.corner === 'bl' ? '移到右侧' : '移到左侧') + '</button><button type="button" class="close" data-act="toggle">收起</button></span></div>' +
          rowHtml('主题', 'mode', [['light', '浅色'], ['dark', '深色']]) +
          rowHtml('疏密', 'density', [['compact', '紧凑'], ['standard', '标准'], ['comfortable', '宽松']]) +
          rowHtml('圆角', 'radius', radiiOpts) +
          rowHtml('灰阶', 'neutral', [['cool', '偏冷'], ['neutral', '中性'], ['warm', '偏暖']]) +
          rowHtml('对比', 'contrast', [['soft', '柔和'], ['standard', '标准'], ['strong', '强烈']]) +
          rowHtml('动效', 'motion', [['none', '无'], ['restrained', '克制'], ['rich', '丰富']]) +
          rowHtml('数据', 'dataState', [['normal', '正常'], ['long', '超长'], ['empty', '空态']]) +
          '<div class="foot">' +
            '<button type="button" class="act pri" data-act="copy">复制设定</button>' +
            '<button type="button" class="act" data-act="reset">还原</button>' +
          '</div>' +
          (toastText ? '<div class="toast">' + toastText + '</div>' : '') +
          '<textarea hidden readonly aria-label="设定摘要"></textarea>' +
        '</div>'
      ) : '<div class="dock"><button type="button" class="pill" data-act="toggle">调样式</button><button type="button" class="swap" data-act="swap" aria-label="' + swapLabel + '" title="' + swapLabel + '">' + swapIcon + '</button></div>');

    fallbackBox = shadow.querySelector('textarea');
    shadow.querySelectorAll('button[data-k]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.k;
        const v = k === 'radius' ? Number(btn.dataset.v) : btn.dataset.v;
        setState({ [k]: v });
      });
    });
    shadow.querySelectorAll('button[data-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.act === 'toggle') { open = !open; toastText = ''; render(); }
        else if (btn.dataset.act === 'swap') setState({ corner: state.corner === 'bl' ? 'br' : 'bl' });
        else if (btn.dataset.act === 'copy') copySummary();
        else if (btn.dataset.act === 'reset') reset();
      });
    });
  }

  function mount() {
    if (host) return;
    host = document.createElement('div');
    host.setAttribute('data-tasteprint-preview-bar', '');
    shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener('change', apply);
    }
    apply();
  }

  window.__tasteprintPreview = {
    getState: () => ({ ...state, knobs: knobsPayload() }),
    setState,
    reset,
    summary: summaryText,
    destroy: () => { if (host) { host.remove(); host = null; shadow = null; } }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
