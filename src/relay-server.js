// A single slot per tool result. No system-wide "latest" channel and no matching codes.
const relayRef = {channel:{type:'string',pattern:'^[a-f0-9]{64}$'}};
const relayTicket = { ...relayRef,ticket:idSchema };
const relayTools = [
  {
    name:'open_writing_pad', title:'双屏自由书写',
    description:'For two-device FREE handwriting (双屏自由书写、平板当电脑手写输入板、连续手写回复), open one linked pad in this conversation. The same card receives on computer and writes on iPad. No code. Only the sent drawing is relayed, drafts stay local. Respond to each received image in context. Do not open a second board, grade, or reveal IDs. For two-device exercises use begin_practice.',
    inputSchema:objectSchema(),annotations:appAction,
    _meta:{ui:{resourceUri:linkUri},'openai/outputTemplate':linkLegacy},
  },
  {
    name:'ink_link_status',title:'检查双屏连接',
    description:'Check this private writing pad or the receipt for one send.',
    inputSchema:{...objectSchema(relayTicket),required:['channel']},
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

async function relayTool(db,owner,name,args,ctx) {
  const now=Date.now();
  if (name==='open_writing_pad') {
    if (Object.keys(args).length) throw new RpcError(-32602,'No arguments expected');
    const canvas_id=crypto.randomUUID();
    const channel=await sha256('writeinchat:relay:'+canvas_id);
    await sql(db,'INSERT INTO handwriting_relay(channel,owner,expires) VALUES(?,?,?)',
      channel,owner,now+86400000).run();
    ctx.waitUntil(cleanRelay(db,now).catch(()=>console.warn('Relay cleanup deferred')));
    return {...toolContent('请在电脑和平板上打开同一条消息。'),
      structuredContent:{mode:'freehand',canvas_id,paired:true}};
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
