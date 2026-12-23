const $ = selector => document.querySelector(selector);
const books = ['山中手记', '慢读的艺术', '街巷里的光', '河流与时间'];
const topics = ['自然', '阅读', '生活', '思考'];
const pigments = ['pine', 'clay', 'lake', 'wheat'];
const entries = [
  {
    book: '山中手记', page: '42', topic: '自然', favorite: true,
    quote: '在山里住久了，才知道清晨是有次序的。先是溪水的声音浮上来，接着是鸟鸣，最后，天光才慢慢落到窗台上。',
    phrase: '清晨是有次序的',
    note: '把早晨拆成几种声音来写，最后才让光进来。下次去山里，试着闭上眼睛记一段日出。'
  },
  {
    book: '慢读的艺术', page: '116', topic: '阅读',
    quote: '一本书读到一半，忽然想起另一本书里的一句话。合上这本书，去书架上找那句话，阅读便从这里长出了枝杈。',
    phrase: '阅读便从这里长出了枝杈',
    note: '上周查一个地名，从游记翻到了旧地图。以后在页边记下这些岔路，重读时也许能走得更远。'
  },
  {
    book: '街巷里的光', page: '87', topic: '生活',
    quote: '卖早点的铺子收了摊，门口还摆着两把椅子。一把晒着太阳，一把搁在树荫里，每日都有人来坐。',
    note: '一条街的好客，有时只需要两把椅子。'
  },
  {
    book: '河流与时间', page: '23', topic: '思考', favorite: true,
    quote: '小时候记得的是桥有多长，后来记得的是在桥上等过谁。河水年年涨落，桥的长度也跟着变了。',
    note: '给旧照片写说明时，问问母亲，那天是谁在镜头后面。'
  },
  {
    book: '山中手记', page: '68', topic: '思考',
    quote: '院门坏了的那几天，来客都在门外轻咳一声。等门修好，那声轻咳却留了下来。',
    note: '想起外婆推门之前，总会先喊一声我的小名。'
  },
  {
    book: '河流与时间', page: '91', topic: '自然',
    quote: '枯水时节，河床上露出许多窄小的路。第一场春雨过后，路又都回到水底去了。'
  },
  {
    book: '慢读的艺术', page: '34', topic: '思考',
    quote: '在空白处写下一个问题，隔几个月回来，有时已经忘了当初为什么要问。于是又在下面写了一个问题。',
    note: '留下当时的疑问，也顺便写下它从哪里来。'
  },
  {
    book: '慢读的艺术', page: '152', topic: '阅读', favorite: true,
    quote: '旧书摊把书脊朝上码在木箱里。等车的十分钟里，我把这些长短不一的书名读成了一首诗。'
  }
];

const main = $('main');
const heading = $('h1');
const query = $('#query');
const directory = $('#directory');
const editor = $('#editor');
const excerpt = $('#excerpt');
const note = $('#note');
const page = $('#page');
const toast = $('.toast');
const rows = new Map();
const filters = new Map();
let active = $('#all');
let returnPoint;

function updateProgress() {
  const distance = main.scrollHeight - main.clientHeight;
  main.style.setProperty('--progress', distance > 0 ? main.scrollTop / distance : 0);
}
main.onscroll = updateProgress;
const observer = new ResizeObserver(updateProgress);
observer.observe(main);
observer.observe($('.paper'));

$('#theme').onclick = event => {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'light';
  root.dataset.theme = dark ? 'dark' : 'light';
  event.currentTarget.ariaLabel = dark ? '切换浅色模式' : '切换深色模式';
};

$('#open-nav').onclick = () => {
  directory.showModal();
  active.focus();
};
$('#close-nav').onclick = () => directory.close();
const compact = matchMedia('(max-width: 1020px)');
function placeDirectory() {
  directory.close();
  const shelf = compact.matches ? directory : $('aside');
  shelf.append($('nav'));
}
compact.onchange = placeDirectory;
placeDirectory();

function addFilter(button, title, matches) {
  filters.set(button, { title, matches });
  button.onclick = () => {
    directory.close();
    setView(active === button ? $('#all') : button);
  };
}

addFilter(active, '全部摘录', () => true);
addFilter($('#saved'), '我的收藏', item => item.favorite);

