/* ==========================================================================
   05 · using items, projectiles, explosions, damage and death
   ========================================================================== */

const _eye = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tmpV = new THREE.Vector3();

function entityEye(e, out) {
  out = out || new THREE.Vector3();
  return out.set(e.x, e.y + ((e.isPlayer || e.isRemoteHuman) ? EYE_HEIGHT : 1.52), e.z);
}
function getLookDir(e, out) {
  out = out || new THREE.Vector3();
  let yaw = e.yaw, pitch = e.pitch;
  if (e.isPlayer) { yaw = camYaw; pitch = camPitch; }
  const cp = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
}
function botDamageMult(e) {
  return e && (e.isPlayer || e.isRemoteHuman) ? 1 : DIFFICULTY[save.difficulty].dmg;
}

/* ------------------------------- ray casting ----------------------------- */
// tiny positive bias keeps rays fired exactly along a grid line (e.g. straight +Z
// from the centre of a pillar) inside the cell the player is looking into
function cellFloor(v) { return Math.floor(v + 1e-6); }
function raycastBlocks(origin, dir, maxDist) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const dx = dir.x / len, dy = dir.y / len, dz = dir.z / len;
  const step = 0.04;
  let px = origin.x, py = origin.y, pz = origin.z;
  for (let t = 0.04; t <= maxDist; t += step) {
    const x = origin.x + dx * t, y = origin.y + dy * t, z = origin.z + dz * t;
    const cx = cellFloor(x), cy = Math.floor(y), cz = cellFloor(z);
    if (world.has(cx, cy, cz)) {
      const pcx = cellFloor(px), pcy = Math.floor(py), pcz = cellFloor(pz);
      let nx = 0, ny = 0, nz = 0;
      const ax = pcx !== cx, ay = pcy !== cy, az = pcz !== cz;
      if (ax && ay && az) {
        if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) >= Math.abs(dz)) { nx = pcx < cx ? -1 : 1; }
        else if (Math.abs(dy) >= Math.abs(dz)) { ny = pcy < cy ? -1 : 1; }
        else { nz = pcz < cz ? -1 : 1; }
      } else {
        if (ax) nx = pcx < cx ? -1 : 1;
        if (ay) ny = pcy < cy ? -1 : 1;
        if (az) nz = pcz < cz ? -1 : 1;
      }
      if (!nx && !ny && !nz) {
        if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) >= Math.abs(dz)) nx = dx > 0 ? -1 : 1;
        else if (Math.abs(dy) >= Math.abs(dz)) ny = dy > 0 ? -1 : 1;
        else nz = dz > 0 ? -1 : 1;
      }
      return { x: cx, y: cy, z: cz, nx, ny, nz, dist: t, rec: world.get(cx, cy, cz) };
    }
    px = x; py = y; pz = z;
  }
  return null;
}

function blockIntersectsEntity(x, y, z, ignoreEntity) {
  const bx0 = x, bx1 = x + 1, by0 = y, by1 = y + 1, bz0 = z, bz1 = z + 1;
  for (const e of entities) {
    if (!e.alive || e === ignoreEntity || e.attract) continue;
    if (e.x + PLAYER_RADIUS > bx0 && e.x - PLAYER_RADIUS < bx1 &&
        e.z + PLAYER_RADIUS > bz0 && e.z - PLAYER_RADIUS < bz1 &&
        e.y + 1.78 > by0 && e.y + 0.02 < by1) return e;
  }
  return null;
}

/* "Bridge assist": looking down past the edge of the floor you're standing on
   extends that floor one cell at the same level (aim at the gap, click, walk on). */
function findBridgeAssist(e, eye, dir) {
  if (!e || !e.onGround) return null;
  if (dir.y > -0.4) return null;
  const fy = Math.floor(e.y - 0.02);
  const planeY = fy + 1;
  const tPlane = (planeY - eye.y) / dir.y;
  if (!(tPlane > 0.2)) return null;
  const hl = Math.hypot(dir.x, dir.z);
  if (hl < 0.06) return null;
  const ux = dir.x / hl, uz = dir.z / hl;
  const distPlane = tPlane * hl;
  if (distPlane > REACH - 0.3) return null;
  // a solid block in the way of the crosshair blocks the assist
  if (raycastBlocks(eye, dir, Math.min(tPlane + 0.04, REACH))) return null;
  const ownX = cellFloor(e.x), ownZ = cellFloor(e.z);
  const maxS = Math.min(REACH - 0.4, distPlane + 0.9);
  const steps = Math.max(1, Math.ceil(maxS / 0.2));
  let lastKey = '';
  for (let i = 1; i <= steps; i++) {
    const s = (i / steps) * maxS;
    const cx = cellFloor(e.x + ux * s), cz = cellFloor(e.z + uz * s);
    const key = cx + ',' + cz;
    if (key === lastKey) continue;
    lastKey = key;
    if (cx === ownX && cz === ownZ) continue;
    if (cx < -46 || cx > 46 || cz < -46 || cz > 46 || fy < 0 || fy > TOP_Y + 26) continue;
    if (world.has(cx, fy, cz)) continue;
    const support = world.has(cx + 1, fy, cz) || world.has(cx - 1, fy, cz) ||
                    world.has(cx, fy, cz + 1) || world.has(cx, fy, cz - 1);
    if (!support) continue;
    const ddx = cx + 0.5 - eye.x, ddy = fy + 0.5 - eye.y, ddz = cz + 0.5 - eye.z;
    if (Math.hypot(ddx, ddy, ddz) > REACH) continue;
    if (blockIntersectsEntity(cx, fy, cz, e)) continue;
    return { x: cx, y: fy, z: cz };
  }
  return null;
}

