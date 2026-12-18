/* ==========================================================================
   09 · input, player control, camera and first-person viewmodel
   ========================================================================== */

let camYaw = Math.PI;
let camPitch = 0;
let strafeTilt = 0;
let bobPhase = 0;
let breakCooldown = 0;
let sprintingNow = false;
let ignoreUnlock = false;
let lockUnavailable = false;
let lockBackoffUntil = 0;
let lastTime = 0;
let rafId = 0;
let goHideTimer = 0;

const debugFlags = {
  god: false,
  disableLock: false,
  infLoot: false
};

const input = {
  keys: Object.create(null),
  mouseHeld: false,
  rightHeld: false,
  dragging: false,
  lastX: 0,
  lastY: 0,
  jumpBuffer: 0,
  locked: false
};

const _aimEye = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
let aimHit = null;

/* --------------------------------- pointer lock --------------------------- */
function requestLock() {
  if (debugFlags.disableLock || lockUnavailable || ignoreUnlockBlocked()) return;
  const canvas = $('game-canvas');
  if (!canvas || !canvas.requestPointerLock) { lockUnavailable = true; return; }
  if (document.pointerLockElement === canvas) return;
  const now = performance.now();
  if (now < lockBackoffUntil) return;
  try {
    const res = canvas.requestPointerLock();
    if (res && typeof res.catch === 'function') {
      res.catch(() => { lockBackoffUntil = performance.now() + 380; });
    }
  } catch (err) {
    lockBackoffUntil = performance.now() + 380;
  }
}
function ignoreUnlockBlocked() { return false; }
function releasePointerLock() {
  ignoreUnlock = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  setTimeout(() => { ignoreUnlock = false; }, 260);
}
function onPointerLockChange() {
  const canvas = $('game-canvas');
  const locked = document.pointerLockElement === canvas;
  const was = input.locked;
  input.locked = locked;
  if (locked) { lockUnavailable = false; return; }
  if (was && !ignoreUnlock && !paused && matchMode === 'match' && player && player.alive &&
      (matchState === 'playing' || matchState === 'countdown')) {
    togglePause(true);
  }
}
function onPointerLockError() {
  input.locked = false;
  lockBackoffUntil = performance.now() + 380;
}

/* -------------------------------- input events ---------------------------- */
function initInputListeners() {
  const canvas = $('game-canvas');
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    for (const k in input.keys) input.keys[k] = false;
    input.keys = Object.create(null);
    input.mouseHeld = false; input.rightHeld = false; input.dragging = false;
  });
  canvas.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mouseup', onWindowMouseUp);
  document.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('pointerlockerror', onPointerLockError);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && matchMode === 'match' && !paused && player && player.alive &&
        (matchState === 'playing' || matchState === 'countdown')) {
      togglePause(true);
    }
  });
  window.addEventListener('resize', onResize);
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  const pr = postFX || renderQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 1.75) : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  if (postFX) postFX.setSize(w, h, renderer.getPixelRatio());
  if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  if (viewCamera) { viewCamera.aspect = w / h; viewCamera.updateProjectionMatrix(); }
}

function isTypingTarget(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}

function onKeyDown(e) {
  if (isTypingTarget(e)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const code = e.code;
  const active = matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown');

  if (code === 'KeyM') {
    if (!e.repeat) toggleMute();
    return;
  }
  if (code === 'Escape') {
    if (paused) { togglePause(false); e.preventDefault(); return; }
    if (matchState === 'playing' && matchMode === 'match' && player && player.alive && !input.locked) {
      togglePause(true); e.preventDefault();
    }
    return;
  }
  if (!active || !player) return;
  if (paused) return;

  if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'Tab') e.preventDefault();
  if (code === 'Space') {
    if (!e.repeat) {
      input.jumpBuffer = 0.15;
      if (typeof netIsClient === 'function' && netIsClient()) netClientJumpPressed();
    }
    return;
  }
  if (code.startsWith('Digit')) {
    const n = parseInt(code.slice(5), 10);
    if (n >= 1 && n <= HOTBAR_SLOTS) {
      selectSlot(player, n - 1, { force: true });
      e.preventDefault();
    }
    return;
  }
  input.keys[code] = true;
  sfx.init();
}
function onKeyUp(e) {
  if (isTypingTarget(e)) return;
  input.keys[e.code] = false;
}

