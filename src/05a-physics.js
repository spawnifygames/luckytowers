/* ==========================================================================
   06 · physics, status effects, projectiles and visual effects
   ========================================================================== */

function collidesAt(x, y, z, height = 1.78, r = PLAYER_RADIUS) {
  const eps = 0.001;
  const minX = Math.floor(x - r + eps), maxX = Math.floor(x + r - eps);
  const minY = Math.floor(y + eps), maxY = Math.floor(y + height - eps);
  const minZ = Math.floor(z - r + eps), maxZ = Math.floor(z + r - eps);
  for (let bx = minX; bx <= maxX; bx++) {
    for (let by = minY; by <= maxY; by++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        if (world.has(bx, by, bz)) return true;
      }
    }
  }
  return false;
}

function jumpMultiplierFor(e) {
  let m = 1;
  if (e.effects && e.effects.jump > 0) m += 0.32;
  if (jumpBoostActive) m += 0.28;
  return m;
}

function stepEntityPhysics(e, dt, opts) {
  const steps = Math.min(5, Math.max(1, Math.ceil(dt / 0.016)));
  const sub = dt / steps;
  const gravity = theme.gravity;
  const jumpVel = theme.jumpVel;

  for (let s = 0; s < steps; s++) {
    if (!e.alive) return;

    if (e.knockTimer > 0) {
      e.knockTimer = Math.max(0, e.knockTimer - sub);
      const drag = Math.max(0, 1 - 0.85 * sub);
      e.vx *= drag; e.vz *= drag;
    } else {
      const accel = e.onGround ? 54 : 15;
      e.vx = approach(e.vx, e.wishX, accel * sub);
      e.vz = approach(e.vz, e.wishZ, accel * sub);
    }

    if (e.jumpQueued) {
      if (e.onGround) {
        e.vy = jumpVel * jumpMultiplierFor(e);
        e.onGround = false;
        if (e.isPlayer && e.effects.speed > 0) {
          sparks.burst(new THREE.Vector3(e.x, e.y + 0.1, e.z), 5, ['#8cecff', '#ffffff'], 1.8, { gravity: 6, life: 0.35, radius: 0.25, up: 0.3 });
        }
      }
      e.jumpQueued = false;
    }

    e.vy -= gravity * sub;
    if (e.vy < -42) e.vy = -42;

    // --- Y axis ---
    const ny = e.y + e.vy * sub;
    if (collidesAt(e.x, ny, e.z)) {
      if (e.vy <= 0) {
        const top = Math.floor(ny + 0.001) + 1;
        if (!collidesAt(e.x, top, e.z)) e.y = top;
        e.onGround = true;
      }
      e.vy = 0;
    } else {
      e.y = ny;
      e.onGround = false;
    }

    // --- X axis ---
    if (e.vx !== 0) {
      const nx = e.x + e.vx * sub;
      if (collidesAt(nx, e.y, e.z)) {
        let stepped = false;
        if (e.onGround && !collidesAt(nx, e.y + 1.0, e.z)) {
          e.y = Math.floor(e.y + 0.001) + 1.0;
          e.x = nx; stepped = true;
          e.onGround = true;
        }
        if (!stepped) e.vx = 0;
      } else {
        e.x = nx;
      }
    }
    // --- Z axis ---
    if (e.vz !== 0) {
      const nz = e.z + e.vz * sub;
      if (collidesAt(e.x, e.y, nz)) {
        let stepped = false;
        if (e.onGround && !collidesAt(e.x, e.y + 1.0, nz)) {
          e.y = Math.floor(e.y + 0.001) + 1.0;
          e.z = nz; stepped = true;
          e.onGround = true;
        }
        if (!stepped) e.vz = 0;
      } else {
        e.z = nz;
      }
    }

    // soft footsteps for the local player
    if (e.isPlayer && e.onGround) {
      const sp = Math.hypot(e.vx, e.vz);
      if (sp > 2.6) {
        e.stepPhase = (e.stepPhase || 0) + sp * sub;
        if (e.stepPhase > 2.05) { e.stepPhase = 0; sfx.step(); }
      }
    }

    // keep entities from wandering off the finite playable area
    const limit = 48;
    if (e.x > limit) { e.x = limit; e.vx = 0; }
    if (e.x < -limit) { e.x = -limit; e.vx = 0; }
    if (e.z > limit) { e.z = limit; e.vz = 0; }
    if (e.z < -limit) { e.z = -limit; e.vz = 0; }
  }

  // client-side prediction never resolves hazards locally (the host is authoritative)
  if (opts && opts.noHazards) return;
  // hazards
  if (e.y < lavaY + 0.06) {
    handleDeath(e, (e.lastAttacker && matchTime - e.lastAttackerTime < 9) ? e.lastAttacker : null, 'liquid');
    return;
  }
  if (e.y < -18) {
    handleDeath(e, null, 'void');
  }
}

