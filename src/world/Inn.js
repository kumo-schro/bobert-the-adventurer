import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { bindMenuKeys } from '../ui/menuKeys.js';
import './Inn.css';

// The adventure already remembers each discovery. Only the choice of a
// keepsake for the stand outside the inn needs an extra entry in a save.
const keepsakes = {
  slime: ['Pocket jelly', 'Follow the green splashes up to the mountain cave and beat the big slime.', 'It still wobbles when someone shuts the door.', 'gelationusSlime'],
  tower: ['Tower crystal', 'Ask Captain Finn about the tower out at sea. Climb the stairs to find its crystal.', 'Hold it up to the light and you can see every step of the spiral.'],
  charibdis: ['Whirlpool fang', 'Help Keegan open the sea cave and put a stop to the whirlpool.', 'The water in the washbasin spins the wrong way when this is nearby.', 'charibdis'],
  vine: ['A very hungry flower', 'Look for the biggest flower in the jungle. Watch out for the roots!', 'You left it a piece of pie. It ate the plate too.', 'viniac'],
  thomage: ['Moon of dreams', 'Follow the rainbow bridges and face the mage at the top of the Dream.', 'Some nights the little pink star drifts off to sleep before you do.', 'thomage'],
  velizar: ['Pocket dragon', 'Face the dragon in his lair on Fire Island.', 'A warm spot for your socks after a long swim.', 'velizar'],
  king: ['The royal crown', 'Follow the road through Tulane to the castle and face the king.', 'A little reminder of the day the gates opened for you again.', 'kingStuart'],
  fair: ['A light from home', 'Light all three lamps at the Hall of Paths, then return to Pella.', 'One lantern stayed behind. It’s been burning ever since.'],
  hush: ['Keeper of bells', 'Bring music back to Bellhaven and visit the roost at the far end of the lake.', 'Give it a little tap. Do you hear all three bells?', 'theHush'],
  birds: ['The seventh note', 'Learn the tune from all seven songbirds. Your first singer is by the village well.', 'Every morning the little flock sings its way around the world.'],
};

// Face the plaza. The post by the door holds whichever miniature is on display.
const POST = { x: 1.94, z: .47, top: 1.42 };
function entrance() {
  const b = new VoxelBuilder();
  const gold = '#ffbd37', gleam = '#fff2a1', wood = '#613034', blue = '#293973';
  b.box(0, 3.1, -.13, 3.78, 1.2, .25, wood);
  b.box(0, 3.1, .03, 3.57, 1.08, .14, gold);
  b.box(0, 3.1, .115, 3.41, .92, .06, blue);
  const letters = ['1110100101001', '0100110101101', '0100110101101', '0100101101011', '1110100101001'];
  for (let z = 0; z < letters.length; z++) for (let i = 0; i < letters[z].length; i++) {
    if (letters[z][i] === '1') b.box((i - 6) * .13, 3.1 - (z - 2) * .13, .17, .132, .132, .06, gleam);
  }
  for (const s of [-1, 1]) {
    b.box(s * 1.45, 3.74, -.19, .11, .56, .11, wood);
    b.box(s * 1.28, 3.1, .17, .5, .12, .08, gold);
    b.box(s * 1.28, 3.1, .17, .12, .64, .09, gold);
    b.box(s * 1.28, 3.1, .19, .26, .26, .09, gleam);
    b.box(s * .77, .095, .24, .11, .055, 2, gold);
  }
  b.box(0, .09, .24, 1.43, .05, 2, '#285696');
  b.box(0, .126, 1.07, 1.45, .04, .09, gold);
  b.box(POST.x, .68, POST.z, .72, 1.28, .72, wood);
  for (const y of [.17, POST.top - .12]) {
    b.box(POST.x, y, POST.z, 1.12, .24, 1.12, '#995531');
    b.box(POST.x, y, POST.z, 1.17, .083, 1.17, gold);
  }
  b.box(POST.x, .76, POST.z + .38, .35, .35, .08, gold, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 4));
  return b.build({ merge: true, register: false });
}

export class Inn extends Entity {
  constructor(house) {
    super();
    this.door = house.door;
    this.object3d.rotation.y = Math.atan2(house.front.x, house.front.z);
    this.object3d.add(entrance());
    this.light = new THREE.PointLight('#ffd695', 0, 8, 1.65);
    this.light.position.set(.78, 3.6, 2.2);
    this.object3d.add(this.light);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.featured = null;
    this.isOpen = false;
  }

  onAdd(game) {
    this.game = game;
    game.inn = this;
    game.ui.push(this);
    const { x, z } = this.door;
    this.object3d.position.set(x, game.heightAt(x, z), z);
    const post = this.object3d.localToWorld(new THREE.Vector3(POST.x, 0, POST.z));
    game.colliders.push({ x: post.x, z: post.z, radius: .52, sound: 'wood' });
    game.cameraBlockers.push(this.object3d.children[0]);
  }

