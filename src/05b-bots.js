/* ==========================================================================
   07 · bot brains and voxel humanoid animation
   ========================================================================== */

const _botEye = new THREE.Vector3();
const _botDir = new THREE.Vector3();

/* --------------------------- targeting & perception ---------------------- */
function botStyle(e) { return (e.bot && e.bot.style) || BOT_STYLES.scrapper; }
function botTurnRate(e, base) {
  const d = DIFFICULTY[save.difficulty];
  // human-ish turn speed: easier bots track slower, sweaty bots snap a bit quicker
  return base * (1.05 - d.reaction * 0.55) * ((e.bot && e.bot.turnRate) || 1);
}
function botAimSpread(e) {
  return DIFFICULTY[save.difficulty].aimSpread * (botStyle(e).aim || 1);
}
function botFacingError(e, tx, ty, tz) {
  const dx = tx - e.x, dz = tz - e.z;
  const wantYaw = Math.atan2(-dx, -dz);
  const wantPitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
  return Math.max(Math.abs(unitAngleDelta(e.yaw, wantYaw)), Math.abs(wantPitch - e.pitch) * 1.25);
}
function botBestSword(e) {
  const order = ['diamond_sword', 'iron_sword', 'stone_sword', 'wood_sword'];
  for (const id of order) if (hasItem(e, id)) return id;
  return null;
}
function botHasBlock(e) {
  for (const s of e.hotbar) if (s && ITEMS[s.id] && ITEMS[s.id].type === 'block') return s.id;
  return null;
}
function botBlockCount(e) {
  let n = 0;
  for (const s of e.hotbar) if (s && ITEMS[s.id] && ITEMS[s.id].type === 'block') n += s.count;
  return n;
}
function botHasRanged(e) {
  return hasItem(e, 'bow') || hasItem(e, 'bouncy_bomb') || hasItem(e, 'remote_charge') || hasItem(e, 'steal_ball');
}

function botFacingYaw(e, tx, tz) {
  return Math.atan2(-(tx - e.x), -(tz - e.z));
}
function botFacePoint(e, tx, ty, tz, dt, rate = 10) {
  const dx = tx - e.x, dz = tz - e.z;
  const desiredYaw = Math.atan2(-dx, -dz);
  const diff = unitAngleDelta(e.yaw, desiredYaw);
  e.yaw += diff * Math.min(1, dt * rate);
  const desiredPitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
  e.pitch += (desiredPitch - e.pitch) * Math.min(1, dt * rate);
}
function botSetLook(e, tx, ty, tz) {
  const dx = tx - e.x, dz = tz - e.z;
  e.yaw = Math.atan2(-dx, -dz);
  e.pitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
}
function botSpeed(e) {
  const d = DIFFICULTY[save.difficulty];
  let s = d.speed * (e.bot && e.bot.style ? e.bot.style.speed : 1) * (e.bot && e.bot.stride ? e.bot.stride : 1);
  if (e.effects.speed > 0) s *= 1.35;
  if (e.effects.slow > 0) s *= 0.58;
  return s;
}
function botLOS(e, tx, ty, tz) {
  const eye = entityEye(e, _botEye);
  const dx = tx - eye.x, dy = ty - eye.y, dz = tz - eye.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.6) return true;
  _botDir.set(dx / len, dy / len, dz / len);
  return !raycastBlocks(eye, _botDir, Math.max(0, len - 0.65));
}
function botCheckLOS(e, target) {
  const b = e.bot;
  if (b.losTarget === target && worldTime - b.losAt < 0.14) return b.losVal;
  b.losVal = botLOS(e, target.x, target.y + 1.05, target.z);
  b.losAt = worldTime;
  b.losTarget = target;
  return b.losVal;
}

/* Real players only know what they can see or hear. Bots notice rivals inside
   a wide view cone (with line of sight), anyone right next to them, and whoever
   just hit them. What they see sticks in memory for a short while, so they can
   chase a rival around a corner — but they only shoot at a rival while they can
   actually see them. */
function botCanSee(e, t) {
  const b = e.bot;
  const dx = t.x - e.x, dz = t.z - e.z, dy = t.y - e.y;
  const distXZ = Math.hypot(dx, dz);
  const dist3 = Math.hypot(distXZ, dy);
  if (dist3 > 34) return false;
  if (dist3 < 6.0) return true;                  // close enough to hear / feel them
  if (t === b.attacker && b.attackerTimer > 0 && dist3 < 24) return true; // being hit gives them away
  const fwdX = -Math.sin(e.yaw), fwdZ = -Math.cos(e.yaw);
  const flat = distXZ || 1;
  const dot = (dx * fwdX + dz * fwdZ) / flat;
  if (dot < (distXZ < 10 ? -0.15 : 0.12)) return false; // behind their back
  return botLOS(e, t.x, t.y + 1.05, t.z);
}
function botPerceive(e) {
  const b = e.bot;
  const now = worldTime;
  const known = b.known;
  for (const id in known) {
    if (now - known[id].at > 9) delete known[id];
  }
  for (const t of entities) {
    if (!t.alive || t === e || t.attract) continue;
    if (!botCanSee(e, t)) continue;
    let k = known[t.id];
    if (!k) {
      k = known[t.id] = { x: t.x, y: t.y, z: t.z, vx: t.vx, vz: t.vz, at: now, firstAt: now };
      // somebody just came into view — take a look even between think beats
      if (!b.target && matchTime > (b.wakeAt || 0)) b.thinkTimer = Math.min(b.thinkTimer, rand(0.08, 0.24));
    }
    k.x = t.x; k.y = t.y; k.z = t.z; k.vx = t.vx; k.vz = t.vz; k.at = now;
  }
  b.visible = false;
  if (b.target) {
    const k = known[b.target.id];
    if (k && now - k.at < 0.3) b.visible = true;
  }
}

/* ------------------------------ terrain helpers -------------------------- */
function floorTopAt(x, z, feetY, maxUp = 1.05, maxDown = 0.6) {
  const bx = Math.floor(x), bz = Math.floor(z);
  const hi = Math.floor(feetY + maxUp - 1 + 0.0001);
  const lo = Math.floor(feetY - maxDown);
  for (let y = hi; y >= lo; y--) {
    if (world.has(bx, y, bz)) return y + 1;
  }
  return null;
}
function safeDirAhead(e, dx, dz, dist = 0.6) {
  const l = Math.hypot(dx, dz);
  if (l < 0.001) return false;
  dx /= l; dz /= l;
  const tx = e.x + dx * dist, tz = e.z + dz * dist;
  if (Math.abs(tx) > 46 || Math.abs(tz) > 46) return false;
  return floorTopAt(tx, tz, e.y, 1.05, 0.58) !== null;
}
function botHeadroomOK(cx, cz, top) {
  return !collidesAt(cx + 0.5, top + 0.02, cz + 0.5, 1.74, 0.26);
}

