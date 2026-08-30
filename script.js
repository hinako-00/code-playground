(() => {
  const app      = document.getElementById('app');
  const display  = document.getElementById('display');
  const statusEl = document.getElementById('status');
  const bar      = document.getElementById('bar');
  const minInput = document.getElementById('minInput');
  const secInput = document.getElementById('secInput');
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');

  const CIRC = 2 * Math.PI * 115;   // 円周 = 722.57
  bar.style.strokeDasharray = CIRC;

  let totalMs  = 300000;  // 設定された合計時間
  let remainMs = 300000;  // 残り時間
  let endTime  = 0;       // 終了予定時刻（実時刻ベースで誤差を防ぐ）
  let rafId    = null;
  let running  = false;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* 入力欄から合計ミリ秒を取得 */
  function readInputs() {
    const m = clamp(parseInt(minInput.value, 10) || 0, 0, 99);
    const s = clamp(parseInt(secInput.value, 10) || 0, 0, 59);
    minInput.value = m;
    secInput.value = s;
    return (m * 60 + s) * 1000;
  }

  /* 画面描画 */
  function render(ms) {
    const t  = Math.max(0, Math.ceil(ms / 1000));
    const mm = String(Math.floor(t / 60)).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    display.textContent = `${mm}:${ss}`;
    document.title = running ? `${mm}:${ss} - タイマー` : 'タイマーアプリ';

    const ratio = totalMs > 0 ? clamp(ms / totalMs, 0, 1) : 0;
    bar.style.strokeDashoffset = CIRC * (1 - ratio);
  }

  function tick() {
    remainMs = endTime - Date.now();
    if (remainMs <= 0) {
      remainMs = 0;
      render(0);
      finish();
      return;
    }
    render(remainMs);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    if (remainMs <= 0) {
      totalMs = remainMs = readInputs();
      if (totalMs <= 0) return;
    }
    running = true;
    app.classList.remove('done');
    endTime = Date.now() + remainMs;
    statusEl.textContent = 'RUNNING';
    startBtn.textContent = '一時停止';
    minInput.disabled = secInput.disabled = true;
    tick();
  }

  function pause() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
    remainMs = Math.max(0, endTime - Date.now());
    statusEl.textContent = 'PAUSED';
    startBtn.textContent = '再開';
    render(remainMs);
  }

  function finish() {
    running = false;
    cancelAnimationFrame(rafId);
    app.classList.add('done');
    statusEl.textContent = 'TIME UP!';
    startBtn.textContent = 'スタート';
    minInput.disabled = secInput.disabled = false;
    beep();
  }

  function reset() {
    running = false;
    cancelAnimationFrame(rafId);
    app.classList.remove('done');
    minInput.disabled = secInput.disabled = false;
    totalMs = remainMs = readInputs();
    statusEl.textContent = 'READY';
    startBtn.textContent = 'スタート';
    render(remainMs);
  }

  /* Web Audio API でアラーム音を生成（音声ファイル不要） */
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach(offset => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        osc.connect(gain).connect(ctx.destination);
        const t = ctx.currentTime + offset;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch (e) { /* 音が鳴らない環境は無視 */ }
  }

  /* ===== イベント登録 ===== */
  startBtn.addEventListener('click', () => running ? pause() : start());
  resetBtn.addEventListener('click', reset);

  [minInput, secInput].forEach(el => el.addEventListener('change', () => {
    if (!running) reset();
  