// Both devices open the same tool result. The D1 row holds a one-way channel
// identifier and, only while awaiting a receiver, an authenticated ciphertext.
async function createInkLink(id) {
  if (!globalThis.crypto?.subtle) return null;
  const utf8=s=>new TextEncoder().encode(s);
  const digest=s=>crypto.subtle.digest('SHA-256',utf8(s+id));
  const channel=Array.from(new Uint8Array(await digest('writeinchat:relay:')),b=>b.toString(16).padStart(2,'0')).join('');
  const key=await crypto.subtle.importKey('raw',await digest('writeinchat:paper:'),'AES-GCM',false,['encrypt','decrypt']);
  const algorithm=(iv,ticket)=>({name:'AES-GCM',iv,additionalData:utf8(ticket)});
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  function base64(data) {
    let s='';
    for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));
    return btoa(s);
  }
  // Stable wire IDs. Codes 1 and 2 remain the original unlined PNG and JPEG.
  const papers=[null,'grid','ruled','dotted','fine','graph','isometric','cornell','staff','english','tian','mi'];
  async function seal(sheet,ticket) {
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const image=bytes(sheet.image);
    const plain=new Uint8Array(1+image.length);
    plain[0]=2*Math.max(0,papers.indexOf(sheet.paper))+(sheet.mime_type==='image/png'?1:2);
    plain.set(image,1);
    const encrypted=await crypto.subtle.encrypt(algorithm(iv,ticket),key,plain);
    const packet=new Uint8Array(12+encrypted.byteLength);
    packet.set(iv);
    packet.set(new Uint8Array(encrypted),12);
    return base64(packet);
  }
  async function unseal(packet,ticket) {
    const data=bytes(packet);
    const plain=new Uint8Array(await crypto.subtle.decrypt(algorithm(data.slice(0,12),ticket),key,data.slice(12)));
    if(!plain[0] || plain[0]>papers.length*2)throw Error('Invalid image');
    return {image:base64(plain.subarray(1)),paper:papers[Math.floor((plain[0]-1)/2)],mime_type:plain[0]%2?'image/png':'image/jpeg'};
  }
  async function call(action,ticket,packet,since) {
    const name=action?'ink_link_action':'ink_link_status';
    const args={channel,...(since===undefined?{}:{since}),...(action?{action}:{}),...(ticket?{ticket}:{}),...(packet?{packet}:{})};
    const result=legacyBridge?await window.openai.callTool(name,args):
      await rpc('tools/call',{name,arguments:args},6000);
    if(result?.isError)throw Error('Link error');
    return result?.structuredContent??JSON.parse(result.content[0].text);
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function send(sheet,attempt) {
    const ticket=crypto.randomUUID();
    const packet=await seal(sheet,ticket);
    if (disposed || attempt.expired) throw Error('发送超时');
    let phase, accepted=false;
    const started=Date.now();
    // A lost acknowledgement must never trigger a second transport.
    try { phase=(await call('offer',ticket,packet)).phase; }
    catch {
      // Recover a lost receipt without sending the picture again.
      accepted=true;
      try { phase=(await call(null,ticket)).phase; }
      catch { throw Error('发送超时'); }
    }
    if (phase==='busy') throw Error('请等待上一张手写消息发送完成。');
    let claimed=false;
    while (!attempt.expired && !disposed && Date.now()-started<40000) {
      if (phase==='sent') return 'desktop';
      if (phase==='expired' || phase==='cancelled' || (!accepted && ['offline','closed'].includes(phase))) {
        ui.text(message, '电脑未接收，正从此设备发送…');
        await sendImage(sheet,attempt);
        return 'local';
      }
      if (!['claimed','offered'].includes(phase)) break;
      accepted=true;
      claimed ||= phase==='claimed';
      ui.text(message, claimed?'电脑正在发送…':'正在连接电脑…');
      await wait(claimed?900:650);
      if (disposed || attempt.expired) break;
      const cancel=!claimed && Date.now()-started>7600;
      try { phase=(await call(cancel?'cancel':null,ticket)).phase; }
      catch { /* Query this ticket again. Never re-offer it. */ }
    }
    throw Error('发送超时');
  }

  let pollGuides, watching=false;
  function visibility() {
    if (!pollGuides) return;
    const active=!disposed && !suspended && !document.hidden && (visible || fullscreen);
    if (active && !watching) void pollGuides();
    watching=active;
  }
  function watchGuides(since) {
    const guideKey=digest('writeinchat:guide:').then(hash=>crypto.subtle.importKey('raw',hash,'AES-GCM',false,['decrypt']));
    let idle=0,failed=false;
    pollGuides=createStatusPoll(async()=>{
      if (disposed || suspended || (!visible && !fullscreen)) return;
      try {
        const state=await call(null,null,null,since);
        if (disposed) return;
        if (state.phase==='closed') {
          ui.text(byId('guide-state'),'底稿同步已结束');
          return;
        }
        if (failed) {failed=false;showGuide();}
        if (state.guide && state.revision>since) {
          const data=bytes(state.guide);
          const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},await guideKey,data.slice(12));
          receiveGuide({revision:state.revision,guide:JSON.parse(new TextDecoder().decode(raw))});
          since=state.revision;
          idle=0;
        }
        return ++idle<24?2500:10000;
      } catch(error) {
        if (!disposed && !pendingGuide) {
          failed=true;
          ui.text(byId('guide-state'),'底稿同步中断，正在重试');
        }
        throw error;
      }
    });
    visibility();
  }

  function listen() {
    const toggle=byId('link-toggle');
    const main=document.querySelector('main');
    main.classList.add('receiving');
    toggle.hidden=false;
    let until=Date.now()+900000,lastReady=0,paused=false,lastSend=0;
    let acknowledged;
    function state(label,kind='waiting') {
      ui.text(message, label);
      main.dataset.link=kind;
    }
    function stop(label) {
      paused=true;
      ui.text(toggle, '继续接收');
      state(label,'paused');
    }
    async function confirm() {
      if (!acknowledged) return;
      const {ticket,phase}=acknowledged;
      await call(phase,ticket);
      acknowledged=null;
    }
    const run=createStatusPoll(async()=>{
      if (disposed || suspended) return;
      if (acknowledged) { await confirm(); }
      if (paused) return;
      if (Date.now()>until) return stop('双屏已暂停');
      try {
        if (Date.now()-lastReady>16000) {
          if ((await call('ready')).phase==='closed') {
            stop('连接已过期，请重新开启双屏书写');
            toggle.hidden=true;
            return;
          }
          lastReady=Date.now();
        }
        const offer=await call();
        if (disposed || suspended || document.hidden || paused) return;
        if (offer.phase!=='offered') {
          if (Date.now()-lastSend>10000) state('等待 iPad 发送','ready');
          return Date.now()>until-780000?4200:2200;
        }
        toggle.disabled=true;
        const {ticket}=offer;
        const claim=await call('claim',ticket);
        if (!claim.packet) return 2000;
        let phase='uncertain';
        try {
          state('正在发送…');
          const image=await unseal(claim.packet,ticket);
          if (disposed || suspended || document.hidden) throw Error('Chat is not active');
          const attempt={expired:false};
          let deadline;
          try {
            await Promise.race([
              sendImage(image,attempt),
              new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('发送超时')),28000)})
            ]);
          } finally { attempt.expired=true; clearTimeout(deadline); }
          phase='sent';
          state('手写内容已发送','ready');
        } catch { state('未能确认发送，请检查原对话','paused'); }
        lastSend=Date.now();
        until=lastSend+900000;
        acknowledged={ticket,phase};
        await confirm();
        return 1800;
      } catch(error) {
        state('正在重新连接…');
        throw error;
      } finally { toggle.disabled=false; }
    });
    toggle.onclick=()=>{
      if (!paused) return stop('已暂停接收');
      paused=false;
      until=Date.now()+900000;
      lastReady=lastSend=0;
      ui.text(toggle, '暂停接收');
      state('正在连接…');
      void run();
    };
    state('正在连接…');
    void run();
  }
  return {listen,send,watchGuides,visibility};
}
