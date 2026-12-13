// These preferences belong to the device. A saved adventure can move between screens.
export function readDisplay(key, fallback) {
  try { return localStorage.getItem('bobert.' + key) ?? fallback; }
  catch { return fallback; }
}

export function saveDisplay(key, value) {
  try { localStorage.setItem('bobert.' + key, value); }
  catch { /* still works for this session */ }
}

export const QUALITY = ['Auto', 'Smooth', 'Full'];

export function displayQuality() {
  const choice = new URLSearchParams(location.search).get('quality') ?? readDisplay('graphics', 'Auto');
  return QUALITY.includes(choice) ? choice : 'Auto';
}

// Browser hints only choose a starting point. Auto measures real frame times from there.
export function initialLevel(quality, lowPower) {
  if (quality === 'Full') return 0;
  if (quality === 'Smooth') return 2;
  const relief = new URLSearchParams(location.search).get('relief');
  if (lowPower || relief === 'low') return 3;
  if (relief === 'high') return 0;
  const { deviceMemory, hardwareConcurrency } = navigator;
  return deviceMemory <= 4 || hardwareConcurrency <= 4 ? 2 : 0;
}

export function pixelRatio(quality, level) {
  const maxPixels = quality === 'Full' ? 6e6 : [2.4e6, 1.65e6, 1.05e6, 720000, 480000][level];
  return Math.min(devicePixelRatio, [1.5, 1.2, 1, 0.8, 0.65][level], Math.sqrt(maxPixels / Math.max(1, innerWidth * innerHeight)));
}

// Size the first drawing buffer to match Graphics, before the first resize or draw.
export function initialPixelRatio(lowPower = false) {
  const quality = displayQuality();
  return pixelRatio(quality, initialLevel(quality, lowPower));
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
