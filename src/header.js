const submitButton = byId('submit');
function updateSubmitLabel(saving) {
  ui.text(submitButton, saving ? '正在交卷' : '交卷');
}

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
function showProblem(text, placeholder) {
  if (placeholder) {
    mathSources.delete(problemText);
    ui.text(problemText,text);
    updateProblemScroll();
    return;
  }
  if (!renderProblem(problemText,text)) return;
  problemText.scrollTop = 0;
  updateProblemScroll();
}
problemText.addEventListener('scroll', updateProblemScroll, { passive: true });
if (typeof ResizeObserver === 'function') new ResizeObserver(updateProblemScroll).observe(problemText);
else window.addEventListener('resize', updateProblemScroll);
