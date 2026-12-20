// One key per conversation canvas. The synchronous journal also works on hosts
// that deny IndexedDB. Retire its payload only after a committed transaction.
function openDraftDatabase() {
  return new Promise(resolve => {
    let settled = false;
    const timeout = setTimeout(()=>finish(null),1500);
    function finish(db) {
      if (settled) { db?.close(); return; }
      settled = true;
      clearTimeout(timeout);
      if (db) db.onversionchange = () => db.close();
      resolve(db);
    }
    try {
      const request = indexedDB.open('writeinchat-freehand',1);
      request.onupgradeneeded = () => request.result.createObjectStore('drafts');
      request.onblocked = request.onerror = () => finish(null);
      request.onsuccess = () => finish(request.result);
    } catch { finish(null); }
  });
}

function validDraft(strokes) {
  return Array.isArray(strokes) && strokes.every(s => ['pen','eraser'].includes(s?.mode) &&
    (s.size == null || Number.isFinite(s.size)) && Array.isArray(s.points) && s.points.length &&
    s.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y)));
}

async function openFreehandStore(key) {
  const db = await openDraftDatabase();
  let journal, pending, committed;
  function transaction(mode,operation) {
    return new Promise((resolve,reject)=>{
      const tx = db.transaction('drafts',mode);
      const store = tx.objectStore('drafts');
      let value;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(tx.error);
      const read = store.get(key);
      read.onsuccess = () => { value = operation(store,read.result); };
    });
  }
  function removeJournal(raw) {
    try { if (raw && localStorage.getItem(key) === raw) localStorage.removeItem(key); } catch {}
  }
  function save(strokes,guide) {
    // Stringify once at pen-up. No references to mutable live points cross the async boundary.
    const record = {revision:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),strokes,guide};
    const raw = JSON.stringify(record);
    let local = false;
    try { localStorage.setItem(key,raw); journal = raw; local = true; } catch {}
    if (!db) return Promise.resolve(local);
    const snapshot = journal;
    const write = new Promise((resolve,reject)=>{
      const tx = db.transaction('drafts','readwrite');
      const store = tx.objectStore('drafts');
      tx.oncomplete = resolve;
      tx.onabort = reject;
      if (record.strokes.length) store.put(raw,key);
      else store.delete(key);
    });
    pending = write.then(()=>{
      committed = record.revision;
      removeJournal(snapshot);
      if (journal === snapshot) journal = null;
      return true;
    },()=>local);
    return pending;
  }
  async function clear() {
    // A different view may have edited the same canvas during ui/message.
    removeJournal(journal);
    if (!db) return;
    await pending;
    try {
      await transaction('readwrite',(store,raw)=>{
        if (raw && committed) {
          try { if (JSON.parse(raw).revision === committed) store.delete(key); } catch {}
        }
      });
    } catch { /* A confirmed message must never be retried due to storage failure. */ }
  }
  function close() {
    db?.close();
  }
  let stored;
  if (db) try {
    stored = await transaction('readonly',(_,raw)=>raw);
    if (stored) committed = JSON.parse(stored).revision;
  } catch {}
  try { journal = localStorage.getItem(key); } catch {}
  let strokes = [], guide;
  for (const raw of [journal,stored]) {
    if (!raw) continue;
    try {
      const value = JSON.parse(raw);
      const draft = Array.isArray(value) ? value : value?.strokes;
      if (!validDraft(draft)) continue;
      strokes = draft;
      guide=value.guide;
      if (raw === journal && db) await save(strokes,guide);
      break;
    } catch { /* A corrupt old entry must not block the other copy. */ }
  }
  return {strokes,guide,save,clear,close};
}
