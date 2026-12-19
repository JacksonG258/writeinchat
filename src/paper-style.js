// Paper is a visual aid only. Never modify the ink bitmap or its history.
const paperStyle = (() => {
  const root = document.documentElement;
  const picker = document.getElementById('paper-style');
  const fallback = root.classList.contains('freehand') ? 'blank' : 'grid';
  const valid = value => Array.from(picker.options).some(option => option.value === value);
  const choices = new Map();
  let key, requested;

  function show(value) {
    picker.value = valid(value) ? value : fallback;
    root.dataset.paper = picker.value;
    ui.attr(picker,'title',{id:'纸张样式 · {style}',args:{style:{
      blank:'空白纸',grid:'方格纸',ruled:'横线纸',dotted:'点阵纸'
    }[picker.value]}});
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
  picker.addEventListener('change', () => {
    show(picker.value);
    if (!key) return;
    choices.set(key,picker.value);
    try { localStorage.setItem(key,picker.value); } catch { /* In-memory only. */ }
  });
  picker.closest('label').addEventListener('click',event => event.stopPropagation());
  show(fallback);
  return {bind,open};
})();