function addChoices(values, key, container, decoration) {
  const group = $('#' + key + '-options');
  values.forEach((value, i) => {
    const button = document.createElement('button');
    button.className = 'filter';
    const icon = document.createElement('span');
    icon.className = decoration;
    icon.style.setProperty('--pigment', 'var(--' + pigments[i] + ')');
    button.append(icon, value, document.createElement('small'));
    $(container).append(button);
    addFilter(button, value, item => item[key] === value);

    const option = document.createElement('button');
    option.type = 'button';
    option.textContent = value;
    option.onclick = () => choose(group, value);
    group.append(option);
  });
}

function choose(group, value) {
  group.dataset.value = value;
  for (const option of group.children) option.ariaPressed = String(option.textContent === value);
}

addChoices(books, 'book', '#books', 'cover');
addChoices(topics, 'topic', '#topics', 'dot');

function refresh() {
  const term = query.value.trim().toLowerCase();
  const filter = filters.get(active);
  let count = 0;
  for (const [item, row] of rows) {
    row.hidden = !filter.matches(item) || ![item.quote, item.note, item.book, item.topic]
      .some(text => text?.toLowerCase().includes(term));
    if (!row.hidden) count++;
  }
  const items = [...rows.keys()];
  for (const [button, { matches }] of filters) {
    button.ariaPressed = String(button === active);
    button.querySelector('small').textContent = items.filter(matches).length;
  }
  heading.textContent = filter.title;
  $('#count').textContent = count + ' 则';
  $('#empty').hidden = count > 0;
  $('#clear').hidden = !query.value;
  $('#back').hidden = !returnPoint;
}

function setView(button, term = '', origin = null) {
  active = button;
  query.value = term;
  returnPoint = origin;
  refresh();
  main.scrollTop = 0;
}

query.oninput = () => {
  refresh();
  main.scrollTop = 0;
};
$('#clear').onclick = () => {
  setView(active, '', returnPoint);
  query.focus();
};
$('#reset').onclick = () => {
  setView($('#all'));
  heading.focus();
};
$('#back').onclick = () => {
  const { view, term, offset, trigger } = returnPoint;
  setView(view, term);
  main.scrollTop = offset;
  (trigger.isConnected && trigger.offsetWidth ? trigger : heading).focus({ preventScroll: true });
};

function jumpTo(value, trigger) {
  const target = [...filters].find(([, filter]) => filter.title === value)[0];
  if (active === target && returnPoint) return $('#back').click();
  const origin = returnPoint || { view: active, term: query.value, offset: main.scrollTop, trigger };
  setView(active === target ? $('#all') : target, '', origin);
  $('#back').focus({ preventScroll: true });
}

function paint(item) {
  const row = rows.get(item);
  const quote = row.querySelector('blockquote');
  const start = item.phrase ? item.quote.indexOf(item.phrase, item.offset) : -1;
  quote.textContent = item.quote;
  if (start >= 0) {
    const mark = document.createElement('mark');
    mark.textContent = item.phrase;
    quote.replaceChildren(item.quote.slice(0, start), mark, item.quote.slice(start + item.phrase.length));
  }
  row.querySelector('.source').textContent = '《' + item.book + '》';
  row.querySelector('.page').textContent = item.page ? '第 ' + item.page + ' 页' : '';
  row.querySelector('.topic').textContent = item.topic;
  row.querySelector('.annotation').hidden = !item.note;
  row.querySelector('p').textContent = item.note || '';
  row.querySelector('.favorite').ariaPressed = String(!!item.favorite);
}

function addEntry(item) {
  const row = $('#entry').content.firstElementChild.cloneNode(true);
  rows.set(item, row);
  paint(item);
  row.querySelector('.source').onclick = e => jumpTo(item.book, e.currentTarget);
  row.querySelector('.topic').onclick = e => jumpTo(item.topic, e.currentTarget);
  row.querySelector('.edit').onclick = () => openEditor(item);
  const favorite = row.querySelector('.favorite');
  favorite.onclick = () => {
    item.favorite = !item.favorite;
    favorite.ariaPressed = String(item.favorite);
    refresh();
    if (row.hidden) heading.focus();
    notify(item.favorite ? '已加入收藏' : '已取消收藏', () => {
      item.favorite = !item.favorite;
      favorite.ariaPressed = String(item.favorite);
      refresh();
      return row.hidden ? heading : favorite;
    });
  };
  const annotate = row.querySelector('.annotate');
  annotate.onmousedown = e => e.preventDefault();
  annotate.onclick = () => {
    row.querySelector('.edit').focus({ preventScroll: true });
    openEditor(item, annotate.dataset.phrase, Number(annotate.dataset.offset));
  };
  return row;
}