/* ------------------------------ inventory use ----------------------------- */
function botUseById(e, id) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id) {
      e.selected = i;
      return useSelectedItem(e, { silent: true });
    }
  }
  return false;
}
function botUseBestSword(e) {
  const id = botBestSword(e);
  if (!id) return false;
  return botUseById(e, id);
}
function botShootBow(e, target) {
  const d = DIFFICULTY[save.difficulty];
  const eyeY = e.y + 1.52;
  const tx = target.x, ty = target.y + 1.05, tz = target.z;
  const dist = Math.hypot(tx - e.x, ty - eyeY, tz - e.z);
  const t = dist / 34;
  const spread = botAimSpread(e) * Math.min(1, dist / 9);
  const ax = tx + target.vx * t * 0.85 + rand(-1, 1) * spread * dist;
  const ay = ty + 0.5 * 8.5 * t * t + rand(-0.6, 0.6) * spread * dist;
  const az = tz + target.vz * t * 0.85 + rand(-1, 1) * spread * dist;
  botSetLook(e, ax, ay, az);
  e.model.swing = 1; e.attackAnim = 1;
  return botUseById(e, 'bow');
}
function botThrowSteal(e, target) {
  const d = DIFFICULTY[save.difficulty];
  const dist = Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z);
  const t = dist / 23;
  const spread = botAimSpread(e) * Math.min(1, dist / 8) * 1.2;
  const ax = target.x + target.vx * t * 0.7 + rand(-1, 1) * spread * dist;
  const ay = target.y + 1.0 + 0.5 * 7 * t * t + rand(-0.4, 0.4) * spread * dist;
  const az = target.z + target.vz * t * 0.7 + rand(-1, 1) * spread * dist;
  botSetLook(e, ax, ay, az);
  e.model.swing = 1; e.attackAnim = 1;
  return botUseById(e, 'steal_ball');
}
function botThrowBomb(e, target) {
  if (e.attackCooldown > 0) return false;
  let slot = -1;
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (e.hotbar[i] && e.hotbar[i].id === 'bouncy_bomb') { slot = i; break; }
  if (slot < 0) return false;
  const d = DIFFICULTY[save.difficulty];
  const eye = entityEye(e, new THREE.Vector3());
  const dx0 = target.x - eye.x, dz0 = target.z - eye.z;
  const dist = Math.hypot(dx0, target.y - eye.y, dz0);
  const g = theme.gravity;
  const t = clamp(dist / 11.5, 0.72, 1.75);
  const spread = botAimSpread(e) * Math.min(1, dist / 10);
  const ax = target.x + target.vx * t * 0.75 + rand(-1, 1) * spread * dist * 0.7;
  const az = target.z + target.vz * t * 0.75 + rand(-1, 1) * spread * dist * 0.7;
  const ay = target.y + 0.6 + rand(-0.5, 0.5);
  const v = new THREE.Vector3((ax - eye.x) / t, (ay - eye.y + 0.5 * g * t * t) / t, (az - eye.z) / t);
  e.selected = slot;
  e.model.swing = 1; e.attackAnim = 1;
  spawnBomb(e, { x: eye.x, y: eye.y - 0.1, z: eye.z, velocity: v, fuse: Math.min(2.15, t + 0.12) });
  consumeSelected(e, 1);
  sfx.bow();
  e.attackCooldown = 0.45;
  e.bot.bombAt = rand(3.6, 6.2);
  return true;
}
function botThrowRemote(e, target) {
  if (e.attackCooldown > 0 || (e.remote && !e.remote.dead)) return false;
  let slot = -1;
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (e.hotbar[i] && e.hotbar[i].id === 'remote_charge') { slot = i; break; }
  if (slot < 0) return false;
  const d = DIFFICULTY[save.difficulty];
  const eye = entityEye(e, new THREE.Vector3());
  const dist = Math.hypot(target.x - eye.x, target.z - eye.z);
  const g = theme.gravity * 0.85;
  const t = clamp(dist / 13 + 0.18, 0.35, 1.05);
  const spread = botAimSpread(e) * Math.min(1, dist / 9);
  const ax = target.x + target.vx * t * 0.75 + rand(-1, 1) * spread * dist * 0.6;
  const az = target.z + target.vz * t * 0.75 + rand(-1, 1) * spread * dist * 0.6;
  const ay = target.y + 0.75 + rand(-0.4, 0.4);
  const v = new THREE.Vector3((ax - eye.x) / t, (ay - eye.y + 0.5 * g * t * t) / t, (az - eye.z) / t);
  e.selected = slot;
  e.model.swing = 1; e.attackAnim = 1;
  spawnRemote(e, { x: eye.x, y: eye.y - 0.08, z: eye.z, velocity: v, autoDetonateAt: worldTime + t + 0.32 });
  consumeSelected(e, 1);
  sfx.bow();
  e.attackCooldown = 0.45;
  e.bot.remoteAt = rand(4, 7);
  return true;
}
function botQuaff(e) {
  if (e.attackCooldown > 0) return false;
  const st = botStyle(e);
  const ef = e.effects;
  if (hasItem(e, 'potion_speed') && ef.speed <= 0.1 && Math.random() < 0.72 * (0.75 + 0.25 * st.ranged)) return botUseById(e, 'potion_speed');
  if (hasItem(e, 'potion_jump') && ef.jump <= 0.1 && Math.random() < 0.6 * (0.7 + 0.3 * st.jump)) return botUseById(e, 'potion_jump');
  if (hasItem(e, 'potion_chaos') && ef.chaos <= 0.1 && ef.poison <= 0.1 && e.hp > 12 && Math.random() < 0.35 * (st.chaos || 1)) return botUseById(e, 'potion_chaos');
  return false;
}
function botEat(e) {
  if (!e.alive || e.attackCooldown > 0 || e.bot.eatCooldown > 0) return false;
  const st = botStyle(e);
  if (e.hp > 14.6 + (st.caution || 1)) return false;
  // prefer the bigger heal when badly hurt, otherwise use apples first
  const order = (e.hp <= 11 && hasItem(e, 'golden_apple')) ? ['golden_apple', 'apple'] : ['apple', 'golden_apple'];
  for (const id of order) {
    if (!hasItem(e, id)) continue;
    if (botUseById(e, id)) {
      e.bot.eatCooldown = rand(0.9, 1.5) * (0.85 + 0.15 * (st.caution || 1));
      if (e.hp <= 11.5) e.bot.retreatUntil = worldTime + rand(0.9, 1.4) * (st.caution || 1);
      return true;
    }
  }
  return false;
}

