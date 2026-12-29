// Standalone sandbox. Its history lives only in this page, without an MCP bridge.
(() => {
  const el=id=>document.getElementById(id);
  const pad=el('pad'), ctx=pad.getContext('2d'), preview=el('image');
  const local=(en,cn)=>document.documentElement.lang==='zh-CN'?cn:en;
  const labels={
    pad:['Draw here','在这里书写'], pen:['Pen','画笔'],eraser:['Eraser','橡皮'],
    undo:['Undo','撤销'],redo:['Redo','重做'],width:['Stroke width','粗细'],
    papers:['Paper styles','纸张样式'],image:['Ink preview','笔迹预览']
  };
  for(const [id,names] of Object.entries(labels)){
    el(id).setAttribute('aria-label',local(...names));
    el(id).title=local(...names);
  }

  // A starter drawing is one undoable item. It can also be partially erased.
  const ridge=new Path2D([
    'M17 175 Q44 161 67 143 L85 150 L140 94 L159 104 L216 39 Q221 32 225 39 L294 118 L320 96 L375 142 L396 137 L466 176',
    'M186 73 L207 65 L218 77 L228 61 L250 68 M117 117 L139 111 L152 119 L159 104',
    'M284 130 L294 118 M305 111 L316 118 L328 111 L341 114',
    'M38 183 Q105 151 181 169 T323 172 Q380 147 449 186',
    'M201 174 C161 191 296 181 246 200 Q214 207 205 218 M219 175 C200 189 323 180 283 204 L262 218',
    'M290 50 q9 -6 17 2 q3 -9 13 -10 M354 65 q7 -4 12 2 q4 -7 9 -7'
  ].join(' '));
  for(const [x,y,s] of [[90,168,.85],[63,176,.53],[379,166,1],[410,171,.65],[349,168,.42]]){
    ridge.addPath(new Path2D('M0 0V-77 M-12 -53L0 -77L12 -53M-17 -34L0 -59L17 -34M-21 -13L0 -42L21 -13'),
      new DOMMatrix().translate(x,y).scale(s));
  }
  const sun=new Path2D();
  sun.arc(137,51,22,0,Math.PI*2);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    sun.moveTo(137+30*Math.cos(a),51+30*Math.sin(a));
    sun.lineTo(137+36*Math.cos(a),51+36*Math.sin(a));
  }
  const history=[{sample:true}];
  const edits=inkTools.history(()=>history);
  const future=edits.future;
  const sizes={pen:4,marker:24,eraser:26};
  let mode='pen', active=null, frame=0;
  // Fit the original coordinate system on rotation, preserving the entire drawing.
  const base={width:pad.clientWidth,height:pad.clientHeight};
  const samplePath=new Path2D();
  const k=Math.min((base.width-16)/480,(base.height-16)/240);
  const fit=new DOMMatrix().translate((base.width-480*k)/2,(base.height-240*k)/2).scale(k);
  samplePath.addPath(ridge,fit);
  samplePath.addPath(sun,fit);
  let scale=1, left=0, top=0;
  function resize(){
    const w=pad.clientWidth,h=pad.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,3);
    pad.width=Math.round(w*ratio);
    pad.height=Math.round(h*ratio);
    scale=Math.min(w/base.width,h/base.height);
    left=(w-scale*base.width)/2;
    top=(h-scale*base.height)/2;
    ctx.setTransform(ratio*scale,0,0,ratio*scale,left*ratio,top*ratio);
    ctx.lineCap=ctx.lineJoin='round';
    render();
  }
  function paint(item){
    ctx.globalCompositeOperation='source-over';
    ctx.strokeStyle='#252321';
    if(item.clear){
      ctx.save();ctx.resetTransform();ctx.clearRect(0,0,pad.width,pad.height);ctx.restore();
    }else if(item.sample){
      ctx.save();
      const k=Math.min((base.width-16)/480,(base.height-16)/240);
      ctx.translate((base.width-480*k)/2,(base.height-240*k)/2);
      ctx.scale(k,k);
      ctx.lineWidth=2.7;
      ctx.stroke(ridge);
      ctx.strokeStyle='#df481d';
      ctx.stroke(sun);
      ctx.restore();
    }else{
      if(item.erase)ctx.globalCompositeOperation='destination-out';
      else {
        if(item.marker)ctx.globalCompositeOperation='destination-over';
        ctx.strokeStyle=item.color+(item.marker?'70':'');
      }
      ctx.lineWidth=item.width;
      ctx.stroke(item.path);
    }
  }
  function render(){
    paint({clear:true});
    for(const item of history)paint(item);
    if(active&&!active.group)paint(active);
    frame=0;
    el('undo').disabled=!edits.canUndo();
    el('redo').disabled=!future.length;
    el('preview').disabled=!history.some(item=>!item.erase);
  }
  function commit(item){
    history.push(item);
    future.length=0;
    render();
  }
  const point=e=>{
    const box=pad.getBoundingClientRect();
    return [(e.clientX-box.left-left)/scale,(e.clientY-box.top-top)/scale];
  };
  function trace(x,y) {
    if(!active.group){active.path.lineTo(x,y);return;}
    const next={x,y};
    ctx.save();
    ctx.resetTransform();
    edits.remove(item=>!item.erase && inkTools.crossed(ctx,item.sample?samplePath:item.path,
      item.width||2.7*k,active.last,next,active.width/2),active.group);
    ctx.restore();
    active.last=next;
  }
  const footprint=inkTools.eraserCursor(pad,pad.parentElement,(type,fn)=>window.addEventListener(type,fn));
  pad.onpointerdown=e=>{
    if(active || e.button!==0)return;
    pad.setPointerCapture(e.pointerId);
    const [x,y]=point(e);
    const path=new Path2D();
    path.moveTo(x,y);path.lineTo(x+.01,y);
    const erase=mode==='eraser';
    active={id:e.pointerId,path,erase,color:tools.color,marker:!erase&&tools.marker,width:sizes[currentSize()]/scale};
    if(erase)footprint.show(e,sizes.eraser);
    if(erase&&tools.whole) {
      active.group={removed:[]};
      active.last={x,y};
      trace(x,y);
    }
    render();
  };
  pad.onpointermove=e=>{
    if(mode==='eraser' && (active ? active.id===e.pointerId : e.pointerType!=='touch'))
      footprint.show(e,active?active.width*scale:sizes.eraser);
    if(active?.id!==e.pointerId)return;
    const samples=e.getCoalescedEvents?.();
    for(const sample of samples?.length?samples:[e])trace(...point(sample));
    if(!frame)frame=requestAnimationFrame(render);
  };
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(active?.id!==e.pointerId)return;
    footprint.hide();
    if(e.type==='pointerup')trace(...point(e));
    const item=active; active=null;
    cancelAnimationFrame(frame);
    if(item.group)render();else commit(item);
  };
  const names={"书写选项": "Writing options", "笔": "Pen", "荧光笔": "Highlighter", "局部擦除": "Pixel eraser", "整笔擦除": "Stroke eraser", "清空本页": "Clear page", "墨黑": "Black", "蓝色": "Blue", "红色": "Red", "绿色": "Green", "紫色": "Purple", "橙色": "Orange", "柠檬黄": "Yellow", "天蓝": "Sky blue", "粉色": "Pink", "薄荷绿": "Mint", "淡紫": "Lilac", "杏橙": "Apricot"};
  const translate=name=>local(names[name],name);
  const currentSize=()=>mode==='eraser'?'eraser':tools.marker?'marker':'pen';
  const tools=inkTools.mount({
    button:el('ink-options'),widths:el('width').parentElement,
    ui:{attr:(el,key,value)=>el.setAttribute(key,translate(value)),text:(el,value)=>el.textContent=translate(value)},
    locked:()=>!!active,canClear:()=>history.some(item=>!item.erase),
    listen:(type,handler)=>window.addEventListener(type,handler),
    clear:()=>{edits.clear();render();},
    choose(next,brush,rubber){
      footprint.hide();
      mode=next;
      for(const name of ['pen','eraser'])el(name).setAttribute('aria-pressed',String(mode===name));
      const title=translate(brush==='marker'?'荧光笔':'笔');
      el('pen').querySelector('span').textContent=title;
      el('pen').setAttribute('aria-label',title);
      el('pen').title=title;
      el('eraser').classList.toggle('whole',rubber==='whole');
      const key=currentSize();
      el('width').min=key==='pen'?1:6;
      el('width').max=key==='pen'?14:64;
      el('width').value=sizes[key];
      el('width').parentElement.querySelector('output').value=sizes[key];
    }
  });
  for(const name of ['pen','eraser'])el(name).onclick=()=>{
    if(mode===name)el('ink-options').click();else tools.set(name);
  };
  el('width').oninput=e=>{
    sizes[currentSize()]=Number(e.target.value);
    document.querySelector('output').value=e.target.value;
  };
  el('undo').onclick=()=>{if(!active){edits.undo();render();}};
  el('redo').onclick=()=>{if(!active){edits.redo();render();}};
  el('preview').onclick=()=>{
    preview.width=pad.width;preview.height=pad.height;
    const out=preview.getContext('2d');
    out.fillStyle='white';out.fillRect(0,0,pad.width,pad.height);
    if(include.checked) paperExport.draw(out,el('demo').dataset.paper,pad.width,pad.height,
      parseFloat(getComputedStyle(pad.parentElement).getPropertyValue('--grid'))*pad.width/pad.clientWidth);
    out.drawImage(pad,0,0);
    el('download').href=preview.toDataURL();
    document.querySelector('dialog').showModal();
  };
  el('resume').onclick=()=>document.querySelector('dialog').close();
  const toggle=el('paper-toggle'), menu=el('papers');
  function reveal(visible){
    menu.hidden=!visible;
    toggle.setAttribute('aria-expanded',String(visible));
    if(visible)menu.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  const options={
    blank:['Blank','空白纸'],grid:['Grid','方格纸'],ruled:['Ruled','横线纸'],dotted:['Dotted','点阵纸'],
    fine:['Fine grid','细方格'],graph:['Graph','坐标纸'],isometric:['Isometric','等距网格'],cornell:['Cornell','康奈尔笔记'],
    staff:['Music staff','五线谱'],english:['Handwriting','英文四线格'],tian:['Tian grid','田字格'],mi:['Mi grid','米字格']
  };
  const option=document.createElement('label'), include=document.createElement('input');
  include.type='checkbox';
  include.id='include-paper';
  option.append(local('Include paper in preview and download','预览和下载时包含背景'),include);
  const overrides=new Map();
  include.onchange=()=>overrides.set(el('demo').dataset.paper,include.checked);
  function select(id){
    include.disabled=id==='blank';
    include.checked=overrides.get(id)??paperExport.enabled(id);
    el('demo').dataset.paper=toggle.querySelector('i').dataset.pattern=id;
    toggle.querySelector('span').textContent=local(...options[id]);
    toggle.setAttribute('aria-label',local(...labels.papers)+' · '+local(...options[id]));
    for(const button of menu.querySelectorAll("button"))button.setAttribute('aria-pressed',String(id===button.value));
  }
  for(const [id,names] of Object.entries(options)){
    const button=document.createElement('button'), tile=document.createElement('i');
    tile.dataset.pattern=button.value=id;
    button.append(tile,local(...names));
    button.onclick=()=>{select(id);reveal(false);toggle.focus({preventScroll:true});};
    menu.append(button);
  }
  menu.append(option);
  select('dotted');
  toggle.onclick=()=>reveal(menu.hidden);
  document.addEventListener('pointerdown',e=>{
    if(!menu.hidden&&!menu.contains(e.target)&&!toggle.contains(e.target)){
      reveal(false);
      if(e.target===pad)e.stopPropagation();
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(!menu.hidden&&e.key==='Escape'){reveal(false);toggle.focus({preventScroll:true});}
  });
  new ResizeObserver(resize).observe(pad);
  resize();
})();

// Examples work offline, including a manual selection fallback for local files.
(() => {
  const zh=document.documentElement.lang==='zh-CN';
  const example=document.getElementById('example');
  const copy=document.getElementById('copy');
  const choices=document.querySelectorAll('[data-example]');
  const label=copy.textContent;
  let reset;
  for(const choice of choices)choice.onclick=()=>{
    for(const button of choices)button.setAttribute('aria-pressed',String(button===choice));
    example.textContent=zh?choice.dataset.exampleZh:choice.dataset.example;
    copy.textContent=label;
  };
  copy.onclick=async()=>{
    const text=example.textContent;
    try{
      await navigator.clipboard.writeText(text);
      if(text!==example.textContent)return;
      copy.textContent=zh?'已复制':'Copied';
    }catch{
      if(text!==example.textContent)return;
      const range=document.createRange();
      range.selectNodeContents(example);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent=zh?'请手动复制':'Copy manually';
    }
    clearTimeout(reset);
    reset=setTimeout(()=>copy.textContent=label,2400);
  };
})();
