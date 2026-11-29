(() => {
  const get = id => document.getElementById(id);
  const dialog = get('calendar-dialog');
  const form = get('day-form');
  const status = get('day-status');
  const today = () => new Date().toLocaleDateString('sv-SE');
  const prefix = 'dance-library:calendar:';
  let selected;
  function read(date) {
    try { return JSON.parse(account.storage.getItem(prefix + date)); }
    catch { return null; }
  }
  function render() {
    const [year, month, day] = selected.split('-').map(Number);
    const days = get('calendar-days');
    days.replaceChildren();
    const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    const length = new Date(year, month, 0).getDate();
    let lesson = 0, practice = 0, count = 0;
    const records = Array.from({length}, (_, i) => {
      const date = selected.slice(0, 8) + String(i + 1).padStart(2, '0');
      return {date, entry: read(date)};
    });
    const peak = Math.max(1, ...records.map(({entry}) => entry ? entry.lesson + entry.practice : 0));
    for (const [i, {date, entry}] of records.entries()) {
      const button = document.createElement('button');
      button.textContent = i + 1;
      if (!i) button.style.gridColumnStart = offset + 1;
      button.setAttribute('aria-pressed', String(date === selected));
      button.disabled = date > today();
      let description = '未记录';
      if (entry) {
        const total = entry.lesson + entry.practice;
        lesson += entry.lesson;
        practice += entry.practice;
        if (total) count++;
        const label = document.createElement('small');
        label.textContent = total ? total + '分' : '没练';
        button.append(label);
        description = total ? '上课' + entry.lesson + '分钟，自主练舞' + entry.practice + '分钟' : '没练舞';
        const bar = document.createElement('span');
        bar.className = 'duration-bar';
        for (const minutes of [entry.lesson, entry.practice]) {
          const piece = document.createElement('i');
          piece.style.width = (minutes / peak * 100) + '%';
          bar.append(piece);
        }
        button.append(bar);
      }
      button.setAttribute('aria-label', date + ' ' + description);
      button.title = description;
      let lastTap = null;
      button.onclick = event => {
        const sameDay = selected === date;
        days.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
        selected = date;
        button.setAttribute('aria-pressed','true');
        if (sameDay && event.detail && lastTap !== null && event.timeStamp - lastTap <= 500) {
          lastTap = null;
          addMinutes('lesson', 90);
          days.querySelector('[aria-pressed=true]').focus();
          return;
        }
        lastTap = event.detail ? event.timeStamp : null;
        status.textContent = '';
        showDay(month, i + 1, entry);
      };
      days.append(button);
    }
    get('calendar-month').textContent = year + '年' + month + '月';
    get('calendar-summary').textContent = '已练 ' + count + ' 天 · 上课 ' + lesson + ' 分钟 · 自主练舞 ' + practice + ' 分钟';
    showDay(month, day, records[day - 1].entry);
  }
  function showDay(month, day, entry) {
    const minutes = entry?.lesson || 0;
    const classes = minutes && minutes % 90 === 0 ? ' · 上课 ' + minutes / 90 + ' 节' : '';
    get('day-heading').textContent = month + '月' + day + '日' + classes;
    form.elements.lesson.value = minutes;
    form.elements.practice.value = entry?.practice || 0;
  }
  function addMinutes(field, amount) {
    if (!form.reportValidity()) return;
    const entry = {lesson:form.elements.lesson.valueAsNumber, practice:form.elements.practice.valueAsNumber};
    entry[field] += amount;
    if (entry.lesson + entry.practice > 1440) {
      status.textContent = '一天的总时长最多为 1440 分钟。';
      return;
    }
    save(entry);
  }
  function save(entry) {
    try {
      if (entry) account.storage.setItem(prefix + selected, JSON.stringify(entry));
      else account.storage.removeItem(prefix + selected);
    } catch { status.textContent = '浏览器无法保存这次修改。'; return; }
    render();
    status.textContent = entry ? '已保存' : '已清除记录';
  }
  form.onsubmit = event => {
    event.preventDefault();
    const lesson = form.elements.lesson.valueAsNumber;
    const practice = form.elements.practice.valueAsNumber;
    if (lesson + practice > 1440) { status.textContent = '一天的总时长最多为 1440 分钟。'; return; }
    save({lesson, practice});
  };
  get('day-rest').onclick = () => save({lesson:0, practice:0});
  document.querySelectorAll('[data-practice]').forEach(button => {
    button.onclick = () => addMinutes('practice', Number(button.dataset.practice));
  });
  get('day-clear').onclick = () => save(null);
  get('calendar-close').onclick = () => dialog.close();
  document.querySelectorAll('.calendar-open').forEach(button => button.onclick = () => {
    selected = today();
    status.textContent = '';
    render();
    dialog.showModal();
  });
})();
