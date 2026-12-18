/* ==========================================================================
   04 · entities, inventory and HUD rendering
   ========================================================================== */

const PLAYER_PALETTE = {
  shirt: '#2a8691', shirtDark: '#1d5f6c', pants: '#283351', skin: '#f2c49a',
  hair: '#2c1a15', accent: '#ffd35c'
};

let hotbarDirty = true;
let itemDirty = true;
let slotPopUntil = [0, 0, 0, 0, 0, 0];
let lastFullToastAt = 0;
let announceTimer = 0;
let heartsEls = [];
let armorPips = [];
let lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };

/* --------------------------------- entity -------------------------------- */
function createEntity(opts) {
  const {
    name, isPlayer, palette, x, z, yaw, cx, cz, idx, attract, styleId,
    netId, peerId, human, remoteVisual
  } = opts;
  const model = createHumanoid(palette);
  const root = model.root;
  root.name = 'entity-' + name;
  root.position.set(x, TOP_Y, z);
  root.rotation.y = yaw;
  scene.add(root);

  let nameplate = null;
  if (!isPlayer) {
    nameplate = createNameplate(name, palette.accent || '#ffd35c');
    nameplate.sprite.position.set(0, 2.52, 0);
    root.add(nameplate.sprite);
    nameplate.draw(MAX_HP, MAX_HP, false);
  }

  const e = {
    id: entityIdCounter++, name, isPlayer: !!isPlayer, idx, attract: !!attract,
    netId: netId || 0, peerId: peerId || null, isRemoteHuman: !!human, remoteVisual: !!remoteVisual,
    root, model, nameplate, palette,
    x, y: TOP_Y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0,
    wishX: 0, wishZ: 0, jumpQueued: false,
    hp: MAX_HP, maxHp: MAX_HP, armor: 0, alive: true, onGround: true,
    knockTimer: 0, invuln: 0, attackCooldown: 0, hurtFlash: 0, stepPhase: 0, attackAnim: 0,
    hotbar: Array.from({ length: HOTBAR_SLOTS }, () => null), selected: 0,
    effects: { speed: 0, jump: 0, regen: 0, chaos: 0, slow: 0, weak: 0, poison: 0 },
    regenAcc: 0, poisonAcc: 0,
    kills: 0, loot: 0, blocksPlaced: 0,
    spawnX: x, spawnY: TOP_Y, spawnZ: z, spawnYaw: yaw, spawnCx: cx, spawnCz: cz,
    lastAttacker: null, lastAttackerTime: -99, lastCause: null,
    remote: null, hpBarDirty: true, hpBarTimer: 0, poisonSource: null,
    bot: null, cage: null, deadAt: 0
  };

  if (!isPlayer && !human && !remoteVisual) {
    const styleKey = styleId && BOT_STYLES[styleId] ? styleId : 'scrapper';
    e.bot = {
      styleId: styleKey, style: BOT_STYLES[styleKey],
      thinkTimer: rand(0.1, 0.6), target: null, attacker: null, attackerTimer: 0,
      wasKnocked: 0, wakeAt: rand(0.18, 0.8),
      strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: rand(0.8, 1.8),
      goChest: false, chestIgnore: false, chestRolled: false,
      recoverCooldown: 0, panicTimer: 0, panicX: 0, panicZ: 0,
      buildCooldown: 0, dashCooldown: 0, eatCooldown: rand(0.2, 0.9),
      stuckTimer: 0, lastX: x, lastZ: z, jumpCooldown: 0, repositionTimer: 0,
      remoteAt: 0, bombAt: 0, bowAt: 0, stealAt: 0, engaged: false,
      // pathfinding + tactics state
      path: null, pathIdx: 0, pathAt: -9, pathGoal: null, pathGoalId: -1,
      pathReached: false, pathCost: 0, planCooldown: 0, buildFails: 0,
      climbCooldown: 0, towerJump: 0,
      losAt: -9, losTarget: null, losVal: false,
      dodgeAt: 0, dodgeUntil: 0, dodgeX: 0, dodgeZ: 0,
      strikeAt: 0, strikeX: x, strikeZ: z, retreatUntil: 0,
      // human-like perception, aim and pacing state
      known: Object.create(null), seeAt: rand(0, 0.06), ghost: { x, y: TOP_Y, z, vx: 0, vz: 0 },
      visible: false, reactTimer: rand(0.15, 0.55), acquireAt: 0,
      scanYaw: yaw, scanLeft: rand(0.3, 0.9), hopAt: rand(0.9, 2.8),
      patrolAt: rand(0.6, 1.8), patrolX: x, patrolZ: z, patrolY: TOP_Y, patrolDur: 0,
      hunt: null, huntAt: 0,
      weavePhase: rand(0, Math.PI * 2), stride: rand(0.95, 1.05), turnRate: rand(0.86, 1.14)
    };
    bots.push(e);
  }
  entities.push(e);
  return e;
}

