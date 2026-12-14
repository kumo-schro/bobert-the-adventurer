import { h } from './dom.js';
import './modelStage.css';

// Keep the editor and public suggestions lightweight. Only a visible card
// requests Three, the model libraries and the game's animation code.
class ModelStage extends HTMLElement {
  connectedCallback() {
    const observer = this.observer = new IntersectionObserver(async ([entry]) => {
      if (this.observer !== observer) return;
      this.visible = entry.isIntersecting;
      if (this.visible && !this.preview && !this.loading) {
        this.loading = true;
        try {
          const { mountStudio, loadStudio } = await import('./studio.js');
          await loadStudio();
          if (this.observer === observer) this.preview = mountStudio(this, ...this.args);
        } catch (error) {
          console.warn('Preview unavailable', error);
          if (this.observer === observer) {
            observer.disconnect();
            this.textContent = '3D preview unavailable. You can still review and edit this card.';
          }
        }
      }
      this.preview?.visibility(this.visible);
    });
    observer.observe(this);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.preview?.dispose();
    this.preview = this.observer = null;
    this.loading = false;
  }

  refresh() { this.preview?.refresh(); }
  reviewContext() { return this.preview?.context() ?? null; }
}

if (!customElements.get('model-stage')) customElements.define('model-stage', ModelStage);

export const speakers = {
  Thomage: 'thomage', Velizar: 'velizar', 'Gelationus Slime': 'gelationusSlime',
  Charibdis: 'charibdis', Viniac: 'viniac', 'Clawdia the Giant Crab': 'clawdia',
  'Gloopus the Slime King': 'slimeKing', 'Duskwing the Bat Queen': 'batQueen',
  'Amber Colossus': 'amberColossus', 'The Hush': 'theHush',
};

export function modelStage(file, id, entry, getMonsters) {
  if (file === 'characters' && !entry.look && !Object.hasOwn(speakers, id)) return null;
  const el = h('model-stage.model-stage', { 'aria-label': 'Model preview' }, 'Loading 3D preview…');
  el.args = [file, id, entry, getMonsters];
  return el;
}
