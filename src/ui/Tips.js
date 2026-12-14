import { Entity } from '../core/Entity.js';
import { keyName } from '../controls.js';
import { alternate, moveHint } from '../entities/combat.js';
import { battleSong } from '../entities/songbook.js';
import { HEART } from '../config.js';

const STORAGE_KEY = 'bobert-tips-seen';

/**
 * Gentle how-to-play tips, each shown once (remembered in the browser) at the moment it's useful:
 * how to move when you first get control, how to fight when a monster first spots you, how to
 * eat and so on. Each tip is { id, when(game) -> true when it's time, text(key, touch, game) }
 * (touch: true on a touch screen, which has buttons instead of keys).
 */
const TIPS = [
  {
    id: 'move',
    when: (g) => g.elapsed > 1.5,
    text: (k, touch) => (touch ? 'Move with the stick. Drag to look around, pinch to zoom or tap with two fingers to center the view.' : `Move with ${k('forward')}${k('left')}${k('back')}${k('right')}, and drag the mouse to look around.`),
  },
  { id: 'quest', when: (g) => g.elapsed > 9 && g.questLog.entries.size > 0, text: () => 'Follow the gold quest arrow. Tap the quest to see more.' },
  {
    id: 'fight',
    when: (g) => g.monsters.some((m) => m.aggro),
    text: (k, touch, g) => {
      const how = { bolt: ['staff to fire a magic bolt', 'fires a magic bolt at it'], fists: ['fist to punch', 'punches and kicks'] }[g.player.classDef.attack] ?? ['sword to swing', 'swings your sword'];
      if (touch) return `A monster! Tap the ${how[0]}, and the swirl to roll out of the way.`;
      return `A monster! ${k('swing')} (or click) ${how[1]}. ${k('dodge')} rolls out of the way.`;
    },
  },
  {
    id: 'combo',
    when: (g) => g.player.swingId > 0 && g.monsters.some((m) => m.aggro),
    text: (k, touch, g) => `Tap ${touch ? 'attack' : k('swing')} ${g.player.moves.length} times for a combo! Knock a monster over, then hit again while it’s down.`,
  },
  {
    id: 'battle-song',
    when: (g) => g.player.swingId >= 4,
    text: (_k, _touch, { player: p }) => `Tap once, wait for ♪ ${alternate(p).name}, then finish the combo to play ${battleSong(p.weapon).name}! Each weapon has a tune.`,
  },
  {
    id: 'edit-combo',
    when: (g) => g.player.swingId >= 6 && !g.monsters.some(m => m.aggro) && !g.player.combos[g.player.weapon.id],
    text: (k, touch) => `${touch ? 'Open Weapons from Pause' : `Press ${k('weapons')}`} and choose Edit combo to pick the move for each tap.`,
  },
  {
    id: 'balance',
    when: (g) => g.player.exposedTime > 0,
    text: () => 'Missed the last hit? You’re off balance for a moment. Roll away or block!',
  },
  {
    id: 'guide',
    when: (g) => !!g.guide.last && !g.monsters.some((m) => m.aggro),
    text: (_k, touch) => `${touch ? 'Tap Pause' : 'Press Esc'} and open the Field guide to see the monsters you’ve met and how to dodge their attacks.`,
  },
  {
    id: 'path',
    when: (g) => !!g.player.subclass && g.monsters.some((m) => m.aggro),
    text: (_k, _touch, g) => moveHint(g.player),
  },
  {
    id: 'swim',
    when: (g) => g.player.swimming,
    text: (k, touch, g) =>
      `Eels hide by rocks. Swim around them to dodge their zap!${g.player.maxHealth <= 3 * HEART ? ' (A mage can zap them from the shore first!)' : ''}`,
  },
  { id: 'hurt', when: (g) => g.player.health < g.player.maxHealth && g.player.food.length > 0, text: (k, touch) => (touch ? 'Hurt? Tap the apple to eat.' : `Hurt? Press ${k('eat')} to eat some food.`) },
  { id: 'shield', when: (g) => g.player.hasShield, text: (k, touch, g) => `${touch ? 'Hold the shield button' : `Hold ${k('shield')}`} to block attacks with your ${g.player.casts ? 'magic ward' : g.player.classDef.attack === 'fists' ? 'guard' : 'shield'}.` },
  { id: 'bow', when: (g) => g.player.hasBow, text: (k, touch) => `${touch ? 'Tap the bow' : `Press ${k('bow')}`} to shoot at the nearest monster in front of you.` },
  { id: 'burst', when: (g) => g.player.hasConduit, text: (k, touch) => `${touch ? 'Tap the star' : `Press ${k('power')}`} for a Star Burst! Defeat monsters to fill your magic.` },
  { id: 'pause', when: (g) => g.elapsed > 150, text: (k, touch) => `${touch ? 'Tap pause' : 'Press Esc'} any time to pause, save your game or change things.` },
];

export class Tips extends Entity {
  constructor() {
    super();
    try {
      this.seen = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'));
    } catch {
      this.seen = new Set();
    }
    this.cooldown = 0;
  }

  update(dt, game) {
    this.cooldown -= dt;
    if (game.windmill.active || this.cooldown > 0 || game.questLog.toasts.length || game.bossBar.boss || game.isUiOpen() || game.player.dead || document.body.classList.contains('title-open')) return;
    const tip = TIPS.find((t) => !this.seen.has(t.id) && t.when(game));
    if (!tip) return;
    const key = (action) => `${keyName(game.input.bindings[action]?.[0] ?? '?')}`;
    game.questLog.toast(tip.text(key, document.body.classList.contains('touch'), game), { seconds: 6, icon: '💡' });
    this.seen.add(tip.id);
    this.cooldown = 7; // one at a time
    try {
      if (!game.practice) localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.seen]));
    } catch {
      // storage blocked: tips may show again next time
    }
  }
}
