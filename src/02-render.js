/* ==========================================================================
   02 · render layer — textures, voxel world, sky, liquid, particles, models
   ========================================================================== */

const GLSL_NOISE = `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
    return v;
  }
`;

/* --------------------------------- textures ------------------------------- */
const TEXTURE_SEEDS = { pillar: 1337, stone: 2401, plank: 377, ice: 911, gold: 5150 };

function makeBlockTexture(def, seed) {
  const S = 16;
  const rng = makeRng(seed);
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const put = (x, y, col) => { ctx.fillStyle = `rgb(${clamp(col[0] | 0, 0, 255)},${clamp(col[1] | 0, 0, 255)},${clamp(col[2] | 0, 0, 255)})`; ctx.fillRect(x, y, 1, 1); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add = (a, n) => [a[0] + n, a[1] + n, a[2] + n];
  const { base, mortar, accent, kind } = def;
  const dark = def.dark || mortar || [40, 30, 60];
  const light = def.light || accent || [255, 255, 255];
  const rnd = (amt) => (rng() - 0.5) * 2 * amt;

  if (kind === 'brick') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(11));
        if (y % 4 === 0) col = add(col, 7);
        if (y % 4 === 3) col = add(col, -5);
        const row = Math.floor(y / 4);
        const joint = (row % 2 === 0) ? 7 : 15;
        const mortarRow = y % 4 === 3;
        const mortarCol = x === joint;
        if (mortarRow || mortarCol) col = add(mortar, rnd(8));
        else if (x === (joint + 1) % 16 || (x === 0 && joint === 15)) col = mix(col, light, 0.24);
        put(x, y, col);
        if (!mortarRow && !mortarCol && rng() < 0.022) put(x, y, mix(col, accent, 0.55));
      }
    }
    for (let i = 0; i < 3; i++) { const x = Math.floor(rng() * 16), y = Math.floor(rng() * 16); put(x, y, add(mix(base, accent, 0.5), 18)); }
  } else if (kind === 'cosmic') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(13));
        const row = Math.floor(y / 4);
        const joint = (row % 2 === 0) ? 7 : 15;
        const mortarRow = y % 4 === 3;
        const mortarCol = x === joint;
        if (mortarRow || mortarCol) col = add(mortar, rnd(9));
        else if (y % 4 === 0) col = mix(col, accent, 0.15);
        put(x, y, col);
        if (rng() < 0.028 && !mortarRow) put(x, y, mix(col, accent, 0.85));
      }
    }
    for (let i = 0; i < 4; i++) { const x = Math.floor(rng() * 16), y = Math.floor(rng() * 16); put(x, y, mix(accent, [255, 255, 255], rng() * 0.6)); }
  } else if (kind === 'plank') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(12));
        const seam = y % 4 === 3;
        if (seam) col = add(dark, rnd(7));
        else {
          if (y % 4 === 0) col = mix(col, light, 0.32);
          const grain = Math.sin((x + (y % 4) * 5.3) * 0.85 + y * 1.7);
          col = add(col, grain * 6);
          if (rng() < 0.07) col = mix(col, dark, 0.42);
        }
        const butt = ((y % 4) + Math.floor(y / 4) * 3) % 11 === 0 ? x === ((Math.floor(y / 4) * 7 + 4) % 16) : false;
        if (butt && !seam) col = add(dark, rnd(5));
        put(x, y, col);
      }
    }
  } else if (kind === 'ice') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(10));
        const d1 = (x + y) % 9, d2 = (x - y + 32) % 11;
        if (d1 < 2) col = mix(col, light, 0.62);
        if (d2 === 3) col = mix(col, light, 0.3);
        if (d2 === 5) col = mix(col, dark, 0.25);
        if (x === 0 || y === 0) col = mix(col, light, 0.5);
        if (x === 15 || y === 15) col = mix(col, dark, 0.45);
        put(x, y, col);
      }
    }
    put(3, 10, light); put(4, 9, light); put(5, 8, light); put(11, 5, dark); put(12, 6, dark);
  } else if (kind === 'gold') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(9));
        if (x === 0 || y === 0) col = mix(col, light, 0.65);
        if (x === 15 || y === 15) col = mix(col, dark, 0.72);
        if (x === 1 || y === 1) col = mix(col, light, 0.35);
        const stud = (x === 4 || x === 11) && (y === 4 || y === 11);
        if (stud) col = mix(col, light, 0.82);
        if ((x === 5 || x === 12) && (y === 5 || y === 12)) col = mix(col, dark, 0.55);
        if ((x === 6 && y === 3) || (x === 13 && y === 3) || (x === 6 && y === 10) || (x === 13 && y === 10)) col = mix(col, dark, 0.42);
        if (x >= 7 && x <= 8 && y >= 7 && y <= 8) col = add(mix(col, light, 0.65), 10);
        put(x, y, col);
      }
    }
  }
  // hand-painted bevel: light catches the top/left edge, shadow under the bottom/right
  const img = ctx.getImageData(0, 0, S, S);
  const px = (x, y) => {
    const i = (y * S + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const setPx = (x, y, col) => {
    const i = (y * S + x) * 4;
    img.data[i] = clamp(col[0], 0, 255); img.data[i + 1] = clamp(col[1], 0, 255); img.data[i + 2] = clamp(col[2], 0, 255); img.data[i + 3] = 255;
  };
  for (let x = 0; x < S; x++) {
    setPx(x, 0, mix(px(x, 0), light, 0.3));
    setPx(x, 1, mix(px(x, 1), light, 0.1));
    setPx(x, S - 1, mix(px(x, S - 1), dark, 0.52));
    setPx(x, S - 2, mix(px(x, S - 2), dark, 0.2));
  }
  for (let y = 0; y < S; y++) {
    setPx(0, y, mix(px(0, y), light, 0.16));
    setPx(S - 1, y, mix(px(S - 1, y), dark, 0.42));
  }
  setPx(0, 0, mix(px(0, 0), light, 0.45));
  setPx(S - 1, S - 1, mix(px(S - 1, S - 1), dark, 0.5));
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* A unit cube with hand-baked face tint so every block reads as a solid voxel
   even in flat light: top catches the sky, sides step down, bottom is shaded. */
function makeShadedBoxGeometry() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    let shade;
    if (ny > 0.5) shade = 1.0;
    else if (ny < -0.5) shade = 0.62;
    else if (Math.abs(nx) > 0.5) shade = 0.82;
    else shade = 0.88;
    // subtle vertical gradient down each side face
    if (ny > -0.5 && ny < 0.5) shade *= 0.94 + (pos.getY(i) + 0.5) * 0.1;
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function makeBlockMaterials(theme) {
  const mats = {};
  for (const key of ['pillar', 'stone', 'plank', 'ice', 'gold']) {
    const tex = makeBlockTexture(theme.textures[key], TEXTURE_SEEDS[key] + theme.name.length * 17);
    const metal = key === 'gold' ? 0.5 : key === 'ice' ? 0.12 : 0.02;
    const rough = key === 'gold' ? 0.32 : key === 'ice' ? 0.42 : 0.86;
    const opts = { map: tex, roughness: rough, metalness: metal, vertexColors: true };
    if (key === 'ice') { opts.emissive = new THREE.Color(theme.id === 'frost' ? 0x123a52 : 0x1a3a55); opts.emissiveIntensity = 0.35; opts.emissiveMap = tex; }
    if (key === 'gold') { opts.emissive = new THREE.Color(0x3a2200); opts.emissiveIntensity = 0.4; opts.emissiveMap = tex; }
    mats[key] = new THREE.MeshStandardMaterial(opts);
  }
  return mats;
}

/* ----------------------------------- world -------------------------------- */
class World {
  constructor(scene, theme, mats) {
    this.scene = scene;
    this.theme = theme;
    this.mats = mats;
    this.blocks = new Map();
    this.baseGroups = new Map();
    this.baseMeshes = [];
    this.geometry = makeShadedBoxGeometry();
    this.dynamicGroup = new THREE.Group();
    this.dynamicGroup.name = 'dynamic-blocks';
    scene.add(this.dynamicGroup);
    this._dummy = new THREE.Object3D();
  }
  key(x, y, z) { return `${x},${y},${z}`; }
  has(x, y, z) { return this.blocks.has(`${x},${y},${z}`); }
  get(x, y, z) { return this.blocks.get(`${x},${y},${z}`); }
  addBase(x, y, z, type) {
    const k = `${x},${y},${z}`;
    if (this.blocks.has(k)) return false;
    const rec = { x, y, z, type, base: true, dynamic: false, inst: null, idx: -1 };
    this.blocks.set(k, rec);
    if (!this.baseGroups.has(type)) this.baseGroups.set(type, []);
    this.baseGroups.get(type).push(rec);
    return true;
  }
  buildBaseInstances() {
    for (const [type, recs] of this.baseGroups) {
      const mat = this.mats[type];
      if (!mat) continue;
      const im = new THREE.InstancedMesh(this.geometry, mat, recs.length);
      im.name = 'base-' + type;
      im.castShadow = true;
      im.receiveShadow = true;
      for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        this._dummy.position.set(r.x + 0.5, r.y + 0.5, r.z + 0.5);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        im.setMatrixAt(i, this._dummy.matrix);
        r.inst = im; r.idx = i;
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
      this.baseMeshes.push(im);
    }
  }
  addBlock(x, y, z, type, opts = {}) {
    const k = `${x},${y},${z}`;
    if (this.blocks.has(k)) return null;
    const mat = this.mats[type] || this.mats.stone;
    const rec = { x, y, z, type, base: false, dynamic: true, source: opts.source || null, kind: opts.kind || 'placed', expiresAt: opts.expiresAt || 0, mesh: null, born: performance.now() };
    const mesh = new THREE.Mesh(this.geometry, mat);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.dynamicGroup.add(mesh);
    rec.mesh = mesh;
    this.blocks.set(k, rec);
    if (typeof netOnWorldAdd === 'function') netOnWorldAdd(rec);
    return rec;
  }
  removeBlock(x, y, z) {
    const k = `${x},${y},${z}`;
    const rec = this.blocks.get(k);
    if (!rec) return null;
    this.blocks.delete(k);
    if (typeof netOnWorldRemove === 'function') netOnWorldRemove(rec);
    if (rec.base) {
      if (rec.inst) {
        this._dummy.position.set(0, -500, 0);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(0.0001, 0.0001, 0.0001);
        this._dummy.updateMatrix();
        rec.inst.setMatrixAt(rec.idx, this._dummy.matrix);
        rec.inst.instanceMatrix.needsUpdate = true;
      }
    } else if (rec.mesh) {
      this.dynamicGroup.remove(rec.mesh);
    }
    return rec;
  }
  forEachInRadius(cx, cy, cz, radius, cb) {
    const r = Math.ceil(radius);
    for (let x = cx - r; x <= cx + r; x++) {
      for (let y = cy - r; y <= cy + r; y++) {
        for (let z = cz - r; z <= cz + r; z++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
          if (dx * dx + dy * dy + dz * dz <= radius * radius) {
            const rec = this.get(x, y, z);
            if (rec) cb(rec);
          }
        }
      }
    }
  }
}

/* ----------------------------------- sky ---------------------------------- */
function createSky(scene, theme) {
  const s = theme.sky;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color().setRGB(s.top[0], s.top[1], s.top[2]) },
      uMid: { value: new THREE.Color().setRGB(s.mid[0], s.mid[1], s.mid[2]) },
      uHorizon: { value: new THREE.Color().setRGB(s.horizon[0], s.horizon[1], s.horizon[2]) },
      uGlow: { value: new THREE.Color().setRGB(s.glow[0], s.glow[1], s.glow[2]) },
      uSunDir: { value: new THREE.Vector3(s.sunDir[0], s.sunDir[1], s.sunDir[2]).normalize() },
      uStars: { value: s.stars },
      uAurora: { value: s.aurora },
      uClouds: { value: s.clouds },
      uLinearOut: { value: renderQuality === 'high' ? 1 : 0 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uGlow, uSunDir;
      uniform float uStars, uAurora, uClouds, uTime, uLinearOut;
      ${GLSL_NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.03, 0.27, h));
        col = mix(col, uTop, smoothstep(0.20, 0.78, h));
        // soft banding near the horizon keeps the gradient painterly
        col += uHorizon * 0.16 * exp(-abs(h - 0.035) * 26.0);
        col += uMid * 0.10 * exp(-abs(h - 0.16) * 12.0);
        float sd = max(dot(d, uSunDir), 0.0);
        col += uGlow * (pow(sd, 120.0) * 1.05 + pow(sd, 24.0) * 0.34 + pow(sd, 5.0) * 0.22) * (1.0 - smoothstep(0.28, 0.75, h) * 0.55);
        float disc = smoothstep(0.99905, 0.9995, sd);
        col = mix(col, uGlow * 2.0 + vec3(0.42, 0.34, 0.24), disc);
        col += uGlow * 0.22 * exp(-abs(h) * 11.0);
        if (uClouds > 0.0) {
          vec2 cp = d.xz / (abs(h) + 0.28) * 1.25 + vec2(uTime * 0.004, 0.0);
          float warp = fbm(cp * 0.8);
          float c = fbm(cp * 1.7 + warp * 0.9);
          float c2 = fbm(cp * 3.3 - warp * 0.5 + vec2(3.7, uTime * 0.006));
          float mask = smoothstep(0.0, 0.2, h) * (1.0 - smoothstep(0.42, 0.8, h));
          float body = smoothstep(0.50, 0.78, c) * mask;
          float rim = smoothstep(0.60, 0.86, c + c2 * 0.22) * mask;
          vec3 cloudCol = mix(uHorizon * 0.72 + uGlow * 0.28, uGlow * 0.75 + vec3(0.3, 0.24, 0.2), rim);
          col = mix(col, cloudCol, clamp(body * uClouds + rim * uClouds * 0.35, 0.0, 1.0));
        }
        if (uStars > 0.0) {
          vec2 sp = d.xz / (abs(h) + 0.42) * 22.0;
          vec2 id = floor(sp);
          vec2 f = fract(sp) - 0.5;
          float rnd = hash21(id);
          vec2 off = vec2(hash21(id + 7.1), hash21(id + 13.7)) - 0.5;
          float star = smoothstep(0.11, 0.0, length(f - off * 0.65)) * step(0.86, rnd);
          float tw = 0.65 + 0.35 * sin(uTime * (1.5 + rnd * 3.0) + rnd * 40.0);
          col += vec3(0.82, 0.88, 1.0) * star * tw * uStars * smoothstep(0.02, 0.25, h) * 1.6;
          vec3 d2 = d.y > 0.0 ? d : vec3(d.x, -d.y, d.z);
          vec2 sp2 = d.zx / (abs(d2.y) + 0.62) * 9.5;
          vec2 id2 = floor(sp2);
          float rnd2 = hash21(id2 + 3.3);
          vec2 off2 = vec2(hash21(id2 + 5.1), hash21(id2 + 9.7)) - 0.5;
          float star2 = smoothstep(0.075, 0.0, length(fract(sp2) - 0.5 - off2 * 0.7)) * step(0.93, rnd2);
          col += vec3(0.75, 0.72, 1.0) * star2 * (0.6 + 0.4 * sin(uTime * 1.2 + rnd2 * 30.0)) * uStars * 0.9;
        }
        if (uAurora > 0.0) {
          float ang = atan(d.z, d.x);
          float band = sin(ang * 3.0 + uTime * 0.12) * 0.5 + 0.5;
          float wave = 0.30 + 0.17 * sin(ang * 5.0 + uTime * 0.2) + 0.065 * sin(ang * 11.0 - uTime * 0.27);
          float curtain = smoothstep(0.105, 0.0, abs(h - wave)) * (0.5 + 0.5 * band);
          float curtain2 = smoothstep(0.06, 0.0, abs(h - wave * 0.72 - 0.08)) * (0.38 + 0.4 * sin(ang * 4.0 - uTime * 0.17));
          vec3 ac = mix(vec3(0.22, 0.95, 0.76), vec3(0.52, 0.50, 1.0), smoothstep(-0.08, 0.34, h));
          vec3 ac2 = mix(vec3(0.74, 0.42, 1.0), vec3(0.24, 0.85, 0.95), smoothstep(0.0, 0.3, h));
          col += ac * curtain * uAurora * 0.62 + ac2 * curtain2 * uAurora * 0.28;
        }
        if (uLinearOut > 0.5) col = pow(max(col, 0.0), vec3(2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.name = 'sky';
  scene.add(sky);
  return sky;
}

/* ---------------------------------- liquid -------------------------------- */
function createLiquid(scene, theme) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color().setRGB(theme.lava.a[0], theme.lava.a[1], theme.lava.a[2]) },
      uB: { value: new THREE.Color().setRGB(theme.lava.b[0], theme.lava.b[1], theme.lava.b[2]) },
      uC: { value: new THREE.Color().setRGB(theme.lava.c[0], theme.lava.c[1], theme.lava.c[2]) },
      uSpeed: { value: theme.lava.speed },
      uLinearOut: { value: renderQuality === 'high' ? 1 : 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uSpeed, uLinearOut;
      uniform vec3 uA, uB, uC;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 9.0;
        float t = uTime * uSpeed;
        vec2 q = vec2(fbm(p + vec2(0.0, t * 0.16)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.11, 0.0)));
        float n = fbm(p + 2.6 * q + vec2(t * 0.07, -t * 0.05));
        float n2 = fbm(p * 1.7 - 1.8 * q + vec2(-t * 0.06, t * 0.09));
        vec3 col = mix(uC, uA, smoothstep(0.24, 0.54, n));
        col = mix(col, uB, smoothstep(0.54, 0.84, n * 0.72 + n2 * 0.42));
        float hot = smoothstep(0.70, 0.96, n * 0.6 + n2 * 0.55);
        col += uB * hot * 1.05;
        // dark cooled crust veins + bright crests give the surface depth
        float crust = smoothstep(0.56, 0.34, n) * smoothstep(0.35, 0.62, n2);
        col = mix(col, uC * 0.62, crust * 0.55);
        vec2 sp = p * 5.5 + vec2(t * 0.21, -t * 0.13);
        float sparkle = smoothstep(0.86, 0.99, vnoise(sp) * vnoise(sp * 1.7 + 4.0) * 3.4);
        col += uB * sparkle * (0.55 + 0.45 * hot);
        col += uA * 0.12;
        if (uLinearOut > 0.5) col = pow(max(col, 0.0), vec3(2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = theme.baseLavaY;
  mesh.renderOrder = 1;
  mesh.name = 'liquid';
  scene.add(mesh);
  return { mesh, mat };
}

/* --------------------------- distant decor pillars ------------------------ */
function createDistantDecor(scene, theme) {
  const rng = makeRng(theme.id.length * 991 + 77);
  const group = new THREE.Group();
  group.name = 'far-decor';
  const baseCol = new THREE.Color(theme.farColor);
  const matCache = new Map();
  const matFor = (lightness, hueShift) => {
    const key = Math.round(lightness * 200) + ':' + Math.round(hueShift * 200);
    if (!matCache.has(key)) {
      const c = baseCol.clone().offsetHSL(hueShift, 0, lightness);
      matCache.set(key, new THREE.MeshLambertMaterial({ color: c, fog: true }));
    }
    return matCache.get(key);
  };
  const addPart = (geo, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    group.add(m);
    return m;
  };
  // distant island-spires: stacked, tapering voxel chunks
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * TAU + rng() * 0.24;
    const dist = 52 + rng() * 40;
    const h = 10 + rng() * 32;
    const w = 2.6 + rng() * 4.0;
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    const shade = (rng() - 0.5) * 0.07;
    const hue = (rng() - 0.5) * 0.04;
    const rot = rng() * TAU;
    const topY = theme.baseLavaY + 4 + h;
    addPart(new THREE.BoxGeometry(w * 1.35, w * 0.55, w * 1.35), matFor(shade + 0.035, hue), bx, topY - w * 0.28, bz, rot);
    addPart(new THREE.BoxGeometry(w, h * 0.62, w), matFor(shade, hue), bx, topY - w * 0.55 - h * 0.31, bz, rot);
    addPart(new THREE.BoxGeometry(w * 0.68, h * 0.5, w * 0.68), matFor(shade - 0.035, hue), bx + (rng() - 0.5) * 0.8, topY - w * 0.55 - h * 0.62 - h * 0.25, bz + (rng() - 0.5) * 0.8, rot + 0.3);
    // crown of little blocks on top
    if (rng() < 0.7) {
      const cw = w * (0.28 + rng() * 0.2);
      addPart(new THREE.BoxGeometry(cw, cw * (1.0 + rng() * 1.8), cw), matFor(shade + 0.06, hue), bx + (rng() - 0.5) * w * 0.5, topY + cw * 0.7, bz + (rng() - 0.5) * w * 0.5, rot);
    }
    // floating debris island beside taller spires
    if (rng() < 0.6) {
      const fx = bx + (rng() - 0.5) * 9, fz = bz + (rng() - 0.5) * 9;
      const fy = topY + 2 + rng() * 7;
      const fw = 1.4 + rng() * 2.2;
      addPart(new THREE.BoxGeometry(fw * 1.4, fw * 0.34, fw * 1.1), matFor(shade + 0.045, hue), fx, fy, fz, rng() * 3);
      addPart(new THREE.BoxGeometry(fw * 0.7, fw * 0.62, fw * 0.6), matFor(shade - 0.02, hue), fx + (rng() - 0.5), fy - fw * 0.42, fz + (rng() - 0.5), rng() * 3);
    }
  }
  // high drifting voxel clouds ring the arena so the sky never feels empty
  const gcol = theme.sky.glow.map((v) => clamp(v * 0.62 + 0.22, 0, 1));
  const cloudMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(gcol[0], gcol[1], gcol[2]), fog: true, transparent: true, opacity: 0.5, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU + rng() * 0.5;
    const dist = 74 + rng() * 40;
    const cy = TOP_Y + 10 + rng() * 20;
    const cg = new THREE.Group();
    const cw = 7 + rng() * 9;
    for (let j = 0; j < 4; j++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(cw * (0.5 + rng() * 0.6), 1.3 + rng() * 1.2, 3 + rng() * 3), cloudMat);
      b.position.set((j - 1.5) * cw * 0.3, (rng() - 0.5) * 1.2, (rng() - 0.5) * 3);
      cg.add(b);
    }
    cg.position.set(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
    cg.rotation.y = -ang + Math.PI / 2;
    group.add(cg);
  }
  scene.add(group);
  return group;
}

/* ----------------------------- ambient particles -------------------------- */
let _softPointTex = null;
function softPointTexture() {
  if (_softPointTex) return _softPointTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.78, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _softPointTex = new THREE.CanvasTexture(c);
  _softPointTex.colorSpace = THREE.SRGBColorSpace;
  return _softPointTex;
}

class AmbientParticles {
  constructor(scene, config, theme) {
    this.config = config;
    this.theme = theme;
    this.count = config.count;
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.data = [];
    const palette = config.colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < this.count; i++) {
      const c = palette[i % palette.length];
      this.colors[i * 3] = c.r; this.colors[i * 3 + 1] = c.g; this.colors[i * 3 + 2] = c.b;
      this.data.push(this.spawnData(true));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: config.kind === 'snow' ? 0.17 : config.kind === 'stars' ? 0.3 : 0.21,
      map: softPointTexture(),
      vertexColors: true, transparent: true, opacity: config.kind === 'snow' ? 0.82 : 0.9,
      depthWrite: false, blending: config.kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.name = 'ambient';
    scene.add(this.points);
    this.write();
  }
  spawnData(initial) {
    const r = rand(46);
    const a = rand(TAU);
    const kind = this.config.kind;
    if (kind === 'snow') {
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(this.theme.baseLavaY + 1, TOP_Y + 26) : TOP_Y + 24 + rand(4), vy: -rand(0.7, 1.7), vx: rand(-0.5, 0.8), vz: rand(-0.35, 0.35), ph: rand(TAU), amp: rand(0.1, 0.5) };
    }
    if (kind === 'stars') {
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(TOP_Y - 12, TOP_Y + 24) : TOP_Y - 14, vy: rand(0.15, 0.6), vx: rand(-0.15, 0.15), vz: rand(-0.15, 0.15), ph: rand(TAU), amp: rand(0.1, 0.35) };
    }
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(this.theme.baseLavaY + 0.2, TOP_Y + 18) : this.theme.baseLavaY + rand(0.2, 2.0), vy: rand(0.5, 1.5), vx: rand(-0.35, 0.35), vz: rand(-0.35, 0.35), ph: rand(TAU), amp: rand(0.1, 0.5) };
  }
  write() {
    for (let i = 0; i < this.count; i++) {
      const d = this.data[i];
      this.positions[i * 3] = d.x; this.positions[i * 3 + 1] = d.y; this.positions[i * 3 + 2] = d.z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  update(dt, time, liquidY) {
    const kind = this.config.kind;
    const floor = liquidY !== undefined ? liquidY : this.theme.baseLavaY;
    for (let i = 0; i < this.count; i++) {
      const d = this.data[i];
      if (kind === 'snow') {
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(time * 0.7 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.5 + d.ph) * d.amp) * dt;
        if (d.y < floor + 0.4) Object.assign(d, this.spawnData(false), { x: rand(-46, 46), z: rand(-46, 46), y: TOP_Y + 25 + rand(3) });
      } else if (kind === 'stars') {
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(time * 0.35 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.3 + d.ph) * d.amp) * dt;
        if (d.y > TOP_Y + 26) { d.y = TOP_Y - 15; d.x = rand(-46, 46); d.z = rand(-46, 46); }
      } else {
        d.y += (d.vy + Math.sin(time * 1.7 + d.ph) * 0.16) * dt;
        d.x += (d.vx + Math.sin(time * 0.9 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.75 + d.ph) * d.amp) * dt;
        if (d.y > TOP_Y + 21) { d.y = floor + rand(0.2, 1.6); d.x = rand(-46, 46); d.z = rand(-46, 46); }
      }
    }
    this.write();
  }
}

