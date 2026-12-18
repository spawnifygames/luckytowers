/* ==========================================================================
   09 · menus, match lifecycle, pause/results, render loop and boot
   ========================================================================== */

let resultTimerId = 0;
let deathTime = 0;
let lossInfo = null;
let startGuard = false;
let statsDirty = false;

/* ------------------------------- input helpers ---------------------------- */
function clearInputState() {
  input.keys = Object.create(null);
  input.mouseHeld = false;
  input.rightHeld = false;
  input.dragging = false;
  input.jumpBuffer = 0;
}

function toggleMute() {
  sfx.init();
  sfx.setMuted(!sfx.muted);
  updateMuteButton();
  if (!sfx.muted) sfx.uiClick();
}
function updateMuteButton() {
  const b = $('mute-btn');
  if (!b) return;
  b.classList.toggle('is-muted', !!sfx.muted);
  b.setAttribute('aria-pressed', sfx.muted ? 'true' : 'false');
  b.title = sfx.muted ? 'Unmute (M)' : 'Mute (M)';
}

/* --------------------------------- stats ---------------------------------- */
function finalizeStats(placement, won) {
  if (statsSaved || !player) return;
  statsSaved = true;
  if (won) placement = 1;
  save.stats.matches += 1;
  save.stats.kills += player.kills || 0;
  if (won) save.stats.wins += 1;
  save.stats.best = save.stats.best === null ? placement : Math.min(save.stats.best, placement);
  persistStats();
  updateMenuStats();
}

