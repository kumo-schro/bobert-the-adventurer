import * as THREE from 'three';
import { disposeModel } from '../models/character.js';
import { h, put } from './dom.js';
import { studioModel } from './studioModel.js';
export { loadStudio } from './studioModel.js';

function bounds(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  object.traverseVisible(node => {
    if (!node.isMesh) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.union(geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
  });
  return box;
}

export function mountStudio(el, file, id, entry, getMonsters) {
  const { object, clips } = studioModel(file, id, entry, getMonsters);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D preview. Drag or use arrow keys to turn. Use + and − to zoom.');
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff0d9, 3.1);
  key.position.set(-4, 7, 6);
  const rim = new THREE.DirectionalLight(0xa0dfff, 2);
  rim.position.set(3, 4, -5);
  scene.add(object, key, rim, new THREE.HemisphereLight(0xdce9ff, 0xffdbd4, 1.25));
  const camera = new THREE.PerspectiveCamera(30, 1, .03, 200);
  const target = new THREE.Vector3();
  const offset = new THREE.Spherical();
  let yaw, pitch, zoom, distance;
  let clip = clips[0], seconds = 0, speed = 1;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false, last = 0, frame;
  const button = (label, text, onclick) => h('button', { type: 'button', 'aria-label': label, title: label, onclick }, text);
  const animation = h('select', { 'aria-label': 'Animation', onchange() {
    clip.dispose?.();
    clip = clips[animation.selectedIndex];
    seconds = 0;
    reset();
  } }, clips.map((c, i) => h('option', { value: c.id ?? String(i) }, c.label)));
  const rate = h('select', { 'aria-label': 'Playback speed', onchange() { speed = Number(rate.value); } },
    [1, .5, .25].map(v => h('option', { value: String(v) }, v + '×')));
  const play = h('button.primary', { type: 'button', onclick: () => toggle(!playing) });
  const time = h('output');
  const scrub = h('input', { type: 'range', min: 0, max: 1000, 'aria-label': 'Time in animation', oninput() {
    toggle(false);
    seconds = Number(scrub.value) / 1000 * clip.duration();
    draw();
  } });
  const hint = h('.stage-hint');
  const view = h('.stage-view', null, canvas, hint,
    h('.stage-tools', null, button('Zoom out', '−', () => turn(0, 0, .8)), button('Zoom in', '+', () => turn(0, 0, 1.25)),
      button('Reset view', 'Reset', reset)));
  put(el, view, h('.stage-controls', null, animation, play, button('Next frame', 'Step', () => {
    toggle(false);
    seconds = seconds >= clip.duration() ? 0 : Math.min(clip.duration(), seconds + 1 / 30);
    draw();
  }), rate, h('.stage-time', null, scrub, time)));

  function toggle(value) {
    playing = value;
    play.textContent = value ? 'Pause' : 'Play';
    schedule();
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = 0;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!last) last = now;
    if (now - last >= 1000 / 30 - 1) {
      seconds = (seconds + Math.min(.1, (now - last) / 1000) * speed) % clip.duration();
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function draw() {
    const duration = clip.duration();
    seconds = Math.min(seconds, duration);
    const text = clip.sample(seconds) || '';
    if (hint.textContent !== text) hint.textContent = text;
    scrub.value = Math.round(1000 * seconds / duration);
    time.textContent = seconds.toFixed(2) + ' / ' + duration.toFixed(2) + ' s';
    render();
  }
  function render() {
    offset.set(distance / zoom, Math.PI / 2 - pitch, yaw);
    camera.position.setFromSpherical(offset).add(target);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }
  function fit() {
    const width = view.clientWidth, height = view.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const size = box.getSize(new THREE.Vector3());
    box.getCenter(target);
    if (clip.span) target.set(0, size.y * .25, clip.centerZ ?? 0);
    const padding = file === 'weapons' || id === 'Bobert' ? 1.45 : 1.18;
    const span = clip.span
      ? Math.max(clip.span * 1.26 / Math.min(1, camera.aspect), size.y * 1.6, size.x * 1.1 / camera.aspect)
      : Math.max(size.y * padding + size.z * .22, Math.max(size.x, size.z) * padding / camera.aspect);
    distance = span / (2 * Math.tan(Math.PI / 12)) + (clip.span ? 0 : size.z * .48);
    render();
  }
  function reset() {
    zoom = 1;
    yaw = clip.span ? 1.1 : .46;
    pitch = clip.span ? .76 : .22;
    fit();
    draw();
  }
  function turn(x, y, factor = 1) {
    yaw += x;
    pitch = THREE.MathUtils.clamp(pitch + y, -.5, 1.48);
    zoom = THREE.MathUtils.clamp(zoom * factor, .45, 4);
    render();
  }
  let x, y;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    x = e.clientX;
    y = e.clientY;
  };
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    turn((x - e.clientX) * .012, (e.clientY - y) * .012);
    x = e.clientX;
    y = e.clientY;
  };
  canvas.onkeydown = e => {
    const action = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15], '+': [0, 0, 1.25], '=': [0, 0, 1.25], '-': [0, 0, .8] }[e.key];
    if (action) { e.preventDefault(); turn(...action); }
  };

  clip.sample(0);
  const box = bounds(object);
  // Feedback deep links restore a paused frame. Resolve by action name so
  // reordering the menu won't move a note to a different attack.
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const selected = clips.findIndex(c => c.label === params.get('action'));
  if (selected >= 0) {
    clip.dispose?.();
    clip = clips[selected];
    animation.selectedIndex = selected;
    seconds = THREE.MathUtils.clamp(Number(params.get('at')) || 0, 0, clip.duration());
    speed = [.25, .5, 1].includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1;
    rate.value = String(speed);
    playing = false;
  }
  reset();
  toggle(playing);
  const resize = new ResizeObserver(fit);
  resize.observe(view);
  document.addEventListener('visibilitychange', schedule);
  return {
    context: () => ({ action: clip.label, seconds: +seconds.toFixed(3), speed, playing }),
    visibility(value) { visible = value; schedule(); },
    refresh() { draw(); if (clip.span) fit(); },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      clip.dispose?.();
      disposeModel(object);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