function updateEntityEffects(e, dt) {
  if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
  if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
  if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
  if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 4.5);
  if (!e.alive) return;

  const ef = e.effects;
  // regen
  if (ef.regen > 0) {
    if (e.hp < e.maxHp) {
      e.regenAcc += dt;
      while (e.regenAcc >= 0.8 && e.hp < e.maxHp) {
        e.regenAcc -= 0.8;
        e.hp = Math.min(e.maxHp, e.hp + 1);
        e.hpBarDirty = true;
        if (e.isPlayer) sparks.burst(new THREE.Vector3(e.x + rand(-0.3, 0.3), e.y + rand(0.4, 1.5), e.z + rand(-0.3, 0.3)), 2, ['#ff9fe0', '#ffd35c'], 0.8, { gravity: -2, life: 0.5, radius: 0.1, up: 0.5 });
      }
    } else e.regenAcc = 0;
  }
  // poison
  if (ef.poison > 0) {
    e.poisonAcc += dt;
    while (e.poisonAcc >= 1.0 && e.alive) {
      e.poisonAcc -= 1.0;
      damageEntity(e, 1, e.poisonSource || null, { cause: 'poison', dot: true });
    }
  } else e.poisonAcc = 0;

  for (const k of ['speed', 'jump', 'regen', 'chaos', 'slow', 'weak', 'poison']) {
    if (ef[k] > 0) ef[k] = Math.max(0, ef[k] - dt);
  }
}

/* ------------------------------ visual effects --------------------------- */
function updateEffectsList(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const fx = effects[i];
    fx.age += dt;
    const k = clamp(fx.age / fx.life, 0, 1);
    if (fx.kind === 'ring') {
      const sc = 1 + (fx.maxRadius - 0.62) * (1 - Math.pow(1 - k, 2.2));
      fx.mesh.scale.setScalar(sc);
      fx.mat.opacity = (1 - k) * 0.95;
    } else if (fx.kind === 'flash') {
      const sc = 0.5 + fx.maxRadius * Math.pow(k, 0.6);
      fx.mesh.scale.setScalar(sc);
      fx.mat.opacity = (1 - k) * 0.85;
    }
    if (k >= 1) {
      if (fx.mesh.parent) fx.mesh.parent.remove(fx.mesh);
      fx.mesh.geometry.dispose();
      fx.mat.dispose();
      effects.splice(i, 1);
    }
  }
}