/* --------------------------------- pause ---------------------------------- */
function togglePause(force) {
  const want = force === undefined ? !paused : !!force;
  if (want === paused) return;
  if (want) {
    if (!(matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown') && player && player.alive)) return;
    paused = true;
    clearInputState();
    releasePointerLock();
    const p = $('pause');
    if (p) { p.classList.remove('is-hidden'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
    sfx.uiClick();
  } else {
    paused = false;
    const p = $('pause');
    if (p) p.classList.add('is-hidden');
    input.locked = document.pointerLockElement === $('game-canvas');
    if (!debugFlags.disableLock && !lockUnavailable) requestLock();
    lastTime = performance.now();
    sfx.uiClick();
  }
}

/* ------------------------------ results / death --------------------------- */
function lossSubtitle() {
  const info = lossInfo || {};
  const k = info.killer;
  const cause = info.cause || 'hit';
  if (cause === 'liquid' || cause === 'void') {
    return k && k !== player ? `${k.name} knocked you into the ${theme.liquidName}.` : `You took an unplanned swim in the ${theme.liquidName}.`;
  }
  if (cause === 'poison') return 'That Chaos Potion had the last laugh.';
  if (cause === 'collapse') return 'The collapsing towers shelled you into oblivion.';
  if (!k) return 'The towers were merciless this round.';
  const verbs = {
    sword: 'bonked you off the towers', arrow: 'sniped you from across the map',
    bomb: 'blew you to pieces', remote: 'obliterated you with a Moonstone Charge',
    snowdash: 'rammed you into next week', steal: 'robbed you and wrecked you',
    explosion: 'blasted you off your pillar'
  };
  return `${k.name} ${verbs[cause] || 'got the better of you'}.`;
}

function handlePlayerDeath(el, credited, cause, placementOverride) {
  if (paused) { paused = false; const p = $('pause'); if (p) p.classList.add('is-hidden'); }
  playerDead = true;
  deathTime = matchTime;
  const remain = entities.filter((e) => e.alive && !e.attract).length;
  playerPlacement = placementOverride || remain + 1;
  const killer = credited || (el && el.lastAttacker && el.lastAttacker !== el ? el.lastAttacker : null);
  lossInfo = { killer, cause: cause || 'hit' };
  finalizeStats(playerPlacement, false);
  releasePointerLock();
  clearInputState();
  damageFlash = 1;
  flashWhite = Math.max(flashWhite, 0.32);
  cameraShake = Math.max(cameraShake, 0.75);
  sfx.lose();
  $('remote-hint').classList.add('is-hidden');
  $('low-hp-vignette').classList.remove('is-active');
  announce('KNOCKED OUT!', `#${playerPlacement} of ${arena.total || (arena.bots + 1)}`, 1700, { local: true });
  if (matchState === 'playing' && remain >= 1) queueResult(1.15, false, false);
}

function queueResult(delay, win, matchOver) {
  clearTimeout(resultTimerId);
  resultTimerId = setTimeout(() => {
    resultTimerId = 0;
    if (matchMode !== 'match') return;
    if (spectating && !matchOver) return;
    if (matchState === 'menu') return;
    showResultOverlay(win, matchOver);
  }, Math.max(0, delay) * 1000);
}

function launchConfetti() {
  const burst = $('result-burst');
  if (!burst) return;
  const colors = ['#ffd35c', '#ff8c3d', '#8cecff', '#ff7ad1', '#8dffc0', '#ffffff', '#a98bff'];
  let html = '';
  for (let i = 0; i < 46; i++) {
    const dx = Math.round(rand(-250, 250));
    const dy = Math.round(rand(70, 430));
    const rot = Math.round(rand(-900, 900));
    const delay = rand(0, 0.35).toFixed(2);
    const dur = rand(2.1, 3.4).toFixed(2);
    const w = Math.round(rand(6, 11)), h = Math.round(rand(10, 17));
    const col = colors[i % colors.length];
    html += `<i class="confetti-piece" style="width:${w}px;height:${h}px;background:${col};--c-dx:${dx}px;--c-dy:${dy}px;--c-rot:${rot}deg;animation-delay:${delay}s;animation-duration:${dur}s"></i>`;
  }
  burst.innerHTML = html;
}

function showResultOverlay(win, matchOver) {
  if (!player) return;
  const total = arena.total || (arena.bots + 1);
  const placement = win ? 1 : (playerPlacement || 1);
  resultShown = true;
  spectating = false;
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  $('crosshair').classList.add('is-idle');
  $('remote-hint').classList.add('is-hidden');
  releasePointerLock();
  clearInputState();

  const card = $('result-card');
  card.classList.remove('is-win', 'is-loss');
  card.classList.add(win ? 'is-win' : 'is-loss');
  const burst = $('result-burst');
  if (burst) burst.innerHTML = '';

  let kicker, title, sub, placeText;
  if (win) {
    kicker = 'LAST TOWER STANDING';
    title = 'VICTORY!';
    placeText = '#1';
    const rivals = Math.max(1, total - 1);
    sub = `You outlasted all ${rivals} rival${rivals === 1 ? '' : 's'} and took the crown.`;
    launchConfetti();
  } else if (matchOver) {
    kicker = 'FINAL STANDINGS';
    title = winner ? 'MATCH OVER' : 'DRAW';
    placeText = `#${placement}`;
    sub = winner
      ? `${winner.name} took the crown. You placed #${placement} of ${total}.`
      : `Nobody walked away with the crown. You placed #${placement} of ${total}.`;
  } else {
    kicker = 'ELIMINATED';
    title = 'KNOCKED OUT';
    placeText = `#${placement}`;
    sub = lossSubtitle();
  }

  $('result-kicker').textContent = kicker;
  $('result-title').textContent = title;
  $('result-place').textContent = placeText;
  $('result-sub').textContent = sub;
  $('result-kills').textContent = String(player.kills || 0);
  $('result-time').textContent = fmtTime(win ? matchTime : deathTime);
  $('result-loot').textContent = String(runStats.loot || 0);
  $('result-blocks').textContent = String(runStats.blocksPlaced || 0);
  const canSpectate = !win && !matchOver && activeAliveCount() > 0 && matchState !== 'ended';
  $('spectate-btn').classList.toggle('is-hidden', !canSpectate);
  $('result').classList.remove('is-hidden');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
}

function beginSpectate() {
  if (matchState === 'ended' || activeAliveCount() <= 0) return;
  resultShown = false;
  spectating = true;
  clearTimeout(resultTimerId);
  resultTimerId = 0;
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.remove('is-hidden');
  $('hud').classList.add('is-spectating');
  spectateOrbit = 0.72;
  sfx.uiClick();
}

function endMatch(w) {
  if (matchState === 'ended') return;
  winner = w || null;
  const playerWon = !!(winner && winner.isPlayer && player && player.alive);
  matchState = 'ended';
  if (activeEvent) endEvent(true);
  else hideEventBanner();
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  if (typeof netOnMatchEnd === 'function') netOnMatchEnd(winner);
  clearInputState();
  releasePointerLock();
  $('remote-hint').classList.add('is-hidden');
  $('low-hp-vignette').classList.remove('is-active');
  if (playerWon) {
    finalizeStats(1, true);
    sfx.win();
    cameraShake = Math.max(cameraShake, 0.35);
    if (player) {
      sparks.burst(new THREE.Vector3(player.x, player.y + 1.4, player.z), 46,
        ['#ffd35c', '#fff3b0', '#8cecff', '#ff8ad8', '#ffffff'], 7.5, { gravity: 5, life: 1.3, radius: 0.8, up: 4.2 });
      spawnRingEffect(player.x, player.y + 0.2, player.z, 0xffd35c, 5.0, 0.8);
    }
    flashWhite = Math.max(flashWhite, 0.35);
    announce('VICTORY!', 'Last tower standing', 2000, { local: true });
    queueResult(1.3, true, true);
  } else {
    if (!resultShown) sfx.lose();
    if (matchMode === 'match') queueResult(resultShown ? 0.45 : 1.15, false, true);
  }
}

/* --------------------------------- start ---------------------------------- */
function hideCountdown() {
  const cd = $('countdown');
  if (!cd) return;
  cd.classList.add('is-hidden');
  cd.classList.remove('is-go');
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'THE GLASS BREAKS IN';
}

function startMatch(opts) {
  if (startGuard) return;
  startGuard = true;
  setTimeout(() => { startGuard = false; }, 220);
  sfx.init();

  const isNetClientNow = typeof netIsClient === 'function' && netIsClient();
  const nameInput = $('player-name');
  let nm = ((nameInput && nameInput.value) || '').trim().replace(/\s+/g, ' ').slice(0, 14);
  if (!nm) nm = 'You';
  save.name = nm;
  if (nameInput) nameInput.value = nm;
  persistSetting('name', nm);

  clearTimeout(resultTimerId);
  resultTimerId = 0;
  paused = false;
  $('pause').classList.add('is-hidden');
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  resultShown = false;
  spectating = false;
  releasePointerLock();
  clearInputState();
  $('menu').classList.add('is-hidden');
  $('hud').classList.remove('is-hidden');
  $('hud').setAttribute('aria-hidden', 'false');
  clearFeed();
  $('loot-toasts').innerHTML = '';
  $('event-banner').className = 'event-banner is-hidden';
  $('announce').classList.add('is-hidden');
  $('remote-hint').classList.add('is-hidden');
  $('crosshair').classList.remove('is-idle', 'is-hit', 'is-kill', 'is-build', 'is-break');
  $('low-hp-vignette').classList.remove('is-active');
  const dv = $('damage-vignette'); if (dv) dv.style.opacity = '0';
  const fw = $('flash-white'); if (fw) fw.style.opacity = '0';

  matchMode = 'match';
  matchState = 'countdown';
  playerDead = false;
  statsSaved = false;
  winner = null;
  lossInfo = null;
  playerPlacement = 0;
  deathTime = 0;
  matchTime = 0;
  lootClock = 0;
  countdownT = CAGE_TIME;
  countdownShown = -1;
  countdownLastBeep = 99;
  goHideTimer = 0;
  lavaRiseActive = false; lavaReceding = false; lavaEventUsed = false;
  endgameActive = false; lastElimAt = 0;
  doubleLootActive = false; jumpBoostActive = false;
  nextEventAt = Infinity; lastEventType = null; activeEvent = null; eventState = null;
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  chestState = null; chestObject = null;
  damageFlash = 0; flashWhite = 0; cameraShake = 0; aimHit = null;
  camYaw = Math.PI; camPitch = -0.05; strafeTilt = 0; breakCooldown = 0; crosshairTransientUntil = 0;
  input.locked = false;
  runStats = { loot: 0, blocksPlaced: 0 };
  hotbarDirty = true; itemDirty = true;
  slotPopUntil = [0, 0, 0, 0, 0, 0];
  lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };

  const themeId = (opts && opts.themeId) || save.map;
  const roster = (opts && opts.roster) || null;
  const botCount = (opts && opts.bots !== undefined) ? opts.bots : save.bots;
  setupArena(themeId, botCount, false, roster);
  if (player && typeof player.spawnYaw === 'number') camYaw = player.spawnYaw;
  lavaY = theme.baseLavaY;
  if (liquid) liquid.mesh.position.y = lavaY;
  if (player) { player.kills = 0; player.loot = 0; player.blocksPlaced = 0; }
  if (typeof netOnArenaReady === 'function') netOnArenaReady(opts || {});

  // glass cages around every pillar
  for (const c of arena.centers) createGlassCage(c.wx, c.wz);

  // starter kit (client players receive their kit in the first host snapshot)
  if (!isNetClientNow) {
    silentLoot = true;
    for (const e of entities) if (!e.attract) giveStartingLoot(e);
    silentLoot = false;

    // choose a sensible starting slot
    let startSlot = 0;
    const weaponSlot = player.hotbar.findIndex((s) => s && ITEMS[s.id] && (ITEMS[s.id].type === 'sword' || ITEMS[s.id].type === 'bow'));
    const blockSlot = player.hotbar.findIndex((s) => s && ITEMS[s.id] && ITEMS[s.id].type === 'block');
    if (weaponSlot >= 0) startSlot = weaponSlot;
    else if (blockSlot >= 0) startSlot = blockSlot;
    player.selected = startSlot;
    selectSlot(player, startSlot, { force: true });
    equipViewItem(player.hotbar[startSlot] ? player.hotbar[startSlot].id : null);
  } else {
    player.selected = 0;
    selectSlot(player, 0, { force: true });
    equipViewItem(null);
  }

  // countdown overlay
  const cd = $('countdown');
  cd.classList.remove('is-hidden', 'is-go');
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'THE GLASS BREAKS IN';
  const numEl = $('countdown-num');
  numEl.textContent = '3';
  numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';

  updateMuteButton();
  renderHotbar();
  updateItemInfo();
  updateVitalsHud();
  updateHudLive(0);
  lastTime = performance.now();

  // try to grab the pointer right away (this call happens inside a click gesture)
  if (!debugFlags.disableLock) requestLock();
}

function updateCountdown(dt) {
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
  // GO!
  countdownShown = 0;
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'GLASS SHATTERED';
  numEl.textContent = 'GO!';
  cd.classList.add('is-go');
  sfx.countdown(true);
  sfx.alarm();
  shatterCages();
  matchState = 'playing';
  matchTime = 0;
  lootClock = 0.35;
  scheduleNextEvent(16, 23);
  goHideTimer = 0.72;
  flashWhite = Math.max(flashWhite, 0.26);
  cameraShake = Math.max(cameraShake, 0.22);
  lastTime = performance.now();
}

/* ------------------------------- menu / attract --------------------------- */
function updateMenuStats() {
  const w = $('stat-wins'), m = $('stat-matches'), b = $('stat-best'), k = $('stat-kills');
  if (w) w.textContent = String(save.stats.wins || 0);
  if (m) m.textContent = String(save.stats.matches || 0);
  if (b) b.textContent = save.stats.best === null || save.stats.best === undefined ? '—' : '#' + save.stats.best;
  if (k) k.textContent = String(save.stats.kills || 0);
}

function syncMenuControls() {
  const nameInput = $('player-name');
  if (nameInput) nameInput.value = save.name || 'You';
  const botWrap = $('bot-count-seg');
  if (botWrap) botWrap.querySelectorAll('button[data-bots]').forEach((b) => b.classList.toggle('is-active', parseInt(b.getAttribute('data-bots'), 10) === save.bots));
  const diffWrap = $('difficulty-seg');
  if (diffWrap) diffWrap.querySelectorAll('button[data-difficulty]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-difficulty') === save.difficulty));
  const maps = $('map-cards');
  if (maps) maps.querySelectorAll('.map-card[data-map]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-map') === save.map));
}

