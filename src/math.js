// Keep question text untrusted. Only KaTeX creates formula markup.
const mathSources = new WeakMap();
function renderProblem(target, source) {
  const text = String(source ?? '').replace(/\r\n?/g, '\n');
  if (mathSources.get(target) === text) return false;
  mathSources.set(target, text);
  target.replaceChildren();
  target.classList.add('typeset');
  target.classList.toggle('multiline', text.includes('\n') || text.length > 65);
  const tokens = /\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?!\s)((?:\\.|[^$\n\\])+?)\$|\\begin\{(aligned|align\*?|gathered|gather\*?|equation\*?|cases|[bpBvV]?matrix|array)\}[\s\S]*?\\end\{\5\}|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
  let line;
  function newLine() {
    line = document.createElement('span');
    line.className = 'problem-line';
    target.append(line);
  }
  function formula(tex, display, raw) {
    const box = document.createElement('span');
    try {
      katex.render(tex.trim(), box, {
        displayMode:display, trust:false, strict:'ignore', throwOnError:true,
        maxExpand:500, maxSize:20
      });
      box.className = display ? 'display-formula' : 'inline-formula';
      if (display) target.classList.add('multiline');
    } catch {
      box.className = 'formula-source';
      box.textContent = raw;
    }
    return box;
  }
  function plain(part) {
    part.split('\n').forEach((value,i)=>{
      if (i) newLine();
      if (!value) return;
      if (!line.hasChildNodes()) {
        if (/^#{1,6}\s/.test(value)) {
          line.classList.add('problem-title');
          value = value.replace(/^#{1,6}\s+/, '');
        }
        value = value.replace(/^\s*[-*]\s+/, '• ');
      }
      // Accept standalone TeX lines from older exercises without delimiters.
      if (/\\(?:d?frac|sqrt|int|sum|lim|prod|left|binom|infty)\b/.test(value) &&
          !/[\u3400-\u9fff$]/.test(value)) line.append(formula(value,true,value));
      else line.append(value);
    });
  }
  function format(part, parent) {
    const pattern = new RegExp(tokens);
    let cursor = 0;
    for (const match of part.matchAll(pattern)) {
      const [raw, block, bracket, paren, dollar, env, bold, code] = match;
      const prefix = part.slice(cursor,match.index);
      if (parent) parent.append(prefix);
      else plain(prefix);
      const node = parent || line;
      if (raw === '\\$') node.append('$');
      else if (bold || code) {
        const el = document.createElement(bold ? 'strong' : 'code');
        if (bold) format(bold,el);
        else el.textContent = code;
        node.append(el);
      } else {
        node.append(formula(block ?? bracket ?? paren ?? dollar ?? raw, !!(block || bracket || env), raw));
      }
      cursor = match.index + raw.length;
    }
    if (parent) parent.append(part.slice(cursor));
    else plain(part.slice(cursor));
  }
  newLine();
  format(text);
  return true;
}