for (const item of entries) $('#list').append(addEntry(item));
refresh();

let annotationTool;
document.onselectionchange = () => {
  if (annotationTool) annotationTool.hidden = true;
  const selection = getSelection();
  if (selection.isCollapsed || !selection.rangeCount || editor.open) return;
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  const quote = element.closest?.('blockquote');
  const phrase = selection.toString().trim();
  if (!quote || !phrase) return;
  annotationTool = quote.parentElement.querySelector('.annotate');
  const prefix = range.cloneRange();
  prefix.selectNodeContents(quote);
  prefix.setEnd(range.startContainer, range.startOffset);
  annotationTool.dataset.offset = prefix.toString().length;
  annotationTool.dataset.phrase = phrase;
  annotationTool.hidden = false;
};

let editing;
let highlight;
function openEditor(item, phrase, offset) {
  toast.inert = true;
  editing = item;
  highlight = { phrase: phrase || item?.phrase, offset: offset ?? item?.offset };
  $('#editor-title').textContent = item ? '编辑摘录' : '新建摘录';
  const title = filters.get(active).title;
  choose($('#book-options'), item?.book || (books.includes(title) ? title : books[0]));
  choose($('#topic-options'), item?.topic || (topics.includes(title) ? title : topics[0]));
  page.value = item?.page || '';
  excerpt.value = item?.quote || '';
  note.value = item?.note || '';
  clearError();
  editor.showModal();
  $('.fields').scrollTop = 0;
  if (phrase) note.focus();
}

function clearError() {
  excerpt.removeAttribute('aria-invalid');
  $('#error').hidden = true;
}

$('#create').onclick = () => openEditor(null);
$('#cancel').onclick = $('#discard').onclick = () => editor.close();
excerpt.oninput = clearError;
page.oninput = () => { page.value = page.value.replace(/\D/g, ''); };
$('form').onsubmit = event => {
  event.preventDefault();
  const quote = excerpt.value.trim();
  if (!quote) {
    excerpt.setAttribute('aria-invalid', 'true');
    $('#error').hidden = false;
    excerpt.focus();
    return;
  }
  if (quote !== editing?.quote) highlight.offset = 0;
  const values = {
    book: $('#book-options').dataset.value, topic: $('#topic-options').dataset.value,
    page: page.value, quote, note: note.value.trim(), ...highlight
  };
  editor.close();
  if (editing) {
    const item = editing;
    const previous = { note: '', phrase: '', offset: 0, ...item };
    Object.assign(item, values);
    paint(item);
    refresh();
    if (rows.get(item).hidden) heading.focus();
    notify('摘录已保存', () => {
      Object.assign(item, previous);
      paint(item);
      refresh();
      return rows.get(item).hidden ? heading : rows.get(item).querySelector('.edit');
    });
    return;
  }
  const view = active;
  const term = query.value;
  const offset = main.scrollTop;
  const origin = returnPoint;
  const row = addEntry(values);
  $('#list').prepend(row);
  setView(filters.get(active).matches(values) ? active : $('#all'));
  row.classList.add('inserted');
  notify('已新建摘录', () => {
    rows.delete(values);
    row.inert = true;
    row.classList.add('removed');
    Promise.allSettled(row.getAnimations().map(animation => animation.finished)).then(() => {
      row.remove();
      main.scrollTop = offset;
    });
    setView(view, term, origin);
    return $('#create');
  });
};

let timer;
function notify(message, undo) {
  const hide = () => { toast.inert = true; };
  const pause = () => clearTimeout(timer);
  function schedule() {
    pause();
    if (!toast.matches(':hover, :focus-within')) timer = setTimeout(hide, 5000);
  }
  toast.querySelector('span').textContent = message;
  toast.querySelector('button').onclick = () => {
    pause();
    hide();
    undo().focus({ preventScroll: true });
  };
  toast.inert = false;
  toast.onmouseenter = toast.onfocusin = pause;
  toast.onmouseleave = toast.onfocusout = schedule;
  schedule();
}
