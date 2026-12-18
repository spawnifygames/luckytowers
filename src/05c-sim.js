/* ==========================================================================
   08 · events, loot distribution and per-frame simulation
   ========================================================================== */

const EVENT_DEFS = {
  chest:       { title: 'SUPPLY CHEST',  sub: 'First to the golden platform grabs top-tier loot!', tone: '',        icon: 'chest',        duration: 26 },
  double:      { title: 'DOUBLE LOOT',   sub: 'Loot is dropping twice as fast!',                   tone: 'tone-cyan', icon: 'double',       duration: 15 },
  jump:        { title: 'JUMP BOOST',    sub: 'Everyone jumps higher. Go bounce on someone!',     tone: 'tone-green', icon: 'jump',        duration: 14 },
  lava:        { title: 'RISING LAVA',   sub: 'The lava is climbing. Get off the low ground!',    tone: 'tone-orange', icon: 'lava',       duration: 24 },
  bombardment: { title: 'BOMBARDMENT',   sub: 'Primed bombs at everyone\'s feet — RUN!',           tone: 'tone-red',  icon: 'bouncy_bomb', duration: 8 }
};

function showEventBanner(type, title, sub, tone, icon, duration) {
  const b = $('event-banner');
  if (!b) return;
  b.className = 'event-banner' + (tone ? ' ' + tone : '');
  $('event-banner-icon').innerHTML = icon;
  $('event-banner-title').textContent = title;
  $('event-banner-sub').textContent = sub;
  $('event-banner-timer').textContent = Math.ceil(duration) + 's';
  void b.offsetWidth;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
}
function hideEventBanner() {
  const b = $('event-banner');
  if (b) { b.classList.add('is-hidden'); b.style.animation = ''; }
}

function activeAliveCount() {
  let n = 0;
  for (const e of entities) if (e.alive && !e.attract) n++;
  return n;
}

function scheduleNextEvent(min, max) {
  nextEventAt = matchTime + rand(min === undefined ? 15 : min, max === undefined ? 23 : max);
}

function triggerRandomEvent(forced) {
  if (matchMode !== 'match' || (matchState !== 'playing' && !forced)) return false;
  if (activeEvent) endEvent(true);
  let pool = ['chest', 'double', 'jump', 'bombardment'];
  if (!lavaEventUsed && lavaY <= theme.baseLavaY + 0.5) pool.push('lava');
  let choices = pool.filter((t) => t !== lastEventType);
  if (!choices.length) choices = pool;
  let type = forced && EVENT_DEFS[forced] ? forced : choice(choices);
  if (type === 'lava' && lavaEventUsed && !forced) type = 'double';
  beginEvent(type);
  return true;
}

function beginEvent(type) {
  const def = EVENT_DEFS[type];
  if (!def) return;
  let title = def.title, sub = def.sub, tone = def.tone, icon = ICONS[def.icon] || ICONS.star, duration = def.duration;
  eventState = { type, startedAt: matchTime, endAt: matchTime + duration, duration };
  activeEvent = type;
  lastEventType = type;

  if (type === 'double') {
    doubleLootActive = true;
    sub = `Loot is dropping every 1.5 seconds for ${duration}s!`;
  } else if (type === 'jump') {
    jumpBoostActive = true;
  } else if (type === 'lava') {
    lavaEventUsed = true;
    lavaRiseActive = true; lavaReceding = false;
    title = theme.id === 'og' ? 'RISING LAVA' : theme.id === 'frost' ? 'FREEZING TIDE' : 'RISING VOID';
    sub = `The ${theme.liquidName} is climbing. Get off the low ground!`;
    announce(title + '!', `The ${theme.liquidName} is rising!`, 2100);
    sfx.alarm();
  } else if (type === 'chest') {
    spawnChest();
    announce('SUPPLY CHEST!', 'First to the golden platform wins the loot', 2100);
    sfx.alarm();
  } else if (type === 'bombardment') {
    bombardCharges = [];
    for (const e of entities) {
      if (e.alive && !e.attract) bombardCharges.push({ at: worldTime + rand(0, 0.45), target: e, fuse: 3.0 });
    }
    announce('BOMBARDMENT!', 'Primed bombs are landing — keep moving!', 2100);
    sfx.alarm();
  }
  if (eventState) eventState.banner = { type, title, sub, tone, icon, duration };
  showEventBanner(type, title, sub, tone, icon, duration);
  pushFeed(`<b>${escapeHtml(title)}</b> <span class="feed-dim">— ${escapeHtml(sub)}</span>`, { icon, isEvent: true, ttl: 5200 });
}

