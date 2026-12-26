window.PartyVoice = class PartyVoice {
  constructor(net) {
    this.net = net;
    this.me = null;
    this.stream = null;
    this.peers = new Map();
    this.active = false;
    net.on('voice.signal', (m) => this.onSignal(m).catch(() => {}));
    net.on('voice.join', (m) => { if (m.from && m.from !== this.me) this.ensure(m.from, false); });
    net.on('voice.leave', (m) => this.drop(m.from));
  }
  async start(me) {
    this.me = me;
    if (!navigator.mediaDevices || !window.isSecureContext) throw new Error('Voice needs https or localhost.');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.active = true;
    this.net.send({ type: 'voice.join' });
  }
  stop() {
    this.active = false;
    this.net.send({ type: 'voice.leave' });
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    for (const id of [...this.peers.keys()]) this.drop(id);
  }
  ensure(id, offer) {
    if (this.peers.has(id) || !this.stream) return this.peers.get(id);
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    this.stream.getTracks().forEach((track) => pc.addTrack(track, this.stream));
    const audio = new Audio();
    audio.autoplay = true;
    pc.ontrack = (e) => { audio.srcObject = e.streams[0]; };
    pc.onicecandidate = (e) => {
      if (e.candidate) this.net.send({ type: 'voice.signal', to: id, candidate: e.candidate });
    };
    this.peers.set(id, { pc, audio });
    if (offer) {
      pc.createOffer().then((d) => pc.setLocalDescription(d)).then(() => {
        this.net.send({ type: 'voice.signal', to: id, description: pc.localDescription });
      });
    }
    return this.peers.get(id);
  }
  async onSignal(m) {
    if (!m.from || m.from === this.me) return;
    const peer = this.ensure(m.from, false);
    if (!peer) return;
    if (m.description) {
      await peer.pc.setRemoteDescription(m.description);
      if (m.description.type === 'offer') {
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.net.send({ type: 'voice.signal', to: m.from, description: peer.pc.localDescription });
      }
    }
    if (m.candidate) await peer.pc.addIceCandidate(m.candidate);
  }
  drop(id) {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.pc.close();
    this.peers.delete(id);
  }
};
