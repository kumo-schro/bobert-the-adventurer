// Run from the project root with node scripts/guide-portraits.mjs.
// Render the Field Guide's sprite sheet offline, without starting a game or loading a save.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  // db.js accepts editor updates in development. The studio never needs a live connection.
  await page.route('**/@vite/client', route => route.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext = () => undefined;' }));
  await page.route('**/studio.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(server.resolvedUrls.local[0] + 'studio.html');
  const data = await page.evaluate(render);
  if (errors.length) throw new Error(errors.join('\n'));
  await mkdir('public/guide', { recursive: true });
  const bytes = Buffer.from(data.split(',')[1], 'base64');
  await writeFile('public/guide/portraits.webp', bytes);
  console.log('public/guide/portraits.webp', bytes.length, 'bytes');
} finally {
  await browser?.close();
  await server.close();
}

async function render() {
  let seed = 72;
  Math.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const THREE = await import('/node_modules/three/build/three.module.js');
  const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
  const { DB, monsterStats } = await import('/src/data/db.js');
  const { FIELD_GUIDE } = await import('/src/data/fieldGuide.js');
  const { loadCharacterArt } = await import('/src/models/characterArt.js');
  const { loadWorldArt, treeBatches } = await import('/src/models/worldArt.js');
  const [characters] = await Promise.all([loadCharacterArt(), loadWorldArt()]);
  if (!characters || !treeBatches()) throw new Error('Rebuild the Blender models before generating the guide.');
  const { createCharacter } = await import('/src/models/character.js');
  const { LOOKS } = await import('/src/models/people.js');
  const { initializeRelief, reliefUniforms } = await import('/src/core/relief/ReliefMaterial.js');
  const modules = [
    'Charibdis', 'DeepMonsters', 'DungeonMonsters', 'Eel', 'FireMonsters', 'FrostMonsters',
    'Gargoyle', 'IsleBosses', 'JacksonFighter', 'JungleMonsters', 'KingStuart', 'Kraken',
    'SeasonBoss', 'LavaMonster', 'NightBat', 'Shark', 'Slime', 'Spider', 'Thomage', 'Velizar', 'Wisp',
  ];
  const models = Object.assign({}, ...await Promise.all(modules.map(name => import('/src/entities/' + name + '.js'))));
  await initializeRelief();
  reliefUniforms.uWaterY.value = -100; // No shoreline foam on models in the studio.
  const origin = { x: 0, y: 0, z: 0 };
  function master(look) {
    const model = createCharacter(look.colors);
    look.decorate(model);
    return model;
  }
  // Keep the eyes separate from the brow for posing.
  class Gorilla extends models.Gorilla {
    batchBody() {}
  }
  // Most constructors have the same name as their database id. Use the same variants
  // as the world spawners where a single model plays several roles.
  const variants = {
    ...Object.fromEntries(['thornhart', 'sunscale', 'shadowWard'].map(id => [id, () => new models.SeasonBoss(id, origin)])),
    gelationusSlime: () => models.Slime.boss(origin),
    bellwing: () => new models.Frostkite(origin),
    blueSlime: () => models.Slime.blue(origin),
    seaSerpent: () => new models.Eel(origin, { kind: 'serpent' }),
    gorilla: () => new Gorilla(origin),
    masterOak: () => new models.OakFighter(origin, master(LOOKS.oak)),
    viniac: () => new models.Vine(origin),
    masterJackson: () => new models.JacksonFighter(origin, master(LOOKS.jackson)),
    clawdia: () => new models.GiantCrab(origin),
    royalSlime: () => models.royalSlime(origin),
    amberGargoyle: () => new models.Gargoyle(origin, monsterStats('amberGargoyle')),
    amberPanther: () => new models.Panther(origin, monsterStats('amberPanther')),
    amberGorilla: () => new Gorilla(origin, monsterStats('amberGorilla')),
    amberGolem: () => new models.ObsidianGolem(origin, monsterStats('amberGolem')),
    amberSlime: () => models.amberSlime(origin),
    slimeKingSlime: () => new models.Slime(origin, { stats: monsterStats('slimeKingSlime'), color: '#ffc46b', glow: '#c2611a' }),
    dungeonGolem: () => new models.AmberGolem(origin),
    amberSpider: () => new models.Spider(origin, monsterStats('amberSpider')),
  };
  const angles = {
    shark: [39, 17], eel: [28, 28], seaSerpent: [-22, 24], kraken: [13, 21],
    charibdis: [24, 10], snake: [25, 24], flyTrap: [26, 12], panther: [26, 14],
    viniac: [13, 19], velizar: [18, 18], kingStuart: [15, 9], masterOak: [14, 8],
    amberGargoyle: [-15, 22], amberPanther: [-24, 10], amberGorilla: [-20, 2], gorilla: [17, 5],
    amberGolem: [-22, 8], amberSpider: [-25, 26], spider: [20, 25], queenSkitter: [18, 21],
    slimeKingSlime: [-16, 15], oldRumble: [-18, 10], thomage: [-18, 8], batQueen: [-19, 16],
    masterJackson: [24, 6], goldfang: [26, 12], sandCrab: [19, 21], clawdia: [10, 24],
    emberBat: [15, 24], nightBat: [15, 22], gargoyle: [15, 18],
  };
  function pose(id) {
    const monster = variants[id]?.() ?? new models[id[0].toUpperCase() + id.slice(1)](origin);
    if (monster.species !== id) throw new Error('Wrong model for ' + id);
    const frame = { elapsed: 0.65, player: { object3d: { position: { x: 0, z: 10 } } } };
    monster.facing = 0;
    monster.awake = true;
    if (id === 'seaSerpent') monster.windTimer = 1;
    if (id === 'velizar') monster.state = 'bite';
    if (id === 'gargoyle') monster.awake = false;
    if (id === 'amberGorilla') frame.elapsed = 0.17;
    monster.animate(0.2, frame);
    if (id === 'shark') monster.tail.rotation.y = -0.5;
    if (id === 'shark' || monster instanceof Gorilla) {
      // The eyes sit behind the front of the snout. Bring them forward for this angle.
      for (const piece of monster.body.children) {
        if (piece.material?.color.getHex() === 0x1d1d1d) piece.position.z += 0.065;
      }
    }
    if (id === 'nightBat' || id === 'batQueen' || id === 'amberGargoyle') {
      for (const { wing, side } of monster.wings) wing.rotation.set(0.28, 0, side * (id === 'amberGargoyle' ? -0.64 : 0.93));
    }
    if (id === 'velizar' || id === 'emberBat') {
      monster.wings[0].rotation.set(0.36, 0, -0.85);
      monster.wings[1].rotation.set(0.36, 0, 0.85);
    }
    if (id === 'clawdia') {
      monster.claws[0].arm.rotation.set(-1.06, -0.16, 0);
      monster.claws[1].arm.rotation.set(-0.07, 0.1, 0);
    }
    if (id === 'flyTrap') for (const { jaw, side } of monster.jaws) jaw.rotation.x = -side * 0.5;
    if (id === 'amberGolem' || id === 'oldRumble') monster.arms[1].rotation.x = -1;
    if (id === 'amberGorilla') monster.arms[1].rotation.x = -1.97;
    if (id === 'amberColossus') monster.arms[0].rotation.x = -1.45;
    if (id === 'amberPanther' || id === 'goldfang') {
      monster.legs[0].rotation.x = -0.54;
      monster.legs[1].rotation.x = 0.4;
    }
    if (monster instanceof models.Slime) {
      // Keep the jelly translucent, but readable against the guide's light paper.
      for (const piece of monster.shape.children) if (piece.material?.isMeshLambertMaterial) piece.material.opacity = 0.78;
    }
    return monster.body;
  }

  const cell = 224, columns = 8, rows = 7;
  const ids = Object.keys(DB.monsters).filter(id => id !== 'all');
  if (Math.ceil(ids.length / columns) !== rows) throw new Error('Update the guide layout for ' + ids.length + ' monsters');
  if (ids.join() !== Object.keys(FIELD_GUIDE).join()) throw new Error('The guide and monster database must use the same portrait order');
  const atlas = document.createElement('canvas');
  atlas.width = cell * columns;
  atlas.height = cell * rows;
  const ctx = atlas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(cell * 3, cell * 3);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.1, 0.1, 100, { size: 64 }).texture;
  scene.environmentIntensity = 0.4;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 5.3;
  camera.updateMatrixWorld();
  const key = new THREE.DirectionalLight(0xfff0d9, 3.2);
  key.position.set(-4, 7, 6);
  reliefUniforms.uSunDirW.value.copy(key.position).normalize();
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 20 });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 6;
  const rim = new THREE.DirectionalLight(0x9bdaff, 2.1);
  rim.position.set(3, 4, -5);
  scene.add(key, rim, new THREE.HemisphereLight(0xdce9ff, 0xffdbd4, 0.92));

  for (const [index, id] of ids.entries()) {
    const body = pose(id);
    const [yaw, tilt] = angles[id] ?? [22, 15];
    const group = new THREE.Group();
    group.add(body);
    group.rotation.set(tilt * Math.PI / 180, -yaw * Math.PI / 180, 0);
    group.updateMatrixWorld();
    const vertices = [];
    // Measure projected vertices, including the tips of angled wings but excluding
    // invisible attack indicators. Leave a gutter between sprites for CSS scaling.
    const box = new THREE.Box3();
    group.traverseVisible(o => {
      if (!o.isMesh) return;
      o.receiveShadow = !o.material.transparent;
      if (o.material.transparent) o.castShadow = false;
      const points = o.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const point = new THREE.Vector3().fromBufferAttribute(points, i).applyMatrix4(o.matrixWorld);
        box.expandByPoint(point);
        vertices.push(point);
      }
    });
    const scale = 1.88 / Math.max(...box.getSize(new THREE.Vector3()).toArray());
    group.scale.setScalar(scale);
    box.getCenter(group.position).multiplyScalar(-scale);
    camera.clearViewOffset();
    box.makeEmpty();
    for (const p of vertices) box.expandByPoint(p.multiplyScalar(scale).add(group.position).project(camera));
    const center = box.getCenter(new THREE.Vector3());
    const span = box.getSize(new THREE.Vector3());
    const side = Math.max(span.x, span.y) / 0.94;
    camera.setViewOffset(2, 2, 1 + center.x - side / 2, 1 - center.y - side / 2, side, side);
    scene.add(group);
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, index % columns * cell, Math.floor(index / columns) * cell, cell, cell);
    scene.remove(group);
  }
  return atlas.toDataURL('image/webp', 0.92);
}