/* ------------------------------- sparks system ---------------------------- */
const _sparkColor = new THREE.Color();
class SparkSystem {
  constructor(scene) {
    this.max = 520;
    this.parts = [];
    this.positions = new Float32Array(this.max * 3);
    this.colors = new Float32Array(this.max * 3);
    for (let i = 0; i < this.max; i++) { this.positions[i * 3 + 1] = -999; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({ size: 0.24, map: softPointTexture(), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, color, life = 0.6, gravity = 18, drag = 0.6) {
    if (this.parts.length >= this.max) this.parts.shift();
    const c = color && color.isColor ? color : _sparkColor.set(color || 0xffffff);
    this.parts.push({ x, y, z, vx, vy, vz, r: c.r, g: c.g, b: c.b, life, maxLife: life, gravity, drag });
  }
  burst(pos, count, colors, speed = 5, opts = {}) {
    const { gravity = 18, life = 0.7, up = 0, radius = 0.15, drag = 0.8, lifeVar = 0.5 } = opts;
    for (let i = 0; i < count; i++) {
      const c = Array.isArray(colors) ? colors[i % colors.length] : colors;
      const a = rand(TAU), el = rand(-0.35, 1.25);
      const sp = speed * rand(0.35, 1.0);
      const sx = Math.cos(a) * Math.cos(el) * sp;
      const sz = Math.sin(a) * Math.cos(el) * sp;
      const sy = Math.sin(el) * sp + up;
      this.spawn(
        pos.x + rand(-radius, radius), pos.y + rand(-radius * 0.5, radius), pos.z + rand(-radius, radius),
        sx, sy, sz, c, life * rand(1 - lifeVar, 1 + lifeVar), gravity, drag
      );
    }
  }
  update(dt) {
    const p = this.parts;
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i];
      q.life -= dt;
      if (q.life <= 0) { p.splice(i, 1); continue; }
      q.vy -= q.gravity * dt;
      const drag = Math.max(0, 1 - q.drag * dt);
      q.vx *= drag; q.vz *= drag;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    const n = Math.min(p.length, this.max);
    for (let i = 0; i < this.max; i++) {
      if (i < n) {
        const q = p[i];
        const f = clamp(q.life / q.maxLife, 0, 1);
        this.positions[i * 3] = q.x; this.positions[i * 3 + 1] = q.y; this.positions[i * 3 + 2] = q.z;
        this.colors[i * 3] = q.r * (0.35 + 0.65 * f); this.colors[i * 3 + 1] = q.g * (0.35 + 0.65 * f); this.colors[i * 3 + 2] = q.b * (0.35 + 0.65 * f);
      } else {
        this.positions[i * 3] = 0; this.positions[i * 3 + 1] = -999; this.positions[i * 3 + 2] = 0;
        this.colors[i * 3] = 0; this.colors[i * 3 + 1] = 0; this.colors[i * 3 + 2] = 0;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

/* -------------------------------- humanoids ------------------------------- */
function createHumanoid(palette) {
  const root = new THREE.Group();
  const mkMat = (color, rough = 0.86) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
  const mats = {
    shirt: mkMat(palette.shirt), shirtDark: mkMat(palette.shirtDark), pants: mkMat(palette.pants),
    skin: mkMat(palette.skin, 0.8), skinShade: mkMat(new THREE.Color(palette.skin).multiplyScalar(0.86).getStyle(), 0.82),
    hair: mkMat(palette.hair), accent: mkMat(palette.accent, 0.7), dark: mkMat('#1a1424'),
    white: mkMat('#f7f3ff', 0.6), shoe: mkMat('#2a2233', 0.75), pack: mkMat(palette.shirtDark, 0.9)
  };
  const allMats = Object.values(mats);
  const addBox = (parent, w, h, d, x, y, z, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const body = new THREE.Group();
  root.add(body);

  // --- legs: trouser leg, rolled cuff, chunky sneaker + sole
  const legL = new THREE.Group(); legL.position.set(-0.155, 0.68, 0); body.add(legL);
  addBox(legL, 0.25, 0.56, 0.27, 0, -0.28, 0, mats.pants);
  addBox(legL, 0.27, 0.08, 0.29, 0, -0.56, 0, mats.shirtDark);
  addBox(legL, 0.27, 0.14, 0.34, 0, -0.61, -0.035, mats.shoe);
  addBox(legL, 0.28, 0.055, 0.36, 0, -0.655, -0.035, mats.white);
  const legR = new THREE.Group(); legR.position.set(0.155, 0.68, 0); body.add(legR);
  addBox(legR, 0.25, 0.56, 0.27, 0, -0.28, 0, mats.pants);
  addBox(legR, 0.27, 0.08, 0.29, 0, -0.56, 0, mats.shirtDark);
  addBox(legR, 0.27, 0.14, 0.34, 0, -0.61, -0.035, mats.shoe);
  addBox(legR, 0.28, 0.055, 0.36, 0, -0.655, -0.035, mats.white);

  // --- torso: shirt, side panels, belt, collar, emblem, scarf, backpack
  addBox(body, 0.56, 0.6, 0.32, 0, 1.0, 0, mats.shirt);
  addBox(body, 0.1, 0.58, 0.33, -0.26, 1.0, 0, mats.shirtDark);
  addBox(body, 0.1, 0.58, 0.33, 0.26, 1.0, 0, mats.shirtDark);
  addBox(body, 0.6, 0.1, 0.35, 0, 0.74, 0, mats.shirtDark);
  addBox(body, 0.12, 0.11, 0.04, 0, 0.74, -0.18, mats.accent);
  addBox(body, 0.06, 0.06, 0.03, 0, 0.74, -0.2, mats.dark);
  addBox(body, 0.3, 0.07, 0.34, 0, 1.31, 0, mats.shirtDark);
  // badge / pocket
  addBox(body, 0.17, 0.14, 0.025, 0.14, 1.11, -0.168, mats.accent);
  addBox(body, 0.09, 0.09, 0.025, 0.14, 1.11, -0.18, mats.white);
  addBox(body, 0.12, 0.1, 0.03, -0.15, 1.08, -0.168, mats.shirtDark);
  // backpack with bedroll on top
  addBox(body, 0.4, 0.42, 0.17, 0, 1.0, 0.23, mats.pack);
  addBox(body, 0.42, 0.12, 0.19, 0, 1.16, 0.235, mats.shirtDark);
  addBox(body, 0.3, 0.09, 0.15, 0, 1.27, 0.22, mats.accent);
  addBox(body, 0.06, 0.4, 0.04, -0.16, 1.05, 0.165, mats.shirtDark);
  addBox(body, 0.06, 0.4, 0.04, 0.16, 1.05, 0.165, mats.shirtDark);

  // --- arms: sleeve, cuff, hand, thumb; right arm carries the held prop
  const armL = new THREE.Group(); armL.position.set(-0.385, 1.27, 0); body.add(armL);
  addBox(armL, 0.2, 0.42, 0.22, 0, -0.2, 0, mats.shirt);
  addBox(armL, 0.215, 0.08, 0.235, 0, -0.42, 0, mats.shirtDark);
  addBox(armL, 0.185, 0.2, 0.205, 0, -0.55, 0, mats.skin);
  addBox(armL, 0.06, 0.09, 0.09, 0.1, -0.55, -0.05, mats.skinShade);
  const armR = new THREE.Group(); armR.position.set(0.385, 1.27, 0); body.add(armR);
  addBox(armR, 0.2, 0.42, 0.22, 0, -0.2, 0, mats.shirt);
  addBox(armR, 0.215, 0.08, 0.235, 0, -0.42, 0, mats.shirtDark);
  addBox(armR, 0.185, 0.2, 0.205, 0, -0.55, 0, mats.skin);
  addBox(armR, 0.06, 0.09, 0.09, -0.1, -0.55, -0.05, mats.skinShade);
  const held = new THREE.Group();
  held.position.set(0, -0.66, -0.06);
  armR.add(held);

  // --- head: ears, nose, hair, headband, brows, eyes, mouth
  const headG = new THREE.Group(); headG.position.set(0, 1.54, 0); body.add(headG);
  addBox(headG, 0.55, 0.55, 0.55, 0, 0, 0, mats.skin);
  addBox(headG, 0.06, 0.14, 0.12, -0.3, -0.01, 0.02, mats.skinShade);
  addBox(headG, 0.06, 0.14, 0.12, 0.3, -0.01, 0.02, mats.skinShade);
  addBox(headG, 0.09, 0.09, 0.07, 0, -0.05, -0.3, mats.skinShade);
  addBox(headG, 0.5, 0.06, 0.57, 0, -0.28, 0.005, mats.skinShade);
  // hair cap + back + fringe tufts + sideburns
  addBox(headG, 0.6, 0.16, 0.6, 0, 0.25, 0.005, mats.hair);
  addBox(headG, 0.6, 0.36, 0.15, 0, 0.08, 0.255, mats.hair);
  addBox(headG, 0.62, 0.2, 0.14, 0, 0.16, 0.2, mats.hair);
  addBox(headG, 0.13, 0.16, 0.07, -0.22, 0.2, -0.275, mats.hair);
  addBox(headG, 0.24, 0.12, 0.08, 0.06, 0.22, -0.275, mats.hair);
  addBox(headG, 0.1, 0.2, 0.08, 0.25, 0.14, -0.25, mats.hair);
  addBox(headG, 0.07, 0.2, 0.3, -0.285, 0.13, 0.06, mats.hair);
  addBox(headG, 0.07, 0.2, 0.3, 0.285, 0.13, 0.06, mats.hair);
  // headband with trailing knot
  addBox(headG, 0.575, 0.06, 0.575, 0, 0.13, 0, mats.accent);
  addBox(headG, 0.07, 0.05, 0.16, 0.11, 0.12, 0.33, mats.accent);
  addBox(headG, 0.06, 0.04, 0.13, 0.02, 0.09, 0.34, mats.accent);
  // eyebrows + eyes with pupils and catchlights
  addBox(headG, 0.13, 0.035, 0.03, -0.13, 0.1, -0.283, mats.hair);
  addBox(headG, 0.13, 0.035, 0.03, 0.13, 0.1, -0.283, mats.hair);
  addBox(headG, 0.11, 0.1, 0.03, -0.13, 0.02, -0.283, mats.white);
  addBox(headG, 0.11, 0.1, 0.03, 0.13, 0.02, -0.283, mats.white);
  addBox(headG, 0.055, 0.08, 0.03, -0.115, 0.015, -0.29, mats.dark);
  addBox(headG, 0.055, 0.08, 0.03, 0.145, 0.015, -0.29, mats.dark);
  addBox(headG, 0.022, 0.024, 0.02, -0.1, 0.045, -0.305, mats.white);
  addBox(headG, 0.022, 0.024, 0.02, 0.16, 0.045, -0.305, mats.white);
  // smile + cheek blush
  addBox(headG, 0.16, 0.035, 0.028, 0, -0.15, -0.283, mats.dark);
  addBox(headG, 0.05, 0.035, 0.03, -0.1, -0.13, -0.284, mats.dark);
  addBox(headG, 0.05, 0.035, 0.03, 0.1, -0.13, -0.284, mats.dark);
  addBox(headG, 0.07, 0.045, 0.015, -0.2, -0.08, -0.278, mats.accent);
  addBox(headG, 0.07, 0.045, 0.015, 0.2, -0.08, -0.278, mats.accent);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, body, legL, legR, armL, armR, headG, held, mats: allMats, phase: 0, swing: 0, flash: 0, dead: false };
}

/* small low-poly props bots (and spectated players) visibly carry */
const _heldPropCache = {};
function heldPropFor(id) {
  const def = ITEMS[id];
  if (!def) return null;
  const key = def.type === 'block' ? 'block:' + def.blockType : def.type === 'sword' ? 'sword:' + id : def.type;
  if (key in _heldPropCache) return _heldPropCache[key];
  const g = new THREE.Group();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0.1, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 0.5 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); g.add(mesh); return mesh; };
  if (def.type === 'block') {
    const bm = (world && world.mats[def.blockType]) || mat(0x999999);
    const b = add(makeShadedBoxGeometry(), bm, 0, 0.08, -0.06, 0.25, 0.6, 0.05);
    b.scale.setScalar(0.2);
  } else if (def.type === 'sword') {
    const bladeCol = { wood_sword: 0xc39058, stone_sword: 0xb4b8c3, iron_sword: 0xe5ebf2, diamond_sword: 0x62e4ef }[id] || 0xcccccc;
    const blade = mat(bladeCol, { m: id === 'wood_sword' ? 0 : 0.6, r: 0.3, e: id === 'diamond_sword' ? 0x1b5b66 : 0, ei: 0.7 });
    add(new THREE.BoxGeometry(0.06, 0.5, 0.035), blade, 0, 0.3, 0, 0, 0, 0);
    add(new THREE.ConeGeometry(0.045, 0.12, 4), blade, 0, 0.61, 0, 0, Math.PI / 4, 0).scale.set(1, 1, 0.65);
    add(new THREE.BoxGeometry(0.2, 0.055, 0.06), mat(0xffc349, { m: 0.5, r: 0.35 }), 0, 0.02, 0);
    add(new THREE.BoxGeometry(0.06, 0.16, 0.055), mat(0x6b3d22, { r: 0.9 }), 0, -0.08, 0);
    g.rotation.set(-0.4, 0, -0.25);
  } else if (def.type === 'bow') {
    const wood = mat(0xa76d3c, { r: 0.8 });
    add(new THREE.TorusGeometry(0.25, 0.024, 6, 18, Math.PI * 1.15), wood, -0.08, 0, 0, 0, 0, -Math.PI * 0.08);
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.47, 5), mat(0xf5f0ff, { r: 0.8 }), 0.015, 0, 0);
    g.rotation.set(0.2, Math.PI / 2, 0.1);
  } else if (def.type === 'bomb') {
    add(new THREE.SphereGeometry(0.12, 10, 8), mat(0x2d283d, { r: 0.45, m: 0.25 }));
    add(new THREE.TorusGeometry(0.123, 0.022, 5, 12), mat(0xffc24c, { m: 0.5, r: 0.35 }), 0, 0, 0, Math.PI / 2, 0, 0);
    add(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe07a }), 0.05, 0.2, 0);
  } else if (def.type === 'food') {
    add(new THREE.SphereGeometry(0.1, 10, 8), mat(id === 'golden_apple' ? 0xffcf4a : 0xff585e, { r: 0.45, e: id === 'golden_apple' ? 0x5a3a00 : 0x220004, ei: 0.3 })).scale.set(1, 0.95, 0.95);
  } else if (def.type === 'potion') {
    const col = { potion_speed: 0x3ad4ff, potion_jump: 0x7dff9e, potion_chaos: 0xff5ba0 }[id] || 0x66e6ff;
    add(new THREE.SphereGeometry(0.1, 10, 8), mat(col, { r: 0.25, e: col, ei: 0.6 }));
    add(new THREE.CylinderGeometry(0.035, 0.042, 0.1, 8), mat(0xd9f3ff, { r: 0.2 }), 0, 0.11, 0);
  } else if (def.type === 'remote' || def.type === 'steal') {
    add(new THREE.BoxGeometry(0.17, 0.12, 0.1), mat(0x3a245f, { r: 0.45, m: 0.3 }));
    add(new THREE.BoxGeometry(0.08, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0xff7ad1 }), 0, 0.02, -0.06);
  } else if (def.type === 'totem') {
    add(new THREE.BoxGeometry(0.13, 0.2, 0.12), mat(0xffce55, { m: 0.5, r: 0.35, e: 0x4a2a00, ei: 0.5 }), 0, 0.06, 0);
  } else if (def.type === 'floor') {
    const bm = (world && world.mats.gold) || mat(0xffc84a);
    add(makeShadedBoxGeometry(), bm, 0, 0.05, -0.04, 0.25, 0.6, 0.05).scale.setScalar(0.17);
  } else {
    add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(0x8cecff, { e: 0x2f7f99, ei: 0.6 }));
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  _heldPropCache[key] = g;
  return g;
}
function refreshHeldProp(e) {
  const m = e.model;
  if (!m || !m.held) return;
  const slot = e.hotbar && e.hotbar[e.selected];
  const id = slot ? slot.id : null;
  const def = id ? ITEMS[id] : null;
  const sig = def ? (def.type === 'block' ? 'block:' + def.blockType : def.type === 'sword' ? 'sword:' + id : def.type) : '';
  if (e._heldSig === sig) return;
  e._heldSig = sig;
  while (m.held.children.length) m.held.remove(m.held.children[0]);
  const prop = sig ? heldPropFor(id) : null;
  if (prop) m.held.add(prop.clone());
}

