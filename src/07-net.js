/* ==========================================================================
   10 · multiplayer: rooms, transport (relay server + WebRTC), host authority,
        client-side prediction, lobby UI and net hooks
   ========================================================================== */

const NET_SFX_GAP = {
  place: 0.045, break: 0.045, swing: 0.06, hit: 0.045, kill: 0.1, hurt: 0.085, bow: 0.06,
  explosion: 0.08, alarm: 0.35, eat: 0.18, drink: 0.18, updraft: 0.25, dash: 0.25,
  floor: 0.2, totem: 0.15, chest: 0.2, loot: 0.07
};
const NET_RTC_ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const NET_SNAP_DT = 1 / 15;
const NET_INPUT_DT = 1 / 30;

const netState = {
  mode: 'solo',            // 'solo' | 'host' | 'client'
  transport: null,         // 'ws' | 'rtc' | null
  ws: null,
  lobbyOpen: false,
  roomCode: null,
  selfPeerId: null,
  peers: new Map(),        // host: peerId -> peer
  nextGuestNetId: 2,
  hostPeerSeq: 1,
  matchActive: false,
  prevDifficulty: null,
  hostSnapAcc: 0,
  blockAdds: [],
  blockRemoves: [],
  projSeq: 1,
  sfxAt: Object.create(null),
  rtcOffers: [],           // host: pending / connected RTC invites
  rtcHostSeq: 0,
  rtcGuest: null,          // guest: { pc, tag }
  rtcGuestSeq: 0
};

const netUi = {
  hostBusy: false,
  joinBusy: false,
  hostOfferBusy: false,
  guestAnswerBusy: false,
  lobbyPlayersSig: ''
};

const netClient = {
  selfPeerId: null,
  youNetId: 0,
  lobby: null,
  channel: null,
  rtcPc: null,
  prevDifficulty: null,
  lastSnap: null,
  own: null,
  snapMt: null,
  snapLc: null,
  snapCd: null,
  phase: 'countdown',
  snapSeq: 0,
  snapAt: 0,
  deathHandled: false,
  endHandled: false,
  inputAcc: 0,
  pendingJ: 0,
  pendingA: 0,
  pendingB: 0,
  applyingRemote: false,
  matchEnded: true,
  proj: new Map(),         // projectile netId -> visual proxy
  remote: new Map(),       // entity netId -> interpolation target
  banner: { sig: '', state: null },
  chestPresent: false,
  winnerNetId: 0,
  lastInputSig: '',
  lastInputAt: 0
};

/* --------------------------------- getters -------------------------------- */
function netIsHost() { return netState.mode === 'host'; }
function netIsClient() { return netState.mode === 'client'; }
function netIsOnline() { return netState.mode === 'host' || netState.mode === 'client'; }
function netClientDebug() {
  return {
    mode: netState.mode, transport: netState.transport, roomCode: netState.roomCode,
    lobbyOpen: netState.lobbyOpen, matchActive: netState.matchActive,
    peers: netState.mode === 'host' ? Array.from(netState.peers.values()).map((p) => ({ peerId: p.peerId, name: p.name, greeted: p.greeted, channel: p.channel, netId: p.netId })) : [],
    selfPeerId: netClient.selfPeerId, youNetId: netClient.youNetId,
    snapSeq: netClient.snapSeq, own: netClient.own ? Object.assign({}, netClient.own) : null,
    lobby: netClient.lobby, matchEnded: netClient.matchEnded,
    projCount: netClient.proj.size, matchState: typeof matchState !== 'undefined' ? matchState : ''
  };
}
function netNextProjectileId() {
  return netState.mode === 'solo' ? 0 : (netState.projSeq++);
}
function netSafeName(v) {
  const s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().replace(/\s+/g, ' ').slice(0, 14);
  return s || 'Player';
}

/* --------------------------------- UI helpers ----------------------------- */
function netSetStatus(id, text, kind) {
  const el = $(id);
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('is-error', kind === 'error');
  el.classList.toggle('is-ok', kind === 'ok');
}
function netCopyText(text, btn) {
  const done = () => {
    if (!btn) return;
    const prev = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { if (btn.textContent === 'Copied!') btn.textContent = prev; }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(String(text || '')).then(done, () => netCopyFallback(text, done));
  } else netCopyFallback(text, done);
}
function netCopyFallback(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = String(text || '');
    ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) done();
  } catch (e) { /* ignore */ }
}
function netRenderLobbyPlayers(el, players, opts) {
  if (!el) return;
  opts = opts || {};
  let html = '';
  for (const p of players || []) {
    const isSelf = opts.selfPeerId !== null && opts.selfPeerId !== undefined && p.peerId === opts.selfPeerId;
    const tag = (p.host ? ' ★' : '') + (isSelf ? ' (you)' : '');
    html += `<span class="mp-player${isSelf ? ' is-self' : ''}${p.host ? ' is-host' : ''}"><i></i>${escapeHtml(p.name || 'Player')}${tag}</span>`;
  }
  const bots = opts.bots || 0;
  if (bots > 0) html += `<span class="mp-player is-bot"><i></i>+${bots} bot${bots === 1 ? '' : 's'}</span>`;
  el.innerHTML = html || '<span class="mp-player is-bot"><i></i>Waiting for players…</span>';
}

/* ------------------------------ WebSocket transport ----------------------- */
function netWsUrl() {
  let qs = '';
  try { qs = location.search || ''; } catch (e) { qs = ''; }
  let ov = null;
  try { ov = new URLSearchParams(qs).get('server'); } catch (e) { ov = null; }
  if (ov) {
    let u = String(ov).trim();
    if (!/^wss?:\/\//i.test(u)) u = 'ws://' + u;
    try {
      const p = new URL(u);
      if (!p.pathname || p.pathname === '/') p.pathname = '/ws';
      return p.toString();
    } catch (e) { return u; }
  }
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  }
  return 'ws://localhost:8080/ws';
}
function wsConnect(cb) {
  let ws;
  try { ws = new WebSocket(netWsUrl()); } catch (e) { cb(new Error('WebSocket unavailable')); return; }
  let done = false;
  const timer = setTimeout(() => {
    if (done) return;
    done = true;
    try { ws.onopen = ws.onerror = ws.onclose = null; ws.close(); } catch (e) { /* ignore */ }
    cb(new Error('timeout'));
  }, 4500);
  const fail = () => {
    if (done) return;
    done = true; clearTimeout(timer);
    try { ws.onopen = ws.onerror = ws.onclose = null; ws.close(); } catch (e) { /* ignore */ }
    cb(new Error('unreachable'));
  };
  ws.onopen = () => {
    if (done) return;
    done = true; clearTimeout(timer);
    ws.onopen = null; ws.onerror = null; ws.onclose = null;
    cb(null, ws);
  };
  ws.onerror = fail;
  ws.onclose = fail;
}