function canPlaceBlockAt(x, y, z, ignoreEntity) {
  if (x < -46 || x > 46 || z < -46 || z > 46 || y < 0 || y > TOP_Y + 26) return false;
  if (world.has(x, y, z)) return false;
  if (blockIntersectsEntity(x, y, z, ignoreEntity)) return false;
  return true;
}

function placeWorldBlock(e, x, y, z, type, opts = {}) {
  if (!canPlaceBlockAt(x, y, z, opts.ignoreEntity || e)) return null;
  const rec = world.addBlock(x, y, z, type, { source: e, kind: opts.kind || 'placed', expiresAt: opts.expiresAt || 0 });
  if (!rec) return null;
  e.blocksPlaced = (e.blocksPlaced || 0) + 1;
  if (e.isPlayer) runStats.blocksPlaced = e.blocksPlaced;
  return rec;
}

/* ------------------------------- item usage ------------------------------ */
function applyPotionEffect(e, kind, duration) {
  if (kind === 'speed') { e.effects.speed = Math.max(e.effects.speed, duration); return '+Speed'; }
  if (kind === 'jump') { e.effects.jump = Math.max(e.effects.jump, duration); return '+Jump'; }
  if (kind === 'regen') { e.effects.regen = Math.max(e.effects.regen, duration); return '+Regen'; }
  if (kind === 'armor') { e.armor = Math.min(10, e.armor + 3); return '+Armor'; }
  return '';
}
function applyChaosPotion(e) {
  const buffs = shuffle(['speed', 'jump', 'regen', 'armor']).slice(0, 2);
  const debuff = choice(['slow', 'weak', 'poison']);
  const labels = [];
  for (const b of buffs) {
    const lbl = applyPotionEffect(e, b, b === 'speed' || b === 'jump' ? 10 : 8);
    if (lbl) labels.push(lbl);
  }
  if (debuff === 'slow') { e.effects.slow = Math.max(e.effects.slow, 6); labels.push('-Slow'); }
  else if (debuff === 'weak') { e.effects.weak = Math.max(e.effects.weak, 8); labels.push('-Weak'); }
  else { e.effects.poison = Math.max(e.effects.poison, 6); e.poisonSource = null; labels.push('-Poison'); }
  e.effects.chaos = Math.max(e.effects.chaos, 9);
  if (e.isPlayer) {
    pushFeed(`Chaos Potion: <b>${labels.join(' ')}</b>`, { icon: ICONS.chaos, isEvent: true });
  }
}

