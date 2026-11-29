const account = (() => {
  const api='https://ramduhpkefusygaxewnd.supabase.co';
  const publishable='sb_publishable_WyF7sb7xYWx51pEpNh0ifA_2yr5IFzz';
  const sessionKey='practice-email-session-ramduhpkefusygaxewnd';
  let session=JSON.parse(localStorage.getItem(sessionKey)||'null');
  const uid=()=>session?.user.id || '';
  const scoped=(name,id=uid())=>id ? name+'@'+id : name;
  const dialog=document.createElement('dialog');
  dialog.style.cssText='margin:auto;padding:22px;border:1px solid #ddd;border-radius:15px;width:min(94vw,400px);max-height:90vh;overflow:auto';
  dialog.innerHTML='<button type="button" aria-label="关闭" style="float:right">×</button><h2>导入我的收藏夹</h2><form><label>邮箱<input type="email" required autocomplete="email"></label><label>密码<input type="password" required minlength="8" autocomplete="current-password"></label><p><button value="login">登录</button> <button value="signup">注册</button></p></form><section></section><p role="status"></p>';
  document.body.append(dialog);
  const form=dialog.querySelector('form'), box=dialog.querySelector('section'), status=dialog.querySelector('[role=status]');
  dialog.querySelector('button').onclick=()=>dialog.close();
  function info(s){status.textContent=s;}
  function sessionSave(s){session=s;localStorage.setItem(sessionKey,JSON.stringify(s));}
  async function call(path,method='GET',body,auth=false){
    const headers={apikey:publishable,'Content-Type':'application/json'};
    if(auth) headers.Authorization='Bearer '+session.access_token;
    if(path.startsWith('/rest/') && method==='POST') headers.Prefer='resolution=merge-duplicates,return=minimal';
    const r=await fetch(api+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    const data=await r.text();
    if(!r.ok){let error={};try{error=JSON.parse(data);}catch{} throw Error(error.message||error.msg||error.error_description||'连接失败，请重试');}
    return data?JSON.parse(data):null;
  }
  async function openStore(type,id){
    const course=type==='course',name=course?'lessons':'imports';
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(scoped(course?'dance-library-lessons':'dance-library-collection',id),1);
      r.onupgradeneeded=()=>r.result.createObjectStore(name,course?{keyPath:'id'}:undefined);
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    return {db,name};
  }
  async function access(type,id,fn,write=false){
    const {db,name}=await openStore(type,id);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(name,write?'readwrite':'readonly'),r=fn(tx.objectStore(name));
      tx.oncomplete=()=>{db.close();resolve(r?.result);};tx.onabort=()=>{db.close();reject(tx.error);};
    });
  }
  const workId=r=>new URL(r.url).hostname+'/'+new URL(r.url).pathname.split('/').filter(Boolean).pop();
  const meta=r=>Object.fromEntries(['id','file','course','teacher','classTime','uploaded','points'].filter(k=>typeof r[k]==='string').map(k=>[k,r[k]]));
  const stateAllowed=k=>/^dance-library:(done:|calendar:)/.test(k)||k==='dance-library:collection-sources';
  const queueKey=()=>scoped('practice-outbox');
  let flushing=null;
  function queue(rows){
    if(!uid())return Promise.resolve();
    const pending=JSON.parse(localStorage.getItem(queueKey())||'{}');
    for(const r of rows)pending[r.kind+'|'+r.id]={...r,user_id:uid()};
    localStorage.setItem(queueKey(),JSON.stringify(pending));
    return flush();
  }
  async function renew(){
    if(session && session.expires_at<Date.now()/1000+90)sessionSave(await call('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token}));
  }
  function flush(){
    if(flushing)return flushing;
    flushing=(async()=>{
      await renew();
      while(uid()){
        const q=JSON.parse(localStorage.getItem(queueKey())||'{}'),keys=Object.keys(q).slice(0,50);
        if(!keys.length)break;
        await call('/rest/v1/dance_records?on_conflict=user_id,kind,id','POST',keys.map(k=>q[k]),true);
        const current=JSON.parse(localStorage.getItem(queueKey())||'{}');
        for(const k of keys)if(JSON.stringify(current[k])===JSON.stringify(q[k]))delete current[k];
        localStorage.setItem(queueKey(),JSON.stringify(current));
      }
    })().finally(()=>{flushing=null;});return flushing;
  }
  function pushWorks(rows){return queue(rows.map(r=>({kind:'work',id:workId(r),payload:{...r,cover:''}})));}
  function pushCourse(r){return queue([{kind:'course',id:r.id,payload:meta(r)}]).catch(()=>info('资料已保存在本机，联网后重试同步。'));}
  const storage={
    getItem:k=>localStorage.getItem(scoped(k)),
    setItem(k,v){localStorage.setItem(scoped(k),v);if(stateAllowed(k))queue([{kind:'state',id:k,payload:{value:v}}]).catch(()=>info('打卡已保存在本机，等待同步。'));},
    removeItem(k){localStorage.removeItem(scoped(k));if(stateAllowed(k))queue([{kind:'state',id:k,payload:{value:null}}]).catch(()=>info('等待同步。'));}
  };
  async function hydrate(){
    if(!uid())return;
    await flush();
    const all=[];
    for(let offset=0;;offset+=500){
      const page=await call('/rest/v1/dance_records?select=kind,id,payload&order=kind,id&limit=500&offset='+offset,'GET',undefined,true);
      all.push(...page);if(page.length<500)break;
    }
    let changed=false;
    const works=new Map(((await access('work',uid(),s=>s.get('collection')))||[]).map(r=>[workId(r),r]));
    for(const {kind,id,payload} of all){
      if(kind==='work'){
        const prior=works.get(id), next={...payload,cover:prior?.cover||''};
        if(!prior || Object.keys(next).some(k=>prior[k]!==next[k])){works.set(id,next);changed=true;}
      }
      if(kind==='state'&&stateAllowed(id)){const k=scoped(id);if(localStorage.getItem(k)!==payload.value)changed=true;if(payload.value===null)localStorage.removeItem(k);else localStorage.setItem(k,payload.value);}
      if(kind==='course'){
        const local=await access('course',uid(),s=>s.get(id));
        if(!local || Object.entries(meta(payload)).some(([k,v])=>local[k]!==v)){changed=true;await access('course',uid(),s=>s.put({...local,...meta(payload),id}),true);}
      }
    }
    if(changed && works.size)await access('work',uid(),s=>s.put([...works.values()],'collection'),true);
    return changed;
  }
  async function mergePrompt(){
    const works=await access('work','',s=>s.get('collection'))||[],courses=await access('course','',s=>s.getAll());
    const states=Object.keys(localStorage).filter(k=>stateAllowed(k)&&!k.includes('@')&&!k.includes('范例:'));
    const target=document.createElement('p');
    target.textContent='本机访客数据：收藏 '+works.length+' 条，课程 '+courses.length+' 条，打卡、日历及来源记录 '+states.length+' 项。';
    box.append(target);
    if(works.length+courses.length+states.length){
      const merge=document.createElement('button');merge.textContent='将本机资料合并到此账号';box.append(merge);
      merge.onclick=async()=>{
        merge.disabled=true;
        try{
          await hydrate();
          const known=await access('work',uid(),s=>s.get('collection'))||[];
          const ids=new Set(known.map(workId)),added=works.filter(r=>!ids.has(workId(r)));
          if(added.length){await pushWorks(added);await access('work',uid(),s=>s.put([...known,...added],'collection'),true);}
          for(const r of courses){
            const existing=await access('course',uid(),s=>s.get(r.id));
            if(!existing)await queue([{kind:'course',id:r.id,payload:meta(r)}]);
            await access('course',uid(),s=>s.put({...r,...existing,blob:existing?.blob||r.blob}),true);
          }
          for(const k of states)if(storage.getItem(k)===null)storage.setItem(k,localStorage.getItem(k));
          await flush();sessionStorage.setItem('practice-import','1');location.reload();
        }catch(e){info(e.message);merge.disabled=false;}
      };
    }
  }
  const add=document.getElementById('add-source');
  function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;box.append(b);}
  async function show(){
    box.replaceChildren();info('');form.hidden=!!uid();if(!dialog.open)dialog.showModal();
    if(!uid()){info('登录后导入自己的收藏。首次使用请注册邮箱账号。');return;}
    info(session.user.email);
    button('导入收藏夹',()=>{dialog.close();if(add){add.hidden=false;add.scrollIntoView();}else location.href='index.html#import';});
    button('退出账号',async()=>{try{await flush();await call('/auth/v1/logout','POST',undefined,true);sessionSave(null);location.reload();}catch(e){info(e.message);}});
    await mergePrompt();
  }
  form.onsubmit=async e=>{
    e.preventDefault();const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
    const inputs=form.querySelectorAll('input'),email=inputs[0].value.trim(),password=inputs[1].value;
    try{
      const signup=e.submitter?.value==='signup';
      const s=await call(signup?'/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+location.pathname):'/auth/v1/token?grant_type=password','POST',{email,password});
      if(!s.access_token){info('请查收邮箱确认邮件，确认后回到这里登录。');return;}
      sessionSave(s);sessionStorage.setItem('practice-open-account','1');location.reload();
    }catch(err){info(/email address not authorized|email.*not allowed/i.test(err.message)?'此站的验证邮件暂时仅能发送到项目团队邮箱，需配置公开发信服务。':err.message);}finally{buttons.forEach(b=>b.disabled=false);}
  };
  const ready=hydrate().catch(()=>info('账号同步暂未完成，本机资料仍可使用。'));
  const entry=document.getElementById('import-account');if(entry)entry.onclick=()=>ready.then(show);
  if(uid() && add && (location.hash==='#import'||sessionStorage.getItem('practice-import'))){sessionStorage.removeItem('practice-import');add.hidden=false;}
  if(sessionStorage.getItem('practice-open-account')){sessionStorage.removeItem('practice-open-account');ready.then(show);}
  window.addEventListener('online',()=>{if(uid())flush().catch(()=>{});});
  return {ready,db:scoped,storage,pushWorks,pushCourse};
})();