/* ------------------------------ host: lobby state ------------------------- */
function hostShowLobbyUi(hideSetup) {
  const setup = $('host-setup');
  if (setup) setup.classList.toggle('is-hidden', !!hideSetup);
  const lobby = $('host-lobby');
  if (lobby) lobby.classList.remove('is-hidden');
}
function hostResetLobbyUi() {
  const lobby = $('host-lobby'); if (lobby) lobby.classList.add('is-hidden');
  const setup = $('host-setup'); if (setup) setup.classList.remove('is-hidden');
  const code = $('host-code'); if (code) code.textContent = '----';
  const players = $('host-players'); if (players) players.innerHTML = '';
  const flow = $('host-webrtc-flow'); if (flow) flow.classList.add('is-hidden');
  const out = $('host-offer-out'); if (out) out.value = '';
  const ans = $('host-answer-in'); if (ans) ans.value = '';
  netSetStatus('host-webrtc-status', '', '');
  const box = $('host-webrtc-box'); if (box) box.open = false;
  netUi.lobbyPlayersSig = '';
}
function hostGreetedGuests() {
  return Array.from(netState.peers.values()).filter((p) => p.greeted).sort((a, b) => a.peerId - b.peerId);
}
function hostEffectiveBots() {
  const humans = 1 + hostGreetedGuests().length;
  return Math.max(0, Math.min(save.host.bots | 0, 12 - humans));
}
function hostBuildLobbyMsg() {
  const players = [{ name: save.name || 'You', peerId: 0, host: true }];
  const guests = hostGreetedGuests();
  for (const p of guests) players.push({ name: p.name, peerId: p.peerId });
  return {
    t: 'lobby', code: netState.roomCode || 'P2P',
    theme: save.host.map, bots: hostEffectiveBots(), difficulty: save.host.difficulty,
    players, you: 0
  };
}
function hostBroadcastLobby() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  const base = hostBuildLobbyMsg();
  for (const p of netState.peers.values()) {
    if (!p.greeted) continue;
    try { p.send(Object.assign({}, base, { you: p.peerId })); } catch (e) { /* ignore */ }
  }
  hostUpdateLobbyUi();
}
function hostUpdateLobbyUi() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  const codeEl = $('host-code');
  if (codeEl) codeEl.textContent = netState.roomCode || 'P2P';
  const msg = hostBuildLobbyMsg();
  const bots = msg.bots;
  netRenderLobbyPlayers($('host-players'), msg.players, { selfPeerId: 0, bots });
  const humans = msg.players.length;
  const total = humans + bots;
  const guests = humans - 1;
  const status = $('host-status');
  if (status) {
    const text = guests > 0
      ? `${guests} friend${guests === 1 ? '' : 's'} in the lobby${bots > 0 ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : ''}. Start whenever you're ready!`
      : (bots > 0 ? `Waiting for friends… or start now with ${bots} bot${bots === 1 ? '' : 's'}!` : 'Waiting for friends… share the code!');
    status.textContent = text;
    status.classList.remove('is-error');
  }
  const sub = $('host-start-sub');
  if (sub) {
    const botTxt = bots > 0 ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : '';
    sub.textContent = `${total} player${total === 1 ? '' : 's'} · ${humans} human${humans === 1 ? '' : 's'}${botTxt}`;
  }
}
function hostSendToPeer(peerId, d) {
  const p = netState.peers.get(peerId);
  if (!p) return;
  try { p.send(d); } catch (e) { /* ignore */ }
}
function hostBroadcast(d) {
  for (const p of netState.peers.values()) {
    if (!p.greeted) continue;
    try { p.send(d); } catch (e) { /* ignore */ }
  }
}
function hostRegisterPeer(peerId, channel, sendFn, closeFn, extra) {
  const peer = Object.assign({
    peerId, channel, send: sendFn, close: closeFn || (() => {}),
    name: 'Player ' + peerId, greeted: false, netId: netState.nextGuestNetId++,
    input: null, breakCd: 0
  }, extra || {});
  netState.peers.set(peerId, peer);
  hostUpdateLobbyUi();
  return peer;
}
function hostDropPeer(peerId, reason) {
  const peer = netState.peers.get(peerId);
  if (!peer) return;
  netState.peers.delete(peerId);
  try { peer.close(); } catch (e) { /* ignore */ }
  if (peer.greeted) {
    const ent = entities.find((e) => e.isRemoteHuman && e.peerId === peerId && e.alive);
    if (ent && matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown')) {
      handleDeath(ent, null, 'quit');
    }
    if (matchMode === 'match' && matchState !== 'playing' && matchState !== 'countdown') {
      pushFeed(`<b>${escapeHtml(peer.name)}</b> <span class="feed-dim">left the room</span>`, { icon: ICONS.skull, isEvent: true, ttl: 4500 });
    }
    if (netState.mode === 'host') hostBroadcastLobby();
  }
  hostUpdateLobbyUi();
}
function hostHandleFromPeer(peerId, d) {
  const peer = netState.peers.get(peerId);
  if (!peer || !d || typeof d !== 'object') return;
  const t = d.t;
  if (t === 'hello') {
    peer.name = netSafeName(d.name);
    peer.greeted = true;
    hostBroadcastLobby();
    hostUpdateLobbyUi();
    if (matchMode !== 'match') {
      netSetStatus('host-status', `${peer.name} joined the lobby!`, 'ok');
      setTimeout(() => { if (netState.mode === 'host') hostUpdateLobbyUi(); }, 1800);
    }
    sfx.join();
  } else if (t === 'input') {
    if (d.d && typeof d.d === 'object') hostApplyPeerInput(peer, d.d);
  } else if (t === 'want-again') {
    if (matchMode === 'match' && matchState === 'ended') {
      pushFeed(`<b>${escapeHtml(peer.name)}</b> <span class="feed-dim">started a rematch!</span>`, { icon: ICONS.double, isEvent: true, ttl: 3000 });
      hostStartMatch();
    }
  } else if (t === 'leave') {
    hostDropPeer(peerId, 'left');
  }
}
function hostApplyPeerInput(peer, d) {
  const n = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v) : 0);
  let st = peer.input;
  if (!st) {
    st = peer.input = {
      u: false, d: false, l: false, r: false, s: false,
      yaw: 0, pitch: 0, sel: -1,
      lastJ: n(d.j), lastA: n(d.a), lastB: n(d.b),
      jumpBuf: 0, primaryQueued: 0, breakQueued: 0
    };
  }
  st.u = !!d.u; st.d = !!d.d; st.l = !!d.l; st.r = !!d.r; st.s = !!d.s;
  if (typeof d.y === 'number' && isFinite(d.y)) st.yaw = clamp(d.y, -1000, 1000);
  if (typeof d.p === 'number' && isFinite(d.p)) st.pitch = clamp(d.p, -1.52, 1.52);
  if (Number.isInteger(d.sel) && d.sel >= 0 && d.sel < HOTBAR_SLOTS) st.sel = d.sel;
  const j = n(d.j), a = n(d.a), b = n(d.b);
  if (j > st.lastJ) { st.jumpBuf = 0.16; st.lastJ = j; }
  if (a > st.lastA) { st.primaryQueued = Math.min(2, st.primaryQueued + Math.min(3, a - st.lastA)); st.lastA = a; }
  if (b > st.lastB) { st.breakQueued = 1; st.lastB = b; }
}
function hostOpenP2PLobby(msg) {
  netState.mode = 'host'; netState.transport = null; netState.ws = null; netState.lobbyOpen = true;
  netState.roomCode = 'P2P'; netState.peers = new Map(); netState.nextGuestNetId = 2;
  netState.prevDifficulty = null;
  hostShowLobbyUi(true);
  hostUpdateLobbyUi();
  netSetStatus('host-status', 'Peer-to-peer lobby — create an invite code below and send it to a friend.', '');
  netSetStatus('host-net-status', msg || '', 'error');
  const box = $('host-webrtc-box'); if (box) box.open = true;
  sfx.ready();
}
function hostResetSession(statusMsg, isError) {
  const peers = netState.peers ? Array.from(netState.peers.values()) : [];
  netState.peers = new Map();
  for (const p of peers) { try { p.close(); } catch (e) { /* ignore */ } }
  const ws = netState.ws;
  netState.ws = null;
  if (ws) {
    try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; } catch (e) { /* ignore */ }
    try { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'leave' })); } catch (e) { /* ignore */ }
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  for (const o of netState.rtcOffers || []) {
    try { if (o.dc) { o.dc.onclose = null; o.dc.onmessage = null; o.dc.onopen = null; o.dc.close(); } } catch (e) { /* ignore */ }
    try { if (o.pc) { o.pc.onconnectionstatechange = null; o.pc.close(); } } catch (e) { /* ignore */ }
  }
  netState.rtcOffers = [];
  netState.mode = 'solo'; netState.transport = null; netState.lobbyOpen = false; netState.roomCode = null;
  netState.matchActive = false;
  netState.blockAdds = []; netState.blockRemoves = [];
  if (netState.prevDifficulty && DIFFICULTY[netState.prevDifficulty]) save.difficulty = netState.prevDifficulty;
  netState.prevDifficulty = null;
  hostResetLobbyUi();
  if (statusMsg) netSetStatus('host-net-status', statusMsg, isError ? 'error' : '');
  sfx.leave();
}
function hostOpenRoomWs() {
  if (netUi.hostBusy || (netState.mode === 'host' && netState.lobbyOpen)) return;
  netUi.hostBusy = true;
  netSetStatus('host-net-status', 'Connecting to the room server…');
  wsConnect((err, ws) => {
    if (err) {
      netUi.hostBusy = false;
      hostOpenP2PLobby('No room server found at ' + netWsUrl() + ' — switched to peer-to-peer mode. Create an invite code below and send it to a friend. (Run "node server.js" to use 4-letter room codes.)');
      return;
    }
    let settled = false;
    let timer = 0;
    const finishFail = (msg) => {
      if (settled) return;
      settled = true; clearTimeout(timer); netUi.hostBusy = false;
      try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; ws.close(); } catch (e) { /* ignore */ }
      netSetStatus('host-net-status', msg, 'error');
    };
    timer = setTimeout(() => finishFail('The room server did not respond. Try again, or use peer-to-peer below.'), 4500);
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.t === 'created') {
        if (settled) return;
        settled = true; clearTimeout(timer); netUi.hostBusy = false;
        netState.mode = 'host'; netState.transport = 'ws'; netState.ws = ws; netState.lobbyOpen = true;
        netState.roomCode = String(m.code || 'ROOM'); netState.peers = new Map();
        netState.nextGuestNetId = 2; netState.prevDifficulty = null;
        ws.onmessage = (ev2) => hostWsMessage(ev2.data);
        ws.onclose = () => { if (netState.ws !== ws) return; hostResetSession('Lost connection to the room server.', true); };
        ws.onerror = () => {};
        hostShowLobbyUi(true);
        netSetStatus('host-net-status', '');
        hostUpdateLobbyUi();
        sfx.ready();
      } else if (m.t === 'error') {
        finishFail(m.msg || 'Room server error.');
      }
    };
    ws.onclose = () => finishFail('Connection closed before the room opened. Try again, or use peer-to-peer below.');
    ws.onerror = () => {};
    try { ws.send(JSON.stringify({ t: 'create' })); } catch (e) { finishFail('Could not talk to the room server.'); }
  });
}
function hostWsMessage(raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'peer-join') {
    const pid = m.peerId;
    hostRegisterPeer(pid, 'ws', (d) => {
      try {
        if (netState.ws && netState.ws.readyState === 1) netState.ws.send(JSON.stringify({ t: 'relay', to: pid, d }));
      } catch (e) { /* ignore */ }
    }, () => { /* the server closes the socket */ });
  } else if (m.t === 'peer-leave') {
    hostDropPeer(m.peerId, 'left');
  } else if (m.t === 'relay') {
    hostHandleFromPeer(m.from, m.d);
  } else if (m.t === 'error') {
    netSetStatus('host-status', m.msg || 'Room server error.', 'error');
  }
}

