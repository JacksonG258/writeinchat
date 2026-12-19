'use strict';
// Only bind UI labels. Question, answer and review content never enters the dictionary.
const ui = (() => {
  const translations = /* MESSAGES */ {};
  let current = 'en';
  let scope, revision = 0;
  const labels = new WeakMap();
  const attributes = new WeakMap();


  function t(source) {
    if (Array.isArray(source)) return source.filter(Boolean).map(t).join(' ');
    if (!source) return '';
    const {id, args} = typeof source === 'string' ? {id:source} : source;
    const template = current === 'en' && Object.hasOwn(translations,id) ? translations[id] : id;
    if (!args) return template;
    return template.replace(/\{(\w+)\}/g, (_,name) => {
      const value = args[name];
      return Array.isArray(value) ? value.join(current === 'zh' ? '、' : ', ') : t(String(value));
    });
  }
  function text(element, source) {
    const translated = t(source);
    if (element.textContent !== translated || element.childElementCount) element.textContent = translated;
    if (element.firstChild) labels.set(element.firstChild,source);
  }
  function attr(element, name, source) {
    element.setAttribute(name,t(source));
    if (!attributes.has(element)) attributes.set(element,{});
    attributes.get(element)[name] = source;
  }
  function visit(root, initial) {
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,{
      acceptNode: node => ['SCRIPT','STYLE','SVG','SELECT'].includes(node.nodeName.toUpperCase())
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    function render(node) {
      if (initial && Object.hasOwn(translations,node.nodeValue.trim())) labels.set(node,node.nodeValue.trim());
      if (labels.has(node)) node.nodeValue = t(labels.get(node));
    }
    do {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) render(node);
      else if (initial) {
        for (const name of ['title','aria-label','alt']) {
          const source = node.getAttribute(name);
          if (source && Object.hasOwn(translations,source)) attr(node,name,source);
        }
      } else if (attributes.has(node)) {
        for (const [name,source] of Object.entries(attributes.get(node))) node.setAttribute(name,t(source));
      }
    } while (walker.nextNode());
  }
  function apply(state) {
    if (!state || !['zh','en'].includes(state.language) ||
        !Number.isSafeInteger(state.revision) || state.revision <= revision) return;
    revision = state.revision;
    if (current === state.language) return;
    current = state.language;
    document.documentElement.lang = current === 'zh' ? 'zh-CN' : 'en';
    visit(document.documentElement,false);
  }

  // Result metadata is authoritative. A per-chat revision prevents older cards
  // from undoing a later explicit switch when the host remounts them.
  function bind(result) {
    const state = (result?.structuredContent ?? result)?.ui_language;
    if (!state || revision) return;
    apply(state);
    if (!revision || !/^[a-f0-9]{64}$/.test(state.scope)) return;
    scope = 'writeinchat.chat-language.' + state.scope;
    try {
      apply(JSON.parse(localStorage.getItem(scope)));
      if (revision > 1 && revision === state.revision) {
        localStorage.setItem(scope,JSON.stringify({language:current,revision}));
      }
    } catch { /* Storage may be unavailable in an embedded client. */ }
  }
  function init(root) { visit(root,true); }
  document.documentElement.lang = 'en';
  init(document.documentElement);
  window.addEventListener('storage',event => {
    if (!scope || event.key !== scope) return;
    try { apply(JSON.parse(event.newValue)); } catch { /* Ignore invalid records. */ }
  });
  window.addEventListener('openai:set_globals',event => bind(event.detail?.globals?.toolOutput));
  bind(window.openai?.toolOutput);
  function errorKey(message) {
    return Object.keys(translations).find(key => translations[key] === message) ?? message;
  }
  return {t,text,attr,init,bind,errorKey};
})();
