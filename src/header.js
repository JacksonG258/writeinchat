const submitButton = byId('submit');
function updateSubmitLabel(saving, locale) {
  const language = locale || submitButton.lang || window.openai?.locale || navigator.language || 'zh';
  const chinese = /^zh(?:[-_]|$)/i.test(language);
  submitButton.lang = chinese ? 'zh' : 'en';
  submitButton.textContent = chinese
    ? (saving ? '正在交卷' : '交卷')
    : (saving ? 'Submitting…' : 'Submit');
}
window.addEventListener('openai:set_globals', event => {
  const locale = event.detail?.globals?.locale;
  if (locale) updateSubmitLabel(saving, locale);
});

// A visible scroll thumb on WebKit shows when the problem continues below.
const problemText = byId('question');
function updateProblemScroll() {
  const {scrollHeight, clientHeight, scrollTop} = problemText;
  const panel = problemText.parentElement;
  const more = clientHeight > 0 && scrollHeight > clientHeight + 1;
  panel.classList.toggle('scrollable', more);
  if (!more) {
    problemText.removeAttribute('tabindex');
    return;
  }
  problemText.tabIndex = 0;
  const size = Math.max(16, clientHeight * clientHeight / scrollHeight);
  const position = Math.min(1, Math.max(0, scrollTop / (scrollHeight - clientHeight)));
  panel.style.setProperty('--thumb-height', size + 'px');
  panel.style.setProperty('--thumb-y', (clientHeight - size) * position + 'px');
}
function showProblem(text) {
  if (problemText.textContent === text) return;
  problemText.textContent = text;
  problemText.scrollTop = 0;
  updateProblemScroll();
}
problemText.addEventListener('scroll', updateProblemScroll, { passive: true });
if (typeof ResizeObserver === 'function') new ResizeObserver(updateProblemScroll).observe(problemText);
else window.addEventListener('resize', updateProblemScroll);