/* ------------------------------- pathfinding ------------------------------ */
// A small weighted grid search over the voxel tops around a bot. Walking a
// pillar cell costs 1, stepping up/down a bit more, bridging a gap 2.4 per cell
// (or a 2.1 leap across a single gap when out of blocks). Bridges are capped by
// the blocks the bot is actually carrying so plans never ask for more blocks
// than it has. The resulting cost field doubles as "how hard is each rival to
// reach" for target selection.
function botHeapPush(heap, node) {
  heap.push(node);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p].cost <= heap[i].cost) break;
    const t = heap[p]; heap[p] = heap[i]; heap[i] = t;
    i = p;
  }
}
function botHeapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = i;
      if (l < heap.length && heap[l].cost < heap[m].cost) m = l;
      if (r < heap.length && heap[r].cost < heap[m].cost) m = r;
      if (m === i) break;
      const t = heap[m]; heap[m] = heap[i]; heap[i] = t;
      i = m;
    }
  }
  return top;
}
function botCostField(e, opts = {}) {
  const blocks = botBlockCount(e);
  const maxBridge = opts.maxBridge !== undefined ? opts.maxBridge : Math.min(blocks, 14);
  const maxCost = opts.maxCost || 56;
  const maxNodes = opts.maxNodes || 950;
  const sx = Math.floor(e.x), sz = Math.floor(e.z);
  let startTop = floorTopAt(e.x, e.z, e.y, 1.05, 0.72);
  if (startTop === null) startTop = Math.floor(e.y + 0.05);
  const start = { x: sx, z: sz, top: startTop, cost: 0, bridges: 0, bridge: false, jump: false, drop: false, prev: null };
  const nodes = new Map();
  nodes.set(sx + ',' + sz, start);
  const heap = [start];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let popped = 0;
  while (heap.length && popped < maxNodes) {
    const cur = botHeapPop(heap);
    popped++;
    if (cur.cost > maxCost) break;
    if (nodes.get(cur.x + ',' + cur.z) !== cur) continue;
    for (let di = 0; di < 4; di++) {
      const dx = dirs[di][0], dz = dirs[di][1];
      const nx = cur.x + dx, nz = cur.z + dz;
      if (nx < -45 || nx > 45 || nz < -45 || nz > 45) continue;
      const key = nx + ',' + nz;
      const existing = nodes.get(key);
      const solidTop = floorTopAt(nx + 0.5, nz + 0.5, cur.top, 1.02, 5.4);
      let cand = null;
      if (solidTop !== null) {
        if (solidTop > cur.top + 1.02) continue;
        if (!botHeadroomOK(nx, nz, solidTop)) continue;
        let cost, drop = false;
        if (solidTop > cur.top + 0.01) cost = 1.3;
        else if (solidTop < cur.top - 1.02) { cost = 1.4 + (cur.top - solidTop) * 0.35; drop = true; }
        else if (solidTop < cur.top - 0.01) cost = 1.12;
        else cost = 1.0;
        cand = { x: nx, z: nz, top: solidTop, cost, bridges: cur.bridges, bridge: false, jump: false, drop, prev: cur };
      } else {
        if (!botHeadroomOK(nx, nz, cur.top)) continue;
        if (cur.bridges < maxBridge && !blockIntersectsEntity(nx, cur.top - 1, nz, e)) {
          cand = { x: nx, z: nz, top: cur.top, cost: 2.4, bridges: cur.bridges + 1, bridge: true, jump: false, drop: false, prev: cur };
        } else {
          // no blocks left for a bridge: try leaping a single-cell gap
          const lx = nx + dx, lz = nz + dz;
          if (lx < -45 || lx > 45 || lz < -45 || lz > 45) continue;
          const landTop = floorTopAt(lx + 0.5, lz + 0.5, cur.top, 1.02, 1.62);
          if (landTop === null || Math.abs(landTop - cur.top) > 1.05 || !botHeadroomOK(lx, lz, landTop)) continue;
          cand = { x: nx, z: nz, top: cur.top, cost: 2.1, bridges: cur.bridges, bridge: false, jump: true, drop: false, prev: cur };
        }
      }
      if (!cand) continue;
      const nc = cur.cost + cand.cost;
      if (nc > maxCost) continue;
      if (existing && existing.cost <= nc) continue;
      cand.cost = nc;
      nodes.set(key, cand);
      botHeapPush(heap, cand);
    }
  }
  return { start, nodes, hasBlocks: blocks > 0 };
}
function botPlanPath(e, gx, gy, gz, opts = {}) {
  const field = opts.field || botCostField(e, opts);
  const stopDist = opts.stopDist || 2.1;
  const yTol = opts.yTol !== undefined ? opts.yTol : 2.6;
  let goal = null, bestScore = Infinity;
  for (const node of field.nodes.values()) {
    if (Math.abs(node.top - gy) > yTol) continue;
    const d = Math.hypot(node.x + 0.5 - gx, node.z + 0.5 - gz);
    if (d > stopDist) continue;
    const score = node.cost + d * 1.5 + (node.bridge ? 0.5 : 0);
    if (score < bestScore) { bestScore = score; goal = node; }
  }
  const reached = !!goal;
  if (!goal) {
    // no complete route: head to the reachable cell that gets us closest
    let bd = Infinity;
    for (const node of field.nodes.values()) {
      const d = Math.hypot(node.x + 0.5 - gx, node.z + 0.5 - gz) + Math.abs(node.top - gy) * 1.4;
      if (d < bd) { bd = d; goal = node; }
    }
  }
  if (!goal || goal === field.start) return { path: [], reached, cost: 0 };
  const path = [];
  for (let n = goal; n && n !== field.start; n = n.prev) {
    path.push({ x: n.x, z: n.z, top: n.top, bridge: n.bridge, jump: n.jump, drop: n.drop });
  }
  path.reverse();
  return { path, reached, cost: goal.cost };
}
function botEnsurePath(e, gx, gy, gz, opts = {}) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  const now = worldTime;
  const id = opts.id !== undefined ? opts.id : -1;
  const interval = opts.planInterval !== undefined ? opts.planInterval : (0.26 + d.reaction * 0.5) * ((b.style && b.style.think) || 1);
  let need = b.pathGoalId !== id || !b.path;
  if (!need) {
    const consumed = b.pathIdx >= b.path.length;
    const moved = b.pathGoal ? Math.hypot(b.pathGoal.x - gx, b.pathGoal.z - gz) : 99;
    const yMoved = b.pathGoal ? Math.abs(b.pathGoal.y - gy) : 99;
    if (consumed) need = now - b.pathAt >= Math.min(interval, 0.2);
    else if (moved > (opts.goalLeash || 1.3) || yMoved > 1.2 || now - b.pathAt >= interval) need = true;
  }
  if (need && b.planCooldown <= 0) {
    const plan = botPlanPath(e, gx, gy, gz, opts);
    b.path = plan.path;
    b.pathIdx = 0;
    b.pathAt = now;
    b.planCooldown = opts.replanMin !== undefined ? opts.replanMin : 0.16;
    b.pathGoalId = id;
    b.pathGoal = { x: gx, y: gy, z: gz };
    b.pathReached = plan.reached;
    b.pathCost = plan.cost;
    b.buildFails = 0;
    return plan;
  }
  return { path: b.path, reached: b.pathReached, cost: b.pathCost };
}
function botPlaceBridgeBlock(e, wy, wx, wz) {
  const b = e.bot;
  const id = botHasBlock(e);
  if (!id) return false;
  const def = ITEMS[id];
  const rec = placeWorldBlock(e, wx, wy, wz, def.blockType, { kind: 'placed', ignoreEntity: e });
  if (!rec) return false;
  botConsumeBlock(e, id);
  e.model.swing = Math.max(e.model.swing, 0.55);
  if (player && Math.hypot(player.x - e.x, player.z - e.z) < 16) {
    sfx.place();
    spawnBlockSparks(wx, wy, wz, def.blockType, 3);
  }
  return true;
}
// returns 1 while actively steering, 0 while waiting in place (mid-bridge
// placement / airborne braking), -1 when there is no path left to follow
function botFollowPath(e, dt, opts = {}) {
  const b = e.bot;
  const path = b.path;
  if (!path || !path.length) { e.wishX = 0; e.wishZ = 0; return -1; }
  if (b.pathIdx < 0) b.pathIdx = 0;
  let wp = path[b.pathIdx];
  while (wp) {
    const dx = wp.x + 0.5 - e.x, dz = wp.z + 0.5 - e.z;
    const d = Math.hypot(dx, dz);
    const dy = e.y - wp.top;
    let advance = false;
    if (wp.jump) {
      if (!e.onGround && d < 0.85) advance = true;
      else if (d < 0.34 && Math.abs(dy) < 1.35) advance = true;
    } else if (wp.drop) {
      if (e.onGround && e.y <= wp.top + 0.28 && d < 0.62) advance = true;
    } else if (d < 0.34 && Math.abs(dy) < 1.35) {
      advance = true;
    }
    if (!advance) break;
    b.pathIdx++;
    wp = path[b.pathIdx];
  }
  if (!wp) { e.wishX = 0; e.wishZ = 0; return -1; }

  // real players don't robot-walk cell centre to cell centre: cut a corner when
  // the following cell is on plain ground and the straight line between is clear
  if (e.onGround && b.pathIdx + 1 < path.length && !wp.bridge && !wp.jump && !wp.drop) {
    const nxt = path[b.pathIdx + 1];
    if (nxt && !nxt.bridge && !nxt.jump && !nxt.drop && Math.abs(nxt.top - wp.top) < 0.6) {
      const ndx = nxt.x + 0.5 - e.x, ndz = nxt.z + 0.5 - e.z;
      const nd = Math.hypot(ndx, ndz);
      if (nd > 0.55 && nd < 2.7) {
        const nux = ndx / nd, nuz = ndz / nd;
        let clear = true;
        for (const s of [0.55, 1.0, 1.45]) {
          const dist = Math.min(s, nd - 0.2);
          if (dist < 0.3) continue;
          if (floorTopAt(e.x + nux * dist, e.z + nuz * dist, e.y, 1.05, 0.68) === null) { clear = false; break; }
        }
        if (clear) { b.pathIdx++; wp = nxt; }
      }
    }
  }

  const cx = wp.x + 0.5, cz = wp.z + 0.5;
  const dx = cx - e.x, dz = cz - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d;

  // bridging: stop on the edge of the current cell, place the next block, walk on
  if (wp.bridge && floorTopAt(cx, cz, e.y, 1.05, 0.72) === null) {
    e.wishX = 0; e.wishZ = 0;
    if (!opts.keepYaw) {
      const wantYaw = Math.atan2(-ux, -uz);
      e.yaw += unitAngleDelta(e.yaw, wantYaw) * Math.min(1, dt * botTurnRate(e, 9));
      e.pitch += (0 - e.pitch) * Math.min(1, dt * 4);
    }
    if (Math.abs(e.y - wp.top) > 0.95) { b.path = null; b.pathGoalId = -98; return -1; }
    if (!e.onGround) return 0;
    if (b.buildCooldown > 0) return 0;
    const fy = Math.round(wp.top) - 1;
    if (world.has(wp.x, fy, wp.z)) { b.buildCooldown = 0.1; return 0; }
    if (botPlaceBridgeBlock(e, fy, wp.x, wp.z)) {
      b.buildCooldown = 0.16;
      b.buildFails = 0;
    } else {
      b.buildFails = (b.buildFails || 0) + 1;
      b.buildCooldown = 0.22;
      if (b.buildFails > 2 || !botHasBlock(e)) {
        b.buildFails = 0;
        b.path = null;
        b.pathGoalId = -99;
        return -1;
      }
    }
    return 0;
  }

  // leap a single-cell gap when there are no blocks for a bridge
  if (wp.jump && floorTopAt(cx, cz, e.y, 1.05, 0.72) === null) {
    if (e.onGround && d < 0.74 && b.jumpCooldown <= 0) {
      e.jumpQueued = true;
      b.jumpCooldown = 0.65;
    }
  }

  const sp = botSpeed(e) * (opts.speedMul || 1);
  let mode = 1;
  const plain = !wp.bridge && !wp.jump && !wp.drop && e.onGround && Math.abs(e.y - wp.top) < 0.6 && opts.weave !== false;
  let vx = ux, vz = uz;
  if (plain && d > 0.45) {
    // slight natural weave + stride rhythm so travel doesn't look like a rail
    b.weavePhase += dt * (2.3 + (b.style.jump || 1) * 0.7);
    const side = Math.sin(b.weavePhase) * 0.13;
    const px = -uz, pz = ux;
    if (Math.abs(side) > 0.02 && safeDirAhead(e, px * Math.sign(side), pz * Math.sign(side), 0.42)) {
      vx += px * side; vz += pz * side;
    }
    const vl = Math.hypot(vx, vz) || 1;
    vx /= vl; vz /= vl;
  }
  // don't sail past the waypoint while airborne
  if (!e.onGround && !wp.jump && d < 0.42) {
    e.wishX = 0; e.wishZ = 0; mode = 0;
  } else {
    e.wishX = vx * sp;
    e.wishZ = vz * sp;
  }
  // hop over a one-block lip in the way
  if (e.onGround && b.jumpCooldown <= 0 && collidesAt(e.x + ux * 0.5, e.y + 0.15, e.z + uz * 0.5)) {
    e.jumpQueued = true;
    b.jumpCooldown = 0.62;
  }
  // (no casual sprint-hops here: on 1-wide bridges a forward hop sails into the
  // gap before the next block goes down, and real players don't want that either)
  if (!opts.keepYaw) {
    const wantYaw = Math.atan2(-ux, -uz);
    e.yaw += unitAngleDelta(e.yaw, wantYaw) * Math.min(1, dt * botTurnRate(e, 8.5));
    e.pitch += (0 - e.pitch) * Math.min(1, dt * 4.5);
  }
  return mode;
}