  earned() {
    const { game } = this;
    const { stars } = game.guide.pages();
    return Object.keys(keepsakes).filter(id => {
      if (id === 'birds') return game.trail.complete;
      if (id === 'fair') return game.fair.stage === 'complete';
      if (id === 'tower') return ['turnIn', 'complete'].includes(game.quests.crystal.stage);
      return stars.has(keepsakes[id][3]);
    });
  }

  restore(id) {
    this.featured = id && this.earned().includes(id) ? id : null;
  }

  // The cutaway, furniture and ten sculptures only load on a visit. Once
  // displayed, a miniature shares geometry with the copy on the shelf.
  prepare() {
    return this.ready ??= import('./innModel.js').then(({ createInnRoom }) => {
      this.room = createInnRoom();
      this.camera = new THREE.OrthographicCamera(-8, 8, 5, -5, .1, 60);
      this.camera.position.set(0, 8, 16);
      this.camera.lookAt(0, 3.8, 0);
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#162342');
      this.ambient = new THREE.AmbientLight('#ffffff', 1.65);
      this.sun = new THREE.DirectionalLight('#fff1d9', 2.3);
      this.sun.position.set(-4, 8, 7);
      this.scene.add(this.room.root, this.ambient, this.sun);
      this.putOutside();
    }).catch(error => {
      this.ready = null;
      console.warn('Could not load the inn', error);
    });
  }

  putOutside() {
    this.display?.removeFromParent();
    this.display = null;
    if (!this.featured) return;
    const slot = this.room.slots.find(s => s.id === this.featured);
    this.display = slot.trophy.clone();
    this.display.visible = true;
    this.display.position.set(POST.x, POST.top + .8, POST.z);
    this.display.rotation.set(0, 0, 0);
    this.display.scale.setScalar(1.12);
    this.object3d.add(this.display);
  }

  update(dt, game) {
    if (this.isOpen) {
      if (this.jingle) this.play(dt);
      const input = game.input;
      if (input.hit('interact') || input.wasPressed('Escape')) this.close();
      else if (this.room) {
        if (input.wasPressed('ArrowLeft')) this.move(-1, true);
        else if (input.wasPressed('ArrowRight')) this.move(1, true);
        else if (input.wasPressed('ArrowUp', 'ArrowDown')) this.move(5, true);
      }
      return;
    }
    const p = game.player, pos = p.object3d.position;
    const d = pos.distanceToSquared(this.object3d.position);
    this.object3d.visible = d < 110 * 110;
    this.light.intensity = game.dayNight.nightness * 11;
    if (this.featured && d < 36 * 36 && !this.ready && !this.tried) {
      this.tried = true;
      this.prepare();
    }
    if (d > 3.2 ** 2 || p.boat || p.dead || p.swimming || !p.onGround || game.isUiOpen() || game.bossBar?.boss) return;
    game.dialog.offerInteraction('Press T to rest or see your trophies at the inn', Math.sqrt(d), () => this.open());
  }

