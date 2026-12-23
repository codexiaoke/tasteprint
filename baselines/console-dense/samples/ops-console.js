const $ = selector => document.querySelector(selector);
const env = $('#environment');
const range = $('#range');
const statusFilter = $('#status');
const query = $('#query');
const drawer = $('.drawer');
const inspector = $('.inspector');
const narrow = matchMedia('(max-width: 1120px)');
const logs = $('#logs');
const entries = $('.entries');
const toast = $('.toast');
const states = { all: '全部状态', ok: '正常', slow: '延迟', fail: '异常', busy: '部署中' };
const tones = { ok: 'good', slow: 'warn', fail: 'bad', busy: 'accent' };

// 服务名、状态、版本、P95、错误率、部署时间、提交、耗时、增删行、请求路径。
const samples = [
  ['api-gateway', 'slow', '2.14.8', 386, 1.28, '14:26:08', 'a83f2c1', 42, 18, 4, '/v1/orders'],
  ['auth-service', 'ok', '3.8.2', 42, 0.01, '14:21:35', '4bc217a', 23, 26, 8, '/v1/token'],
  ['order-service', 'ok', '1.26.5', 128, 0.08, '14:17:52', 'd71ae05', 38, 67, 12, '/orders'],
  ['payment-worker', 'fail', '4.3.1', 872, 5.64, '14:12:09', '2036eaa', 51, 42, 7, '/payments'],
  ['inventory-api', 'ok', '2.7.6', 76, 0.02, '14:04:18', '9e4f38c', 29, 7, 2, '/stock'],
  ['search-indexer', 'busy', '1.9.4', 154, 0.06, '14:00:16', 'b9056fa', 33, 81, 13, '/index'],
  ['notification', 'ok', '2.18.3', 65, 0, '13:54:22', 'db14359', 19, 11, 5, '/notify'],
  ['user-profile', 'ok', '3.12.9', 54, 0.03, '13:48:46', 'be54a08', 24, 15, 4, '/users'],
  ['media-proxy', 'ok', '1.8.7', 116, 0.04, '13:36:51', 'd32f81a', 36, 27, 5, '/assets'],
  ['event-bus', 'ok', '2.5.2', 31, 0, '13:29:07', 'abe4592', 18, 12, 9, '/events'],
  ['cache-router', 'ok', '1.16.3', 18, 0, '13:11:24', '739da48', 21, 5, 3, '/cache'],
  ['audit-logger', 'ok', '3.4.5', 58, 0.01, '12:57:19', 'bea3084', 24, 37, 6, '/audit'],
  ['data-sync', 'slow', '2.3.8', 334, 0.87, '12:45:53', 'e756b91', 48, 49, 15, '/sync'],
  ['report-engine', 'ok', '1.7.6', 142, 0.03, '12:31:46', '894b0ae', 39, 23, 8, '/reports'],
  ['task-scheduler', 'ok', '2.8.5', 39, 0.01, '12:20:18', '9a4b61e', 27, 31, 5, '/jobs'],
  ['config-server', 'ok', '1.6.3', 23, 0, '11:47:22', 'e81bc2d', 16, 8, 1, '/config']
];

function services(staging) {
  return samples.map(([name, state, version, p95, rate, time, sha, duration, plus, minus, path], index) => ({
    name, index, time, duration, plus, minus, path,
    state: staging ? (index === 2 ? 'busy' : 'ok') : state,
    version: 'v' + version + (staging ? '-rc' : ''),
    sha: staging ? sha.slice(2) + sha.slice(0, 2) : sha,
    p95: staging ? Math.ceil(p95 / 5) : p95,
    rate: staging ? 0 : rate,
    previous: null
  }));
}
const clusters = { prod: services(false), staging: services(true) };
let selected;
let paused = false;
let tick = 0;
let shownTick = 0;

for (const [value, label] of Object.entries(states)) {
  $('#status + .menu').insertAdjacentHTML('beforeend',
    `<div data-value="${value}">${label}<span class="number push"></span></div>`);
}
selectControl(env, 'prod');
selectControl(range, '15');
const setStatus = selectControl(statusFilter, 'all');

function signal(state) {
  return `<span class="signal flex" aria-hidden="true"><i></i><i></i><i></i></span>${states[state]}`;
}