/* ------------------------ special movement helpers ----------------------- */
function botConsumeBlock(e, id) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id && ITEMS[id].type === 'block') {
      s.count -= 1;
      if (s.count <= 0) e.hotbar[i] = null;
      return true;
    }
  }
  return false;
}
function botPillarUp(e) {
  const b = e.bot;
  const id = botHasBlock(e);
  if (!id) return false;
  if (e.onGround && b.jumpCooldown <= 0) {
    e.jumpQueued = true;
    b.jumpCooldown = 0.62;
    b.towerJump = worldTime + 0.42;
    b.climbCooldown = Math.max(b.climbCooldown || 0, 0.5);
    return false;
  }
  if (!e.onGround && b.towerJump && worldTime >= b.towerJump && e.vy < 1.3) {
    const bx = Math.floor(e.x), bz = Math.floor(e.z);
    const by = Math.floor(e.y - 0.55);
    if (!world.has(bx, by, bz) && canPlaceBlockAt(bx, by, bz, e)) {
      const rec = placeWorldBlock(e, bx, by, bz, ITEMS[id].blockType, { kind: 'placed', ignoreEntity: e });
      if (rec) {
        botConsumeBlock(e, id);
        b.towerJump = 0;
        b.climbCooldown = 0.4;
        b.path = null;
        b.pathGoalId = -98;
        if (player && Math.hypot(player.x - e.x, player.z - e.z) < 16) sfx.place();
        spawnBlockSparks(bx, by, bz, ITEMS[id].blockType, 4);
        return true;
      }
    }
    b.towerJump = 0;
    b.climbCooldown = 1.5;
  }
  return false;
}

// Pick a spot around the target from which a sword hit would shove them toward
// a gap (or at least off their current ledge), preferring spots close to us.
function botUpdateStrikeSpot(e, target) {
  const b = e.bot;
  const ty = target.y;
  let bestX = e.x, bestZ = e.z, bestScore = -Infinity;
  const base = Math.atan2(e.z - target.z, e.x - target.x);
  for (let i = 0; i < 8; i++) {
    const ang = base + (i / 8) * TAU;
    const px = target.x + Math.cos(ang) * 1.45;
    const pz = target.z + Math.sin(ang) * 1.45;
    if (floorTopAt(px, pz, ty, 1.25, 1.4) === null) continue;
    const ux = -Math.cos(ang), uz = -Math.sin(ang);
    let score = 0;
    if (floorTopAt(target.x + ux * 1.9, target.z + uz * 1.9, ty, 0.5, 1.2) === null) score += 1.6;
    if (floorTopAt(target.x + ux * 2.8, target.z + uz * 2.8, ty, 0.5, 2.0) === null) score += 0.9;
    score -= Math.hypot(px - e.x, pz - e.z) * 0.32;
    score += Math.cos(ang - base) * 0.2;
    if (score > bestScore) { bestScore = score; bestX = px; bestZ = pz; }
  }
  b.strikeX = bestX;
  b.strikeZ = bestZ;
  b.strikeAt = worldTime + rand(0.35, 0.6);
}

function botFindArrowThreat(e) {
  let best = null, bestT = 0.8;
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    if (p.type !== 'arrow' && p.type !== 'steal') continue;
    if (p.owner === e) continue;
    const vx = p.vx, vy = p.vy, vz = p.vz;
    const sp2 = vx * vx + vy * vy + vz * vz;
    if (sp2 < 36) continue;
    const rx = e.x - p.x, ry = (e.y + 1.02) - p.y, rz = e.z - p.z;
    const t = (rx * vx + ry * vy + rz * vz) / sp2;
    if (t < 0.02 || t > 0.8) continue;
    const ddx = (p.x + vx * t) - e.x, ddz = (p.z + vz * t) - e.z;
    const lateral = Math.hypot(ddx, ddz);
    const radius = p.type === 'arrow' ? 1.05 : 0.9;
    if (lateral > radius) continue;
    if (Math.hypot(rx, rz) > 24) continue;
    if (t < bestT) { bestT = t; best = { t, vx, vz, lateral }; }
  }
  return best;
}
function botPickDodgeDir(e, threat) {
  const fl = Math.hypot(threat.vx, threat.vz) || 1;
  const px = -threat.vz / fl, pz = threat.vx / fl;
  let s = (Math.random() < 0.5 ? -1 : 1) * ((e.bot.strafeDir || 1));
  for (let i = 0; i < 2; i++) {
    const dx = px * s, dz = pz * s;
    if (safeDirAhead(e, dx, dz, 0.55) && safeDirAhead(e, dx, dz, 1.05)) return { x: dx, z: dz };
    s = -s;
  }
  return null;
}
function botTryMoveDir(e, sp, dirs) {
  for (const d of dirs) {
    const l = Math.hypot(d[0], d[1]);
    if (l < 0.01) continue;
    const ux = d[0] / l, uz = d[1] / l;
    if (safeDirAhead(e, ux, uz, 0.5) && safeDirAhead(e, ux, uz, 0.95)) {
      e.wishX = ux * sp; e.wishZ = uz * sp; return true;
    }
  }
  return false;
}
// ring of 16 directions; picks the passable one best matching the wish vector
function botScanMove(e, sp, wantX, wantZ) {
  let bx = 0, bz = 0, best = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, ux = Math.cos(a), uz = Math.sin(a);
    if (!safeDirAhead(e, ux, uz, 0.5) || !safeDirAhead(e, ux, uz, 0.95)) continue;
    const sc = ux * wantX + uz * wantZ + (safeDirAhead(e, ux, uz, 1.55) ? 0.2 : 0);
    if (sc > best) { best = sc; bx = ux; bz = uz; }
  }
  if (best > -Infinity) { e.wishX = bx * sp; e.wishZ = bz * sp; return true; }
  e.wishX = 0; e.wishZ = 0; return false;
}
function botKiteMove(e, target, dt, speedMul) {
  const b = e.bot;
  const dx = target.x - e.x, dz = target.z - e.z;
  const distXZ = Math.hypot(dx, dz) || 1;
  const nx = dx / distXZ, nz = dz / distXZ;
  const sp = botSpeed(e) * (speedMul || 0.95);
  if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.6, 1.2); }
  const tx = -nz * b.strafeDir, tz = nx * b.strafeDir;
  if (botTryMoveDir(e, sp, [
    [-nx, -nz],
    [-nx * 0.76 + tx * 0.65, -nz * 0.76 + tz * 0.65],
    [-nx * 0.76 - tx * 0.65, -nz * 0.76 - tz * 0.65],
    [tx, tz], [-tx, -tz]
  ])) return;
  botScanMove(e, sp, -nx, -nz);
}
function botStrafeMove(e, target, dt, speedMul) {
  const b = e.bot;
  const dx = target.x - e.x, dz = target.z - e.z;
  const distXZ = Math.hypot(dx, dz) || 1;
  const nx = dx / distXZ, nz = dz / distXZ;
  if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.65, 1.45); }
  const tx = -nz * b.strafeDir, tz = nx * b.strafeDir;
  const sp = botSpeed(e) * (speedMul || 0.6);
  if (!botTryMoveDir(e, sp, [
    [tx, tz], [-tx, -tz],
    [tx * 0.75 - nx * 0.55, tz * 0.75 - nz * 0.55],
    [tx * 0.75 + nx * 0.55, tz * 0.75 + nz * 0.55],
    [-nx, -nz], [nx, nz]
  ])) {
    botScanMove(e, sp, tx, tz);
  }
  if (e.onGround && b.jumpCooldown <= 0 && Math.random() < dt * 0.3) {
    e.jumpQueued = true; b.jumpCooldown = rand(1.1, 2.0);
  }
}

