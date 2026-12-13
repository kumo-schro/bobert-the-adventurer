import { test, expect } from '@playwright/test';
import { ActorCollider, Colliders, colliderAt, pushOut } from '../src/core/collision.js';
import { Particles } from '../src/entities/Particles.js';
import { FloatingText } from '../src/ui/FloatingText.js';
import { PerspectiveCamera, Vector3 } from 'three';

test('collision neighborhoods follow walking and teleporting actors in collision order', () => {
  const colliders = new Colliders();
  const actor = new ActorCollider(300, -200, 1);
  actor.isMonster = true;
  const block = { moving: true, x: -200, z: -200, halfX: 1, halfZ: 1 };
  colliders.push(actor, block);
  expect(colliders.near(0, 0)).not.toContain(actor);
  expect(colliderAt(300, -200, colliders)).toBe(actor);
  // Cross tile boundaries in small steps, then jump to the other end of the map.
  for (const x of [-70, -63, -56, -49, -42, -35, -28, -21, -14, -7, 0, 300]) {
    colliders.near(x, 0);
    actor.move(x, 0, colliders);
    block.x = x;
    block.z = 0;
    expect(colliderAt(x, 0, colliders)).toBe(actor);
    expect(colliderAt(x, 0, colliders, c => c.isMonster)).toBe(block);
    const actual = { x: x + 0.25, z: 0.5 };
    const expected = { ...actual };
    pushOut(actual, 1, colliders);
    pushOut(expected, 1, [...colliders]);
    expect(actual).toEqual(expected);
  }
  colliders.splice(0, 1);
  expect(colliderAt(300, 0, colliders)).toBe(block);
});

test('a short walk keeps the padded edge of an already cached tile solid', () => {
  const colliders = new Colliders();
  const actor = new ActorCollider(47, 15, 1);
  colliders.push(actor);
  const pos = { x: 31, z: 15 };
  colliders.near(pos.x, pos.z);
  actor.move(39, 15, colliders);
  const expected = { ...pos };
  pushOut(expected, 8, [...colliders]);
  pushOut(pos, 8, colliders);
  expect(pos.x).toBeLessThan(31);
  expect(pos).toEqual(expected);
});

test('particles keep their colors when earlier sparks expire and avoid redundant uploads', () => {
  const particles = new Particles();
  particles.onAdd({ isWalkable: () => false });
  const pos = new Vector3();
  particles.burst(pos, { count: 1, life: 0.1, colors: ['#ff0000'] });
  particles.burst(pos, { count: 1, life: 1, colors: ['#00ff00'] });
  particles.update(0.01);
  const color = particles.mesh.instanceColor;
  const version = color.version;
  particles.update(0.01);
  expect(color.version).toBe(version);
  particles.update(0.2);
  expect(color.version).toBeGreaterThan(version);
  expect([...color.array.slice(0, 3)]).toEqual([0, 1, 0]);
  particles.burst(pos, { count: 1, colors: ['#0000ff'] });
  particles.update(0.01);
  expect([...color.array.slice(0, 6)]).toEqual([0, 1, 0, 0, 0, 1]);
  particles.update(2);
  expect(particles.mesh.visible).toBe(false);
});

test('floating labels project without a synchronous layout read', () => {
  const labels = Object.create(FloatingText.prototype);
  const game = { camera: new PerspectiveCamera(), renderer: { getSize: size => size.set(360, 648) } };
  const el = { style: {}, remove() {} };
  labels.items = [{ el, pos: new Vector3(0, 0, -2), age: 0, life: 1 }];
  labels.layer = { get clientWidth() { throw Error('layout read'); } };
  labels.update(0, game);
  expect(el.style.transform).toContain('translate(180px, 324px)');
  labels.update(1, game);
  expect(labels.items).toHaveLength(0);
});
