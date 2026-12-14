import * as THREE from 'three';
import { Colliders } from './collision.js';
import { surfaces } from '../world/lush/surfaces.js';
import { FrameMeter } from './FrameMeter.js';
import { TerrainStream } from '../world/TerrainStream.js';
import { ScreenEffects, initialPixelRatio } from './displaySettings.js';
import { Input } from './Input.js';
import { Graphics } from './Graphics.js';
import { FOG } from '../config.js';

// Reject other islands before sampling their noisy coastlines. The heightfield includes
// every headland and the extra margin the terrain keeps at the shore.
function nearLand(land, x, z, extra = 2) {
  const f = land.field;
  return !f || (Math.abs(x - f.cx) <= f.reach + extra && Math.abs(z - f.cz) <= f.reach + extra);
}

/**
 * Owns the renderer, scene, camera and the main loop.
 * Everything else is an Entity added with game.add(entity).
 */
export class Game {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    // A software renderer (like the tests' one) gets the light version: less grass and leaves.
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.lowPower = /swiftshader|llvmpipe|software/i.test(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '');

    this.renderer.setPixelRatio(initialPixelRatio(this.lowPower));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.terrainStream = new TerrainStream();
    surfaces.enabled = !this.lowPower;
    this.effects = new ScreenEffects(this);
    this.meter = new FrameMeter(this.renderer);
    this.scene = new THREE.Scene();
    // Nothing past the fog is drawn (the fog hides it anyway). The sky is drawn at any distance;
    // Underwater changes the far plane along with the fog.
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, FOG.far + 20);
    this.input = new Input(this.renderer.domElement);

    this.entities = [];
    this.updating = -1;
    // Shapes characters can't walk through. See core/collision.js.
    this.colliders = new Colliders();
    // Every monster currently in the world (they add and remove themselves).
    this.monsters = [];
    // Circles { x, z, radius } where scenery (trees, flowers) shouldn't be placed.
    this.reservedAreas = [];
    // Meshes the camera shouldn't pass through (it zooms in instead).
    this.cameraBlockers = [];
    // The ground entity registers itself here so others can ask about height/bounds.
    this.terrain = null;
    // Other places you can stand on besides the main island (the dock, the tower island...).
    // Each has isInside(x, z, margin) and heightAt(x, z) (null where it doesn't cover).
    this.lands = [];
    // Screens like the dialog box and the shop. While any is open, the world pauses for the player.
    this.ui = [];

    this.elapsed = 0;
    this._last = performance.now();

    window.addEventListener('resize', () => this.resize());
  }

  add(entity) {
    this.entities.push(entity);
    this.scene.add(entity.object3d);
    entity.onAdd(this);
    this.graphics?.addLights(entity.object3d);
    return entity;
  }

  remove(entity) {
    const i = this.entities.indexOf(entity);
    if (i === -1) return;
    this.entities.splice(i, 1);
    // Removing a timer, projectile or defeated monster mustn't skip the following entity.
    if (i <= this.updating) this.updating--;
    this.graphics?.removeLights(entity.object3d);
    this.scene.remove(entity.object3d);
    entity.onRemove(this);
  }

  /** True while a dialog, shop or other menu is open. */
  isUiOpen() {
    return this.ui.some((u) => u.isOpen);
  }

  /** True if (x, z) is within `margin` of a reserved area (village buildings, paths...). */
  isReserved(x, z, margin = 0) {
    return this.reservedAreas.some((a) => Math.hypot(a.x - x, a.z - z) < a.radius + margin);
  }

  /** Ground height at a world position (the highest of the island, dock, stairs...). */
  heightAt(x, z) {
    let h = this.terrain ? this.terrain.heightAt(x, z) : 0;
    for (const land of this.lands) {
      if (!nearLand(land, x, z)) continue;
      const lh = land.heightAt(x, z);
      if (lh !== null && lh > h) h = lh;
    }
    return h;
  }

  /**
   * Just the hills (not buildings you can stand on, like the tower, which turn see-through for
   * the camera instead): a land can say so with hillHeightAt(x, z).
   */
  hillHeightAt(x, z) {
    let h = this.terrain ? this.terrain.heightAt(x, z) : 0;
    for (const land of this.lands) {
      if (!nearLand(land, x, z)) continue;
      const lh = land.hillHeightAt ? land.hillHeightAt(x, z) : land.heightAt(x, z);
      if (lh !== null && lh > h) h = lh;
    }
    return h;
  }

  /** True if (x, z) is somewhere you can walk (not the sea). Positive margin keeps away from the edge. */
  isWalkable(x, z, margin = 0) {
    const extra = 2 + Math.max(0, -margin);
    if (this.terrain && nearLand(this.terrain, x, z, extra) && this.terrain.isInside(x, z, margin)) return true;
    for (const land of this.lands) if (nearLand(land, x, z, extra) && land.isInside(x, z, margin)) return true;
    return false;
  }

  /** Freeze the action for a split second (makes big hits feel punchy). */
  hitStop(seconds) {
    if (!this.effects.impact) return;
    this.hitStopTimer = Math.max(this.hitStopTimer ?? 0, seconds);
  }

  /** Slow everything down for a moment (real seconds), like after a Perfect Dodge. */
  slowMo(seconds, scale = 0.3) {
    this.slowMoTimer = seconds;
    this.slowMoScale = scale;
  }

  // Only trips chosen from a travel menu have a departure. Teleport stays
  // synchronous for cutscenes, loading saves, arena transitions and rescues.
  sail(destination, go) {
    if (this.crossing) return;
    const duration = this.effects.reduced ? .08 : .22;
    this.crossing = { duration, go };
    this.statusBar.depart(destination, duration);
  }

  /** Move the player somewhere else instantly (down a trapdoor...), with a quick fade. */
  teleport(x, z, { y = null, facing, swimming = false } = {}) {
    const player = this.player;
    player.combat.clear();
    player.resetCombat();
    if (this.windRoad?.taken) this.windRoad.reset();
    player.object3d.position.set(x, y ?? (this.isWalkable(x, z) ? this.heightAt(x, z) : 0), z);
    // Spirits may already have a new target on the first frame after a trip.
    for (const spirit of player.familiars) spirit.object3d.position.set(x, player.object3d.position.y + 2, z);
    player.velocity.set(0, 0, 0);
    player.swimming = swimming;
    player.gliding = player.skating = player.running = false;
    player.prone = player.landTimer = player.jumpBuffer = player.coyote = player.stunTimer = 0;
    player.onGround = !swimming && player.object3d.position.y <= this.heightAt(x, z) + .01;
    this.slowMoTimer = this.hitStopTimer = 0;
    if (facing !== undefined) player.model.root.rotation.y = facing;
    player.animate(0, false, this);
    this.cameraRig?.snap();
    if (this.graphics) this.graphics.envAge = Infinity;
    this.statusBar?.fade();
    // Interactions can move Bobert after the scenery has already updated.
    // Keep the curtain opaque until the destination gets a full frame.
    this.arrivalFade = this.statusBar?.transition;
    this.arrivalFade?.pause();
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.graphics?.updateResolution();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.redraw = true;
  }

  prepare() {
    this.graphics ??= new Graphics(this);
    return this.prepared ??= this.graphics.prepare();
  }

  async start() {
    await this.prepare();
    this.input.endFrame(); // don't trigger menu actions from keys pressed under the loader
    this._last = performance.now() - 1000 / 60;
    this.tick();
    this._last = performance.now(); // drawing the loading frame isn't time spent playing
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    const now = performance.now();
    // Clamp dt so a backgrounded tab doesn't cause a giant physics step.
    const dt = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;
    this.advance(dt);
    if (this.arrivalFade) return;
    // Paused menus are HTML. A static backdrop can stay on the canvas until a change.
    const still = this.pauseMenu?.isOpen || this.guide?.isOpen || this.inn?.isOpen;
    if (still && this.pausedFrame && !this.redraw) {
      this.meter.idle();
      return;
    }
    this.pausedFrame = !!still;
    this.redraw = false;
    const updated = this.meter.details ? performance.now() : 0;
    if (this.meter.details) this.renderer.info.reset();
    this.render();
    this.meter.frame(this, now, updated);
  }

  /** Draw one frame. Everything that draws the world goes through here (post effects too). */
  render() {
    if (this.inn?.isOpen) return this.inn.draw(this.renderer);
    this.graphics ??= new Graphics(this);
    this.terrainStream.prepare(this);
    this.foliage?.prepare(this);
    if (this.customizer?.isOpen) this.customizer.drawPortrait(this.graphics);
    else this.graphics.render();
  }

  /** One frame of the game (everything but drawing it). Tests call this directly, see testing/TestDriver.js. */
  advance(dt) {
    const arrival = this.arrivalFade;
    // A menu selection belongs to the menu for the entire frame, even
    // if its handler closes it before the player processes the same key.
    this.uiWasOpen = this.isUiOpen();
    this.input.beginFrame(this);
    const pause = this.pauseMenu;
    if (this.crossing) {
      this.crossing.duration -= dt;
      if (this.crossing.duration <= 0) {
        const { go } = this.crossing;
        this.crossing = null;
        try {
          go();
        } catch (error) {
          this.statusBar.fade();
          this.questLog.toast('The crossing was interrupted. Try again at the dock.');
          console.warn('Interrupted crossing', error);
        }
      }
    } else if (this.inn?.isOpen) {
      this.inn.update(dt, this);
      this.sound.update(dt, this);
      this.music.update(dt, this);
    } else if (pause?.isOpen || pause?.child) {
      // Only the open menus get time. This also preserves queued hits and the daylight clock.
      if (pause.child?.isOpen) pause.child.update(dt, this);
      pause.update(dt, this);
      this.music?.update(dt, this); // fade and apply the pause menu's audio settings
      if (this.customizer?.isOpen || this.camera.view?.enabled) this.cameraRig.update(dt, this);
    } else this.advanceWorld(dt);

    // A touchscreen laptop can have a mouse as its primary pointer, so
    // capture and release gestures independently of the on-screen stick.
    this.input.setTouchCamera(!this.isUiOpen());
    this.input.endFrame();
    if (arrival && arrival === this.arrivalFade) {
      this.arrivalFade = null;
      if (arrival.playState === 'paused') arrival.play();
    }
  }

  advanceWorld(dt) {
    // A hit pause can end partway through a long frame. Play the rest at
    // normal speed, or in slow motion if we just countered a Perfect Dodge.
    let stopped = 0;
    if (this.hitStopTimer > 0) {
      stopped = Math.min(dt, this.hitStopTimer);
      this.hitStopTimer -= stopped;
      dt -= stopped;
    }
    if (this.slowMoTimer > 0 && dt > 0) {
      // Ease back to full speed over the last 0.2 seconds. Never overshoot
      // normal speed on the last frame, even at a low frame rate.
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      const k = Math.min(1, this.slowMoTimer / 0.2);
      dt *= 1 - (1 - this.slowMoScale) * k;
    }
    dt += stopped * 0.05;
    this.elapsed += dt;

    for (this.updating = 0; this.updating < this.entities.length; this.updating++) {
      this.entities[this.updating].update(dt, this);
    }
    this.updating = -1;
    this.arena?.finishFrame();
  }
}