/* --------------------------------- projectiles --------------------------- */
function solidAtPoint(x, y, z) {
  return world.has(Math.floor(x), Math.floor(y), Math.floor(z));
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p || p.dead) { projectiles.splice(i, 1); continue; }
    p.age += dt;
    p.life -= dt;

    if (p.type === 'bomb' && p.age >= p.fuse) {
      explodeBombProjectile(p);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.type === 'remote' && p.autoDetonateAt && worldTime >= p.autoDetonateAt) {
      detonateRemoteProjectile(p, p.owner);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.y < lavaY - 0.15 || p.y < -10) {
      if (p.type === 'remote' && !p.dead) detonateRemoteProjectile(p, p.owner);
      else removeProjectile(p);
      projectiles.splice(i, 1);
      continue;
    }

    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const n = Math.min(8, Math.max(1, Math.ceil((speed * dt) / 0.2)));
    const sub = dt / n;
    let removed = false;

    for (let s = 0; s < n && !p.dead; s++) {
      p.vy -= p.gravity * sub;
      const prevX = p.x, prevY = p.y, prevZ = p.z;

      // Y
      let ny = p.y + p.vy * sub;
      if (solidAtPoint(p.x, ny, p.z)) {
        if (p.bounces > 0 || p.type === 'bomb') {
          if (p.type === 'bomb' && Math.abs(p.vy) > 1.8) sfx.click2();
          p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
          p.vy = -p.vy * p.restitution;
          p.vx *= 0.88; p.vz *= 0.88;
          if (Math.abs(p.vy) < 0.45) { p.vy = 0; if (p.type === 'remote') { p.vx *= 0.4; p.vz *= 0.4; } }
        } else {
          p.vy = 0; p.vx = 0; p.vz = 0;
          if (p.type === 'arrow') { removed = true; }
        }
      } else p.y = ny;

      // X
      if (!removed) {
        const nx = p.x + p.vx * sub;
        if (solidAtPoint(nx, p.y, p.z)) {
          if (p.bounces > 0 || p.type === 'bomb') {
            p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
            p.vx = -p.vx * p.restitution;
          } else { p.vx = 0; if (p.type === 'arrow') removed = true; }
        } else p.x = nx;
      }
      // Z
      if (!removed) {
        const nz = p.z + p.vz * sub;
        if (solidAtPoint(p.x, p.y, nz)) {
          if (p.bounces > 0 || p.type === 'bomb') {
            p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
            p.vz = -p.vz * p.restitution;
          } else { p.vz = 0; if (p.type === 'arrow') removed = true; }
        } else p.z = nz;
      }

      if (removed) break;

      // remote charges settle quickly once they stop bouncing
      if (p.type === 'remote' && p.bounces <= 4 && Math.abs(p.vx) < 0.25 && Math.abs(p.vz) < 0.25 && p.y < 100) {
        // no-op: settling handled in bot/AI timer; keeps physics simple
      }

      // entity collisions for arrows & steal balls
      if ((p.type === 'arrow' || p.type === 'steal') && p.age > 0.04) {
        let hit = null, hitDist = Infinity;
        for (const e of entities) {
          if (!e.alive || e.attract || e === p.owner || e.invuln > 0) continue;
          const cx = e.x, cy = e.y + 1.02, cz = e.z;
          const rad = p.type === 'arrow' ? 0.58 : 0.68;
          // distance from point to segment prev -> cur for forgiving hits
          const sx = p.x - prevX, sy = p.y - prevY, sz = p.z - prevZ;
          const fx = cx - prevX, fy = cy - prevY, fz = cz - prevZ;
          const ll = sx * sx + sy * sy + sz * sz || 1;
          const t = clamp((fx * sx + fy * sy + fz * sz) / ll, 0, 1);
          const qx = prevX + sx * t - cx, qy = prevY + sy * t - cy, qz = prevZ + sz * t - cz;
          const d = Math.hypot(qx, qy, qz);
          if (d < rad && t < hitDist) { hit = e; hitDist = t; }
        }
        if (hit) {
          const owner = p.owner;
          if (p.type === 'arrow') {
            sparks.burst(new THREE.Vector3(p.x, p.y, p.z), 10, ['#e8fcff', '#78e8ff', '#ffffff'], 3.2, { gravity: 9, life: 0.45, radius: 0.2 });
            if (owner && owner.isPlayer) sfx.hit();
            damageEntity(hit, p.damage, owner, { knockback: p.knockback, cause: 'arrow' });
            if (owner && owner.isPlayer) flashCrosshair(hit.hp <= 0 ? 'is-kill' : 'is-hit', 240);
          } else {
            sparks.burst(new THREE.Vector3(p.x, p.y, p.z), 16, ['#c48cff', '#ffd35c', '#ffffff'], 3.8, { gravity: 7, life: 0.55, radius: 0.25 });
            damageEntity(hit, p.damage, owner, { knockback: p.knockback, cause: 'steal' });
            stealFrom(hit, owner);
          }
          removeProjectile(p);
          break;
        }
      }
    }

    if (p.dead) { projectiles.splice(i, 1); continue; }

    p.mesh.position.set(p.x, p.y, p.z);
    if (p.type === 'arrow') {
      p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    } else if (p.type === 'bomb') {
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

function explodeBombProjectile(p) {
  if (!p || p.exploded || p.dead) return;
  p.exploded = true;
  const x = p.x, y = p.y, z = p.z, owner = p.owner;
  removeProjectile(p);
  explode(x, y, z, p.collapse
    ? { radius: 5.6, damage: 8.5, knockback: 10.6, owner, source: 'collapse' }
    : { radius: p.eventBomb ? 3.7 : 3.5, damage: p.eventBomb ? 7.5 : 8, knockback: p.eventBomb ? 9.2 : 8.6, owner, source: 'bomb' });
}

function stealFrom(victim, thief) {
  if (!victim || !thief) return false;
  const filled = [];
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (victim.hotbar[i]) filled.push(i);
  if (!filled.length) return false;
  const idx = choice(filled);
  const slot = victim.hotbar[idx];
  const id = slot.id, count = slot.count;
  const def = ITEMS[id];
  removeSlotItem(victim, idx);
  const added = addItem(thief, id, count, { countLoot: false, label: `Stolen from ${victim.name}` });
  pushFeed(`${nameTag(thief)} stole <b>${escapeHtml(def.name)}</b> from ${nameTag(victim)}!`, { icon: ICONS.steal_ball, isEvent: true, ttl: 5200 });
  if (!added && thief.isPlayer) showFullToast(id, count);
  return true;
}
