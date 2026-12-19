// Paper is a visual aid only. Never modify the ink bitmap or its history.
const paperStyle = (() => {
  const root = document.documentElement;
  const picker = document.getElementById('paper-style');
  const fallback = root.classList.contains('freehand') ? 'blank' : 'grid';
  const labels = /* PAPER_STYLES */ {};
  const valid = value => Object.hasOwn(labels,value);
  const menu = document.getElementById('paper-menu');
  document.body.append(menu);
  const buttons = Object.entries(labels).map(([id,label]) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.value = id;
    const sample = document.createElement('span');
    sample.dataset.pattern = id;
    sample.setAttribute('aria-hidden','true');
    const name = document.createElement('span');
    ui.text(name,label);
    item.append(sample,name);
    menu.append(item);
    return item;
  });
  const choices = new Map();
  let key, requested;

  function show(value) {
    picker.value = valid(value) ? value : fallback;
    root.dataset.paper = picker.value;
    picker.firstElementChild.dataset.pattern = picker.value;
    for (const item of buttons) item.setAttribute('aria-pressed',String(item.value === picker.value));
    const description = {id:'纸张样式 · {style}',args:{style:labels[picker.value]}};
    ui.attr(picker,'title',description);
    ui.attr(picker,'aria-label',description);
  }
  function open(id, style) {
    if (!id) return;
    key = 'writeinchat:paper:' + id;
    let chosen = choices.get(key);
    if (!chosen) {
      try { chosen = localStorage.getItem(key); } catch { /* In-memory only. */ }
    }
    show(valid(chosen) ? chosen : style ?? requested);
  }
  function bind(data) {
    if (valid(data?.paper_style)) requested = data.paper_style;
    if (data?.exercise_id) open(data.exercise_id + ':' + (data.page || 1));
    else if (data?.bound_session && !key) open(data.bound_session);
  }
  function close(restoreFocus = false) {
    menu.hidden = true;
    picker.setAttribute('aria-expanded','false');
    if (restoreFocus) picker.focus({preventScroll:true});
  }
  function place() {
    if (menu.hidden) return;
    const box = picker.getBoundingClientRect();
    menu.style.left = Math.max(8,Math.min(box.right-menu.offsetWidth+8, innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top = Math.max(8,Math.min(box.bottom+6,innerHeight-menu.offsetHeight-8))+'px';
  }
  picker.addEventListener('click', () => {
    if (!menu.hidden) return close();
    menu.hidden = false;
    picker.setAttribute('aria-expanded','true');
    place();
    const active = buttons.find(item=>item.value === picker.value);
    active.focus({preventScroll:true});
    menu.scrollTop = active.offsetTop - (menu.clientHeight-active.offsetHeight)/2;
  });
  menu.addEventListener('click',event => {
    const item = event.target.closest('button');
    if (!item) return;
    show(item.value);
    close(true);
    if (!key) return;
    choices.set(key,picker.value);
    try { localStorage.setItem(key,picker.value); } catch { /* In-memory only. */ }
  });
  menu.addEventListener('keydown',event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      return close(true);
    }
    const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3}[event.key];
    if (!delta) return;
    event.preventDefault();
    buttons[(buttons.indexOf(event.target)+delta+buttons.length)%buttons.length].focus();
  });
  function outside(event) {
    if (!menu.hidden && !picker.contains(event.target) && !menu.contains(event.target)) close();
  }
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside);
  window.addEventListener('resize',place);
  show(fallback);
  return {bind,open};
})();