function createNameplate(name, colorCss) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.9, 0.725, 1);
  sprite.position.set(0, 2.42, 0);
  sprite.renderOrder = 30;
  const api = {
    sprite,
    draw(hp, maxHp, isPlayer = false) {
      const g = ctx;
      g.clearRect(0, 0, 512, 128);
      const r = 30;
      const x = 8, y = 8, w = 496, h = 112;
      const pill = (px, py, pw, ph, rr) => {
        g.beginPath();
        g.moveTo(px + rr, py); g.arcTo(px + pw, py, px + pw, py + ph, rr); g.arcTo(px + pw, py + ph, px, py + ph, rr); g.arcTo(px, py + ph, px, py, rr); g.arcTo(px, py, px + pw, py, rr); g.closePath();
      };
      // offset ink shadow
      pill(x + 4, y + 6, w, h, r);
      g.fillStyle = 'rgba(6,3,14,0.55)'; g.fill();
      pill(x, y, w, h, r);
      const grad = g.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, isPlayer ? 'rgba(60,38,12,0.92)' : 'rgba(26,16,52,0.92)');
      grad.addColorStop(1, isPlayer ? 'rgba(34,20,6,0.92)' : 'rgba(13,8,28,0.92)');
      g.fillStyle = grad; g.fill();
      g.lineWidth = 5; g.strokeStyle = colorCss || '#ffd35c'; g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1;
      g.font = '900 46px Nunito, Trebuchet MS, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 9; g.strokeStyle = 'rgba(8,4,18,0.85)'; g.lineJoin = 'round';
      g.strokeText(name, 256, 46);
      g.fillStyle = '#fff7e8';
      g.fillText(name, 256, 46);
      // health bar with groove + gloss
      const bx = 74, by = 82, bw = 364, bh = 22;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.beginPath(); g.roundRect(bx - 3, by - 3, bw + 6, bh + 6, 12); g.fill();
      const f = clamp(hp / maxHp, 0, 1);
      if (f > 0) {
        const col = f > 0.55 ? '#6df29a' : f > 0.3 ? '#ffd35c' : '#ff556d';
        const dark = f > 0.55 ? '#2b9c5a' : f > 0.3 ? '#d98b1e' : '#b7243e';
        const iw = Math.max(10, (bw) * f);
        const gr = g.createLinearGradient(0, by, 0, by + bh);
        gr.addColorStop(0, col); gr.addColorStop(1, dark);
        g.fillStyle = gr;
        g.beginPath(); g.roundRect(bx, by, iw, bh, 9); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath(); g.roundRect(bx + 4, by + 3, Math.max(4, iw - 8), 4, 2); g.fill();
      }
      tex.needsUpdate = true;
    }
  };
  return api;
}

