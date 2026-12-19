// One MCP tool result = one iframe. All coordination goes through the bound exercise.
function bindCard({page, total, questions, card_key}) {
  const ref = { exercise_id: exerciseId, page, ...(card_key ? {card_key} : {}) };
  const key = 'writeinchat:card:' + boundSession + ':' + exerciseId + ':' + page;
  const last = page === total;
  const notice = byId('notice'), progress = byId('progress');
  let board, revision, status, timer, polling, failure, selection;
  let cacheFailed = false;
  let dirty = false, uploading = false, closed = false, busy = false;
  document.body.classList.add('separate');
  ui.text(progress, {id:'第 {page} / {total} 题',args:{page,total}});
  saving = true;
  let visible, observer, reported = false, syncing = false, queued = false, generation = 0;
  const foreground = () => !suspended && !document.hidden && (fullscreen || visible !== false);
  const query = restore => tool('card_status', {...ref, restore});

  function refresh() {
    if (closed || disposed) return;
    board?.update();
    submit.hidden = false;
    submit.disabled = busy || penDown || uploading;
    if (!board) {
      ui.text(message, failure ? '题卡加载失败' : '正在加载练习…');
      ui.text(submit, '重试');
      submit.hidden = !failure;
    } else if (dirty) {
      submit.hidden = !failure;
      ui.text(submit, '重试同步');
      ui.text(message, failure ? '本题尚未保存' : '正在保存…');
    } else {
      submit.hidden = !last;
      ui.text(submit, selection ? '确认交卷' : '统一交卷');
      ui.text(message, selection ? selection.label : last
        ? {id:'已作答 {done} / {total} · {status}',args:{done:total-status.missing.length,total,status:board.answered() ? '已自动保存' : '草稿自动保存到服务器'}}
        : board.answered() ? '已自动保存 · 在最后一题统一交卷' : '用触控笔或鼠标书写 · 草稿自动保存到服务器');
    }
    cancel.hidden = !selection;
    ui.text(notice, [failure, dirty && cacheFailed && '本机无法保存草稿，同步成功前请勿关闭此页。']);
  }

  let previewVersion = 0, useSavedPage = false;
  async function preview(sheet) {
    const version = ++previewVersion;
    if (!useSavedPage) return board.preview();
    try {
      sheet ??= (await query(true)).submittedPage;
      if (!sheet) throw Error();
      let image = null;
      if (sheet.image) {
        image = new Image();
        image.src = 'data:' + sheet.mime_type + ';base64,' + sheet.image;
        await image.decode();
      }
      if (version !== previewVersion || disposed) return;
      board.preview(image);
      ui.text(notice, image ? '' : '本题未作答');
    } catch {
      if (version === previewVersion && !disposed) ui.text(notice, '答卷预览加载失败，请切换全屏重试。');
    }
  }

  function finish(result) {
    if (disposed) return;
    board?.endInput();
    closed = saving = true;
    observer?.disconnect();
    clearTimeout(sleepTimer);
    clearTimeout(timer);
    clearTimeout(polling);
    if (!board) {
      let local;
      try { local = JSON.parse(localStorage.getItem(key)); } catch {}
      dirty = Array.isArray(local?.strokes);
      show(dirty ? local.strokes : []);
    }
    // A peer may have submitted a newer revision. Never present stale vectors as its answer.
    useSavedPage = !dirty && !!result?.duplicate;
    if (useSavedPage) board.preview(null);
    void preview(result?.submittedPage);
    submit.hidden = cancel.hidden = true;
    ui.text(message, '本组已交卷');
    ui.text(notice, dirty ? '此处保留本机未同步笔迹，可能与已交答卷不同。' : '');
    for (const el of document.querySelectorAll('article button, article input')) el.disabled = true;
  }

  function show(strokes) {
    if (board) board.restore(strokes);
    else board = createPage(questions[0], page - 1, strokes);
  }

  function cache() {
    try {
      localStorage.setItem(key, JSON.stringify({revision, strokes:board.strokes}));
      cacheFailed = false;
    } catch { cacheFailed = true; }
  }

  paperStyle.watch(() => {
    if (board?.answered() && !closed && !disposed && !saving) markDirty();
  });

  async function flush() {
    if (!dirty || uploading || closed || disposed || penDown) return;
    clearTimeout(timer);
    uploading = true;
    failure = '';
    const paperBefore = paperStyle.background();
    const strokes = JSON.stringify(board.strokes);
    try {
      const result = await tool('save_card_draft', {...ref, revision, strokes,
        answered:board.answered(), ...board.export()});
      if (disposed) return;
      if (result.submitted) return finish();
      const base = revision;
      revision = result.revision;
      dirty = penDown || paperBefore !== paperStyle.background() || strokes !== JSON.stringify(board.strokes);
      if (dirty) cache();
      else try {
        // Another mounted copy may have written a different draft during this upload.
        const cached = JSON.parse(localStorage.getItem(key));
        if (cached?.revision === base && JSON.stringify(cached.strokes) === strokes) localStorage.removeItem(key);
      } catch {}
    } catch (error) { failure = error.message; }
    finally {
      uploading = false;
      refresh();
      if (!disposed && !closed && dirty && !failure && !penDown) {
        clearTimeout(timer);
        timer = setTimeout(flush, 250);
      }
      schedule();
    }
  }

  cardSync = {
    refresh, visibility, dispose, changed:markDirty,
    displayChanged() { if (closed) void preview(); else visibility(); },
    endInput: () => board?.endInput(),
  };
  function markDirty() {
    generation++;
    clearTimeout(polling);
    selection = null;
    dirty = true;
    failure = '';
    cache();
    refresh();
    clearTimeout(timer);
    timer = setTimeout(flush, 450);
  }

  let sleepTimer;
  function canSleep() {
    return board && !closed && !disposed && !fullscreen && (visible === false || document.hidden) &&
      !dirty && !failure && !penDown && !uploading && !busy && !saving;
  }
  function updateMemory() {
    if (canSleep()) {
      sleepTimer ??= setTimeout(() => {
        sleepTimer = undefined;
        if (canSleep()) board.sleep();
      }, 60000);
    } else {
      clearTimeout(sleepTimer);
      sleepTimer = undefined;
      if (foreground()) board?.wake();
    }
  }

  function schedule() {
    updateMemory();
    clearTimeout(polling);
    if (closed || disposed || syncing || busy || dirty || !foreground() || navigator.onLine === false) return;
    const delay = visible === undefined && !fullscreen && board ? 30000 : !status || last ? 3500 : 12000;
    polling = setTimeout(sync, delay);
  }

  // One in-flight read. An intervening edit or hide invalidates that result.
  async function sync() {
    clearTimeout(polling);
    if (closed || disposed || suspended || busy || dirty || (board && !foreground())) return;
    if (syncing) { queued = true; return; }
    if (penDown) return schedule();
    syncing = true;
    const epoch = generation;
    const stale = () => epoch !== generation || closed || disposed || busy || dirty || penDown;
    try {
      let next = await query(!board);
      if (stale()) return;
      if (!next.submitted && board && next.revisions[page-1] !== revision) {
        next = await query(true);
        if (stale()) return;
      }
      if (next.submitted) return finish(next);
      if (selection && next.revisions.some((v,i) => v !== selection.revisions[i])) selection = null;
      status = next;
      failure = '';
      if (!board || next.revisions[page-1] !== revision) {
        const initial = !board;
        revision = next.revisions[page-1];
        let local;
        if (initial) try { local = JSON.parse(localStorage.getItem(key)); } catch {}
        show(JSON.parse(next.strokes));
        if (local && Array.isArray(local.strokes)) {
          show(local.strokes);
          if (JSON.stringify(local.strokes) === next.strokes) {
            // A save may have succeeded just before the old frame was torn down.
            try { localStorage.removeItem(key); } catch {}
          } else if (local.revision === revision) cardSync.changed();
          else {
            // Never rebase unsent ink onto a different server revision.
            revision = local.revision;
            dirty = true;
            failure = '本机草稿与服务器版本冲突，已保留本机笔迹。';
          }
        }
      }
      saving = false;
    } catch (error) { if (!stale()) failure = error.message; }
    finally {
      syncing = false;
      refresh();
      if (queued) { queued = false; void sync(); }
      else schedule();
    }
  }

  function visibility() {
    if (closed || disposed) return;
    updateMemory();
    if (!foreground()) {
      clearTimeout(polling);
      queued = false;
      // Allow the initial restore to build the layout, even below the fold.
      if (board) generation++;
      if (document.hidden || suspended) void flush();
      return;
    }
    if (dirty) void flush();
    else if (board || !syncing) void sync();
  }

  function dispose() {
    observer?.disconnect();
    clearTimeout(timer);
    clearTimeout(polling);
    clearTimeout(sleepTimer);
    board?.dispose();
  }

  cancel.onclick = () => { selection = null; refresh(); void sync(); };
  submit.onclick = async () => {
    if (closed || disposed || busy || penDown || uploading) return;
    if (!board) return sync();
    if (dirty) return flush();
    generation++;
    clearTimeout(polling);
    busy = saving = true;
    failure = '';
    refresh();
    try {
      if (!last) return;
      if (!selection) {
        status = await query(false);
        if (status.submitted) return finish(status);
        if (status.missing.length === total) throw new Error('还没有同步的答案，请先作答。');
        if (status.revisions[page-1] !== revision) throw new Error('本题有更新，请稍后重新确认。');
        selection = { revisions: status.revisions, allow_blank: !!status.missing.length,
          label: status.missing.length ? {id:'第 {pages} 题尚未同步或空白，仍要交卷吗？',args:{pages:status.missing}}
            : {id:'已同步全部 {total} 题，确认提交？',args:{total}} };
        return;
      }
      const {revisions, allow_blank} = selection;
      selection = null;
      const result = await tool('submit_cards', {...ref, revisions, allow_blank});
      if (disposed) return;
      if (!result.submitted) throw new Error('未确认交卷，请重试。');
      finish(result);
      if (!result.duplicate) {
        try {
          await sendSheetForReview(result.submission_id);
          ui.text(message, '整组已交卷，等待点评');
        } catch { ui.text(message, '已交卷，请在原对话中发送「请点评我刚交的手写答卷」。'); }
      }
    } catch (error) { failure = error.message; }
    finally {
      busy = false;
      saving = closed || !board;
      schedule();
      refresh();
    }
  };
  if (window.IntersectionObserver) {
    observer = new IntersectionObserver(entries => {
      if (closed || disposed || !entries.length) return;
      const entry = entries.at(-1);
      const next = entry.isIntersecting;
      if (next === visible) return;
      const first = visible === undefined;
      visible = next;
      if (visible && !reported && Number(document.documentElement.dataset.slot) === page) {
        reported = true;
        void tool('card_visible',ref).catch(() => {});
      }
      if (first && visible && board) schedule();
      else visibility();
    });
    observer.observe(document.querySelector('main'));
  }
  onWindow('offline', () => clearTimeout(polling));
  onWindow('online', visibility);
  void sync();
}