/* ------------------------------ client transport -------------------------- */
function clientSend(d) {
  if (netState.mode !== 'client') return false;
  try {
    if (netState.transport === 'ws' && netState.ws && netState.ws.readyState === 1) {
      netState.ws.send(JSON.stringify({ t: 'relay', d }));
      return true;
    }
    if (netState.transport === 'rtc' && netClient.channel && netClient.channel.readyState === 'open') {
      netClient.channel.send(JSON.stringify(d));
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}
function clientResetJoinUi() {
  const lobby = $('join-lobby'); if (lobby) lobby.classList.add('is-hidden');
  const box = document.querySelector('#join-panel .mp-join-box'); if (box) box.classList.remove('is-hidden');
  const players = $('join-lobby-players'); if (players) players.innerHTML = '';
  const flow = $('join-webrtc-flow'); if (flow) flow.classList.add('is-hidden');
  const out = $('join-offer-out'); if (out) out.value = '';
  netSetStatus('join-webrtc-status', '', '');
  const boxD = $('join-webrtc-box'); if (boxD) boxD.open = false;
}
function clientEnterLobby(code, peerId) {
  netState.mode = 'client'; netState.lobbyOpen = true; netState.roomCode = code || 'P2P';
  netState.selfPeerId = peerId === undefined ? null : peerId;
  netClient.selfPeerId = netState.selfPeerId;
  const codeEl = $('join-room-code'); if (codeEl) codeEl.textContent = netState.roomCode;
  const box = document.querySelector('#join-panel .mp-join-box'); if (box) box.classList.add('is-hidden');
  const lobby = $('join-lobby'); if (lobby) lobby.classList.remove('is-hidden');
  const players = $('join-lobby-players'); if (players) players.innerHTML = '';
  netSetStatus('join-lobby-status', 'Connected! Waiting for the host…', 'ok');
  netSetStatus('join-webrtc-status', '', '');
  sfx.join();
  clientSend({ t: 'hello', name: netSafeName(save.name) });
}
function clientHandleLobby(d) {
  netClient.lobby = d;
  if (typeof d.you === 'number') { netClient.selfPeerId = d.you; netState.selfPeerId = d.you; }
  netState.roomCode = d.code || netState.roomCode || 'P2P';
  if (matchMode === 'match') return;
  const codeEl = $('join-room-code'); if (codeEl) codeEl.textContent = netState.roomCode;
  netRenderLobbyPlayers($('join-lobby-players'), d.players || [], { selfPeerId: netClient.selfPeerId, bots: d.bots || 0 });
  const humans = (d.players || []).length;
  const bots = d.bots || 0;
  netSetStatus('join-lobby-status', `Waiting for the host to start… ${humans} human${humans === 1 ? '' : 's'} + ${bots} bot${bots === 1 ? '' : 's'}`, 'ok');
}
function clientHandleApp(d) {
  if (!d || typeof d !== 'object' || netState.mode !== 'client') return;
  switch (d.t) {
    case 'lobby': clientHandleLobby(d); break;
    case 'reject':
      netSetStatus('join-lobby-status', d.reason || 'The host rejected the connection.', 'error');
      onHostLeft(d.reason || 'The host rejected the connection.');
      break;
    case 'start': if (typeof clientHandleStart === 'function') clientHandleStart(d.setup); break;
    case 'snap': if (typeof clientHandleSnap === 'function') clientHandleSnap(d); break;
    case 'ev': clientHandleEvent(d.e); break;
    default:
      if (d.k) clientHandleEvent(d);
      break;
  }
}
function clientWsMessage(raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'relay') clientHandleApp(m.d);
  else if (m.t === 'host-left') onHostLeft('The host closed the room.');
  else if (m.t === 'error') netSetStatus('join-lobby-status', m.msg || 'Room server error.', 'error');
}
function clientTeardown(sendLeave) {
  if (sendLeave && netState.mode === 'client') { try { clientSend({ t: 'leave' }); } catch (e) { /* ignore */ } }
  const ws = netState.ws; netState.ws = null;
  if (ws) {
    try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; } catch (e) { /* ignore */ }
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  const dc = netClient.channel; netClient.channel = null;
  if (dc) {
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; } catch (e) { /* ignore */ }
    try { dc.close(); } catch (e) { /* ignore */ }
  }
  const pc = netClient.rtcPc; netClient.rtcPc = null;
  if (pc) {
    try { pc.onconnectionstatechange = null; pc.ondatachannel = null; pc.close(); } catch (e) { /* ignore */ }
  }
  netState.rtcGuest = null;
  if (netState.mode === 'client') {
    if (netClient.prevDifficulty && DIFFICULTY[netClient.prevDifficulty]) save.difficulty = netClient.prevDifficulty;
  }
  netClient.prevDifficulty = null;
  netState.mode = 'solo'; netState.transport = null; netState.lobbyOpen = false; netState.roomCode = null;
  netState.selfPeerId = null; netState.matchActive = false;
  netClient.selfPeerId = null;
  netClient.matchEnded = true;
  netClient.lastSnap = null; netClient.own = null; netClient.snapMt = null; netClient.snapLc = null;
  netClient.lobby = null;
  if (typeof clearClientProjectiles === 'function') clearClientProjectiles();
}
function onHostLeft(message) {
  if (netState.mode !== 'client') return;
  clientTeardown(false);
  const msg = message || 'The host closed the room.';
  clientResetJoinUi();
  netSetStatus('join-status', msg, 'error');
  netSetStatus('join-lobby-status', msg, 'error');
  if (matchMode === 'match' || matchState !== 'menu') {
    if (typeof goMenu === 'function') goMenu();
  }
  sfx.leave();
}
function joinRoomWs(code) {
  const clean = String(code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (clean.length !== 4) {
    netSetStatus('join-status', 'Type the 4-letter room code first.', 'error');
    sfx.select();
    return;
  }
  if (netUi.joinBusy) return;
  netUi.joinBusy = true;
  netSetStatus('join-status', `Looking for room ${clean}…`);
  wsConnect((err, ws) => {
    if (err) {
      netUi.joinBusy = false;
      netSetStatus('join-status', 'No room server reachable. The host must run "node server.js" — or use the peer-to-peer invite code below.', 'error');
      const box = $('join-webrtc-box'); if (box) box.open = true;
      sfx.leave();
      return;
    }
    let settled = false;
    let timer = 0;
    const fail = (msg) => {
      if (settled) return;
      settled = true; clearTimeout(timer); netUi.joinBusy = false;
      try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; ws.close(); } catch (e) { /* ignore */ }
      netSetStatus('join-status', msg, 'error');
      sfx.leave();
    };
    timer = setTimeout(() => fail('The room server did not answer. Try again.'), 4500);
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.t === 'joined') {
        if (settled) return;
        settled = true; clearTimeout(timer); netUi.joinBusy = false;
        netState.mode = 'client'; netState.transport = 'ws'; netState.ws = ws; netState.lobbyOpen = true;
        netState.roomCode = m.code || clean;
        ws.onmessage = (ev2) => clientWsMessage(ev2.data);
        ws.onclose = () => { if (netState.ws !== ws) return; onHostLeft('Connection to the room was lost.'); };
        ws.onerror = () => {};
        netSetStatus('join-status', '');
        clientEnterLobby(m.code || clean, m.peerId);
      } else if (m.t === 'error') {
        fail(m.msg || 'Could not join that room.');
      }
    };
    ws.onclose = () => fail('Connection closed before joining.');
    ws.onerror = () => {};
    try { ws.send(JSON.stringify({ t: 'join', code: clean })); } catch (e) { fail('Could not send the join request.'); }
  });
}
function clientLeaveRoom(msg) {
  if (netState.mode !== 'client') return;
  if (matchMode === 'match') {
    if (typeof goMenu === 'function') goMenu();   // netOnGoMenu performs the teardown
    netSetStatus('join-status', msg || 'You left the room.', '');
    return;
  }
  clientTeardown(true);
  clientResetJoinUi();
  netSetStatus('join-status', msg || 'You left the room.', '');
  sfx.leave();
}