/* -------------------------------- chest mesh ------------------------------ */
function createChestMesh() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c5d2d, roughness: 0.82 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xb97a42, roughness: 0.8 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x663a1d, roughness: 0.86 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcb4a, roughness: 0.3, metalness: 0.65, emissive: 0x4a2b00, emissiveIntensity: 0.9 });
  const gem = new THREE.MeshStandardMaterial({ color: 0x8cecff, roughness: 0.15, metalness: 0.1, emissive: 0x33c8ff, emissiveIntensity: 1.4 });
  const mk = (w, h, d, x, y, z, m, parent) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || g).add(mesh); return mesh; };
  // base planks with dark straps and corner studs
  mk(0.92, 0.5, 0.68, 0, 0.27, 0, wood);
  mk(0.94, 0.06, 0.7, 0, 0.46, 0, woodLight);
  mk(0.94, 0.09, 0.7, 0, 0.08, 0, woodDark);
  for (const sx of [-0.38, 0.38]) mk(0.1, 0.52, 0.7, sx, 0.27, 0, gold);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.31, 0.31]) mk(0.1, 0.1, 0.1, sx, 0.09, sz, woodDark);
  mk(0.98, 0.07, 0.72, 0, 0.37, 0, gold);
  // lock plate with glowing keyhole gem
  mk(0.24, 0.3, 0.06, 0, 0.32, -0.36, gold);
  mk(0.15, 0.17, 0.03, 0, 0.32, -0.395, woodDark);
  mk(0.07, 0.09, 0.03, 0, 0.33, -0.41, gem);
  // hinged lid
  const lid = new THREE.Group(); lid.position.set(0, 0.52, 0.33); g.add(lid);
  mk(0.92, 0.28, 0.68, 0, 0.14, -0.33, wood, lid);
  mk(0.94, 0.06, 0.7, 0, 0.275, -0.33, woodLight, lid);
  for (const sx of [-0.38, 0.38]) mk(0.1, 0.3, 0.7, sx, 0.14, -0.33, gold, lid);
  mk(0.98, 0.07, 0.72, 0, 0.05, -0.33, gold, lid);
  for (const sx of [-0.4, 0.4]) { const stud = mk(0.07, 0.07, 0.04, sx, 0.16, -0.675, gem, lid); stud.castShadow = false; }
  g.userData.lid = lid;
  return g;
}

