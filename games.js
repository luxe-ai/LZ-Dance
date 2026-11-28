(() => {
  const el = id => document.getElementById(id);
  const dialog = el('arcade'), menu = el('game-menu'), stage = el('game-stage'), result = el('game-result');
  const names = ['练舞刮刮乐','掷骰子','幸运转盘','翻练习牌','节拍挑战'];
  const icons = ['✦','⚄','◉','♠','♫'];
  const topics = ['Freestyle','Routine','律动','基础','手臂','脚步'];
  const pick = array => array[Math.floor(Math.random()*array.length)];
  let timer;
  function button(parent, text, click) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.onclick = click; parent.append(b); return b;
  }
  function home() {
    clearInterval(timer); stage.replaceChildren(); result.replaceChildren();
    el('arcade-title').textContent = '练舞游戏'; menu.hidden = false; el('game-back').hidden = true;
  }
  function finish(topic, caption) {
    const all = entries.filter(e => e.tags.includes(topic));
    const fresh = all.filter(e => !completed.has(e.key));
    const entry = pick(fresh.length ? fresh : all);
    const heading = document.createElement('strong');
    heading.textContent = caption + ' · 今天练 ' + topic;
    const link = document.createElement('a');
    if (!entry) { result.replaceChildren(heading,document.createTextNode(' 本机还没有该主题的收藏。')); return; }
    link.href = entry.item.querySelector('a.note').href; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = entry.title + ' ↗';
    result.replaceChildren(heading,link);
  }
  function play(i) {
    home();
    if (!i) { dialog.close(); el('launch-scratch').click(); return; }
    menu.hidden = true; el('game-back').hidden = false; el('arcade-title').textContent = names[i];
    const face = document.createElement('div'); face.className = 'game-face'; stage.append(face);
    const hint = document.createElement('p'); stage.append(hint);
    if (i === 1) {
      const faces = Array.from({length:6}, (_,n) => topics[n%topics.length]);
      hint.textContent = faces.map((t,n) => (n+1)+' · '+t).join('　');
      face.textContent = '⚄';
      const roll = button(stage,'掷骰子', () => {
        result.replaceChildren(); roll.disabled = true; let ticks = 0;
        timer = setInterval(() => {
          const n = Math.floor(Math.random()*6);
          face.textContent = '⚀⚁⚂⚃⚄⚅'[n];
          if (++ticks === 9) { clearInterval(timer); roll.disabled = false; finish(faces[n], (n+1)+' 点'); }
        },75);
      });
    } else if (i === 2) {
      face.className = 'game-wheel';
      const step = 360/topics.length;
      topics.forEach((t,n) => {
        const label = document.createElement('span'); label.textContent = t;
        label.style.transform = 'rotate('+n*step+'deg) translateY(-58px) rotate('+(-n*step)+'deg)';
        face.append(label);
      });
      hint.textContent = '▲ 指针指向的就是今天的练习';
      let angle = 0;
      const spin = button(stage,'转动', () => {
        result.replaceChildren(); spin.disabled = true;
        const idx = Math.floor(Math.random()*topics.length);
        angle += 720 + (540-idx*step-angle%360)%360;
        face.style.transform = 'rotate('+angle+'deg)';
        timer = setTimeout(() => { spin.disabled = false; finish(topics[idx],'指针停下'); },1050);
      });
    } else if (i === 3) {
      face.className = 'game-cards'; hint.textContent = '三张牌，选一张翻开';
      function deal() {
        face.replaceChildren(); result.replaceChildren();
        const deck = [...topics];
        for (let n=0;n<3 && deck.length;n++) {
          const t = deck.splice(Math.floor(Math.random()*deck.length),1)[0];
          const card = button(face,'✦', () => {
            card.textContent = t; [...face.children].forEach(b => b.disabled = true); finish(t,'翻牌命中');
          });
          card.setAttribute('aria-label','翻开第'+(n+1)+'张牌');
        }
      }
      deal(); button(stage,'重新发牌', deal);
    } else {
      face.textContent = '♫'; hint.textContent = '跟着自己的节奏，连续点四拍';
      let taps = [];
      button(stage,'打拍子', () => {
        const now = performance.now();
        if (now-(taps.at(-1) ?? now)>2000) taps=[];
        if (!taps.length) result.replaceChildren();
        taps.push(now); face.textContent = ['①','②','③','④'][taps.length-1];
        if (taps.length===4) {
          const bpm = Math.round(180000/Math.max(1,now-taps[0]));
          const t = bpm<95?'基础':bpm<125?'律动':'脚步';
          finish(topics.includes(t)?t:pick(topics),bpm+' BPM'); taps=[];
        }
      });
    }
  }
  names.forEach((name,i) => button(menu,icons[i]+'　'+name,() => play(i)));
  el('game-back').onclick = home;
  el('arcade-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => clearInterval(timer));
  function open() { home(); dialog.showModal(); }
  document.querySelectorAll('.draw-open:not(.calendar-open)').forEach(b => b.onclick=open);
  el('scratch-back').onclick = () => { el('draw-dialog').close(); open(); };
})();