/* ------------------------------ WebRTC fallback --------------------------- */
function netBytesToB64(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}
function netB64ToBytes(b64) {
  const bin = atob(String(b64 || '').trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function netPackSignal(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = await new Response(stream).arrayBuffer();
      return 'LT1z' + netBytesToB64(new Uint8Array(buf));
    } catch (e) { /* compression unsupported for deflate-raw — use plain */ }
  }
  return 'LT1p' + netBytesToB64(bytes);
}
async function netUnpackSignal(code) {
  const s = String(code || '').trim().replace(/\s+/g, '');
  if (!s) throw new Error('Paste the code first.');
  if (s.startsWith('LT1z')) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack compressed codes — update it or use the room server.');
    const raw = netB64ToBytes(s.slice(4));
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  if (s.startsWith('LT1p')) return JSON.parse(new TextDecoder().decode(netB64ToBytes(s.slice(4))));
  if (s.startsWith('{')) return JSON.parse(s);
  throw new Error('That does not look like a Lucky Towers invite code.');
}
function netWaitIce(pc, ms) {
  return new Promise((resolve) => {
    if (!pc || pc.iceGatheringState === 'complete') { resolve(); return; }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { pc.removeEventListener('icegatheringstatechange', on); } catch (e) { /* ignore */ }
      clearTimeout(timer);
      resolve();
    };
    const on = () => { if (pc.iceGatheringState === 'complete') finish(); };
    try { pc.addEventListener('icegatheringstatechange', on); } catch (e) { /* ignore */ }
    const timer = setTimeout(finish, ms || 2200);
  });
}
function netRandomTag() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  try {
    const a = new Uint8Array(8);
    crypto.getRandomValues(a);
    for (let i = 0; i < 8; i++) s += chars[a[i] % chars.length];
    return s;
  } catch (e) {
    for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }
}
function wireHostRtcEntry(entry) {
  const pc = entry.pc, dc = entry.dc;
  dc.onopen = () => onHostRtcOpen(entry);
  dc.onmessage = (ev) => {
    if (entry.peerId === null) return;
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    hostHandleFromPeer(entry.peerId, m);
  };
  dc.onclose = () => { if (entry.peerId !== null) hostDropPeer(entry.peerId, 'left'); };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if ((st === 'failed' || st === 'closed') && entry.peerId !== null) hostDropPeer(entry.peerId, 'left');
  };
}
function onHostRtcOpen(entry) {
  if (entry.peerId !== null) return;
  const seq = ++netState.rtcHostSeq;
  const peerId = 1000 + seq;
  entry.peerId = peerId;
  entry.connected = true;
  const pc = entry.pc, dc = entry.dc;
  hostRegisterPeer(peerId, 'rtc', (d) => {
    try { if (dc.readyState === 'open') dc.send(JSON.stringify(d)); } catch (e) { /* ignore */ }
  }, () => {
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; dc.close(); } catch (e) { /* ignore */ }
    try { pc.onconnectionstatechange = null; pc.close(); } catch (e) { /* ignore */ }
  }, { rtcEntry: entry });
  hostBroadcastLobby();
  hostUpdateLobbyUi();
  netSetStatus('host-webrtc-status', 'Player connected over peer-to-peer! They will appear in the lobby once they say hi.', 'ok');
  const ans = $('host-answer-in'); if (ans) ans.value = '';
  sfx.join();
}
async function hostCreateOffer() {
  if (netUi.hostOfferBusy) return;
  if (netState.mode !== 'host' || !netState.lobbyOpen) hostOpenP2PLobby('');
  if (typeof RTCPeerConnection === 'undefined') {
    netSetStatus('host-webrtc-status', 'This browser does not support WebRTC peer-to-peer connections.', 'error');
    return;
  }
  if (netState.peers.size >= 7) {
    netSetStatus('host-webrtc-status', 'The room is full (8 players max).', 'error');
    return;
  }
  netUi.hostOfferBusy = true;
  const btn = $('host-webrtc-btn'); if (btn) btn.disabled = true;
  netSetStatus('host-webrtc-status', 'Gathering network info…');
  const flow = $('host-webrtc-flow'); if (flow) flow.classList.remove('is-hidden');
  const out = $('host-offer-out'); if (out) out.value = '';
  try {
    const pc = new RTCPeerConnection(NET_RTC_ICE);
    const tag = netRandomTag();
    const entry = { pc, dc: null, tag, peerId: null, connected: false, answerApplied: false };
    netState.rtcOffers.push(entry);
    const dc = pc.createDataChannel('lucky', { ordered: true });
    entry.dc = dc;
    wireHostRtcEntry(entry);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await netWaitIce(pc, 2200);
    const sdp = pc.localDescription ? pc.localDescription.sdp : offer.sdp;
    const code = await netPackSignal({ v: 1, t: 'offer', tag, sdp });
    if (out) out.value = code;
    netSetStatus('host-webrtc-status', 'Invite ready! Send it to your friend. When they reply with a code, paste it below and press Connect player.', 'ok');
  } catch (err) {
    netSetStatus('host-webrtc-status', 'Could not create an invite: ' + ((err && err.message) || 'WebRTC unavailable.'), 'error');
  }
  netUi.hostOfferBusy = false;
  if (btn) btn.disabled = false;
}
async function hostAcceptAnswer() {
  if (netUi.hostOfferBusy) return;
  const inp = $('host-answer-in');
  const raw = inp ? inp.value : '';
  if (!String(raw || '').trim()) {
    netSetStatus('host-webrtc-status', 'Paste your friend\'s reply code first.', 'error');
    return;
  }
  netUi.hostOfferBusy = true;
  netSetStatus('host-webrtc-status', 'Checking the reply code…');
  try {
    const payload = await netUnpackSignal(raw);
    if (!payload || payload.t !== 'answer' || !payload.sdp) throw new Error('That code is not a reply code — paste the code your friend sent back.');
    if (netState.mode !== 'host' || !netState.lobbyOpen) throw new Error('Open a room first, then create an invite code.');
    let pool = netState.rtcOffers.filter((o) => !o.connected && o.peerId === null);
    if (payload.tag) pool = pool.filter((o) => o.tag === payload.tag);
    const entry = pool.length ? pool[pool.length - 1] : null;
    if (!entry) throw new Error('That reply does not match a pending invite. Press "Create invite code" again and send the fresh code.');
    await entry.pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
    entry.answerApplied = true;
    if (entry.dc && entry.dc.readyState === 'open') onHostRtcOpen(entry);
    netSetStatus('host-webrtc-status', 'Reply accepted — finishing the handshake…', 'ok');
    if (inp) inp.value = '';
  } catch (err) {
    netSetStatus('host-webrtc-status', 'Could not connect: ' + ((err && err.message) || 'invalid reply code.'), 'error');
  }
  netUi.hostOfferBusy = false;
}
function closePendingGuestRtc() {
  const g = netState.rtcGuest;
  if (g && g.pc) {
    try { g.pc.ondatachannel = null; g.pc.onconnectionstatechange = null; g.pc.close(); } catch (e) { /* ignore */ }
  }
  netState.rtcGuest = null;
  const dc = netClient.channel;
  if (dc && dc.readyState !== 'open') {
    netClient.channel = null;
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; dc.close(); } catch (e) { /* ignore */ }
  }
  if (netState.mode !== 'client') {
    const pc = netClient.rtcPc;
    netClient.rtcPc = null;
    if (pc) { try { pc.close(); } catch (e) { /* ignore */ } }
  }
}
function attachGuestChannel(dc) {
  if (netClient.channel === dc) return;
  netClient.channel = dc;
  dc.onopen = () => guestRtcOpen(dc);
  dc.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } clientHandleApp(m); };
  dc.onclose = () => {
    if (netState.mode === 'client' && netState.transport === 'rtc' && netClient.channel === dc) onHostLeft('The host closed the room.');
  };
  if (dc.readyState === 'open') guestRtcOpen(dc);
}
function guestRtcOpen(dc) {
  if (netState.mode === 'client') return;
  netState.mode = 'client'; netState.transport = 'rtc'; netState.ws = null; netState.lobbyOpen = true;
  netState.roomCode = 'P2P';
  const g = netState.rtcGuest;
  if (g && g.pc) { netClient.rtcPc = g.pc; g.pc.onconnectionstatechange = () => {}; }
  netState.rtcGuest = null;
  clientEnterLobby('P2P', null);
}
async function guestMakeAnswer() {
  if (netUi.guestAnswerBusy) return;
  if (netState.mode === 'client') {
    netSetStatus('join-webrtc-status', 'You are already connected to a room. Leave it first.', 'error');
    return;
  }
  if (typeof RTCPeerConnection === 'undefined') {
    netSetStatus('join-webrtc-status', 'This browser does not support WebRTC peer-to-peer connections.', 'error');
    return;
  }
  const inp = $('join-offer-in');
  const raw = inp ? inp.value : '';
  if (!String(raw || '').trim()) {
    netSetStatus('join-webrtc-status', 'Paste the host\'s invite code first.', 'error');
    return;
  }
  netUi.guestAnswerBusy = true;
  const btn = $('join-offer-make'); if (btn) btn.disabled = true;
  netSetStatus('join-webrtc-status', 'Reading invite and gathering network info…');
  try {
    const payload = await netUnpackSignal(raw);
    if (!payload || payload.t !== 'offer' || !payload.sdp) throw new Error('That code is not a host invite — paste the invite code the host sent you.');
    closePendingGuestRtc();
    const pc = new RTCPeerConnection(NET_RTC_ICE);
    netState.rtcGuest = { pc, tag: payload.tag || '' };
    netClient.rtcPc = pc;
    pc.ondatachannel = (ev) => {
      if (!ev || !ev.channel) return;
      if (netClient.channel && netClient.channel !== ev.channel) return;
      attachGuestChannel(ev.channel);
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if ((st === 'failed' || st === 'closed') && netState.mode === 'client' && netState.transport === 'rtc') {
        onHostLeft('The peer-to-peer connection closed.');
      }
    };
    await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await netWaitIce(pc, 2200);
    const sdp = pc.localDescription ? pc.localDescription.sdp : ans.sdp;
    const reply = await netPackSignal({ v: 1, t: 'answer', tag: payload.tag || '', sdp });
    const out = $('join-offer-out'); if (out) out.value = reply;
    const flow = $('join-webrtc-flow'); if (flow) flow.classList.remove('is-hidden');
    netSetStatus('join-webrtc-status', 'Reply code ready! Send it back to the host. You\'ll join automatically once they connect.', 'ok');
  } catch (err) {
    closePendingGuestRtc();
    netSetStatus('join-webrtc-status', 'Could not read that invite: ' + ((err && err.message) || 'invalid code.'), 'error');
  }
  netUi.guestAnswerBusy = false;
  if (btn) btn.disabled = false;
}

/* ------------------------------ host: match start ------------------------- */
function hostBuildRoster() {
  const roster = [];
  roster.push({ name: netSafeName(save.name || 'You'), netId: 1, kind: 'local', palette: PLAYER_PALETTE });
  const guests = hostGreetedGuests();
  const styleDeck = shuffle(BOT_STYLE_DECK);
  const namePool = shuffle(BOT_NAMES);
  let gi = 0;
  for (const p of guests) {
    roster.push({
      name: p.name, netId: p.netId, kind: 'human', peerId: p.peerId,
      palette: BOT_PALETTES[(gi + 1) % BOT_PALETTES.length], styleId: null
    });
    gi++;
  }
  const bots = hostEffectiveBots();
  for (let b = 0; b < bots; b++) {
    roster.push({
      name: namePool[(b + gi * 2) % namePool.length], netId: 100 + b, kind: 'bot',
      palette: BOT_PALETTES[(gi + 2 + b) % BOT_PALETTES.length], styleId: styleDeck[b % styleDeck.length]
    });
  }
  return roster;
}
function hostStartMatch() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  if (matchMode === 'match' && (matchState === 'countdown' || matchState === 'playing')) return;
  let guests = hostGreetedGuests();
  if (guests.length === 0 && (save.host.bots | 0) === 0) {
    save.host.bots = 2;
    persistSetting('hbots', 2);
    syncHostPrefsUi();
    hostUpdateLobbyUi();
    netSetStatus('host-status', 'Added 2 bots so there is someone to fight!', '');
  }
  const roster = hostBuildRoster();
  const themeId = save.host.map;
  const difficulty = save.host.difficulty;
  netState.prevDifficulty = save.difficulty;
  save.difficulty = difficulty;
  netState.matchActive = true;
  netState.blockAdds = []; netState.blockRemoves = [];
  for (const p of guests) {
    p.input = null; p.breakCd = 0;
    const setup = {
      themeId, difficulty,
      roster: roster.map((r) => ({
        name: r.name, netId: r.netId, kind: r.kind === 'local' ? 'human' : r.kind,
        peerId: r.peerId || null, palette: r.palette, styleId: r.styleId || null
      })),
      youNetId: p.netId
    };
    try { p.send({ t: 'start', setup }); } catch (e) { /* ignore */ }
  }
  const hostRoster = roster.map((r) => Object.assign({}, r));
  startMatch({ themeId, roster: hostRoster, bots: hostRoster.filter((r) => r.kind === 'bot').length, difficulty });
}
function clientHandleStart(setup) {
  if (netState.mode !== 'client') return;
  if (!setup || !Array.isArray(setup.roster) || !setup.roster.length) return;
  const c = netClient;
  c.youNetId = setup.youNetId || 0;
  if (!c.prevDifficulty) c.prevDifficulty = save.difficulty;
  if (DIFFICULTY[setup.difficulty]) save.difficulty = setup.difficulty;
  c.matchEnded = false;
  c.deathHandled = false; c.endHandled = false; c.phase = 'countdown';
  c.lastSnap = null; c.own = null; c.snapMt = null; c.snapLc = null; c.snapCd = null;
  c.snapSeq = 0; c.snapAt = 0;
  c.banner = { sig: '', state: null };
  c.chestPresent = false;
  c.inputAcc = 0; c.lastInputSig = ''; c.lastInputAt = 0;
  c.pendingJ = 0; c.pendingA = 0; c.pendingB = 0;
  netState.matchActive = true;
  const roster = setup.roster.map((r) => {
    const base = { name: r.name, netId: r.netId, peerId: r.peerId || null, palette: r.palette };
    if (r.netId === c.youNetId) return Object.assign(base, { kind: 'local', palette: PLAYER_PALETTE });
    return Object.assign(base, { kind: r.kind, visual: true });
  });
  const botCount = roster.filter((r) => r.kind === 'bot').length;
  startMatch({ themeId: setup.themeId, roster, bots: botCount, difficulty: setup.difficulty });
}