function updateMenuUI() {
  syncMenuControls();
  updateMenuStats();
  const sub = $('play-sub');
  if (sub) {
    const diff = DIFFICULTY[save.difficulty] || DIFFICULTY.normal;
    const th = THEMES[save.map] || THEMES.og;
    const players = save.bots + 1;
    sub.textContent = `${players} players · ${diff.name} · ${th.name}`;
  }
}

function rebuildAttract() {
  if (matchMode !== 'attract') return;
  const t = worldTime;
  setupArena(save.map, save.bots, true);
  matchState = 'menu';
  matchMode = 'attract';
  worldTime = t;
  cages = [];
  activeEvent = null;
  eventState = null;
  chestState = null;
  chestObject = null;
  lavaY = theme.baseLavaY;
  lavaRiseActive = false; lavaReceding = false;
  doubleLootActive = false; jumpBoostActive = false;
  if (liquid) liquid.mesh.position.y = lavaY;
  hideEventBanner();
}

function goMenu() {
  if (typeof netOnGoMenu === 'function') netOnGoMenu();
  clearTimeout(resultTimerId);
  resultTimerId = 0;
  paused = false;
  releasePointerLock();
  clearInputState();
  matchMode = 'attract';
  matchState = 'menu';
  playerDead = false;
  resultShown = false;
  spectating = false;
  winner = null;
  lossInfo = null;
  playerPlacement = 0;
  deathTime = 0;
  matchTime = 0;
  lootClock = 0;
  goHideTimer = 0;
  countdownT = 0;
  activeEvent = null; eventState = null;
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  cages = [];
  $('pause').classList.add('is-hidden');
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  $('hud').setAttribute('aria-hidden', 'true');
  $('remote-hint').classList.add('is-hidden');
  $('announce').classList.add('is-hidden');
  hideCountdown();
  hideEventBanner();
  clearFeed();
  $('loot-toasts').innerHTML = '';
  $('crosshair').classList.add('is-idle');
  $('crosshair').classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  $('low-hp-vignette').classList.remove('is-active');
  damageFlash = 0; flashWhite = 0; cameraShake = 0; strafeTilt = 0;
  const dv = $('damage-vignette'); if (dv) dv.style.opacity = '0';
  const fw = $('flash-white'); if (fw) fw.style.opacity = '0';
  const menu = $('menu');
  menu.classList.remove('is-hidden');
  menu.scrollTop = 0;
  updateMenuUI();
  setupArena(save.map, save.bots, true);
  matchState = 'menu';
  matchMode = 'attract';
  lavaY = theme.baseLavaY;
  if (liquid) liquid.mesh.position.y = lavaY;
  menuOrbit = 0.72;
  if (!worldTime) worldTime = 0;
  lastTime = performance.now();
}