function useSelectedItem(e, opts = {}) {
  if (!e || !e.alive) return false;
  const slot = e.hotbar[e.selected];
  if (!slot) return false;
  const def = ITEMS[slot.id];
  if (!def) return false;
  if (def.type === 'totem') {
    if (e.isPlayer && !opts.silent) sfx.select();
    return false;
  }
  // A primed Moonstone Charge takes priority: click again to detonate.
  if (def.type === 'remote' && e.remote && !e.remote.dead) {
    if (e.isPlayer || e.isRemoteHuman) { detonateRemoteProjectile(e.remote, e); return true; }
    return false;
  }
  if (e.attackCooldown > 0) return false;

  const eye = entityEye(e, _eye.clone());
  const dir = getLookDir(e, _dir.clone());
  const id = slot.id;

  if (def.type === 'block') {
    const hit = raycastBlocks(eye, dir, REACH);
    let tx, ty, tz, rec = null;
    if (hit) {
      tx = hit.x + hit.nx; ty = hit.y + hit.ny; tz = hit.z + hit.nz;
      rec = placeWorldBlock(e, tx, ty, tz, def.blockType, { ignoreEntity: null });
    }
    if (!rec) {
      const a = findBridgeAssist(e, eye, dir);
      if (!a) return false;
      tx = a.x; ty = a.y; tz = a.z;
      rec = placeWorldBlock(e, tx, ty, tz, def.blockType, { kind: 'placed', ignoreEntity: null });
      if (!rec) return false;
    }
    consumeSelected(e, 1);
    e.attackCooldown = 0.16;
    e.attackAnim = 1;
    e.model.swing = 1;
    if (e.isPlayer) {
      sfx.place();
      flashCrosshair('is-build', 140);
      spawnBlockSparks(tx, ty, tz, def.blockType, 6);
    } else if (e.isRemoteHuman) {
      sfx.place();
    }
    return true;
  }

  if (def.type === 'sword') {
    e.attackCooldown = def.cooldown * (e.isPlayer ? 1 : 0.95);
    e.attackAnim = 1;
    e.model.swing = 1;
    sfx.swing();
    let best = null, bestScore = -Infinity;
    for (const t of entities) {
      if (!t.alive || t === e || t.attract) continue;
      const dx = t.x - eye.x, dy = (t.y + 1.0) - eye.y, dz = t.z - eye.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 3.75) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (dist || 1);
      const need = dist < 1.8 ? 0.1 : 0.48;
      if (dot < need) continue;
      const score = dot * 2 - dist * 0.2;
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (!best) return true;
    const dmg = def.damage * botDamageMult(e);
    const hitPos = new THREE.Vector3(best.x, best.y + 1.05, best.z);
    sparks.burst(hitPos, 10, ['#fff3c4', '#ffd35c', '#ffffff'], 3.4, { gravity: 12, life: 0.45, radius: 0.35 });
    if (e.isPlayer) sfx.hit();
    damageEntity(best, dmg, e, { knockback: def.knockback, cause: 'sword' });
    if (e.isPlayer) flashCrosshair(best.hp <= 0 ? 'is-kill' : 'is-hit', 230);
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'bow') {
    e.attackCooldown = def.cooldown;
    e.attackAnim = 1;
    e.model.swing = 1;
    sfx.bow();
    spawnArrow(e, dir, { damage: def.damage });
    consumeSelected(e, 1);
    if (e.isPlayer) { vmState.kick = Math.min(1, vmState.kick + 0.5); cameraShake = Math.max(cameraShake, 0.06); }
    return true;
  }

  if (def.type === 'food') {
    if (e.hp >= e.maxHp - 0.01) {
      if (e.isPlayer) sfx.select();
      return false;
    }
    const healed = Math.min(def.heal, e.maxHp - e.hp);
    e.hp += healed;
    e.hpBarDirty = true;
    e.attackCooldown = 0.5;
    e.attackAnim = 1;
    if (e.isPlayer || e.isRemoteHuman) sfx.eat();
    sparks.burst(new THREE.Vector3(e.x, e.y + 1.2, e.z), 8, ['#8cffab', '#ff8d91', '#ffe59a'], 1.8, { gravity: -2.5, life: 0.7, radius: 0.35, up: 0.8 });
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'potion') {
    e.attackCooldown = 0.75;
    e.attackAnim = 1;
    if (e.isPlayer || e.isRemoteHuman) sfx.drink();
    if (def.potion === 'chaos') applyChaosPotion(e);
    else applyPotionEffect(e, def.potion, def.duration || 8);
    sparks.burst(new THREE.Vector3(e.x, e.y + 1.25, e.z), 10,
      def.potion === 'speed' ? ['#63e6ff', '#c8f7ff'] : def.potion === 'jump' ? ['#7dffa8', '#e6ffe9'] : ['#ff7ad1', '#ffd35c', '#8cecff'],
      2, { gravity: -2.2, life: 0.75, radius: 0.35, up: 0.5 });
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'updraft') {
    e.attackCooldown = 0.8;
    e.vy = Math.max(e.vy + 2.6, 13.6 * (theme.id === 'cosmic' ? 0.92 : 1));
    e.onGround = false;
    e.jumpQueued = false;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnRingEffect(e.x, e.y + 0.15, e.z, 0x8cecff, 2.6, 0.45);
    sparks.burst(new THREE.Vector3(e.x, e.y + 0.3, e.z), 22, ['#bff6ff', '#7be4ff', '#ffffff'], 3.2, { gravity: -3.5, life: 0.85, radius: 0.55, up: 3.4 });
    sfx.updraft();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'snowdash') {
    e.attackCooldown = 0.9;
    e.attackAnim = 1;
    let fx = dir.x, fz = dir.z;
    const fl = Math.hypot(fx, fz);
    if (fl < 0.05) { fx = -Math.sin(e.yaw); fz = -Math.cos(e.yaw); }
    else { fx /= fl; fz /= fl; }
    e.vx = fx * 17.5;
    e.vz = fz * 17.5;
    e.vy = Math.max(e.vy, 2.7);
    e.onGround = false;
    e.knockTimer = 0.26;
    e.model.swing = 1;
    const originP = new THREE.Vector3(e.x, e.y + 0.9, e.z);
    sparks.burst(originP, 28, theme.id === 'frost' ? ['#e8fcff', '#8fe8ff', '#ffffff'] : ['#d5f6ff', '#7ee7ff', '#ffffff', '#b3e8ff'], 4.5, { gravity: 4, life: 0.5, radius: 0.4, up: 0.6 });
    spawnRingEffect(e.x, e.y + 0.9, e.z, 0x9feeff, 1.8, 0.3);
    sfx.dash();
    if (e.isPlayer) { cameraShake = Math.max(cameraShake, 0.18); vmState.kick = 1; }
    // ram anything in front
    for (const t of entities) {
      if (!t.alive || t === e || t.attract) continue;
      const dx = t.x - e.x, dz = t.z - e.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.8 || Math.abs(t.y - e.y) > 2.0) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.35) continue;
      sparks.burst(new THREE.Vector3(t.x, t.y + 1, t.z), 10, ['#e8fcff', '#7ee7ff', '#ffffff'], 3.6, { gravity: 8, life: 0.5, radius: 0.3 });
      damageEntity(t, 4 * botDamageMult(e), e, { knockback: 9.4, knockUp: 4.6, cause: 'snowdash', dirX: fx, dirZ: fz });
      if (e.isPlayer) flashCrosshair(t.hp <= 0 ? 'is-kill' : 'is-hit', 230);
    }
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'floor') {
    e.attackCooldown = 0.75;
    e.attackAnim = 1;
    e.model.swing = 1;
    const fy = Math.floor(e.y - 0.55);
    const fx = Math.floor(e.x), fz = Math.floor(e.z);
    let placed = 0;
    for (let x = fx - 1; x <= fx + 1; x++) {
      for (let z = fz - 1; z <= fz + 1; z++) {
        if (!canPlaceBlockAt(x, fy, z, e)) continue;
        const rec = placeWorldBlock(e, x, fy, z, 'gold', { kind: 'floor', expiresAt: worldTime + 16, ignoreEntity: e });
        if (rec) placed++;
      }
    }
    let span = 1.4;
    if (placed === 0) {
      // standing on solid ground (e.g. the middle of your own 3x3 tower top):
      // grow a 5x5 skirt around what is already underfoot instead
      for (let x = fx - 2; x <= fx + 2; x++) {
        for (let z = fz - 2; z <= fz + 2; z++) {
          if (Math.max(Math.abs(x - fx), Math.abs(z - fz)) !== 2) continue;
          if (!canPlaceBlockAt(x, fy, z, e)) continue;
          const rec = placeWorldBlock(e, x, fy, z, 'gold', { kind: 'floor', expiresAt: worldTime + 16, ignoreEntity: e });
          if (rec) placed++;
        }
      }
      span = 2.4;
    }
    if (placed === 0) { e.attackCooldown = 0.25; return false; }
    sfx.floor();
    for (let i = 0; i < 18; i++) {
      const x = fx + rand(-span, span), z = fz + rand(-span, span);
      sparks.burst(new THREE.Vector3(x, fy + 1.05, z), 1, ['#ffe58a', '#ffd35c', '#fff8d6'], 1.5, { gravity: 5, life: 0.6, radius: 0.1, up: 1.5 });
    }
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'steal') {
    e.attackCooldown = 0.62;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnStealBall(e, dir, {});
    sfx.bow();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'bomb') {
    e.attackCooldown = 0.6;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnBomb(e, { dir });
    sfx.bow();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'remote') {
    e.attackCooldown = 0.55;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnRemote(e, { dir, isPlayer: e.isPlayer });
    sfx.bow();
    if (e.isPlayer) { pushFeed(`Moonstone Charge armed — <b>click again to detonate!</b>`, { icon: ICONS.remote_charge, isEvent: true, ttl: 3600 }); }
    consumeSelected(e, 1);
    return true;
  }
  return false;
}