/* ------------------------------- inventory ------------------------------- */
function maxStackOf(id) {
  const def = ITEMS[id];
  if (!def) return 1;
  if (def.type === 'sword' || def.type === 'bow') return def.uses || 1;
  return def.stack || 1;
}
function defaultCountFor(id) {
  const def = ITEMS[id];
  if (!def) return 1;
  if (def.type === 'sword' || def.type === 'bow') return def.uses || 1;
  return 1;
}
function countItem(e, id) {
  let n = 0;
  for (const s of e.hotbar) if (s && s.id === id) n += s.count;
  return n;
}
function hasItem(e, id) { return countItem(e, id) > 0; }
function firstEmptySlot(e) { return e.hotbar.findIndex((s) => !s); }
function markPlayerInventoryDirty() { hotbarDirty = true; itemDirty = true; }

function addItem(e, id, count, opts = {}) {
  if (!e || !e.alive) return false;
  const def = ITEMS[id];
  if (!def) return false;

  if (id === 'armor') {
    const pts = Math.max(1, count || 1);
    const gained = Math.min(10 - e.armor, pts);
    if (gained <= 0) return false;
    e.armor += gained;
    if (e.isPlayer) {
      if (opts.countLoot !== false) { e.loot++; runStats.loot++; }
      showLootToast('armor', gained, opts.label || 'Shield points');
      if (!silentLoot) sfx.loot('rare');
    } else if (e.isRemoteHuman && !silentLoot) {
      netRemoteToast(e, 'armor', gained, opts.label || 'Shield points');
    }
    return true;
  }

  let remaining = count === undefined ? defaultCountFor(id) : count;
  const ms = maxStackOf(id);
  let added = 0, firstSlot = -1;
  // top up existing stacks first
  for (let i = 0; i < HOTBAR_SLOTS && remaining > 0; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id && s.count < ms) {
      const put = Math.min(ms - s.count, remaining);
      s.count += put; remaining -= put; added += put;
      if (firstSlot < 0) firstSlot = i;
      if (e.isPlayer) slotPopUntil[i] = performance.now() + 360;
    }
  }
  // then empty slots
  for (let i = 0; i < HOTBAR_SLOTS && remaining > 0; i++) {
    if (!e.hotbar[i]) {
      const put = Math.min(ms, remaining);
      e.hotbar[i] = { id, count: put };
      remaining -= put; added += put;
      if (firstSlot < 0) firstSlot = i;
      if (e.isPlayer) slotPopUntil[i] = performance.now() + 360;
    }
  }
  if (added <= 0) return false;

  if (e.isPlayer) {
    if (opts.countLoot !== false) { e.loot++; runStats.loot++; }
    markPlayerInventoryDirty();
    showLootToast(id, added, opts.label || null);
    const sel = e.hotbar[e.selected];
    const want = sel ? sel.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
    if (!silentLoot) sfx.loot(def.rarity);
  } else if (e.isRemoteHuman && !silentLoot) {
    netRemoteToast(e, id, added, opts.label || null);
  }
  autoSelectIfNeeded(e);
  return true;
}

function autoSelectIfNeeded(e) {
  if (e.hotbar[e.selected]) return;
  const idx = e.hotbar.findIndex(Boolean);
  e.selected = idx >= 0 ? idx : 0;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    const s = e.hotbar[e.selected];
    const want = s ? s.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
  }
}

function selectSlot(e, idx, opts = {}) {
  if (!e || idx < 0 || idx >= HOTBAR_SLOTS) return;
  const changed = e.selected !== idx;
  e.selected = idx;
  if (e.isPlayer && (changed || opts.force)) {
    markPlayerInventoryDirty();
    const s = e.hotbar[idx];
    const want = s ? s.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
    if (changed) sfx.select();
    if (typeof netClientSelChanged === 'function') netClientSelChanged();
  }
}

