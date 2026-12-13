import { test, expect, openGame } from './helpers.js';
import { Group, Scene } from 'three';
import { bakeLayers } from '../src/core/relief/bake.js';
import { LAYERS } from '../src/core/relief/layers.js';
import { surfaces, CHUNK, KIND } from '../src/world/lush/surfaces.js';

test('compact texture bake keeps all block materials and their tint references', () => {
  const size = 32;
  const { A, B, ref } = bakeLayers(size);
  expect(A.length).toBe(size * size * LAYERS.length * 4);
  expect(B.length).toBe(A.length);
  expect(ref.length).toBe(LAYERS.length * 4);
  expect(ref.every(Number.isFinite)).toBe(true);
});

test('streamed ground updates the grass at a chunk border exactly once', () => {
  const scene = new Scene();
  const register = (mesh) => surfaces.addMerged(mesh, [
    { x: 0.5, y: 0.5, z: 0.5, sx: 1, sy: 1, sz: 1, color: '#668833' },
  ], [0], () => true, KIND.GRASS);
  const first = new Group(), next = new Group();
  first.position.x = CHUNK - 1;
  next.position.x = CHUNK;
  scene.add(first);
  register(first);
  register(next);
  surfaces.resolve(scene);
  const border = surfaces.chunk(0, 0);
  const before = border.version;
  expect(surfaces.surfAt(CHUNK, 0)).toBe(-Infinity);
  scene.add(next);
  surfaces.resolve(scene);
  expect(surfaces.surfAt(CHUNK, 0)).toBe(surfaces.surfAt(CHUNK - 1, 0));
  expect(border.version).toBeGreaterThan(before);
  const version = surfaces.version;
  register(next);
  surfaces.resolve(scene);
  expect(surfaces.version).toBe(version);
});

test('evicting streamed tiles removes pending and placed surfaces but keeps static scenery', () => {
  const scene = new Scene();
  const x = CHUNK * 4 + 0.5;
  const add = (bx, h, attach = true) => {
    const mesh = new Group();
    surfaces.addMerged(mesh, [{ x: bx, y: h - 0.5, z: 0.5, sx: 1, sy: 1, sz: 1, color: '#668833' }], [0], () => true, KIND.GRASS);
    if (attach) scene.add(mesh);
    return mesh;
  };
  add(x, 1);
  surfaces.beginTile();
  add(x, 3);
  add(x + CHUNK, 2);
  const pending = add(x, 4, false);
  const release = surfaces.endTile();
  surfaces.resolve(scene);
  expect(surfaces.surfAt(x, 0)).toBe(3);
  release();
  scene.add(pending);
  surfaces.resolve(scene);
  expect(surfaces.surfAt(x, 0)).toBe(1);
  expect(surfaces.chunk(5, 0)).toBeUndefined();
});

test('Auto recovers from sustained slow frames and keeps manual quality fixed', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    await game.prepare();
    const g = game.graphics;
    const size = () => game.lighting.sun.shadow.mapSize.x;
    const run = (dt, frames) => {
      for (let i = 0; i < frames; i++) g.watchSpeed(dt);
    };
    g.allowAdapt = true;
    const initial = game.renderer.getPixelRatio();
    run(1 / 60, 60);
    run(0.5, 1);
    run(1 / 60, 100);
    const afterHitch = game.renderer.getPixelRatio();
    run(0.3, 80);
    const slow = game.renderer.getPixelRatio();
    const slowShadow = size();
    g.cycleQuality(); // Smooth
    const smooth = game.renderer.getPixelRatio();
    run(0.3, 80);
    const afterSmooth = game.renderer.getPixelRatio();
    g.cycleQuality(); // Full
    const full = size();
    run(0.3, 80);
    return { initial, afterHitch, slow, slowShadow, smooth, afterSmooth, full, afterFull: size() };
  });
  expect(result.afterHitch).toBe(result.initial);
  expect(result.slow).toBeLessThan(result.initial);
  expect(result.slowShadow).toBeLessThan(result.full);
  expect(result.afterSmooth).toBe(result.smooth);
  expect(result.afterFull).toBe(result.full);
});
