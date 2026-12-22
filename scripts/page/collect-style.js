// Tasteprint page collector. Inject the whole file as one expression into the page;
// it returns a JSON-serializable snapshot. Read-only: it never touches the DOM,
// storage or network, and it records no text content, only counts and styles.
(() => {
  const LIMIT = 8000;
  const TOP = 40;
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colorCache = new Map();
  const styleCache = new Map();
  const bgCache = new Map();
  const WHITE = [255, 255, 255, 1];

  const style = el => {
    if (!styleCache.has(el)) styleCache.set(el, getComputedStyle(el));
    return styleCache.get(el);
  };

  function rgba(value) {
    if (!value || value === 'transparent' || value === 'none') return [0, 0, 0, 0];
    if (colorCache.has(value)) return colorCache.get(value);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000000';
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    const result = [data[0], data[1], data[2], data[3] / 255];
    colorCache.set(value, result);
    return result;
  }

  const over = (top, bottom) => top[3] >= 1 ? top
    : [0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
  const hex = c => '#' + c.slice(0, 3)
    .map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

  function rootBackground() {
    const scheme = style(document.documentElement).colorScheme || '';
    return /dark/.test(scheme) && !/light/.test(scheme) ? [18, 18, 18, 1] : WHITE;
  }

  function background(el) {
    if (!el) return rootBackground();
    if (bgCache.has(el)) return bgCache.get(el);
    const own = rgba(style(el).backgroundColor);
    const result = own[3] > 0 ? over(own, background(el.parentElement)) : background(el.parentElement);
    bgCache.set(el, result);
    return result;
  }

  const px = value => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
  };
  const ms = value => Math.max(0, ...String(value).split(',').map(part => {
    const n = parseFloat(part);
    if (!Number.isFinite(n)) return 0;
    return Math.round(part.trim().endsWith('ms') ? n : n * 1000);
  }));
  const radiusOf = (cs, rect) => {
    const raw = cs.borderTopLeftRadius;
    return raw.endsWith('%')
      ? Math.round(parseFloat(raw) * Math.min(rect.width, rect.height) / 100)
      : px(raw);
  };
  const borders = cs => ['Top', 'Right', 'Bottom', 'Left'].map(side => ({
    width: cs['border' + side + 'Style'] === 'none' ? 0 : px(cs['border' + side + 'Width']),
    color: rgba(cs['border' + side + 'Color'])
  })).map(b => (b.color[3] === 0 ? { ...b, width: 0 } : b));

  function tally(map, key, make) {
    const entry = map.get(key) ?? make();
    entry.count += 1;
    map.set(key, entry);
    return entry;
  }
  const top = (map, weight = e => e.count) => [...map.values()]
    .sort((a, b) => weight(b) - weight(a)).slice(0, TOP);

  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE']);
  const TEXT_INPUT = new Set(['text', 'search', 'email', 'password', 'url', 'tel', 'number',
    'date', 'time', 'datetime-local', 'month', 'week']);
  const BUTTON_INPUT = new Set(['button', 'submit', 'reset']);
  const INTERACTIVE = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], '
    + '[role="option"], [aria-current]:not([aria-current="false"]), [aria-selected="true"]';
  const LANDMARKS = new Set(['ASIDE', 'NAV', 'MAIN', 'HEADER', 'FOOTER']);

  function controlKind(el) {
    const tag = el.tagName;
    const role = el.getAttribute('role');
    if (tag === 'INPUT') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (TEXT_INPUT.has(type)) return 'input';
      if (BUTTON_INPUT.has(type)) return 'button';
      return null;
    }
    if (tag === 'SELECT' || role === 'combobox') return 'select';
    if (tag === 'TEXTAREA') return 'textarea';
    if (tag === 'BUTTON' || role === 'button') return 'button';
    return null;
  }

  const text = new Map();
  const controls = new Map();
  const surfaces = new Map();
  const separators = new Map();
  const transitions = new Map();
  const spacing = new Map();
  const fonts = new Map();
  const regions = [];
  const elements = document.body ? [document.body, ...document.body.querySelectorAll('*')] : [];
  let visited = 0;

  for (const el of elements) {
    if (visited >= LIMIT) break;
    if (el.hasAttribute && el.hasAttribute('data-tasteprint-preview-bar')) continue;
    if (SKIP.has(el.tagName) || (el.closest('svg') && el.tagName.toLowerCase() !== 'svg')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const cs = style(el);
    if (cs.visibility !== 'visible' || cs.opacity === '0') continue;
    visited += 1;

    const bg = background(el);
    const bgHex = hex(bg);
    const own = rgba(cs.backgroundColor);
    const parentBg = background(el.parentElement);
    const edge = borders(cs);
    const sides = edge.filter(b => b.width >= 1);
    const shadow = cs.boxShadow !== 'none';
    const kind = controlKind(el);

    if (regions.length < 16 && (LANDMARKS.has(el.tagName) || el.getAttribute('role') === 'complementary')
      && rect.width >= 80 && rect.height >= 40) {
      regions.push({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || null,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        widthRatio: Math.round(rect.width / Math.max(1, innerWidth) * 100) / 100
      });
    }

    let chars = 0;
    let cjk = false;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;
      const value = node.textContent.replace(/\s+/g, '');
      chars += value.length;
      if (/[\u3400-\u9FFF]/.test(value)) cjk = true;
    }
    if (chars > 0) {
      const size = px(cs.fontSize);
      const weight = Number(cs.fontWeight) || 400;
      const lineHeight = cs.lineHeight === 'normal' ? null : px(cs.lineHeight);
      const color = hex(over(rgba(cs.color), bg));
      const heading = /^H[1-6]$/.test(el.tagName) || el.getAttribute('role') === 'heading';
      const tracking = cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing);
      const link = el.closest(INTERACTIVE) !== null;
      const code = el.closest('pre, code, kbd, samp') !== null;
      const key = [size, weight, lineHeight, color, bgHex, heading, cjk, tracking, link, code].join('|');
      const entry = tally(text, key, () => ({
        size, weight, lineHeight, color, background: bgHex, heading, cjk, tracking, link, code,
        chars: 0, count: 0
      }));
      entry.chars += chars;
      const family = cs.fontFamily;
      tally(fonts, family, () => ({ family, chars: 0, count: 0 })).chars += chars;
    }

    if (kind) {
      const border = sides.length === 4 ? edge[0] : null;
      const entry = {
        kind,
        height: Math.round(rect.height),
        radius: radiusOf(cs, rect),
        background: bgHex,
        backgroundAlpha: Math.round(own[3] * 100) / 100,
        borderWidth: border ? border.width : 0,
        borderColor: border ? hex(over(border.color, parentBg)) : null,
        color: hex(over(rgba(cs.color), bg)),
        hasText: el.textContent.trim().length > 0,
        shadow
      };
      const key = Object.values(entry).join('|');
      tally(controls, key, () => ({ ...entry, count: 0 }));
    } else if (rect.width >= 48 && rect.height >= 24) {
      const filled = own[3] > 0 && hex(over(own, parentBg)) !== hex(parentBg);
      const boxed = sides.length === 4;
      if (filled || boxed || shadow) {
        const entry = {
          tag: el.tagName.toLowerCase(),
          role: el.getAttribute('role'),
          radius: radiusOf(cs, rect),
          background: filled ? bgHex : null,
          borderColor: boxed ? hex(over(edge[0].color, parentBg)) : null,
          shadow,
          large: rect.height >= innerHeight * 0.5
        };
        const key = Object.values(entry).join('|');
        tally(surfaces, key, () => ({ ...entry, count: 0 }));
      }
    }

    if (sides.length > 0 && sides.length < 4) {
      const color = hex(over(sides[0].color, parentBg));
      const width = sides[0].width;
      tally(separators, color + '|' + width, () => ({ color, width, count: 0 }));
    }

    const duration = ms(cs.transitionDuration);
    if (duration > 0) tally(transitions, duration, () => ({ ms: duration, count: 0 }));

    for (const value of [cs.rowGap, cs.columnGap, cs.paddingTop, cs.paddingRight,
      cs.paddingBottom, cs.paddingLeft]) {
      const n = Math.round(px(value));
      if (n > 0 && n <= 64) tally(spacing, n, () => ({ px: n, count: 0 }));
    }
  }

  return {
    kind: 'tasteprint-snapshot',
    version: 1,
    url: location.origin + location.pathname,
    viewport: { width: innerWidth, height: innerHeight },
    prefersDark: matchMedia('(prefers-color-scheme: dark)').matches,
    canvas: hex(background(document.body)),
    fonts: top(fonts, e => e.chars).slice(0, 5),
    text: top(text, e => e.chars),
    controls: top(controls),
    surfaces: top(surfaces),
    separators: top(separators),
    transitions: top(transitions),
    spacing: top(spacing),
    regions,
    counts: { visited, truncated: visited >= LIMIT }
  };
})()