function spawnBlockSparks(x, y, z, type, count) {
  const palette = {
    stone: ['#ddd6e4', '#a9a0b3', '#ffffff'], pillar: ['#b6a7d6', '#8573ad', '#ffffff'],
    plank: ['#efba7d', '#c98d53', '#ffe0b5'], ice: ['#dff9ff', '#90d9f6', '#ffffff'],
    gold: ['#ffd35c', '#ffec9e', '#fff8d6']
  }[type] || ['#ffffff'];
  sparks.burst(new THREE.Vector3(x + 0.5, y + 0.55, z + 0.5), count, palette, 2.4, { gravity: 10, life: 0.4, radius: 0.42 });
}

/* ----------------------------- projectile meshes -------------------------- */
function projectileMesh(type) {
  const g = new THREE.Group();
  if (type === 'arrow') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6), new THREE.MeshStandardMaterial({ color: 0xdcb17b, roughness: 0.75 }));
    shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), new THREE.MeshStandardMaterial({ color: 0x78e8ff, emissive: 0x1a647c, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.4 }));
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.48; g.add(tip);
    const finMat = new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0x5a3600, emissiveIntensity: 0.5, roughness: 0.5 });
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.16), finMat); f1.position.z = -0.34; g.add(f1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.16), finMat); f2.position.z = -0.34; g.add(f2);
  } else if (type === 'steal') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), new THREE.MeshStandardMaterial({ color: 0xa958ff, emissive: 0x561b9c, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.25 }));
    g.add(ball);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 7, 22), new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0x8a5a00, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.5 }));
    ring.rotation.x = Math.PI / 2.6; g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0xffb13b, emissiveIntensity: 1.2 }));
    dot.position.set(0.06, 0.02, 0.2); g.add(dot);
  } else if (type === 'bomb') {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2d283d, roughness: 0.45, metalness: 0.25 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), dark); g.add(ball);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.035, 6, 16), new THREE.MeshStandardMaterial({ color: 0xffc24c, metalness: 0.5, roughness: 0.35, emissive: 0x4a2a00, emissiveIntensity: 0.4 }));
    band.rotation.x = Math.PI / 2; g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x4b4166, roughness: 0.4, metalness: 0.3 }));
    cap.position.y = 0.25; g.add(cap);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0xd2a260, roughness: 0.8 }));
    fuse.position.set(0.07, 0.37, 0); fuse.rotation.z = -0.5; g.add(fuse);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
    spark.position.set(0.13, 0.46, 0); spark.name = 'fuseSpark'; g.add(spark);
  } else if (type === 'remote') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0x3c2566, roughness: 0.4, metalness: 0.35, emissive: 0x1c0e36, emissiveIntensity: 0.5 }));
    g.add(body);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.03), new THREE.MeshBasicMaterial({ color: 0xff7ad1 }));
    strip.position.set(0, 0.025, 0.105); g.add(strip);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4c2f4, roughness: 0.4 }));
    ant.position.set(0.11, 0.18, 0); ant.rotation.z = -0.3; g.add(ant);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff8ce0 }));
    gem.position.set(0.14, 0.27, 0); g.add(gem);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

