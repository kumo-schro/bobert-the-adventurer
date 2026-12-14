import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { CAMERA, SEA } from '../config.js';
import { cameraFade } from '../core/textures.js';
import { shoreDistance } from '../world/terrain.js';

const _dir = new THREE.Vector3();

const CONVERSATION_DISTANCE = 7;
const SEE_THROUGH = 0.25; // how see-through a wall gets when it's between the camera and the player

/**
 * Third-person orbit camera that follows a target entity. Drag (left or right mouse) to orbit,
 * scroll or -/= to zoom, Q/E to turn, R/G to tilt, and C to swing round behind the player.
 * Where you go never changes the view by itself: walls, houses and the tower that get between
 * the camera and the player turn see-through instead of the camera moving.
 * While a dialog with a `focus` entity is open, it swings round to show both characters side-on,
 * and while the customization screen is open it shows the player from the front.
 */
export class CameraRig extends Entity {
  constructor(target, { yaw = CAMERA.yaw, pitch = CAMERA.pitch, distance = CAMERA.distance } = {}) {
    super();
    this.target = target;
    this.yaw = yaw;
    this.pitch = pitch;
    this.distance = distance;
    this.zoom = distance; // smoothed distance actually used
    this.tilt = pitch; // smoothed pitch actually used
    this.focus = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.hits = [];
    this.blocking = new Set();
    this.faded = new Map(); // wall mesh -> { opacity, material it had before }
  }

  onAdd(game) {
    game.cameraRig = this;
    this.game = game;
    this.focus.copy(this.target.object3d.position);
    this.update(0, game);
  }

  /** Give the camera a little shake (0.1 = a tap, 0.4 = a big thump). */
  shake(amount) {
    if (this.game.effects.reduced) return;
    this.shakeAmount = Math.max(this.shakeAmount ?? 0, amount);
  }

  /** Jump straight to the target (after a teleport), looking from behind it. */
  snap() {
    this.shakeAmount = 0;
    this.manualUntil = 0;
    this.recenter = false;
    this.yaw = this.target.model.root.rotation.y + Math.PI;
    this.focus.copy(this.target.object3d.position);
    this.hillDistance = null;
    this.shoreLift = 0;
    this.belowSurface = false;
    this.update(0, this.game);
  }

  update(dt, game) {
    const { input, camera } = game;

    const turn = input.drag.dx * 0.008 - input.axisOf('camRight', 'camLeft') * 2.6 * dt;
    const tilt = input.drag.dy * 0.006 + input.axisOf('tiltDown', 'tiltUp') * 1.5 * dt;
    this.yaw -= turn;
    this.pitch = THREE.MathUtils.clamp(this.pitch + tilt, CAMERA.minPitch, CAMERA.maxPitch);
    const zoomKeys = input.axisOf('zoomOut', 'zoomIn');
    this.distance = THREE.MathUtils.clamp(this.distance * input.pinchScale * (1 + input.wheel * 0.001) * (1 - zoomKeys * 1.2 * dt), 4, 40);

    // C: swing round behind the player (any other turning cancels it).
    if (input.hit('camBehind')) this.recenter = true;
    if (turn !== 0) this.recenter = false;
    if (this.recenter) {
      const behind = wrapAngle(this.target.model.root.rotation.y + Math.PI - this.yaw);
      this.yaw += behind * (1 - Math.exp(-8 * dt));
      if (Math.abs(behind) < 0.01) this.recenter = false;
    }

    const t = this.target.object3d.position;
    let fx = t.x;
    let fz = t.z;
    let wantedZoom = this.distance;
    let wantedTilt = this.pitch;
    const enemy = this.target.combat?.target;
    if (enemy && !game.isUiOpen()) {
      const m = enemy.object3d.position;
      const dx = m.x - t.x, dz = m.z - t.z;
      const separation = Math.hypot(dx, dz);
      if (turn) this.manualUntil = game.elapsed + .75;
      if (separation > .8 && !(game.elapsed < this.manualUntil)) {
        this.recenter = false;
        // Look past Bobert’s shoulder when a small foe would hide behind him.
        const shoulder = .54 * (1 - THREE.MathUtils.smoothstep(separation, 2, 6))
          * (1 - THREE.MathUtils.smoothstep(enemy.radius, .8, 1.5));
        const angle = wrapAngle(Math.atan2(-dx, -dz) + shoulder - this.yaw);
        this.yaw += THREE.MathUtils.clamp(angle * (1 - Math.exp(-6 * dt)), -4 * dt, 4 * dt);
      }
      const weight = Math.min(.3, 4 / Math.max(1, separation));
      fx += dx * weight;
      fz += dz * weight;
      wantedZoom = Math.max(this.distance, separation * .65 + enemy.radius);
    }

    const speaker = game.dialog?.isOpen ? game.dialog.focus : null;
    if (speaker) {
      const s = speaker.object3d.position;
      fx = (t.x + s.x) / 2;
      fz = (t.z + s.z) / 2;
      wantedZoom = Math.min(this.distance, CONVERSATION_DISTANCE);
      // Look from the side of the line between them, whichever side we're already nearest.
      const line = Math.atan2(s.x - t.x, s.z - t.z);
      const offA = wrapAngle(line + Math.PI / 2 - this.yaw);
      const offB = wrapAngle(line - Math.PI / 2 - this.yaw);
      this.yaw += (Math.abs(offA) < Math.abs(offB) ? offA : offB) * (1 - Math.exp(-3 * dt));
    }
    // The customization screen (and the class picker): swing round to Bobert's front, close up and low, with him on the
    // left of the screen (the menu is on the right).
    let focusHeight = 1.4;
    // Watch an airborne boss without losing sight of the landing mark.
    // Keep the player's zoom setting and ease back on touchdown.
    const lift = game.bossBar?.boss?.cameraLift;
    if (lift > 0 && !game.effects.reduced && !game.isUiOpen()) {
      focusHeight += Math.min(2.8, lift * .55);
      wantedZoom = Math.max(wantedZoom, this.distance + Math.min(3, lift * .6));
    }
    const preview = game.customizer?.isOpen || game.classPicker?.isOpen;
    const portrait = preview && innerWidth <= 760 && innerHeight >= innerWidth;
    // Frame Bobert above the bottom sheet without lowering the camera into the hills.
    if (portrait && (!camera.view?.enabled || camera.view.fullWidth !== innerWidth || camera.view.fullHeight !== innerHeight)) {
      camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.23, innerWidth, innerHeight);
    } else if (!portrait && camera.view?.enabled) camera.clearViewOffset();
    if (preview) {
      this.yaw += wrapAngle(this.target.model.root.rotation.y - this.yaw) * (dt === 0 ? 1 : 1 - Math.exp(-4 * dt));
      wantedZoom = portrait ? 5.6 : 4.4;
      wantedTilt = 0.2;
      focusHeight = 1.0;
      if (!portrait) {
        fx = t.x + Math.cos(this.yaw) * 0.9;
        fz = t.z - Math.sin(this.yaw) * 0.9;
      }
    }

