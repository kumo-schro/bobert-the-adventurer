import './Credits.css';

const names = ['Oak', 'Julian', 'Ollie', 'Ward', 'Hana', 'Elda', 'Hatty', 'Ani', 'Grayson',
  'Barrett', 'Jackson', 'Max', 'Jonah', 'Eve', 'Aleli', 'Evie', 'Clara', 'Emi'];

export function openCredits(game, saved) {
  const credits = document.createElement('dialog');
  credits.className = 'season-credits';
  credits.innerHTML = `
    <section><h2>Bobert the Adventurer</h2>
      <p>With special thanks to</p>
      <div>${names.map(name => '<span>' + name + '</span>').join('')}</div>
      <h1>The End</h1>
      <button type="button">Explore the islands</button>
      ${saved ? '<button type="button" class="credits-title">Title screen</button>' : ''}
    </section>`;
  const menu = { isOpen: true, el: credits, cancel: () => credits.close() };
  game.ui.push(menu);
  document.body.append(credits);
  credits.querySelector('button').onclick = () => credits.close();
  if (saved) credits.querySelector('.credits-title').onclick = () => location.assign(location.pathname);
  credits.onclose = () => {
    game.ui.splice(game.ui.indexOf(menu), 1);
    credits.remove();
  };
  credits.addEventListener('keydown', e => e.stopPropagation());
  credits.showModal();
}