function endEvent(silent) {
  if (!activeEvent) return;
  const type = activeEvent;
  if (type === 'double') {
    doubleLootActive = false;
    if (lootClock > 1.5) lootClock = 1.5;
  } else if (type === 'jump') {
    jumpBoostActive = false;
  } else if (type === 'lava') {
    lavaRiseActive = false; lavaReceding = true;
  } else if (type === 'chest') {
    if (chestState && !chestState.opened) {
      pushFeed(`The <b>Supply Chest</b> sank back into the arena...`, { icon: ICONS.chest, isEvent: true, ttl: 4500 });
    }
    removeChest(false);
  } else if (type === 'bombardment') {
    bombardCharges = [];
  }
  activeEvent = null;
  eventState = null;
  hideEventBanner();
  if (!silent) {
    if (endgameActive) scheduleNextEvent(4, 7);
    else scheduleNextEvent(14, 22);
  }
}

function updateEvents(dt) {
  // the tide slowly recedes once a rising-liquid event is over
  if (lavaReceding && !lavaRiseActive) {
    if (lavaY > theme.baseLavaY) lavaY = Math.max(theme.baseLavaY, lavaY - 2.6 * dt);
    else lavaReceding = false;
  }

  // ---- anti-stall endgame ------------------------------------------------
  // If nobody has been eliminated for a while (turtling on bridges / hiding on
  // high towers), or the match drags past ~100s, the arena starts collapsing:
  // bombardments keep raining down until somebody falls.
  const aliveNow = activeAliveCount();
  if (matchState === 'playing' && aliveNow >= 2 && !endgameActive) {
    const quiet = matchTime - lastElimAt;
    if ((matchTime >= 32 && quiet >= 26) || matchTime >= 100) {
      endgameActive = true;
      announce('THE TOWERS ARE COLLAPSING!', 'Bombardments incoming — nowhere left to hide!', 2400);
      pushFeed('<b>THE TOWERS ARE COLLAPSING!</b> <span class="feed-dim">— the arena starts shelling the stragglers</span>', { icon: ICONS.bouncy_bomb, isEvent: true, ttl: 5600 });
      sfx.alarm();
      if (activeEvent && activeEvent !== 'bombardment') endEvent(true);
      nextEventAt = Math.min(nextEventAt, matchTime + 0.8);
    }
  }
  if (matchState === 'playing' && aliveNow < 2) endgameActive = false;

  // Collapse shelling: while the endgame is on, the collapsing towers lob
  // heavy shells at every straggler. These hit harder, cover a wider area and
  // ramp up in pace, so two survivors can't just keep side-stepping one small
  // bomb forever — the match always resolves.
  if (matchState === 'playing' && endgameActive && aliveNow >= 2) {
    if (endgameNextShellAt <= 0) endgameNextShellAt = matchTime + 0.9;
    if (matchTime >= endgameNextShellAt) {
      const ramp = Math.min(1, endgameShellCount / 8);
      endgameShellCount++;
      endgameNextShellAt = matchTime + 2.5 - ramp * 1.05;   // 2.5s -> ~1.45s between waves
      for (const e of entities) {
        if (!e.alive || e.attract || e.y < TOP_Y - 6) continue;
        const lead = (e.isPlayer || e.isRemoteHuman) ? 0.25 : 0.5;              // slight lead on moving targets
        spawnBomb(null, {
          owner: null, eventBomb: true, collapse: true,
          x: e.x + e.vx * lead + rand(-0.3, 0.3), y: e.y + 0.5, z: e.z + e.vz * lead + rand(-0.3, 0.3),
          velocity: new THREE.Vector3(rand(-0.6, 0.6), rand(1.3, 2.1), rand(-0.6, 0.6)),
          fuse: 2.45 - ramp * 0.5
        });
      }
    }
  } else if (!endgameActive || aliveNow < 2) {
    endgameNextShellAt = 0; endgameShellCount = 0;
  }

  if (matchState === 'playing' && !activeEvent && matchTime >= nextEventAt) {
    if (aliveNow >= 2) {
      if (endgameActive) {
        const pick = Math.random() < 0.45 ? 'lava' : 'bombardment';
        beginEvent(pick);
        if (pick === 'bombardment') eventState.endAt = matchTime + 6.5;
      } else triggerRandomEvent();
    } else scheduleNextEvent(6, 10);
  }

  // bomb drops from Bombardment
  if (bombardCharges.length) {
    for (let i = bombardCharges.length - 1; i >= 0; i--) {
      const c = bombardCharges[i];
      if (worldTime < c.at) continue;
      bombardCharges.splice(i, 1);
      const t = c.target;
      if (!t || !t.alive) continue;
      spawnBomb(null, {
        owner: null, eventBomb: true,
        x: t.x + rand(-0.2, 0.2), y: t.y + 0.45, z: t.z + rand(-0.2, 0.2),
        velocity: new THREE.Vector3(t.vx * 0.25 + rand(-1.2, 1.2), rand(1.6, 2.8), t.vz * 0.25 + rand(-1.2, 1.2)),
        fuse: c.fuse
      });
    }
  }

  if (!eventState || !activeEvent) return;

  if (activeEvent === 'lava' && lavaRiseActive) {
    lavaY = Math.min(38.9, lavaY + 1.15 * dt);
  }
  // hard failsafe: a match that somehow survives three minutes is flooded out
  if (matchState === 'playing' && matchTime > 180) {
    lavaY = Math.min(TOP_Y + 0.8, lavaY + 0.9 * dt);
  }
  if (activeEvent === 'chest') {
    if (chestState) {
      if (!chestState.opened) updateChestClaims();
      if (activeEvent !== 'chest') return;
    }
  }
  if (matchState === 'ended' || !eventState) return;
  const remain = Math.max(0, eventState.endAt - matchTime);
  const timerEl = $('event-banner-timer');
  if (timerEl) timerEl.textContent = Math.ceil(remain) + 's';
  if (matchTime >= eventState.endAt) endEvent();
}