// 每个时间窗口取 81 个等距样本，缩略图和详情共用同一组数值。
function metrics(service) {
  const minutes = Number(range.value);
  const { index, p95, rate, state } = service;
  const elevated = state === 'fail' || state === 'slow';
  const values = Array.from({ length: 81 }, (_, i) => {
    const t = (80 - i) * minutes / 80;
    const phase = index * 7 + t;
    const noise = Math.sin(phase * 14) * .065 + Math.sin(phase * 4.2) * .095;
    const trend = elevated ? .29 + .72 / (1 + Math.exp(t - 5)) : .85 + .09 * Math.cos(phase);
    const spike = Math.pow(Math.max(0, Math.sin(phase * 2.1)), 12) * .23;
    return Math.round(p95 * (trend + noise + spike));
  });
  const latency = Math.round(p95 * (1 - Math.log2(minutes / 15) * (elevated ? .11 : .04)));
  values[80] = latency;
  const step = Math.ceil(Math.max(...values) / 3 / 10) * 10;
  const curve = values.map((v, i) => `${i * 6},${96 - Math.round(v / step * 32)}`).join(' ');
  return { latency, error: (rate * 15 / minutes).toFixed(2) + '%', curve, step };
}

const rows = samples.map((_, index) => {
  const row = document.createElement('button');
  row.className = 'service columns';
  row.innerHTML = `<span class="name"></span><span></span><code class="version muted"></code>
    <span class="flex p95"><svg class="spark" viewBox="0 0 480 96" preserveAspectRatio="none" aria-hidden="true">
    <polyline vector-effect="non-scaling-stroke" stroke-width="1.4"/></svg><span class="number"></span></span>
    <span></span><time class="deploy-time mono"></time>`;
  row.onclick = event => {
    inspect(clusters[env.value][index]);
    if (narrow.matches) {
      drawer.append(toast);
      drawer.showModal();
      if (!paused && !logs.hidden) renderLogs();
      $('#close').focus();
    } else if (!event.detail) {
      $('.tab[aria-pressed="true"]').focus();
    }
  };
  $('#rows').append(row);
  return row;
});

function updateRows() {
  const counts = Object.fromEntries(Object.keys(states).map(key => [key, 0]));
  const term = query.value.trim().toLowerCase();
  const filtered = clusters[env.value].filter(service => {
    if (![service.name, service.version].some(text => text.includes(term))) return false;
    counts.all++;
    counts[service.state]++;
    return statusFilter.value === 'all' || statusFilter.value === service.state;
  });
  for (const option of $('#status-popup').children) {
    option.querySelector('.number').textContent = counts[option.dataset.value];
  }
  $('#count').textContent = filtered.length;
  $('.empty').hidden = !!filtered.length;
  $('#clear').hidden = !query.value;
  $('.search kbd').hidden = !!query.value;
  clusters[env.value].forEach((service, index) => {
    const row = rows[index];
    row.hidden = !filtered.includes(service);
    if (row.hidden) return;
    const { name, state, version, time } = service;
    const { latency, error, curve } = metrics(service);
    const [label, health, release, chart, ratio, deployed] = row.children;
    label.textContent = name;
    health.className = 'flex ' + tones[state];
    health.innerHTML = signal(state);
    release.textContent = version;
    chart.querySelector('polyline').setAttribute('points', curve);
    chart.lastElementChild.textContent = latency + ' ms';
    ratio.className = 'number ' + (state === 'fail' || state === 'slow' ? tones[state] : '');
    ratio.textContent = error;
    deployed.textContent = time;
  });
  const current = filtered.find(service => service.name === selected?.name);
  inspect(current || filtered[0]);
}