function consumeSelected(e, n = 1) {
  const slot = e.hotbar[e.selected];
  if (!slot) return false;
  slot.count -= n;
  const emptied = slot.count <= 0;
  if (emptied) e.hotbar[e.selected] = null;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    autoSelectIfNeeded(e);
  }
  return true;
}

function consumeItem(e, id, n = 1) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id) {
      const take = Math.min(s.count, n);
      s.count -= take;
      if (s.count <= 0) e.hotbar[i] = null;
      if (e.isPlayer) {
        markPlayerInventoryDirty();
        if (!e.hotbar[e.selected]) autoSelectIfNeeded(e);
      }
      return true;
    }
  }
  return false;
}

function removeSlotItem(e, idx) {
  const s = e.hotbar[idx];
  if (!s) return null;
  e.hotbar[idx] = null;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    autoSelectIfNeeded(e);
  }
  return s;
}

/* ---------------------------------- feed / toast helpers ------------------ */
function nameTag(e) {
  return `<span class="n-player" style="color:${e.isPlayer ? '#ffd35c' : (e.palette && e.palette.accent) || '#f1e8ff'}">${escapeHtml(e.name)}</span>`;
}
function clearFeed() { const f = $('kill-feed'); if (f) f.innerHTML = ''; }
function pushFeed(html, opts = {}) {
  if (typeof netOnFeed === 'function') netOnFeed(html, opts);
  const feed = $('kill-feed');
  if (!feed) return;
  const el = document.createElement('div');
  el.className = 'feed-item' + (opts.isEvent ? ' is-event' : '') + (opts.big ? ' is-big' : '');
  el.innerHTML = (opts.icon ? `<span class="fi-ico">${opts.icon}</span>` : '') + html;
  feed.appendChild(el);
  while (feed.children.length > 5) feed.removeChild(feed.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, opts.ttl || 6000);
}

function rarityName(r) {
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : 'Common';
}
function lootLabel(id, count) {
  const def = ITEMS[id];
  if (!def) return '';
  if (def.type === 'block') return `${rarityName(def.rarity)} · building blocks`;
  if (def.type === 'sword') return `${rarityName(def.rarity)} · ${def.damage} damage`;
  if (def.type === 'bow') return `${rarityName(def.rarity)} · ${count} arrows`;
  if (def.type === 'potion') return `${rarityName(def.rarity)} · drink me`;
  if (def.type === 'food') return `${rarityName(def.rarity)} · +${def.heal} health`;
  return `${rarityName(def.rarity)} · ${def.type === 'armor' ? 'shield' : 'gadget'}`;
}
function showLootToast(id, count, label) {
  if (silentLoot) return;
  const toasts = $('loot-toasts');
  if (!toasts) return;
  const def = ITEMS[id];
  if (!def) return;
  const el = document.createElement('div');
  el.className = `loot-toast rarity-${def.rarity}`;
  const title = def.name + (count > 1 ? ` ×${count}` : '');
  el.innerHTML =
    `<span class="toast-ico">${ICONS[id] || ICONS.star}</span>` +
    `<span class="toast-copy"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(label || lootLabel(id, count))}</span></span>`;
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.removeChild(toasts.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3300);
}
function showFullToast(id, count) {
  const now = performance.now();
  if (now - lastFullToastAt < 900) return;
  lastFullToastAt = now;
  showLootToast(id, count || 1, 'Hotbar full — that loot slipped away');
}