function spawnProjectile(type, owner, x, y, z, vx, vy, vz, opts = {}) {
  const mesh = projectileMesh(type);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const p = {
    type, owner, mesh, x, y, z, px: x, py: y, pz: z, vx, vy, vz,
    gravity: opts.gravity !== undefined ? opts.gravity : 9,
    radius: opts.radius || 0.28, life: opts.life || 5, maxLife: opts.life || 5,
    bounces: opts.bounces || 0, restitution: opts.restitution || 0.48,
    fuse: opts.fuse || 0, exploded: false, dead: false,
    damage: opts.damage || 0, knockback: opts.knockback || 0,
    radiusXZ: opts.radius || 0.28, age: 0, spin: opts.spin || 0,
    eventBomb: !!opts.eventBomb, collapse: !!opts.collapse, autoDetonateAt: opts.autoDetonateAt || 0,
    isRemote: type === 'remote', color: opts.color || 0xffffff, ownerIsPlayer: owner && owner.isPlayer,
    netId: typeof netNextProjectileId === 'function' ? netNextProjectileId() : 0
  };
  projectiles.push(p);
  return p;
}

function spawnArrow(e, dir, opts = {}) {
  const eye = entityEye(e, new THREE.Vector3());
  const speed = opts.speed || 34;
  const ox = eye.x + dir.x * 0.55, oy = eye.y + dir.y * 0.55 - 0.08, oz = eye.z + dir.z * 0.55;
  const p = spawnProjectile('arrow', e, ox, oy, oz, dir.x * speed, dir.y * speed, dir.z * speed, {
    gravity: opts.gravity !== undefined ? opts.gravity : 8.5, radius: 0.34, life: 5.5,
    damage: (opts.damage || ITEMS.bow.damage) * botDamageMult(e), knockback: opts.knockback || ITEMS.bow.knockback
  });
  p.mesh.lookAt(ox + dir.x, oy + dir.y, oz + dir.z);
  return p;
}
function spawnStealBall(e, dir, opts = {}) {
  const eye = entityEye(e, new THREE.Vector3());
  const speed = opts.speed || 23;
  const ox = eye.x + dir.x * 0.5, oy = eye.y + dir.y * 0.5 - 0.05, oz = eye.z + dir.z * 0.5;
  const p = spawnProjectile('steal', e, ox, oy, oz, dir.x * speed, dir.y * speed, dir.z * speed, {
    gravity: 7, radius: 0.42, life: 4.2, bounces: 1, restitution: 0.45, damage: 2 * botDamageMult(e), knockback: 2.2
  });
  p.spin = 8;
  return p;
}
function spawnBomb(e, opts = {}) {
  let ox, oy, oz, vx, vy, vz;
  const fuse = opts.fuse !== undefined ? opts.fuse : 2.1;
  if (opts.velocity) {
    ox = opts.x; oy = opts.y; oz = opts.z; vx = opts.velocity.x; vy = opts.velocity.y; vz = opts.velocity.z;
  } else {
    const eye = entityEye(e, new THREE.Vector3());
    const d = opts.dir || new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
    ox = eye.x + d.x * 0.6; oy = eye.y - 0.1 + d.y * 0.6; oz = eye.z + d.z * 0.6;
    vx = d.x * 12.5; vy = d.y * 12.5 + 2.4; vz = d.z * 12.5;
  }
  const p = spawnProjectile('bomb', opts.owner !== undefined ? opts.owner : e, ox, oy, oz, vx, vy, vz, {
    gravity: opts.gravity !== undefined ? opts.gravity : theme.gravity, radius: 0.3, life: fuse + 0.2,
    fuse, bounces: 999, restitution: 0.5, eventBomb: !!opts.eventBomb, collapse: !!opts.collapse
  });
  p.spin = 5.5;
  return p;
}
function spawnRemote(e, opts = {}) {
  let ox, oy, oz, vx, vy, vz;
  if (opts.velocity) {
    ox = opts.x; oy = opts.y; oz = opts.z; vx = opts.velocity.x; vy = opts.velocity.y; vz = opts.velocity.z;
  } else {
    const eye = entityEye(e, new THREE.Vector3());
    const d = opts.dir || new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
    ox = eye.x + d.x * 0.55; oy = eye.y - 0.08 + d.y * 0.55; oz = eye.z + d.z * 0.55;
    vx = d.x * 13.5; vy = d.y * 13.5 + 2.1; vz = d.z * 13.5;
  }
  const p = spawnProjectile('remote', e, ox, oy, oz, vx, vy, vz, {
    gravity: opts.gravity !== undefined ? opts.gravity : theme.gravity * 0.85, radius: 0.3, life: 18,
    bounces: 4, restitution: 0.34,
    autoDetonateAt: opts.autoDetonateAt !== undefined ? opts.autoDetonateAt : (worldTime + ((e.isPlayer || e.isRemoteHuman) ? 16 : 0.85))
  });
  p.spin = 1.2;
  e.remote = p;
  return p;
}
function removeProjectile(p) {
  if (!p || p.dead) return;
  p.dead = true;
  if (p.mesh) {
    if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
    p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
}
function detonateRemoteProjectile(p, owner) {
  if (!p || p.dead) return;
  const o = owner || p.owner;
  if (o && o.remote === p) o.remote = null;
  const x = p.x, y = p.y, z = p.z;
  removeProjectile(p);
  explode(x, y, z, { radius: 4.3, damage: 10, knockback: 10.5, owner: o, source: 'remote' });
  if (o && o.isPlayer) spawnRingEffect(x, y + 0.1, z, 0xff7ad1, 4.3, 0.5);
}

/* -------------------------------- explosions ----------------------------- */
function explode(x, y, z, opts = {}) {
  const radius = opts.radius || 3.4;
  const maxDamage = opts.damage || 8;
  const knockback = opts.knockback || 8.5;
  const owner = opts.owner || null;
  const pos = new THREE.Vector3(x, y, z);

  // visual / audio feedback
  sparks.burst(pos, 46, ['#fff1b8', '#ffd35c', '#ff9e3d', '#ff5b3a', '#ffffff'], 9.5, { gravity: 11, life: 0.75, radius: 0.5, up: 1.8 });
  sparks.burst(pos, 16, ['#3c334c', '#5a4f6a', '#241d33'], 4.5, { gravity: 3.5, life: 1.2, radius: 0.5, up: 2.5 });
  spawnRingEffect(x, y, z, 0xffa24a, radius, 0.42);
  spawnExplosionFlash(x, y, z, radius * 0.62);
  if (player) {
    const pd = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
    cameraShake = Math.max(cameraShake, clamp(1 - pd / (radius * 3.4), 0, 1) * 0.9);
    if (pd < radius * 2.3) flashWhite = Math.max(flashWhite, clamp(1 - pd / (radius * 2.3), 0, 1) * 0.55);
  }
  if (typeof netOnExplode === 'function') netOnExplode(x, y, z, radius);
  sfx.explosion(true);

  // shatter dynamic structures
  const R = Math.ceil(radius);
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  for (let bx = cx - R; bx <= cx + R; bx++) {
    for (let by = cy - R; by <= cy + R; by++) {
      for (let bz = cz - R; bz <= cz + R; bz++) {
        const rec = world.get(bx, by, bz);
        if (!rec || rec.base) continue;
        if (rec.kind === 'chestPlatform') continue;
        const dx = bx + 0.5 - x, dy = by + 0.5 - y, dz = bz + 0.5 - z;
        const d = Math.hypot(dx, dy, dz);
        if (d > radius - 0.15) continue;
        if (Math.random() < 0.12) spawnBlockSparks(bx, by, bz, rec.type, 4);
        world.removeBlock(bx, by, bz);
      }
    }
  }

  // damage + launch entities
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    const ex = e.x - x, ey = (e.y + 0.9) - y, ez = e.z - z;
    const d = Math.hypot(ex, ey, ez);
    if (d > radius + 0.55) continue;
    const falloff = clamp(1 - (d / (radius + 0.55)) * 0.82, 0.18, 1);
    let dirX = e.x - x, dirZ = e.z - z;
    const hl = Math.hypot(dirX, dirZ);
    if (hl < 0.05) { const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a); }
    else { dirX /= hl; dirZ /= hl; }
    let dmg = maxDamage * falloff;
    if (owner && e === owner) dmg *= 0.38;
    damageEntity(e, dmg, owner, {
      knockback: knockback * falloff, knockUp: 3.0 + 4.6 * falloff, knockTime: 0.28,
      dirX, dirZ, cause: opts.source || 'explosion'
    });
  }
}

