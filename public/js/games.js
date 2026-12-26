window.GameUI = {
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  nameOf(room, id) {
    const p = (room.players || []).find((x) => x.id === id);
    return p ? p.name : 'Player';
  },
  cardHtml(card) {
    if (!card || card.hidden) return '<div class="playing-card back">?</div>';
    const red = card.suit === '♥' || card.suit === '♦';
    return `<div class="playing-card${red ? ' red' : ''}">${this.esc(card.rank)}${this.esc(card.suit)}</div>`;
  },
  piece(p) {
    const map = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
    if (!p) return '';
    const glyph = map[p[1]] || '';
    return p[0] === 'w' ? `<span style="color:#fff;text-shadow:0 0 2px #000">${glyph}</span>` : `<span style="color:#111">${glyph}</span>`;
  },
  renderPhone(root, state, send) {
    const game = state.room.game;
    const view = state.view;
    if (!game || !view) return;
    if (game.id === 'blackjack') return this.blackjackPhone(root, state, send);
    if (game.id === 'chess') return this.chessPhone(root, state, send);
    if (game.id === 'pictionary') return this.pictionaryPhone(root, state, send);
    if (game.id === 'guessword') return this.guessPhone(root, state, send);
  },
  renderTv(root, state) {
    const game = state.room.game;
    const view = state.view;
    if (!game || !view) return;
    if (game.id === 'blackjack') return this.blackjackTv(root, state);
    if (game.id === 'chess') return this.chessTv(root, state);
    if (game.id === 'pictionary') return this.pictionaryTv(root, state);
    if (game.id === 'guessword') return this.guessTv(root, state);
  },
  blackjackPhone(root, state, send) {
    const v = state.view;
    const you = v.you;
    root.innerHTML = `<div class="card center">
      <h2>Blackjack</h2>
      <p class="muted">Dealer ${v.hideHole ? 'shows' : ''} ${v.dealer.total}</p>
      <div class="hand">${v.dealer.cards.map((c) => this.cardHtml(c)).join('')}</div>
      <p>Your hand · ${you ? you.total : '—'} · ${you ? you.chips : 0} chips</p>
      <div class="hand">${you ? you.cards.map((c) => this.cardHtml(c)).join('') : ''}</div>
      <p>${you && you.result ? 'Result: ' + this.esc(you.result) : v.yourTurn ? 'Your turn' : 'Waiting'}</p>
      ${v.yourTurn ? `<div class="row"><button class="btn" data-act="hit">Hit</button><button class="btn gold" data-act="stand">Stand</button>${v.canDouble ? '<button class="btn ghost" data-act="double">Double</button>' : ''}</div>` : ''}
      ${v.phase === 'done' && state.you && state.you.isLeader ? '<button class="btn" data-act="again">Deal again</button>' : ''}
    </div>`;
    root.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => send({ type: 'game', action: btn.dataset.act })));
  },
  blackjackTv(root, state) {
    const v = state.view;
    root.innerHTML = `<div class="card center"><h2>Blackjack</h2>
      <p>Dealer · ${v.dealer.total}</p>
      <div class="hand">${v.dealer.cards.map((c) => this.cardHtml(c)).join('')}</div>
      ${v.seats.map((s) => `<div class="card"><b>${this.esc(this.nameOf(state.room, s.id))}</b> · ${s.total} · ${s.chips} chips ${s.result ? '· ' + this.esc(s.result) : ''}
        <div class="hand">${s.cards.map((c) => this.cardHtml(c)).join('')}</div></div>`).join('')}
    </div>`;
  },
  chessBoard(view, clickable) {
    let html = '<div class="chess">';
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8), c = i % 8;
      const sq = 'abcdefgh'[c] + (8 - r);
      const light = (r + c) % 2 === 0;
      const last = view.last && (view.last.from === i || view.last.to === i);
      html += `<button class="sq ${light ? 'light' : 'dark'}${last ? ' last' : ''}" data-sq="${sq}" ${clickable ? '' : 'disabled'}>${this.piece(view.board[i])}</button>`;
    }
    return html + '</div>';
  },
  chessPhone(root, state, send) {
    const v = state.view;
    root.innerHTML = `<div class="card center"><h2>Chess</h2>
      <p class="muted">${v.over ? (v.reason || 'Game over') : v.yourTurn ? 'Your move' : 'Wait for the other player'}${v.youColor ? ' · you are ' + (v.youColor === 'w' ? 'White' : 'Black') : ' · watching'}</p>
      ${this.chessBoard(v, v.yourTurn)}
      ${v.yourTurn ? '<button class="btn ghost" data-resign>Resign</button>' : ''}
    </div>`;
    let from = '';
    root.querySelectorAll('[data-sq]').forEach((btn) => btn.addEventListener('click', () => {
      if (!v.yourTurn) return;
      if (!from) { from = btn.dataset.sq; btn.classList.add('sel'); return; }
      send({ type: 'game', action: 'move', from, to: btn.dataset.sq, promo: 'q' });
      from = '';
    }));
    const resign = root.querySelector('[data-resign]');
    if (resign) resign.addEventListener('click', () => send({ type: 'game', action: 'resign' }));
  },
  chessTv(root, state) {
    const v = state.view;
    root.innerHTML = `<div class="card center"><h2>Chess</h2>
      <p>${this.esc(this.nameOf(state.room, v.whiteId))} vs ${this.esc(this.nameOf(state.room, v.blackId))}</p>
      <p>${v.over ? this.esc(v.reason || 'Game over') : (v.turn === 'w' ? 'White' : 'Black') + ' to move'}${v.check ? ' · check' : ''}</p>
      ${this.chessBoard(v, false)}</div>`;
  },
  paintCanvas(canvas, strokes) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.clientWidth * 2;
    const h = canvas.height = canvas.clientHeight * 2;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokes || []) {
      ctx.strokeStyle = stroke.color || '#1b1b1b';
      ctx.lineWidth = (stroke.size || 4) * 2;
      ctx.beginPath();
      (stroke.points || []).forEach((p, i) => {
        const x = p[0] * w, y = p[1] * h;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.stroke();
    }
  },
  pictionaryPhone(root, state, send) {
    const v = state.view;
    const left = Math.ceil(Math.max(0, (v.endsAt || 0) - Date.now()) / 1000);
    root.innerHTML = `<div class="card">
      <h2>Pictionary</h2>
      <p class="muted">Round ${v.round}/${v.maxRounds} · ${this.esc(this.nameOf(state.room, v.drawerId))} is drawing · <span class="clock" data-ends="${v.endsAt || 0}">${left}s</span></p>
      ${v.drawing ? `<p><b>Draw:</b> ${this.esc(v.word)}</p>` : v.lastWord ? `<p>The word was <b>${this.esc(v.lastWord)}</b></p>` : '<p>Guess the drawing.</p>'}
      <div class="canvas-wrap"><canvas class="draw" id="draw"></canvas></div>
      ${v.phase !== 'draw' ? '<p>Next round in a moment.</p>' : v.drawing ? '<button class="btn ghost" id="clear">Clear</button>' : v.alreadyGuessed ? '<p>You got it. Waiting for the others.</p>' : `<div class="row" style="margin-top:10px"><input id="guess" type="text" maxlength="40" placeholder="Your guess"><button class="btn" id="sendGuess" style="width:auto">Guess</button></div>`}
    </div>`;
    const canvas = root.querySelector('#draw');
    this.paintCanvas(canvas, v.strokes);
    if (v.drawing) {
      let pts = [];
      const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        return [(t.clientX - r.left) / r.width, (t.clientY - r.top) / r.height];
      };
      const start = (e) => { pts = [pos(e)]; e.preventDefault(); };
      const move = (e) => { if (!pts.length) return; pts.push(pos(e)); this.paintCanvas(canvas, v.strokes.concat([{ points: pts, color: '#1b1b1b', size: 4 }])); e.preventDefault(); };
      const end = () => { if (pts.length) send({ type: 'game', action: 'stroke', points: pts, color: '#1b1b1b', size: 4 }); pts = []; };
      canvas.addEventListener('pointerdown', start);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', end);
      root.querySelector('#clear').addEventListener('click', () => send({ type: 'game', action: 'clear' }));
    } else {
      const input = root.querySelector('#guess');
      const go = () => { if (input && input.value.trim()) send({ type: 'game', action: 'guess', text: input.value }); };
      if (root.querySelector('#sendGuess')) root.querySelector('#sendGuess').addEventListener('click', go);
      if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    }
  },
  pictionaryTv(root, state) {
    const v = state.view;
    root.innerHTML = `<div class="card center"><h2>Pictionary</h2>
      <p>${this.esc(this.nameOf(state.room, v.drawerId))} is drawing · round ${v.round}/${v.maxRounds}</p>
      ${v.lastWord ? `<p>The word was <b>${this.esc(v.lastWord)}</b></p>` : ''}
      <div class="canvas-wrap"><canvas class="draw" id="tvdraw"></canvas></div></div>`;
    this.paintCanvas(root.querySelector('#tvdraw'), v.strokes);
  },
  scoreLine(state, scores) {
    return Object.entries(scores || {}).map(([id, n]) => `<span>${this.esc(this.nameOf(state.room, id))}: <b>${n}</b></span>`).join('');
  },
  guessLog(state, v) {
    const items = [
      ...(v.clues || []).map((c, i) => ({ kind: 'clue', at: c.at || 0, order: i, text: c.text })),
      ...(v.guesses || []).map((g, i) => ({ kind: 'guess', at: g.at || 0, order: i, id: g.id, text: g.text, correct: g.correct })),
    ].sort((a, b) => a.at - b.at || (a.kind === b.kind ? a.order - b.order : a.kind === 'clue' ? -1 : 1));
    if (!items.length) return v.phase === 'clue' ? '<p class="muted">Waiting for a clue.</p>' : '<p class="muted">No clue was given.</p>';
    return items.map((item) => item.kind === 'clue'
      ? `<p><b>Clue:</b> ${this.esc(item.text)}</p>`
      : `<p class="muted">${this.esc(this.nameOf(state.room, item.id))} guessed ${this.esc(item.text)}${item.correct ? ' · +2' : ''}</p>`).join('');
  },
  guessPhone(root, state, send) {
    const v = state.view;
    const timed = v.timed !== false;
    const left = Math.ceil(Math.max(0, (v.endsAt || 0) - Date.now()) / 1000);
    const clock = timed ? ` · <span class="clock" data-ends="${v.endsAt || 0}">${left}s</span>` : ' · No timer';
    const points = v.solvedBy ? `<p><b>${this.esc(this.nameOf(state.room, v.solvedBy))} got it.</b> +2 for the guess, +1 for the clue.</p>` : '';
    const canPass = !timed && v.giving && (v.clues || []).length && !(v.waitingOn || []).length;
    const over = v.finished ? `<p><b>Game over.</b> Final scores are above.</p>${state.you && state.you.isLeader ? '<button class="btn" id="backLobby">Back to lobby</button>' : '<p class="muted">Waiting for the leader to return to the lobby.</p>'}` : '';
    root.innerHTML = `<div class="card">
      <h2>Guess the Word</h2>
      <p class="scoreline">${this.scoreLine(state, v.scores)}</p>
      <p class="muted">Round ${v.round || 1} of ${v.maxRounds || 1} · Category: ${this.esc(v.category)} · ${this.esc(this.nameOf(state.room, v.giverId))} gives clues${clock}</p>
      ${v.giving ? `<p><b>Your word:</b> ${this.esc(v.word)}</p><p class="muted">Give a clue. The others will guess from it.</p>` : v.lastWord ? `<p>The word was <b>${this.esc(v.lastWord)}</b></p>${points}` : '<p>Wait for a clue, then guess.</p>'}
      <div class="hints">${this.guessLog(state, v)}</div>
      ${v.phase === 'clue' && (v.waitingOn || []).length ? `<p class="muted">Waiting for a guess from ${this.esc((v.waitingOn || []).map((id) => this.nameOf(state.room, id)).join(', '))}.</p>` : ''}
      ${v.finished ? over : v.phase !== 'clue' ? '<p>Next word in a moment.</p>' : v.giving ? `${(v.waitingOn || []).length ? '' : `<div class="row"><input id="clue" type="text" maxlength="80" placeholder="A clue, not the word"><button class="btn" id="sendClue" style="width:auto">Send clue</button></div>`}${canPass ? '<button class="btn ghost" id="skipWord">Pass</button>' : ''}` : `<div class="row"><input id="guess" type="text" maxlength="40" placeholder="Your guess"><button class="btn" id="sendGuess" style="width:auto">Guess</button></div>`}
    </div>`;
    const bind = (id, action, field) => {
      const input = root.querySelector(field);
      const btn = root.querySelector(id);
      const go = () => {
        if (!input || !input.value.trim()) return;
        send({ type: 'game', action, text: input.value });
        input.value = '';
      };
      if (btn) btn.addEventListener('click', go);
      if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    };
    bind('#sendClue', 'clue', '#clue');
    bind('#sendGuess', 'guess', '#guess');
    const skip = root.querySelector('#skipWord');
    if (skip) skip.addEventListener('click', () => send({ type: 'game', action: 'skip' }));
    const back = root.querySelector('#backLobby');
    if (back) back.addEventListener('click', () => send({ type: 'host.end' }));
  },
  guessTv(root, state) {
    const v = state.view;
    root.innerHTML = `<div class="card center"><h2>Guess the Word</h2>
      <p>Category: ${this.esc(v.category)}</p>
      <p class="scoreline">${this.scoreLine(state, v.scores)}</p>
      <p>Round ${v.round || 1} of ${v.maxRounds || 1} · ${this.esc(this.nameOf(state.room, v.giverId))} is giving clues${v.timed === false ? ' · No timer' : ''}</p>
      ${v.lastWord ? `<p>The word was <b>${this.esc(v.lastWord)}</b></p>${v.solvedBy ? `<p><b>${this.esc(this.nameOf(state.room, v.solvedBy))} got it.</b> +2 for the guess, +1 for the clue.</p>` : ''}` : '<p class="muted">The word stays hidden until the reveal.</p>'}
      ${v.finished ? '<p><b>Game over.</b></p>' : ''}
      <div class="hints">${this.guessLog(state, v)}</div>
      ${v.phase === 'clue' && (v.waitingOn || []).length ? `<p class="muted">Next hint after a guess from ${this.esc((v.waitingOn || []).map((id) => this.nameOf(state.room, id)).join(', '))}.</p>` : ''}
    </div>`;
  },
};