/* ------------------------------ host: remote humans ----------------------- */
const _netEye = new THREE.Vector3();
const _netDir = new THREE.Vector3();
function updateRemoteHumans(dt) {
  if (netState.mode !== 'host') return;
  for (const e of entities) {
    if (!e.alive || e.attract || !e.isRemoteHuman) continue;
    const peer = netState.peers.get(e.peerId);
    if (peer && peer.breakCd > 0) peer.breakCd = Math.max(0, peer.breakCd - dt);
    const st = peer && peer.input;
    if (!st) { e.wishX = 0; e.wishZ = 0; continue; }
    e.yaw = st.yaw;
    e.pitch = st.pitch;
    if (st.sel >= 0 && st.sel < HOTBAR_SLOTS && st.sel !== e.selected) selectSlot(e, st.sel, { force: true });
    if (st.jumpBuf > 0) {
      st.jumpBuf = Math.max(0, st.jumpBuf - dt);
      if (e.onGround) { e.jumpQueued = true; st.jumpBuf = 0; }
    }
    let f = (st.u ? 1 : 0) - (st.d ? 1 : 0);
    let s = (st.r ? 1 : 0) - (st.l ? 1 : 0);
    if (f !== 0 && s !== 0) { f *= 0.70710678; s *= 0.70710678; }
    const yaw = e.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const wantSprint = st.s && f > 0.1 && !(e.effects.slow > 0);
    let speed = wantSprint ? theme.sprintSpeed : theme.walkSpeed;
    if (e.effects.speed > 0) speed *= 1.35;
    if (e.effects.slow > 0) speed *= 0.58;
    e.wishX = (f * fx + s * rx) * speed;
    e.wishZ = (f * fz + s * rz) * speed;
    if (st.primaryQueued > 0) {
      st.primaryQueued = Math.max(0, st.primaryQueued - 1);
      e.attackAnim = 1;
      if (e.remote && !e.remote.dead) {
        detonateRemoteProjectile(e.remote, e);
        e.model.swing = 1;
      } else {
        useSelectedItem(e, {});
      }
      if (!e.alive) continue;
    }
    if (st.breakQueued > 0) {
      st.breakQueued = 0;
      if (!peer || peer.breakCd <= 0) {
        if (peer) peer.breakCd = 0.18;
        const eye = entityEye(e, _netEye);
        const dir = getLookDir(e, _netDir);
        const hit = raycastBlocks(eye, dir, REACH);
        if (hit && hit.rec && hit.rec.kind !== 'chestPlatform') {
          world.removeBlock(hit.x, hit.y, hit.z);
          spawnBlockSparks(hit.x, hit.y, hit.z, hit.rec.type, 8);
          sfx.breakBlock();
        }
      }
    }
  }
}

/* ------------------------------ client: input out ------------------------- */
function netClientBuildInput() {
  const k = input.keys || {};
  const p = player;
  return {
    u: !!(k.KeyW || k.ArrowUp),
    d: !!(k.KeyS || k.ArrowDown),
    l: !!(k.KeyA || k.ArrowLeft),
    r: !!(k.KeyD || k.ArrowRight),
    s: !!(k.ShiftLeft || k.ShiftRight),
    j: netClient.pendingJ,
    y: +camYaw.toFixed(3),
    p: +camPitch.toFixed(3),
    sel: p ? p.selected : 0,
    a: netClient.pendingA,
    b: netClient.pendingB
  };
}
function netSendInput(force) {
  if (netState.mode !== 'client' || !netState.matchActive) return;
  if (matchMode !== 'match' || !player) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  const d = netClientBuildInput();
  const sig = `${d.u ? 1 : 0}${d.d ? 1 : 0}${d.l ? 1 : 0}${d.r ? 1 : 0}${d.s ? 1 : 0}|${d.j}|${d.y}|${d.p}|${d.sel}|${d.a}|${d.b}`;
  const now = performance.now();
  if (!force && sig === netClient.lastInputSig && now - netClient.lastInputAt < 250) return;
  netClient.lastInputSig = sig;
  netClient.lastInputAt = now;
  clientSend({ t: 'input', d });
}
function netClientJumpPressed() {
  netClient.pendingJ++;
  netSendInput(true);
}
function netClientPrimaryAction() {
  netClient.pendingA++;
  if (player) {
    player.yaw = camYaw; player.pitch = camPitch;
    if (vmState) vmState.swing = Math.max(vmState.swing || 0, 0.6);
  }
  netSendInput(true);
}
function netClientBreakRequest() {
  // local prediction of the break feedback — the block itself disappears with the host snapshot
  if (player && player.alive) {
    const eye = entityEye(player, _netEye);
    const dir = getLookDir(player, _netDir);
    const hit = raycastBlocks(eye, dir, REACH);
    if (hit && hit.rec && hit.rec.kind !== 'chestPlatform') {
      sparks.burst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 12, BREAK_COLORS[hit.rec.type] || BREAK_COLORS.stone, 3.4, { gravity: 11, life: 0.5, radius: 0.4 });
      flashCrosshair('is-break', 170);
      player.model.swing = 1;
      player.attackAnim = 1;
      cameraShake = Math.max(cameraShake, 0.04);
    }
  }
  netClient.pendingB++;
  netSendInput(true);
  return true;
}
function netClientSelChanged() {
  netSendInput(true);
}

/* ------------------------------ client: simulation ------------------------ */
function netReconcileLocal(p, own, dt) {
  if (!own || !own.alive) return;
  // the snapshot describes where the host had us a little while ago — roll it forward
  // with the host velocity so smooth movement doesn't rubber-band behind the server
  const age = clamp((performance.now() - (netClient.snapAt || performance.now())) / 1000, 0, 0.22);
  const ex = own.x + own.vx * age, ez = own.z + own.vz * age;
  const ey = own.y + own.vy * age * (own.onGround ? 0 : 1);
  const dx = ex - p.x, dy = ey - p.y, dz = ez - p.z;
  const err = Math.hypot(dx, dz);
  if (err > 2.5 || Math.abs(dy) > 2.5) {
    // only teleport when we are really out of sync (or the host says we're grounded far away)
    const rawErr = Math.hypot(own.x - p.x, own.z - p.z);
    if (rawErr > 1.4 || err > 2.5 || Math.abs(own.y - p.y) > 2.5) {
      p.x = ex; p.y = own.y; p.z = ez;
      p.vx = own.vx; p.vy = own.vy; p.vz = own.vz;
      p.onGround = own.onGround;
      return;
    }
  }
  if (err > 0.004) {
    const k = Math.min(1, dt * (err > 0.7 ? 18 : 7));
    p.x += dx * k; p.z += dz * k;
  }
  if (Math.abs(dy) > 0.004) p.y += dy * Math.min(1, dt * (own.onGround ? 14 : 8));
  // adopt host velocity when it clearly differs (knockback, updraft, dash, launches)
  const dv = Math.hypot(own.vx - p.vx, own.vy - p.vy, own.vz - p.vz);
  const hostSpeed = Math.hypot(own.vx, own.vy, own.vz);
  if (dv > 5.5 || hostSpeed > 7.5) {
    p.vx = lerp(p.vx, own.vx, 0.5);
    p.vy = lerp(p.vy, own.vy, 0.5);
    p.vz = lerp(p.vz, own.vz, 0.5);
  }
  if (own.onGround && !p.onGround && Math.abs(own.y - p.y) < 0.08) { p.onGround = true; p.y = own.y; }
}
function simulateClientNet(dt) {
  matchTime += dt;
  lootClock += dt;
  const interval = doubleLootActive ? 1.5 : 3.0;
  if (lootClock > interval + 0.3) lootClock -= interval;
  const c = netClient;
  if (c.snapMt !== null && c.snapMt !== undefined) {
    const dmt = c.snapMt - matchTime;
    if (Math.abs(dmt) > 0.5) matchTime = c.snapMt;
    else matchTime += dmt * Math.min(1, dt * 2.5);
  }
  if (c.snapLc !== null && c.snapLc !== undefined) {
    const dlc = c.snapLc - lootClock;
    if (Math.abs(dlc) > 0.45) lootClock = c.snapLc;
    else lootClock += dlc * Math.min(1, dt * 3);
  }
  updateClientBannerTimer();
  const p = player;
  if (!p) return;
  // local timers only — the host resolves poison, regen, hazards and damage
  if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - dt * 4.5);
  if (p.knockTimer > 0) p.knockTimer = Math.max(0, p.knockTimer - dt);
  if (!p.alive || matchState !== 'playing') return;
  updatePlayerControl(dt);
  stepEntityPhysics(p, dt, { noHazards: true });
  if (c.own) netReconcileLocal(p, c.own, dt);
}
function updateCountdownClient(dt) {
  const c = netClient;
  if (c.phase === 'playing') { clientGoNet(); return; }
  const hostCd = (typeof c.snapCd === 'number') ? c.snapCd : null;
  if (hostCd !== null) {
    if (Math.abs(hostCd - countdownT) > 0.25) countdownT = hostCd;
    else countdownT += (hostCd - countdownT) * Math.min(1, dt * 12);
  }
  countdownT -= dt;
  const cd = $('countdown');
  const numEl = $('countdown-num');
  if (!cd || !numEl) return;
  if (countdownT > 0) {
    const n = Math.max(1, Math.ceil(countdownT));
    if (n !== countdownShown) {
      countdownShown = n;
      numEl.textContent = String(n);
      numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';
      sfx.countdown(false);
    }
    return;
  }
  // our local timer ran out — wait for the host's clock if it is still ticking
  if (hostCd === null || hostCd <= 0.06) { clientGoNet(); return; }
  numEl.textContent = '1';
}
function clientGoNet() {
  if (matchState !== 'countdown') return;
  countdownT = 0;
  countdownShown = 0;
  const cd = $('countdown');
  const numEl = $('countdown-num');
  if (cd && numEl) {
    const k = cd.querySelector('.countdown-kicker');
    if (k) k.textContent = 'GLASS SHATTERED';
    numEl.textContent = 'GO!';
    numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';
    cd.classList.add('is-go');
  }
  sfx.countdown(true);
  sfx.alarm();
  shatterCages();
  matchState = 'playing';
  matchTime = 0;
  lootClock = 0.35;
  goHideTimer = 0.72;
  flashWhite = Math.max(flashWhite, 0.26);
  cameraShake = Math.max(cameraShake, 0.22);
  lastTime = performance.now();
  netSendInput(true);
}