function spawnRingEffect(x, y, z, color, radius, life) {
  const geo = new THREE.RingGeometry(0.35, 0.62, 36);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  scene.add(mesh);
  effects.push({ kind: 'ring', mesh, mat, age: 0, life: life || 0.45, maxRadius: radius || 2.5 });
}
function spawnExplosionFlash(x, y, z, radius) {
  const geo = new THREE.IcosahedronGeometry(0.6, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd07a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  effects.push({ kind: 'flash', mesh, mat, age: 0, life: 0.24, maxRadius: radius || 2.0 });
}

/* ------------------------------ damage / death --------------------------- */
function damageEntity(target, amount, source, opts = {}) {
  if (!target || !target.alive || matchMode !== 'match') return false;
  if (matchState === 'ended') return false;
  if (matchState === 'countdown' && !opts.force) return false;
  if (target.invuln > 0 && !opts.force && !opts.dot) return false;
  if (target.isPlayer && debugFlags.god && !opts.force) return false;
  let dmg = Math.max(0, amount);
  if (source && source !== target && source.effects && source.effects.weak > 0) dmg *= 0.75;
  // bot-vs-bot scraps are a little less lethal so the arena doesn't empty in the first seconds
  const botOnBot = !!(source && source !== target && source.bot && target.bot);
  if (botOnBot) dmg *= 0.5;
  if (!opts.dot && target.armor > 0) {
    const absorbed = Math.min(target.armor, Math.ceil(dmg * 0.5));
    target.armor -= absorbed;
    dmg -= absorbed;
    if (target.isPlayer && absorbed > 0) sfx.hit();
  }
  if (dmg <= 0) return false;

  target.hp -= dmg;
  target.hurtFlash = 0.22;
  target.hpBarDirty = true;
  if (typeof netOnDamage === 'function') netOnDamage(source, target, dmg, opts);
  if (source && source !== target) {
    target.lastAttacker = source;
    target.lastAttackerTime = matchTime;
    target.lastCause = opts.cause || 'hit';
    if (target.bot) {
      target.bot.attacker = source;
      target.bot.attackerTimer = 6.5;
      target.bot.thinkTimer = Math.min(target.bot.thinkTimer, 0.1);
    }
  } else if (!target.lastCause) {
    target.lastCause = opts.cause || 'hit';
  }

  if (!opts.dot && opts.knockback) {
    let dirX = opts.dirX, dirZ = opts.dirZ;
    if (dirX === undefined || dirZ === undefined) {
      if (source && source !== target) {
        dirX = target.x - source.x; dirZ = target.z - source.z;
        const l = Math.hypot(dirX, dirZ);
        if (l < 0.05) { const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a); }
        else { dirX /= l; dirZ /= l; }
      } else {
        const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a);
      }
    }
    const k = opts.knockback * (botOnBot ? 0.5 : 1);
    target.vx = target.vx * 0.35 + dirX * k;
    target.vz = target.vz * 0.35 + dirZ * k;
    const up = opts.knockUp !== undefined ? opts.knockUp : Math.min(6.4, 2.1 + k * 0.34);
    target.vy = Math.max(target.vy, up);
    target.onGround = false;
    target.knockTimer = Math.max(target.knockTimer, opts.knockTime || 0.26);
    target.jumpQueued = false;
  }

  if (target.isPlayer) {
    damageFlash = Math.min(1, damageFlash + 0.42 + dmg * 0.04);
    cameraShake = Math.max(cameraShake, Math.min(0.65, 0.12 + dmg * 0.035));
    if (!opts.dot) sfx.hurt();
  }

  if (target.hp <= 0) {
    target.hp = 0;
    handleDeath(target, source, opts.cause || 'hit');
  }
  return true;
}

