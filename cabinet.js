'use strict';

// ===== Вспомогательные =====
const $ = (s) => document.querySelector(s);
const USERS_KEY = 'mebproekt_users';
const SESSION_KEY = 'mebproekt_session';
const JOBS_KEY = 'mebproekt_jobs';

const readList = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
const writeList = (key, list) => localStorage.setItem(key, JSON.stringify(list));

// Сессия — в localStorage: на file:// sessionStorage не передаётся
// между страницами, из-за чего кабинет возвращал на главную.
function setSession(email) { localStorage.setItem(SESSION_KEY, email); }
function clearSession() { localStorage.removeItem(SESSION_KEY); }

function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.hidden = true; }, 3200);
}

function formatMoney(n) { return n.toLocaleString('ru-RU') + ' ₽'; }

// ===== Базовая лента заказов (создаётся один раз) =====
const SEED_JOBS = [
  { id: 'job-1', tag: 'Кухня', title: 'Кухня 3.2 × 2.6 м', city: 'Ижевск', material: 'ЛДСП', deadline: 'срочно', budget: 25000,
    desc: 'Прямая кухня, 6 нижних и 4 верхних модуля. Нужен раскрой и присадка, сборка на объекте заказчика.' },
  { id: 'job-2', tag: 'Шкаф', title: 'Шкаф в нишу 2.1 × 2.4 м', city: 'Завьялово', material: 'МДФ', deadline: 'сроки 2 недели', budget: 18000,
    desc: 'Встроенный шкаф-купе в нишу прихожей. Профильные двери, 5 полок, штанга для одежды.' },
  { id: 'job-3', tag: 'Стеллаж', title: 'Стеллаж в гостиную', city: 'Воткинск', material: 'ЛДСП + стекло', deadline: 'без спешки', budget: 12000,
    desc: 'Открытый стеллаж 5 секций, полки из ЛДСП, дверцы из закалённого стекла. Высота 2.2 м.' },
  { id: 'job-4', tag: 'Прихожая', title: 'Прихожая по эскизу', city: 'Глазов', material: 'МДФ фасады', deadline: 'сроки 3 недели', budget: 20000,
    desc: 'Прихожая с обувницей и вешалкой по эскизу заказчика. Фасады МДФ в плёнке, корпус ЛДСП.' },
  { id: 'job-5', tag: 'Кухня', title: 'Угловая кухня 2.8 × 2.2 м', city: 'Ижевск', material: 'ЛДСП', deadline: 'сроки 1 месяц', budget: 32000,
    desc: 'Угловая кухня с мойкой у окна. Нужен точный раскрой под столешницу 38 мм и фартук.' },
  { id: 'job-6', tag: 'Комод', title: 'Комод в детскую', city: 'Сарапул', material: 'ЛДСП', deadline: 'срочно', budget: 8000,
    desc: 'Комод 4 ящика, скруглённые кромки, безопасная фурнитура. Габариты 90 × 50 × 85 см.' }
];

function ensureJobs() {
  if (!localStorage.getItem(JOBS_KEY)) writeList(JOBS_KEY, SEED_JOBS);
}

function currentUser() {
  const email = localStorage.getItem(SESSION_KEY);
  return email ? readList(USERS_KEY).find(u => u.email === email) || null : null;
}
function takenKey(email) { return 'mebproekt_taken_' + email; }

// ===== Запуск =====
function init() {
  ensureJobs();
  const user = currentUser();

  if (!user) { location.replace('index.html'); return; }

  // Плашка с именем и выходом — видна любому вошедшему
  fillHeaderChip(user);

  if (user.role !== 'executor') {
    $('#guard').hidden = false;
    return;
  }

  $('#cabinet').hidden = false;
  fillProfile(user);
  renderFeed(user);
  renderMine(user);
}

// Заполняет кнопку выхода в шапке: «Имя · выйти»
function fillHeaderChip(user) {
  const chip = $('#user-chip');
  chip.hidden = false;
  chip.textContent = user.name + ' · выйти';
}

function fillProfile(user) {
  $('#hello-name').textContent = user.name;
  $('#avatar').textContent = (user.name[0] || '?').toUpperCase();
  $('#p-name').textContent = user.name;
  $('#p-email').textContent = user.email;
  $('#p-phone').textContent = user.phone;
  $('#p-city').textContent = user.city || '—';
  const d = new Date(user.registeredAt);
  $('#p-date').textContent = isNaN(d) ? '—' : d.toLocaleDateString('ru-RU');
}

function renderFeed(user) {
  const taken = readList(takenKey(user.email));
  const feed = readList(JOBS_KEY).filter(j => !taken.includes(j.id));
  const box = $('#jobs-feed');

  $('#stat-feed').textContent = feed.length;

  if (!feed.length) {
    box.innerHTML = '<div class="empty-note" style="grid-column:1/-1;">Свободных проектов пока нет — загляните позже.</div>';
    return;
  }
  box.innerHTML = feed.map(j => `
    <div class="job-card">
      <span class="job-tag">${j.tag}</span>
      <h3>${j.title}</h3>
      <p class="desc">${j.desc}</p>
      <div class="job-meta">${j.city} · ${j.material} · ${j.deadline}</div>
      <div class="job-price">от ${formatMoney(j.budget)}</div>
      <button class="btn btn-primary" data-take="${j.id}">Взять проект</button>
    </div>`).join('');

  box.querySelectorAll('[data-take]').forEach(btn =>
    btn.addEventListener('click', () => takeJob(btn.dataset.take, user)));
}

function renderMine(user) {
  const taken = readList(takenKey(user.email));
  const mine = readList(JOBS_KEY).filter(j => taken.includes(j.id));
  const box = $('#jobs-mine');

  $('#stat-mine').textContent = mine.length;
  $('#stat-sum').textContent = formatMoney(mine.reduce((s, j) => s + j.budget, 0));

  if (!mine.length) {
    box.innerHTML = '<div class="empty-note" style="grid-column:1/-1;">Вы пока не взяли ни одного проекта. Выберите его в ленте выше.</div>';
    return;
  }
  box.innerHTML = mine.map(j => `
    <div class="job-card">
      <span class="job-status">В работе</span>
      <span class="job-tag">${j.tag}</span>
      <h3>${j.title}</h3>
      <p class="desc">${j.desc}</p>
      <div class="job-meta">${j.city} · ${j.material} · ${j.deadline}</div>
      <div class="job-price">от ${formatMoney(j.budget)}</div>
      <button class="btn btn-outline" data-release="${j.id}">Отказаться от заказа</button>
    </div>`).join('');

  box.querySelectorAll('[data-release]').forEach(btn =>
    btn.addEventListener('click', () => releaseJob(btn.dataset.release, user)));
}

function takeJob(id, user) {
  const taken = readList(takenKey(user.email));
  if (taken.includes(id)) return;
  taken.push(id);
  writeList(takenKey(user.email), taken);
  const job = readList(JOBS_KEY).find(j => j.id === id);
  toast('Проект «' + (job ? job.title : '') + '» взят в работу.');
  renderFeed(user);
  renderMine(user);
}

function releaseJob(id, user) {
  const taken = readList(takenKey(user.email)).filter(x => x !== id);
  writeList(takenKey(user.email), taken);
  toast('Заказ возвращён в общую ленту.');
  renderFeed(user);
  renderMine(user);
}

// ===== Выход из кабинета =====
$('#user-chip').addEventListener('click', () => {
  clearSession();
  location.replace('index.html');
});

init();
