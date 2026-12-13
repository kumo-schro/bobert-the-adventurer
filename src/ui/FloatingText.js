import * as THREE from 'three';
import { Entity } from '../core/Entity.js';

const LIFE = { damage: 0.8, big: 1, perfect: 1.1, alert: 0.9, xp: 1.2, level: 1.8 };
const _v = new THREE.Vector3();
const size = new THREE.Vector2();

/**
 * Little numbers and words that pop out of things in the world and float up: the damage a hit
 * does, "Perfect!" after a Perfect Dodge, a "!" when a monster spots you.
 * game.floatText(position, text, kind) where kind is 'damage', 'big', 'perfect', 'alert', 'xp' (xp from a monster) or 'level'.
 */
export class FloatingText extends Entity {
  constructor() {
    super();
    this.layer = document.createElement('div');
    this.layer.className = 'float-layer';
    document.body.append(this.layer);
    this.items = [];
  }

  onAdd(game) {
    game.floatText = (position, text, kind = 'damage') => this.spawn(position, text, kind);
  }

  spawn(position, text, kind) {
    const el = document.createElement('div');
    el.className = `float-text ${kind}`;
    el.textContent = text;
    this.layer.append(el);
    // A little sideways scatter, so several hits in a row don't stack exactly.
    const drift = (Math.random() - 0.5) * 0.8;
    const pos = position.clone();
    pos.x += drift;
    pos.z += drift;
    this.items.push({ el, pos, age: 0, life: LIFE[kind] ?? 0.8 });
    if (this.items.length > 24) this.items.shift().el.remove();
  }

  update(dt, game) {
    if (!this.items.length) return;
    // The renderer already knows its CSS size, even when mobile browser bars
    // shrink the canvas. Avoid a layout read after the HUD changed.
    game.renderer.getSize(size);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.age += dt;
      if (item.age >= item.life) {
        item.el.remove();
        this.items.splice(i, 1);
        continue;
      }
      const t = item.age / item.life;
      item.pos.y += dt * (1.6 - t * 1.2);
      _v.copy(item.pos).project(game.camera);
      const visible = _v.z < 1;
      item.el.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15) * 0.5);
      item.el.style.transform = `translate(${(_v.x + 1) * size.x / 2}px, ${(1 - _v.y) * size.y / 2}px) translate(-50%, -50%) scale(${pop})`;
      item.el.style.opacity = t > 0.7 ? String(1 - (t - 0.7) / 0.3) : '1';
    }
  }
}
