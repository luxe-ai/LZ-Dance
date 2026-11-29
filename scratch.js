(() => {
  const cellCount = 15;
  const options = ['抖舞','Freestyle','Routine','律动','重心','手臂','脚步','Isolation','叠加','基本功'];
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const key = 'dance-library:scratch:v1';
  const dialog = document.querySelector('#draw-dialog');
  const grid = document.querySelector('#scratch-grid');
  const message = document.querySelector('#scratch-message');
  const today = () => new Date().toLocaleDateString('sv-SE');
  let ticket;
  const debris = document.createElement('div');
  debris.className = 'scratch-debris';
  debris.setAttribute('aria-hidden','true');
  dialog.append(debris);
  let lastFlake = 0;
  function scatter(x, y, win = false) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = performance.now();
    if (!win && now - lastFlake < 23) return;
    lastFlake = now;
    const bounds = debris.getBoundingClientRect();
    const colors = win ? ['#ffc747','#fa4461','#32b898','#fff6c6'] : ['#eef0e9','#989a98','#626670','#d5d7da'];
    for (let i = 0; i < (win ? 26 : 4); i++) {
      const chip = document.createElement('i');
      const size = (win ? 4 : 2) + Math.random() * 4;
      chip.style.cssText = 'left:'+(x-bounds.left)+'px;top:'+(y-bounds.top)+'px;width:'+size+'px;height:'+(size*.6)+'px;background:'+pick(colors);
      debris.append(chip);
      const dx = (Math.random()-.5)*(win ? 210 : 56);
      const rise = 5 + Math.random()*(win ? 98 : 28);
      const animation = chip.animate([
        {transform:'translate(0,0) rotate(0deg)',opacity:1},
        {transform:'translate('+dx*.55+'px,'+(-rise)+'px) rotate(110deg)',opacity:1,offset:.35},
        {transform:'translate('+dx+'px,'+(rise*.6+12)+'px) rotate(270deg)',opacity:0}
      ],{duration:(win ? 700 : 360)+Math.random()*180,easing:'linear'});
      animation.onfinish = () => chip.remove();
    }
  }
  function save() {
    try { account.storage.setItem(key, JSON.stringify(ticket)); } catch {}
  }
  function issue() {
    const target = pick(options);
    const matches = pick([0,2,3]);
    const others = options.filter(word => word !== target);
    const words = Array.from({length:cellCount}, (_, i) => i < matches ? target : pick(others));
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    ticket = {day:today(), target, words, open:Array(cellCount).fill(false), strokes:Array.from({length:cellCount}, () => [])};
    save();
  }
  function announce() {
    const count = ticket.open.filter(Boolean).length;
    const hit = ticket.words.some((w,i) => ticket.open[i] && w === ticket.target);
    message.textContent = (hit ? '刮中了！今天练「' + ticket.target + '」' : count === cellCount ? '今天休息，整张票都没有目标词' : '继续刮，看看今天练什么') + '　' + count + ' / ' + cellCount;
    showPractice(hit);
  }
  function showPractice(hit) {
    const panel = document.querySelector('#scratch-match');
    panel.hidden = !hit;
    panel.replaceChildren();
    if (!hit) return;
    const tag = ticket.target === '基本功' ? '基础' : ticket.target;
    const matches = entries.filter(entry => entry.tags.includes(tag));
    if (!matches.length) {
      panel.textContent = '练舞库里暂时没有标为「' + tag + '」的作品。';
      return;
    }
    const fresh = matches.filter(entry => !completed.has(entry.key));
    const pool = fresh.length ? fresh : matches;
    const entry = pool.find(item => item.key === ticket.practiceKey) || pick(pool);
    if (ticket.practiceKey !== entry.key) {
      ticket.practiceKey = entry.key;
      save();
    }
    const link = document.createElement('a');
    link.href = entry.item.querySelector('a.note').href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = entry.title + ' ↗';
    const info = document.createElement('small');
    info.textContent = '今日跟练 · ' + entry.platform + ' · ' + (completed.has(entry.key) ? '已练完' : '未练完');
    const more = document.createElement('button');
    more.type = 'button';
    more.textContent = '查看全部 ' + matches.length + ' 条' + tag + '练习';
    more.onclick = () => {
      dialog.close();
      document.querySelector('#platform button').click();
      document.querySelector('#progress button').click();
      selected.clear();
      selected.add(tag);
      search.value = '';
      refresh();
      document.querySelector('#notes').scrollIntoView();
    };
    panel.append(info, link, more);
  }
  // Five-by-seven pixel motifs printed alongside the practice words.
  const motifs = [
    [4,14,21,4,10,17,0], [4,14,31,14,4,0,0], [6,7,4,4,28,28,0],
    [0,4,21,21,31,14,4], [4,4,31,14,4,4,14], [2,4,8,14,17,14,0],
    [6,6,4,0,16,24,24], [14,17,21,21,17,14,0], [4,14,31,0,14,31,0], [4,10,17,31,17,17,0]
  ];
  function makeSymbol(word) {
    const icon = document.createElement('canvas');
    icon.className = 'practice-symbol';
    icon.width = 7; icon.height = 9;
    icon.setAttribute('aria-hidden','true');
    const ctx = icon.getContext('2d');
    ctx.fillStyle = ['#dd633c','#126864','#68439b','#bb3655','#255d91'][options.indexOf(word)%5];
    motifs[options.indexOf(word)].forEach((row,y) => {
      for (let x=0;x<5;x++) if (row & (16>>x)) ctx.fillRect(x+1,y+1,1,1);
    });
    return icon;
  }
  function cell(index) {
    const button = document.createElement('button');
    button.type = 'button';
    const word = ticket.words[index];
    const label = document.createElement("span"); label.textContent = word;
    const icon = makeSymbol(word);
    function reveal() {
      ticket.open[index] = true;
      ticket.strokes[index] = [];
      button.replaceChildren(icon, label);
      button.disabled = true;
      button.classList.toggle('hit', word === ticket.target);
      button.setAttribute('aria-label', '第' + (index+1) + '格：' + word);
    }
    if (ticket.open[index]) { reveal(); return button; }
    button.setAttribute('aria-label', '刮开第' + (index+1) + '格');
    const canvas = document.createElement('canvas');
    canvas.width = 240; canvas.height = 104;
    button.append(icon, label, canvas);
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const foil = ctx.createLinearGradient(0,0,240,90);
    ['#9ba3af','#eaedf0','#b1b9c3','#e1e4e8'].forEach((color,i) => foil.addColorStop(i/3,color));
    ctx.fillStyle = foil; ctx.fillRect(0,0,240,104);
    for (let n = 0; n < 1900; n++) {
      ctx.fillStyle = n % 2 ? 'rgba(255,255,255,.42)' : 'rgba(43,48,59,.18)';
      ctx.fillRect(Math.random()*240,Math.random()*104,1+Math.random()*2,1);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.30)';
    for (let x = -104; x < 240; x += 12) {
      ctx.beginPath(); ctx.moveTo(x,104); ctx.lineTo(x+104,0); ctx.stroke();
    }
    ctx.fillStyle = '#6e7580';
    for (const x of [52,120,188]) {
      ctx.fillRect(x-2,49,4,10); ctx.fillRect(x-5,52,10,4);
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 32; ctx.lineCap = 'round';
    function erase([x,y,u,v]) {
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
      ctx.beginPath(); ctx.arc(u,v,16,0,2*Math.PI); ctx.fill();
    }
    ticket.strokes[index].forEach(erase);
    const range = document.createRange();
    range.selectNodeContents(label);
    brushes.set(canvas, (from, to, r) => {
      const sx = 240 / r.width, sy = 104 / r.height;
      const line = [(from.x-r.left)*sx,(from.y-r.top)*sy,(to.x-r.left)*sx,(to.y-r.top)*sy].map(Math.round);
      ticket.strokes[index].push(line);
      erase(line);
      const bounds = range.getBoundingClientRect();
      const x = Math.max(0, Math.floor((bounds.left-r.left)*sx));
      const y = Math.max(0, Math.floor((bounds.top-r.top)*sy));
      const w = Math.max(1, Math.min(240-x, Math.ceil(bounds.width*sx)));
      const h = Math.max(1, Math.min(104-y, Math.ceil(bounds.height*sy)));
      const pixels = ctx.getImageData(x,y,w,h).data;
      let clear = 0;
      for (let i=3;i<pixels.length;i+=4) if (pixels[i]<32) clear++;
      if (clear >= w*h*.55) {
        brushes.delete(canvas);
        reveal(); save(); announce();
        if (word === ticket.target) scatter(r.left+r.width/2,r.top+r.height/2,true);
      }
    });
    button.onclick = e => { if (e.detail === 0) { reveal(); save(); announce(); } };
    return button;
  }
  const brushes = new Map();
  let pointer = null, previous;
  function sweep(e) {
    const to = {x:e.clientX, y:e.clientY};
    const from = previous || to;
    for (const [canvas, brush] of brushes) {
      const r = canvas.getBoundingClientRect();
      if (Math.max(from.x,to.x)<r.left || Math.min(from.x,to.x)>r.right ||
          Math.max(from.y,to.y)<r.top || Math.min(from.y,to.y)>r.bottom) continue;
      brush(from,to,r);
      if (to.x>=r.left && to.x<=r.right && to.y>=r.top && to.y<=r.bottom) scatter(to.x,to.y);
    }
    previous = to;
  }
  grid.onpointerdown = e => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    previous = null;
    grid.setPointerCapture(pointer);
    sweep(e);
  };
  grid.onpointermove = e => { if (e.pointerId === pointer) sweep(e); };
  grid.onpointerup = e => { if (e.pointerId === pointer) sweep(e); };
  grid.onlostpointercapture = () => { pointer=null; previous=null; save(); };
  function render() {
    brushes.clear();
    document.querySelector('#scratch-target').textContent = ticket.target;
    grid.replaceChildren(...ticket.words.map((_,i) => cell(i)));
    announce();
  }
  document.querySelectorAll('#launch-scratch').forEach(button => button.onclick = () => {
    try { ticket = JSON.parse(account.storage.getItem(key)) || ticket; } catch {}
    if (ticket?.day !== today()) issue();
    else if (ticket.words.length === 10) {
      const others = options.filter(word => word !== ticket.target);
      for (let row = 0; row < 5; row++) {
        const index = row * 3 + 2;
        ticket.words.splice(index, 0, pick(others));
        ticket.open.splice(index, 0, false);
        ticket.strokes.splice(index, 0, []);
      }
      save();
    }
    render(); dialog.showModal();
  });
  document.querySelector('#draw-action').onclick = () => { issue(); render(); };
  document.querySelector('#draw-close').onclick = () => dialog.close();
  window.addEventListener('pagehide', () => { if (ticket && dialog.open) save(); });
})();
