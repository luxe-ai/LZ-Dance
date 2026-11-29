(() => {
  const get = id => document.getElementById(id);
  const key = 'dance-library:collection-sources';
  function xhs(text) {
    const link = text.match(/https?:\/\/[^\s<>「」【】（）。，！]+/i)?.[0]?.replace(/[.,)!]+$/, '');
    if (!link) throw Error('请粘贴含完整网址的小红书分享文字。');
    const url = new URL(link);
    if (!['xiaohongshu.com','www.xiaohongshu.com','xhslink.com','www.xhslink.com'].includes(url.hostname) || url.username || url.password || url.port || url.pathname === '/') {
      throw Error('请使用小红书或 xhslink.com 的分享链接。');
    }
    url.protocol = 'https:';
    const board = /\/board\/[^/]+\/?$/.test(url.pathname);
    const note = /\/(?:explore|discovery\/item)\/[^/]+|\/board\/[^/]+\/[^/]+/.test(url.pathname);
    return {href:url.href,title:board?'小红书收藏夹':note?'小红书笔记':'小红书分享',id:url.origin+url.pathname, note};
  }
  function douyin(text) {
    const user = text.trim().replace(/^(?:抖音号\s*[:：]\s*|@)/,'').trim();
    if (!user || user.length>60 || /https?:|[\r\n]/i.test(user)) throw Error('请填写抖音用户名或抖音号。');
    return {id:'dy:'+user,href:'https://www.douyin.com/search/'+encodeURIComponent(user)+'?type=user',title:'在抖音查找 @'+user};
  }
  function read() { return JSON.parse(account.storage.getItem(key)||'[]'); }
  function render(items) {
    const list=get('saved-sources'); list.replaceChildren();
    for(const item of items) {
      const li=document.createElement('li'),a=document.createElement('a');
      a.textContent=item.title; a.href=item.href; a.target='_blank'; a.rel='noopener noreferrer';
      li.append(a);list.append(li);
    }
  }
  function bind(form,input,parse) {
    get(form).onsubmit=e=>{
      e.preventDefault();
      try {
        const item=parse(get(input).value),items=read();
        const found=items.findIndex(row=>row.id===item.id);
        if(found<0) items.unshift(item); else items[found]=item;
        account.storage.setItem(key,JSON.stringify(items)); render(items);
        get(input).value='';
        get('source-status').textContent=form==='dy-source'?'已保存账号。点下方链接搜索该用户，再进入主页查看公开收藏。':'已保存分享入口，点下方链接可在小红书查看。';
      } catch(error) {get('source-status').textContent=error.name==='Error'?error.message:'保存失败，请检查链接和浏览器存储权限。';}
    };
  }
  bind('xhs-source','xhs-share',xhs);
  bind('dy-source','dy-account',douyin);
  try {render(read());} catch {get('source-status').textContent='浏览器无法读取已保存的来源。';}
})();