/* ------------------------------ viewmodel setup --------------------------- */
let viewScene = null, viewCamera = null, viewRoot = null, viewArm = null, viewItemGroup = null, viewItems = {};
let viewBasePos = new THREE.Vector3();
let vmState = { bob: 0, swayX: 0, swayY: 0, swing: 0, swingType: 'none', equip: 0, visible: false, currentId: null, kick: 0 };

function initViewScene() {
  viewScene = new THREE.Scene();
  viewCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 20);
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x463466, 1.9);
  viewScene.add(hemi);
  const dl = new THREE.DirectionalLight(0xfff0d2, 2.4); dl.position.set(-1.6, 2.2, 2.4); viewScene.add(dl);
  const rim = new THREE.DirectionalLight(0x8fdcff, 1.1); rim.position.set(1.8, 0.4, -1.5); viewScene.add(rim);
  const al = new THREE.AmbientLight(0xffffff, 0.35); viewScene.add(al);

  viewRoot = new THREE.Group();
  viewRoot.visible = false;
  viewScene.add(viewRoot);

  // Arm: sleeve cut off by the bottom-right of the screen, hand reaching in.
  viewArm = new THREE.Group();
  viewArm.position.set(0.38, -0.5, -0.72);
  viewArm.rotation.set(0.28, 0.34, -0.36);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2b7f88, roughness: 0.88 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xffc84f, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2bf8f, roughness: 0.85 });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.62), sleeveMat);
  sleeve.position.set(0, 0.0, 0.16);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.215, 0.06), cuffMat);
  cuff.position.set(0, 0, -0.16);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.185, 0.22), skinMat);
  hand.position.set(0, 0, -0.27);
  viewArm.add(sleeve, cuff, hand);
  viewRoot.add(viewArm);

  viewItemGroup = new THREE.Group();
  viewItemGroup.position.set(0.28, -0.31, -0.88);
  viewRoot.add(viewItemGroup);

  viewBasePos.copy(viewItemGroup.position);
}

function viewMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0.1, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 0.5 });
}

function buildViewItem(itemId) {
  if (!itemId) return null;
  if (viewItems[itemId]) return viewItems[itemId];
  const def = ITEMS[itemId];
  if (!def) return null;
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  if (def.type === 'block') {
    const type = def.blockType;
    const blockMat = world && world.mats[type] ? world.mats[type] : viewMat(0x999999);
    const m = add(makeShadedBoxGeometry(), blockMat, 0, 0, 0, 0.24, 0.62, 0.08);
    m.scale.setScalar(0.2);
    g.rotation.set(0.1, -0.2, 0.05);
  } else if (def.type === 'sword') {
    const bladeCol = { wood_sword: 0xc39058, stone_sword: 0xb4b8c3, iron_sword: 0xe5ebf2, diamond_sword: 0x62e4ef }[itemId] || 0xcccccc;
    const bladeMat = viewMat(bladeCol, { metalness: itemId === 'wood_sword' ? 0.0 : 0.65, roughness: itemId === 'wood_sword' ? 0.8 : 0.28, emissive: itemId === 'diamond_sword' ? 0x1b5b66 : 0x000000, ei: 0.8 });
    const goldMat = viewMat(0xffc349, { metalness: 0.55, roughness: 0.35, emissive: 0x3b2500, ei: 0.6 });
    const gripMat = viewMat(0x6b3d22, { roughness: 0.9 });
    const blade = box(0.07, 0.62, 0.045, bladeMat, 0, 0.3, 0);
    const tip = add(new THREE.ConeGeometry(0.05, 0.12, 4), bladeMat, 0, 0.665, 0, 0, Math.PI / 4, 0);
    tip.scale.set(1, 1, 0.64);
    box(0.26, 0.065, 0.075, goldMat, 0, -0.035, 0);
    box(0.075, 0.2, 0.07, gripMat, 0, -0.15, 0);
    box(0.105, 0.085, 0.095, goldMat, 0, -0.265, 0);
    g.rotation.set(-0.12, -0.35, -0.42);
    g.position.set(0.03, 0.0, 0.02);
  } else if (def.type === 'bow') {
    const wood = viewMat(0xa76d3c, { roughness: 0.78 });
    const woodLight = viewMat(0xdfaa6e, { roughness: 0.7 });
    const arc = add(new THREE.TorusGeometry(0.27, 0.026, 7, 26, Math.PI * 1.2), wood, -0.11, 0, 0, 0, 0, -Math.PI * 0.1);
    add(new THREE.TorusGeometry(0.27, 0.012, 6, 26, Math.PI * 1.2), woodLight, -0.125, 0, 0, 0, 0, -Math.PI * 0.1);
    const pts = [];
    const a0 = -Math.PI * 0.1, a1 = a0 + Math.PI * 1.2;
    pts.push(new THREE.Vector3(Math.cos(a0) * 0.27 - 0.11, Math.sin(a0) * 0.27, 0));
    pts.push(new THREE.Vector3(Math.cos(a1) * 0.27 - 0.11, Math.sin(a1) * 0.27, 0));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf5f0ff, transparent: true, opacity: 0.9 })));
    const arrow = new THREE.Group();
    arrow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.64, 6), viewMat(0xd9b17c, { roughness: 0.7 })));
    arrow.children[0].rotation.z = Math.PI / 2; arrow.children[0].position.x = -0.14;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), viewMat(0x74e8ff, { emissive: 0x114455, ei: 0.7 }));
    head.rotation.z = -Math.PI / 2; head.position.x = 0.24; arrow.add(head);
    arrow.position.set(0.02, 0, 0.035);
    g.add(arrow);
    g.rotation.set(-0.15, -0.3, 0.24);
    g.position.set(0.0, 0.02, 0.03);
  } else if (def.type === 'food') {
    const col = itemId === 'golden_apple' ? 0xffcf4a : 0xff585e;
    const apple = add(new THREE.SphereGeometry(0.145, 14, 12), viewMat(col, { roughness: 0.42, emissive: itemId === 'golden_apple' ? 0x5a3a00 : 0x220004, ei: 0.35 }), 0, 0, 0);
    apple.scale.set(1, 0.95, 0.95);
    box(0.026, 0.11, 0.026, viewMat(0x744523, { roughness: 0.9 }), 0.01, 0.17, 0, 0, 0, -0.25);
    const leaf = add(new THREE.SphereGeometry(0.06, 8, 6), viewMat(0x6fdd77, { roughness: 0.6, emissive: 0x103a12, ei: 0.5 }), 0.075, 0.2, 0, 0, 0, 0.5);
    leaf.scale.set(1.25, 0.45, 0.7);
    g.rotation.set(0.1, -0.2, 0.08);
    g.position.set(-0.02, 0.0, 0.04);
  } else if (def.type === 'potion') {
    const cols = { potion_speed: 0x3ad4ff, potion_jump: 0x7dff9e, potion_chaos: 0xff5ba0 };
    const col = cols[itemId] || 0x66e6ff;
    const glass = viewMat(0xd9f3ff, { roughness: 0.15, metalness: 0.1, emissive: 0x223344, ei: 0.25 });
    const liquid = viewMat(col, { roughness: 0.2, emissive: col, ei: 0.55 });
    add(new THREE.SphereGeometry(0.135, 14, 12), glass, 0, 0, 0);
    const inner = add(new THREE.SphereGeometry(0.112, 14, 12), liquid, 0, -0.025, 0);
    inner.scale.set(1, 0.85, 1);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.13, 10), glass, 0, 0.16, 0);
    add(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 10), viewMat(0xb27a4b, { roughness: 0.9 }), 0, 0.235, 0);
    add(new THREE.TorusGeometry(0.055, 0.014, 6, 12), liquid, 0, 0.1, 0, Math.PI / 2, 0, 0);
    g.rotation.set(0.1, -0.3, 0.1);
    g.position.set(-0.02, -0.01, 0.04);
  } else if (def.type === 'updraft') {
    const m1 = viewMat(0x7ee9ff, { emissive: 0x1c7f99, ei: 0.75, roughness: 0.3, metalness: 0.2 });
    const m2 = viewMat(0xf4feff, { emissive: 0x88ddef, ei: 0.6, roughness: 0.25 });
    for (let i = 0; i < 3; i++) {
      const t = add(new THREE.TorusGeometry(0.17 - i * 0.035, 0.026, 8, 24), i === 0 ? m2 : m1, 0, -0.12 + i * 0.13, 0, Math.PI / 2 + 0.30, 0, i * 0.7);
    }
    const tip = add(new THREE.ConeGeometry(0.085, 0.16, 5), m2, 0, 0.28, 0, 0, 0, 0.5);
    g.rotation.set(0.12, -0.2, 0.12);
    g.position.set(-0.01, 0.0, 0.03);
  } else if (def.type === 'snowdash') {
    const ice = viewMat(0xc9f6ff, { roughness: 0.2, metalness: 0.25, emissive: 0x3e9fc4, ei: 0.65 });
    const ice2 = viewMat(0x72dff8, { roughness: 0.2, metalness: 0.3, emissive: 0x1c6f9a, ei: 0.65 });
    const star = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), i === 1 ? ice2 : ice);
      bar.rotation.z = (i * Math.PI) / 3; star.add(bar);
      const tip1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), ice);
      tip1.position.y = 0.245; tip1.rotation.z = (i * Math.PI) / 3; star.add(tip1);
      const tip2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), ice);
      tip2.position.y = -0.245; tip2.rotation.z = Math.PI + (i * Math.PI) / 3; star.add(tip2);
    }
    g.add(star);
    star.rotation.set(0.15, 0.45, 0.24);
    g.position.set(-0.02, 0.01, 0.03);
  } else if (def.type === 'floor') {
    const blockMat = world && world.mats.gold ? world.mats.gold : viewMat(0xffc84a);
    const gbox = add(makeShadedBoxGeometry(), blockMat, 0, 0, 0, 0.24, 0.62, 0.08);
    gbox.scale.setScalar(0.2);
    const spark = viewMat(0xfff4b8, { emissive: 0xffcf5a, ei: 0.95, roughness: 0.2, metalness: 0.2 });
    box(0.045, 0.2, 0.04, spark, 0.19, 0.18, -0.02, 0, 0, 0.5);
    box(0.16, 0.045, 0.04, spark, 0.2, 0.19, -0.02, 0, 0, 0.5);
    box(0.034, 0.12, 0.035, spark, -0.19, 0.23, 0.02, 0, 0, -0.45);
    g.rotation.set(0.1, -0.2, 0.05);
  } else if (def.type === 'totem') {
    const gold = viewMat(0xffce55, { metalness: 0.55, roughness: 0.34, emissive: 0x4a2a00, ei: 0.5 });
    const goldD = viewMat(0xdf982b, { metalness: 0.5, roughness: 0.42, emissive: 0x2a1600, ei: 0.4 });
    box(0.2, 0.17, 0.18, gold, 0, 0.2, 0);
    box(0.13, 0.22, 0.14, goldD, 0, 0.02, 0);
    box(0.07, 0.15, 0.1, gold, -0.14, 0.11, 0, 0, 0, -0.35);
    box(0.07, 0.15, 0.1, gold, 0.14, 0.11, 0, 0, 0, 0.35);
    box(0.045, 0.055, 0.02, viewMat(0x2a1708), -0.05, 0.22, -0.095);
    box(0.045, 0.055, 0.02, viewMat(0x2a1708), 0.05, 0.22, -0.095);
    box(0.075, 0.085, 0.04, viewMat(0x6affb0, { emissive: 0x1b9b58, ei: 0.8, roughness: 0.2 }), 0, 0.02, -0.08, 0, 0, Math.PI / 4);
    g.rotation.set(0.05, -0.25, -0.07);
    g.position.set(-0.01, 0.0, 0.03);
  } else if (def.type === 'steal') {
    add(new THREE.SphereGeometry(0.13, 16, 12), viewMat(0xa958ff, { roughness: 0.25, metalness: 0.25, emissive: 0x5a1c9e, ei: 0.65 }));
    add(new THREE.SphereGeometry(0.048, 10, 8), viewMat(0xffd35c, { emissive: 0xffb13b, ei: 0.85, roughness: 0.2 }), 0.03, 0, -0.135);
    add(new THREE.TorusGeometry(0.19, 0.022, 7, 24), viewMat(0xffd35c, { metalness: 0.5, roughness: 0.35, emissive: 0x4a2a00, ei: 0.4 }), 0, 0, 0, 1.0, 0.3, 0.45);
    g.rotation.set(0.12, -0.25, 0.1);
    g.position.set(-0.01, 0.0, 0.04);
  } else if (def.type === 'bomb') {
    const dark = viewMat(0x2d283d, { roughness: 0.45, metalness: 0.25 });
    add(new THREE.SphereGeometry(0.155, 16, 12), dark, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.05, 0.065, 0.06, 10), viewMat(0x4b4166, { metalness: 0.4, roughness: 0.4 }), 0, 0.14, 0);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 6), viewMat(0xd1a15e, { roughness: 0.8 }), 0.04, 0.22, 0, 0, 0, -0.45);
    const spark = add(new THREE.SphereGeometry(0.04, 8, 8), viewMat(0xffe18a, { emissive: 0xff9c2e, ei: 1.3, roughness: 0.2 }), 0.105, 0.285, 0);
    g.rotation.set(0.1, -0.2, 0.08);
    g.position.set(-0.01, -0.01, 0.04);
  } else if (def.type === 'remote') {
    box(0.22, 0.16, 0.13, viewMat(0x3a245f, { roughness: 0.45, metalness: 0.3 }), 0, 0, 0, 0.1, -0.4, 0.05);
    box(0.11, 0.045, 0.02, viewMat(0xff7ad1, { emissive: 0xff4fc2, ei: 1.0, roughness: 0.2 }), 0.0, 0.025, -0.075, 0.1, -0.4, 0.05);
    box(0.025, 0.13, 0.025, viewMat(0xcbb7f2, { roughness: 0.4 }), 0.085, 0.14, 0.0, 0.0, 0.0, -0.3);
    add(new THREE.SphereGeometry(0.035, 10, 8), viewMat(0xff86d9, { emissive: 0xff49bd, ei: 1.2, roughness: 0.2 }), 0.12, 0.19, 0.0);
    for (let i = 0; i < 2; i++) {
      add(new THREE.TorusGeometry(0.09 + i * 0.07, 0.011, 6, 16, Math.PI * 0.62), viewMat(0xff86d9, { emissive: 0xc22c93, ei: 0.9, roughness: 0.3 }), 0.13, 0.19, 0, 0, 0, -Math.PI * 0.42);
    }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  viewItems[itemId] = g;
  return g;
}

