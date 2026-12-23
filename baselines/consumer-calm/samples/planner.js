const $ = selector => document.querySelector(selector);
const root = document.documentElement;
$('.theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
};

// 示例按固定日期展示下一次扣费，金额以分保存。
const today = '2026-06-16';
const weekNames = '日一二三四五六';
const shortDate = iso => {
  const [, month, day] = iso.split('-');
  return Number(month) + ' 月 ' + Number(day) + ' 日';
};
const listDate = iso => (iso.slice(0, 4) === today.slice(0, 4) ? '' : iso.slice(0, 4) + ' 年 ') + shortDate(iso);
function offset(iso, days) {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function weekday(iso) {
  if (iso === today) return '今天';
  if (iso === offset(today, 1)) return '明天';
  return '周' + weekNames[new Date(iso).getUTCDay()];
}

const items = [
  { name: '网易云音乐', date: today, kind: 0, cents: 1800, icon: 'music', notify: true },
  { name: '游泳课', date: today, kind: 2, note: '19:30 · 市游泳馆', icon: 'pool', notify: true },
  { name: 'iCloud+', date: '2026-06-17', kind: 0, cents: 2100, icon: 'cloud', notify: true },
  { name: '微信读书', date: '2026-06-19', kind: 0, cents: 1900, icon: 'book', notify: false },
  { name: '湖边徒步', date: '2026-06-20', kind: 2, note: '08:30 · 北门集合', icon: 'hike', notify: true },
  { name: '胶片相机会员', date: '2026-06-22', kind: 1, cents: 6800, icon: 'card', notify: true }
];
const isPlan = item => item.kind === 2;
const money = cents => (cents / 100).toFixed(2);
let filter = 0;
let selectedDate = '';
const matchesKind = item => !filter || filter === (isPlan(item) ? 2 : 1);
const matches = item => matchesKind(item) && (!selectedDate || item.date === selectedDate);

const filters = $('#filters');
[...filters.children].forEach((button, index) => {
  button.onclick = () => {
    filter = index;
    if (!index) selectedDate = '';
    update();
  };
});

const week = $('#week');
for (let i = 0; i < 7; i++) {
  const date = offset(today, i);
  const button = document.createElement('button');
  button.value = date;
  button.innerHTML = weekday(date) + '<strong>' + Number(date.slice(-2)) + '</strong><span class="dots"></span>';
  button.onclick = () => {
    selectedDate = selectedDate === date ? '' : date;
    update();
  };
  week.append(button);
}

function summarize(shown) {
  const bills = items.filter(item => !isPlan(item) && item.date >= today);
  const month = bills.filter(item => item.date.slice(0, 7) === today.slice(0, 7));
  $('#total').textContent = money(month.reduce((sum, item) => sum + item.cents, 0));
  const next = bills[0];
  $('#next').textContent = next
    ? '下一笔 · ' + (next.date === today ? '今天' : listDate(next.date)) + '　' + next.name + '　¥ ' + money(next.cents)
    : '暂无待扣费的订阅';
  $('#enabled').textContent = '已开启 ' + shown.filter(item => item.notify).length + ' 项提醒';
  filters.style.setProperty('--index', filter);
  [...filters.children].forEach((button, i) => { button.ariaPressed = String(i === filter); });
  for (const button of week.children) {
    const count = items.filter(item => matchesKind(item) && item.date === button.value).length;
    button.ariaPressed = String(button.value === selectedDate);
    button.ariaLabel = shortDate(button.value) + '，' + weekday(button.value) + '，' + count + ' 项';
    const dots = button.lastElementChild;
    if (dots.childElementCount !== Math.min(count, 3)) dots.innerHTML = '<i></i>'.repeat(Math.min(count, 3));
  }
}

let toastTimer;
const toast = $('#toast');
function hideToast() {
  clearTimeout(toastTimer);
  toast.inert = true;
}
function dismissLater() {
  clearTimeout(toastTimer);
  if (!toast.matches(':hover, :focus-within')) toastTimer = setTimeout(hideToast, 6000);
}
toast.onmouseenter = toast.onfocusin = () => clearTimeout(toastTimer);
toast.onmouseleave = dismissLater;
toast.onfocusout = () => queueMicrotask(dismissLater);
function message(text, undo) {
  toast.firstElementChild.textContent = text;
  const button = toast.lastElementChild;
  button.hidden = !undo;
  button.onclick = () => {
    hideToast();
    undo();
  };
  toast.inert = false;
  dismissLater();
}

function setReminder(item, value) {
  item.notify = value;
  update(item);
  message(value ? '已开启提醒' : '已关闭提醒', () => {
    item.notify = !value;
    update(item);
    (matches(item) ? item.row.querySelector('[role="switch"]') : filters.children[filter]).focus();
  });
}
function makeRow(item) {
  const row = $('#item').content.firstElementChild.cloneNode(true);
  row.querySelector('.edit').onclick = row.querySelector('.open').onclick = () => edit(item);
  row.querySelector('[role="switch"]').onclick = () => setReminder(item, !item.notify);
  return row;
}
function syncRow(item) {
  const row = item.row;
  const icon = item.icon || (isPlan(item) ? 'calendar' : 'card');
  row.querySelector('.tile').dataset.icon = icon;
  row.querySelector('use').setAttribute('href', '#' + icon);
  row.querySelector('.name').textContent = item.name;
  const detail = row.querySelector('.detail');
  if (isPlan(item)) detail.textContent = item.note || '日程';
  else detail.innerHTML = '<strong>¥ ' + money(item.cents) + '</strong> / ' + (item.kind ? '年' : '月');
  const toggle = row.querySelector('[role="switch"]');
  toggle.ariaLabel = item.name + '的提醒';
  toggle.ariaChecked = String(item.notify);
  row.querySelector('.open').ariaLabel = '编辑' + item.name;
}

const entries = $('#entries');
const empty = $('#empty');
// 保留日期组和行节点，让筛选、拨动开关与编辑不会重建整份清单。
function update(changed) {
  items.sort((a, b) => a.date.localeCompare(b.date));
  const shown = items.filter(matches);
  summarize(shown);
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.date)) groups.set(item.date, []);
    groups.get(item.date).push(item);
  }
  for (const group of [...entries.children]) {
    if (!groups.has(group.dataset.date)) group.remove();
  }
  let index = 0;
  for (const [date, records] of groups) {
    let group = entries.children[index++];
    if (group?.dataset.date !== date) {
      const section = document.createElement('section');
      section.className = 'day-group';
      section.dataset.date = date;
      section.innerHTML = '<h3>' + weekday(date) + '<span>' + listDate(date) + '</span></h3><div></div>';
      entries.insertBefore(section, group || null);
      group = section;
    }
    group.hidden = !records.some(matches);
    const list = group.lastElementChild;
    records.forEach((item, position) => {
      if (!item.row || item === changed) {
        item.row ??= makeRow(item);
        syncRow(item);
      }
      if (list.children[position] !== item.row) list.insertBefore(item.row, list.children[position] ?? null);
      item.row.hidden = !matches(item);
    });
  }
  empty.hidden = !!shown.length;
  empty.firstElementChild.textContent = items.length ? '没有符合条件的提醒' : '还没有提醒';
  empty.lastElementChild.textContent = items.length ? '清空筛选' : '新增提醒';
  empty.lastElementChild.onclick = () => {
    if (!items.length) return $('#add').click();
    filters.firstElementChild.click();
    filters.firstElementChild.focus();
  };
}

