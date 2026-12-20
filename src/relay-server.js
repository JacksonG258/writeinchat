// A single slot per tool result. No system-wide "latest" channel and no matching codes.
// Bounded geometry only. No remote resources, arbitrary SVG, HTML or script.
const guideTemplates=['blank','web','phone','motion','axes'];
const position={type:'integer',minimum:0,maximum:100};
const guideSchema={
  ...objectSchema({
    template:{type:'string',enum:guideTemplates},
    caption:{type:'string',maxLength:70,description:'One optional, user-facing invitation in their language, e.g. 画出卡片的运动路线. No tool instructions or IDs.'},
    boxes:{type:'array',maxItems:10,description:'Optional known objects. Percent coordinates inside the frame, origin top left. Leave the unknown part for the user.',
      items:{...objectSchema({x:position,y:position,w:position,h:position,label:{type:'string',maxLength:24}}),required:['x','y','w','h']}}
  }),required:['template'],
  description:'Optional editable-page underlay. web = browser, phone = phone, motion = empty stage with start card (or supply boxes), axes = coordinate plane, blank = plain. No private details.'
};
function checkedGuide(g) {
  const invalid=()=>{throw new RpcError(-32602,'Invalid canvas guide')};
  const fields=(v,keys)=>v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).every(k=>keys.includes(k));
  const label=(s,n)=>s===undefined || (typeof s==='string' && s.length<=n &&
    !/[<>\u0000-\u001f]|(?:canvas_id|submission_id|insert_canvas|update_writing_pad|open_writing_pad)|[a-f0-9]{8}-[a-f0-9-]{27}/i.test(s));
  if(!fields(g,['template','caption','boxes']) || !guideTemplates.includes(g.template) ||
    !label(g.caption,70) || (g.boxes!==undefined && (!Array.isArray(g.boxes) || g.boxes.length>10))) invalid();
  for (const b of g.boxes??[]) {
    if(!fields(b,['x','y','w','h','label']) || !label(b.label,24) ||
      ![b.x,b.y,b.w,b.h].every(Number.isInteger) || b.x<0 || b.y<0 || b.w<1 || b.h<1 ||
      b.x+b.w>100 || b.y+b.h>100) invalid();
  }
  return g;
}
function optionalGuide(args) {
  if(Object.keys(args).some(k=>k!=='guide')) throw new RpcError(-32602,'Unexpected canvas argument');
  return args.guide===undefined?null:{guide:checkedGuide(args.guide)};
}
// Only the latest follow-up guide is kept. Use a separate key from the return image.
async function sealGuide(id,guide) {
  const encode=text=>new TextEncoder().encode(text);
  const digest=await crypto.subtle.digest('SHA-256',encode('writeinchat:guide:'+id));
  const key=await crypto.subtle.importKey('raw',digest,'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode(JSON.stringify(guide)));
  return btoa(String.fromCharCode(...iv,...new Uint8Array(data)));
}
const relayRef = {channel:{type:'string',pattern:'^[a-f0-9]{64}$'}};
const relayTicket = { ...relayRef,ticket:idSchema };
const relayTools = [
  {
    name:'open_writing_pad', title:'双屏自由书写',
    description:'Open one paired pad for a user working across a computer and iPad (双屏自由书写、平板当电脑手写输入板). Include an optional guide when spatial input would help. Same chat card on both devices, no code. For later visual questions use update_writing_pad with this canvas_id instead of another card. Respond to received drawings in context. Never show IDs. For practice use begin_practice.',
    inputSchema:{...objectSchema(),properties:{guide:guideSchema}},annotations:appAction,
    _meta:{ui:{resourceUri:linkUri},'openai/outputTemplate':linkLegacy},
  },
  {
    name:'update_writing_pad',title:'更新平板底稿',
    description:'Send a new visual guide to the existing paired iPad in this conversation when another drawing would clarify a missing detail or the user wants a change. Use canvas_id only from the paired open_writing_pad result here. No new widget. Unsent strokes defer switching. Use blank to remove the guide. Do not echo arguments, assume receipt, or send an update just because an image arrived.',
    inputSchema:objectSchema({canvas_id:idSchema,guide:guideSchema}),annotations:appAction,
  },
  {
    name:'ink_link_status',title:'检查双屏连接',
    description:'Check this private writing pad or the receipt for one send.',
    inputSchema:{...objectSchema({...relayTicket,since:{type:'integer',minimum:0}}),required:['channel']},
    annotations:{readOnlyHint:true,openWorldHint:false},_meta:widgetTool,
  },
  {
    name:'ink_link_action',title:'同步双屏手写消息',
    description:'Update the receiver presence, offer a sealed drawing, claim it once, or confirm delivery.',
    inputSchema:{...objectSchema({...relayTicket,action:{type:'string',enum:['ready','offer','claim','sent','uncertain','cancel']},
      packet:{type:'string',maxLength:910000}}),required:['channel','action']},
    annotations:appAction,_meta:widgetTool,
  }
];

async function cleanRelay(db,now) {
  await db.batch([
    sql(db,'DELETE FROM handwriting_relay WHERE expires<=?',now),
    sql(db,"UPDATE handwriting_relay SET packet=NULL,phase='expired' WHERE packet IS NOT NULL AND deadline<=?",now)
  ]);
}

async function relayTool(db,owner,name,args,ctx,meta) {
  const now=Date.now();
  if (name==='open_writing_pad') {
    const initial=optionalGuide(args);
    const canvas_id=crypto.randomUUID();
    const channel=await sha256('writeinchat:relay:'+canvas_id);
    await sql(db,'INSERT INTO handwriting_relay(channel,owner,expires,guide_thread) VALUES(?,?,?,?)',
      channel,owner,now+86400000,await hostConversation(meta)).run();
    ctx.waitUntil(cleanRelay(db,now).catch(()=>console.warn('Relay cleanup deferred')));
    return {...toolContent('请在电脑和平板上打开同一条消息。'),
      structuredContent:{mode:'freehand',canvas_id,paired:true,...initial}};
  }
  if (name==='update_writing_pad') {
    if (!validateId(args.canvas_id) || Object.keys(args).length!==2) throw new RpcError(-32602,'Invalid pad');
    const sealed=await sealGuide(args.canvas_id,checkedGuide(args.guide));
    const key=await sha256('writeinchat:relay:'+args.canvas_id);
    const changed=await sql(db,'UPDATE handwriting_relay SET guide_revision=guide_revision+1,guide_packet=? '+
      'WHERE channel=? AND owner=? AND expires>? AND guide_thread IS ?',
      sealed,key,owner,now,await hostConversation(meta)).run();
    return changed.meta.changes ? toolContent('底稿已发送。') : {...toolContent('这块画板已不可用。'),isError:true};
  }
  const {channel,ticket,packet}=args;
  const action=name==='ink_link_status'?'status':args.action;
  if (!/^[a-f0-9]{64}$/.test(channel) || typeof channel!=='string' ||
      !(action==='ready' || (action==='status' && ticket===undefined) || validateId(ticket)) ||
      (action==='offer' && (typeof packet!=='string' || packet.length<44 || packet.length>910000 ||
        packet.length%4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(packet)))) throw new RpcError(-32602,'Invalid relay request');
  const where='channel=? AND owner=? AND expires>?';
  const ref=[channel,owner,now];
  const read=()=>sql(db,'SELECT seen,ticket,phase,deadline FROM handwriting_relay WHERE '+where,...ref).first();
  const result=phase=>dataContent({phase});
  if (action==='status' && args.since!==undefined) {
    if (ticket!==undefined || !Number.isSafeInteger(args.since) || args.since<0) throw new RpcError(-32602,'Invalid guide cursor');
    const row=await sql(db,'SELECT guide_revision AS revision, CASE WHEN guide_revision>? THEN guide_packet END AS guide FROM handwriting_relay WHERE '+where,args.since,...ref).first();
    return row ? {content:[],structuredContent:row} : result('closed');
  }
  if (action==='ready') {
    const res=await sql(db,'UPDATE handwriting_relay SET seen=? WHERE '+where,now,...ref).run();
    return result(res.meta.changes?'ready':'closed');
  }
  if (action==='claim') {
    // Only the winning conditional update may return the packet, even with two desktop tabs.
    const row=await sql(db,'SELECT packet FROM handwriting_relay WHERE '+where+
      " AND phase='offered' AND ticket=? AND deadline>?",...ref,ticket,now).first();
    if (!row?.packet) return result('unavailable');
    const won=await sql(db,"UPDATE handwriting_relay SET phase='claimed',packet=NULL,deadline=? WHERE "+
      where+" AND ticket=? AND phase='offered' AND deadline>?",now+45000,...ref,ticket,Date.now()).run();
    return won.meta.changes?{content:[],structuredContent:{phase:'claimed',packet:row.packet}}:result('unavailable');
  }
  if (action==='offer') {
    const offered=await sql(db,"UPDATE handwriting_relay SET ticket=?,packet=?,phase='offered',deadline=? WHERE "+
      where+" AND seen>? AND (ticket IS NULL OR ticket<>?) AND (phase NOT IN ('claimed','offered') OR deadline<=?)",
      ticket,packet,now+16000,...ref,now-36000,ticket,now).run();
    if (offered.meta.changes) {
      // Best-effort early removal if both clients disappear. Reads also enforce expiry.
      ctx.waitUntil(new Promise(resolve=>{
        const timer=setTimeout(resolve,17000);
        timer.unref?.();
      }).then(()=>
        sql(db,"UPDATE handwriting_relay SET packet=NULL,phase='expired' WHERE channel=? AND owner=? AND ticket=? AND phase='offered' AND deadline<=?",
          channel,owner,ticket,Date.now()).run()).catch(()=>console.warn('Relay expiry deferred')));
      return result('offered');
    }
  } else if (['sent','uncertain','cancel'].includes(action)) {
    const next=action==='cancel'?'cancelled':action;
    const changed=await sql(db,'UPDATE handwriting_relay SET phase=?,packet=NULL WHERE '+where+
      ' AND ticket=? AND phase=?',next,...ref,ticket,action==='cancel'?'offered':'claimed').run();
    if (changed.meta.changes) return result(next);
  } else if (action!=='status') throw new RpcError(-32602,'Unknown relay action');
  const row=await read();
  if (!row) return result('closed');
  if (action==='offer' && row.ticket!==ticket) return result(row.seen<=now-36000?'offline':'busy');
  if (ticket && ticket!==row.ticket) return result('unknown');
  if (row.deadline<=now && ['claimed','offered'].includes(row.phase)) return result(row.phase==='claimed'?'uncertain':'expired');
  return dataContent({phase:row.phase,...(row.phase==='offered'?{ticket:row.ticket}:{})});
}
