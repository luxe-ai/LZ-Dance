
const cards = [...document.querySelectorAll('.note')];
const selected = new Set();
const choices = new Set();
const search = document.createElement('input');
search.type = 'search';
search.placeholder = '搜索标题、标签或作者';
search.setAttribute('aria-label', search.placeholder);
document.querySelector('.search').lastChild.replaceWith(search);
const filters = document.createElement('div');
filters.className = 'filters';
document.querySelector('.feed').before(filters);
const topicRules = [
  ['Hip-hop', /hip[ -]?hop|黑怕/i], ['Freestyle', /free[ -]?style|即兴/i], ['Isolation', /isolation|身体分离/i], ['叠加', /叠加/], ['抖舞', /抖舞/],
  ['基础', /基础|基本功/], ['编舞', /编舞/], ['手臂', /手臂/], ['滑步', /滑步/],
  ['Wave', /wave/i], ['律动', /律动|bounce|groove/i], ['脚步', /脚步|kick step|滑步/i],
  ['Routine', /routine/i], ['音乐', /音乐|慢歌/], ['拉伸', /拉伸/], ['重心', /重心/]
];
const completed = new Set();
const keyPrefix = 'dance-library:done:';
const entries = cards.map(card => {
  const title = card.querySelector('.title').textContent;
  const detail = card.dataset.topics || '';
  const platform = card.dataset.demo ? '范例' : card.dataset.lessonId ? '线下课程' : card.classList.contains('dy') ? '抖音' : '小红书';
  const tags = topicRules.filter(([, rule]) => rule.test(title + detail)).map(([tag]) => tag);
  if (!tags.length) tags.push('待分类');
  tags.forEach(tag => choices.add(tag));
  const labels = document.createElement('p');
  labels.className = 'topics';
  labels.textContent = [platform, ...tags].join(' · ');
  labels.title = detail ? '依据原笔记标题及话题 ' + detail : '依据笔记标题';
  card.querySelector('.meta').before(labels);
  const key = platform + ':' + (card.dataset.demo || card.dataset.lessonId || new URL(card.href).pathname.split('/').pop());
  try {
    if (account.storage.getItem(keyPrefix + key) === '1') completed.add(key);
  } catch { document.querySelector('#save-warning').hidden = false; }
  const item = document.createElement('article');
  item.className = 'entry';
  card.before(item);
  const toggle = document.createElement('button');
  toggle.className = 'completion';
  item.append(card, toggle);
  toggle.onclick = () => {
    const done = !completed.has(key);
    if (done) completed.add(key);
    else completed.delete(key);
    try {
      if (done) account.storage.setItem(keyPrefix + key, '1');
      else account.storage.removeItem(keyPrefix + key);
    } catch { document.querySelector('#save-warning').hidden = false; }
    refresh();
  };
  return {item, toggle, key, title, tags, platform, words: [title, detail, card.querySelector('.name').textContent, ...tags].join(' ').toLowerCase()};
});
function setupSwitch(id) {
  const buttons = [...document.getElementById(id).querySelectorAll('button')];
  const group = {value: buttons[0].textContent};
  for (const button of buttons) {
    button.setAttribute('aria-pressed', button === buttons[0]);
    button.onclick = () => {
      group.value = button.textContent;
      buttons.forEach(other => other.setAttribute('aria-pressed', other === button));
      refresh();
    };
  }
  return group;
}
const source = setupSwitch('platform');
const progress = setupSwitch('progress');
function refresh() {
  let count = 0;
  for (const {item, toggle, key, title, tags, words, platform} of entries) {
    const done = completed.has(key);
    const state = done ? '已练完' : '未练完';
    toggle.textContent = done ? '✓ 已练完' : '○ 未练完';
    toggle.setAttribute('aria-pressed', done);
    toggle.setAttribute('aria-label', title + '，' + state + '，点击切换');
    item.hidden = (source.value !== '全部平台' && source.value !== platform)
      || (progress.value !== '全部进度' && progress.value !== state)
      || ![...selected].every(tag => tags.includes(tag))
      || !words.includes(search.value.trim().toLowerCase());
    if (!item.hidden) count++;
  }
  document.querySelector('.sample').textContent = count ? count + ' / ' + cards.length + ' 条' : '当前筛选下没有练习';
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', button.value ? selected.has(button.value) : !selected.size && !search.value);
  }
}
for (const tag of ['', ...choices]) {
  const button = document.createElement('button');
  button.value = tag;
  button.textContent = tag || '全部';
  button.onclick = () => {
    if (!tag) { selected.clear(); search.value = ''; }
    else if (selected.has(tag)) selected.delete(tag);
    else selected.add(tag);
    refresh();
  };
  filters.append(button);
}
search.addEventListener('input', refresh);
refresh();