/* ------------------------------- targeting ------------------------------- */
function botThink(bot) {
  const d = DIFFICULTY[save.difficulty];
  const b = bot.bot;
  if (!b) return;
  botPerceive(bot);
  const style = botStyle(bot);
  const now = worldTime;
  const field = botCostField(bot);
  const hasRanged = botHasRanged(bot);
  let best = null, bestScore = Infinity;
  for (const t of entities) {
    if (!t.alive || t === bot || t.attract) continue;
    // only rivals this bot has actually seen or heard (and still remembers)
    const k = b.known[t.id];
    if (!k || now - k.at > 8) continue;
    const kx = k.x, ky = k.y, kz = k.z;
    const distXZ = Math.hypot(kx - bot.x, kz - bot.z);
    const dy = ky - bot.y;
    // cheapest reachable cell in or around where the target was last seen
    let pathCost = Infinity;
    const tcx = Math.floor(kx), tcz = Math.floor(kz);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const node = field.nodes.get((tcx + ox) + ',' + (tcz + oz));
        if (!node || Math.abs(node.top - ky) > 2.3) continue;
        const cellD = Math.hypot(node.x + 0.5 - kx, node.z + 0.5 - kz);
        const c = node.cost + cellD * 0.9;
        if (c < pathCost) pathCost = c;
      }
    }
    const reachable = pathCost < Infinity;
    let score;
    if (reachable) score = pathCost * 0.85;
    else score = distXZ * 1.15 + 15 + Math.max(0, Math.abs(dy) - 2) * 2;
    score += distXZ * (0.16 / (style.aggro || 1));
    if (b.attacker === t && b.attackerTimer > 0) score -= 4.2 * (0.7 + 0.3 * (style.aggro || 1));
    if (t.hp <= 7) score -= 1.5 * (style.loot || 1);
    if (t === player) score -= 0.35;
    const fresh = now - k.at < 0.55;
    if (!fresh) score += 2.0; // a stale sighting is less urgent than a fresh one
    // snipers love a clean long shot, but not being crowded
    if (hasRanged && fresh && (style.ranged || 1) > 1.15 && distXZ > 4 && distXZ < 22 && botLOS(bot, kx, ky + 1.05, kz)) {
      score -= 3.4 * ((style.ranged || 1) - 0.65);
      if (distXZ < 3.6) score += 1.8;
    }
    // tricksters like clustered rivals to bomb
    if ((style.special || 1) > 1.25 && fresh) {
      let clump = 0;
      for (const o of entities) if (o.alive && o !== t && !o.attract && Math.hypot(o.x - kx, o.z - kz) < 3.4) clump++;
      if (clump > 0) score -= clump * 1.2;
    }
    // cautious builders prefer fights closer to solid ground
    if ((style.build || 1) > 1.15 && reachable) score += distXZ * 0.04;
    // spread out: don't dogpile a rival another bot is already hunting
    let rivals = 0;
    for (const o of bots) {
      if (o === bot || !o.alive || !o.bot) continue;
      if (o.bot.target === t && Math.hypot(o.x - bot.x, o.z - bot.z) > 2.5) rivals++;
    }
    if (rivals > 0) score += rivals * ((2.6 + 0.5 * d.dodge) / (style.aggro || 1));
    if (!reachable && !hasRanged) score += 14;
    if (dy > 2.2) score += (dy - 2.2) * 2.2;
    if (score < bestScore) { bestScore = score; best = t; }
  }
  if (best !== b.target) {
    b.target = best;
    if (best) {
      // spotting a rival takes a beat before the swings and arrows start flying
      b.acquireAt = now;
      b.reactTimer = (0.12 + d.reaction) * rand(0.8, 1.3) * (style.react || 1);
      b.path = null; b.pathGoalId = -1;
      b.hunt = null;
    }
  }
  b.thinkTimer = rand(d.thinkMin, d.thinkMax) * (style.think || 1);
}

/* Bot inventory management: when a bot's hotbar is full and fresh loot arrives,
   kick out the least useful non-essential stack so blocks and weapons keep flowing. */
function botItemValue(e, slot) {
  if (!slot) return 0;
  const def = ITEMS[slot.id];
  if (!def) return 0;
  if (def.type === 'block') return 120;
  if (def.type === 'totem') return 95;
  if (def.type === 'sword') return slot.id === botBestSword(e) ? 85 : 32;
  if (def.type === 'bow') return 72;
  if (def.type === 'floor') return 64;
  if (def.type === 'updraft') return 60;
  if (def.type === 'snowdash') return 48;
  if (def.type === 'bomb' || def.type === 'remote') return 54;
  if (def.type === 'steal') return 42;
  if (def.type === 'food') return e.hp < 13 ? 58 : 36;
  if (def.type === 'potion') return 30;
  return 22;
}
function botMakeRoomFor(e, incomingId) {
  const nd = ITEMS[incomingId];
  if (!nd) return false;
  const incomingVal = nd.type === 'block' ? 118 : nd.type === 'totem' ? 92 : nd.type === 'sword' ? 56 :
    nd.type === 'bow' ? 70 : nd.type === 'floor' || nd.type === 'updraft' ? 60 : nd.type === 'bomb' || nd.type === 'remote' ? 52 :
    nd.type === 'food' ? 40 : 30;
  let worst = -1, worstVal = Infinity;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (!s) return true;
    const v = botItemValue(e, s);
    if (v < worstVal) { worstVal = v; worst = i; }
  }
  if (worst < 0 || worstVal + 10 > incomingVal) return false;
  e.hotbar[worst] = null;
  return true;
}

/* --------------------- idle searching & human pacing -------------------- */
function botLookScan(e, dt) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  if (b.scanLeft <= 0) {
    b.scanLeft = rand(0.75, 1.7) * (0.82 + 0.18 * (b.style.think || 1));
    const roll = Math.random();
    let want;
    if (b.hunt && roll < 0.55) want = botFacingYaw(e, b.hunt.x, b.hunt.z);
    else if (roll < 0.82) want = botFacingYaw(e, 0, 0) + rand(-0.55, 0.55);
    else want = e.yaw + rand(-1.5, 1.5);
    b.scanYaw = want;
  }
  const diff = unitAngleDelta(e.yaw, b.scanYaw);
  const maxStep = (1.45 + (1 - d.reaction) * 1.35) * dt * ((b.turnRate || 1));
  e.yaw += clamp(diff, -maxStep, maxStep);
  e.pitch += (Math.sin(worldTime * 1.25 + e.id) * 0.075 - e.pitch) * Math.min(1, dt * 4);
  if (b.hopAt <= 0) {
    b.hopAt = rand(1.5, 4.0) / Math.max(0.55, (b.style.jump || 1) * 0.75);
    if (e.onGround && b.jumpCooldown <= 0) { e.jumpQueued = true; b.jumpCooldown = rand(1.1, 2.2); }
  }
}
function botPickPatrolGoal(e) {
  const b = e.bot;
  let gx = null, gz = null;
  const rivals = [];
  for (const t of entities) if (t.alive && t !== e && !t.attract) rivals.push(t);
  if (rivals.length && Math.random() < 0.72) {
    // scouting: head toward another tower where rivals spawned (not their live position)
    const opts = rivals.filter((t) => Math.hypot(t.spawnX - e.x, t.spawnZ - e.z) > 2.8);
    if (opts.length) { const pick = choice(opts); gx = pick.spawnX; gz = pick.spawnZ; }
  }
  if (gx === null) {
    const opts = arena.centers.filter((c) => Math.hypot(c.wx - e.spawnX, c.wz - e.spawnZ) > 3.2 && Math.hypot(c.wx - e.x, c.wz - e.z) > 2.4);
    if (opts.length) { const c = choice(opts); gx = c.wx; gz = c.wz; }
  }
  if (gx === null) { gx = e.x; gz = e.z; }
  b.patrolX = gx; b.patrolZ = gz; b.patrolY = TOP_Y;
  b.patrolDur = rand(2.2, 4.6);
  b.path = null; b.pathGoalId = -1;
}
function botIdleBrain(e, dt) {
  const b = e.bot;
  // 1) investigate the spot where the target was last seen
  if (b.hunt) {
    b.huntAt -= dt;
    const hd = Math.hypot(b.hunt.x - e.x, b.hunt.z - e.z);
    if (hd < 1.5 || b.huntAt <= 0) {
      b.hunt = null;
    } else {
      const plan = botEnsurePath(e, b.hunt.x, b.hunt.y, b.hunt.z, { stopDist: 1.25, yTol: 2.6, id: -4, planInterval: 0.45 });
      if (plan.reached) {
        const mode = botFollowPath(e, dt, { speedMul: 0.92 });
        if (mode < 0) b.hunt = null;
        else if (mode === 1) { botFacePoint(e, b.hunt.x, b.hunt.y + 1.05, b.hunt.z, dt, botTurnRate(e, 7.5)); return; }
        else { botLookScan(e, dt); return; }
      } else {
        b.hunt = null;
      }
    }
  }
  // 2) wander toward another tower to look for rivals / a better vantage
  if (b.patrolDur > 0) {
    b.patrolDur -= dt;
    const plan = botEnsurePath(e, b.patrolX, b.patrolY, b.patrolZ, { stopDist: 1.35, yTol: 2.6, id: -5, planInterval: 0.55 });
    if (plan.reached) {
      const mode = botFollowPath(e, dt, { speedMul: 0.8 });
      if (mode < 0) { b.patrolDur = 0; b.patrolAt = Math.min(b.patrolAt, rand(0.6, 1.2)); }
      else if (mode === 0) botLookScan(e, dt);
      if (b.patrolDur > 0) return;
    } else {
      b.patrolDur = 0;
      b.patrolAt = Math.min(b.patrolAt, rand(0.6, 1.2));
    }
  }
  // 3) look around, hop a little, and soon pick another tower to check
  if (b.patrolAt <= 0) {
    botPickPatrolGoal(e);
    b.patrolAt = rand(2.6, 5.4);
  }
  e.wishX = 0; e.wishZ = 0;
  botLookScan(e, dt);
}