const drawer = $('dialog');
const form = $('form');
const title = $('#name');
const value = $('#value');
const notify = $('#notify');
const kind = $('#kind');
const date = $('#date');
const kinds = $('#kinds');
const dates = $('#dates');
let editing;
let draftAmount;
let draftNote;

function setError(input, text) {
  input.ariaInvalid = String(!!text);
  $('#' + input.id + '-error').textContent = text;
}
for (const input of [title, value]) input.oninput = () => setError(input, '');
function setKind(index) {
  kind.value = index;
  $('#kind-value').textContent = kinds.children[index].textContent;
  [...kinds.children].forEach((option, i) => {
    option.ariaSelected = String(i === index);
    option.tabIndex = i === index ? 0 : -1;
  });
  const plan = index === 2;
  $('#value-label').textContent = plan ? '备注（选填）' : '扣费金额（元）';
  $('#date-label').textContent = plan ? '日程日期' : '下次扣费日期';
  value.inputMode = plan ? 'text' : 'decimal';
  value.placeholder = plan ? '时间、地点或其他安排' : '0.00';
  value.required = !plan;
  value.value = plan ? draftNote : draftAmount;
  setError(value, '');
}
function setDate(iso) {
  date.value = iso;
  $('#date-value').textContent = iso.slice(0, 4) + ' 年 ' + shortDate(iso);
}
function edit(item) {
  hideToast();
  editing = item;
  $('#editor-title').textContent = item ? '编辑提醒' : '新增提醒';
  $('#remove').hidden = !item;
  title.value = item?.name ?? '';
  setError(title, '');
  draftAmount = item?.cents ? money(item.cents) : '';
  draftNote = item?.note ?? '';
  setDate(item?.date || selectedDate || today);
  setKind(item?.kind ?? (filter === 2 ? 2 : 0));
  notify.ariaChecked = String(item?.notify ?? true);
  drawer.showModal();
}
$('#add').onclick = () => edit(null);
$('#cancel').onclick = $('#close').onclick = () => drawer.close();
// 按下时记录是否有浮层，避免同一次点按同时关闭日历和抽屉。
let dismissDrawer = false;
drawer.onpointerdown = event => {
  dismissDrawer = event.target === drawer && event.clientX < drawer.getBoundingClientRect().left && !$(':popover-open');
};
drawer.onclick = event => {
  if (dismissDrawer && event.target === drawer) drawer.close();
  dismissDrawer = false;
};
notify.onclick = () => { notify.ariaChecked = String(notify.ariaChecked !== 'true'); };
form.onsubmit = event => {
  event.preventDefault();
  const name = title.value.trim();
  const amount = value.value.trim();
  const plan = kind.value === '2';
  const valid = plan || (/^\d{1,7}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0);
  setError(title, name ? '' : '请填写名称');
  setError(value, valid ? '' : '请输入大于 0 的金额，整数最多 7 位，小数最多 2 位');
  if (!name || !valid) return (name ? value : title).focus();
  const item = editing || {};
  if (editing && (plan !== isPlan(item) || name !== item.name)) delete item.icon;
  Object.assign(item, {
    name, date: date.value, kind: Number(kind.value), notify: notify.ariaChecked === 'true',
    cents: plan ? 0 : Math.round(Number(amount) * 100), note: plan ? amount : ''
  });
  if (!editing) items.push(item);
  if (!matchesKind(item)) filter = 0;
  if (selectedDate !== item.date) selectedDate = '';
  drawer.close();
  update(item);
  if (editing && !item.row.contains(document.activeElement)) item.row.querySelector('.edit').focus();
  message(editing ? '已保存更改' : '已新增提醒');
};

