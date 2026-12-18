// One scheduler per widget, independent of scroll position. A desktop question
// below the fold still elects a sender before the tablet's 8 s fallback.
function statusDelay(review, idle = 3000) {
  if (review?.pending || (review && !review.text && review.age < 35000)) return 1200;
  // Another sheet may be submitted for a graded question. Leave time for
  // claim_review and the round trip, even after the first answer was read.
  if (review?.text && review.age > 150000) return 5000;
  return idle;
}

function writingDelay(board, waiting) {
  if (waiting) return 1200;
  // Keep looking for a new question once the current sheet has been sent.
  return board.exercise && board.review?.exercise_id !== board.exercise.id ? 3200 : 2000;
}

function createStatusPoll(read) {
  let timer, running = false, queued = false, started = false, parked = false;
  let retry = 1500;
  const ready = () => !parked && !life.signal.aborted && !document.hidden && navigator.onLine !== false;
  function pause() {
    clearTimeout(timer);
    queued = false;
  }
  async function run() {
    started = true;
    clearTimeout(timer);
    if (!ready()) return;
    if (running) { queued = true; return; }
    running = true;
    let delay;
    try {
      delay = await read();
      retry = 1500;
    } catch {
      delay = retry;
      retry = Math.min(5000, retry * 2);
    } finally {
      running = false;
      if (queued) delay = 0;
      queued = false;
      if (delay != null && ready()) timer = setTimeout(run,delay);
    }
  }
  function resume() {
    if (started && ready()) void run();
    else pause();
  }
  document.addEventListener('visibilitychange',resume,{signal:life.signal});
  onWindow('offline',pause);
  onWindow('online',resume);
  onWindow('pagehide',()=>{
    parked = true;
    pause();
  });
  onWindow('pageshow',()=>{
    if (!parked) return;
    parked = false;
    resume();
  });
  return run;
}