function inspect(service) {
  for (const [index, row] of rows.entries()) row.ariaCurrent = String(index === service?.index);
  inspector.hidden = !service;
  if (!service) return;
  const changed = selected !== service;
  selected = service;
  const { name, version, state, duration, plus, minus, sha, index } = service;
  $('#name').textContent = name;
  $('#health').className = 'flex ' + tones[state];
  $('#health').innerHTML = signal(state);
  $('#version').textContent = version;
  $('#sha').textContent = sha;
  $('#added').textContent = '+' + plus;
  $('#removed').textContent = '-' + minus;
  $('#duration').textContent = duration + ' s';
  $('#rollback span').textContent = service.previous ? '恢复' : '回滚';
  $('#rollback').ariaLabel = service.previous ? '恢复原版本' : '模拟回滚';
  const { latency, error, step, curve } = metrics(service);
  $('#latency').textContent = latency + ' ms';
  $('#rate').textContent = error;
  $('#rate').className = 'mono ' + (state === 'fail' || state === 'slow' ? tones[state] : '');
  $('#curve').setAttribute('d', 'M' + curve);
  $('#area').setAttribute('d', 'M' + curve + ' L480 96 H0 Z');
  $('.y-axis').innerHTML = [3, 2, 1, 0].map(n => `<span>${step * n}</span>`).join('');
  updateAxis();
  const replicas = env.value === 'prod' ? 3 + (index % 4) : 2;
  const config = {
    环境: env.innerText, 命名空间: env.value, 容器镜像: `registry.xinggui.local/${name}:${version}`,
    提交: sha, 实例数: replicas, 部署策略: '滚动更新', 资源上限: '2 CPU / 4 GiB',
    健康检查: 'GET /healthz', 查看日志: command()
  };
  $('#config dl').innerHTML = Object.entries(config).map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`).join('');
  if (changed) {
    setPaused(false);
    renderLogs();
  }
}

function updateAxis() {
  $('.x-axis').innerHTML = [3, 2, 1, 0].map(n => `<span>${clock(tick - n * range.value * 4).slice(0, 5)}</span>`).join('');
}

function clock(n) {
  const seconds = 14 * 3600 + 32 * 60 + n * 5;
  return [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

function appendLog(n) {
  const { index, state, path, p95, previous, version } = selected;
  const id = (0x85a5c1 + index * 123 + n * 13).toString(16);
  const position = ((n % 10) + 10) % 10;
  const noisy = state === 'slow' || state === 'fail';
  const delay = Math.round(p95 * (.24 + position * .067));
  const line = document.createElement('div');
  let level = 'INFO';
  let message = [
    `GET ${path} 200 · ${delay}ms`, '连接池就绪 · active=8 idle=24',
    `GET ${path}/42 200 · ${delay}ms`, '健康检查通过 · GET /healthz 200',
    `POST ${path} 201 · ${delay}ms`, `路由匹配 · POST ${path}`,
    `POST ${path} 200 · ${delay}ms`, `GET ${path}/83 200 · ${delay}ms`,
    '缓存命中 · ttl=120s', `请求完成 · trace=${id}`
  ][position];
  if (previous && n === selected.rolledAt) {
    message = `已回滚至 ${version} · 实例就绪`;
  } else if (noisy && position === 6) {
    level = 'ERROR';
    message = `POST ${path} 504 · 3s`;
  } else if (noisy && (position === 3 || position === 7)) {
    level = 'WARN';
    message = position === 3 ? `上游响应缓慢 · ${p95 + 85}ms` : '触发重试 · attempt=1/3';
  }
  const error = level === 'ERROR';
  line.className = 'entry flex mono ' + (error ? 'error' : level === 'WARN' ? 'warning' : '');
  line.innerHTML = `<time>${clock(n)}</time><span class="level ${error ? 'bad' : level === 'WARN' ? 'warn' : 'accent'}">${level}</span><span>${message}</span>`;
  entries.append(line);
  if (error) {
    const button = document.createElement('button');
    button.className = 'context push';
    button.textContent = '上下文';
    button.ariaExpanded = 'false';
    const detail = document.createElement('div');
    detail.className = 'details mono';
    detail.hidden = true;
    detail.textContent = `trace=${id} · ${selected.name} → upstream:8080 · 连接超时`;
    button.onclick = () => {
      detail.hidden = !detail.hidden;
      button.ariaExpanded = String(!detail.hidden);
      if (!detail.hidden) {
        setPaused(true);
        detail.scrollIntoView({ block: 'nearest' });
      }
    };
    line.append(button);
    entries.append(detail);
  }
}

function renderLogs() {
  entries.replaceChildren();
  for (let n = tick - 29; n <= tick; n++) appendLog(n);
  shownTick = tick;
  logs.scrollTop = logs.scrollHeight;
}

function setPaused(value) {
  paused = value;
  $('#pause path').setAttribute('d', paused ? 'M6 4v16l13-8z' : 'M8 5v14M16 5v14');
  $('#pause span').textContent = paused ? '继续跟随' : '暂停跟随';
  $('#stream .dot').hidden = paused;
}

$('#pause').onclick = () => {
  setPaused(!paused);
  if (!paused) renderLogs();
};
logs.onscroll = () => {
  if (!logs.hidden && logs.clientHeight && logs.scrollTop + logs.clientHeight < logs.scrollHeight - 2) setPaused(true);
};
setInterval(() => {
  tick++;
  if (tick % 12 === 0) updateAxis();
  if (paused || logs.hidden || !logs.clientHeight) return;
  if (shownTick !== tick - 1) return renderLogs();
  appendLog(tick);
  shownTick = tick;
  if (entries.firstElementChild.classList.contains('error')) entries.children[1].remove();
  entries.firstElementChild.remove();
  logs.scrollTop = logs.scrollHeight;
}, 5000);

function switchTab(config) {
  logs.hidden = config;
  $('#pause').hidden = config;
  $('#config').hidden = !config;
  $('#stream').ariaPressed = String(!config);
  $('#settings').ariaPressed = String(config);
  if (!config && !paused) renderLogs();
}
$('#settings').onclick = () => switchTab(true);
$('#stream').onclick = () => switchTab(false);

function command() {
  return `kubectl logs -n ${env.value} deploy/${selected.name} -f`;
}
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(command());
    showToast('已复制日志命令');
  } catch {
    switchTab(true);
    const selection = window.getSelection();
    selection.selectAllChildren($('#config dd:last-child'));
    $('#config dd:last-child').scrollIntoView({ block: 'nearest' });
    showToast('已选中日志命令，请手动复制');
  }
};

function refreshRelease(service) {
  updateRows();
  if (drawer.open && (selected !== service || inspector.hidden)) drawer.close();
  if (!paused && selected === service) renderLogs();
}

function restore(service) {
  Object.assign(service, service.previous);
  refreshRelease(service);
  showToast(`已恢复 ${service.name} ${service.version}`);
  if (selected === service && !inspector.hidden && (!narrow.matches || drawer.open)) $('#rollback').focus();
}

$('#rollback').onclick = () => {
  const service = selected;
  if (service.previous) return restore(service);
  const version = service.version.replace(/\.(\d+)(?=-rc$|$)/, (_, patch) => '.' + (Number(patch) - 1));
  Object.assign(service, {
    previous: { ...service }, version, rolledAt: tick, time: clock(tick),
    sha: (parseInt(service.sha, 16) - 157).toString(16).padStart(7, '0'),
    plus: service.minus, minus: service.plus, duration: 18
  });
  refreshRelease(service);
  showToast(`${service.name} 已模拟回滚至 ${version}`, {
    actionLabel: '撤销', duration: 8000, onAction: () => restore(service)
  });
};

function resizePanel() {
  if (drawer.open) drawer.close();
  $('#close').hidden = !narrow.matches;
  (narrow.matches ? drawer : $('main')).append(inspector);
  if (!paused) logs.scrollTop = logs.scrollHeight;
}
$('#close').onclick = () => drawer.close();
drawer.onclose = () => {
  document.body.append(toast);
  (inspector.hidden ? query : rows[selected.index]).focus({ preventScroll: true });
};
narrow.onchange = resizePanel;
query.oninput = updateRows;
$('#clear').onclick = () => { query.value = ''; updateRows(); query.focus(); };
$('#reset').onclick = () => { setStatus('all'); $('#clear').click(); };
statusFilter.onchange = updateRows;
range.onchange = updateRows;
env.onchange = () => {
  $('#region').textContent = env.value === 'prod' ? '华东 · cn-east-1 / prod' : '华东 · cn-east-2 / staging';
  updateRows();
};

document.addEventListener('keydown', event => {
  if (event.isComposing || event.metaKey || event.altKey || event.ctrlKey || drawer.open || $('.menu:popover-open')) return;
  if (event.key === '/' && event.target !== query) {
    event.preventDefault();
    query.focus();
    query.select();
  }
  if (event.target === query && event.key === 'Escape') $('#clear').click();
  if (event.key === 'Escape' && inspector.contains(event.target)) rows[selected.index].focus();
  if (event.target !== query && event.target !== document.body && !event.target.matches('.service')) return;
  const visible = rows.filter(row => !row.hidden);
  if (!visible.length) return;
  const index = visible.indexOf(event.target);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? visible.length - 1 : index - 1;
    visible[Math.max(0, Math.min(visible.length - 1, next))].focus();
  }
  if (event.target === query && event.key === 'Enter') visible[0].click();
});

resizePanel();
env.onchange();
