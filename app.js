const select = selector => document.querySelector(selector);
const composer = select('#composer');
const promptBox = select('#prompt');
const conversation = select('#conversation');
const modal = select('#modal');
const answerBox = select('#answer');
const mobile = matchMedia('(max-width: 900px)');
const busy = '和 EulCau Intelligence 聊天的人太多了，通过验证可进入优先队列。';
const search = select('.search input');
const nickname = select('#nickname');
const storageKey = 'eci:history:v1';
let chats = [];
let current = null;
let pending = null;
let noticeTimer;

function notify(message) {
  const notice = select('#notice');
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => notice.hidden = true, 2400);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ chats, name: nickname.textContent }));
  } catch {
    notify('本地存储空间不足或不可用，未能保存');
  }
}

function renderHistory() {
  const list = select('#history');
  const query = search.value.trim().toLowerCase();
  list.replaceChildren();
  for (const chat of chats) {
    if (query && !chat.some(turn => turn.question.toLowerCase().includes(query) ||
      (turn.answer ?? busy).toLowerCase().includes(query))) continue;
    const row = document.createElement('div');
    row.className = chat === current ? 'entry active' : 'entry';
    const open = document.createElement('button');
    open.textContent = chat[0].question.trim().slice(0, 80);
    open.onclick = () => displayChat(chat);
    const remove = document.createElement('button');
    remove.className = 'icon';
    remove.setAttribute('aria-label', '删除对话');
    remove.innerHTML = '<svg><use href="#close"/></svg>';
    remove.onclick = () => {
      showStep('remove', '#cancel-remove');
      select('#confirm-remove').onclick = () => {
        chats = chats.filter(item => item !== chat);
        save();
        dismiss();
        if (chat === current) displayChat(null);
        else renderHistory();
      };
    };
    row.append(open, remove);
    list.append(row);
  }
  if (query && !list.childElementCount) list.innerHTML = '<p>未找到相关对话</p>';
}

function updatePrompt() {
  select('#send').disabled = !promptBox.value.trim();
  promptBox.style.height = 'auto';
  promptBox.style.height = `${promptBox.scrollHeight}px`;
}

function setPrompt(text) {
  promptBox.value = text;
  updatePrompt();
}

function displayChat(chat) {
  current = chat;
  document.body.classList.remove('expanded');
  document.body.classList.toggle('chat', Boolean(chat));
  select('#title').textContent = chat?.[0].question.trim().slice(0, 80) || '';
  conversation.hidden = !chat;
  conversation.replaceChildren();
  chat?.forEach(renderTurn);
  conversation.scrollTop = conversation.scrollHeight;
  setPrompt('');
  renderHistory();
}

function renderTurn(turn) {
  const message = document.createElement('div');
  message.className = 'message';
  message.textContent = turn.question;
  conversation.append(message);
  if (turn === pending) return;

  const reply = document.createElement('div');
  reply.className = 'reply';
  reply.innerHTML = '<img src="whale.svg" width="34" height="25" alt="EulCau Intelligence"><div><p></p></div>';
  reply.querySelector('p').textContent = turn.answer ?? busy;
  const action = document.createElement('button');
  if (turn.answer == null) {
    action.className = 'retry';
    action.textContent = '去验证';
    action.onclick = () => verify(turn);
  } else {
    action.className = 'icon';
    action.setAttribute('aria-label', '复制回答');
    action.innerHTML = '<svg><use href="#copy"/></svg>';
    action.onclick = async () => {
      try {
        await navigator.clipboard.writeText(turn.answer);
        const icon = action.querySelector('use');
        icon.setAttribute('href', '#check');
        setTimeout(() => icon.setAttribute('href', '#copy'), 1500);
      } catch {
        notify('复制失败，请手动复制');
      }
    };
  }
  reply.querySelector('div').append(action);
  conversation.append(reply);
}

function showStep(step, focus) {
  for (const panel of modal.querySelectorAll('section, form')) {
    panel.hidden = panel.id !== step;
  }
  modal.setAttribute('aria-labelledby', `${step}-title`);
  select('#dismiss').hidden = step === 'reward';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  select(focus).focus();
}

function verify(turn) {
  pending = turn;
  select('#question').textContent = turn.question;
  answerBox.value = '';
  select('#submit').disabled = true;
  showStep('verify', '#accept');
}

function dismiss() {
  modal.close();
  if (pending) {
    pending = null;
    chats = [current, ...chats.filter(chat => chat !== current)];
    save();
    displayChat(current);
  }
}

composer.onsubmit = event => {
  event.preventDefault();
  if (!promptBox.value.trim()) return;
  const turn = { question: promptBox.value };
  current ??= [];
  current.push(turn);
  verify(turn);
  displayChat(current);
};
promptBox.oninput = updatePrompt;
promptBox.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !matchMedia('(pointer: coarse)').matches) {
    event.preventDefault();
    composer.requestSubmit();
  }
};
modal.oncancel = event => {
  event.preventDefault();
  if (!select('#reward').hidden) showStep('challenge', '#answer');
  else dismiss();
};
select('#dismiss').onclick = select('#decline').onclick = dismiss;
select('#accept').onclick = () => showStep('challenge', '#answer');
answerBox.oninput = () => select('#submit').disabled = !answerBox.value.trim();
select('#challenge').onsubmit = event => {
  event.preventDefault();
  if (answerBox.value.trim()) showStep('reward', '#unlock');
};
select('#unlock').onclick = () => {
  pending.answer = answerBox.value;
  dismiss();
};

for (const button of document.querySelectorAll('.new-chat')) {
  button.onclick = () => displayChat(null);
}
for (const button of document.querySelectorAll('.panel-toggle')) {
  button.onclick = () => document.body.classList.toggle(mobile.matches ? 'expanded' : 'collapsed');
}
select('#shade').onclick = () => document.body.classList.remove('expanded');
document.onkeydown = event => {
  if (event.key === 'Escape' && !modal.open) document.body.classList.remove('expanded');
};
mobile.onchange = () => document.body.classList.remove('collapsed', 'expanded');
for (const button of document.querySelectorAll('.mode')) {
  button.onclick = () => {
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
    promptBox.focus();
  };
}
for (const button of document.querySelectorAll('[data-prompt]')) {
  button.onclick = () => {
    setPrompt(button.dataset.prompt);
    promptBox.focus();
  };
}
select('#attach').onclick = () => select('#file').click();
select('#file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  if (file.size > 1024 * 1024 || !/\.(txt|md)$/i.test(file.name)) {
    notify('请选择不超过 1 MB 的 TXT 或 Markdown 文件');
    return;
  }
  try {
    const text = await file.text();
    setPrompt(promptBox.value + text);
    promptBox.focus();
  } catch {
    notify('文件读取失败，请重试');
  }
};

search.oninput = renderHistory;
select('#cancel-remove').onclick = dismiss;
select('#profile').onclick = () => {
  select('#name').value = nickname.textContent;
  showStep('preferences', '#name');
  select('#name').select();
};
select('#preferences').onsubmit = event => {
  event.preventDefault();
  nickname.textContent = select('#name').value.trim() || '本地用户';
  save();
  dismiss();
};

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (stored) {
    chats = stored.chats;
    nickname.textContent = stored.name;
    renderHistory();
  }
} catch {
  chats = [];
  notify('暂时无法读取历史对话');
}