/* ------------------------------ host: snapshots --------------------------- */
const NET_EFF_KEYS = ['speed', 'jump', 'regen', 'chaos', 'slow', 'weak', 'poison'];
function netSerializeEntities() {
  const out = [];
  for (const e of entities) {
    if (e.attract) continue;
    const eff = NET_EFF_KEYS.map((k) => +(((e.effects && e.effects[k]) || 0).toFixed(1)));
    const inv = e.hotbar.map((s) => (s ? [s.id, s.count] : null));
    out.push([
      e.netId || 0, +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2),
      +e.vx.toFixed(2), +e.vy.toFixed(2), +e.vz.toFixed(2),
      +e.yaw.toFixed(3), +e.pitch.toFixed(3),
      +e.hp.toFixed(2), e.armor | 0, e.alive ? 1 : 0, e.onGround ? 1 : 0, e.kills | 0,
      inv, e.selected | 0, eff, e.loot | 0, e.blocksPlaced | 0
    ]);
  }
  return out;
}
function hostBuildSnapshot() {
  const proj = [];
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    proj.push([
      p.netId || 0, p.type, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2),
      +p.vx.toFixed(1), +p.vy.toFixed(1), +p.vz.toFixed(1), +p.gravity.toFixed(1),
      +p.age.toFixed(1), +(p.fuse || 0).toFixed(1), +(p.spin || 0).toFixed(1),
      p.owner ? (p.owner.netId || 0) : 0
    ]);
  }
  const b = (activeEvent && eventState && eventState.banner) ? eventState.banner : null;
  const ev = b ? {
    type: activeEvent, t: b.title, s: b.sub, tone: b.tone || '', ico: b.icon || '',
    d: b.duration || 0, end: eventState.endAt || 0
  } : null;
  const snap = {
    t: 'snap',
    mt: +matchTime.toFixed(2),
    lc: +lootClock.toFixed(2),
    ph: matchState,
    cd: +countdownT.toFixed(2),
    lv: +lavaY.toFixed(2),
    ev,
    dl: doubleLootActive ? 1 : 0,
    jb: jumpBoostActive ? 1 : 0,
    ch: chestState ? { x: +chestState.x.toFixed(2), z: +chestState.z.toFixed(2), opened: !!chestState.opened } : null,
    ents: netSerializeEntities(),
    proj
  };
  if (netState.blockAdds.length || netState.blockRemoves.length) {
    snap.blk = { a: netState.blockAdds, r: netState.blockRemoves };
    netState.blockAdds = [];
    netState.blockRemoves = [];
  }
  return snap;
}
function hostFlushSnapshot(finalWinner) {
  const snap = hostBuildSnapshot();
  if (finalWinner !== undefined) {
    snap.ph = 'ended';
    snap.w = (finalWinner && finalWinner.netId) ? finalWinner.netId : 0;
  }
  hostBroadcast(snap);
  return snap;
}

/* ------------------------------ client: snapshots ------------------------- */
function clearClientProjectiles() {
  const proj = netClient.proj;
  if (proj) {
    for (const p of proj.values()) {
      if (p.mesh) {
        if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
        p.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
      }
    }
    proj.clear();
  }
  if (netClient.remote) netClient.remote.clear();
}
function clientSyncInventory(p, inv, snapSel) {
  let changed = false;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const cur = p.hotbar[i];
    const raw = inv && inv[i];
    const nw = raw ? { id: raw[0], count: raw[1] } : null;
    const diff = (!cur && nw) || (cur && !nw) || (cur && nw && (cur.id !== nw.id || cur.count !== nw.count));
    if (!diff) continue;
    if (nw && (!cur || cur.id !== nw.id || nw.count > cur.count)) slotPopUntil[i] = performance.now() + 360;
    p.hotbar[i] = nw;
    changed = true;
  }
  if (!p.hotbar[p.selected]) {
    if (Number.isInteger(snapSel) && snapSel >= 0 && snapSel < HOTBAR_SLOTS && p.hotbar[snapSel]) {
      p.selected = snapSel;
      changed = true;
    } else {
      const first = p.hotbar.findIndex(Boolean);
      const pick = first >= 0 ? first : 0;
      if (pick !== p.selected) { p.selected = pick; changed = true; }
    }
  }
  if (changed) {
    hotbarDirty = true; itemDirty = true;
    const sel = p.hotbar[p.selected];
    const want = sel ? sel.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
  }
}
function clientApplyBlocks(blk) {
  if (!blk || !world) return;
  if (blk.r) {
    for (const r of blk.r) {
      const rec = world.get(r[0], r[1], r[2]);
      if (rec && !rec.base) world.removeBlock(r[0], r[1], r[2]);
    }
  }
  if (blk.a) {
    for (const a of blk.a) {
      if (world.has(a[0], a[1], a[2])) continue;
      world.addBlock(a[0], a[1], a[2], a[3], { kind: a[4] || 'placed' });
    }
  }
}
function clientApplyChest(ch) {
  const c = netClient;
  if (ch) {
    if (!c.chestPresent) {
      spawnChestVisual(ch.x, ch.z);
      chestState = { x: ch.x, z: ch.z, cells: [], opened: !!ch.opened, claimer: null, born: worldTime };
      c.chestPresent = true;
    }
    if (chestState) {
      chestState.x = ch.x; chestState.z = ch.z; chestState.opened = !!ch.opened;
    }
  } else if (c.chestPresent) {
    removeChest(true);
    c.chestPresent = false;
  }
}
function clientApplyEventBanner(ev) {
  const c = netClient;
  const sig = ev ? `${ev.type}|${ev.t}|${ev.end}` : '';
  if (sig === c.banner.sig) return;
  c.banner.sig = sig;
  if (!ev) {
    activeEvent = null; eventState = null;
    lavaRiseActive = false;
    hideEventBanner();
    return;
  }
  activeEvent = ev.type;
  eventState = { type: ev.type, startedAt: matchTime, endAt: ev.end, duration: ev.d || 0, banner: { type: ev.type, title: ev.t, sub: ev.s, tone: ev.tone || '', icon: ev.ico || '', duration: ev.d || 0 } };
  if (ev.type === 'lava') lavaRiseActive = true;
  const remain = Math.max(0.5, ev.end - matchTime);
  showEventBanner(ev.type, ev.t, ev.s, ev.tone || '', ev.ico || '', remain);
}
function clientEndEventLight() {
  const type = activeEvent;
  if (!type) return;
  if (type === 'double') { doubleLootActive = false; if (lootClock > 1.5) lootClock = 1.5; }
  else if (type === 'jump') jumpBoostActive = false;
  else if (type === 'lava') lavaRiseActive = false;
  else if (type === 'chest') { if (netClient.chestPresent) { removeChest(true); netClient.chestPresent = false; } }
  activeEvent = null; eventState = null;
  hideEventBanner();
  netClient.banner.sig = '';
}
function updateClientBannerTimer() {
  if (matchState !== 'playing' || !activeEvent || !eventState) return;
  if (matchTime >= eventState.endAt) {
    clientEndEventLight();
    return;
  }
  const timerEl = $('event-banner-timer');
  if (timerEl) timerEl.textContent = Math.ceil(eventState.endAt - matchTime) + 's';
}
function clientSyncProjectiles(list, dt) {
  const c = netClient;
  const seen = new Set();
  if (Array.isArray(list)) {
    for (const row of list) {
      const netId = row[0];
      if (!netId) continue;
      seen.add(netId);
      let p = c.proj.get(netId);
      if (!p) {
        const mesh = projectileMesh(row[1]);
        scene.add(mesh);
        p = { netId, type: row[1], mesh, x: row[2], y: row[3], z: row[4], vx: 0, vy: 0, vz: 0, gravity: row[8] || 9, age: row[9] || 0, fuse: row[10] || 0, spin: row[11] || 0, tx: row[2], ty: row[3], tz: row[4], gx: 0, gy: 0, gz: 0, since: 0 };
        p.vx = row[5]; p.vy = row[6]; p.vz = row[7];
        mesh.position.set(p.x, p.y, p.z);
        c.proj.set(netId, p);
      } else {
        p.type = row[1];
        p.vx = row[5]; p.vy = row[6]; p.vz = row[7];
        p.gravity = row[8] || 9; p.age = row[9] || 0; p.fuse = row[10] || 0; p.spin = row[11] || 0;
        const jump = Math.hypot(row[2] - p.x, row[3] - p.y, row[4] - p.z);
        if (jump > 3.5) { p.x = row[2]; p.y = row[3]; p.z = row[4]; }
        p.tx = row[2]; p.ty = row[3]; p.tz = row[4];
        p.since = 0;
      }
    }
  }
  for (const [id, p] of Array.from(c.proj.entries())) {
    if (seen.has(id)) continue;
    if (p.mesh) {
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
      p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    c.proj.delete(id);
  }
}
function clientInterpolateProjectiles(dt) {
  const c = netClient;
  for (const p of c.proj.values()) {
    p.age += dt; p.since += dt;
    p.vy -= p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const t = p.since;
    const ex = p.tx + p.vx * t;
    const ey = p.ty + p.vy * t - 0.5 * p.gravity * t * t;
    const ez = p.tz + p.vz * t;
    const k = Math.min(1, dt * 10);
    p.x += (ex - p.x) * k; p.y += (ey - p.y) * k; p.z += (ez - p.z) * k;
    p.mesh.position.set(p.x, p.y, p.z);
    if (p.type === 'arrow') p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    else if (p.type === 'bomb') {
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.z += p.spin * 0.6 * dt;
      const spark = p.mesh.children[p.mesh.children.length - 1];
      if (spark) spark.scale.setScalar(0.85 + 0.35 * Math.sin(worldTime * 26 + p.age * 9));
    } else if (p.type === 'steal') {
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.rotation.x += p.spin * 0.5 * dt;
    } else if (p.type === 'remote') {
      p.mesh.rotation.y += 1.4 * dt;
      p.mesh.rotation.x += 0.5 * dt;
    }
  }
}
function clientInterpolateRemotes(dt) {
  const c = netClient;
  for (const e of entities) {
    if (e.isPlayer) continue;
    const t = c.remote.get(e.netId);
    if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
    if (!t || !e.remoteVisual) continue;
    const dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z;
    if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || Math.abs(dy) > 5) {
      e.x = t.x; e.y = t.y; e.z = t.z;
    } else {
      const k = Math.min(1, dt * 17);
      e.x += dx * k; e.z += dz * k;
      e.y += dy * Math.min(1, dt * 20);
    }
    let dyaw = t.yaw - e.yaw;
    while (dyaw > Math.PI) dyaw -= TAU;
    while (dyaw < -Math.PI) dyaw += TAU;
    e.yaw += dyaw * Math.min(1, dt * 18);
    e.pitch = t.pitch;
  }
}
function clientHandleSnap(snap) {
  if (netState.mode !== 'client' || !snap || snap.t !== 'snap') return;
  const c = netClient;
  c.lastSnap = snap;
  c.snapSeq++;
  c.snapAt = performance.now();
  if (typeof snap.mt === 'number') c.snapMt = snap.mt;
  if (typeof snap.lc === 'number') c.snapLc = snap.lc;
  if (typeof snap.cd === 'number') c.snapCd = snap.cd;
  if (snap.ph) c.phase = snap.ph;
  if (matchMode !== 'match') return;

  if (snap.blk) clientApplyBlocks(snap.blk);
  clientApplyChest(snap.ch || null);
  doubleLootActive = !!snap.dl;
  jumpBoostActive = !!snap.jb;
  if (typeof snap.lv === 'number') lavaY = snap.lv;
  if (matchState === 'playing' || matchState === 'countdown') clientApplyEventBanner(snap.ev || null);

  // projectiles (visual extrapolation)
  clientSyncProjectiles(snap.proj || [], 0);

  const rows = snap.ents || [];
  const effK = NET_EFF_KEYS;
  for (const row of rows) {
    const netId = row[0];
    if (!netId) continue;
    if (netId === c.youNetId && player) {
      const p = player;
      c.own = { x: row[1], y: row[2], z: row[3], vx: row[4], vy: row[5], vz: row[6], hp: row[9], armor: row[10], alive: !!row[11], onGround: !!row[12], kills: row[13] };
      p.hp = row[9]; p.armor = row[10] | 0; p.kills = row[13] | 0;
      p.loot = row[17] | 0; p.blocksPlaced = row[18] | 0;
      if (Array.isArray(row[16])) {
        for (let i = 0; i < effK.length; i++) p.effects[effK[i]] = row[16][i] || 0;
      }
      clientSyncInventory(p, row[14], row[15]);
      if (!row[11] && p.alive && matchState === 'playing' && !c.deathHandled) {
        let aliveN = 0;
        for (const r2 of rows) if (r2[0] !== netId && r2[11]) aliveN++;
        clientOnOwnDeath({ k: 'death', place: aliveN + 1, killer: 0, cause: 'hit' });
      }
      continue;
    }
    if (netId === c.youNetId) continue;
    let e = null;
    for (const ent of entities) if (ent.netId === netId && !ent.isPlayer) { e = ent; break; }
    if (!e) continue;
    if (row[11]) {
      if (!e.alive) { e.alive = true; e.hurtFlash = 0.2; }
      c.remote.set(netId, { x: row[1], y: row[2], z: row[3], yaw: row[7], pitch: row[8] });
      e.vx = row[4]; e.vz = row[6];
      e.onGround = !!row[12];
      const newHp = row[9];
      if (e._netHp !== undefined && newHp < e._netHp - 0.05) e.hurtFlash = 0.22;
      e._netHp = newHp;
      e.hp = newHp; e.armor = row[10] | 0; e.kills = row[13] | 0;
      e.loot = row[17] | 0; e.blocksPlaced = row[18] | 0;
      if (e.selected !== row[15] || e.remoteVisual) {
        e.selected = row[15] | 0;
        e.hotbar = Array.isArray(row[14]) ? row[14].map((s) => (s ? { id: s[0], count: s[1] } : null)) : e.hotbar;
      }
      if (Array.isArray(row[16])) {
        for (let i = 0; i < effK.length; i++) e.effects[effK[i]] = row[16][i] || 0;
      }
    } else if (e.alive) {
      e.alive = false; e.hp = 0; e.hpBarDirty = true;
      if (e.root) e.root.visible = false;
      if (e.remoteVisual) {
        sparks.burst(new THREE.Vector3(e.x, e.y + 1.0, e.z), 22, ['#ff8497', '#ffd35c', '#ffffff'], 4.6, { gravity: 11, life: 0.8, radius: 0.5, up: 2 });
      }
    }
  }

  if (snap.ph === 'ended' && matchState !== 'ended' && !c.endHandled) {
    clientOnEnd({ w: snap.w || 0 });
  }
}

