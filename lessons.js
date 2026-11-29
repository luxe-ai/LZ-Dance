(async () => {
  await account.ready;
  const list = document.querySelector('#lessons');
  const notice = document.querySelector('#notice');
  const upload = document.querySelector('#upload');
  const first = {id:'first',file:'线下课程录像'};
  const urls = [];
  let db;
  const sizes = new Map();
  async function updateUsage(){
    const total=[...sizes.values()].reduce((sum,n)=>sum+n,0);
    const el=document.querySelector('#video-usage');
    const summary='本机视频 '+sizes.size+' 个，共 '+(total/1e6).toFixed(1)+' MB';
    el.textContent=summary;
    try{
      const estimate=await navigator.storage.estimate();
      if(el.textContent===summary && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage)){
        const free=Math.max(0,estimate.quota-estimate.usage);
        el.textContent=summary+' · 此网站预计还可用 '+(free/1e9).toFixed(2)+' GB';
      }
    }catch{}
  }
  function store(record) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('lessons','readwrite');
      tx.objectStore('lessons').put(record);
      tx.oncomplete = () => { try { account.storage.setItem('dance-library:lessons-revision',crypto.randomUUID()); } catch {} account.pushCourse(record); resolve(); };
      tx.onabort = () => reject(tx.error);
    });
  }
  function show(record) {
    const article = document.querySelector('#lesson').content.firstElementChild.cloneNode(true);
    const form = article.querySelector('form');
    const title = article.querySelector('h2');
    title.textContent = record.course || record.file;
    const url = record.blob ? URL.createObjectURL(record.blob) : 'lessons/first-class.mp4';
    if (record.blob) {urls.push(url);sizes.set(record.id,record.blob.size);}
    const video=article.querySelector('video');
    if(record.blob || location.protocol==='file:') video.src=url;
    else {
      video.hidden=true;
      const label=document.createElement('label');
      label.textContent='课程资料已同步。在此设备选择对应视频：';
      const input=document.createElement('input');
      input.type='file';input.accept='video/*';label.append(input);video.after(label);
      input.onchange=async()=>{
        const file=input.files[0];if(!file)return;
        try{
          await store({...record,blob:file});record.blob=file;
          const local=URL.createObjectURL(file);urls.push(local);
          video.src=local;video.hidden=false;label.remove();sizes.set(record.id,file.size);updateUsage();
        }catch{notice.textContent='视频保存失败，请检查本机存储空间。';}
      };
    }
    for (const input of form.querySelectorAll('[name]')) input.value = record[input.name] || '';
    bindLessonChat(form);
    form.onsubmit = async event => {
      event.preventDefault();
      const updated = {...record,...Object.fromEntries(new FormData(form))};
      try {
        await store(updated);
        Object.assign(record,updated);
        title.textContent = record.course || record.file;
        form.querySelector('output').textContent = '已保存在本机';
      } catch { form.querySelector('output').textContent = '保存失败，请检查浏览器存储空间。'; }
    };
    article.id = 'lesson-' + record.id;
    list.prepend(article);
  }
  upload.disabled = true;
  function unavailable() {
    if (location.protocol === 'file:' && !list.children.length) show(first);
    notice.textContent = '当前浏览器无法读取本地课程存储。';
  }
  try {
    const request = indexedDB.open(account.db('dance-library-lessons'),1);
    request.onupgradeneeded = () => request.result.createObjectStore('lessons',{keyPath:'id'});
    request.onerror = unavailable;
    request.onsuccess = () => {
      db = request.result;
      const read = db.transaction('lessons').objectStore('lessons').getAll();
      read.onerror = unavailable;
      read.onsuccess = () => {
        if (location.protocol === 'file:' && !read.result.some(r => r.id === first.id)) show(first);
        read.result.forEach(show);updateUsage();
        upload.disabled = false;
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      };
    };
  } catch { unavailable(); }
  upload.onchange = async () => {
    const file = upload.files[0];
    if (!file) return;
    const now = new Date();
    const localTime = new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
    const record = {id:crypto.randomUUID(),file:file.name,blob:file,uploaded:localTime};
    try { await store(record); show(record);updateUsage(); notice.textContent = '视频已保存在本机。'; }
    catch { notice.textContent = '视频保存失败，请检查浏览器存储空间。'; }
    upload.value = '';
  };
  window.addEventListener('unload', () => urls.forEach(url => URL.revokeObjectURL(url)));
})();