function onCanvasMouseDown(e) {
  sfx.init();
  if (matchMode !== 'match' || !player || paused) return;
  if (!(matchState === 'playing' || matchState === 'countdown')) return;
  if (e.button === 0) {
    e.preventDefault();
    if (!input.locked && !debugFlags.disableLock) {
      requestLock();
      if (matchState === 'playing' && player.alive) {
        input.dragging = true;
        input.lastX = e.clientX; input.lastY = e.clientY;
      }
    }
    input.mouseHeld = true;
    if (matchState === 'playing' && player.alive) playerPrimaryAction();
  } else if (e.button === 2) {
    e.preventDefault();
    input.rightHeld = true;
    if (matchState === 'playing' && player.alive && breakCooldown <= 0) {
      attemptBreak();
      breakCooldown = 0.2;
    }
  }
}
function onWindowMouseUp(e) {
  if (e.button === 0) { input.mouseHeld = false; input.dragging = false; }
  else if (e.button === 2) input.rightHeld = false;
}
function onMouseMove(e) {
  if (matchMode !== 'match' || paused || !player || !player.alive) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  let dx = 0, dy = 0;
  if (input.locked) {
    dx = e.movementX || 0; dy = e.movementY || 0;
  } else if (input.dragging) {
    dx = (e.movementX !== undefined && e.movementX !== 0) ? e.movementX : (e.clientX - input.lastX);
    dy = (e.movementY !== undefined && e.movementY !== 0) ? e.movementY : (e.clientY - input.lastY);
    input.lastX = e.clientX; input.lastY = e.clientY;
  } else return;
  dx = clamp(dx, -180, 180); dy = clamp(dy, -180, 180);
  const sens = input.locked ? 0.0022 : 0.003;
  camYaw -= dx * sens;
  camPitch = clamp(camPitch - dy * sens, -1.52, 1.52);
  player.yaw = camYaw;
  player.pitch = camPitch;
}
function onWheel(e) {
  if (matchMode !== 'match' || paused || !player || !player.alive) return;
  if (matchState !== 'playing') return;
  if (e.target && e.target.closest && e.target.closest('#hotbar')) return;
  e.preventDefault();
  const dir = Math.sign(e.deltaY);
  if (dir !== 0) selectSlot(player, (player.selected + dir + HOTBAR_SLOTS) % HOTBAR_SLOTS, { force: true });
}

/* ------------------------------- player control --------------------------- */
function updatePlayerControl(dt) {
  if (!player || !player.alive) return;
  if (matchState !== 'playing' || paused) { player.wishX = 0; player.wishZ = 0; return; }
  const k = input.keys;
  let f = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0);
  let s = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0);
  if (f !== 0 && s !== 0) { f *= 0.70710678; s *= 0.70710678; }
  const yaw = camYaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const wx = f * fx + s * rx, wz = f * fz + s * rz;
  const wantSprint = (k.ShiftLeft || k.ShiftRight) && f > 0.1 && !(player.effects.slow > 0);
  let speed = wantSprint ? theme.sprintSpeed : theme.walkSpeed;
  if (player.effects.speed > 0) speed *= 1.35;
  if (player.effects.slow > 0) speed *= 0.58;
  sprintingNow = wantSprint && (Math.abs(wx) + Math.abs(wz) > 0.1);
  player.wishX = wx * speed;
  player.wishZ = wz * speed;
  player.yaw = camYaw;
  player.pitch = camPitch;

  input.jumpBuffer = Math.max(0, input.jumpBuffer - dt);
  if (input.jumpBuffer > 0 && player.onGround) {
    player.jumpQueued = true;
    input.jumpBuffer = 0;
  }
}