$('#remove').onclick = () => {
  const item = editing;
  const index = items.indexOf(item);
  const shown = items.filter(matches);
  const next = shown[shown.indexOf(item) + 1] || shown[shown.indexOf(item) - 1];
  drawer.close();
  (next?.row.querySelector('.edit') || $('#add')).focus();
  items.splice(index, 1);
  item.row.inert = true;
  item.row.classList.add('leaving');
  summarize(items.filter(matches));
  Promise.allSettled(item.row.getAnimations().map(animation => animation.finished)).then(() => {
    if (!item.row.inert) return;
    item.row.remove();
    update();
  });
  message('已删除提醒', () => {
    items.splice(index, 0, item);
    item.row.inert = false;
    item.row.classList.remove('leaving');
    if (!matches(item)) { filter = 0; selectedDate = ''; }
    update();
    item.row.querySelector('.edit').focus();
  });
};

// 将可用高度限制在抽屉底栏上方，短窗优先翻到触发器上方。
function place(panel) {
  const rect = panel.previousElementSibling.getBoundingClientRect();
  const bottom = Math.min(innerHeight, $('footer').getBoundingClientRect().top);
  const below = bottom - rect.bottom - 16;
  const above = rect.top - 16;
  const flip = below < panel.scrollHeight && above > below;
  panel.classList.toggle('above', flip);
  panel.style.maxHeight = Math.max(0, flip ? above : below) + 'px';
}
for (const panel of [kinds, dates]) {
  const button = panel.previousElementSibling;
  button.onkeydown = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    button.click();
  };
  panel.onbeforetoggle = event => {
    const open = event.newState === 'open';
    button.ariaExpanded = String(open);
    if (open && panel === dates) renderMonth(date.value);
    if (open && panel === kinds) {
      for (const option of kinds.children) option.tabIndex = option.ariaSelected === 'true' ? 0 : -1;
    }
    if (!open) button.focus();
  };
  panel.ontoggle = event => {
    if (event.newState !== 'open') return;
    place(panel);
    panel.querySelector('[tabindex="0"]').focus({ preventScroll: true });
  };
  panel.onfocusout = event => {
    if (event.relatedTarget && !panel.contains(event.relatedTarget) && event.relatedTarget !== button) panel.hidePopover();
  };
}
window.onresize = drawer.onscroll = () => {
  const opened = $('[popover]:popover-open');
  if (opened) place(opened);
};
[...kinds.children].forEach((option, index) => {
  option.onclick = () => {
    if (kind.value === '2') draftNote = value.value;
    else draftAmount = value.value;
    setKind(index);
    kinds.hidePopover();
  };
});
kinds.onkeydown = event => {
  const index = [...kinds.children].indexOf(event.target);
  const positions = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: kinds.children.length - 1 };
  if (!Object.hasOwn(positions, event.key)) return;
  event.preventDefault();
  const option = kinds.children[positions[event.key]];
  if (option) {
    event.target.tabIndex = -1;
    option.tabIndex = 0;
    option.focus();
  }
};

