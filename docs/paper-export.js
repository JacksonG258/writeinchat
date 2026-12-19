// Geometry follows paper.css. Work in sheet coordinates, independent of device pixels.
const paperExport = (() => {
  const defaults = new Set(['graph','isometric','staff','english','tian','mi']);
  function draw(ctx, style, w, h, unit) {
    if (!style || style === 'blank' || !(unit > 0)) return;
    const light='#d4d8de', guide='#a8b0bb', strong='#858e9a';
    const weight=unit/32;
    ctx.save();
    ctx.lineCap='butt';
    ctx.lineWidth=weight;
    function line(x,y,endX,endY,color=light) {
      ctx.strokeStyle=color;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(endX,endY);
      ctx.stroke();
    }
    const row=(y,color)=>line(0,y,w,y,color);
    const col=(x,color)=>line(x,0,x,h,color);
    const repeat=(start,step,end,paint)=>{
      for(let p=start%step-step;p<=end;p+=step) paint(p);
    };
    const mid=w/2;
    if (style==='staff' || style==='english') {
      const staff=style==='staff', period=unit*(staff?2.8:2.5);
      for(let y=0;y<h;y+=period) {
        for(const fraction of staff?[.2,.35,.5,.65,.8]:[.15,.35,.55,.75])
          row(y+fraction*period+weight/2, fraction===.55?strong:guide);
      }
    } else if (style==='dotted') {
      const step=unit*.75;
      ctx.fillStyle=guide;
      repeat(mid,step,w,x=>{
        for(let y=step/2;y<h;y+=step) {
          ctx.beginPath();ctx.arc(x,y,weight*1.25,0,2*Math.PI);ctx.fill();
        }
      });
    } else if (style==='isometric') {
      const step=unit*.866025;
      repeat(mid,step,w,x=>col(x+weight/2));
      repeat(0,unit,h+w/1.73205,y=>{
        for(const sign of [-1,1]) {
          const rise=sign*w/1.73205;
          line(0,y+Math.max(0,-rise)-w/3.4641,w,y+Math.max(0,rise)-w/3.4641);
        }
      });
    } else if (style==='tian' || style==='mi') {
      const size=2*unit;
      repeat(mid-unit,size,w,x=>{
        col(x+weight/2,guide);
        col(x+unit);
        if(style==='mi') for(let y=0;y<h;y+=size) {
          line(x,y,x+size,y+size);
          line(x,y+size,x+size,y);
        }
      });
      for(let y=0;y<h;y+=size) {row(y+weight/2,guide);row(y+unit);}
    } else {
      const step=style==='fine'?unit/2:unit;
      if(style==='graph') {
        col(mid,strong);row(h/2,strong);
      }
      if(style==='cornell') {
        line(w*.26,0,w*.26,h*.8,guide);row(h*.8,guide);
      }
      if(style!=='ruled' && style!=='cornell')
        repeat(style==='graph'?mid:mid-step/2,step,w,x=>col(x+weight/2));
      repeat(style==='graph'?h/2:0,step,h,y=>row(y+weight/2));
    }
    ctx.restore();
  }
  return {draw, enabled:style=>defaults.has(style)};
})();