function playerPrimaryAction() {
  if (!player || !player.alive || matchState !== 'playing' || paused) return;
  if (typeof netIsClient === 'function' && netIsClient()) { netClientPrimaryAction(); return; }
  player.yaw = camYaw; player.pitch = camPitch;
  // a primed Moonstone Charge detonates on the next click, no matter what is selected
  if (player.remote && !player.remote.dead) {
    detonateRemoteProjectile(player.remote, player);
    vmState.swing = 1;
    return;
  }
  const slot = player.hotbar[player.selected];
  if (!slot) { sfx.select(); return; }
  const ok = useSelectedItem(player, {});
  if (!ok) {
    const def = ITEMS[slot.id];
    if (def && def.type === 'totem') pushFeed(`<b>Respawn Totem</b> <span class="feed-dim">works automatically when you fall.</span>`, { icon: ICONS.totem, isEvent: true, ttl: 3200 });
  }
}

const BREAK_COLORS = {
  pillar: ['#a594cb', '#75639f', '#d8c9f0'], stone: ['#ddd6e4', '#a9a0b3', '#ffffff'],
  plank: ['#efba7d', '#c98d53', '#ffe0b5'], ice: ['#dff9ff', '#90d9f6', '#ffffff'],
  gold: ['#ffd35c', '#ffec9e', '#fff8d6']
};
function attemptBreak() {
  if (!player || !player.alive || matchState !== 'playing' || paused) return false;
  if (typeof netIsClient === 'function' && netIsClient()) return netClientBreakRequest();
  const eye = entityEye(player, _aimEye.clone());
  const dir = getLookDir(player, _aimDir.clone());
  const hit = raycastBlocks(eye, dir, REACH);
  if (!hit) return false;
  const rec = hit.rec;
  if (!rec || rec.kind === 'chestPlatform') return false;
  world.removeBlock(hit.x, hit.y, hit.z);
  sparks.burst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 16, BREAK_COLORS[rec.type] || BREAK_COLORS.stone, 3.8, { gravity: 11, life: 0.55, radius: 0.42 });
  sfx.breakBlock();
  flashCrosshair('is-break', 170);
  player.model.swing = 1;
  player.attackAnim = 1;
  cameraShake = Math.max(cameraShake, 0.04);
  return true;
}

function updateClientTimers(dt) {
  breakCooldown = Math.max(0, breakCooldown - dt);
  if (input.rightHeld && breakCooldown <= 0 && matchState === 'playing' && player && player.alive && !paused) {
    attemptBreak();
    breakCooldown = 0.2;
  }
}

/* ------------------------------ crosshair + HUD live --------------------- */
function updateCrosshair(dt) {
  const ch = $('crosshair');
  if (!ch) return;
  const now = performance.now();
  const show = matchMode === 'match' && player && player.alive && !paused && matchState === 'playing';
  if (!show) {
    ch.classList.add('is-idle');
    aimHit = null;
    return;
  }
  ch.classList.remove('is-idle');
  if (now <= crosshairTransientUntil) return;
  // transient state expired: reset and apply base hover state
  ch.classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  crosshairTransientUntil = 0;
  if (!player) { aimHit = null; return; }
  player.yaw = camYaw; player.pitch = camPitch;
  const eye = entityEye(player, _aimEye);
  const dir = getLookDir(player, _aimDir);
  aimHit = raycastBlocks(eye, dir, REACH);
  if (aimHit) {
    const slot = player.hotbar[player.selected];
    const def = slot ? ITEMS[slot.id] : null;
    if (aimHit.rec && aimHit.rec.kind === 'chestPlatform') { /* untouchable */ }
    else if (def && def.type === 'block') ch.classList.add('is-build');
    else ch.classList.add('is-break');
  } else {
    // no block under the crosshair: light up when a bridge placement is lined up
    const slot = player.hotbar[player.selected];
    const def = slot ? ITEMS[slot.id] : null;
    if (def && def.type === 'block' && findBridgeAssist(player, eye, dir)) ch.classList.add('is-build');
  }
}

