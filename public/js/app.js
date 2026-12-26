(function () {
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const COLORS = ['#e85d4c', '#f0a202', '#2a9d8f', '#3d5a80', '#9b5de5', '#ef476f', '#118ab2', '#06d6a0'];
  const STORE = 'gwf.seat';
  const TVSTORE = 'gwf.tv';
  const net = new PartyNet();
  const voice = new PartyVoice(net);
  const path = location.pathname;
  const isBoard = path === '/board';
  const watchMatch = path.match(/^\/watch\/([A-Za-z]{5})$/);
  const codeMatch = path.match(/^\/([A-Za-z]{5})$/);
  const isHostPage = path === '/host';

  let session = null;
  let tvSession = null;
  let state = null;
  let joinError = '';
  let lobbyNotice = '';
  let draft = { code: codeMatch ? codeMatch[1].toUpperCase() : '', name: '', color: COLORS[0] };
  try { session = JSON.parse(sessionStorage.getItem(STORE) || localStorage.getItem(STORE) || 'null'); } catch { session = null; }
  try { tvSession = JSON.parse(localStorage.getItem(TVSTORE) || 'null'); } catch { tvSession = null; }
  if (session && session.name) draft.name = session.name;
  if (session && session.color) draft.color = session.color;

  function themeIsDark() {
    try { return localStorage.getItem('gwf.theme') === 'dark'; } catch { return false; }
  }
  function applyShell(tv) {
    document.body.classList.toggle('tv', !!tv);
    document.body.classList.toggle('dark', themeIsDark());
  }
  function themeButton() {
    return `<button class="btn ghost" id="theme">${themeIsDark() ? 'Light' : 'Dark'}</button>`;
  }
  function bindTheme() {
    const btn = app.querySelector('#theme');
    if (!btn) return;
    btn.addEventListener('click', () => {
      try { localStorage.setItem('gwf.theme', themeIsDark() ? 'light' : 'dark'); } catch {}
      render();
    });
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { toastEl.hidden = true; }, 2400);
  }
  function saveSeat() {
    try { sessionStorage.setItem(STORE, JSON.stringify(session)); localStorage.setItem(STORE, JSON.stringify(session)); } catch {}
  }
  function esc(s) { return GameUI.esc(s); }
  function avatar(p) {
    return `<span class="avatar" style="background:${esc(p.color)}">${esc((p.name || '?').charAt(0).toUpperCase())}</span>`;
  }

  function renderJoin() {
    applyShell(false);
    app.innerHTML = `<div class="wrap">
      <div class="hero"><img class="mark" src="/icon.svg" alt=""><h1>Games w Friends</h1><p class="sub">Join with a room code. No account, no payment.</p></div>
      <div class="card">
        <label for="code">Room code</label>
        <input id="code" class="code-input" maxlength="5" value="${esc(draft.code)}" placeholder="ABCDE">
        <label for="name">Name</label>
        <input id="name" maxlength="14" value="${esc(draft.name)}" placeholder="Your name">
        <label>Color</label>
        <div class="swatches">${COLORS.map((c) => `<button class="swatch${c === draft.color ? ' on' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}</div>
        <div class="err">${esc(joinError)}</div>
        <button class="btn" id="join">Join</button>
        <a class="btn ghost" href="/host">Host a room</a>
        <a class="btn ghost" href="/board">Open the TV table</a>
        ${themeButton()}
      </div>
    </div>`;
    bindTheme();
    app.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      draft.code = app.querySelector('#code').value.trim().toUpperCase();
      draft.name = app.querySelector('#name').value.trim();
      draft.color = b.dataset.color;
      renderJoin();
    }));
    app.querySelector('#join').addEventListener('click', () => {
      draft.code = app.querySelector('#code').value.trim().toUpperCase();
      draft.name = app.querySelector('#name').value.trim();
      if (draft.code.length !== 5) { joinError = 'The room code is 5 letters.'; return renderJoin(); }
      if (!draft.name) { joinError = 'Enter your name.'; return renderJoin(); }
      net.send({ type: 'player.join', code: draft.code, name: draft.name, color: draft.color });
    });
  }

  function renderHost() {
    applyShell(false);
    app.innerHTML = `<div class="wrap">
      <div class="hero"><img class="mark" src="/icon.svg" alt=""><h1>Host a room</h1><p class="sub">Free to host. Friends join with the code.</p></div>
      <div class="card">
        <label for="name">Your name</label>
        <input id="name" maxlength="14" value="${esc(draft.name)}" placeholder="Your name">
        <div class="err" id="err"></div>
        <button class="btn gold" id="start">Start a room</button>
        <a class="btn ghost" href="/">Join a room</a>
        ${themeButton()}
      </div>
    </div>`;
    bindTheme();
    app.querySelector('#start').addEventListener('click', async () => {
      const name = app.querySelector('#name').value.trim();
      if (!name) { app.querySelector('#err').textContent = 'Enter your name.'; return; }
      try {
        const res = await fetch('/api/game', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
        const data = await res.json();
        if (!data.ok) { app.querySelector('#err').textContent = data.error || 'Could not start a room.'; return; }
        session = { code: data.code, token: data.token, name, color: COLORS[0] };
        saveSeat();
        location.href = '/' + data.code;
      } catch {
        app.querySelector('#err').textContent = 'Could not start a room.';
      }
    });
  }

  function lobbyHtml(tv) {
    const room = state.room;
    const leader = state.you && state.you.isLeader;
    return `<div class="${tv ? 'tv' : ''}"><div class="${tv ? 'top' : 'top'}"><b>Games w Friends</b><span class="code">${esc(room.code)}</span></div>
      <div class="wrap">
        ${tv ? `<div class="center"><p class="sub">Join at ${esc(location.host)}</p><div class="tv-code">${esc(room.code)}</div><img class="qr" alt="QR code to join" src="/api/game?text=${encodeURIComponent(location.origin + '/' + room.code)}"></div>` : ''}
        <div class="card"><h2>Players</h2>${tv && lobbyNotice ? `<p class="err" id="lobby-notice">${esc(lobbyNotice)}</p>` : ''}<div class="players">${room.players.length ? room.players.map((p) => `<span class="chip">${avatar(p)}<span>${esc(p.name)}${p.isHost ? ' · host' : ''}${p.isBot ? ' · bot' : ''}${p.connected ? '' : ' · away'}</span></span>`).join('') : '<p class="muted">Nobody has joined yet. Players join with the code.</p>'}</div>
        ${leader || isBoard ? `<div class="row" style="margin-top:12px"><button class="btn ghost" id="bot">Add bot</button><button class="btn ghost" id="unbot">Remove bot</button></div>` : ''}
        </div>
        ${tv ? `<div class="card"><h2>Scores</h2><div class="scoreline">${room.players.length ? room.players.map((p) => `<span>${esc(p.name)}: <b>0</b></span>`).join('') : '<p class="muted">Scores show here after players join.</p>'}</div><p class="muted">The host starts the game from their phone after players or bots have joined.</p></div>` : `<div class="card"><h2>Pick a game</h2>${lobbyNotice ? `<p class="err" id="lobby-notice">${esc(lobbyNotice)}</p>` : ''}<div class="games">${room.games.map((g) => {
          const votes = (room.votes[g.id] || []).length;
          return `<button class="game" data-game="${g.id}"><b>${esc(g.title)}</b><br><small>${esc(g.players)} · ${esc(g.blurb)}${votes ? ' · ' + votes + ' vote' + (votes === 1 ? '' : 's') : ''}</small></button>`;
        }).join('')}</div>
        </div>
        <div class="card later"><h3>Later</h3>${room.later.map((g) => `<p><b>${esc(g.title)}</b> · ${esc(g.blurb)}</p>`).join('')}</div>`}
      </div>
      ${tv ? '' : `<div class="dock"><button class="btn ghost" id="share">Share</button>${themeButton()}<button class="btn ghost" id="mic">Mic</button><button class="btn ghost" id="leave">Leave</button></div>`}
    </div>`;
  }

  function showGuessMode() {
    const existing = document.getElementById('guess-mode');
    if (existing) existing.remove();
    const sheet = document.createElement('div');
    sheet.id = 'guess-mode';
    sheet.className = 'sheet';
    sheet.innerHTML = `<div class="card">
      <h2>Guess the Word</h2>
      <p class="muted">Choose how this game should run.</p>
      <button class="btn" id="guess-timed">With a timer</button>
      <button class="btn ghost" id="guess-untimed">Without a timer</button>
      <button class="btn ghost" id="guess-cancel">Cancel</button>
    </div>`;
    document.body.appendChild(sheet);
    sheet.querySelector('#guess-timed').addEventListener('click', () => {
      sheet.remove();
      net.send({ type: 'host.start', game: 'guessword', options: { timed: true } });
    });
    sheet.querySelector('#guess-untimed').addEventListener('click', () => {
      sheet.remove();
      net.send({ type: 'host.start', game: 'guessword', options: { timed: false } });
    });
    sheet.querySelector('#guess-cancel').addEventListener('click', () => sheet.remove());
  }

  function renderRoom() {
    const tv = isBoard || !!watchMatch;
    applyShell(tv);
    if (!state.room.game) {
      app.innerHTML = lobbyHtml(tv);
      app.querySelectorAll('[data-game]').forEach((btn) => btn.addEventListener('click', () => {
        const canStart = !!(state.you && state.you.isLeader);
        if (canStart && btn.dataset.game === 'guessword') {
          showGuessMode();
          return;
        }
        if (canStart) net.send({ type: 'host.start', game: btn.dataset.game });
        else if (state.you) net.send({ type: 'player.vote', game: btn.dataset.game });
      }));
      const bot = app.querySelector('#bot');
      const unbot = app.querySelector('#unbot');
      if (bot) bot.addEventListener('click', () => net.send({ type: 'host.addBot' }));
      if (unbot) unbot.addEventListener('click', () => net.send({ type: 'host.removeBot' }));
    } else {
      const keptGuess = app.querySelector('#guess') ? app.querySelector('#guess').value : '';
      const keptClue = app.querySelector('#clue') ? app.querySelector('#clue').value : '';
      app.innerHTML = `<div class="${tv ? 'tv' : ''}"><div class="top"><b>${esc(state.room.game.title)}</b><span class="code">${esc(state.room.code)}</span></div><div class="wrap" id="game"></div>
        ${tv ? '' : `<div class="dock">${state.you && state.you.isLeader ? '<button class="btn coral" id="end">End game</button>' : ''}${themeButton()}<button class="btn ghost" id="mic">Mic</button><button class="btn ghost" id="leave">Leave</button></div>`}</div>`;
      const root = app.querySelector('#game');
      if (tv) GameUI.renderTv(root, state);
      else GameUI.renderPhone(root, state, (msg) => net.send(msg));
      const guess = app.querySelector('#guess');
      const clue = app.querySelector('#clue');
      if (guess && keptGuess) guess.value = keptGuess;
      if (clue && keptClue) clue.value = keptClue;
      const end = app.querySelector('#end');
      if (end) end.addEventListener('click', () => net.send({ type: 'host.end' }));
    }
    const share = app.querySelector('#share');
    if (share) share.addEventListener('click', async () => {
      const url = location.origin + '/' + state.room.code;
      try { if (navigator.share) await navigator.share({ title: 'Games w Friends', url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {}
    });
    const mic = app.querySelector('#mic');
    if (mic) mic.addEventListener('click', async () => {
      try {
        if (voice.active) { voice.stop(); toast('Mic off'); }
        else { await voice.start(state.you.id); toast('Mic on'); }
      } catch (e) { toast(e.message || 'Mic failed'); }
    });
    const leave = app.querySelector('#leave');
    if (leave) leave.addEventListener('click', () => {
      net.send({ type: 'player.leave' });
      session = null; saveSeat(); state = null; history.replaceState(null, '', '/'); renderJoin();
    });
    bindTheme();
  }

  function render() {
    if (isHostPage && !state) return renderHost();
    if (codeMatch && !state && session && session.token) {
      applyShell(false);
      app.innerHTML = `<div class="wrap center"><h1>Joining ${esc(codeMatch[1].toUpperCase())}…</h1><p class="sub">${joinError ? esc(joinError) : 'Opening your seat in the room.'}</p>${joinError ? '<a class="btn ghost" href="/">Back to join</a>' : ''}</div>`;
      return;
    }
    if ((isBoard || watchMatch) && !state) {
      applyShell(true);
      const waiting = net.connected ? 'Opening the table…' : 'Waiting for the game server…';
      app.innerHTML = `<div class="wrap center"><h1>${waiting}</h1><p class="sub">${net.connected ? 'The room will show up here.' : 'The table cannot open until the server answers.'}</p></div>`;
      return;
    }
    if (!state) return renderJoin();
    const canvas = document.getElementById(isBoard || watchMatch ? 'tvdraw' : 'draw');
    const picKey = state.view ? [state.view.round, state.view.phase, state.view.lastWord || '', state.view.drawing ? 1 : 0, state.view.alreadyGuessed ? 1 : 0].join(':') : '';
    if (canvas && state.room.game && state.room.game.id === 'pictionary' && state.view && canvas.dataset.pickey === picKey) {
      GameUI.paintCanvas(canvas, state.view.strokes);
      return;
    }
    renderRoom();
    const next = document.getElementById(isBoard || watchMatch ? 'tvdraw' : 'draw');
    if (next && state.view) next.dataset.pickey = picKey;
  }

  net.on('open', () => {
    if (isHostPage) return renderHost();
    if ((isBoard || watchMatch) && !state) render();
    if (isBoard) {
      if (tvSession && tvSession.code) net.send({ type: 'host.resume', code: tvSession.code, hostToken: tvSession.hostToken });
      else net.send({ type: 'host.create' });
      return;
    }
    if (watchMatch) { net.send({ type: 'watch.join', code: watchMatch[1].toUpperCase() }); return; }
    if (session && session.token) net.send({ type: 'player.resume', code: session.code, token: session.token });
    else render();
  });
  net.on('host.created', (m) => { tvSession = { code: m.code, hostToken: m.hostToken }; localStorage.setItem(TVSTORE, JSON.stringify(tvSession)); });
  net.on('host.resumed', (m) => { tvSession = { code: m.code, hostToken: m.hostToken }; localStorage.setItem(TVSTORE, JSON.stringify(tvSession)); });
  net.on('player.joined', (m) => { session = { code: m.code, token: m.token, name: draft.name, color: draft.color }; saveSeat(); history.replaceState(null, '', '/' + m.code); });
  net.on('player.resumed', (m) => { session = { ...(session || {}), code: m.code, token: m.token }; saveSeat(); });
  net.on('close', () => {
    if ((isBoard || watchMatch) && !state) render();
  });
  net.on('state', (m) => { state = m; lobbyNotice = ''; render(); });
  net.on('error', (m) => {
    joinError = m.message || m.code;
    if (isBoard && (m.code === 'no_room' || m.code === 'bad_token')) {
      tvSession = null;
      localStorage.removeItem(TVSTORE);
      net.send({ type: 'host.create' });
      return;
    }
    if (state && isBoard) {
      lobbyNotice = joinError;
      render();
    }
    if (!state) render(); else toast(joinError);
  });
  net.on('kicked', () => { session = null; state = null; joinError = 'You were removed from the room.'; if (isHostPage) renderHost(); else renderJoin(); });
  net.on('room.closed', () => { session = null; state = null; joinError = 'That room has closed.'; if (isBoard) { tvSession = null; localStorage.removeItem(TVSTORE); net.send({ type: 'host.create' }); } else if (isHostPage) renderHost(); else render(); });
  net.on('replaced', () => { joinError = 'This seat was opened on another screen.'; state = null; if (isHostPage) renderHost(); else render(); });
  net.on('guess.miss', () => {
    toast('Not yet');
    const input = document.querySelector('#guess');
    if (input) input.value = '';
  });
  setInterval(() => {
    document.querySelectorAll('.clock').forEach((el) => {
      const left = Math.ceil(Math.max(0, Number(el.dataset.ends) - Date.now()) / 1000);
      el.textContent = left + 's';
    });
  }, 250);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  render();
  net.connect();
})();