function causeLine(killer, victim, cause) {
  const k = killer ? nameTag(killer) : '';
  const v = nameTag(victim);
  if (cause === 'liquid' || cause === 'void') {
    if (killer && killer !== victim) {
      return `${k} <span class="feed-dim">knocked</span> ${v} <span class="feed-dim">into the ${theme.liquidName}</span>`;
    }
    return `${v} <span class="feed-dim">${theme.liquidVerb}</span>`;
  }
  if (cause === 'collapse' && (!killer || killer === victim)) {
    return `${v} <span class="feed-dim">was caught in the collapse</span>`;
  }
  if (!killer || killer === victim) {
    if (cause === 'quit') return `${v} <span class="feed-dim">disconnected</span>`;
    if (cause === 'poison') return `${v} <span class="feed-dim">succumbed to a Chaos Potion</span>`;
    return `${v} <span class="feed-dim">${victim && victim.isPlayer ? 'were eliminated' : 'was eliminated'}</span>`;
  }
  switch (cause) {
    case 'sword': return `${k} <span class="feed-dim">bonked</span> ${v}`;
    case 'arrow': return `${k} <span class="feed-dim">sniped</span> ${v}`;
    case 'bomb': return `${k} <span class="feed-dim">bombed</span> ${v}`;
    case 'remote': return `${k} <span class="feed-dim">obliterated</span> ${v}`;
    case 'snowdash': return `${k} <span class="feed-dim">rammed</span> ${v}`;
    case 'steal': return `${k} <span class="feed-dim">robbed and wrecked</span> ${v}`;
    case 'poison': return `${v} <span class="feed-dim">succumbed to chaos</span>`;
    case 'explosion': return `${k} <span class="feed-dim">blasted</span> ${v}`;
    case 'quit': return `${v} <span class="feed-dim">disconnected</span>`;
    default: return `${k} <span class="feed-dim">eliminated</span> ${v}`;
  }
}
function causeIcon(cause) {
  switch (cause) {
    case 'sword': return ICONS.iron_sword;
    case 'arrow': return ICONS.bow;
    case 'bomb': return ICONS.bouncy_bomb;
    case 'remote': return ICONS.remote_charge;
    case 'snowdash': return ICONS.snowdash;
    case 'poison': return ICONS.poison;
    case 'collapse': return ICONS.bouncy_bomb;
    case 'steal': return ICONS.steal_ball;
    case 'liquid': return ICONS.lava;
    default: return ICONS.skull;
  }
}

