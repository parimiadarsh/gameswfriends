window.PartyNet = class PartyNet {
  constructor() {
    this.url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/game';
    this.handlers = {};
    this.ws = null;
    this.offset = 0;
    this.attempt = 0;
    this.closedByUs = false;
    this.connected = false;
    this.timer = null;
    this.http = false;
    this.clientId = '';
    this.pollTimer = null;
    try { this.clientId = sessionStorage.getItem('gwf.client') || ''; } catch { this.clientId = ''; }
    if (!this.clientId) {
      this.clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { sessionStorage.setItem('gwf.client', this.clientId); } catch {}
    }
  }
  on(type, fn) {
    (this.handlers[type] = this.handlers[type] || []).push(fn);
    return this;
  }
  emit(type, payload) {
    (this.handlers[type] || []).forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } });
  }
  deliver(msg) {
    if (!msg || !msg.type) return;
    if (typeof msg.serverTime === 'number') this.offset = msg.serverTime - Date.now();
    this.emit('message', msg);
    this.emit(msg.type, msg);
  }
  connect() {
    this.closedByUs = false;
    clearTimeout(this.timer);
    if (this.http) return this.startHttp();
    let opened = false;
    try { this.ws = new WebSocket(this.url); } catch { return this.startHttp(); }
    const failTimer = setTimeout(() => {
      if (!opened) {
        try { this.ws && this.ws.close(); } catch {}
        this.ws = null;
        this.startHttp();
      }
    }, 1800);
    this.ws.onopen = () => {
      opened = true;
      clearTimeout(failTimer);
      this.connected = true;
      this.attempt = 0;
      this.emit('open');
    };
    this.ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(ev.data); } catch { return; }
      this.deliver(msg);
    };
    this.ws.onerror = () => {
      if (!opened) {
        clearTimeout(failTimer);
        try { this.ws && this.ws.close(); } catch {}
      }
    };
    this.ws.onclose = (ev) => {
      clearTimeout(failTimer);
      this.connected = false;
      this.ws = null;
      if (!opened) return this.startHttp();
      if (ev && (ev.code === 4000 || ev.code === 4001)) this.emit('replaced', { code: ev.code });
      this.emit('close');
      if (!this.closedByUs && !(ev && ev.code === 4000)) this.scheduleReconnect();
    };
  }
  startHttp() {
    if (this.http && this.connected) return;
    this.http = true;
    this.connected = true;
    this.emit('open');
    this.poll();
  }
  async poll() {
    if (!this.http || this.closedByUs) return;
    try {
      const res = await fetch('/api/game?clientId=' + encodeURIComponent(this.clientId));
      const data = await res.json();
      (data.messages || []).forEach((msg) => this.deliver(msg));
    } catch {}
    clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => this.poll(), 700);
  }
  scheduleReconnect() {
    this.attempt += 1;
    const delay = Math.min(5000, 400 * Math.pow(1.6, this.attempt));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), delay);
  }
  send(obj) {
    if (this.http) {
      fetch('/api/game', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ play: true, clientId: this.clientId, message: obj }),
      }).then((res) => res.json()).then((data) => {
        (data.messages || []).forEach((msg) => this.deliver(msg));
      }).catch(() => this.emit('sendfail', obj));
      return true;
    }
    if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(obj)); return true; }
    this.emit('sendfail', obj);
    return false;
  }
  now() { return Date.now() + this.offset; }
  remaining(deadline) { return deadline ? Math.max(0, deadline - this.now()) : 0; }
};
