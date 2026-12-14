import { sceneURL } from '../review/scenes.js';
import { h } from './dom.js';

// A game tab can request its own playtest data again on Restart. Never send
// the editor password, ideas, author notes, character cards or review records.
const opened = new WeakMap();

export function enablePractice(db) {
  window.bobertPractice = (child, scene) => {
    if (opened.get(child) !== scene) return;
    const values = file => ({
      stats: Object.entries(db[file].data).flatMap(([id, item]) =>
        Object.entries(item.stats).map(([key, stat]) => [id, key, stat.value])),
    });
    const words = Object.entries(db.dialogue.data).map(([id, item]) =>
      item.lines ? [id, 'lines', [...item.lines]] : [id, 'text', item.text]);
    return { monsters: values('monsters'), weapons: values('weapons'), dialogue: { words } };
  };
}

export function playButton(id, getClass, label = 'Play scene ↗') {
  const error = h('span.hint', { role: 'status' });
  const play = h('button.primary', { onclick() {
    const invalid = document.querySelector('input.invalid');
    if (invalid) return invalid.reportValidity();
    const child = window.open(sceneURL(id, getClass()), '_blank');
    if (child) opened.set(child, id);
    error.textContent = child ? '' : 'Allow pop-ups to open a practice tab.';
  } }, label);
  return h('span.practice-launch', null, play, error);
}
