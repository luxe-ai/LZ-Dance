(() => {
  const get = id => document.getElementById(id);
  const digest = text => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  async function unpack(path, rawKey, missing) {
    const response = await fetch(path,{cache:"no-store"});
    if (!response.ok) throw Error(response.status === 404 ? missing : '清单读取失败，请稍后重试。');
    const packet = new Uint8Array(await response.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const clear = await crypto.subtle.decrypt({name:'AES-GCM', iv:packet.slice(0,12)}, key, packet.slice(12));
    return JSON.parse(new TextDecoder().decode(clear));
  }
  async function board(text) {
    const link = text.match(/https?:\/\/[^\s<>「」【】（）。，！]+/i)?.[0];
    const url = link && new URL(link);
    const id = url && /^(?:www\.)?xiaohongshu\.com$/.test(url.hostname) && /^\/board\/([a-f0-9]{24})(?:\/|$)/i.exec(url.pathname)?.[1].toLowerCase();
    if (!id) throw Error('请粘贴含 /board/ 的小红书收藏夹完整链接。短链接也可以改用下方的作品清单导入。');
    const hash = Array.from(new Uint8Array(await digest('board-path/'+id)), b=>b.toString(16).padStart(2,'0')).join('');
    return unpack('./boards/'+hash+'.bin', await digest('xhs-board-import/v1/'+id), '这个收藏夹暂时没有可导入的作品清单。请在下方选择作品备份文件。');
  }
  async function douyin(text) {
    let url;
    try {url = new URL(text);} catch {}
    const token = url && new URLSearchParams(url.hash.slice(1)).get('unlock');
    if (!token || !/^[\w-]{43}=?$/.test(token)) throw Error('仅凭抖音号无法读取公开收藏里的作品。请粘贴练舞库解锁链接，或在下方导入作品备份。');
    const key = Uint8Array.from(atob(token.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
    const rows = await unpack('./collection.lock', key, '没有找到分享清单。');
    return rows.filter(row=>new URL(row.url).hostname==='www.douyin.com');
  }
  function bind(formId,inputId,read) {
    get(formId).onsubmit = async event=>{
      event.preventDefault();
      const button = get(formId).querySelector('button'), status = get('source-status');
      const buttons = [...document.querySelectorAll('#add-source form button')], label = button.textContent;
      buttons.forEach(b=>b.disabled=true);
      button.textContent = '读取中…';
      status.dataset.state = 'busy';
      status.textContent = '正在读取收藏夹里的作品…';
      try {
        const rows = await read(get(inputId).value.trim());
        if (!rows.length) throw Error('清单里没有可导入的作品。');
        if (!window.importPracticeRows) throw Error('练习库尚未就绪，请稍后重试。');
        button.textContent = '正在导入…';
        status.textContent = '读取完成，共 '+rows.length+' 条。正在加入练习内容…';
        await window.importPracticeRows(rows);
      } catch(error) {
        status.dataset.state = 'error';
        status.textContent = error.name==='Error' ? error.message : '未能读取作品，请检查链接或备份文件后重试。';
      } finally {button.textContent=label;buttons.forEach(b=>b.disabled=false);}
    };
  }
  const refresh=get('refresh-board');
  refresh.onclick=async()=>{
    const boards=window.practiceBoards||[];
    if(!boards.length){get('import-account').click();return;}
    const status=get('import-result');
    refresh.disabled=true;refresh.textContent='检查中…';status.hidden=false;
    status.textContent='正在检查已发布的小红书收藏夹清单…';
    try{
      const rows=[];
      for(const link of boards)rows.push(...await board(link));
      await window.importPracticeRows(rows,true);
    }catch{status.textContent='更新失败。已保存的练习仍在，可稍后重试。';}
    finally{refresh.disabled=false;refresh.textContent='更新收藏夹';}
  };
  bind('xhs-source','xhs-share',board);
  bind('dy-source','dy-account',douyin);
})();