/* ------------------------------ client: events ---------------------------- */
function clientPlayNetSfx(name) {
  switch (name) {
    case 'place': sfx.place(); break;
    case 'break': sfx.breakBlock(); break;
    case 'swing': sfx.swing(); break;
    case 'hit': sfx.hit(); break;
    case 'kill': sfx.kill(); break;
    case 'hurt': sfx.hurt(); break;
    case 'bow': sfx.bow(); break;
    case 'explosion': sfx.explosion(); break;
    case 'alarm': sfx.alarm(); break;
    case 'eat': sfx.eat(); break;
    case 'drink': sfx.drink(); break;
    case 'updraft': sfx.updraft(); break;
    case 'dash': sfx.dash(); break;
    case 'floor': sfx.floor(); break;
    case 'totem': sfx.totem(); break;
    case 'chest': sfx.chest(); break;
    case 'loot': sfx.loot('rare'); break;
    default: break;
  }
}
function clientBoom(x, y, z, radius) {
  const pos = new THREE.Vector3(x, y, z);
  sparks.burst(pos, 46, ['#fff1b8', '#ffd35c', '#ff9e3d', '#ff5b3a', '#ffffff'], 9.5, { gravity: 11, life: 0.75, radius: 0.5, up: 1.8 });
  sparks.burst(pos, 16, ['#3c334c', '#5a4f6a', '#241d33'], 4.5, { gravity: 3.5, life: 1.2, radius: 0.5, up: 2.5 });
  spawnRingEffect(x, y, z, 0xffa24a, radius, 0.42);
  spawnExplosionFlash(x, y, z, radius * 0.62);
  if (player) {
    const pd = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
    cameraShake = Math.max(cameraShake, clamp(1 - pd / (radius * 3.4), 0, 1) * 0.9);
    if (pd < radius * 2.3) flashWhite = Math.max(flashWhite, clamp(1 - pd / (radius * 2.3), 0, 1) * 0.55);
  }
  sfx.explosion(true);
}
function clientOnDamage(ev) {
  if (!player) return;
  if (typeof ev.hp === 'number') player.hp = ev.hp;
  if (typeof ev.armor === 'number') player.armor = ev.armor | 0;
  player.hpBarDirty = true;
  if (ev.dmg > 0) {
    damageFlash = Math.min(1, damageFlash + 0.42 + ev.dmg * 0.04);
    cameraShake = Math.max(cameraShake, Math.min(0.65, 0.12 + ev.dmg * 0.035));
    if (!ev.dot) sfx.hurt();
  }
}
function clientOnOwnDeath(ev) {
  const c = netClient;
  if (!player || c.deathHandled) return;
  if (matchState !== 'playing' && matchState !== 'ended') return;
  c.deathHandled = true;
  const killerEnt = ev.killer ? (entities.find((e) => e.netId === ev.killer && !e.isPlayer) || null) : null;
  if (player.alive) {
    player.alive = false; player.hp = 0;
    if (player.root) player.root.visible = false;
  }
  handlePlayerDeath(player, killerEnt, ev.cause || 'hit', ev.place || 1);
}
function clientOnEnd(ev) {
  const c = netClient;
  if (c.endHandled || matchState === 'ended') return;
  c.endHandled = true;
  const wNet = ev.w || 0;
  let wEnt = null;
  if (wNet && wNet === c.youNetId) wEnt = player;
  else if (wNet) wEnt = entities.find((e) => e.netId === wNet && !e.isPlayer) || null;
  if (wEnt && wEnt.remoteVisual) { wEnt.alive = true; if (wEnt.root) wEnt.root.visible = true; }
  endMatch(wEnt);
}
function clientHandleEvent(ev) {
  if (!ev || typeof ev !== 'object' || netState.mode !== 'client') return;
  switch (ev.k) {
    case 'feed':
      pushFeed(String(ev.h || ''), ev.o || {});
      break;
    case 'ann':
      announce(String(ev.title || ''), String(ev.sub || ''), ev.d || 1900, { local: true });
      break;
    case 'sfx':
      clientPlayNetSfx(ev.n);
      break;
    case 'spark': {
      let e = null;
      if (ev.id === netClient.youNetId) e = player;
      else { for (const ent of entities) if (ent.netId === ev.id && ent.alive) { e = ent; break; } }
      if (e) {
        const cols = theme.id === 'frost' ? ['#d9f7ff', '#7fe6ff', '#ffffff', '#ffd35c'] : theme.id === 'cosmic' ? ['#ffd35c', '#b48cff', '#7fe8ff', '#ffffff'] : ['#ffe394', '#ffd35c', '#ffab45', '#fff5cc'];
        sparks.burst(new THREE.Vector3(e.x, e.y + 1.1, e.z), 7, cols, 2.2, { gravity: 2.5, life: 0.65, radius: 0.5, up: 1.3 });
      }
      break;
    }
    case 'boom':
      clientBoom(ev.x, ev.y, ev.z, ev.r || 3.4);
      break;
    case 'toast':
      if (ev.armor) showLootToast('armor', ev.added, ev.label || 'Shield points');
      else {
        showLootToast(ev.id, ev.added, ev.label || null);
        const def = ITEMS[ev.id];
        if (def) sfx.loot(def.rarity);
      }
      break;
    case 'full':
      showFullToast(ev.id, ev.count);
      break;
    case 'dmg':
      clientOnDamage(ev);
      break;
    case 'hit':
      if (matchState === 'playing') { flashCrosshair(ev.kill ? 'is-kill' : 'is-hit', 260); if (ev.kill) sfx.kill(); else sfx.hit(); }
      break;
    case 'death':
      clientOnOwnDeath(ev);
      break;
    case 'end':
      clientOnEnd(ev);
      break;
    default:
      break;
  }
}

