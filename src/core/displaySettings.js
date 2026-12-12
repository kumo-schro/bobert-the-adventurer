// These preferences belong to the device. A saved adventure can move between screens.
export function readDisplay(key, fallback) {
  try { return localStorage.getItem('bobert.' + key) ?? fallback; }
  catch { return fallback; }
}

export function saveDisplay(key, value) {
  try { localStorage.setItem('bobert.' + key, value); }
  catch { /* still works for this session */ }
}

export class ScreenEffects {
  constructor(game) {
    this.game = game;
    this.impact = readDisplay('impact', 'on') !== 'off';
    const system = matchMedia('(prefers-reduced-motion: reduce)');
    const preference = readDisplay('motion', null);
    this.applyMotion(preference ? preference === 'reduce' : system.matches);
    this.followSystem = !preference;
    system.addEventListener('change', () => {
      if (this.followSystem) this.applyMotion(system.matches);
    });
  }

  applyMotion(reduce) {
    this.reduced = reduce;
    document.body.classList.toggle('reduce-motion', reduce);
    if (reduce && this.game.cameraRig) this.game.cameraRig.shakeAmount = 0;
  }

  toggleMotion() {
    this.followSystem = false;
    this.applyMotion(!this.reduced);
    saveDisplay('motion', this.reduced ? 'reduce' : 'full');
  }

  toggleImpact() {
    this.impact = !this.impact;
    this.game.hitStopTimer = 0;
    saveDisplay('impact', this.impact ? 'on' : 'off');
  }
}