function updateHudLive(dt) {
  if (!player) return;
  const aliveEl = $('alive-count');
  if (aliveEl) aliveEl.textContent = String(activeAliveCount());
  const killsEl = $('kills-count');
  if (killsEl) killsEl.textContent = String(player.kills);
  const timeEl = $('match-time');
  if (timeEl) timeEl.textContent = fmtTime(matchTime);

  const interval = doubleLootActive ? 1.5 : 3.0;
  let remaining, frac;
  if (matchState === 'countdown' || matchState === 'ended') {
    remaining = matchState === 'countdown' ? 3.0 : Math.max(0, interval - lootClock);
    frac = 0;
  } else {
    remaining = Math.max(0, interval - lootClock);
    frac = clamp(lootClock / interval, 0, 1);
  }
  const ring = $('loot-ring-fg');
  if (ring) ring.style.strokeDashoffset = (138.23 * frac).toFixed(2);
  const cd = $('loot-countdown');
  if (cd) cd.textContent = remaining.toFixed(1) + 's';
  const timer = document.querySelector('.loot-timer');
  if (timer) timer.classList.toggle('is-double', doubleLootActive);

  const hint = $('remote-hint');
  if (hint) {
    const on = !!(player.remote && !player.remote.dead && player.alive && matchState === 'playing' && !paused && !resultShown);
    hint.classList.toggle('is-hidden', !on);
  }
  if (hotbarDirty) renderHotbar();
  else if (itemDirty) updateItemInfo();
  updateVitalsHud();

  if (spectating) {
    const sub = $('spectate-sub');
    const n = activeAliveCount();
    if (sub) sub.textContent = `${n} rival${n === 1 ? '' : 's'} still scrapping · ${fmtTime(matchTime)}`;
  }
}

/* --------------------------------- viewmodel ------------------------------ */
function updateViewModel(dt, isPaused) {
  const show = !isPaused && !resultShown && matchMode === 'match' && player && player.alive &&
    (matchState === 'playing' || matchState === 'countdown') && $('result').classList.contains('is-hidden');
  if (!viewRoot) return;
  viewRoot.visible = !!show;
  if (!show) return;

  const playing = matchState === 'playing';
  const speed = Math.hypot(player.vx, player.vz);
  const moving = playing && player.onGround && speed > 0.4;
  const bobAmt = moving ? clamp(speed / 6.1, 0, 1) : 0;
  if (moving) bobPhase += dt * (6.4 + speed * 1.55);
  else bobPhase += dt * 1.1;

  // strafe sway from world velocity projected onto the camera's right vector
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const strafe = playing ? (player.vx * rx + player.vz * rz) : 0;
  vmState.swayX = lerp(vmState.swayX, clamp(-strafe * 0.008, -0.045, 0.045), damp(10, dt));
  vmState.swayY = lerp(vmState.swayY, clamp(player.vy * 0.008, -0.04, 0.04), damp(8, dt));

  if (vmState.equip > 0) vmState.equip = Math.max(0, vmState.equip - dt * 6.2);
  if (vmState.kick > 0) vmState.kick = Math.max(0, vmState.kick - dt * 5.5);
  if (vmState.swing > 0) vmState.swing = Math.max(0, vmState.swing - dt * 4.5);

  const bobX = Math.cos(bobPhase) * 0.014 * bobAmt + vmState.swayX;
  const bobY = Math.abs(Math.sin(bobPhase)) * 0.017 * bobAmt + Math.sin(worldTime * 1.7) * 0.0045 + vmState.swayY;
  const eq = vmState.equip;
  const eqDrop = eq * eq * 0.32;
  const sw = playing ? Math.sin(clamp(player.attackAnim, 0, 1) * Math.PI) : 0;
  const kick = vmState.kick * vmState.kick;

  // held item
  viewItemGroup.position.set(
    viewBasePos.x + bobX - sw * 0.06,
    viewBasePos.y + bobY - eqDrop - sw * 0.04 - kick * 0.02,
    viewBasePos.z + kick * 0.1 - sw * 0.14
  );
  viewItemGroup.rotation.set(
    -sw * 1.0 + kick * 0.22 + eq * -0.5 + vmState.swayY * 1.6,
    -sw * 0.25 + eq * 0.35 + vmState.swayX * 2.2,
    sw * 0.5 + vmState.swayX * 1.4 + eq * 0.25
  );

  // arm follows gently
  if (viewArm) {
    viewArm.position.set(
      0.38 + bobX * 0.85 - sw * 0.04,
      -0.5 + bobY * 0.85 - eqDrop,
      -0.72 - sw * 0.08
    );
    viewArm.rotation.set(0.28 + bobY * 0.9 - sw * 0.55 + kick * 0.12, 0.34, -0.36 + bobX * 1.3 + sw * 0.25);
  }
}