/* --------------------------------- bot tick ------------------------------- */
function updateBot(e, dt) {
  const b = e.bot;
  if (b.wasKnocked > 0) b.wasKnocked = Math.max(0, b.wasKnocked - dt);
  if (e.knockTimer > 0 && e.bot) b.wasKnocked = 0.95;
  updateBotBrain(e, dt);

  // knocked into the air: steer back over the nearest arena-height floor instead of
  // drifting helplessly off the edge (only after a real hit, never during normal hops)
  if (e.alive && b.wasKnocked > 0 && !e.onGround && e.knockTimer <= 0 && e.vy < 2.6 && e.y > TOP_Y - 1.3 && e.y < TOP_Y + 5 && !b.panicTimer) {
    const cx = Math.floor(e.x), cz = Math.floor(e.z);
    let best = null, bestD = 3.4;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const bx = cx + dx, bz = cz + dz;
      if (!world.has(bx, TOP_Y - 1, bz)) continue;
      const px = bx + 0.5, pz = bz + 0.5;
      const d = Math.hypot(px - e.x, pz - e.z);
      if (d < bestD) { bestD = d; best = { x: px, z: pz }; }
    }
    if (best) {
      const dx = best.x - e.x, dz = best.z - e.z, l = Math.hypot(dx, dz);
      if (l > 0.3) {
        const sp = botSpeed(e) * 1.1;
        e.wishX = (dx / l) * sp; e.wishZ = (dz / l) * sp;
        e.yaw += unitAngleDelta(e.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * botTurnRate(e, 10));
      } else { e.wishX = 0; e.wishZ = 0; }
    }
  }
}

