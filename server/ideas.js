// Shared owner actions for ideas.json and the private online list.
export const STATUSES = ['new', 'question', 'building', 'done', 'later'];

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

export function applyIdea(data, op, nextId = data.ideas.reduce((n, i) => Math.max(n, i.id), 0) + 1) {
  const ideas = data.ideas;
  const find = () => {
    const idea = ideas.find((i) => i.id === Number(op.id));
    if (!idea) throw new Error(`There's no idea ${op.id}.`);
    return idea;
  };
  let result = null;
  if (op.op === 'add') {
    const text = String(op.text ?? '').trim();
    if (!text) throw new Error('An idea needs some words.');
    result = { id: nextId, text, status: 'new', added: today() };
    ideas.push(result);
  } else if (op.op === 'edit') {
    result = find();
    result.text = String(op.text ?? '');
  } else if (op.op === 'status') {
    if (!STATUSES.includes(op.status)) throw new Error(`The status must be one of ${STATUSES.join(', ')}.`);
    result = find();
    result.status = op.status;
    if (op.note !== undefined) {
      if (op.note) result.note = String(op.note);
      else delete result.note;
    }
    if (op.status === 'done') result.done = today();
    else delete result.done;
  } else if (op.op === 'reply') {
    result = find();
    result.reply = String(op.text ?? '');
    if (result.status === 'question') result.status = 'new';
  } else if (op.op === 'delete') {
    result = find();
    ideas.splice(ideas.indexOf(result), 1);
  } else throw new Error(`Unknown change: ${op.op}`);
  return result;
}

// The inbox is separate from the owner's list. Only approval can move text across.
// Never recycle an online ID (a stale review tab mustn't approve a different idea).
export function onlineIdeas(data) {
  return [...(data.pending ?? []), ...(data.ideas ?? [])];
}

export function submitIdea(data, text, sender) {
  data.pending ??= [];
  data.cooldowns ??= {};
  const now = Date.now();
  for (const [id, until] of Object.entries(data.cooldowns)) if (until <= now) delete data.cooldowns[id];
  if (data.cooldowns[sender]) return 'Please wait a minute before sending another idea.';
  if (data.pending.length >= 250) return 'The inbox is full. Please try again later.';
  data.cooldowns[sender] = now + 60_000;
  data.nextId ??= 1;
  data.pending.push({ id: data.nextId++, text, added: today(), source: 'anonymous', status: 'pending' });
}

export function changeOnlineIdea(data, op) {
  data.ideas ??= [];
  data.nextId ??= 1;
  if (op.op === 'approve' || op.op === 'reject') {
    const idea = data.pending?.find((item) => item.id === op.id);
    if (!idea) throw new Error('This idea has already been reviewed. Refresh the list.');
    data.pending.splice(data.pending.indexOf(idea), 1);
    if (op.op === 'approve') {
      idea.status = 'new';
      data.ideas.push(idea);
    }
    return idea;
  }
  return applyIdea(data, op, op.op === 'add' ? data.nextId++ : undefined);
}