    // The title screen: drift slowly round, a little higher and further out.
    if (game.titleScreen?.isOpen || document.body.classList.contains('title-open')) {
      if (!game.effects.reduced) this.yaw += dt * 0.05;
      wantedZoom = 17;
      wantedTilt = 0.3;
      focusHeight = 2.5;
    }

    const k = dt === 0 ? 1 : 1 - Math.exp(-10 * dt);
    const ky = dt === 0 ? 1 : 1 - Math.exp(-5 * dt); // softer up and down, so jumps don't jolt the view
    this.focus.x += (fx - this.focus.x) * k;
    this.focus.y += (t.y + focusHeight - this.focus.y) * ky;
    this.focus.z += (fz - this.focus.z) * k;
    const ease = dt === 0 ? 1 : 1 - Math.exp(-4 * dt);
    this.zoom += (wantedZoom - this.zoom) * ease;
    this.tilt += (wantedTilt - this.tilt) * ease;

    _dir.set(
      Math.sin(this.yaw) * Math.cos(this.tilt),
      Math.sin(this.tilt),
      Math.cos(this.yaw) * Math.cos(this.tilt),
    );

    const distance = this.zoom;
    this.seeThrough(dt, game, distance);

    // A touch wider while running or rolling, for a sense of speed (the angle never changes).
    const player = this.target;
    const fov = game.effects.reduced ? 60 : 60 + (player.running ? 4 : 0) + (player.rolling ? 5 : 0);
    const nextFov = camera.fov + (fov - camera.fov) * (dt === 0 ? 1 : 1 - Math.exp(-6 * dt));
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    // A hill or cliff between Bobert and the camera? Come in closer, in front of it.
    // (It comes in at once, but eases back out, so it doesn't bounce on a bumpy ridge.)
    const clear = this.clearOfHills(game, distance);
    const before = this.hillDistance ?? clear; // (nothing yet, or just snapped: straight there)
    this.hillDistance = clear < before ? clear : THREE.MathUtils.damp(before, clear, 4, dt);
    camera.position.copy(this.focus).addScaledVector(_dir, this.hillDistance);
    // Keep the sightline clear of the beach while diving. Lift over the
    // lip instead of snapping forward to the water's edge, then ease down
    // as soon as there's open water behind Bobert.
    const coast = this.shoreSlope * this.hillDistance;
    const previousLift = this.shoreLift ?? 0;
    this.shoreLift = dt === 0 ? coast : previousLift + THREE.MathUtils.clamp(
      THREE.MathUtils.damp(previousLift, coast, 10, dt) - previousLift, -16 * dt, 16 * dt);
    camera.position.y += this.shoreLift;
    // Never inside a hill: stay a little above the ground under the camera.
    if (game.isWalkable(camera.position.x, camera.position.z)) {
      const ground = game.hillHeightAt(camera.position.x, camera.position.z) + 0.8;
      if (camera.position.y < ground) camera.position.y = ground;
    } else if (player.swimming && camera.position.y < 1.2) {
      // When backing onto a beach the lens gets there first. Clear the
      // underwater sand before the ground clamp takes over.
      const away = shoreDistance(game, camera.position, 5);
      const lip = game.dock?.heightAt(camera.position.x, camera.position.z, -away) ?? 0;
      const floor = THREE.MathUtils.lerp(lip + .8, SEA.level - SEA.swimDepth, THREE.MathUtils.smoothstep(away, .5, 5));
      camera.position.y = Math.max(camera.position.y, floor);
    }
    // A wave and a swimmer both bob. Aiming along the horizon should not
    // switch the entire sky and fog back and forth with each ripple.
    this.belowSurface = player.swimming && camera.position.y < SEA.level + (this.belowSurface ? .12 : -.12);
    camera.lookAt(this.focus);
    cameraFade.focus.value.copy(this.focus); // fade foreground scenery without moving the camera
    if (this.shakeAmount > 0.001) {
      const s = this.shakeAmount;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      this.shakeAmount *= Math.exp(-14 * dt);
    }
    // Impacts can shake the view, but only aiming can cross the surface.
    if (player.swimming) {
      const y = camera.position.y;
      camera.position.y = this.belowSurface ? Math.min(y, SEA.level - .07) : Math.max(y, SEA.level + .07);
    }
  }

  /** How far back the camera can go along _dir before the ground (a hill or a cliff) gets in the way. */
  clearOfHills(game, distance) {
    this.shoreSlope = 0;
    const steps = Math.ceil(distance / 0.75);
    // Keep clearing the hills after the swimmer steps ashore. Look two
    // samples past the lens to anticipate the first inland terraces.
    const shore = this.target.swimming || this.shoreLift > .02;
    const end = shore ? steps + 2 : steps;
    for (let i = 2; i <= end; i++) {
      const d = (i / steps) * distance;
      const x = this.focus.x + _dir.x * d;
      const z = this.focus.z + _dir.z * d;
      if (!game.isWalkable(x, z)) continue;
      const height = game.hillHeightAt(x, z);
      const slope = (height + .8 - this.focus.y) / Math.min(d, distance);
      if (shore && slope < .65) {
        this.shoreSlope = Math.max(this.shoreSlope, slope - _dir.y);
      } else if (i <= steps && height + .4 > this.focus.y + (_dir.y + this.shoreSlope) * d) return Math.max(2.5, d - .8);
    }
    return distance;
  }

  /** Fade out any wall between the camera and the player, and fade walls back in once they're clear. */
  seeThrough(dt, game, distance) {
    const { hits, blocking } = this;
    hits.length = 0;
    blocking.clear();
    this.raycaster.set(this.focus, _dir);
    this.raycaster.far = distance;
    // A shrine wall may be a group of chunks. Fade just the intersected pieces.
    for (const root of game.cameraBlockers) {
      if (root.visible && !root.userData.ignoreCamera) this.raycaster.intersectObject(root, true, hits);
    }
    for (const hit of hits) if (hit.object.visible && !hit.object.userData.ignoreCamera) blocking.add(hit.object);
    for (const mesh of blocking) {
      if (this.faded.has(mesh)) continue;
      // Its own copy of the material, so other things that share it don't fade too.
      this.faded.set(mesh, { opacity: 1, original: mesh.material });
      mesh.material = mesh.material.clone();
      mesh.material.transparent = true;
    }
    const k = dt === 0 ? 1 : 1 - Math.exp(-8 * dt);
    for (const [mesh, fade] of this.faded) {
      fade.opacity += ((blocking.has(mesh) ? SEE_THROUGH : 1) - fade.opacity) * k;
      mesh.material.opacity = fade.opacity;
      mesh.material.depthWrite = fade.opacity > 0.9;
      // A roof cut away by a cave must immediately regain its hidden
      // material. Fading the clone back to opaque would briefly cover Bobert.
      if (mesh.userData.ignoreCamera || (!blocking.has(mesh) && fade.opacity > 0.99)) {
        mesh.material.dispose();
        mesh.material = fade.original;
        this.faded.delete(mesh);
      }
    }
  }
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