const days = $('#days');
let cursor;
function chooseDate(iso) {
  setDate(iso);
  dates.hidePopover();
}
function renderMonth(iso) {
  cursor = iso;
  const first = iso.slice(0, 8) + '01';
  const start = (new Date(first).getUTCDay() + 6) % 7;
  $('#month').textContent = iso.slice(0, 4) + ' 年 ' + Number(iso.slice(5, 7)) + ' 月';
  days.replaceChildren();
  for (let day = first; day.slice(0, 7) === iso.slice(0, 7); day = offset(day, 1)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = Number(day.slice(-2));
    button.ariaLabel = shortDate(day);
    button.ariaPressed = String(day === date.value);
    if (day === first) button.style.gridColumnStart = start + 1;
    if (day === today) button.ariaCurrent = 'date';
    button.tabIndex = day === cursor ? 0 : -1;
    button.onclick = () => chooseDate(day);
    days.append(button);
  }
  if (dates.matches(':popover-open')) place(dates);
}
function changeMonth(delta) {
  const end = new Date(cursor);
  end.setUTCMonth(end.getUTCMonth() + delta + 1, 0);
  end.setUTCDate(Math.min(end.getUTCDate(), Number(cursor.slice(-2))));
  renderMonth(end.toISOString().slice(0, 10));
}
$('#prev').onclick = () => changeMonth(-1);
$('#forward').onclick = () => changeMonth(1);
$('#today').onclick = () => chooseDate(today);
days.onkeydown = event => {
  const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  if (Object.hasOwn(steps, event.key)) renderMonth(offset(cursor, steps[event.key]));
  else if (event.key === 'PageUp' || event.key === 'PageDown') changeMonth(event.key === 'PageUp' ? -1 : 1);
  else return;
  event.preventDefault();
  days.querySelector('[tabindex="0"]').focus();
};
update();
