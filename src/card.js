// One MCP tool result = one iframe. All coordination goes through the bound exercise.
function bindCard({page, total, questions, card_key}) {
  const ref = { exercise_id: exerciseId, page, ...(card_key ? {card_key} : {}) };
  const key = 'writeinchat:card:' + boundSession + ':' + exerciseId + ':' + page;
  const last = page === total;
  const notice = byId('notice'), progress = byId('progress');
  let board, revision, status, timer, polling, failure, selection;
  let dirty = false, uploading = false, closed = false, busy = false;
  document.body.classList.add('separate');
  progress.textContent = '第 ' + page + ' / ' + total + ' 题';
  saving = true;
  const query = restore => tool('card_status', {...ref, restore});

  function refresh() {
    if (closed) return;
    board?.update();
    submit.hidden = false;
    submit.disabled = busy || penDown || uploading;
    if (!board) {
      message.textContent = failure ? '题卡加载失败' : '正在加载练习…';
      submit.textContent = '重试';
      submit.hidden = !failure;
    } else if (!status.enabled) {
      submit.textContent = '开启整组同步';
      message.textContent = '开启后，每题草稿会自动保存到本插件的服务器，交卷后清除草稿。';
    } else if (dirty) {
      submit.hidden = !failure;
      submit.textContent = '重试同步';
      message.textContent = '本题尚未同步';
    } else {
      submit.hidden = !last;
      submit.textContent = selection ? '确认交卷' : '统一交卷';
      message.textContent = selection ? selection.label : last
        ? '已作答 ' + (total - status.missing.length) + ' / ' + total
        : board.answered() ? '已同步 · 在最后一题统一交卷' : '用触控笔或鼠标书写';
    }
    cancel.hidden = !selection;
    notice.textContent = failure || '';
  }

  function finish() {
    closed = saving = true;
    clearTimeout(timer);
    clearTimeout(polling);
    if (!dirty) try { localStorage.removeItem(key); } catch {}
    submit.hidden = cancel.hidden = true;
    message.textContent = '本组已交卷';
    notice.textContent = dirty ? '此卡片尚未同步的修改未计入已交答卷。' : '';
    for (const el of document.querySelectorAll('article button, article input')) el.disabled = true;
  }

  let visibilityTracked = false;
  function show(strokes) {
    byId('pages').replaceChildren();
    board = createPage(questions[0], page - 1, strokes);
    if (!visibilityTracked && Number(document.documentElement.dataset.slot) === page && window.IntersectionObserver) {
      visibilityTracked = true;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        void tool('card_visible',ref).catch(() => {});
      });
      observer.observe(byId('pages').querySelector('canvas'));
    }
  }

  function cache() {
    try { localStorage.setItem(key, JSON.stringify({revision, strokes:board.strokes})); } catch {}
  }

  async function flush() {
    if (!dirty || uploading || closed || penDown) return;
    uploading = true;
    failure = '';
    const strokes = JSON.stringify(board.strokes);
    try {
      const result = await tool('save_card_draft', {...ref, revision, strokes,
        answered:board.answered(), ...board.export()});
      if (result.submitted) return finish();
      revision = result.revision;
      dirty = penDown || strokes !== JSON.stringify(board.strokes);
      if (dirty) cache();
      else try { localStorage.removeItem(key); } catch {}
    } catch (error) { failure = error.message; }
    finally {
      uploading = false;
      refresh();
      if (dirty && !failure && !closed && !penDown) timer = setTimeout(flush, 250);
    }
  }

  cardSync = { refresh, changed() {
    selection = null;
    dirty = true;
    failure = '';
    cache();
    refresh();
    clearTimeout(timer);
    timer = setTimeout(flush, 450);
  } };

  async function sync() {
    clearTimeout(polling);
    if (closed) return;
    try {
      if (busy || dirty || penDown || document.hidden || selection) return;
      const next = await query(!board);
      if (closed || busy || dirty || penDown || selection) return;
      if (next.submitted) return finish();
      if (!board || next.revisions[page-1] !== revision) {
        const restored = next.strokes !== undefined ? next : await query(true);
        if (closed || busy || dirty || penDown || selection) return;
        if (restored.submitted) return finish();
        status = restored;
        revision = status.revisions[page-1];
        let local;
        try { local = JSON.parse(localStorage.getItem(key)); } catch {}
        show(JSON.parse(status.strokes));
        if (local && local.revision === revision && status.enabled) {
          show(local.strokes);
          cardSync.changed();
        }
      } else status = next;
      saving = !status.enabled;
      failure = '';
    } catch (error) { failure = error.message; }
    finally {
      refresh();
      if (!closed) polling = setTimeout(sync, !status?.enabled || last ? 3500 : 12000);
    }
  }

  cancel.onclick = () => { selection = null; refresh(); void sync(); };
  submit.onclick = async () => {
    if (closed || busy || penDown || uploading) return;
    if (!board) return sync();
    if (dirty) return flush();
    busy = saving = true;
    failure = '';
    refresh();
    try {
      if (!status.enabled) {
        const result = await tool('enable_card_sync', ref);
        if (result.submitted) return finish();
        status.enabled = true;
        return;
      }
      if (!last) return;
      if (!selection) {
        status = await query(false);
        if (status.submitted) return finish();
        if (status.missing.length === total) throw new Error('还没有同步的答案，请先作答。');
        if (status.revisions[page-1] !== revision) throw new Error('本题有更新，请稍后重新确认。');
        selection = { revisions: status.revisions, allow_blank: !!status.missing.length,
          label: status.missing.length ? '第 ' + status.missing.join('、') + ' 题尚未同步或空白，仍要交卷吗？'
            : '已同步全部 ' + total + ' 题，确认提交？' };
        return;
      }
      const {revisions, allow_blank} = selection;
      selection = null;
      const result = await tool('submit_cards', {...ref, revisions, allow_blank});
      if (!result.submitted) throw new Error('未确认交卷，请重试。');
      finish();
      if (!result.duplicate) {
        try {
          await sendSheetForReview(result.submission_id);
          message.textContent = '整组已交卷，等待点评';
        } catch { message.textContent = '已交卷，请在原对话中发送「请点评我刚交的手写答卷」。'; }
      }
    } catch (error) { failure = error.message; }
    finally {
      busy = false;
      saving = closed || !status?.enabled;
      refresh();
    }
  };
  window.addEventListener('pagehide', () => void flush());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flush();
    else void sync();
  });
  void sync();
}
