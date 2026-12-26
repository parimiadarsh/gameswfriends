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
  }
  on(type, fn) {
    (this.handlers[type] = this.handlers[type] || []).push(fn);
    return this;
  }
  emit(type, payload) {
    (this.handlers[type] || []).forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } });
  }
  connect() {
    this.closedByUs = false;
    clearTimeout(this.timer);
    try { this.ws = new WebSocket(this.url); } catch { return this.scheduleReconnect(); }
    this.ws.onopen = () => { this.connected = true; this.attempt = 0; this.emit('open'); };
    this.ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(ev.data); } catch { return; }
      if (typeof msg.serverTime === 'number') this.offset = msg.serverTime - Date.now();
      this.emit('message', msg);
      this.emit(msg.type, msg);
    };
    this.ws.onclose = (ev) => {
      this.connected = false;
      this.ws = null;
      if (ev && (ev.code === 4000 || ev.code === 4001)) this.emit('replaced', { code: ev.code });
      this.emit('close');
      if (!this.closedByUs && !(ev && ev.code === 4000)) this.scheduleReconnect();
    };
  }
  scheduleReconnect() {
    this.attempt += 1;
    const delay = Math.min(5000, 400 * Math.pow(1.6, this.attempt));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), delay);
  }
  send(obj) {
    if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(obj)); return true; }
    this.emit('sendfail', obj);
    return false;
  }
  now() { return Date.now() + this.offset; }
  remaining(deadline) { return deadline ? Math.max(0, deadline - this.now()) : 0; }
};
