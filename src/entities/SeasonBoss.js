import { Group } from 'three';
import { Monster, attackTime } from './Monster.js';
import { DB, monsterStats } from '../data/db.js';
import { createCharacter, poseWalk } from '../models/character.js';
import { part } from './creaturePart.js';
import { LOOKS } from '../models/people.js';
import { ThornBuds } from './ThornBuds.js';

const SEAL_THRESHOLDS = [2 / 3, 1 / 3];
const attacks = {
  thornhart: [
    { shape: 'target', chain: 'antlers', hint: 'Dodge the roots. Get a blossom behind you!' },
    { shape: 'twins', chain: 'antlers', hint: 'Between the roots, line up a blossom!' },
  ],
  sunscale: [
    { shape: 'line', rush: true, hint: 'Scorpion charge! Step aside' },
    { shape: 'line', rush: true, chain: 'stinger', hint: 'Charge! Watch the tail' },
  ],
  shadowWard: [
    { shape: 'wire', hint: 'Black blade! Roll through the stripe' },
    { shape: 'cross', hint: 'Run diagonally out of the cross!' },
    { shape: 'wire', chain: 'curse', hint: 'Two cuts! Dodge the stripe first' },
  ],
};

export class SeasonBoss extends Monster {
  constructor(id, { x, z }) {
    const stats = monsterStats(id);
    const stag = id === 'thornhart';
    super({ x, z, stats, radius: stats.radius, touchDamage: false, barHeight: stag ? 5 : 3.6,
      colors: stag ? ['#ff99bd', '#a3e68a'] : id === 'sunscale' ? ['#ff9b21', '#ffe560'] : ['#6b22ad', '#f272ef'] });
    this.boss = DB.monsters[id].name;
    this.noCoins = DB.monsters[id].duel === true;
    this.disposeOnRemove = true;
    this.legs = [];
    this.phase = 0;
    if (stag) this.stag();
    else if (id === 'shadowWard') this.woodcutter();
    else this.scorpion();
    // The feet swing independently. Batch only the fixed body and armor.
    for (const leg of this.legs) leg.removeFromParent();
    this.batchBody();
    for (const leg of this.legs) this.body.add(leg);
  }

  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(this.stats.specialCooldown), windup: attackTime(this.stats.specialWindup) };
  }

  get arenaRadius() { return this.stats.guardRadius; }

  get attackPattern() { return attacks[this.species]; }

  onAdd(game) {
    super.onAdd(game);
    if (this.species === 'thornhart') this.buds = new ThornBuds(this);
  }

  get stage() {
    if (this.model) return Math.min(this.cracks + 1, attacks.shadowWard.length);
    return this.enraged ? 2 : 1;
  }

  get stageThresholds() {
    if (this.model) return SEAL_THRESHOLDS;
  }

  get opportunity() {
    if (!this.model) return super.opportunity;
    if (this.exposed && this.rest > 0) return 'Break the glowing seal!';
  }

  recover(move, completed) {
    super.recover(move, completed);
    if (!this.model) return;
    this.exposed = completed;
    if (completed) {
      this.rest = attackTime(this.stats.stuckTime);
      this.game.sound.play('stone', { pitch: .7, volume: .8 });
    }
  }

  // A blow can crack a seal but bonus damage never applies to the curse.
  get sealBound() { return this.species === 'shadowWard'; }

  hit(game, toPlayer, damage, how) {
    if (!this.model || this.outsideArena) return super.hit(game, toPlayer, damage, how);
    // All attacks share the same opening. A flurry, lingering spell or ally
    // can't spend the next opening too, even if several hits land together.
    if (this.health <= 0) return;
    if (!this.opportunity) {
      if (game.elapsed >= (this.nextDeflection ?? 0)) {
        this.nextDeflection = game.elapsed + .85;
        const at = this.object3d.position.clone();
        at.y += 1.65;
        game.particles.burst(at, { colors: ['#ffe694', '#dba6ff'], count: 7, speed: 3, life: .28 });
        game.sound.play('block', { pitch: .8 });
        at.y += 1.6;
        game.floatText?.(at, 'Dodge first!', 'alert');
      }
      return;
    }
    this.exposed = false;
    this.seals[this.cracks++].visible = false;
    const remaining = this.seals.length - this.cracks;
    const chip = this.health - Math.round(this.maxHealth * remaining / this.seals.length);
    if (remaining) {
      game.floatText(this.object3d.position.clone().setY(this.object3d.position.y + 3), remaining + (remaining === 1 ? ' seal left' : ' seals left'), 'perfect');
      game.sound.play('ice');
    }
    super.hit(game, toPlayer, chip, { ...how, seal: true });
  }

  followUp(move) {
    if (move.chain === 'curse') {
      return { shape: 'cross', hint: 'Now dodge the cross!', windup: this.stats.returnWindup,
        dir: move.dir.clone().applyAxisAngle(this.object3d.up, Math.PI / 4) };
    }
    if (move.chain === 'antlers') {
      // Only commit once the roots have burst. After this the warning,
      // antlers and hit zone always share the same direction.
      const dir = this.game.player.object3d.position.clone().sub(this.object3d.position).setY(0);
      if (dir.lengthSq() < .001) dir.copy(move.dir);
      dir.normalize();
      this.body.rotation.y = Math.atan2(dir.x, dir.z);
      return { shape: 'line', dir, rush: true, hint: 'Antlers! Step aside!', windup: this.stats.chargeWindup, radius: this.stats.chargeWidth };
    }
    if (move.chain === 'stinger') {
      return { shape: 'fan', hint: 'Watch the tail!', dir: move.dir.clone().negate(), windup: this.stats.tailWindup, radius: this.stats.tailWidth };
    }
  }

  // Ward remembers the same figure the owl taught you. He can hold
  // back one cut, even if it is the second of the turning pair.
  answerSong() {
    this.songGuard = true;
    const at = this.game.player.object3d.position.clone();
    this.game.floatText?.(at.setY(at.y + 2), 'Ward caught the blade!', 'perfect');
  }

  spareCut(player) {
    if (!this.songGuard) return false;
    this.songGuard = false;
    const at = player.object3d.position.clone();
    this.game.floatText?.(at.setY(at.y + 2), 'Saved by Ward!', 'perfect');
    this.game.particles?.burst(at, { count: 22, colors: ['#51ffd2', '#ffeb87'], size: .15, speed: 4 });
    this.game.sound?.play('block');
    return true;
  }

  // This blade never contributes to ordinary contact damage or loot.
  get power() { return this.species === 'shadowWard' ? this.stats.evilDamage : super.power; }

  // Leave a lane between the charging boss and the edge of the clearing
  // so Bobert can still get within striking distance after a rush.
  walk(dt, game) {
    super.walk(dt, game);
    const pos = this.object3d.position;
    const dx = pos.x - this.home.x, dz = pos.z - this.home.z;
    const distance = Math.hypot(dx, dz);
    const limit = Math.max(0, this.arenaRadius - this.radius * 2);
    if (distance > limit) {
      pos.x = this.home.x + dx * limit / distance;
      pos.z = this.home.z + dz * limit / distance;
    }
    this.buds?.update(dt);
  }

  think(dt, game, to) {
    this.velocity.x = this.velocity.z = 0;
    if (!this.chasing(to, this.stats.notice, !this.outsideArena)) {
      const pos = this.object3d.position;
      const dx = this.home.x - pos.x, dz = this.home.z - pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance > this.radius) {
        this.body.rotation.y = Math.atan2(dx, dz);
        this.velocity.x = dx / distance * this.stats.speed;
        this.velocity.z = dz / distance * this.stats.speed;
      }
      return;
    }
    this.body.rotation.y = Math.atan2(to.x, to.z);
    const pattern = this.attackPattern;
    const beat = this.model ? this.stage - 1 : this.enraged && this.stageTwoMoves % 2 === 0 ? 1 : 0;
    if (this.tryMove(to, pattern[beat])) return;
    if (to.dist < this.radius) return;
    const speed = this.stats.speed;
    this.velocity.x = to.x * speed;
    this.velocity.z = to.z * speed;
  }

  stag() {
    const g = this.body, bark = '#693b44', rose = '#ff93ba';
    part(g, [1.28, 1.2, 2.38], '#ae6243', [0, 1.66, 0]);
    part(g, [.91, .56, 1.87], '#ffddb0', [0, 1.28, .1]);
    part(g, [1.06, 1.13, 1], '#d69056', [0, 2.54, 1]);
    part(g, [.8, .46, .65], '#ffddb0', [0, 2.37, 1.7]);
    part(g, [.42, .25, .21], bark, [0, 2.55, 1.97]);
    for (const s of [-1, 1]) {
      for (const end of [-1, 1]) this.legs.push(part(g, [.34, 1.32, .42], bark, [s * .43, .66, end * .83]));
      part(g, [.14, .19, .1], '#281532', [s * .34, 2.76, 1.5]);
      part(g, [.42, .32, .34], '#ffc6ba', [s * .67, 2.99, .91]);
      for (let i = 0; i < 3; i++) {
        const x = s * (.44 + .46 * i), y = 3.25 + .33 * i;
        part(g, [.66, .21, .26], bark, [x, y, 1]);
        part(g, [.2, .78, .23], bark, [x, y + .2, 1]);
        part(g, [.55, .4, .52], rose, [x, y + .56, 1]);
        part(g, [.18, .18, .15], '#ffe79e', [x, y + .56, 1.27], { emissive: '#ffbc40' });
      }
    }
  }

  scorpion() {
    const g = this.body, gold = '#ffb125', shell = '#b94823';
    for (let i = 0; i < 4; i++) {
      part(g, [1.8 - i * .18, .89, .54], i % 2 ? gold : '#df651d', [0, .91, .66 - i * .53]);
      part(g, [.43, .8, .44], shell, [0, 1.18 + i * .49, -1.31 + i * i * .1]);
    }
    part(g, [.6, .46, .87], gold, [0, 2.93, -.06]);
    part(g, [.31, .63, .33], '#612c53', [0, 2.54, .29]);
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        part(g, [.83, .32, .32], shell, [s * .97, .58, i * .7]);
        this.legs.push(part(g, [.26, .65, .32], '#622940', [s * 1.3, .33, i * .7]));
      }
      part(g, [.27, .2, .13], '#341a50', [s * .45, 1.14, .94]);
      part(g, [.72, .7, 1.12], gold, [s * 1.33, .97, 1.33]);
      part(g, [.3, .55, .62], shell, [s * 1.57, 1.06, 1.98]);
    }
  }

  woodcutter() {
    const m = this.model = createCharacter(LOOKS.ward.colors);
    LOOKS.ward.decorate(m);
    m.handR.clear();
    m.root.scale.setScalar(1.25);
    this.body.add(m.root);
    this.cracks = 0;
    this.seals = attacks.shadowWard.map((_, i) => {
      const jewel = new Group();
      jewel.position.set((i - 1) * .44, 2.95 + (i === 1 ? .16 : 0), 0);
      this.body.add(jewel);
      part(jewel, [.24, .24, .24], '#ff9ddd', [0, 0, 0], { emissive: '#de2681' }).rotation.z = Math.PI / 4;
      return jewel;
    });
    this.planted = new Group();
    this.body.add(this.planted);
    this.planted.visible = false;
    this.planted.position.set(.68, 1.96, .68);
    this.planted.rotation.set(Math.PI - .16, 0, -.32);
    part(m.handR, [.14, .67, .14], '#34103e', [0, 0, .08]);
    part(m.handR, [.88, .13, .22], '#b28842', [0, .32, .08]);
    part(m.handR, [.34, 1.95, .17], '#190d30', [0, 1.36, .08]);
    for (const s of [-1, 1]) {
      part(m.handR, [.06, 1.95, .19], '#881bf1', [s * .18, 1.36, .08], { emissive: '#9609bf' });
      part(m.head, [.12, .08, .1], '#ff7cdf', [s * .14, .23, .33], { emissive: '#ff288e' });
    }
    part(m.handR, [.16, .32, .18], '#ec65f7', [0, 2.4, .08], { emissive: '#dc1aea' });
    for (const piece of m.handR.children) this.planted.add(piece.clone());
  }

  animate(dt) {
    const moving = Math.min(this.stats.speed, Math.hypot(this.velocity.x, this.velocity.z));
    this.phase += dt * (2 + moving * 2);
    if (this.model) {
      poseWalk(this.model, this.phase, moving ? .44 : 0);
      const stuck = this.rest > 0;
      this.planted.visible = stuck;
      this.model.handR.visible = !stuck;
      const wind = this.special?.progress ?? 0;
      const k = 1 - Math.exp(-18 * dt);
      this.lift = (this.lift ?? 0) + ((stuck ? -1.8 : -.25 - wind * .9) - (this.lift ?? 0)) * k;
      this.model.armR.rotation.x = this.lift;
      this.model.root.rotation.x += ((stuck ? .3 : -.1 * wind) - this.model.root.rotation.x) * k;
      this.model.root.position.y = stuck ? -.08 : 0;
      this.seals.forEach((seal, i) => {
        seal.rotation.y += dt * (this.opportunity ? 6 : 2);
        seal.scale.setScalar(this.opportunity && i === this.cracks ? 1.65 + .25 * Math.sin(this.phase * 6) : 1);
      });
    } else {
      const move = this.special;
      const ease = 1 - Math.exp(-14 * dt);
      const lean = move?.rushTime ? .26 * move.progress : move ? -.18 * move.progress : this.rest > 0 ? .14 : 0;
      this.body.rotation.x += (lean - this.body.rotation.x) * ease;
      this.body.position.y = .045 * Math.sin(this.phase) + Math.abs(this.body.rotation.x) * .8;
      this.legs.forEach((leg, i) => {
        const pair = this.buds && i > 1 ? i + 1 : i;
        const stride = moving ? Math.sin(this.phase + pair * Math.PI) * .45 : 0;
        leg.rotation.x += (stride - leg.rotation.x) * ease;
      });
    }
  }
}
