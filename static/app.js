const fileInput = document.getElementById('fileInput');
const uploadPanel = document.getElementById('uploadPanel');
const dashboard = document.getElementById('dashboard');
const yearSelect = document.getElementById('yearSelect');
const results = document.getElementById('results');
const fmt = value => new Intl.NumberFormat('ru-RU').format(value || 0);
const put = (id, value) => document.getElementById(id).textContent = value ?? '—';

fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) uploadFile(fileInput.files[0]);
});
yearSelect.addEventListener('change', () => loadYear(Number(yearSelect.value)));

async function uploadFile(file) {
  put('uploadError', '');
  const form = new FormData();
  form.append('file', file);
  try {
    const response = await fetch('/api/upload', {method: 'POST', body: form});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Ошибка загрузки');
    yearSelect.replaceChildren();
    data.years.forEach(year => {
      const option = document.createElement('option');
      option.value = year;
      option.textContent = year;
      yearSelect.append(option);
    });
    yearSelect.value = String(data.default_year);
    uploadPanel.hidden = true;
    dashboard.hidden = false;
    put('subtitle', `${fmt(data.message_count)} сообщений · ${fmt(data.chat_count)} чатов · ${file.name}`);
    await loadYear(data.default_year);
  } catch (error) {
    put('uploadError', error.message);
  }
}

async function loadYear(year) {
  put('yearTitle', year);
  put('analysisError', '');
  results.hidden = true;
  try {
    const response = await fetch('/api/analyze?year=' + encodeURIComponent(year));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Ошибка анализа');
    render(data);
    results.hidden = false;
  } catch (error) {
    put('analysisError', error.message);
  }
}

function addMetric(root, label, value) {
  const card = document.createElement('article');
  card.className = 'metric';
  const name = document.createElement('span');
  name.textContent = label;
  const number = document.createElement('strong');
  number.textContent = value;
  card.append(name, number);
  root.append(card);
}
function addList(id, entries) {
  const root = document.getElementById(id);
  root.replaceChildren();
  entries.forEach(entry => {
    const li = document.createElement('li');
    if (Array.isArray(entry)) li.textContent = `${entry[0]} — ${fmt(entry[1])}`;
    else li.textContent = `${entry.name} — ${fmt(entry.messages)}`;
    root.append(li);
  });
}
function renderBars(id, values) {
  const root = document.getElementById(id);
  root.replaceChildren();
  const entries = Object.entries(values);
  const max = Math.max(1, ...entries.map(([, value]) => Number(value)));
  entries.forEach(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'bar-row';
    const caption = document.createElement('span');
    caption.textContent = label;
    const track = document.createElement('div');
    track.className = 'track';
    const bar = document.createElement('i');
    bar.style.width = (Number(value) / max * 100) + '%';
    track.append(bar);
    const count = document.createElement('b');
    count.textContent = fmt(value);
    row.append(caption, track, count);
    root.append(row);
  });
}
function renderChips(id, items) {
  const root = document.getElementById(id);
  root.replaceChildren();
  items.forEach(([label, count]) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = `${label} · ${fmt(count)}`;
    root.append(chip);
  });
}
function render(data) {
  const m = data.messages, t = data.text, media = data.media, interactions = data.interactions;
  const stats = document.getElementById('stats');
  stats.replaceChildren();
  [
    ['Всего сообщений', fmt(m.total_messages)],
    ['Отправлено тобой', fmt(m.total_outgoing)],
    ['Получено', fmt(m.total_incoming)],
    ['Активных дней', fmt(m.active_days)],
    ['Без активности', fmt(m.inactive_days)],
    ['Собеседников', fmt(m.interlocutor_count)],
    ['Самый активный час', m.most_active_hour?.length ? String(m.most_active_hour[0][0]).padStart(2,'0') + ':00' : '—'],
    ['Самая длинная серия', fmt(m.longest_streak) + ' дн.']
  ].forEach(([label, value]) => addMetric(stats, label, value));
  renderBars('hours', m.hourly_activity || {});
  renderBars('months', m.monthly_activity || {});
  addList('people', m.top_people || m.top_personal_chats || []);
  addList('groups', m.top_groups || []);
  renderChips('words', t.top_words || []);
  renderChips('emojis', t.top_emojis || []);
  const extras = document.getElementById('extras');
  extras.replaceChildren();
  [
    ['Фотографии', media.photos], ['Видео', media.videos], ['Аудио', media.audio],
    ['Файлы', media.files], ['Стикеры', media.total_stickers],
    ['Голосовые', media.voice_messages], ['Видеосообщения', media.video_messages],
    ['Получено реакций', interactions.total_reactions], ['Поставлено реакций', interactions.own_reactions]
  ].forEach(([label, value]) => addMetric(extras, label, fmt(value)));
}
