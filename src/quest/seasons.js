import { Group } from 'three';
import { Entity } from '../core/Entity.js';
import { part } from '../models/character.js';
import { LOOKS } from '../models/people.js';
import { Npc } from '../entities/Npc.js';
import { SeasonBoss } from '../entities/SeasonBoss.js';
import { fill, lines, monsterStats } from '../data/db.js';
import { quest } from '../story.js';
import { Quest } from './Quest.js';
import { ForgeTrials } from './forgeTrials.js';
import { IsleBossQuest } from './isleQuests.js';
import { saveGame } from '../saves.js';
import { openCredits } from '../ui/Credits.js';

class Station extends Entity {
  constructor(job, spot, index) {
    super();
    this.job = job;
    this.index = index;
    this.name = job.spring ? 'Sleeping bud' : ['Sunrise', 'Noon', 'Sunset'][index];
    const { x, z } = spot;
    this.questPosition = this.object3d.position.set(x, job.game.heightAt(x, z), z);
    const g = this.object3d;
    const stone = job.spring ? '#63797c' : '#b34828';
    part(g, [2, .48, 2], stone, [0, .24, 0]);
    part(g, [1.3, 1.44, 1.3], stone, [0, 1.2, 0]);
    part(g, [1.8, .25, 1.8], '#ffcc69', [0, 1.95, 0]);
    const glow = job.spring ? '#ff69b0' : '#ff9d00';
    this.light = new Group();
    g.add(this.light);
    this.light.position.y = 2.6;
    part(this.light, [.84, .84, .84], '#fff379', [0, 0, 0], { emissive: glow });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const petal = part(this.light, [.44, .76, .44], glow, [Math.sin(a) * .78, Math.cos(a) * .78, 0], { emissive: glow });
      petal.rotation.z = -a;
    }
    this.bud = part(g, [.77, .92, .77], job.spring ? '#d45a83' : '#452e3c', [0, 2.53, 0]);
    job.game.colliders.push({ x, z, radius: .94 });
  }

  update(dt, game) {
    const q = this.job;
    const lit = q.lit.includes(this.index) || q.stage === 'turnIn' || q.stage === 'complete';
    this.light.visible = lit;
    this.bud.visible = !lit;
    if (lit) this.light.rotation.y += dt;
    if (q.stage !== 'active' || lit || game.isUiOpen() || game.player.dead) return;
    const d = this.questPosition.distanceTo(game.player.object3d.position);
    if (d > 3.4) return;
    const action = q.spring ? 'wake the bud' : 'light ' + this.name;
    game.dialog.offerInteraction('Press T to ' + action, d, () => q.touch(this));
  }
}

class SeasonQuest extends Quest {
  constructor(game, island, id) {
    super(game, { id, ...quest(id), reward: 75 });
    this.spring = island.id === 'spring';
    this.lit = [];
    this.stations = island.stations.map((s, i) => game.add(new Station(this, s, i)));
  }

  onStart() { this.guide(); }
  saveProgress() { return this.lit; }
  loadProgress(lit) {
    this.lit = lit;
    this.guide();
  }

  guide() {
    const next = this.stations.find(s => !this.lit.includes(s.index));
    if (!next) return this.readyToTurnIn(this.spring ? 'Spring is awake!' : 'The sun is moving again!');
    this.setObjective((this.spring ? 'Wake the buds' : 'Light ' + next.name) + ' · ' + this.lit.length + '/3', next);
  }

  touch(s) {
    const game = this.game;
    if (!this.spring && s.index !== this.lit.length) {
      this.lit = [];
      game.sound.play('wood');
      game.questLog.toast('The sparks went out!');
    } else {
      this.lit.push(s.index);
      game.sound.play('note', { pitch: 1 + this.lit.length * .2 });
      game.particles.burst(s.questPosition.clone().setY(s.questPosition.y + 3), {
        count: 32, colors: ['#fff79b', this.spring ? '#ff78ca' : '#ff8537'], speed: 4, size: .15, life: 1.3,
      });
    }
    this.guide();
  }
}

function addIslandQuests(game, island, name, look, id, bossId) {
  const first = new SeasonQuest(game, island, id);
  const boss = new IsleBossQuest(game, {
    id: bossId, story: quest(bossId), reward: 135, after: first,
    make: () => new SeasonBoss(bossId, island.arena),
    objective: 'Defeat ' + quest(bossId).title + ' in the northern clearing',
  });
  boss.restartsWhenLoaded = false;
  game.quests[id] = first;
  game.quests[bossId] = boss;
  island.giver = game.add(new Npc({
    name, look, position: island.giverSpot, facing: Math.PI, quests: [first, boss],
    onInteract: () => {
      const p = game.player;
      if (boss.stage !== 'complete' || !p.heardProphecy || p[name.toLowerCase() + 'Ally']) return false;
      island.giver.say(game, lines('aurora.' + name.toLowerCase()), () => {
        p[name.toLowerCase() + 'Ally'] = true;
        game.onStoryStep();
      });
    },
  }));
}

// The Aurora changes form with Bobert. Keep a single set of story flags for all classes.
export class Seasons extends Entity {
  constructor(game, ward) {
    super();
    this.game = game;
    this.homeWard = ward;
    this.trials = new ForgeTrials(game);
    addIslandQuests(game, game.spring, 'Briar', LOOKS.gardener, 'buds', 'thornhart');
    addIslandQuests(game, game.summer, 'Sol', LOOKS.sailor, 'beacons', 'sunscale');
    this.master = game.add(new Npc({ name: 'Master Cinder', look: LOOKS.ember, position: game.summer.forge,
      facing: Math.PI, onInteract: () => this.visitForge() }));
    this.ward = game.add(new Npc({ name: 'Ward', look: LOOKS.ward, position: game.summer.arena,
      facing: Math.PI, onInteract: () => this.challenge() }));
    this.ward.setHidden(true);
  }