/* -------------------------------- menu binding ---------------------------- */
function bindUi() {
  // name input
  const nameInput = $('player-name');
  if (nameInput) {
    nameInput.addEventListener('input', () => {
      save.name = nameInput.value.slice(0, 14);
      persistSetting('name', save.name);
    });
    nameInput.addEventListener('change', () => {
      let nm = (nameInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!nm) nm = 'You';
      nameInput.value = nm;
      save.name = nm;
      persistSetting('name', nm);
    });
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); startMatch(); } });
  }
  const dice = $('random-name-btn');
  if (dice) {
    dice.addEventListener('click', () => {
      sfx.init(); sfx.uiClick();
      const pool = RANDOM_CALLSIGNS.filter((n) => n !== save.name);
      const nm = pool[Math.floor(Math.random() * pool.length)] || 'Nova';
      save.name = nm;
      if (nameInput) nameInput.value = nm;
      persistSetting('name', nm);
    });
  }

  // bot count
  const botWrap = $('bot-count-seg');
  if (botWrap) {
    botWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bots]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-bots'), 10);
      if (![3, 5, 7, 9, 11].includes(n) || n === save.bots) return;
      sfx.init(); sfx.uiClick();
      save.bots = n;
      persistSetting('bots', n);
      updateMenuUI();
      rebuildAttract();
    });
  }

  // difficulty
  const diffWrap = $('difficulty-seg');
  if (diffWrap) {
    diffWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-difficulty]');
      if (!btn) return;
      const d = btn.getAttribute('data-difficulty');
      if (!DIFFICULTY[d] || d === save.difficulty) return;
      sfx.init(); sfx.uiClick();
      save.difficulty = d;
      persistSetting('difficulty', d);
      updateMenuUI();
    });
  }

  // map cards
  const maps = $('map-cards');
  if (maps) {
    maps.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-card[data-map]');
      if (!btn) return;
      const m = btn.getAttribute('data-map');
      if (!THEMES[m] || m === save.map) return;
      sfx.init(); sfx.uiClick();
      save.map = m;
      persistSetting('map', m);
      updateMenuUI();
      rebuildAttract();
    });
  }

  const playBtn = $('play-btn');
  if (playBtn) playBtn.addEventListener('click', () => { sfx.init(); sfx.uiClick(); startMatch(); });

  const muteBtn = $('mute-btn');
  if (muteBtn) muteBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });

  // pause buttons
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('resume-btn', () => { sfx.init(); togglePause(false); });
  on('restart-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('quit-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });

  // result buttons
  on('again-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('result-menu-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });
  on('spectate-btn', () => { beginSpectate(); });
  on('spectate-again-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('spectate-menu-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });

  // hotbar clicks
  const hotbar = $('hotbar');
  if (hotbar) {
    hotbar.addEventListener('mousedown', (e) => {
      const btn = e.target.closest('.hotbar-slot');
      if (!btn || !player) return;
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(btn.getAttribute('data-slot'), 10);
      if (Number.isFinite(idx)) { sfx.init(); selectSlot(player, idx, { force: true }); }
    });
  }

  // kill the context menu / drag inside the game shell
  $('app').addEventListener('dragstart', (e) => e.preventDefault());
}