/* --------------------------------- loot rolls ----------------------------- */
function rollLootForEntity(e) {
  // small chance for armor points to be welded on directly
  if (e.armor < 10 && Math.random() < 0.115) {
    const ok = addItem(e, 'armor', Math.random() < 0.3 ? 2 : 1);
    return { added: ok, rarity: 'rare', id: 'armor' };
  }
  const entry = rollLootTable();
  let id = entry.id;
  // Block drops keep topping up whichever block type you already carry, so you
  // never end up juggling three half-stacks of stone/plank/ice.
  if (ITEMS[id].type === 'block') {
    const held = e.hotbar.find((s) => s && ITEMS[s.id] && ITEMS[s.id].type === 'block');
    if (held) id = held.id;
  }
  const def = ITEMS[id];
  let count;
  if (entry.count !== undefined) count = entry.count;
  else if (def.type === 'sword' || def.type === 'bow') count = def.uses;
  else count = 1;
  let ok = addItem(e, id, count);
  if (!ok && e.bot && botMakeRoomFor(e, id)) ok = addItem(e, id, count);
  if (!ok && e.isPlayer) showFullToast(id, count);
  else if (!ok && e.isRemoteHuman) netRemoteFull(e, id, count);
  return { added: ok, rarity: def.rarity, id };
}
function giveStartingLoot(e) {
  // one item only at spawn — everything else arrives one drop at a time
  addItem(e, choice(['stone', 'plank', 'ice']), 16);
}
function spawnLootSparkle(e) {
  if (typeof netOnLootSparkle === 'function') netOnLootSparkle(e);
  const cols = theme.id === 'frost' ? ['#d9f7ff', '#7fe6ff', '#ffffff', '#ffd35c'] : theme.id === 'cosmic' ? ['#ffd35c', '#b48cff', '#7fe8ff', '#ffffff'] : ['#ffe394', '#ffd35c', '#ffab45', '#fff5cc'];
  sparks.burst(new THREE.Vector3(e.x, e.y + 1.1, e.z), 7, cols, 2.2, { gravity: 2.5, life: 0.65, radius: 0.5, up: 1.3 });
}

/* ---------------------------------- HUD ---------------------------------- */
function initHudSkeleton() {
  const hearts = $('hearts');
  let html = '';
  for (let i = 0; i < 10; i++) {
    html += `<span class="heart"><span class="heart-bg">${ICONS.heart}</span><span class="heart-fill" style="width:100%">${ICONS.heart}</span></span>`;
  }
  hearts.innerHTML = html;
  heartsEls = Array.from(hearts.querySelectorAll('.heart-fill'));

  const armor = $('armor-row');
  let ah = `<span class="armor-shield" aria-hidden="true">${ICONS.armor}</span>`;
  for (let i = 0; i < 10; i++) ah += `<span class="armor-pip" data-pip="${i}"></span>`;
  ah += `<span class="armor-text" id="armor-text">NO ARMOR</span>`;
  armor.innerHTML = ah;
  armorPips = Array.from(armor.querySelectorAll('.armor-pip'));

  hotbarDirty = true; itemDirty = true;
  lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };
}

function renderHotbar() {
  const bar = $('hotbar');
  if (!bar || !player) return;
  const now = performance.now();
  let html = '';
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = player.hotbar[i];
    const sel = player.selected === i;
    if (!s) {
      html += `<button type="button" class="hotbar-slot is-empty${sel ? ' is-selected' : ''}" data-slot="${i}" title="Empty slot"><span class="hotbar-key">${i + 1}</span><span class="hotbar-empty-dot"></span></button>`;
      continue;
    }
    const def = ITEMS[s.id];
    if (!def) continue;
    const pop = slotPopUntil[i] > now;
    const hasDur = def.type === 'sword' || def.type === 'bow';
    const durPct = hasDur ? clamp((s.count / (def.uses || 1)) * 100, 0, 100) : 0;
    html += `<button type="button" class="hotbar-slot rarity-${def.rarity}${sel ? ' is-selected' : ''}${pop ? ' is-pop' : ''}${hasDur ? ' has-dur' : ''}" data-slot="${i}" title="${escapeHtml(def.name)}" style="color:${def.color ? `rgb(${def.color})` : '#fff'}">` +
      `<span class="hotbar-key">${i + 1}</span>` +
      `<span class="slot-icon">${ICONS[s.id] || ''}</span>` +
      (hasDur ? `<span class="hotbar-dur"><i style="width:${durPct.toFixed(0)}%"></i></span>` : '') +
      `<span class="hotbar-count">${s.count}</span>` +
      `</button>`;
  }
  bar.innerHTML = html;
  hotbarDirty = false;
  updateItemInfo();
}

function updateItemInfo() {
  if (!player) return;
  const nameEl = $('item-info-name');
  const rarEl = $('item-info-rarity');
  const descEl = $('item-info-desc');
  const s = player.hotbar[player.selected];
  if (!s) {
    nameEl.textContent = 'Empty Slot';
    rarEl.className = 'rarity-pill common';
    rarEl.textContent = 'Empty';
    descEl.textContent = 'Grab loot drops every 3 seconds — something always lands in your hotbar.';
  } else {
    const def = ITEMS[s.id];
    nameEl.textContent = def.name + (s.count > 1 ? ` ×${s.count}` : '');
    rarEl.className = `rarity-pill ${def.rarity}`;
    rarEl.textContent = rarityName(def.rarity);
    let extra = '';
    if (def.type === 'sword') extra = ` Uses left: ${s.count}.`;
    else if (def.type === 'bow') extra = ` Arrows left: ${s.count}.`;
    else if (def.type === 'totem') extra = ` You carry ${countItem(player, 'totem')} totem${countItem(player, 'totem') > 1 ? 's' : ''}.`;
    else if (def.type === 'remote') extra = ` You carry ${s.count}. Throw it, then left-click again to boom.`;
    descEl.textContent = def.desc + extra;
  }
  itemDirty = false;
}

