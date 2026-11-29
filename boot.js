(async () => {
  const exampleImages=new Set(['6ad0a21f000000001303c8a8','698da794000000001a023fb5','695d2ca100000000210333e1']);
  const packs=new Map();
  async function readCovers(board){
    const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
    const path=Array.from(new Uint8Array(await hash('board-path/'+board)),b=>b.toString(16).padStart(2,'0')).join('');
    const url=new URL('./boards/'+path+'-covers.bin',location.href);
    const cache=await window.caches?.open('practice-covers-v1').catch(()=>null);
    const cached=await cache?.match(url),response=cached||await fetch(url);
    if(!response.ok)throw Error('cover pack unavailable');
    const copy=!cached && cache ? response.clone() : null;
    const bytes=new Uint8Array(await response.arrayBuffer());
    const key=await crypto.subtle.importKey('raw',await hash('board-covers/v1/'+board),'AES-GCM',false,['decrypt']);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
    const images=JSON.parse(new TextDecoder().decode(data));
    if(copy)await cache.put(url,copy).catch(()=>{});
    return images;
  }
  function restoreCover(visual,url){
    const parsed=new URL(url),[,type,board,id]=parsed.pathname.split('/');
    if(parsed.hostname!=='www.xiaohongshu.com'||type!=='board'||!id)return;
    function show(src){
      const img=document.createElement('img');img.alt='作品原封面';img.loading='lazy';img.src=src;
      visual.classList.remove('lettering');visual.replaceChildren(img);
    }
    if(exampleImages.has(id)){show('example-'+id+'.jpg');return;}
    if(!packs.has(board))packs.set(board,readCovers(board).catch(()=>({})));
    packs.get(board).then(images=>{if(images[id])show('data:image/webp;base64,'+images[id]);});
  }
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
      if(!row.cover)restoreCover(visual,row.url);
      const meta=element('div','meta'); meta.append(element('span','name',row.author),element('span','likes',row.likes));
      a.append(visual,element('div','title',row.title),meta); feed.append(a);
    }
    if(rows.length) owner.textContent='小红书 '+(rows.length-dy)+' 条　抖音 '+dy+' 条';
  }
  try {
    const db = await new Promise((resolve,reject) => {
      const req=indexedDB.open(account.db('dance-library-collection'),1);
      req.onupgradeneeded=()=>req.result.createObjectStore('imports');
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    function merge(incoming) {
      validate(incoming);
      const identity = row => {
        const url = new URL(row.url);
        return url.hostname + '/' + url.pathname.split('/').filter(Boolean).pop();
      };
      return new Promise((resolve,reject) => {
        const tx=db.transaction('imports','readwrite');
        let added=0; const store=tx.objectStore('imports'), get=store.get('collection');
        get.onsuccess=()=>{
          const rows=new Map((get.result||[]).map(row=>[identity(row),row]));
          for (const row of incoming) {
            const id=identity(row), prior=rows.get(id);
            if(!prior) added++; rows.set(id,{...prior,...row,cover:row.cover || prior?.cover || ''});
          }
          const ordered=new Set([...incoming.map(identity),...rows.keys()]);
          store.put([...ordered].map(id=>rows.get(id)),'collection');
        };
        tx.oncomplete=()=>resolve(added); tx.onabort=()=>reject(tx.error);
      });
    }
    window.importPracticeRows=async (rows,update=false)=>{
      const added=await merge(rows);
      let sync='';
      try{await account.pushWorks(rows);}catch{sync='；账号同步待重试';}
      sessionStorage.setItem('practice-import-result',(update?'收藏夹清单更新完成（核对日期 '+(rows.find(r=>r.checkedDate)?.checkedDate||'未知')+'）。共读取 ':'导入完成！共读取 ')+rows.length+' 条作品，新增 '+added+' 条，已有 '+(rows.length-added)+' 条'+sync+'。');
      location.hash='notes';location.reload();
    };    const unlock=new URLSearchParams(location.hash.slice(1)).get('unlock');
    if(unlock) {
      try {
        const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        const key=await crypto.subtle.importKey('raw',bytes(unlock),{name:'AES-GCM'},false,['decrypt']);
        const response=await fetch('./collection.lock');
        if(!response.ok) throw Error();
        const packet=new Uint8Array(await response.arrayBuffer());
        const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},key,packet.slice(12));
        await merge(JSON.parse(new TextDecoder().decode(decrypted)));
        history.replaceState(null,'',location.pathname+location.search);
        document.querySelector('#source-status').textContent='收藏已逐条导入本机，可筛选、打卡和参与游戏推荐。';
      } catch { document.querySelector('#source-status').textContent='清单未能解锁，请用完整的私人链接重试。'; }
    }
    fileInput.onchange=async () => {
      const file=fileInput.files[0]; if (!file) return;
      try {
        const rows=validate(JSON.parse(await file.text()));
        await window.importPracticeRows(rows);
      } catch { owner.textContent='请选择练舞库导出的收藏 JSON 文件。'; }
      fileInput.value='';
    };
    const rows=await new Promise((resolve,reject) => {
      const req=db.transaction('imports').objectStore('imports').get('collection');
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    });
    if(rows) display(validate(rows));
    window.practiceBoards=[...new Set((rows||[]).map(row=>row.url.match(/^https:\/\/www\.xiaohongshu\.com\/board\/[a-f0-9]{24}/i)?.[0]).filter(Boolean))];
    document.getElementById('refresh-board').disabled=false;
  } catch {owner.textContent='浏览器无法访问本机收藏存储。';}
  const summary=sessionStorage.getItem('practice-import-result');
  if(summary){const box=document.querySelector('#import-result');box.textContent=summary;box.hidden=false;box.focus({preventScroll:true});sessionStorage.removeItem('practice-import-result');document.querySelector('#notes').scrollIntoView();}
  const revisionKey = 'dance-library:lessons-revision';
  const reloadOnChange = event => { if(event.key === revisionKey) location.reload(); };
  window.addEventListener('storage',reloadOnChange);
  window.addEventListener('pageshow',event => { if(event.persisted) location.reload(); });
  try {
    const courses = await new Promise((resolve,reject) => {
      const req=indexedDB.open(account.db('dance-library-lessons'),1);
      req.onupgradeneeded=()=>req.result.createObjectStore('lessons',{keyPath:'id'});
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        const read=db.transaction('lessons').objectStore('lessons').getAll();
        read.onsuccess=()=>{db.close();resolve(read.result);};
        read.onerror=()=>{db.close();reject(read.error);};
      };
    });
    for(const course of courses) {
      const title=course.course || course.file || '课堂录像';
      const card=element('a','note');
      card.href='lessons.html#lesson-'+encodeURIComponent(course.id);
      card.dataset.lessonId=course.id;
      card.dataset.topics=course.points || '';
      const cover=element('div','visual lettering');
      cover.style.setProperty('--h','165');
      cover.append(element('small','','线下课程'),element('strong','',title));
      const meta=element('div','meta');
      meta.append(element('span','name',course.teacher || '老师待补充'));
      card.append(cover,element('div','title',title),meta);
      feed.append(card);
    }
    const count=courses.length;
    if(count) owner.textContent=(feed.children.length===count?'':owner.textContent+'　')+'线下课程 '+count+' 条';
  } catch { owner.append(' · 本机课程读取失败'); }
  const hasLocalContent=!!feed.children.length;
  account.ready.then(changed=>{
    if(!changed)return;
    if(!hasLocalContent){location.reload();return;}
    const button=element('button','completion','显示账号更新的练习记录');
    button.onclick=()=>location.reload();owner.append(button);
  });
  if(!feed.children.length) {
    const examples = [{"url":"https://www.xiaohongshu.com/explore/6ad0a21f000000001303c8a8","cover":"example-6ad0a21f000000001303c8a8.jpg","author":"Mr.water","title":"你freestyle的时候手臂还是没有什么动作吗","topic":"Freestyle"},{"url":"https://www.xiaohongshu.com/explore/698da794000000001a023fb5","cover":"example-698da794000000001a023fb5.jpg","author":"Yki（舞蹈跟练版）","title":"手臂wave质感练习","topic":"元素"},{"url":"https://www.xiaohongshu.com/explore/695d2ca100000000210333e1","cover":"example-695d2ca100000000210333e1.jpg","author":"MKkk","title":"hiphop基本功｜重心变化练习","topic":"基本功"}];
    display(examples.map(row=>({...row,topics:row.topic})));
    [...feed.children].forEach((card,i)=>{card.dataset.demo=new URL(examples[i].url).pathname.split('/').pop();});
    owner.textContent='小红书收藏范例 · Freestyle、元素、基本功';
  }
  for(const name of ['library','scratch','games','calendar']) {
    await new Promise((resolve,reject) => {
      const s=document.createElement('script');s.src=name+'.js';s.onload=resolve;s.onerror=reject;document.body.append(s);
    });
  }
})();
