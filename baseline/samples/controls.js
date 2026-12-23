const root = document.documentElement;
document.querySelector('.theme').onclick = () => {
  const theme = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset.theme = theme === 'light' ? 'dark' : 'light';
};

function bindPopup(button) {
  const panel = button.nextElementSibling;
  panel.id = button.id + '-popup';
  button.setAttribute('popovertarget', panel.id);
  button.setAttribute('aria-controls', panel.id);
  button.ariaExpanded = 'false';
  panel.onbeforetoggle = event => {
    const opening = event.newState === 'open';
    button.ariaExpanded = String(opening);
    if (!opening) {
      delete panel.dataset.placement;
      return;
    }
    requestAnimationFrame(() => {
      const rect = button.getBoundingClientRect();
      const panelH = panel.offsetHeight || 260;
      const below = innerHeight - rect.bottom;
      panel.dataset.placement = (below < panelH + 28 && rect.top > below) ? 'top' : 'bottom';
    });
  };
  return panel;
}

function commit(button, panel, value) {
  panel.hidePopover();
  button.focus();
  if (button.value === value) return;
  button.value = value;
  button.dispatchEvent(new Event('input', { bubbles: true }));
  button.dispatchEvent(new Event('change', { bubbles: true }));
}

function selectControl(button, initial) {
  const list = bindPopup(button);
  button.role = 'combobox';
  button.ariaHasPopup = 'listbox';
  list.role = 'listbox';
  list.ariaLabel = button.ariaLabel || button.labels[0].textContent;
  button.innerHTML = '<span class="line"></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  const options = [...list.children];
  const values = options.map(option => option.dataset.value ?? option.textContent);
  options.forEach((option, index) => {
    option.role = 'option';
    option.id = list.id + '-' + index;
    const label = document.createElement('span');
    label.className = 'line';
    label.append(...option.childNodes);
    option.append(label);
    option.insertAdjacentHTML('beforeend', '<svg class="check" aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>');
    option.onclick = () => choose(index);
  });

  // 浏览时保留已选项，确认后再更新按钮和表单。
  let active;
  function highlight(index) {
    active = Math.max(0, Math.min(index, options.length - 1));
    options.forEach((option, i) => option.classList.toggle('active', i === active));
    button.setAttribute('aria-activedescendant', options[active].id);
    if (list.matches(':popover-open')) options[active].scrollIntoView({ block: 'nearest' });
  }
  function display(index) {
    options.forEach((option, i) => { option.ariaSelected = String(i === index); });
    button.firstElementChild.replaceWith(options[index].firstElementChild.cloneNode(true));
  }
  function choose(index) {
    display(index);
    commit(button, list, values[index]);
  }
  function setValue(value) {
    button.value = value;
    display(values.indexOf(value));
  }
  setValue(initial);
  list.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') highlight(values.indexOf(button.value));
    else button.removeAttribute('aria-activedescendant');
  });
  button.onkeydown = event => {
    if (event.ctrlKey || event.metaKey || event.isComposing) return;
    const { key } = event;
    const open = list.matches(':popover-open');
    if (open && ['Enter', ' ', 'Tab'].includes(key)) {
      if (key !== 'Tab') event.preventDefault();
      choose(active);
      return;
    }
    const arrows = key === 'ArrowDown' || key === 'ArrowUp';
    if (!arrows && key !== 'Home' && key !== 'End' && key.length !== 1) return;
    if (key === ' ') return;
    event.preventDefault();
    if (!open) button.click();
    if (arrows) {
      if (open) highlight(active + (key === 'ArrowDown' ? 1 : -1));
    } else if (key === 'Home') highlight(0);
    else if (key === 'End') highlight(options.length - 1);
    else {
      for (let i = 1; i <= options.length; i++) {
        const index = (active + i) % options.length;
        const option = options[index];
        if (option.dataset.key === key.toLowerCase() || option.textContent.startsWith(key)) {
          highlight(index);
          break;
        }
      }
    }
  };
  return setValue;
}