/* ------------------------------ dynamic expiry ---------------------------- */
function expireDynamicBlocks() {
  if (!world) return;
  let list = null;
  for (const rec of world.blocks.values()) {
    if (rec.base || !rec.expiresAt) continue;
    if (worldTime >= rec.expiresAt) { (list || (list = [])).push(rec); }
  }
  if (!list) return;
  for (const rec of list) {
    world.removeBlock(rec.x, rec.y, rec.z);
    spawnBlockSparks(rec.x, rec.y, rec.z, rec.type, 3);
  }
}

/* ---------------------------------- loop ---------------------------------- */
function loop(now) {
  rafId = requestAnimationFrame(loop);
  if (!lastTime) lastTime = now;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.05) dt = 0.05;

  if (matchMode === 'attract' || matchState === 'menu') {
    for (const e of entities) {
      e.yaw = e.spawnYaw + Math.sin((worldTime + dt) * 0.55 + e.idx * 1.9) * 0.42;
    }
    updateWorldVisuals(dt);
    menuOrbit += dt * 0.085;
    updateCameraAndView(dt, false);
    applyOverlayFlashes();
    renderFrame();
    return;
  }

  const onlineNow = typeof netIsOnline === 'function' && netIsOnline();
  if (paused) {
    if (onlineNow) {
      // online matches never freeze: the overlay only stops local control input
      updateClientTimers(dt);
      if (matchState === 'countdown') {
        if (player) { player.wishX = 0; player.wishZ = 0; }
        if (typeof netIsClient === 'function' && netIsClient()) updateCountdownClient(dt); else updateCountdown(dt);
      } else if (matchState === 'playing') {
        simulatePlaying(dt);
      }
      if (typeof netFrameTick === 'function') netFrameTick(dt);
      updateWorldVisuals(dt);
      updateHudLive(dt);
      updateCameraAndView(dt, false);
      applyOverlayFlashes();
      renderFrame();
      return;
    }
    updateCameraAndView(0, true);
    applyOverlayFlashes();
    renderFrame();
    return;
  }

  updateCrosshair(dt);
  updateClientTimers(dt);

  // first-person camera sits inside the player's own head — hide the body so hair/headband never clip the view
  const fpView = !!(player && player.alive && !resultShown && (matchState === 'countdown' || matchState === 'playing'));
  const clientMode = typeof netIsClient === 'function' && netIsClient();

  if (matchState === 'countdown') {
    if (player) { player.wishX = 0; player.wishZ = 0; }
    if (clientMode) updateCountdownClient(dt); else updateCountdown(dt);
  } else if (matchState === 'playing') {
    if (!clientMode) expireDynamicBlocks();
    simulatePlaying(dt);
  }

  if (typeof netFrameTick === 'function') netFrameTick(dt);

  updateWorldVisuals(dt);

  if (player && fpView && matchMode === 'match') {
    const stillFp = player.alive && !resultShown && (matchState === 'countdown' || matchState === 'playing');
    player.root.visible = player.alive && !stillFp;
  }

  // decay feedback overlays/shake
  damageFlash = Math.max(0, damageFlash - dt * 1.5);
  flashWhite = Math.max(0, flashWhite - dt * 2.8);
  cameraShake = Math.max(0, cameraShake - dt * 2.4);

  // GO overlay hide timer
  if (goHideTimer > 0) {
    goHideTimer -= dt;
    if (goHideTimer <= 0) { goHideTimer = 0; hideCountdown(); }
  }

  // orbit when not in first person
  const firstPersonNow = matchMode === 'match' && player && player.alive && !resultShown &&
    (matchState === 'countdown' || matchState === 'playing');
  if (!firstPersonNow) spectateOrbit += dt * 0.1;

  updateHudLive(dt);
  updateCameraAndView(dt, false);
  applyOverlayFlashes();
  renderFrame();
}