/* --------------------------------- camera --------------------------------- */
function updateCameraAndView(dt, isPaused) {
  if (!camera || !scene) return;
  const firstPerson = matchMode === 'match' && player && player.alive && !isPaused &&
    (matchState === 'countdown' || matchState === 'playing') && !resultShown;

  if (firstPerson) {
    camera.rotation.order = 'YXZ';
    const targetFov = 76 + (sprintingNow && matchState === 'playing' ? 3.5 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = approach(camera.fov, targetFov, Math.max(10, dt * 55));
      camera.updateProjectionMatrix();
    }
    const speed = Math.hypot(player.vx, player.vz);
    const playing = matchState === 'playing' && !isPaused;
    const moving = playing && player.onGround && speed > 0.4;
    const bobAmt = moving ? clamp(speed / 6.1, 0, 1) : 0;
    if (moving) bobPhase += dt * (6.4 + speed * 1.55);
    else bobPhase += dt * 1.1;
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const side = Math.cos(bobPhase) * 0.018 * bobAmt;
    const bobY = Math.sin(bobPhase * 2) * 0.032 * bobAmt;
    const strafe = playing ? (player.vx * rx + player.vz * rz) / Math.max(1, theme.sprintSpeed) : 0;
    strafeTilt = lerp(strafeTilt, -clamp(strafe, -1, 1) * 0.024, damp(8, Math.max(dt, 0.001)));
    const sh = (isPaused ? 0 : cameraShake);
    const shX = (Math.random() - 0.5) * sh * 0.11, shY = (Math.random() - 0.5) * sh * 0.11, shZ = (Math.random() - 0.5) * sh * 0.16;
    camera.position.set(player.x + rx * side, player.y + EYE_HEIGHT + bobY, player.z + rz * side);
    camera.rotation.set(
      clamp(camPitch, -1.52, 1.52) + shX,
      camYaw + shY,
      strafeTilt + shZ
    );
    updateViewModel(isPaused ? 0 : dt, isPaused);
    return;
  }

  // non-first-person cameras
  if (viewRoot) viewRoot.visible = false;
  if (matchState === 'menu' || matchState === 'boot') {
    if (Math.abs(camera.fov - 50) > 0.01) { camera.fov = 50; camera.updateProjectionMatrix(); }
    camera.rotation.order = 'YXZ';
    const R = arena.radius + 12.5;
    const a = menuOrbit;
    camera.position.set(Math.cos(a) * R, TOP_Y + 8.4 + Math.sin(a * 0.7) * 1.8, Math.sin(a) * R);
    camera.lookAt(0, TOP_Y + 0.8, 0);
  } else {
    if (Math.abs(camera.fov - 58) > 0.01) { camera.fov = 58; camera.updateProjectionMatrix(); }
    camera.rotation.order = 'YXZ';
    const R = arena.radius + 6.5;
    const a = spectateOrbit;
    camera.position.set(Math.cos(a) * R, TOP_Y + 8.0 + Math.sin(a * 0.8) * 2.2, Math.sin(a) * R);
    camera.lookAt(0, TOP_Y + 0.6, 0);
    if (!isPaused && cameraShake > 0) {
      camera.position.x += (Math.random() - 0.5) * cameraShake * 0.5;
      camera.position.y += (Math.random() - 0.5) * cameraShake * 0.5;
    }
  }
}

function applyOverlayFlashes() {
  const dv = $('damage-vignette');
  const fw = $('flash-white');
  if (dv) dv.style.opacity = clamp(damageFlash, 0, 1).toFixed(3);
  if (fw) fw.style.opacity = clamp(flashWhite, 0, 0.85).toFixed(3);
}

function renderFrame() {
  if (!renderer || !scene || !camera) return;
  const viewVisible = !!(viewRoot && viewRoot.visible && viewScene && viewCamera);
  if (postFX && postFX.active) {
    postFX.render(scene, camera, viewScene, viewCamera, viewVisible, performance.now() * 0.001);
    return;
  }
  renderer.clear();
  renderer.render(scene, camera);
  if (viewVisible) {
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
  }
}