function fmtEffectTime(t) { return t >= 1 ? `${Math.ceil(t)}s` : ''; }
function updateVitalsHud() {
  if (!player) return;
  const hp = Math.max(0, player.hp);
  if (lastHudStats.hp !== hp) {
    for (let i = 0; i < heartsEls.length; i++) {
      const f = clamp((hp - i * 2) / 2, 0, 1);
      heartsEls[i].style.width = (f * 100).toFixed(1) + '%';
    }
    $('hp-text').textContent = `${Math.ceil(hp)} / ${player.maxHp}`;
    const low = hp <= 6 && player.alive;
    const hearts = $('hearts');
    if (lastHudStats.low !== low) {
      hearts.classList.toggle('is-low', low);
      $('low-hp-vignette').classList.toggle('is-active', low && (matchState === 'playing' || matchState === 'countdown') && player.alive);
      lastHudStats.low = low;
    }
    lastHudStats.hp = hp;
  }
  if (lastHudStats.armor !== player.armor) {
    const row = $('armor-row');
    row.classList.toggle('is-empty', player.armor <= 0);
    for (let i = 0; i < armorPips.length; i++) armorPips[i].classList.toggle('is-on', i < player.armor);
    const txt = $('armor-text');
    if (txt) txt.textContent = player.armor > 0 ? `IRON ARMOR ${player.armor} / 10` : 'NO ARMOR';
    lastHudStats.armor = player.armor;
  }
  const ef = player.effects;
  const active = [];
  if (ef.speed > 0.05) active.push(['e-speed', 'speed', `SPEED ${fmtEffectTime(ef.speed)}`]);
  if (ef.jump > 0.05) active.push(['e-jump', 'jump', `JUMP ${fmtEffectTime(ef.jump)}`]);
  if (ef.regen > 0.05) active.push(['e-regen', 'regen', `REGEN ${fmtEffectTime(ef.regen)}`]);
  if (ef.chaos > 0.05) active.push(['e-chaos', 'chaos', `CHAOS ${fmtEffectTime(ef.chaos)}`]);
  if (ef.slow > 0.05) active.push(['e-bad', 'slowness', `SLOWED ${fmtEffectTime(ef.slow)}`]);
  if (ef.weak > 0.05) active.push(['e-bad', 'skull', `WEAKENED ${fmtEffectTime(ef.weak)}`]);
  if (ef.poison > 0.05) active.push(['e-bad', 'poison', `POISON ${fmtEffectTime(ef.poison)}`]);
  const sig = active.map((a) => a[2]).join('|');
  if (sig !== lastHudStats.effSig) {
    lastHudStats.effSig = sig;
    const wrap = $('effects');
    wrap.innerHTML = active.map((a) => `<span class="effect-chip ${a[0]}">${ICONS[a[1]] || ''}<span>${a[2]}</span></span>`).join('');
  }
}

function announce(title, sub, duration = 1900, scope) {
  if (typeof netOnAnnounce === 'function') netOnAnnounce(title, sub, duration, scope);
  const el = $('announce');
  if (!el) return;
  clearTimeout(announceTimer);
  el.innerHTML = `${escapeHtml(title)}${sub ? `<small>${escapeHtml(sub)}</small>` : ''}`;
  el.classList.remove('is-hidden');
  // restart CSS animation
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  announceTimer = setTimeout(() => { el.classList.add('is-hidden'); }, duration - 60);
}

function restartCssAnim(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  if (className) el.classList.add(className);
}

/* transient crosshair states */
let crosshairTransientUntil = 0;
let crosshairTransientClass = 'is-hit';
function flashCrosshair(cls, ms = 180) {
  const ch = $('crosshair');
  if (!ch) return;
  ch.classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  ch.classList.add(cls);
  crosshairTransientClass = cls;
  crosshairTransientUntil = performance.now() + ms;
}