/* ---------------------------------- hooks --------------------------------- */
function installDebugHooks() {
  const snap = () => ({
    matchState, matchMode, paused, matchTime, worldTime, lootClock,
    alive: activeAliveCount(), winner: winner ? winner.name : null,
    activeEvent, lavaY, doubleLootActive, jumpBoostActive, goHideTimer,
    resultShown, spectating, pausedFlag: paused, playerDead,
    resultVisible: !$('result').classList.contains('is-hidden'),
    menuVisible: !$('menu').classList.contains('is-hidden'),
    hudVisible: !$('hud').classList.contains('is-hidden'),
    pauseVisible: !$('pause').classList.contains('is-hidden'),
    spectateVisible: !$('spectate-bar').classList.contains('is-hidden'),
    locked: !!input.locked,
    entities: entities.map((e) => ({
      name: e.name, isPlayer: e.isPlayer, alive: e.alive, hp: e.hp, armor: e.armor,
      x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), kills: e.kills,
      blocks: e.blocksPlaced, attract: e.attract, idx: e.idx,
      netId: e.netId || 0, remoteHuman: e.isRemoteHuman, remoteVisual: e.remoteVisual,
      hotbar: e.hotbar.map((s) => (s ? `${s.id}x${s.count}` : null)),
      effects: Object.assign({}, e.effects)
    })),
    player: player ? {
      name: player.name, alive: player.alive, hp: player.hp, armor: player.armor, kills: player.kills,
      x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2),
      selected: player.selected, onGround: player.onGround, blocksPlaced: player.blocksPlaced,
      hotbar: player.hotbar.map((s) => (s ? `${s.id}x${s.count}` : null)),
      remote: !!(player.remote && !player.remote.dead)
    } : null,
    projectiles: projectiles.length,
    chest: chestState ? { opened: chestState.opened } : null,
    resultTitle: $('result-title') ? $('result-title').textContent : '',
    resultPlace: $('result-place') ? $('result-place').textContent : '',
    resultSub: $('result-sub') ? $('result-sub').textContent : ''
  });
  window.__lucky = {
    snapshot: snap,
    start: () => startMatch(),
    menu: () => goMenu(),
    forcePause: (v) => togglePause(v),
    beginSpectate: () => beginSpectate(),
    setGod: (v) => { debugFlags.god = !!v; },
    setDisableLock: (v) => { debugFlags.disableLock = !!v; if (v) input.locked = false; },
    aim: (yaw, pitch) => { camYaw = yaw; camPitch = pitch; if (player) { player.yaw = yaw; player.pitch = pitch; } },
    teleport: (x, y, z) => {
      if (!player) return;
      player.x = x; player.y = y; player.z = z; player.vx = player.vy = player.vz = 0; player.onGround = true;
    },
    give: (id, count) => { const ok = addItem(player, id, count); return ok; },
    giveBot: (i, id, count) => { const b = bots[i]; return b ? addItem(b, id, count) : false; },
    giveNet: (netId, id, count) => { const e = entities.find((x) => x.netId === netId); return e ? addItem(e, id, count) : false; },
    select: (i) => selectSlot(player, i, { force: true }),
    lootAll: () => distributeLoot(),
    startEvent: (type) => triggerRandomEvent(type),
    endEvent: () => endEvent(),
    damagePlayer: (n) => damageEntity(player, n, null, { force: true, dot: true, cause: 'hit' }),
    killBot: (i, cause) => { const b = bots[i]; if (b && b.alive) { b.hp = 0; handleDeath(b, player, cause || 'sword'); } },
    eliminateBots: (keep) => {
      const alive = bots.filter((b) => b.alive && !b.attract);
      for (let i = keep || 0; i < alive.length; i++) { alive[i].hp = 0; handleDeath(alive[i], player, 'sword'); }
    },
    setPlayerPos: (x, z, y) => { if (player) { player.x = x; player.z = z; if (y !== undefined) player.y = y; player.vx = player.vy = player.vz = 0; } },
    setBotPos: (i, x, z, y) => { const b = bots[i]; if (b) { b.x = x; b.z = z; if (y !== undefined) b.y = y; b.vx = b.vy = b.vz = 0; b.wishX = 0; b.wishZ = 0; } },
    hpBot: (i, hp) => { const b = bots[i]; if (b) { b.hp = hp; b.hpBarDirty = true; } },
    explodeAt: (x, y, z, opts) => explode(x, y, z, opts || { owner: null, cause: 'explosion' }),
    spawnChest: () => beginEvent('chest'),
    speed: (mul) => { debugFlags.speedMul = mul || 1; },
    probe: (yaw, pitch) => {
      if (!player) return null;
      const eye = entityEye(player, new THREE.Vector3());
      const cp = Math.cos(pitch);
      const dir = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
      const hit = raycastBlocks(eye, dir, REACH);
      const assist = findBridgeAssist(player, eye, dir);
      return {
        eye: eye.toArray().map((v) => +v.toFixed(3)), dir: dir.toArray().map((v) => +v.toFixed(3)),
        hit: hit ? { x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, dist: +hit.dist.toFixed(2), kind: hit.rec && hit.rec.kind } : null,
        assist
      };
    },
    debugFlags, input,
    get player() { return player; }, get bots() { return bots; }, get entities() { return entities; },
    get world() { return world; }, get projectiles() { return projectiles; }, get effects() { return effects; },
    get theme() { return theme; }, get arena() { return arena; }, get camera() { return camera; },
    get renderer() { return renderer; }, get scene() { return scene; },
    get viewRoot() { return viewRoot; }, get viewScene() { return viewScene; }, get viewItemGroup() { return viewItemGroup; }, get vmState() { return vmState; },
    get paused() { return paused; }, get matchState() { return matchState; }, get matchMode() { return matchMode; },
    get activeEvent() { return activeEvent; }, get lavaY() { return lavaY; }, get winner() { return winner; },
    get runStats() { return runStats; }, get save() { return save; }, get chestState() { return chestState; },
    get net() { return typeof netState !== 'undefined' ? netState : null; },
    get netClient() { return typeof netClientDebug === 'function' ? netClientDebug() : null; },
    THREE
  };
}

/* ---------------------------------- boot ---------------------------------- */
function boot() {
  try {
    initHudSkeleton();
    initRenderer();
    initViewScene();
    initInputListeners();
    bindUi();
    if (typeof initNetUi === 'function') initNetUi();
    updateMuteButton();
  } catch (err) {
    console.error('Lucky Towers failed to boot:', err);
    const note = $('error-note');
    if (note) note.classList.remove('is-hidden');
    return;
  }
  installDebugHooks();
  goMenu();
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);

  // stop the tab from scrolling on space / arrow keys while playing
  window.addEventListener('keydown', (e) => {
    if (matchMode === 'match' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      if (!isTypingTarget(e)) e.preventDefault();
    }
  }, { passive: false });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
