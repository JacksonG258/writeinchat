async function tool(name, args = {}) {
  const result = legacyBridge ? await window.openai.callTool(name, args)
    : await rpc('tools/call', { name, arguments: args });
  if (result?.isError) throw new Error(ui.errorKey(result.content?.[0]?.text) || '答题板暂时无法完成此操作。');
  if (name === 'card_status' && result?._meta?.submittedPage) {
    return {...result.structuredContent, submittedPage:result._meta.submittedPage};
  }
  if (result?.structuredContent) return result.structuredContent;
  return JSON.parse(result.content[0].text);
}

async function sendReviewPrompt(prompt, nativeChat = false) {
  prompt = ui.t(prompt);
  const legacySend = window.openai?.sendFollowUpMessage;
  if ((!legacyBridge && !nativeChat) || typeof legacySend !== 'function') {
    try {
      const result = await rpc('ui/message', {
        role: 'user', content: [{ type: 'text', text: prompt }],
        _meta: { 'openai/message': { target: 'active', send: true } },
      });
      if (result?.isError) throw new Error('消息未获批准');
      return;
    } catch (failure) {
      if (failure.code !== -32601 || typeof legacySend !== 'function') throw failure;
    }
  }
  let timeout;
  try {
    await Promise.race([
      legacySend.call(window.openai, { prompt, scrollToBottom: !mobile }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('消息发送超时')), 15_000); }),
    ]);
  } finally { clearTimeout(timeout); }
}

async function sendSheetForReview(id, nativeChat = false) {
  const sessionId = boundSession;
  await prepareReview(id);
  if (boundSession !== sessionId) throw new Error('练习已切换，请返回原对话查看。');
  await sendReviewPrompt(reviewMessage, nativeChat);
}

async function claim(sessionId, id, device) {
  const result = await tool('claim_review', { session_id: sessionId, submission_id: id, device });
  return result.send;
}


async function desktopReview(board, expectedExercise, message) {
  const review = board.review;
  if (mobile || document.hidden || !canSend || board.session?.id !== boundSession ||
      board.session.mode !== 'split' || !review?.pending) return;
  if (expectedExercise && review.exercise_id !== expectedExercise) return;
  // Give the component attached to the actual question precedence over an older practice launcher.
  if (!expectedExercise && review.exercise_id && review.age < 3800) return;
  if (!await claim(boundSession, review.id, 'desktop')) return;
  ui.text(message, '已交卷');
  try {
    await sendSheetForReview(review.id);
    ui.text(message, '等待点评');
  } catch {
    ui.text(message, '已交卷，可在原对话请求点评。');
  }
}