function updateChestClaims() {
  if (!chestState || chestState.opened) return;
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    if (Math.hypot(e.x - chestState.x, e.z - chestState.z) < 1.45 && Math.abs(e.y - TOP_Y) < 1.7) {
      claimChest(e);
      return;
    }
  }
}

function distributeLoot() {
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    rollLootForEntity(e);
    spawnLootSparkle(e);
  }
}

function updateWorldVisuals(dt) {
  worldTime += dt;
  if (sky) sky.material.uniforms.uTime.value = worldTime;
  if (liquid) {
    liquid.mat.uniforms.uTime.value = worldTime;
    liquid.mesh.position.y = lavaY + Math.sin(worldTime * 1.25) * 0.025;
  }
  if (ambient) ambient.update(dt, worldTime, lavaY);
  if (sparks) sparks.update(dt);
  updateEffectsList(dt);

  if (chestObject && chestState) {
    const bob = Math.sin(worldTime * 2.3) * 0.07;
    chestObject.group.position.y = TOP_Y + 0.06 + bob;
    chestObject.group.rotation.y = worldTime * 0.55;
    if (chestObject.lid) chestObject.lid.rotation.x = -0.28 + Math.sin(worldTime * 2.3 + 0.8) * 0.07;
    chestObject.beamMat.opacity = 0.1 + 0.05 * (0.5 + 0.5 * Math.sin(worldTime * 3.1));
    chestObject.light.intensity = 2.6 + Math.sin(worldTime * 4.2) * 0.9;
  }

  for (const e of entities) updateHumanoid(e, dt);
  if (cages.length) {
    for (const g of cages) {
      if (g.userData.glassMat) g.userData.glassMat.opacity = 0.2 + 0.06 * Math.sin(worldTime * 3.2);
    }
  }
}

function simulatePlaying(dt) {
  if (typeof netIsClient === 'function' && netIsClient()) { simulateClientNet(dt); return; }
  matchTime += dt;
  lootClock += dt;
  const interval = doubleLootActive ? 1.5 : 3.0;
  let guard = 0;
  while (lootClock >= interval && guard++ < 3) {
    lootClock -= interval;
    distributeLoot();
  }

  updateEvents(dt);
  if (matchState !== 'playing') return;

  // player input -> wish velocity (also syncs view direction)
  if (player && player.alive) updatePlayerControl(dt);

  // bot decisions
  for (const b of bots) {
    if (b.alive) updateBot(b, dt);
  }

  // remote human players (host-authoritative): drive their entities from net input
  if (typeof updateRemoteHumans === 'function') updateRemoteHumans(dt);

  // status effects + physics
  const list = entities.slice();
  for (const e of list) {
    if (!e.alive || e.attract) continue;
    updateEntityEffects(e, dt);
    if (!e.alive) continue;
    if (matchState === 'ended') break;
    stepEntityPhysics(e, dt);
  }
  if (matchState === 'ended') return;

  updateProjectiles(dt);
  if (matchState === 'ended') return;

  // chest claim check (in case a player walked onto the platform)
  if (chestState && !chestState.opened) updateChestClaims();

  // safety: if everyone somehow perished at once
  if (matchState === 'playing') {
    const alive = entities.filter((e) => e.alive && !e.attract);
    if (alive.length === 0) endMatch(null);
  }
}