  get aurora() {
    return this.game.player.classDef.weapons.find(w => w.ultimate);
  }

  pages(key) {
    const craft = { sword: 'blacksmith', fists: 'martial artist', bolt: 'wandmaker' }[this.game.player.classDef.attack];
    return fill(lines('aurora.' + key), { weapon: this.aurora.name, craft });
  }

  showAurora() {
    const { player, quests, dialog } = this.game;
    if (quests.hush.stage !== 'complete' || player.shownAurora) return false;
    dialog.show('Winston', this.pages('winston'), { onClose: () => {
      player.shownAurora = true;
      this.game.onStoryStep();
    } });
    return true;
  }

  visitForge() {
    const g = this.game, p = g.player;
    if (!p.shownAurora) return this.master.say(g, this.pages('wait'));
    if (!p.heardProphecy) return this.master.say(g, this.pages('prophecy'), () => {
      p.heardProphecy = true;
      g.onStoryStep();
    });
    if (p.reforged) return this.master.say(g, this.pages('ready'));
    if (!p.briarAlly || !p.solAlly) return this.master.say(g, this.pages('reminder'));
    if (!this.trials.won) return this.master.say(g, this.pages(this.trials.ready ? 'trials' : 'sparks'));
    if (!this.trials.state.paid) return this.trials.openShop();
    this.master.say(g, this.pages('reforge'), () => {
      p.reforged = true;
      p.useWeapon(this.aurora.id);
      g.sound.play('quest');
      g.questLog.toast(this.aurora.name + ' reforged! Your Aurora hits are stronger.');
      g.onStoryStep();
    });
  }

  challenge() {
    const g = this.game;
    const damage = monsterStats('shadowWard').evilDamage.toLocaleString('en-US', { useGrouping: false });
    const speech = this.challenged ? lines('aurora.retry') : fill(lines('aurora.challenge'), { damage });
    this.ward.say(g, speech, () => {
      this.challenged = true;
      const arena = g.summer.arena;
      const boss = new SeasonBoss('shadowWard', arena);
      // Keep the guard circle centered on the clearing. Leave room for
      // Bobert to read the first strike whichever way he approached Ward.
      const p = g.player.object3d.position;
      const a = Math.atan2(arena.x - p.x, arena.z - p.z);
      const d = Math.min(boss.stats.specialRange * .55, boss.arenaRadius * .45);
      const x = arena.x + Math.sin(a) * d, z = arena.z + Math.cos(a) * d;
      boss.object3d.position.set(x, g.heightAt(x, z), z);
      boss.collider.move(x, z);
      boss.body.rotation.y = a + Math.PI;
      this.boss = g.add(boss);
      this.boss.onDefeated = () => {
        this.boss = null;
        this.victory = true;
      };
      g.onStoryStep();
    });
  }

  update(dt, game) {
    const p = game.player;
    this.trials.checkWallet();
    if (this.boss && (p.dead || !game.summer.contains(p.object3d.position.x, p.object3d.position.z))) {
      game.remove(this.boss);
      this.boss = null;
      game.onStoryStep();
    }
    if (!this.victory || game.isUiOpen() || p.dead) return;
    this.victory = false;
    p.wardFreed = true;
    this.ward.setHidden(false);
    this.ward.say(game, lines('aurora.rescued'), () => {
      game.onStoryStep();
      let saved = false;
      if (game.saveName) {
        try { saveGame(game, game.saveName); saved = true; }
        catch { game.questLog.toast('Could not save. Try saving again after the credits.'); }
      }
      openCredits(game, saved);
    });
  }

  next() {
    const g = this.game, p = g.player, q = g.quests;
    const step = (objective, target) => ({ objective, target });
    const duel = !!p.reforged && !p.wardFreed;
    this.homeWard.setHidden(duel);
    this.ward.setHidden(!duel || !!this.boss);
    if (!p.winstonFreed || p.wardFreed) return;
    if (q.hush.stage === 'complete' && !p.shownAurora) return step('Show the Aurora to Winston', g.frost.winston);
    if (p.shownAurora && !p.heardProphecy) return step('Find Master Cinder at the forge on Sunspire', this.master);
    // Visitors from older saves keep every crossing. They can meet the new allies after the prophecy.
    if (!p.visitedIsle || p.heardProphecy) {
      for (const [island, job, boss] of [[g.spring, q.buds, q.thornhart], [g.summer, q.beacons, q.sunscale]]) {
        if (boss.stage !== 'complete') {
          if (job.stage === 'active' || job.stage === 'turnIn' || boss.stage !== 'offer') return;
          return step('Meet ' + island.giver.name + ' on ' + island.name, island.giver);
        }
        if (p.heardProphecy && !p[island.giver.name.toLowerCase() + 'Ally']) return step('Ask ' + island.giver.name + ' for the shard on ' + island.name, island.giver);
      }
      if (!p.visitedIsle) return step('Sail with Winston to Amberfall', g.pathIsle.hallStone);
    }
    if (p.heardProphecy && !p.reforged) return this.trials.next(this.master);
    if (duel) return this.boss ? step('Dodge, then break the three seals on Ward’s blade', this.boss) : step('Face Ward in the Sunspire clearing', this.ward);
  }
}
