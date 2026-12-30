/**
 * The background music: one soundtrack that loops quietly under the fires. It is a plain audio element, so it needs
 * no work on the main thread. Browsers only let sound start after a tap, so if playing is refused it waits for the next tap.
 */
const TRACK = `${import.meta.env.BASE_URL}audio/glacial-hearth.mp3`;

let el: HTMLAudioElement | null = null;
let wantOn = false;
let target = 0.5;
let fade = 0;
let wired = false;

const audio = (): HTMLAudioElement => {
  if (!el) {
    el = new Audio(TRACK);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
  }
  return el;
};

/** Move the volume gently towards where it should be, then stop the music once it is silent and switched off. */
function glide(): void {
  window.clearInterval(fade);
  fade = window.setInterval(() => {
    const a = el;
    if (!a) { window.clearInterval(fade); return; }
    const goal = wantOn && !document.hidden ? target : 0;
    const step = 0.04;
    const v = a.volume + Math.sign(goal - a.volume) * Math.min(step, Math.abs(goal - a.volume));
    a.volume = Math.max(0, Math.min(1, v));
    if (Math.abs(goal - a.volume) < 0.001) {
      a.volume = goal;
      if (goal === 0 && !a.paused) a.pause();
      window.clearInterval(fade);
    }
  }, 60);
}

function start(): void {
  const a = audio();
  if (!a.paused) { glide(); return; }
  a.play().then(glide).catch(() => { /* waits for a tap, see wire() */ });
}

function wire(): void {
  if (wired) return;
  wired = true;
  window.addEventListener('pointerdown', () => { if (wantOn && !document.hidden && (!el || el.paused)) start(); });
  document.addEventListener('visibilitychange', () => { if (!wantOn) return; if (document.hidden) glide(); else start(); });
}

/** Switch the music on or off and set how loud it is (0 to 1). */
export function setMusic(on: boolean, volume: number): void {
  wire();
  wantOn = on;
  target = Math.max(0, Math.min(1, volume));
  if (on) start(); else if (el) glide();
}