function handleDeath(entity, killer, cause) {
  if (!entity.alive) return;
  if (matchMode !== 'match') { entity.alive = false; entity.root.visible = false; return; }

  // Respawn Totem passive — shatter instead of dying, once per totem.
  if (cause !== 'quit' && hasItem(entity, 'totem')) {
    consumeItem(entity, 'totem', 1);
    const deathPos = new THREE.Vector3(entity.x, entity.y + 1.0, entity.z);
    sparks.burst(deathPos, 34, ['#ffd35c', '#fff3b0', '#7dffa8', '#ffffff'], 5.5, { gravity: 6, life: 0.9, radius: 0.5, up: 2.5 });
    spawnRingEffect(entity.x, entity.y + 1, entity.z, 0xffd35c, 2.6, 0.5);
    entity.x = entity.spawnX; entity.y = entity.spawnY; entity.z = entity.spawnZ;
    entity.vx = 0; entity.vy = 0; entity.vz = 0;
    entity.knockTimer = 0; entity.invuln = 1.4; entity.onGround = true;
    entity.hp = 8; entity.hpBarDirty = true;
    entity.effects.poison = 0; entity.effects.slow = 0; entity.effects.weak = 0; entity.poisonAcc = 0;
    entity.root.position.set(entity.x, entity.y, entity.z);
    entity.root.visible = true;
    if (entity.bot) {
      entity.bot.target = null; entity.bot.attacker = null; entity.bot.attackerTimer = 0;
      entity.bot.goChest = false; entity.bot.panicTimer = 0;
    }
    spawnRingEffect(entity.x, entity.y + 1, entity.z, 0x8dffc0, 2.2, 0.55);
    sparks.burst(new THREE.Vector3(entity.x, entity.y + 1, entity.z), 22, ['#ffd35c', '#7dffa8', '#ffffff'], 4.2, { gravity: 7, life: 0.7, radius: 0.4, up: 2 });
    pushFeed(`${nameTag(entity)}'s <b>Respawn Totem</b> shattered — back on their pillar!`, { icon: ICONS.totem, isEvent: true, big: entity.isPlayer });
    sfx.totem();
    if (entity.isPlayer) {
      markPlayerInventoryDirty();
      flashWhite = Math.max(flashWhite, 0.5);
      announce('TOTEM SAVED YOU!', 'Back on your pillar with 8 HP', 1900, { local: true });
    } else if (entity.isRemoteHuman && typeof netSendPersonalAnnounce === 'function') {
      netSendPersonalAnnounce(entity, 'TOTEM SAVED YOU!', 'Back on your pillar with 8 HP', 1900);
    }
    return;
  }

  entity.alive = false;
  entity.hp = 0;
  entity.deadAt = matchTime;
  entity.root.visible = false;
  entity.hpBarDirty = true;
  const deathPos = new THREE.Vector3(entity.x, entity.y + 1.0, entity.z);
  sparks.burst(deathPos, 26, entity.isPlayer ? ['#ffd35c', '#ff8a3d', '#ffffff'] : ['#ff8497', '#ffd35c', '#ffffff', ...(entity.palette ? [entity.palette.shirt] : [])], 5, { gravity: 11, life: 0.85, radius: 0.5, up: 2 });

  // pending remote charges still go off if their owner falls
  if (entity.remote && !entity.remote.dead) {
    entity.remote.autoDetonateAt = Math.min(entity.remote.autoDetonateAt || 999, worldTime + 0.9);
    entity.remote.owner = null;
    entity.remote = null;
  }

  const credited = killer && killer !== entity ? killer : null;
  const causeLabel = cause || 'hit';
  if (credited) {
    credited.kills = (credited.kills || 0) + 1;
    if (credited.isPlayer) {
      flashCrosshair('is-kill', 320);
      sfx.kill();
    }
  }
  if (entity.lastAttacker && entity.lastAttacker.alive && entity.lastAttacker !== entity && entity.lastAttacker !== credited && causeLabel === 'liquid') {
    // still credit environmental knock-offs to the last attacker who shoved them
    entity.lastAttacker.kills = (entity.lastAttacker.kills || 0) + 1;
  }
  const line = causeLine(credited || (entity.lastAttacker && causeLabel === 'liquid' ? entity.lastAttacker : null), entity, causeLabel);
  pushFeed(line, {
    icon: causeIcon(causeLabel), big: entity.isPlayer || (credited && credited.isPlayer),
    isEvent: false, ttl: 6500
  });

  lastElimAt = matchTime;
  if (entity.isPlayer) handlePlayerDeath(entity, credited, causeLabel);
  else if (entity.isRemoteHuman && typeof netOnRemoteDeath === 'function') {
    let remain = 0;
    for (const o of entities) if (o.alive && !o.attract) remain++;
    netOnRemoteDeath(entity, remain + 1, credited, causeLabel);
  }

  // win check
  if (matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown')) {
    const alive = entities.filter((e) => e.alive && !e.attract);
    if (alive.length <= 1) {
      endMatch(alive[0] || credited || null);
    }
  }
}

/* ------------------------------ chest claiming --------------------------- */
function giveChestLoot(e) {
  // the chest hands over a single top-tier item (weapon or special)
  if (Math.random() < 0.5) {
    const weapon = choice(CHEST_WEAPONS);
    const count = ITEMS[weapon].type === 'sword' || ITEMS[weapon].type === 'bow' ? ITEMS[weapon].uses : 1;
    addItem(e, weapon, count, { label: 'Supply Chest loot' });
  } else {
    const special = choice(CHEST_SPECIALS);
    addItem(e, special, 1, { label: 'Supply Chest loot' });
  }
}
function claimChest(e) {
  if (!chestState || chestState.opened || !e.alive) return;
  chestState.opened = true;
  chestState.claimer = e;
  giveChestLoot(e);
  sfx.chest();
  pushFeed(`${nameTag(e)} opened the <b>Supply Chest</b>!`, { icon: ICONS.chest, isEvent: true, big: true, ttl: 6500 });
  if (e.isPlayer) {
    announce('SUPPLY CHEST CLAIMED!', 'Top-tier loot secured', 1900, { local: true });
    flashWhite = Math.max(flashWhite, 0.45);
  } else if (e.isRemoteHuman && typeof netSendPersonalAnnounce === 'function') {
    netSendPersonalAnnounce(e, 'SUPPLY CHEST CLAIMED!', 'Top-tier loot secured', 1900);
  }
  removeChest(true);
  if (activeEvent === 'chest') {
    endEvent();
    nextEventAt = matchTime + rand(14, 21);
  }
}
