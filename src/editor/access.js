import { h, put } from './dom.js';

// Keep credentials only in this tab's memory. Reloading locks the editor.
let password = '';

export function request(view, { file, method = 'GET', body, keepalive } = {}) {
  const url = import.meta.env.DEV
    ? `/__${view}${file ? '/' + file : ''}`
    : `/api/editor?view=${view}${file ? '&file=' + file : ''}`;
  const headers = {};
  if (password && view !== 'submit') headers.Authorization = `Bearer ${password}`;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(url, { method, headers, body: JSON.stringify(body), keepalive });
}

function form(label, field, action) {
  const button = h('button.primary', { type: 'submit' }, label);
  const status = h('p.access-status', { role: 'status' });
  return h('form', {
    onsubmit: async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = field.readOnly = true;
      status.textContent = 'One moment…';
      try {
        status.textContent = await action(field.value);
        field.value = '';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = field.readOnly = false;
      }
    },
  }, field, h('div.access-row', null, status, button));
}

export function welcome(root, unlock) {
  put(root, h('main.welcome', null,
    h('a', { href: '/' }, '← Back to Bobert'),
    new URLSearchParams(location.search).has('practiceEnded') &&
      h('p.banner', { role: 'status' }, 'Practice ended. Unlock the editor to play this scene again. Your adventure is safe.'),
    h('section.panel', null,
      h('div.eyebrow', null, 'Bobert the Adventurer'),
      h('h1', null, 'Share an idea'),
      h('p', null, 'What would make the game more fun? The owner reviews each idea privately. You’ll appear as Anonymous.'),
      form('Send idea', h('textarea', {
        'aria-label': 'Your idea', placeholder: 'I’d love to see…', rows: 5, maxLength: 1000, required: true,
      }), async text => {
        const response = await request('submit', { method: 'POST', body: { text } });
        if (!response.ok) throw new Error((await response.json()).error ?? 'Please try again.');
        return 'Thanks! Your idea is waiting for review.';
      }),
      h('small', null, 'Leave out names and contact details.'),
    ),
    h('section.panel', null,
      h('h2', null, 'Game editor'),
      h('p', null, 'Enter the owner password to review ideas and edit the game.'),
      form('Unlock editor', h('input', {
        type: 'password', autocomplete: 'current-password', placeholder: 'Editor password', 'aria-label': 'Editor password', required: true,
      }), async value => {
        password = value;
        try {
          await unlock();
          return '';
        } catch (error) {
          password = '';
          throw error;
        }
      }),
    ),
  ));
}
