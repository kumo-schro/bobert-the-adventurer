import * as THREE from 'three';
import { Input } from './Input.js';
import { FOG } from '../config.js';
import { microDetail } from './MicroDetail.js';
import { Post } from './Post.js';

/**
 * Owns the renderer, scene, camera and the main loop.
 * Everything else is an Entity added with game.add(entity).
 */
export class Game {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // sharp enough, and far less to draw on big screens
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.post = new Post(this.renderer);
    this.microDetail = microDetail; // little voxels near the camera (see core/MicroDetail.js)
    // Graphics without a real graphics card (software rendering) get the light version.
    const gl = this.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(gpu)) {
      this.post.light = true;
      microDetail.reachScale = 0.5;
    } // occlusion, glow and tone mapping (see core/Post.js)

    this.scene = new THREE.Scene();
    // Nothing past the fog is drawn (the fog hides it anyway). The sky is drawn at any distance;
    // Underwater changes the far plane along with the fog.
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, FOG.far + 20);
    this.input = new Input(this.renderer.domElement);

    this.entities = [];
    // Shapes characters can't walk through. See core/collision.js.
    this.colliders = [];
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
    return entity;
  }

  remove(entity) {
    const i = this.entities.indexOf(entity);
    if (i === -1) return;
    this.entities.splice(i, 1);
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
      const lh = land.hillHeightAt ? land.hillHeightAt(x, z) : land.heightAt(x, z);
      if (lh !== null && lh > h) h = lh;
    }
    return h;
  }

  /** True if (x, z) is somewhere you can walk (not the sea). Positive margin keeps away from the edge. */
  isWalkable(x, z, margin = 0) {
    if (this.terrain?.isInside(x, z, margin)) return true;
    return this.lands.some((land) => land.isInside(x, z, margin));
  }

  /** Freeze the action for a split second (makes big hits feel punchy). */
  hitStop(seconds) {
    this.hitStopTimer = Math.max(this.hitStopTimer ?? 0, seconds);
  }

  /** Slow everything down for a moment (real seconds), like after a Perfect Dodge. */
  slowMo(seconds, scale = 0.3) {
    this.slowMoTimer = seconds;
    this.slowMoScale = scale;
  }

  /** Move the player somewhere else instantly (down a trapdoor...), with a quick fade. */
  teleport(x, z, { y = null, facing } = {}) {
    const player = this.player;
    player.object3d.position.set(x, y ?? (this.isWalkable(x, z) ? this.heightAt(x, z) : 0), z);
    player.velocity.set(0, 0, 0);
    player.swimming = false;
    if (facing !== undefined) player.model.root.rotation.y = facing;
    this.cameraRig?.snap();
    this.statusBar?.fade();
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    const now = performance.now();
    // Clamp dt so a backgrounded tab doesn't cause a giant physics step.
    const dt = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;
    this.advance(dt);
    this.render();
  }

  /** Draw one frame. Everything that draws the world goes through here (post effects too). */
  render() {
    microDetail.update(this.camera); // little voxels on the surfaces near the camera
    // a little brighter in the dark, so night stays readable after the filmic tone mapping
    this.post.compositeMaterial.uniforms.exposure.value = 1.16 + 0.75 * (this.dayNight?.nightness ?? 0);
    this.post.render(this.scene, this.camera);
  }

  /** One frame of the game (everything but drawing it). Tests call this directly, see testing/TestDriver.js. */
  advance(dt) {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      dt *= 0.05; // nearly frozen
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt;
      // Ease back to full speed over the last 0.2 seconds.
      const k = Math.min(1, this.slowMoTimer / 0.2);
      dt *= this.slowMoScale + (1 - this.slowMoScale) * (1 - k);
    }
    this.elapsed += dt;

    this.uiWasOpen = this.isUiOpen(); // so the Esc that closes one menu doesn't open another
    for (const entity of this.entities) entity.update(dt, this);
    this.input.endFrame();
  }
}
