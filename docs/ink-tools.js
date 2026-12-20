// Shared controls and editing primitives for embedded boards and the public demo.
const inkTools = (() => {
  const pens=['#302924','#2360ce','#cf3539','#008569','#8748ba','#d35b09'];
  const markers=['#ffcd18','#55d8ff','#ff77ae','#6add82','#b594ff','#ff9748'];
  const labels=['墨黑','蓝色','红色','绿色','紫色','橙色'];
  const lights=['柠檬黄','天蓝','粉色','薄荷绿','淡紫','杏橙'];
  const colors = new Set([...pens,...markers]);
  function color(value) { return colors.has(value) ? value : pens[0]; }

  // Keep deleted strokes out of serialized drafts. An eraser sweep or clear
  // is a single reversible edit, interleaved with ordinary additions.
  function history(items) {
    const removals=[], future=[];
    function remove(matches, group) {
      const list=items();
      for (let i=list.length-1;i>=0;i--) {
        if (!matches(list[i])) continue;
        if (!group.removed.length) {
          removals.push(group);
          future.length=0;
        }
        group.removed.push([i,list[i]]);
        list.splice(i,1);
      }
      group.after=list.length;
    }
    function undo() {
      const list=items(), group=removals.at(-1);
      if (group?.after===list.length) {
        for (let i=group.removed.length-1;i>=0;i--) {
          const [index,stroke]=group.removed[i];
          list.splice(index,0,stroke);
        }
        future.push(removals.pop());
      } else if (list.length) future.push({stroke:list.pop()});
    }
    function redo() {
      const list=items(), edit=future.pop();
      if (!edit) return;
      if (edit.stroke) list.push(edit.stroke);
      else {
        for (const [index] of edit.removed) list.splice(index,1);
        removals.push(edit);
      }
    }
    return {future,undo,redo,remove,
      canUndo:()=>!!(items().length || removals.length),
      reset(){removals.length=future.length=0;},
      clear(){remove(()=>true,{removed:[]});}
    };
  }

  // Hit-test the swept eraser in sheet coordinates, including sparse pointer events.
  function crossed(ctx,path,width,a,b,radius) {
    ctx.lineWidth=width+2*radius;
    const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,radius)));
    for (let i=0;i<=steps;i++) {
      const t=i/steps;
      if (ctx.isPointInStroke(path,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)) return true;
    }
    return false;
  }

  // Keep the footprint outside both the exported bitmap and the scrolling paper.
  function eraserCursor(canvas,host,listen) {
    const layer=document.createElement('div'), ring=document.createElement('div');
    layer.className='eraser-preview';
    layer.setAttribute('aria-hidden','true');
    layer.hidden=true;
    layer.append(ring);
    host.append(layer);
    function hide(){
      if(layer.hidden)return;
      layer.hidden=true;
      canvas.classList.remove('erasing');
    }
    function show(event,width,frame=canvas.getBoundingClientRect()){
      const {clientX:x,clientY:y}=event;
      if(!width || x<frame.left || x>=frame.right || y<frame.top || y>=frame.bottom)return hide();
      if(layer.hidden){
        layer.hidden=false;
        canvas.classList.add('erasing');
      }
      const box=layer.getBoundingClientRect();
      if(x<box.left || x>=box.right || y<box.top || y>=box.bottom)return hide();
      ring.style.width=ring.style.height=width+'px';
      ring.style.transform='translate('+(x-box.left-width/2)+'px,'+(y-box.top-width/2)+'px)';
    }
    canvas.addEventListener('pointerleave',hide);
    listen('blur',hide);
    listen('resize',hide);
    return {show,hide};
  }

  function mount({button,widths,ui,choose,clear,canClear,locked,listen}) {
    const panel=document.createElement('div');
    panel.className='ink-menu';
    panel.hidden=true;
    panel.setAttribute('role','group');
    ui.attr(panel,'aria-label','书写选项');
    ui.attr(button,'aria-label','书写选项');
    ui.attr(button,'title','书写选项');
    button.setAttribute('aria-expanded','false');
    button.closest('.palette,.tools').after(panel);
    const selected={pen:0,marker:0};
    let brush='pen', rubber='pixel', tool='pen';
    function option(parent,key,title,fn) {
      const el=document.createElement('button');
      el.type='button';
      el.dataset.tool=key;
      ui.text(el,title);
      el.onclick=()=>{if(!locked())fn();};
      parent.append(el);
      return el;
    }
    function row(name) {
      const group=document.createElement('div');
      group.className=name;
      panel.append(group);
      return group;
    }
    const type=row('ink-segments');
    const pen=option(type,'pen','笔',()=>set('pen','pen'));
    const marker=option(type,'marker','荧光笔',()=>set('pen','marker'));
    const swatches=row('ink-swatches');
    const chips=pens.map((_,i)=>{
      const chip=document.createElement('button');
      chip.type='button';
      chip.onclick=()=>{
        if (locked()) return;
        selected[brush]=i;
        set('pen',brush);
        close();
      };
      swatches.append(chip);
      return chip;
    });
    panel.append(widths);
    const erasers=row('ink-segments');
    const pixel=option(erasers,'pixel','局部擦除',()=>set('eraser','pixel'));
    const whole=option(erasers,'whole','整笔擦除',()=>set('eraser','whole'));
    const wipe=option(panel,'clear','清空本页',()=>{close();clear();});
    wipe.id='clear';
    const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
    function render() {
      const mark=brush==='marker';
      const palette=mark?markers:pens;
      button.style.setProperty('--ink-chip',palette[selected[brush]]);
      button.dataset.brush=brush;
      press(pen,tool==='pen'&&!mark);
      press(marker,tool==='pen'&&mark);
      press(pixel,tool==='eraser'&&rubber==='pixel');
      press(whole,tool==='eraser'&&rubber==='whole');
      for (const [i,chip] of chips.entries()) {
        const name=(mark?lights:labels)[i];
        chip.style.setProperty('--ink-chip',palette[i]);
        chip.dataset.color=palette[i];
        ui.attr(chip,'aria-label',name);
        ui.attr(chip,'title',name);
        press(chip,i===selected[brush]);
      }
      wipe.disabled=!canClear();
    }
    function set(next,value) {
      tool=next;
      if (next==='pen') brush=value||brush;
      else rubber=value||rubber;
      render();
      choose(tool,brush,rubber);
    }
    function close() {
      panel.hidden=true;
      button.setAttribute('aria-expanded','false');
    }
    function place(){
      if(panel.hidden)return;
      const rect=button.getBoundingClientRect();
      const clamp=(v,max)=>Math.max(6,Math.min(max-6,v));
      panel.style.left=clamp(rect.left+rect.width/2-panel.offsetWidth/2,innerWidth-panel.offsetWidth)+'px';
      const above=rect.top-panel.offsetHeight-12;
      panel.style.top=clamp(above>=6?above:rect.bottom+12,innerHeight-panel.offsetHeight)+'px';
    }
    button.onclick=()=>{
      if (!panel.hidden) return close();
      if (locked()) return;
      render();
      panel.hidden=false;
      button.setAttribute('aria-expanded','true');
      place();
      panel.querySelector('[data-tool][aria-pressed=true]').focus({preventScroll:true});
    };
    const outside=e=>{if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target)) close();};
    listen('pointerdown',outside);
    listen('focusin',outside);
    listen('resize',place);
    listen('scroll',place);
    listen('keydown',e=>{
      if (!panel.hidden && e.key==='Escape') {close();button.focus({preventScroll:true});}
    });
    render();
    return {set,close, get marker(){return brush==='marker';},get whole(){return rubber==='whole';},
      get color(){return (brush==='marker'?markers:pens)[selected[brush]];}};
  }
  return {history,crossed,mount,color,eraserCursor};
})();