function updateBotBrain(e, dt) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  const style = botStyle(e);
  if (e.attract) {
    e.wishX = 0; e.wishZ = 0;
    return;
  }
  if (!e.alive) return;
  if (matchState === 'countdown') { e.wishX = 0; e.wishZ = 0; return; }

  b.thinkTimer -= dt; b.attackerTimer -= dt; b.strafeTimer -= dt;
  b.recoverCooldown -= dt; b.buildCooldown -= dt; b.dashCooldown -= dt; b.eatCooldown -= dt;
  b.jumpCooldown -= dt; b.bombAt -= dt; b.remoteAt -= dt; b.stealAt -= dt; b.panicTimer -= dt;
  b.planCooldown -= dt; b.climbCooldown = (b.climbCooldown || 0) - dt;
  b.dodgeAt = (b.dodgeAt || 0) - dt;
  b.reactTimer = Math.max(0, b.reactTimer - dt);
  b.seeAt -= dt; b.scanLeft -= dt; b.patrolAt -= dt; b.hopAt -= dt;

  // chest desire bookkeeping (personality-dependent)
  if (!chestState || chestState.opened) { b.chestRolled = false; b.goChest = false; }
  else if (!b.chestRolled) {
    b.chestRolled = true;
    b.goChest = botBlockCount(e) >= 2 && Math.random() < Math.min(0.95, 0.76 * (style.chest || 1));
  }

  // match start: look around / hop a little instead of standing like a statue
  if (matchTime < (b.wakeAt || 0)) {
    e.wishX = 0; e.wishZ = 0;
    if (b.seeAt <= 0) { b.seeAt = 0.08; botPerceive(e); }
    botLookScan(e, dt);
    return;
  }

  // quick perception sweep — only what is actually in view / earshot
  if (b.seeAt <= 0) { b.seeAt = 0.08; botPerceive(e); }

  if (b.thinkTimer <= 0) {
    botThink(e);
    if (b.target && !b.goChest) botQuaff(e);
  }

  // emergency recovery while falling below the arena.
  // Only bother when the save can actually get us back to arena height —
  // otherwise a bot could hover in the pit on floor-creator platforms forever.
  if (e.vy < -0.5 && e.y < TOP_Y - 0.35 && b.recoverCooldown <= 0) {
    const catchTop = floorTopAt(e.x, e.z, e.y - 0.1, 0.7, 4.5);
    if (catchTop === null || e.y < lavaY + 2.5) {
      if (hasItem(e, 'floor_creator') && e.y > TOP_Y - 1.95) {
        if (botUseById(e, 'floor_creator')) { b.recoverCooldown = 0.75; b.path = null; return; }
      }
      if (hasItem(e, 'updraft') && e.y < TOP_Y - 1.0 && e.y > TOP_Y - 3.4 && e.vy < -4) {
        if (botUseById(e, 'updraft')) { b.recoverCooldown = 0.9; return; }
      }
      if (hasItem(e, 'snowdash') && b.dashCooldown <= 0 && e.y < TOP_Y - 0.8 && e.y > TOP_Y - 1.3) {
        let nearest = null, nd = Infinity;
        for (const c of arena.centers) {
          const dd = Math.hypot(c.wx - e.x, c.wz - e.z);
          if (dd < nd) { nd = dd; nearest = c; }
        }
        if (nearest && nd < 7.5 && nd > 0.8) {
          e.yaw = Math.atan2(-(nearest.wx - e.x), -(nearest.wz - e.z));
          e.pitch = 0.05;
          if (botUseById(e, 'snowdash')) { b.dashCooldown = 1.8; b.recoverCooldown = 0.9; return; }
        }
      }
    }
  }

  // detect primed bombs and scramble to the safest reachable direction
  let threatBomb = null, threatDist = Infinity;
  for (const p of projectiles) {
    if (p.type !== 'bomb' || p.dead) continue;
    const left = p.fuse - p.age;
    if (left < 0.05 || left > 1.9) continue;
    const dd = Math.hypot(p.x - e.x, p.z - e.z);
    if (dd < 4.9 && Math.abs(p.y - (e.y + 0.9)) < 3.8 && dd < threatDist) { threatDist = dd; threatBomb = p; }
  }
  if (threatBomb) {
    const awayX = e.x - threatBomb.x, awayZ = e.z - threatBomb.z;
    const al = Math.hypot(awayX, awayZ);
    const baseX = al > 0.05 ? awayX / al : rand(-1, 1), baseZ = al > 0.05 ? awayZ / al : rand(-1, 1);
    let esc = null, escScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const off = (i / 16) * TAU;
      const dx = Math.cos(off), dz = Math.sin(off);
      if (!safeDirAhead(e, dx, dz, 0.6) || !safeDirAhead(e, dx, dz, 1.25)) continue;
      const score = dx * baseX + dz * baseZ + (safeDirAhead(e, dx, dz, 2.1) ? 0.4 : 0);
      if (score > escScore) { escScore = score; esc = { x: dx, z: dz }; }
    }
    const fuseLeft = threatBomb.fuse - threatBomb.age;
    b.panicTimer = Math.max(b.panicTimer, Math.min(1.9, fuseLeft + 0.05));
    if (esc) { b.panicX = esc.x; b.panicZ = esc.z; } else { b.panicX = 0; b.panicZ = 0; }
    if (e.onGround && b.jumpCooldown <= 0) { e.jumpQueued = true; b.jumpCooldown = 0.5; }
  }
  if (b.panicTimer > 0) {
    if (b.panicX || b.panicZ) {
      e.wishX = b.panicX * botSpeed(e) * 1.12;
      e.wishZ = b.panicZ * botSpeed(e) * 1.12;
      const yaw = Math.atan2(-e.wishX, -e.wishZ);
      e.yaw += unitAngleDelta(e.yaw, yaw) * Math.min(1, dt * botTurnRate(e, 11));
      if (e.onGround && b.jumpCooldown <= 0 && Math.random() < 0.06) { e.jumpQueued = true; b.jumpCooldown = 0.7; }
    } else { e.wishX = 0; e.wishZ = 0; }
    e.pitch += (0 - e.pitch) * Math.min(1, dt * 8);
    return;
  }

  // read incoming arrows/steal balls and side-step (or hop) out of their path
  if (worldTime >= (b.dodgeUntil || 0) && b.dodgeAt <= 0) {
    const threat = botFindArrowThreat(e);
    if (threat && Math.random() < d.dodge) {
      const dir = botPickDodgeDir(e, threat);
      if (dir) {
        b.dodgeX = dir.x; b.dodgeZ = dir.z;
        b.dodgeUntil = worldTime + 0.3 + threat.t * 0.35;
        b.dodgeAt = 0.55;
        if (e.onGround && b.jumpCooldown <= 0 && Math.random() < 0.55) { e.jumpQueued = true; b.jumpCooldown = 0.8; }
      }
    }
  }

  // heal up
  botEat(e);

  // keep target memory in sync; drop targets that slipped away too long ago
  let target = b.target;
  if (target && !target.alive) { botThink(e); target = b.target; }
  if (target) {
    const k = b.known[target.id];
    const lostFor = k ? worldTime - k.at : 99;
    const mem = 1.35 + d.reaction * 2.0 + ((style.caution || 1) - 0.9) * 1.2;
    if (!k || lostFor > mem) {
      if (k) {
        // remember where they were last seen, then go check it out
        b.hunt = { x: k.x, y: k.y, z: k.z };
        b.huntAt = rand(2.6, 3.8);
        b.path = null; b.pathGoalId = -1;
      }
      b.target = null; target = null;
      b.thinkTimer = Math.min(b.thinkTimer, 0.18);
    }
  }
  if (target) {
    const k = b.known[target.id];
    if (k) { b.ghost.x = k.x; b.ghost.y = k.y; b.ghost.z = k.z; b.ghost.vx = k.vx; b.ghost.vz = k.vz; }
    b.visible = !!(k && worldTime - k.at < 0.3);
  } else {
    b.visible = false;
  }

  // lured to the supply chest? only commit if a full route exists
  if (b.goChest && chestState && !chestState.opened && (e.y > TOP_Y - 3.5)) {
    const cd = Math.hypot(chestState.x - e.x, chestState.z - e.z);
    const tpx = target ? (b.visible ? target.x : b.ghost.x) : 0;
    const tpz = target ? (b.visible ? target.z : b.ghost.z) : 0;
    const enemyClose = target && Math.hypot(tpx - e.x, tpz - e.z) < 2.8;
    if (!enemyClose) {
      if (cd < 1.35 && Math.abs(e.y - TOP_Y) < 1.7) {
        e.wishX = 0; e.wishZ = 0;
        botFacePoint(e, chestState.x, TOP_Y + 0.6, chestState.z, dt, botTurnRate(e, 8));
        return;
      }
      const plan = botEnsurePath(e, chestState.x, TOP_Y, chestState.z, { stopDist: 0.95, yTol: 2.3, id: -2, planInterval: 0.5 });
      if (!plan.reached) {
        b.goChest = false;
      } else {
        const mode = botFollowPath(e, dt, { speedMul: 1.0 });
        if (mode > 0) botFacePoint(e, chestState.x, TOP_Y + 0.6, chestState.z, dt, botTurnRate(e, 8.5));
        return;
      }
    }
  }

  if (!target) {
    // nobody in sight: scan, patrol to another tower, or investigate a last sighting
    botIdleBrain(e, dt);
    return;
  }

  const visible = b.visible;
  const ghost = b.ghost;
  const tp = visible ? target : ghost;
  const dx = tp.x - e.x, dz = tp.z - e.z;
  const distXZ = Math.hypot(dx, dz);
  const dy = tp.y - e.y;
  const dist3D = Math.hypot(dx, dy, dz);
  const speed = botSpeed(e);
  const swordId = botBestSword(e);
  const hasBow = hasItem(e, 'bow');
  const hasBomb = hasItem(e, 'bouncy_bomb');
  const hasRemote = hasItem(e, 'remote_charge');
  const hasSteal = hasItem(e, 'steal_ball');
  const noSword = !swordId;
  const hasAnyRanged = hasBow || hasBomb || hasRemote || hasSteal;
  const dodgeActive = worldTime < (b.dodgeUntil || 0);
  b.engaged = false;

  // human-like aiming: only release an attack once turned toward the target,
  // after the short spot-reaction beat, and while actually able to see them
  const reactReady = b.reactTimer <= 0;
  const aimErr = botFacingError(e, tp.x, tp.y + 1.02, tp.z);
  const canShoot = visible && reactReady && aimErr < 0.17;
  const canLob = visible && reactReady && aimErr < 0.34;
  const canStrike = visible && reactReady && aimErr < (dist3D < 1.8 ? 0.44 : 0.3);
  const styleSpecial = style.special || 1;
  const styleRanged = style.ranged || 1;

  // ---- special attacks first, while facing the target ----
  if (hasBomb && canLob && distXZ > 4.4 && distXZ < 15 && b.bombAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * (3.2 + d.specialChance * 4) * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowBomb(e, tp)) b.engaged = true;
  }
  if (hasRemote && canLob && (!e.remote || e.remote.dead) && distXZ > 4.5 && distXZ < 16 && b.remoteAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * (2.4 + d.specialChance * 3) * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowRemote(e, tp)) b.engaged = true;
  }
  if (hasBow && canShoot && distXZ > 2.7 && distXZ < (styleRanged > 1.15 ? 22 : 17.5) && e.attackCooldown <= 0 &&
      Math.random() < dt * (4.0 + d.specialChance * 2.5) * styleRanged && botCheckLOS(e, tp)) {
    if (botShootBow(e, tp)) b.engaged = true;
  }
  if (hasSteal && canShoot && distXZ > 2.3 && distXZ < 10 && b.stealAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * 2.2 * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowSteal(e, tp)) { b.stealAt = rand(2.6, 5.5); b.engaged = true; }
  }
  if (hasItem(e, 'snowdash') && visible && reactReady && aimErr < 0.38 && b.dashCooldown <= 0 && e.attackCooldown <= 0 &&
      distXZ > 1.0 && distXZ < 3.3 && Math.abs(dy) < 1.8 &&
      Math.random() < dt * (1.6 + d.specialChance * 1.6) * styleSpecial) {
    const nx = dx / distXZ, nz = dz / distXZ;
    if (floorTopAt(e.x + nx * 3.2, e.z + nz * 3.2, e.y, 1.25, 1.6) !== null) {
      if (botUseById(e, 'snowdash')) { b.dashCooldown = 2.4; b.engaged = true; }
    }
  }
  if (swordId && canStrike && dist3D < 3.45 && Math.abs(dy) < 3.4 && e.attackCooldown <= 0) {
    if (botUseBestSword(e)) b.engaged = true;
  }

  // ---- dodge override: quick side-step out of a projectile's path ----
  if (dodgeActive) {
    if (safeDirAhead(e, b.dodgeX, b.dodgeZ, 0.45)) {
      e.wishX = b.dodgeX * speed * 1.18;
      e.wishZ = b.dodgeZ * speed * 1.18;
      botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 11));
      return;
    }
    b.dodgeUntil = 0;
  }

  // ---- close-range sword dance: circle, hold a strike angle, shove toward gaps ----
  if (swordId && visible && dist3D < 3.5 && Math.abs(dy) < 3.4) {
    if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.65, 1.55); }
    if (worldTime >= (b.strikeAt || 0)) botUpdateStrikeSpot(e, tp);
    const nx = distXZ > 0.01 ? dx / distXZ : 1, nz = distXZ > 0.01 ? dz / distXZ : 0;
    const perpX = -nz * b.strafeDir, perpZ = nx * b.strafeDir;
    if (b.retreatUntil > worldTime && e.hp <= 11.5) {
      botKiteMove(e, tp, dt, 1.0);
    } else {
      let mx = 0, mz = 0;
      const sdx = b.strikeX - e.x, sdz = b.strikeZ - e.z, sd = Math.hypot(sdx, sdz);
      if (sd > 0.32) { mx += (sdx / sd) * 0.95; mz += (sdz / sd) * 0.95; }
      mx += perpX * 0.5; mz += perpZ * 0.5;
      if (distXZ > 2.35) { mx += nx * 0.9; mz += nz * 0.9; }
      else if (distXZ < 1.25) { mx -= nx * 0.55; mz -= nz * 0.55; }
      const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      if (safeDirAhead(e, mx, mz, 0.5) && safeDirAhead(e, mx, mz, 0.92)) {
        e.wishX = mx * speed * 0.88; e.wishZ = mz * speed * 0.88;
      } else if (safeDirAhead(e, perpX, perpZ, 0.5) && safeDirAhead(e, perpX, perpZ, 0.92)) {
        e.wishX = perpX * speed * 0.85; e.wishZ = perpZ * speed * 0.85;
      } else if (safeDirAhead(e, -perpX, -perpZ, 0.5) && safeDirAhead(e, -perpX, -perpZ, 0.92)) {
        e.wishX = -perpX * speed * 0.85; e.wishZ = -perpZ * speed * 0.85;
      } else if (safeDirAhead(e, -nx, -nz, 0.45)) {
        e.wishX = -nx * speed * 0.7; e.wishZ = -nz * speed * 0.7;
      } else {
        botScanMove(e, speed * 0.75, mx, mz);
      }
    }
    if (e.onGround && b.jumpCooldown <= 0 && Math.random() < dt * d.dodge * 0.9 * (style.jump || 1)) {
      e.jumpQueued = true; b.jumpCooldown = rand(0.9, 1.7);
    }
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 11));
    return;
  }

  // ---- no sword in hand: keep distance, plink with ranged tools, or just evade ----
  if (noSword) {
    const kiteDist = (hasAnyRanged ? 4.9 : 5.4) * (style.kite || 1);
    const wanderDist = (hasAnyRanged ? 11.5 : 7.8) * (0.85 + 0.15 * (style.ranged || 1));
    const near = distXZ < kiteDist || (b.retreatUntil > worldTime && distXZ < 6.2);
    const approach = distXZ > wanderDist || (hasAnyRanged && !botCheckLOS(e, tp));
    let pathFollowing = false;
    if (near) {
      botKiteMove(e, tp, dt, 0.98);
    } else if (approach) {
      pathFollowing = true;
      botEnsurePath(e, tp.x, tp.y, tp.z, {
        stopDist: hasAnyRanged ? 7.5 : 5.2, yTol: 2.5, id: target.id
      });
      const mode = botFollowPath(e, dt, { speedMul: 1.0 });
      if (mode < 0) botStrafeMove(e, tp, dt, 0.78);
      else if (mode === 0) { pathFollowing = true; }
    } else {
      botStrafeMove(e, tp, dt, 0.66);
    }
    if (visible || !pathFollowing) botFacePoint(e, tp.x, tp.y + 1.05, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- mid-flight pillar climb ----
  if (b.towerJump && !e.onGround) {
    e.wishX = 0; e.wishZ = 0;
    botPillarUp(e);
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }
  // target clearly above and we can't walk up to them: build a step underfoot.
  // Only for a genuine ledge (not a rival who is mid-hop), otherwise two bots
  // just keep pillaring up after each other's jumps and strand themselves.
  if (dy > 1.8 && distXZ < 6.5 && botHasBlock(e) && (visible ? target.onGround : true) &&
      (!b.pathReached || (b.path && b.path.length === 0 && dy > 1.8)) &&
      b.climbCooldown <= 0 && e.onGround && b.jumpCooldown <= 0) {
    e.wishX = 0; e.wishZ = 0;
    b.path = null; b.pathGoalId = -98;
    botPillarUp(e);
    b.climbCooldown = 0.55;
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- retreat to heal ----
  if (b.retreatUntil > worldTime && distXZ < 5.5) {
    botKiteMove(e, tp, dt, 1.0);
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- chase / approach along the planned route ----
  const stopDist = swordId ? 2.1 : (hasBow ? 7.2 : 2.1);
  botEnsurePath(e, tp.x, tp.y, tp.z, { stopDist, yTol: 2.5, id: target.id });
  const follow = botFollowPath(e, dt, { speedMul: 1.0 });
  if (follow < 0) {
    // no route right now (out of blocks to bridge the gap, or already at the
    // closest reachable cell): keep circling and firing instead of freezing
    if (distXZ < 4.8) botKiteMove(e, tp, dt, 0.95);
    else botStrafeMove(e, tp, dt, 0.68);
  }
  if (visible || follow < 0) botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 9));
}

/* --------------------------- voxel humanoid update ----------------------- */
function updateHumanoid(e, dt) {
  const m = e.model;
  const root = e.root;
  root.position.set(e.x, e.y, e.z);
  root.rotation.y = e.yaw;
  refreshHeldProp(e);

  const speed = Math.hypot(e.vx, e.vz);
  const moving = speed > 0.35 && e.alive;
  const amp = clamp(speed / 4.2, 0, 1.25);
  if (moving && e.onGround) e.stepPhase += dt * (5.5 + speed * 1.55);
  else if (moving) e.stepPhase += dt * 4.2;

  // limbs
  const swingLeg = moving ? Math.sin(e.stepPhase) * 0.72 * amp : 0;
  if (e.onGround) {
    m.legL.rotation.x = swingLeg;
    m.legR.rotation.x = -swingLeg;
    m.armL.rotation.x = -swingLeg * 0.72;
  } else {
    // airborne pose
    m.legL.rotation.x = approach(m.legL.rotation.x, -0.45, dt * 6);
    m.legR.rotation.x = approach(m.legR.rotation.x, 0.35, dt * 6);
    m.armL.rotation.x = approach(m.armL.rotation.x, -0.9, dt * 6);
  }

  // attack swing
  if (m.swing > 0) m.swing = Math.max(0, m.swing - dt * 4.4);
  const sw = Math.sin(m.swing * Math.PI);
  const attackPose = -2.25 * sw;
  if (m.swing > 0) {
    m.armR.rotation.x = attackPose - 0.15;
    m.armR.rotation.z = -0.25 * sw;
  } else {
    m.armR.rotation.x = approach(m.armR.rotation.x, (moving && e.onGround) ? swingLeg * 0.72 : (e.isPlayer ? 0 : -0.15), dt * 10);
    m.armR.rotation.z = approach(m.armR.rotation.z, 0, dt * 8);
  }

  // body bob + tiny lean
  const bob = moving && e.onGround ? Math.abs(Math.sin(e.stepPhase)) * 0.045 * amp : 0;
  m.body.position.y = bob;
  m.body.rotation.x = clamp(speed * 0.012, 0, 0.08) + (e.onGround ? 0 : -0.05);
  m.armL.rotation.z = 0.05;
  m.armR.rotation.z = m.armR.rotation.z || -0.05;

  // invulnerability shimmer / revive flicker
  if (e.invuln > 0) {
    root.visible = e.alive && (Math.floor(worldTime * 18) % 2 === 0 || e.invuln < 0.15);
  } else {
    root.visible = e.alive;
  }

  // damage flash via emissive tint
  const flashOn = e.hurtFlash > 0;
  if (flashOn !== !!m._flashOn) {
    m._flashOn = flashOn;
    for (const mat of m.mats) {
      if (mat && mat.emissive) {
        if (flashOn) { mat.emissive.setHex(0xff2233); mat.emissiveIntensity = 0.85; }
        else { mat.emissive.setHex(0x000000); mat.emissiveIntensity = 1; }
      }
    }
  }

  // nameplate health bar
  if (e.nameplate) {
    e.hpBarTimer -= dt;
    if (e.hpBarDirty || e.hpBarTimer <= 0) {
      e.nameplate.draw(e.hp, e.maxHp, false);
      e.hpBarDirty = false;
      e.hpBarTimer = 0.22;
    }
    const camD = camera ? camera.position.distanceTo(root.position) : 20;
    e.nameplate.sprite.visible = e.alive && camD < 42;
    // keep plates upright & legible at distance
    const s = clamp(camD / 14, 0.7, 1.35);
    e.nameplate.sprite.scale.set(2.9 * s, 0.725 * s, 1);
  }
}
