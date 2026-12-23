// Tasteprint page auditor (self-contained browser expression).
// Read-only: evaluates rendered styles, layout, contrast, controls, CJK typography, and focus.
// Exposes window.__tasteprintHighlight = { show(issues), clear() } for optional visual evidence.
(() => {
  const LIMIT = 4000;
  const OVERLAP_LIMIT = 350;
  const requestedRoot = window.__tasteprintAuditRoot;
  let auditRoot = document.body;
  if (typeof requestedRoot === 'string') {
    try { auditRoot = document.querySelector(requestedRoot) || document.body; } catch {}
  } else if (requestedRoot?.nodeType === 1) {
    auditRoot = requestedRoot;
  }
  const scoped = auditRoot !== document.body;
  const activeEl = !scoped || auditRoot.contains(document.activeElement) ? document.activeElement : null;
  function auditElements(selector) {
    const elements = [...auditRoot.querySelectorAll(selector)];
    if (scoped && auditRoot.matches(selector)) elements.unshift(auditRoot);
    return elements;
  }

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
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const res = [d[0], d[1], d[2], d[3] / 255];
    colorCache.set(value, res);
    return res;
  }

  const over = (top, bottom) => top[3] >= 1 ? top
    : [0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
  const linear = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const luminance = c => 0.2126 * linear(c[0] / 255) + 0.7152 * linear(c[1] / 255) + 0.0722 * linear(c[2] / 255);
  const contrast = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const hex = c => '#' + c.slice(0, 3)
    .map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

  function rootBackground() {
    const scheme = style(document.documentElement).colorScheme || '';
    // Only trust actual CSS color-scheme, not data-theme, because browsers paint transparent roots white unless color-scheme: dark is set.
    if (/dark/.test(scheme) && !/light/.test(scheme)) return [18, 18, 18, 1];
    return WHITE;
  }

  function background(el) {
    if (!el) return rootBackground();
    if (bgCache.has(el)) return bgCache.get(el);
    const own = rgba(style(el).backgroundColor);
    const res = own[3] > 0 ? over(own, background(el.parentElement)) : background(el.parentElement);
    bgCache.set(el, res);
    return res;
  }

  function surfaceContrast(node, outerBg) {
    const s = style(node);
    const hasShadow = s.boxShadow !== 'none';
    const bTop = parseFloat(s.borderTopWidth) || 0;
    const bBot = parseFloat(s.borderBottomWidth) || 0;
    const bTopCol = bTop > 0 && s.borderTopStyle !== 'none' ? over(rgba(s.borderTopColor), outerBg) : null;
    const bBotCol = bBot > 0 && s.borderBottomStyle !== 'none' ? over(rgba(s.borderBottomColor), outerBg) : null;
    const ownFill = rgba(s.backgroundColor);
    const fillCol = ownFill[3] > 0 ? over(ownFill, outerBg) : null;
    const cr = Math.max(
      bTopCol ? contrast(bTopCol, outerBg) : 1,
      bBotCol ? contrast(bBotCol, outerBg) : 1,
      fillCol ? contrast(fillCol, outerBg) : 1
    );
    return { cr, hasShadow };
  }

  function selectorOf(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return '#' + el.id;
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.')
      : '';
    return cls ? `${tag}.${cls}` : tag;
  }

  function clipRect(r, bounds) {
    const left = Math.max(r.left, bounds.left);
    const right = Math.min(r.right, bounds.right);
    const top = Math.max(r.top, bounds.top);
    const bottom = Math.min(r.bottom, bounds.bottom);
    const width = right - left;
    const height = bottom - top;
    return width > 1 && height > 1 ? { left, right, top, bottom, width, height } : null;
  }

  function clipToOverflowAncestors(rawRect, el) {
    let rect = {
      left: rawRect.left, right: rawRect.right, top: rawRect.top,
      bottom: rawRect.bottom, width: rawRect.width, height: rawRect.height
    };
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const c = style(cur);
      const clipX = c.overflowX === 'hidden' || c.overflowX === 'clip' || c.overflowX === 'auto' || c.overflowX === 'scroll';
      const clipY = c.overflowY === 'hidden' || c.overflowY === 'clip' || c.overflowY === 'auto' || c.overflowY === 'scroll';
      if (clipX || clipY) {
        const cr = cur.getBoundingClientRect();
        const box = {
          left: clipX ? cr.left : -1e9,
          right: clipX ? cr.right : 1e9,
          top: clipY ? cr.top : -1e9,
          bottom: clipY ? cr.bottom : 1e9
        };
        rect = clipRect(rect, box);
        if (!rect) return null;
      }
      cur = cur.parentElement;
    }
    return rect;
  }

  function boxOf(rect) {
    return {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    };
  }

  function inFloatingLayer(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const role = cur.getAttribute('role');
      if (cur.tagName === 'DIALOG' || cur.hasAttribute('popover') ||
        role === 'dialog' || role === 'menu' || role === 'listbox' || role === 'tooltip') {
        return cur;
      }
      const cs = style(cur);
      if ((cs.position === 'fixed' || cs.position === 'absolute') && (parseInt(cs.zIndex, 10) || 0) >= 10) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function isDisabled(el) {
    return Boolean(el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('[aria-disabled="true"], fieldset:disabled'));
  }

  function isRendered(el) {
    if (!el || el.nodeType !== 1) return false;
    const cs = style(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function accessibleName(el) {
    const label = el.getAttribute('aria-label');
    if (label && label.trim()) return label.trim();
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
      if (text) return text;
    }
    if (el.getAttribute('title')?.trim()) return el.getAttribute('title').trim();
    const img = el.querySelector('img[alt]');
    if (img && img.getAttribute('alt').trim()) return img.getAttribute('alt').trim();
    const svgTitle = el.querySelector('svg title');
    if (svgTitle && svgTitle.textContent.trim()) return svgTitle.textContent.trim();
    return el.textContent.trim();
  }

  const issues = [];
  const push = issue => issues.push(issue);

  // 1. Horizontal scroll check on the viewport or the requested container.
  const viewport = scoped ? auditRoot : document.documentElement;
  if (viewport.scrollWidth > viewport.clientWidth + 1) {
    push({
      rule: 'check:horizontal-scroll',
      severity: 'blocking',
      selector: scoped ? selectorOf(auditRoot) : 'html',
      message: `${scoped ? '容器' : '页面'}出现横向滚动（内容宽 ${viewport.scrollWidth}px，${scoped ? '容器' : '窗口'}宽 ${viewport.clientWidth}px）`,
      fix: '检查超宽块或固定宽度元素，允许文本列收缩（min-width: 0）或改用自适应布局',
      box: scoped ? boxOf(auditRoot.getBoundingClientRect())
        : { x: 0, y: 0, width: viewport.clientWidth, height: Math.min(viewport.clientHeight, 60) }
    });
  }

  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE']);
  const NATIVE_POPUP_INPUTS = new Set(['date', 'time', 'datetime-local', 'month', 'week', 'color']);
  const NATIVE_STYLE_INPUTS = new Set(['checkbox', 'radio', 'range']);
  const INTERACTIVE_ROLES = new Set(['button', 'link', 'tab', 'menuitem', 'option', 'switch', 'checkbox', 'radio', 'combobox']);

  // Dedicated full-DOM native control pass so controls inside closed <dialog> or collapsed panels cannot slip through.
  if (auditRoot) {
    for (const el of auditElements('select, input, datalist, progress, meter')) {
      if (el.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) continue;
      const isHiddenProxy = el.getAttribute('tabindex') === '-1' && el.getAttribute('aria-hidden') === 'true';
      if (isHiddenProxy || el.hidden) continue;
      const tag = el.tagName;
      if (tag === 'DATALIST') {
        push({
          rule: 'check:native-control',
          severity: 'rough',
          selector: selectorOf(el),
          message: '禁止使用原生 <datalist> 联想菜单（会弹出随系统变化的默认下拉列表）',
          fix: '改用项目自定义样式的联想浮层组件（保留键盘上下选择与 ARIA 语义）',
          box: null
        });
        continue;
      }
      const cs = style(el);
      const inClosedDialog = Boolean(el.closest('dialog:not([open])'));
      const sel = selectorOf(el);
      const rect = el.getBoundingClientRect();
      const box = rect.width > 0 && rect.height > 0 ? boxOf(rect) : null;

      if (tag === 'PROGRESS' || tag === 'METER') {
        const app = cs.appearance || cs.webkitAppearance || 'auto';
        if (app !== 'none') {
          push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: sel,
            message: `控件 <${tag.toLowerCase()}> 仍使用随系统变化的浏览器默认外观（appearance: ${app}${inClosedDialog ? '，位于未打开弹窗内' : ''}）`,
            fix: '设置 appearance: none 并自绘轨道与填充，或改用项目样式的语义进度条',
            box
          });
        }
        continue;
      }

      const type = tag === 'SELECT' ? 'select' : (el.getAttribute('type') || 'text').toLowerCase();
      if (type === 'hidden') continue;
      const ownHidden = cs.display === 'none' || cs.visibility === 'hidden';
      const srOnlyFile = type === 'file' && !inClosedDialog && (ownHidden || (rect.width <= 2 && rect.height <= 2));
      if (srOnlyFile) continue;

      if (tag === 'SELECT' || NATIVE_POPUP_INPUTS.has(type) || type === 'file') {
        push({
          rule: 'check:native-control',
          severity: 'rough',
          selector: sel,
          message: `禁止直接使用浏览器原生 ${type} 控件（会弹出随系统变化的原生菜单或日历${inClosedDialog ? '，位于未打开弹窗内' : ''}）`,
          fix: '改用项目自定义样式的浮层/日历/按钮控件（保留键盘与 ARIA 语义），仅提交用的原生代理控件需设 tabindex="-1" aria-hidden="true" 并隐藏',
          box
        });
      } else if (type === 'number') {
        push({
          rule: 'check:native-control',
          severity: 'rough',
          selector: sel,
          message: `禁止直接使用原生 <input type="number"> 控件（会显示随系统变化的微调箭头${inClosedDialog ? '，位于未打开弹窗内' : ''}）`,
          fix: '改用 type="text" 搭配 inputmode="decimal"（或 numeric），需要步进时使用项目样式的自绘加减按钮',
          box
        });
      } else if (NATIVE_STYLE_INPUTS.has(type)) {
        const app = cs.appearance || cs.webkitAppearance || 'auto';
        if (app !== 'none') {
          push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: sel,
            message: `表单控件 ${type} 仍使用随系统变化的浏览器默认外观（appearance: ${app}${inClosedDialog ? '，位于未打开弹窗内' : ''}）`,
            fix: '设置 appearance: none 并统一使用项目控件样式，保留原生语义与键盘行为',
            box
          });
        }
      }
    }

    // Native browser validation bubble check: <form> with constraints but without novalidate.
    for (const form of auditElements('form:not([novalidate])')) {
      if (form.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) continue;
      if (!form.querySelector('[required], [pattern], [min], [max], [minlength], [maxlength], input[type="email"], input[type="url"], input[type="number"]')) continue;
      const rect = form.getBoundingClientRect();
      push({
        rule: 'check:native-control',
        severity: 'rough',
        selector: selectorOf(form),
        message: '表单未设置 novalidate，校验失败时会弹出随系统变化的浏览器默认提示气泡',
        fix: '给 <form> 添加 novalidate，并在字段下方用项目样式提示错误',
        box: rect.width > 0 && rect.height > 0 ? boxOf(rect) : null
      });
    }

    // Modal <dialog> stacked over <dialog>, or misused as a picker/calendar.
    const openDialogs = auditElements('dialog[open]')
      .filter(d => !d.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]'));
    if (openDialogs.length > 1) {
      const top = openDialogs[openDialogs.length - 1];
      const rect = top.getBoundingClientRect();
      push({
        rule: 'check:native-control',
        severity: 'rough',
        selector: selectorOf(top),
        message: `同时打开了 ${openDialogs.length} 层模态弹窗（弹窗叠弹窗）`,
        fix: '日期、筛选与操作菜单应改为锚定在触发控件旁的 popover 浮层',
        box: rect.width > 0 && rect.height > 0 ? boxOf(rect) : null
      });
    }
    // Open popover / floating picker bounds, dialog footer overlap, and calendar cell proportion checks.
    const openModalContainers = [
      ...openDialogs,
      ...auditElements('[role="dialog"][aria-modal="true"]')
        .filter(d => !d.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]') && isRendered(d))
    ];
    const popoverSet = new Set();
    for (const pop of auditElements('[popover]:popover-open, [role="listbox"], [role="menu"], [data-placement], [role="dialog"]:not([aria-modal="true"])')) {
      if (pop.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) continue;
      if (!isRendered(pop)) continue;
      const isNativePop = pop.matches('[popover]:popover-open');
      if (!isNativePop) {
        const pcs = style(pop);
        if (pcs.position !== 'fixed' && pcs.position !== 'absolute') continue;
      }
      const pr = pop.getBoundingClientRect();
      if (!isNativePop && (pr.width >= innerWidth * 0.7 || pr.height >= innerHeight * 0.8)) continue;
      popoverSet.add(pop);
    }
    for (const pop of popoverSet) {
      const pr = pop.getBoundingClientRect();
      const edges = [
        ['顶边', pr.top],
        ['底边', innerHeight - pr.bottom],
        ['左边', pr.left],
        ['右边', innerWidth - pr.right]
      ].sort((a, b) => a[1] - b[1]);
      if (edges[0][1] < 8) {
        push({
          rule: 'check:overlap',
          severity: 'rough',
          selector: selectorOf(pop),
          message: `展开的浮层贴边或超出可视窗口（距${edges[0][0]} ${Math.round(edges[0][1])}px），容易被裁切`,
          fix: '距视口边缘余量不足时提前翻到触发控件另一侧，保留至少 16px 边缘余量',
          box: boxOf(pr)
        });
      }
      for (const dlg of openModalContainers) {
        if (dlg === pop || pop.contains(dlg)) continue;
        const footer = dlg.querySelector('footer, [class*="footer"], .actions');
        if (!footer || footer.contains(pop) || pop.contains(footer) || !isRendered(footer)) continue;
        const fr = footer.getBoundingClientRect();
        const xo = Math.min(pr.right, fr.right) - Math.max(pr.left, fr.left);
        const yo = Math.min(pr.bottom, fr.bottom) - Math.max(pr.top, fr.top);
        if (xo > 8 && yo > 8) {
          push({
            rule: 'check:overlap',
            severity: 'rough',
            selector: `${selectorOf(pop)} 与 ${selectorOf(footer)}`,
            message: '展开的浮层遮挡了弹窗底部操作栏',
            fix: '弹窗下半区的下拉或日历浮层在下方空间不足时应自动翻到触发控件上方',
            box: boxOf(pr)
          });
        }
      }
      const dayButtons = [...pop.querySelectorAll('button')]
        .filter(b => /^\d{1,2}$/.test((b.textContent || '').trim()) && isRendered(b));
      if (dayButtons.length >= 28) {
        const sampleBtn = dayButtons[Math.floor(dayButtons.length / 2)];
        const br = sampleBtn.getBoundingClientRect();
        if (br.width > 0 && br.height > 0 && br.width / br.height > 1.45) {
          push({
            rule: 'check:target-size',
            severity: 'rough',
            selector: selectorOf(pop),
            message: `日历面板被拉成宽扁条（日期格 ${Math.round(br.width)}×${Math.round(br.height)}px，宽高比 ${(br.width / br.height).toFixed(2)}）`,
            fix: '日历应保持紧凑宽度（约 260–292px）和接近正方的 7 列日期格，不要按输入框 100% 宽度拉伸',
            box: boxOf(pr)
          });
        }
      }
    }
    // Nested double focus ring & active focus-ring contrast check on active element (evaluated after stylesheet scan).
    if (activeEl && activeEl !== document.body && activeEl !== document.documentElement &&
      !activeEl.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) {
      const aCs = style(activeEl);
      const aHasOutline = aCs.outlineStyle !== 'none' && (parseFloat(aCs.outlineWidth) || 0) >= 1;
      if (aHasOutline) {
        const aParentBg = background(activeEl.parentElement || activeEl);
        const aRingCol = over(rgba(aCs.outlineColor), aParentBg);
        const aRingAlpha = rgba(aCs.outlineColor)[3];
        if (aRingAlpha >= 0.5) {
          const ringCr = contrast(aRingCol, aParentBg);
          if (ringCr < 2.95) {
            push({
              rule: 'check:control-contrast',
              severity: 'rough',
              selector: selectorOf(activeEl),
              message: `当前焦点环颜色 ${hex(aRingCol)} 与背景 ${hex(aParentBg)} 对比度仅 ${round(ringCr)}:1（至少 3:1）`,
              fix: '改用深浅两套均满足 3:1 对比度的焦点环变量（如 var(--<前缀>-focus-ring)），不要直接拿低对比强调色当焦点环',
              box: boxOf(activeEl.getBoundingClientRect())
            });
          }
        }
      }
    }
    const PICKER_DIALOG_RE = /(?:picker|calendar|date|select|dropdown|日历|日期|下拉)/i;
    for (const dlg of auditElements('dialog')) {
      if (dlg.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) continue;
      const hint = `${dlg.id || ''} ${typeof dlg.className === 'string' ? dlg.className : ''} ${dlg.getAttribute('aria-label') || ''}`;
      if (!PICKER_DIALOG_RE.test(hint)) continue;
      const rect = dlg.getBoundingClientRect();
      push({
        rule: 'check:native-control',
        severity: 'rough',
        selector: selectorOf(dlg),
        message: '使用居中模态 <dialog> 充当日期或下拉选择器，容易与表单弹窗叠层',
        fix: '改用锚定在触发控件旁的 popover 浮层（可参考 baseline/samples/controls.js）',
        box: rect.width > 0 && rect.height > 0 ? boxOf(rect) : null
      });
    }
  }

  const CJK_FALLBACK_RE = /PingFang|Microsoft YaHei|Hiragino|Noto Sans CJK|Source Han|Heiti|SimHei|system-ui|-apple-system/i;
  const all = auditRoot ? [auditRoot, ...auditRoot.querySelectorAll('*')] : [];
  let visited = 0;
  let hasCjk = false;
  let cjkMissingFallback = null;
  const overlapItems = [];

  for (const el of all) {
    if (visited >= LIMIT) break;
    if (el.hasAttribute && (el.hasAttribute('data-tasteprint-preview-bar') || el.hasAttribute('data-tasteprint-audit-overlay'))) {
      continue;
    }
    if (el.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) continue;
    if (SKIP.has(el.tagName) || (el.closest('svg') && el.tagName.toLowerCase() !== 'svg')) continue;
    const cs = style(el);
    if (cs.display === 'none' || cs.visibility !== 'visible' || cs.opacity === '0') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    visited += 1;

    const bg = background(el);
    const parentBg = background(el.parentElement);
    const sel = selectorOf(el);
    const tag = el.tagName;
    const role = el.getAttribute('role');
    const isHiddenProxy = el.getAttribute('tabindex') === '-1' && el.getAttribute('aria-hidden') === 'true';
    const isInteractive = !isHiddenProxy && (
      tag === 'BUTTON' || (tag === 'A' && el.hasAttribute('href')) ||
      tag === 'SELECT' || tag === 'TEXTAREA' ||
      (tag === 'INPUT' && (el.getAttribute('type') || 'text').toLowerCase() !== 'hidden') ||
      INTERACTIVE_ROLES.has(role)
    );

    // Collect direct text nodes (clipped to overflow ancestors so ellipsis/line-clamp don't false-overlap).
    let directText = '';
    const textRects = [];
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;
      const t = node.textContent.trim();
      if (!t) continue;
      directText += (directText ? ' ' : '') + t;
      if (!isHiddenProxy && overlapItems.length < OVERLAP_LIMIT) {
        try {
          const range = document.createRange();
          range.selectNodeContents(node);
          const r = range.getBoundingClientRect();
          if (r.width > 1 && r.height > 1) {
            const clipped = clipToOverflowAncestors(r, el);
            if (clipped) textRects.push(clipped);
          }
        } catch {}
      }
    }

    if (directText) {
      const cjkHere = /[\u3400-\u9FFF]/.test(directText);
      if (cjkHere) {
        hasCjk = true;
        if (!cjkMissingFallback) {
          const fam = cs.fontFamily || '';
          if (!CJK_FALLBACK_RE.test(fam)) {
            cjkMissingFallback = { sel, family: fam, box: boxOf(rect) };
          }
        }
      }

      // 2. Text contrast (WCAG AA), ignoring explicitly aria-hidden single punctuation dividers (e.g. "/").
      const isDecorativeSep = el.getAttribute('aria-hidden') === 'true' && /^[/|·•›>—–-]+$/.test(directText);
      if (!isDisabled(el) && !isDecorativeSep) {
        const fg = over(rgba(cs.color), bg);
        const fontSize = parseFloat(cs.fontSize) || 14;
        const fontWeight = Number(cs.fontWeight) || 400;
        const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        const minRatio = isLarge ? 3.0 : 4.5;
        const cr = contrast(fg, bg);
        if (cr < minRatio) {
          push({
            rule: 'check:text-contrast',
            severity: cr < 3.0 ? 'blocking' : 'rough',
            selector: sel,
            message: `文字对比度不足：${round(cr)}:1（需要至少 ${minRatio}:1，前景 ${hex(fg)}，底色 ${hex(bg)}）`,
            fix: '改用主题里的 --tp-text 或 --tp-text-muted 语义角色，或加深/提亮文字颜色',
            box: boxOf(rect)
          });
        }
      }

      // 3. CJK negative letter-spacing.
      const ls = parseFloat(cs.letterSpacing);
      if (cjkHere && Number.isFinite(ls) && ls < -0.05) {
        push({
          rule: 'check:cjk-negative-tracking',
          severity: 'rough',
          selector: sel,
          message: `含汉字文本使用了负字距（${round(ls, 2)}px），容易挤在一起`,
          fix: '中文保持 letter-spacing: normal，只对纯英文标题收紧字距',
          box: boxOf(rect)
        });
      }

      // 4. Text overflow & clipping.
      const ox = cs.overflowX;
      const oy = cs.overflowY;
      const isScrollable = ox === 'auto' || ox === 'scroll';
      if (!isScrollable && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
        if (cs.textOverflow === 'ellipsis' && ox === 'hidden') {
          const hasFullTextHint = Boolean(el.getAttribute('title') || el.getAttribute('aria-label') ||
            el.closest('[title], [aria-label]'));
          if (!hasFullTextHint) {
            push({
              rule: 'check:text-clipping',
              severity: 'detail',
              selector: sel,
              message: `文字被省略截断（内容宽 ${el.scrollWidth}px > 容器 ${el.clientWidth}px）且缺少查看全文的提示`,
              fix: '关键名称改为换行，或在保留省略时补充 title / 展开查看全文入口',
              box: boxOf(rect)
            });
          }
        } else {
          push({
            rule: 'check:text-overflow',
            severity: 'blocking',
            selector: sel,
            message: `文字溢出容器（内容宽 ${el.scrollWidth}px > 容器 ${el.clientWidth}px）`,
            fix: '给容器加 min-width: 0、overflow-wrap: anywhere 或放宽列宽',
            box: boxOf(rect)
          });
        }
      } else if (oy === 'hidden' && cs.webkitLineClamp && cs.webkitLineClamp !== 'none' &&
        el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 2) {
        const hasHint = Boolean(el.getAttribute('title') || el.getAttribute('aria-label'));
        if (!hasHint) {
          push({
            rule: 'check:text-clipping',
            severity: 'detail',
            selector: sel,
            message: `多行文字被截断（内容高 ${el.scrollHeight}px > 容器 ${el.clientHeight}px）且无全文入口`,
            fix: '允许完整展示，或提供展开/提示查看全文',
            box: boxOf(rect)
          });
        }
      }
    }

    // 5. Native unstyled form controls are checked in the dedicated full-DOM pass above (covering closed <dialog> too).

    // 6. Control contrast (strict 3:1 for outline-dependent checkables/switches; relaxed for restrained inputs).
    if (isInteractive && !isDisabled(el)) {
      const inputType = tag === 'INPUT' ? (el.getAttribute('type') || 'text').toLowerCase() : '';
      const isCheckable = inputType === 'checkbox' || inputType === 'radio' ||
        role === 'checkbox' || role === 'radio' || role === 'switch';
      const ownSurface = surfaceContrast(el, parentBg);
      let bestCr = ownSurface.cr;
      let hasShadow = ownSurface.hasShadow;

      if (isCheckable && bestCr < 3.0) {
        // Accessible button[role="switch"] wrappers often hold a painted child track element.
        for (const child of el.children) {
          const cRect = child.getBoundingClientRect();
          if (cRect.width <= 0 || cRect.height <= 0) continue;
          const cSurface = surfaceContrast(child, parentBg);
          if (cSurface.cr > bestCr) bestCr = cSurface.cr;
        }
      }
      if (isCheckable && bestCr < 3.0) {
        push({
          rule: 'check:control-contrast',
          severity: 'rough',
          selector: sel,
          message: `复选框/开关轮廓与背景对比度仅 ${round(bestCr)}:1（需达到 3:1）`,
          fix: '加深边框或未选中底色，确保与相邻表面对比度达到 3:1',
          box: boxOf(rect)
        });
      } else if ((tag === 'INPUT' && !isCheckable) || tag === 'TEXTAREA' || tag === 'SELECT') {
        const parent = el.parentElement;
        if (!hasShadow && bestCr < 1.3 && parent && parent !== document.body && parent !== document.documentElement) {
          const pRect = parent.getBoundingClientRect();
          const isTightWrapper = pRect.height <= Math.max(rect.height * 3, rect.height + 120) &&
            !parent.querySelector('h1, h2, h3, h4, main, nav, article, section');
          if (isTightWrapper) {
            const pSurface = surfaceContrast(parent, background(parent.parentElement));
            bestCr = Math.max(bestCr, pSurface.cr);
            hasShadow = hasShadow || pSurface.hasShadow;
          }
        }
        const isFilledHeadingEdit = (tag === 'TEXTAREA' || tag === 'INPUT') && Boolean((el.value || '').trim());
        if (!hasShadow && !isFilledHeadingEdit && bestCr < 1.3) {
          push({
            rule: 'check:control-contrast',
            severity: 'rough',
            selector: sel,
            message: `输入框边界几乎看不清（对比度仅 ${round(bestCr)}:1）`,
            fix: '给输入框（或其外层输入盒）加上 --tp-border 边框或 --tp-fill 微弱底色',
            box: boxOf(rect)
          });
        }
      }
    }

    // 7. Target size (>= 24x24px) & accessible name for icon-only buttons.
    if (isInteractive) {
      const inputType = tag === 'INPUT' ? (el.getAttribute('type') || 'text').toLowerCase() : '';
      const isCheckable = inputType === 'checkbox' || inputType === 'radio';
      const labelWrap = isCheckable ? el.closest('label') : null;
      const hitRect = labelWrap ? labelWrap.getBoundingClientRect() : rect;
      const isInlineProseLink = tag === 'A' && cs.display === 'inline' && Boolean(el.closest('p, li'));
      if (!isInlineProseLink && (hitRect.width < 23.5 || hitRect.height < 23.5)) {
        push({
          rule: 'check:target-size',
          severity: 'rough',
          selector: sel,
          message: `可点击区域过小：${Math.round(hitRect.width)}×${Math.round(hitRect.height)}px（至少 24×24px）`,
          fix: '加大控件尺寸或通过内边距扩大热区至至少 24×24px',
          box: boxOf(hitRect)
        });
      }

      if ((tag === 'BUTTON' || (tag === 'A' && el.hasAttribute('href')) || role === 'button') &&
        !accessibleName(el)) {
        push({
          rule: 'check:icon-name',
          severity: 'blocking',
          selector: sel,
          message: '纯图标按钮或链接缺少可访问名称（aria-label / title 为空）',
          fix: '补充描述动作的 aria-label（如“清空搜索”“切换深浅色”）',
          box: boxOf(rect)
        });
      }
    }

    // Track elements for overlap check (clip controls to overflow scroll containers too).
    if (overlapItems.length < OVERLAP_LIMIT) {
      const floatHost = inFloatingLayer(el);
      if (isInteractive) {
        const clipped = clipToOverflowAncestors(rect, el);
        if (clipped) overlapItems.push({ el, sel, kind: 'control', rect: clipped, floatHost });
      } else if (textRects.length) {
        for (const tr of textRects) {
          overlapItems.push({ el, sel, kind: 'text', rect: tr, floatHost });
        }
      }
    }
  }

  // 8. Element overlap check (text-vs-control, control-vs-control, excluding intentional search padding).
  const seenOverlap = new Set();
  for (let i = 0; i < overlapItems.length; i++) {
    const a = overlapItems[i];
    for (let j = i + 1; j < overlapItems.length; j++) {
      const b = overlapItems[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.floatHost !== b.floatHost) continue; // Active dialog/menu intentionally overlays background.
      const xOverlap = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
      const yOverlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
      if (xOverlap < 4 || yOverlap < 4) continue;
      const area = xOverlap * yOverlap;
      const minArea = Math.min(a.rect.width * a.rect.height, b.rect.width * b.rect.height);
      if (minArea <= 0 || area / minArea < 0.15) continue;
      // Ignore clear/icon button sitting strictly inside a sibling input's reserved horizontal padding.
      const inputSide = a.el.tagName === 'INPUT' ? a : (b.el.tagName === 'INPUT' ? b : null);
      const btnSide = a.el.tagName === 'BUTTON' ? a : (b.el.tagName === 'BUTTON' ? b : null);
      if (inputSide && btnSide && inputSide.el.parentElement === btnSide.el.parentElement) {
        const ics = style(inputSide.el);
        const padRight = parseFloat(ics.paddingRight) || 0;
        const padLeft = parseFloat(ics.paddingLeft) || 0;
        if (btnSide.rect.left >= inputSide.rect.right - padRight - 2 ||
          btnSide.rect.right <= inputSide.rect.left + padLeft + 2) {
          continue;
        }
      }
      const key = `${a.sel}|${b.sel}`;
      if (seenOverlap.has(key)) continue;
      seenOverlap.add(key);
      push({
        rule: 'check:overlap',
        severity: 'blocking',
        selector: `${a.sel} 与 ${b.sel}`,
        message: `元素发生重叠（重叠区域约 ${Math.round(xOverlap)}×${Math.round(yOverlap)}px）`,
        fix: '检查定位、负边距或行尾操作预留空间，避免遮挡文字与控件',
        box: boxOf(a.rect)
      });
    }
  }

  // 9. CJK font-family fallback check on actual rendered Chinese text elements.
  if (hasCjk && cjkMissingFallback) {
    push({
      rule: 'check:font-family',
      severity: 'detail',
      selector: cjkMissingFallback.sel,
      message: `页面含中文，但中文文本字体栈缺少常见中文字体回退（当前：${cjkMissingFallback.family}）`,
      fix: '在字体栈中显式列出系统字体、PingFang SC 与 Microsoft YaHei',
      box: cjkMissingFallback.box
    });
  }

  // 10. Focus outline suppression & :active press-state presence check in accessible stylesheets.
  let hasStyleRules = false;
  let hasActiveRule = false;
  const focusWithinHosts = new Set();
  const visibleFocusBases = new Set();
  const focusCheckQueue = [];
  const checkedFocusColors = new Set();
  const rootStyle = style(scoped ? auditRoot : document.documentElement);
  const canvasBg = background(auditRoot);
  function extractColorToken(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const varMatch = /var\(\s*--[\w-]+\s*(?:,\s*[^)]+)?\)/.exec(raw);
    if (varMatch) return varMatch[0];
    const fnMatch = /(?:rgba?|hsla?|oklch)\([^)]+\)/i.exec(raw);
    if (fnMatch) return fnMatch[0];
    const hexMatch = /#[0-9a-f]{3,8}\b/i.exec(raw);
    if (hexMatch) return hexMatch[0];
    return raw.trim();
  }
  function resolveCssColorExpr(raw) {
    const token = extractColorToken(raw);
    if (!token) return null;
    let expr = token;
    for (let depth = 0; depth < 4; depth++) {
      const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)$/.exec(expr);
      if (!m) break;
      const resolved = (rootStyle.getPropertyValue(m[1]) || '').trim();
      expr = resolved || (m[2] || '').trim();
    }
    if (!expr || /^(?:none|auto|solid|dashed|dotted|double|\d|\.)/i.test(expr) ||
      /currentcolor|transparent|inherit|initial|unset|invert/i.test(expr)) return null;
    const c = rgba(expr);
    return c[3] >= 0.5 ? c : null;
  }
  function hasVisibleFocusStyle(st) {
    const hasOutline = Boolean(st.outline && st.outline !== 'none' && st.outline !== '0' && st.outline !== '0px' && st.outlineStyle !== 'none');
    const hasShadow = Boolean(st.boxShadow && st.boxShadow !== 'none');
    const hasBorder = Boolean(st.borderColor || (st.border && st.border !== 'none'));
    return hasOutline || hasShadow || hasBorder;
  }
  function checkFocusColor(rawColor, selector) {
    const col = resolveCssColorExpr(rawColor);
    if (!col) return;
    const comp = over(col, canvasBg);
    const key = hex(comp);
    if (checkedFocusColors.has(key)) return;
    const cr = contrast(comp, canvasBg);
    if (cr < 2.95) {
      checkedFocusColors.add(key);
      push({
        rule: 'check:control-contrast',
        severity: 'rough',
        selector,
        message: `焦点环颜色 ${key} 与当前画布 ${hex(canvasBg)} 对比度仅 ${round(cr)}:1（至少 3:1）`,
        fix: '焦点环统一使用深浅两套均满足 3:1 对比度的焦点变量（var(--<前缀>-focus-ring)），不要拿低对比强调色替代',
        box: null
      });
    }
  }
  // Commas in :is(), :where() and attribute values belong to the same selector.
  function splitSelectors(text) {
    if (!text.includes(',')) return [text];
    const parts = [];
    let start = 0, depth = 0, quote = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '\\') { i++; continue; }
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === ',' && depth === 0) {
        parts.push(text.slice(start, i));
        start = i + 1;
      }
    }
    parts.push(text.slice(start));
    return parts;
  }
  const focusVisible = /:focus-visible(?![-\w])/;
  function focusBase(selector, pseudo) {
    return selector.replace(pseudo, '').trim().replace(/\s+/g, ' ');
  }
  function matchesAuditRoot(selector) {
    const base = selector.replace(/:(?:focus-visible|focus-within|focus|hover|active)(?![-\w])/g, '').trim();
    if (!auditRoot || !base) return true;
    try {
      return auditRoot.matches(base) || Boolean(auditRoot.querySelector(base));
    } catch {
      // An unsupported selector is not evidence that the rule is unused.
      return true;
    }
  }
  function scanRuleList(rules) {
    for (const rule of rules) {
      if (rule.type === 1) {
        hasStyleRules = true;
        const selText = rule.selectorText || '';
        if (!/:(?:active|focus)/.test(selText)) continue;
        for (const part of splitSelectors(selText)) {
          const trimmed = part.trim();
          if (scoped && !matchesAuditRoot(trimmed)) continue;
          if (/:active\b/.test(trimmed)) hasActiveRule = true;
          const fw = /^(.+?):focus-within\b/.exec(trimmed);
          if (fw && hasVisibleFocusStyle(rule.style)) {
            focusWithinHosts.add(fw[1].trim());
            const fwColor = rule.style.outlineColor || rule.style.outline || rule.style.borderColor || rule.style.border;
            if (fwColor) checkFocusColor(fwColor, trimmed);
          }
          if (/:focus(?:-visible)?(?![-\w])/.test(trimmed)) {
            const st = rule.style;
            if (focusVisible.test(trimmed) && hasVisibleFocusStyle(st)) {
              visibleFocusBases.add(focusBase(trimmed, focusVisible));
            }
            const noOutline = st.outline === 'none' || st.outline === '0' || st.outline === '0px' || st.outlineStyle === 'none';
            const hasReplacement = Boolean(st.boxShadow && st.boxShadow !== 'none') || Boolean(st.borderColor);
            if (noOutline && !hasReplacement) {
              focusCheckQueue.push({ selText: trimmed });
            } else if (!noOutline) {
              const rawColor = st.outlineColor || st.outline;
              if (rawColor) checkFocusColor(rawColor, trimmed);
            }
          }
        }
      } else if (rule.cssRules && rule.cssRules.length) {
        scanRuleList(rule.cssRules);
      }
    }
  }
  try {
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      scanRuleList(rules);
    }
  } catch {}
  for (const { selText } of focusCheckQueue) {
    if (!focusVisible.test(selText) && visibleFocusBases.has(focusBase(selText, /:focus(?![-\w])/))) continue;
    if (!scoped && !matchesAuditRoot(selText)) continue;
    // Allow inner inputs/buttons inside a composite wrapper (e.g. `.search input:focus`) to hide native outline
    // when the parent wrapper explicitly paints a visible `:focus-within` focus ring.
    const delegatedToWrapper = [...focusWithinHosts].some(host =>
      selText.startsWith(host + ' ') || selText.startsWith(host + '>') || selText.startsWith(host + ' >')
    );
    if (delegatedToWrapper) continue;
    push({
      rule: 'check:visible-focus',
      severity: 'blocking',
      selector: selText,
      message: `焦点规则 ${selText} 移除了 outline 且未提供替代焦点环`,
      fix: '保留可见焦点环，建议使用 outline: 2px solid var(--tp-focus-ring)',
      box: null
    });
  }
  // Runtime nested double focus ring check on active child inside a tight :focus-within composite input wrapper.
  if (auditRoot) {
    const isCompositeChild = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'BUTTON' || activeEl.getAttribute('role') === 'button');
    if (isCompositeChild && !activeEl.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')) {
      const aCs = style(activeEl);
      const aHasOutline = aCs.outlineStyle !== 'none' && (parseFloat(aCs.outlineWidth) || 0) >= 1;
      const wrap = activeEl.parentElement;
      if (aHasOutline && activeEl !== auditRoot && wrap && wrap !== document.body && wrap !== document.documentElement) {
        const ar = activeEl.getBoundingClientRect();
        const wr = wrap.getBoundingClientRect();
        const wCs = style(wrap);
        const isTightWrap = wr.height > 0 && wr.height <= ar.height + 24 &&
          Boolean(wrap.querySelector('input, textarea'));
        let wrapMatchesFw = false;
        for (const host of focusWithinHosts) {
          try { if (wrap.matches(host)) { wrapMatchesFw = true; break; } } catch {}
        }
        const wHasFocusVisual = wrapMatchesFw ||
          (wCs.outlineStyle !== 'none' && (parseFloat(wCs.outlineWidth) || 0) >= 1) ||
          (wCs.boxShadow && wCs.boxShadow !== 'none');
        if (isTightWrap && wHasFocusVisual) {
          push({
            rule: 'check:visible-focus',
            severity: 'rough',
            selector: `${selectorOf(wrap)} > ${selectorOf(activeEl)}`,
            message: '组合输入框内外两层同时绘制了焦点环（套娃焦点框）',
            fix: '焦点环统一画在外层 :focus-within 上；内层输入框设 outline: none，内部子按钮（如清空）聚焦改用柔和底色高亮而非第二圈外框',
            box: boxOf(wr)
          });
        }
      }
    }
  }
  const enabledButtons = auditRoot
    ? auditElements('button:not(:disabled), [role="button"]:not([aria-disabled="true"])')
      .filter(b => !b.closest('[data-tasteprint-preview-bar], [data-tasteprint-audit-overlay]')).length
    : 0;
  if (hasStyleRules && enabledButtons >= 2 && !hasActiveRule) {
    push({
      rule: 'check:state-color',
      severity: 'rough',
      selector: 'stylesheet',
      message: '页面样式表缺少 :active 按压态规则，按钮点击没有即时按压反馈',
      fix: '为按钮与可点击项补充 :active 底色变化与轻微按压缩放（var(--tp-press-scale)）',
      box: null
    });
  }

  // Optional numbered red overlay for visual evidence screenshots (cleanly removable).
  window.__tasteprintHighlight = {
    clear() {
      document.querySelectorAll('[data-tasteprint-audit-overlay]').forEach(n => n.remove());
    },
    show(list) {
      this.clear();
      const wrap = document.createElement('div');
      wrap.setAttribute('data-tasteprint-audit-overlay', '');
      wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
      (list || []).forEach((item, idx) => {
        if (!item.box) return;
        const box = document.createElement('div');
        box.style.cssText = `position:fixed;left:${item.box.x}px;top:${item.box.y}px;width:${Math.max(item.box.width, 16)}px;height:${Math.max(item.box.height, 16)}px;border:2px solid #D92D20;border-radius:3px;box-sizing:border-box;`;
        const tag = document.createElement('span');
        tag.textContent = String(idx + 1);
        tag.style.cssText = 'position:absolute;left:-2px;top:-18px;background:#D92D20;color:#FFF;font:600 11px/16px system-ui,sans-serif;padding:0 5px;border-radius:3px;';
        box.appendChild(tag);
        wrap.appendChild(box);
      });
      document.body.appendChild(wrap);
    }
  };

  return {
    kind: 'tasteprint-audit',
    version: 1,
    ...(scoped ? { scope: typeof requestedRoot === 'string' ? requestedRoot : selectorOf(auditRoot) } : {}),
    url: location.origin + location.pathname,
    viewport: { width: innerWidth, height: innerHeight },
    theme: document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    counts: { visited, truncated: visited >= LIMIT, rawIssues: issues.length },
    issues
  };
})()