  buildMenu() {
    const el = this.el = document.createElement('section');
    el.className = 'inn hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Crestview Inn');
    el.innerHTML = `
      <header><div><span>Crestview Inn</span><h2>Bobert’s room</h2></div>
        <strong class="inn-count"></strong>
        <button data-do="close" aria-label="Leave the inn">×</button></header>
      <div class="inn-stage"><span>Lighting the lamps…</span></div>
      <footer>
        <div class="inn-card">
          <button data-do="prev" aria-label="Previous trophy">‹</button>
          <div aria-live="polite"><h3></h3><p></p></div>
          <button data-do="next" aria-label="Next trophy">›</button>
        </div>
        <div class="inn-actions">
          <button data-do="display"></button>
          <button data-do="dusk">Wait for dusk</button>
          <button data-do="morning">Sleep until morning</button>
        </div>
      </footer>`;
    this.stage = el.querySelector('.inn-stage');
    this.stand = el.querySelector('[data-do=display]');
    el.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !this.isOpen) return;
      const { do: action, trophy } = button.dataset;
      if (trophy) this.choose(trophy, true);
      if (action === 'prev' || action === 'next') this.move(action === 'prev' ? -1 : 1);
      if (action === 'display') {
        this.featured = this.featured === this.chosen ? null : this.chosen;
        this.putOutside();
        this.choose(this.chosen);
        this.game.sound.play('magic');
      }
      if (action === 'dusk' || action === 'morning') this.game.dayNight.rest(action === 'morning');
      if (['dusk', 'morning', 'close'].includes(action)) this.close();
    });
    document.body.append(el);
    bindMenuKeys(this);
  }

  async open() {
    if (!this.el) this.buildMenu();
    this.isOpen = true;
    const { game, el } = this;
    this.owned = this.earned();
    el.querySelector('.inn-count').textContent = `${this.owned.length} / ${Object.keys(keepsakes).length} trophies`;
    const night = game.dayNight.isNight;
    el.querySelector('[data-do=dusk]').hidden = night;
    this.stand.hidden = true;
    el.classList.remove('hidden');
    document.body.classList.add('at-inn');
    el.querySelector('[data-do=close]').focus({ preventScroll: true });
    game.sound.play('open');
    game.redraw = true;
    if (!this.room) await this.prepare();
    if (!this.isOpen) return;
    if (!this.room) {
      this.close();
      game.questLog.toast('The inn didn’t load. Check your connection and try again.');
      return;
    }
    this.room.setNight(night);
    this.ambient.color.set(night ? '#b7c4ff' : '#ffffff');
    this.sun.color.set(night ? '#ffc28c' : '#fff1d9');
    this.sun.intensity = night ? 1.9 : 2.3;
    this.stage.replaceChildren();
    for (const slot of this.room.slots) {
      const { id, trophy } = slot;
      trophy.visible = this.owned.includes(id);
      const button = slot.button = document.createElement('button');
      button.dataset.trophy = id;
      button.setAttribute('aria-label', keepsakes[id][0] + (trophy.visible ? '' : ', not found yet'));
      if (!trophy.visible) button.innerHTML = '<span>?</span>';
      this.stage.append(button);
    }
    this.choose(this.featured ?? this.owned.at(-1) ?? 'slime');
  }

  move(delta, focus = false) {
    if (!this.room) return;
    const slots = this.room.slots;
    const i = slots.findIndex(s => s.id === this.chosen);
    const next = slots[(i + delta + slots.length) % slots.length];
    this.choose(next.id, true);
    if (focus) next.button.focus({ preventScroll: true });
  }

  choose(id, tapped = false) {
    this.endTune();
    this.chosen = id;
    const found = this.owned.includes(id);
    if (tapped && found) {
      const { game } = this;
      const sounds = { slime: 'squish', tower: 'ice', charibdis: 'splash', vine: 'boing', thomage: 'spirit', velizar: 'fire', king: 'coin', fair: 'magic' };
      const notes = id === 'birds' ? game.trail.flock : id === 'hush' ? game.frost.bells : [];
      const slot = this.room.slots.find(s => s.id === id);
      this.jingle = { slot, time: 0, notes, next: 0 };
      if (!notes.length) game.sound.play(sounds[id], { volume: .65 });
      this.play(0);
    }
    const [name, hint, memory] = keepsakes[id];
    this.el.querySelector('h3').textContent = name;
    this.el.querySelector('p').textContent = found ? memory : hint;
    this.stand.hidden = !found;
    this.stand.textContent = this.featured === id ? 'Take off the stand' : 'Display outside';
    for (const slot of this.room.slots) {
      slot.button.setAttribute('aria-current', String(slot.id === id));
      slot.button.classList.toggle('featured', slot.id === this.featured);
    }
    this.game.redraw = true;
  }

  // Ring the same notes heard at the roost, or replay this save’s own flock
  // in discovery order. Use the menu clock so leaving also stops the tune.
  play(dt) {
    const j = this.jingle;
    j.time += dt;
    if (j.next < j.notes.length && j.time >= j.next * .24) {
      this.game.sound.play('note', { pitch: j.notes[j.next++].pitch, volume: .85 });
    }
    const age = j.time - Math.max(0, j.next - 1) * .24;
    if (age >= .44) return this.endTune();
    if (this.reduced.matches) return;
    const pop = Math.sin(age / .44 * Math.PI);
    const mesh = j.slot.trophy;
    mesh.rotation.y = Math.sin(age * 13) * pop * .65;
    mesh.position.y = pop * .16;
    if (j.slot.id === 'slime') mesh.scale.set(1 - pop * .07, 1 + pop * .14, 1 - pop * .07);
    this.game.redraw = true;
  }

  endTune() {
    if (!this.jingle) return;
    const mesh = this.jingle.slot.trophy;
    mesh.rotation.y = mesh.position.y = 0;
    mesh.scale.setScalar(1);
    this.jingle = null;
    this.game.redraw = true;
  }

  // Draw once, on changes and on resize. Use the existing WebGL context and
  // project the shelf anchors so the same buttons line up at every aspect ratio.
  draw(renderer) {
    if (!this.room?.slots[0].button) return;
    const { stage, camera } = this;
    const box = stage.getBoundingClientRect();
    const w = window.innerWidth, h = window.innerHeight;
    const scale = Math.max(1, Math.min(box.width / 16.6, box.height / 9.9));
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    camera.left = -cx / scale;
    camera.right = (w - cx) / scale;
    camera.top = cy / scale;
    camera.bottom = (cy - h) / scale;
    camera.updateProjectionMatrix();
    renderer.render(this.scene, camera);
    const at = new THREE.Vector3();
    stage.style.setProperty('--slot', `${scale * 1.78}px`);
    for (const { anchor, button } of this.room.slots) {
      anchor.getWorldPosition(at).project(camera);
      button.style.left = `${(at.x + 1) * w / 2 - box.x}px`;
      button.style.top = `${(1 - at.y) * h / 2 - box.y}px`;
    }
  }

  close() {
    this.endTune();
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('at-inn');
    this.game.redraw = true;
  }
}
