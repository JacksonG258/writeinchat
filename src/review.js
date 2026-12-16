'use strict';

// The visible turn is only a request for feedback. Bind the exact page in
// model context before starting it, including on desktop receipt widgets.
const reviewMessage = '请点评我刚交的手写答卷。';
async function prepareReview(id) {
  const page = { submission_id: id, session_id: boundSession };
  if (!legacyBridge) {
    try {
      const result = await rpc('ui/update-model-context', {
        content: [{ type: 'text', text: JSON.stringify({ handwriting_review: page }) }],
      }, 1500);
      if (!result?.isError) return;
    } catch { /* Older hosts can pass context through widget state. */ }
  }
  try {
    const state = window.openai?.widgetState ?? {};
    const previous = state.modelContent;
    const model = typeof previous === 'string' ? { text: previous } : previous;
    window.openai?.setWidgetState?.({
      ...state, modelContent: { ...model, handwriting_review: page },
    });
  } catch { /* The current practice also supports get_latest_submission. */ }
}