function equipViewItem(itemId) {
  if (!viewItemGroup) return;
  while (viewItemGroup.children.length) viewItemGroup.remove(viewItemGroup.children[0]);
  vmState.currentId = itemId || null;
  if (!itemId) return;
  const item = buildViewItem(itemId);
  if (item) viewItemGroup.add(item);
  vmState.equip = 1;
}

function clearViewItemCache() { viewItems = {}; }

/* ----------------------------- post-processing ---------------------------- */
/* Hand-rolled bloom + filmic grade pipeline (no external passes): the scene
   renders to a linear HDR target, bright areas are blurred through a half-res
   separable Gaussian, then everything is tone-mapped, graded, vignetted,
   grained and encoded to sRGB in one composite pass. Software GL skips it. */
let renderQuality = 'high';
function detectRenderQuality() {
  try {
    const q = new URLSearchParams(location.search).get('quality');
    if (q === 'low' || q === 'high') return q;
    const saved = localStorage.getItem('luckyTowers.quality');
    if (saved === 'low' || saved === 'high') return saved;
  } catch (e) { /* ignore */ }
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|softpipe|basic render|mesa offscreen/i.test(name)) return 'low';
  } catch (e) { /* ignore */ }
  return 'high';
}
renderQuality = detectRenderQuality();