function dateControl(button, initial, fallback) {
  const panel = bindPopup(button);
  const grid = panel.querySelector('tbody');
  const clear = panel.querySelector('.clear-date');
  const [previous, next] = panel.querySelectorAll('.icon');
  let cursor;
  let keyboardOpen = false;
  button.addEventListener('pointerdown', () => { keyboardOpen = false; });
  button.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') keyboardOpen = true;
  });

  function format(date) {
    return date.getUTCFullYear() + ' 年 ' + (date.getUTCMonth() + 1) + ' 月';
  }
  function display(value) {
    const date = new Date(value || fallback);
    button.firstElementChild.textContent = value ? format(date) + ' ' + date.getUTCDate() + ' 日' : '未排期';
    clear.disabled = !value;
  }
  function choose(value) {
    display(value);
    commit(button, panel, value);
  }
  function render() {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const first = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    panel.querySelector('#month').textContent = format(cursor);
    grid.replaceChildren();
    let row;
    for (let i = 0; i < Math.ceil((first + last) / 7) * 7; i++) {
      if (i % 7 === 0) row = grid.insertRow();
      const cell = row.insertCell();
      const day = i - first + 1;
      if (day < 1 || day > last) continue;
      const value = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
      cell.ariaSelected = String(value === button.value);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'plain';
      item.textContent = day;
      item.ariaLabel = format(cursor) + ' ' + day + ' 日';
      if (value === fallback) item.setAttribute('aria-current', 'date');
      item.tabIndex = day === cursor.getUTCDate() ? 0 : -1;
      item.onclick = () => choose(value);
      cell.append(item);
    }
  }
  function changeMonth(step) {
    const day = cursor.getUTCDate();
    cursor.setUTCMonth(cursor.getUTCMonth() + step + 1, 0);
    cursor.setUTCDate(Math.min(day, cursor.getUTCDate()));
    render();
  }
  button.value = initial;
  display(initial);
  panel.addEventListener('beforetoggle', event => {
    if (event.newState === 'closed') return;
    cursor = new Date(button.value || fallback);
    render();
    if (keyboardOpen) {
      const target = grid.querySelector('[tabindex="0"]');
      if (target) target.autofocus = true;
    }
  });
  previous.onclick = () => changeMonth(-1);
  previous.onkeydown = event => {
    if (event.key === 'Tab' && event.shiftKey) {
      event.preventDefault();
      panel.hidePopover();
      button.focus();
    }
  };
  next.onclick = () => changeMonth(1);
  clear.onclick = () => choose('');
  grid.onkeydown = event => {
    const weekday = (cursor.getUTCDay() + 6) % 7;
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday };
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      changeMonth(event.key === 'PageUp' ? -1 : 1);
    } else if (Object.hasOwn(steps, event.key)) {
      cursor.setUTCDate(cursor.getUTCDate() + steps[event.key]);
      render();
    } else return;
    event.preventDefault();
    grid.querySelector('[tabindex="0"]').focus();
  };
  panel.addEventListener('focusout', event => {
    if (event.relatedTarget && !panel.contains(event.relatedTarget) && event.relatedTarget !== button) {
      panel.hidePopover();
    }
  });
}

function segmentedControl(group, initial, onChange) {
  const buttons = [...group.querySelectorAll('button')];
  let thumb = group.querySelector('.seg-thumb');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    group.prepend(thumb);
  }
  function sync(index) {
    const target = buttons[index] || buttons[0];
    buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
    if (!target) return;
    thumb.style.width = target.offsetWidth + 'px';
    thumb.style.transform = `translateX(${target.offsetLeft}px)`;
  }
  let current = Math.max(0, initial || 0);
  buttons.forEach((btn, i) => {
    btn.onclick = () => {
      if (i === current) return;
      current = i;
      sync(i);
      if (onChange) onChange(i, btn.dataset.value ?? btn.textContent);
    };
  });
  const resizeSync = () => sync(current);
  requestAnimationFrame(resizeSync);
  window.addEventListener('resize', resizeSync);
  return index => { current = index; sync(index); };
}

let toastTimer = null;
function showToast(message, { actionLabel = '', onAction = null, duration = 3600 } = {}) {
  let el = document.querySelector('.toast[role="status"]');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.dataset.state = 'hidden';
    document.body.append(el);
  }
  clearTimeout(toastTimer);
  el.replaceChildren();
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  if (actionLabel && typeof onAction === 'function') {
    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'plain toast-action';
    act.textContent = actionLabel;
    act.onclick = () => {
      clearTimeout(toastTimer);
      el.dataset.state = 'hidden';
      onAction();
    };
    el.append(act);
  }
  requestAnimationFrame(() => { el.dataset.state = 'open'; });
  const scheduleHide = () => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.dataset.state = 'hidden'; }, duration);
  };
  el.onmouseenter = () => clearTimeout(toastTimer);
  el.onmouseleave = scheduleHide;
  scheduleHide();
}

function bindFormValidation(form, onValid) {
  form.setAttribute('novalidate', '');
  const fields = [...form.querySelectorAll('input, textarea')];
  function clearError(input) {
    input.removeAttribute('aria-invalid');
    const host = input.closest('.field, .setting') || input.parentElement;
    host?.querySelector('.field-error')?.remove();
  }
  function showError(input, msg) {
    input.setAttribute('aria-invalid', 'true');
    const host = input.closest('.field, .setting') || input.parentElement;
    if (!host) return;
    let err = host.querySelector('.field-error');
    if (!err) {
      err = document.createElement('span');
      err.className = 'field-error';
      err.setAttribute('role', 'alert');
      host.append(err);
    }
    err.textContent = msg;
  }
  fields.forEach(input => input.addEventListener('input', () => clearError(input)));
  form.addEventListener('submit', event => {
    const submitter = event.submitter;
    if (submitter && submitter.hasAttribute('formnovalidate')) return;
    let firstBad = null;
    for (const input of fields) {
      clearError(input);
      const val = input.value.trim();
      let msg = '';
      if (input.hasAttribute('required') && !val) msg = '请填写这一项';
      else if (val && input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) msg = '请输入正确的邮箱地址';
      else if (val && input.pattern && !new RegExp(`^(?:${input.pattern})$`).test(input.value)) {
        msg = input.getAttribute('data-error') || '格式不符合要求';
      }
      if (msg) {
        showError(input, msg);
        if (!firstBad) firstBad = input;
      }
    }
    if (firstBad) {
      event.preventDefault();
      firstBad.focus();
      return;
    }
    if (onValid) onValid(event);
  });
}

function animateInsert(el) {
  el.classList.add('list-enter');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('list-enter')));
}

function animateRemove(el, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.remove();
    if (done) done();
    return;
  }
  el.classList.add('list-leave');
  const finish = () => { el.remove(); if (done) done(); };
  el.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, 260);
}
