// Same geometry for the locked layer and the outgoing image. All user ink stays
// on the transparent foreground, so erasing and blank detection ignore the guide.
function drawGuide(ctx,guide) {
  const {template,boxes=[]}=guide;
  ctx.save();
  ctx.strokeStyle='#8795a5';
  ctx.fillStyle='#627084';
  ctx.lineWidth=3;
  ctx.font='500 30px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  function box(x,y,w,h,r=16) {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.stroke();
  }
  function line(x,y,u,v) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  let frame=[56,48,1088,620];
  if (template==='web') {
    box(48,32,1104,660,24);
    line(48,100,1152,100);
    for(const x of [86,112,138]) {
      ctx.beginPath(); ctx.arc(x,66,6,0,Math.PI*2); ctx.fill();
    }
    frame=[62,110,1076,570];
  } else if (template==='phone') {
    box(344,28,512,1000,60);
    box(544,54,112,18,9);
    line(528,999,672,999);
    frame=[362,92,476,884];
  } else if (template==='motion') {
    ctx.setLineDash([10,12]); box(...frame,24); ctx.setLineDash([]);
    if (!boxes.length) box(110,260,214,162,22);
  } else if (template==='axes') {
    line(60,360,1140,360); line(600,680,600,40);
    for (const d of [-1,1]) {
      line(1140,360,1118,360+d*12);
      line(600,40,600+d*12,62);
    }
    ctx.fillText('x',1120,398); ctx.fillText('y',638,58);
  }
  const [left,top,width,height]=frame;
  for (const b of boxes) {
    const x=left+width*b.x/100,y=top+height*b.y/100,w=width*b.w/100,h=height*b.h/100;
    box(x,y,w,h);
    if(b.label && h>=32 && w>24) ctx.fillText(b.label,x+w/2,y+h/2,w-16);
  }
  ctx.restore();
}

function guideBackground(paper,guide) {
  if (!guide || (guide.template==='blank' && !guide.boxes?.length)) {
    paper.style.background='';
    return;
  }
  const layer=document.createElement('canvas');
  layer.width=1200;
  layer.height=guide.template==='phone'?1060:720;
  drawGuide(layer.getContext('2d'),guide);
  paper.style.background='url("'+layer.toDataURL()+'") top center / 100% auto no-repeat';
  layer.width=layer.height=1;
}