class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.active = false;
    this.width = 1; this.height = 1; this.pr = 1;
    const gl = renderer.getContext();
    const halfFloat = renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float');
    const rtType = halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mkRT = (depth, samples) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: rtType, depthBuffer: depth, stencilBuffer: false,
        samples: samples || 0
      });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.rtScene = mkRT(true, renderer.capabilities.isWebGL2 ? 4 : 0);
    this.rtBlurA = mkRT(false);
    this.rtBlurB = mkRT(false);
    this.active = true;
    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const vs = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    this.brightMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.82 }, uKnee: { value: 0.38 } },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uThreshold, uKnee;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float br = max(max(c.r, c.g), c.b);
          float soft = clamp((br - uThreshold + uKnee) / (2.0 * uKnee + 0.0001), 0.0, 1.0);
          soft = soft * soft * uKnee;
          float contrib = max(soft, br - uThreshold) / max(br, 0.0001);
          gl_FragColor = vec4(c * contrib, 1.0);
        }`
    });
    this.blurMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uDir;
        void main() {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += (texture2D(tDiffuse, vUv + uDir * 1.384615).rgb + texture2D(tDiffuse, vUv - uDir * 1.384615).rgb) * 0.316216;
          sum += (texture2D(tDiffuse, vUv + uDir * 3.230769).rgb + texture2D(tDiffuse, vUv - uDir * 3.230769).rgb) * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }`
    });
    this.compositeMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tBloom: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
        uExposure: { value: 1.02 }, uBloom: { value: 0.62 }, uVignette: { value: 0.4 },
        uGrain: { value: 0.022 }, uSat: { value: 1.1 }
      },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tScene, tBloom; uniform vec2 uRes;
        uniform float uTime, uExposure, uBloom, uVignette, uGrain, uSat;
        vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
          vec2 uv = vUv;
          vec2 cd = uv - 0.5;
          float r2 = dot(cd, cd);
          float ca = 0.0024 * r2;
          vec3 c;
          c.r = texture2D(tScene, uv + cd * ca).r;
          c.g = texture2D(tScene, uv).g;
          c.b = texture2D(tScene, uv - cd * ca).b;
          vec3 bloom = texture2D(tBloom, uv).rgb;
          c += bloom * uBloom;
          c *= uExposure;
          c = aces(c);
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, uSat);
          c *= mix(vec3(0.93, 0.97, 1.07), vec3(1.07, 1.0, 0.93), smoothstep(0.06, 0.7, l));
          c = clamp(c, 0.0, 1.0);
          c = pow(c, vec3(1.0 / 2.2));
          c *= 1.0 - uVignette * smoothstep(0.16, 0.8, r2 * 1.85);
          float n = fract(sin(dot(uv * uRes + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
          c += (n - 0.5) * uGrain;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.quad = new THREE.Mesh(geo, this.brightMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }
  setSize(w, h, pr) {
    this.width = Math.max(2, Math.floor(w * pr));
    this.height = Math.max(2, Math.floor(h * pr));
    this.pr = pr;
    this.rtScene.setSize(this.width, this.height);
    const bw = Math.max(2, Math.floor(this.width / 2)), bh = Math.max(2, Math.floor(this.height / 2));
    this.rtBlurA.setSize(bw, bh);
    this.rtBlurB.setSize(bw, bh);
    this.compositeMat.uniforms.uRes.value.set(this.width, this.height);
  }
  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
  render(scene, camera, viewScene, viewCamera, viewVisible, time) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);
    if (viewVisible && viewScene && viewCamera) {
      r.clearDepth();
      r.render(viewScene, viewCamera);
    }
    // bright extraction at half res
    const bu = this.brightMat.uniforms;
    bu.tDiffuse.value = this.rtScene.texture;
    this.pass(this.brightMat, this.rtBlurA);
    const bw = this.rtBlurA.width, bh = this.rtBlurA.height;
    const blurPass = (src, dst, dx, dy, scale) => {
      this.blurMat.uniforms.tDiffuse.value = src.texture;
      this.blurMat.uniforms.uDir.value.set(dx / bw * scale, dy / bh * scale);
      this.pass(this.blurMat, dst);
    };
    blurPass(this.rtBlurA, this.rtBlurB, 1, 0, 1);
    blurPass(this.rtBlurB, this.rtBlurA, 0, 1, 1);
    blurPass(this.rtBlurA, this.rtBlurB, 1, 0, 2.1);
    blurPass(this.rtBlurB, this.rtBlurA, 0, 1, 2.1);
    // final composite to screen
    const cu = this.compositeMat.uniforms;
    cu.tScene.value = this.rtScene.texture;
    cu.tBloom.value = this.rtBlurA.texture;
    cu.uTime.value = time || 0;
    this.pass(this.compositeMat, null);
    r.setRenderTarget(null);
  }
  dispose() {
    this.rtScene.dispose(); this.rtBlurA.dispose(); this.rtBlurB.dispose();
    this.brightMat.dispose(); this.blurMat.dispose(); this.compositeMat.dispose();
  }
}
