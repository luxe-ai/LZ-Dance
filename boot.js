(async () => {
  const owner = document.querySelector('.owner');
  const feed = document.querySelector('.feed');
  const fileInput = document.querySelector('#collection-file');
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls; el.textContent = text || ''; return el;
  }
  function validate(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.some(r =>
      typeof r.title !== 'string' || !/^https:\/\/www\.(?:xiaohongshu\.com\/board|douyin\.com\/video)\//.test(r.url)
      || (r.cover && !/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(r.cover)))) throw Error('invalid');
    return rows;
  }
  function display(rows) {
    let dy = 0;
    for (const row of rows) {
      const isDy = new URL(row.url).hostname === 'www.douyin.com';
      if (isDy) dy++;
      const a = element('a', isDy ? 'note dy' : 'note');
      a.href=row.url; a.target='_blank'; a.rel='noopener noreferrer'; a.dataset.topics=row.topics || '';
      const visual=element('div','visual');
      if (row.cover) {
        const img=document.createElement('img'); img.loading='lazy'; img.alt='作品原封面'; img.src=row.cover; visual.append(img);
      } else {
        visual.classList.add('lettering'); visual.style.setProperty('--h',String(row.title.length*13%360));
        visual.append(element('strong','',row.title),element('small','',row.author),element('small','',String(row.topics||'').split(' ').slice(0,2).join(' ')));
      }
      const meta=element('div','meta'); meta.append(element('span','name',row.author),element('span','likes',row.likes));
      a.append(visual,element('div','title',row.title),meta); feed.append(a);
    }
    if(rows.length) owner.textContent='小红书 '+(rows.length-dy)+' 条　抖音 '+dy+' 条';
  }
  try {
    const db = await new Promise((resolve,reject) => {
      const req=indexedDB.open('dance-library-collection',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('imports');
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    fileInput.onchange=async () => {
      const file=fileInput.files[0]; if (!file) return;
      try {
        const rows=validate(JSON.parse(await file.text()));
        const tx=db.transaction('imports','readwrite');
        tx.oncomplete=()=>location.reload();
        tx.onabort=()=>{owner.textContent='保存失败，请检查本机存储空间。';};
        tx.objectStore('imports').put(rows,'collection');
      } catch { owner.textContent='请选择练舞库导出的收藏 JSON 文件。'; }
      fileInput.value='';
    };
    const rows=await new Promise((resolve,reject) => {
      const req=db.transaction('imports').objectStore('imports').get('collection');
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    if(rows) display(validate(rows));
  } catch {owner.textContent='浏览器无法访问本机收藏存储。';}
  for(const name of ['library','scratch','games','calendar']) {
    await new Promise((resolve,reject) => {
      const s=document.createElement('script');s.src=name+'.js';s.onload=resolve;s.onerror=reject;document.body.append(s);
    });
  }
})();