/* ------------------------------ net hooks -------------------------------- */
function hostHasGreeted() {
  for (const p of netState.peers.values()) if (p.greeted) return true;
  return false;
}
function netOnArenaReady(opts) {
  if (netState.mode === 'host') {
    netState.matchActive = true;
    netState.blockAdds = []; netState.blockRemoves = [];
    netState.hostSnapAcc = NET_SNAP_DT;
    netState.projSeq = 1;
    netState.sfxAt = Object.create(null);
    for (const p of netState.peers.values()) { p.input = null; p.breakCd = 0; }
    if (player) player.netId = 1;
  } else if (netState.mode === 'client') {
    netState.matchActive = true;
    const c = netClient;
    clearClientProjectiles();
    c.remote.clear();
    c.lastSnap = null; c.own = null;
    c.snapMt = null; c.snapLc = null; c.snapCd = null; c.snapSeq = 0; c.snapAt = 0;
    c.banner = { sig: '', state: null };
    c.chestPresent = false;
    c.deathHandled = false; c.endHandled = false; c.matchEnded = false;
    c.phase = 'countdown';
    c.inputAcc = 0; c.lastInputSig = ''; c.lastInputAt = 0;
    c.pendingJ = 0; c.pendingA = 0; c.pendingB = 0;
  }
}
function netOnGoMenu() {
  clearClientProjectiles();
  if (netState.mode === 'host') {
    hostResetSession();
  } else if (netState.mode === 'client') {
    clientTeardown(true);
    clientResetJoinUi();
  }
  netState.matchActive = false;
  netState.blockAdds = []; netState.blockRemoves = [];
  netState.lobbyOpen = false;
}
function netOnSfx(name) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  if (matchMode !== 'match') return;
  if (!(name in NET_SFX_GAP)) return;
  const now = performance.now();
  if (netState.sfxAt[name] && now - netState.sfxAt[name] < NET_SFX_GAP[name] * 1000) return;
  netState.sfxAt[name] = now;
  hostBroadcast({ k: 'sfx', n: name });
}
function netOnFeed(html, opts) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  if (!hostHasGreeted()) return;
  const o = {
    icon: opts && opts.icon ? opts.icon : undefined,
    isEvent: !!(opts && opts.isEvent),
    big: !!(opts && opts.big),
    ttl: (opts && opts.ttl) || 6000
  };
  hostBroadcast({ k: 'feed', h: String(html || ''), o });
}
function netOnAnnounce(title, sub, duration, scope) {
  if (scope && scope.local) return;
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  hostBroadcast({ k: 'ann', title: String(title || ''), sub: String(sub || ''), d: duration || 1900 });
}
function netSendPersonalAnnounce(e, title, sub, dur) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'ann', title: String(title || ''), sub: String(sub || ''), d: dur || 1900 });
}
function netOnLootSparkle(e) {
  if (netState.mode !== 'host' || !netState.matchActive) return;
  if (!e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'spark', id: e.netId });
}
function netOnWorldAdd(rec) {
  if (netState.mode !== 'host' || !netState.matchActive || !rec) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  netState.blockAdds.push([rec.x, rec.y, rec.z, rec.type, rec.kind || 'placed']);
}
function netOnWorldRemove(rec) {
  if (netState.mode !== 'host' || !netState.matchActive || !rec) return;
  if (matchState !== 'playing' && matchState !== 'countdown' && matchState !== 'ended') return;
  netState.blockRemoves.push([rec.x, rec.y, rec.z]);
}
function netOnDamage(source, target, dmg, opts) {
  if (netState.mode !== 'host') return;
  if (target && target.isRemoteHuman) {
    hostSendToPeer(target.peerId, {
      k: 'dmg', dmg: +(+dmg).toFixed(2), hp: +target.hp.toFixed(2), armor: target.armor | 0,
      cause: (opts && opts.cause) || 'hit', dot: !!(opts && opts.dot)
    });
  }
  if (source && source !== target && source.isRemoteHuman) {
    hostSendToPeer(source.peerId, { k: 'hit', kill: !!(target && target.hp <= 0) });
  }
}
function netOnExplode(x, y, z, radius) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  hostBroadcast({ k: 'boom', x: +(+x).toFixed(2), y: +(+y).toFixed(2), z: +(+z).toFixed(2), r: +(+radius).toFixed(2) });
}
function netRemoteToast(e, idOrArmor, added, label) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  const ev = idOrArmor === 'armor'
    ? { k: 'toast', armor: 1, added, label: label || 'Shield points' }
    : { k: 'toast', id: idOrArmor, added, label: label || null };
  hostSendToPeer(e.peerId, ev);
}
function netRemoteFull(e, id, count) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'full', id, count });
}
function netOnRemoteDeath(entity, placement, credited, cause) {
  if (netState.mode !== 'host' || !entity || !entity.isRemoteHuman) return;
  hostSendToPeer(entity.peerId, {
    k: 'death', place: placement || 1,
    killer: credited && credited.netId ? credited.netId : 0,
    cause: cause || 'hit'
  });
}
function netOnMatchEnd(winner) {
  if (netState.mode !== 'host') return;
  if (!netState.peers.size) return;
  try {
    hostFlushSnapshot(winner || null);
    hostBroadcast({ k: 'end', w: winner && winner.netId ? winner.netId : 0 });
  } catch (e) { /* ignore */ }
}

/* ------------------------------ frame tick ------------------------------- */
function netFrameTick(dt) {
  if (netState.mode === 'host') {
    if (!netState.matchActive || !netState.peers.size) return;
    if (matchMode !== 'match' || matchState === 'ended') return;
    netState.hostSnapAcc += dt;
    if (netState.hostSnapAcc >= NET_SNAP_DT) {
      netState.hostSnapAcc = Math.min(netState.hostSnapAcc - NET_SNAP_DT, NET_SNAP_DT);
      hostBroadcast(hostBuildSnapshot());
    }
  } else if (netState.mode === 'client') {
    clientInterpolateRemotes(dt);
    clientInterpolateProjectiles(dt);
    if (matchMode === 'match' && netState.matchActive) {
      netClient.inputAcc += dt;
      if (netClient.inputAcc >= NET_INPUT_DT) {
        netClient.inputAcc = Math.min(netClient.inputAcc - NET_INPUT_DT, NET_INPUT_DT);
        if (!paused && (matchState === 'playing' || matchState === 'countdown')) netSendInput(false);
      }
    }
  }
}

/* ------------------------------ rematch button --------------------------- */
function handleAgainPressed() {
  if (netState.mode === 'host') {
    if (netState.lobbyOpen) { hostStartMatch(); return; }
    startMatch();
    return;
  }
  if (netState.mode === 'client') {
    if (matchState === 'ended') {
      clientSend({ t: 'want-again' });
      pushFeed('<b>Rematch requested</b> <span class="feed-dim">— waiting for the host…</span>', { icon: ICONS.double, isEvent: true, ttl: 3200 });
      const again = $('again-btn');
      if (again) { again.disabled = true; setTimeout(() => { again.disabled = false; }, 1800); }
    }
    return;
  }
  startMatch();
}

/* ------------------------------ lobby UI wiring -------------------------- */
function syncHostPrefsUi() {
  const hm = $('host-map-cards');
  if (hm) hm.querySelectorAll('.map-card[data-map]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-map') === save.host.map));
  const hb = $('host-bots-seg');
  if (hb) hb.querySelectorAll('button[data-hbots]').forEach((b) => b.classList.toggle('is-active', parseInt(b.getAttribute('data-hbots'), 10) === (save.host.bots | 0)));
  const hd = $('host-difficulty-seg');
  if (hd) hd.querySelectorAll('button[data-hdiff]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-hdiff') === save.host.difficulty));
}
function setMenuMode(mode) {
  if (mode !== 'solo' && mode !== 'host' && mode !== 'join') mode = 'solo';
  const tabs = $('mode-tabs');
  if (tabs) {
    tabs.querySelectorAll('.mode-tab[data-mode]').forEach((b) => {
      const on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  const panels = { solo: $('solo-panel'), host: $('host-panel'), join: $('join-panel') };
  for (const k in panels) if (panels[k]) panels[k].classList.toggle('is-hidden', k !== mode);
}
function initNetUi() {
  syncHostPrefsUi();
  const tabs = $('mode-tabs');
  if (tabs) {
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-tab[data-mode]');
      if (!btn) return;
      sfx.init(); sfx.uiClick();
      setMenuMode(btn.getAttribute('data-mode'));
    });
  }
  const hm = $('host-map-cards');
  if (hm) {
    hm.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-card[data-map]');
      if (!btn) return;
      const m = btn.getAttribute('data-map');
      if (!THEMES[m] || m === save.host.map) return;
      sfx.init(); sfx.uiClick();
      save.host.map = m; persistSetting('hmap', m);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const hb = $('host-bots-seg');
  if (hb) {
    hb.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hbots]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-hbots'), 10);
      if (![0, 2, 4, 6].includes(n) || n === save.host.bots) return;
      sfx.init(); sfx.uiClick();
      save.host.bots = n; persistSetting('hbots', n);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const hd = $('host-difficulty-seg');
  if (hd) {
    hd.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hdiff]');
      if (!btn) return;
      const d = btn.getAttribute('data-hdiff');
      if (!DIFFICULTY[d] || d === save.host.difficulty) return;
      sfx.init(); sfx.uiClick();
      save.host.difficulty = d; persistSetting('hdiff', d);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const on = (id, evName, fn) => { const el = $(id); if (el) el.addEventListener(evName, fn); };
  on('host-room-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostOpenRoomWs(); });
  on('host-copy-code', 'click', () => {
    sfx.uiClick();
    const codeEl = $('host-code');
    netCopyText(codeEl ? codeEl.textContent : '', $('host-copy-code'));
  });
  on('host-start-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostStartMatch(); });
  on('host-leave-btn', 'click', () => {
    sfx.init();
    if (netState.mode === 'host') hostResetSession();
  });
  on('host-webrtc-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostCreateOffer(); });
  on('host-offer-copy', 'click', () => {
    sfx.uiClick();
    const out = $('host-offer-out');
    netCopyText(out ? out.value : '', $('host-offer-copy'));
  });
  on('host-answer-accept', 'click', () => { sfx.init(); sfx.uiClick(); hostAcceptAnswer(); });

  const jc = $('join-code-input');
  if (jc) {
    jc.addEventListener('input', () => {
      const clean = jc.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (jc.value !== clean) jc.value = clean;
    });
    jc.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sfx.init(); sfx.uiClick(); joinRoomWs(jc.value); }
    });
  }
  on('join-room-btn', 'click', () => { sfx.init(); sfx.uiClick(); joinRoomWs(jc ? jc.value : ''); });
  on('join-leave-btn', 'click', () => { sfx.uiClick(); clientLeaveRoom(); });
  on('join-offer-make', 'click', () => { sfx.init(); sfx.uiClick(); guestMakeAnswer(); });
  on('join-offer-copy', 'click', () => {
    sfx.uiClick();
    const out = $('join-offer-out');
    netCopyText(out ? out.value : '', $('join-offer-copy'));
  });
}
