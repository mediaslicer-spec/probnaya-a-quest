/* =====================================================================
   Пробная А. квест — модульные 3D-построители актов
   (Birthday burst, Gold/Emerald memory ribbons, 4-color braided finale)
   ===================================================================== */
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/* ---------- параллельный перенос фреймов вдоль кривой (без перекручивания) ---------- */
export function buildCurveFrames(points) {
  const seg = points.length - 1;
  const tangents = [], normals = [], binormals = [];
  for (let i = 0; i <= seg; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(seg, i + 1)];
    tangents.push(b.clone().sub(a).normalize());
  }
  let n0 = new THREE.Vector3(0, 1, 0);
  if (Math.abs(n0.dot(tangents[0])) > 0.92) n0.set(1, 0, 0);
  n0.sub(tangents[0].clone().multiplyScalar(n0.dot(tangents[0]))).normalize();
  normals.push(n0);
  binormals.push(new THREE.Vector3().crossVectors(tangents[0], n0).normalize());
  for (let i = 1; i <= seg; i++) {
    const axis = new THREE.Vector3().crossVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone();
    if (axis.length() > 1e-6) {
      axis.normalize();
      const ang = Math.acos(THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1));
      n.applyAxisAngle(axis, ang);
    }
    n.normalize();
    normals.push(n);
    binormals.push(new THREE.Vector3().crossVectors(tangents[i], n).normalize());
  }
  return { centers: points, tangents, normals, binormals, seg };
}

export function buildTubeFromFrames(frames, radiusFn, offsetFn, radial = 20) {
  const { centers, normals, binormals, seg } = frames;
  const pos = [], nor = [], uv = [], ind = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const c = centers[i].clone();
    if (offsetFn) c.add(offsetFn(i, u, frames));
    const r = radiusFn(u);
    for (let j = 0; j <= radial; j++) {
      const v = j / radial, th = v * Math.PI * 2;
      const nx = normals[i].x * Math.cos(th) + binormals[i].x * Math.sin(th);
      const ny = normals[i].y * Math.cos(th) + binormals[i].y * Math.sin(th);
      const nz = normals[i].z * Math.cos(th) + binormals[i].z * Math.sin(th);
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r);
      nor.push(nx, ny, nz);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      ind.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  return g;
}

const FOG_GLSL = `
  uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
  vec3 applyFog(vec3 c, float depth){ return mix(c, uBg, smoothstep(uFogNear, uFogFar, depth) * 0.88); }`;

/* ---------- чёрно-неоновая полосатая труба с плавным переходом цветов ---------- */
export function makeStripedTubeMat({
  colorA = '#00F0FF', colorB = '#00F0FF', colorStart = null, colorEnd = null,
  stripes = 28, bg, fogNear = 10, fogFar = 26, solid = false
}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uRevealMin: { value: -0.01 },
      uReveal: { value: 1.0 },
      uOpacity: { value: 1.0 },
      uStripes: { value: stripes },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uColorMix: { value: 0.0 },
      uStartColor: { value: new THREE.Color(colorStart || colorA) },
      uEndColor: { value: new THREE.Color(colorEnd || colorA) },
      uUseEnds: { value: (colorStart || colorEnd) ? 1.0 : 0.0 },
      uSolid: { value: solid ? 1.0 : 0.0 },
      uBg: { value: bg },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uRevealMin; uniform float uReveal; uniform float uOpacity;
      uniform float uStripes; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uColorMix;
      uniform vec3 uStartColor; uniform vec3 uEndColor; uniform float uUseEnds; uniform float uSolid;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      ${FOG_GLSL}
      void main(){
        if (vUv.x > uReveal || vUv.x < uRevealMin || uOpacity <= 0.005 || uReveal <= 0.001) discard;
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        vec3 hue = mix(uColorA, uColorB, clamp(uColorMix, 0.0, 1.0));
        if (uUseEnds > 0.5) {
          float inMix = smoothstep(0.0, 0.16, vUv.x);
          float outMix = smoothstep(0.84, 1.0, vUv.x);
          hue = mix(uStartColor, hue, inMix);
          hue = mix(hue, uEndColor, outMix);
        }
        float k = vUv.x * uStripes + vUv.y * 2.0 - uTime * 0.52;
        float f = fract(k);
        float band = mix(smoothstep(0.10, 0.16, f) * (1.0 - smoothstep(0.42, 0.48, f)), 1.0, uSolid);
        vec3 deep = vec3(0.003, 0.008, 0.02);
        vec3 base = mix(deep, hue * (0.34 + 0.62 * ndv), band);
        float edge = (exp(-pow((f - 0.13) * 44.0, 2.0)) + exp(-pow((f - 0.45) * 44.0, 2.0))) * (1.0 - uSolid);
        vec3 L = normalize(vec3(-0.4, 0.7, 0.6));
        float diff = 0.45 + 0.55 * max(dot(N, L), 0.0);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);
        float fres = pow(1.0 - ndv, 2.3);
        vec3 col = base * diff;
        vec3 hi = mix(hue, vec3(1.0), 0.42);
        col += hi * edge * 0.62;
        col += hue * fres * (0.58 + 0.45 * uSolid);
        col += hi * spec * 0.45;
        float p = fract(vUv.x * 2.2 - uTime * 0.09);
        col += hi * exp(-pow((p - 0.5) * 65.0, 2.0)) * (0.95 + 0.25 * uSolid);
        float head = exp(-(uReveal - vUv.x) * 200.0) * smoothstep(0.0, 0.04, uReveal) * step(uReveal, 0.995);
        col += mix(hue, vec3(1.0), 0.62) * head * 2.1;
        gl_FragColor = vec4(applyFog(col, vDepth), uOpacity);
      }`
  });
}

/* ---------- тонкая светящаяся обвивающая нить ---------- */
export function makeWireMat(colorA = '#9ffcff', colorB = '#9ffcff', bg, fogNear = 10, fogFar = 26) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uRevealMin: { value: -0.01 }, uReveal: { value: 1.0 }, uOpacity: { value: 1.0 },
      uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) }, uColorMix: { value: 0.0 },
      uBg: { value: bg }, uFogNear: { value: fogNear }, uFogFar: { value: fogFar }
    },
    vertexShader: `varying vec2 vUv; varying float vDepth;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float uRevealMin; uniform float uReveal; uniform float uOpacity;
      uniform vec3 uColorA; uniform vec3 uColorB; uniform float uColorMix; uniform float uFogNear; uniform float uFogFar;
      varying vec2 vUv; varying float vDepth;
      void main(){
        if (vUv.x > uReveal - 0.002 || vUv.x < uRevealMin || uOpacity <= 0.005 || uReveal <= 0.005) discard;
        float dash = 0.55 + 0.45 * sin(vUv.x * 760.0 - uTime * 5.2);
        vec3 col = mix(uColorA, uColorB, clamp(uColorMix, 0.0, 1.0));
        float fade = 1.0 - smoothstep(uFogNear, uFogFar, vDepth) * 0.9;
        gl_FragColor = vec4(col * (0.24 + 0.36 * dash) * fade * uOpacity, 1.0);
      }`
  });
}

/* =====================================================================
   АКТ 2: МАЛИНОВАЯ СПИРАЛЬ → ВЗРЫВ ИСКР → ИСКРА-КАРТОЧКА ДНЯ РОЖДЕНИЯ
   ===================================================================== */
export function createBirthdayRig(bg) {
  const group = new THREE.Group();
  group.visible = false;

  // Зарождающаяся и закручивающаяся спираль (выходит из центра гипноза)
  const SEG = 560;
  const pts = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG; // 0 = центр гипноза вдали, 1 = тугое кольцо взрыва впереди
    const ang = t * Math.PI * 4.4 - Math.PI * 0.6;
    const rad = 0.08 + 1.48 * Math.pow(smooth(0.02, 0.86, t), 0.92) * (1.0 - 0.38 * smooth(0.84, 1.0, t));
    const z = THREE.MathUtils.lerp(-2.5, 0.9, t);
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.92, z));
  }
  const frames = buildCurveFrames(pts);
  const tubeMat = makeStripedTubeMat({ colorA: '#00F0FF', colorB: '#FF3B9A', stripes: 26, bg, fogNear: 12, fogFar: 28 });
  const tube = new THREE.Mesh(
    buildTubeFromFrames(frames, (u) => 0.025 + 0.115 * smooth(0.0, 0.45, u), null, 20),
    tubeMat
  );
  group.add(tube);

  const wireMat = makeWireMat('#7cf8ff', '#ff7cc0', bg, 12, 28);
  [0, Math.PI].forEach((ph) => {
    const g = buildTubeFromFrames(
      frames,
      (u) => 0.005 + 0.009 * smooth(0.0, 0.5, u),
      (i, u, fr) => {
        const th = u * 24 * Math.PI + ph;
        const rr = 0.07 + 0.14 * smooth(0.0, 0.5, u);
        return fr.normals[i].clone().multiplyScalar(Math.cos(th) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(th) * rr));
      },
      6
    );
    group.add(new THREE.Mesh(g, wireMat));
  });

  // 280 светящихся малиновых искр взрыва и мягкого фонового полёта
  const SPARKS = 280;
  const basePos = new Float32Array(SPARKS * 3);
  const dirs = new Float32Array(SPARKS * 3);
  const seeds = new Float32Array(SPARKS * 3);
  const posArr = new Float32Array(SPARKS * 3);
  for (let i = 0; i < SPARKS; i++) {
    // старт из передней части закрученной малиновой спирали
    const idx = Math.floor((0.45 + 0.55 * Math.random()) * SEG);
    const p = pts[idx];
    basePos[i * 3] = p.x; basePos[i * 3 + 1] = p.y; basePos[i * 3 + 2] = p.z;
    const th = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const sp = 2.4 + Math.pow(Math.random(), 0.7) * 5.8;
    dirs[i * 3] = Math.sin(phi) * Math.cos(th) * sp * 1.15;
    dirs[i * 3 + 1] = Math.sin(phi) * Math.sin(th) * sp * 0.85;
    dirs[i * 3 + 2] = Math.cos(phi) * sp * 0.55;
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 0 }, uBurst: { value: 0 } },
    vertexShader: `
      attribute vec3 aSeed; uniform float uPx; uniform float uBurst; varying float vMix; varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vMix = aSeed.x;
        vTw = 0.65 + 0.35 * sin(uBurst * 6.0 + aSeed.y * 40.0);
        float sz = mix(28.0, 86.0, aSeed.z * aSeed.z) * (0.85 + 0.65 * (1.0 - smoothstep(0.0, 0.45, uBurst)));
        gl_PointSize = clamp(sz * uPx / max(1.0, -mv.z), 3.0, 68.0);
      }`,
    fragmentShader: `
      uniform float uAlpha; varying float vMix; varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.48) discard;
        float core = exp(-d * d * 48.0);
        float halo = exp(-d * d * 20.0);
        vec3 col = mix(vec3(1.0, 0.16, 0.56), vec3(1.0, 0.78, 0.92), core * 0.82 + vMix * 0.25);
        float a = (halo * 0.9 + core * 1.4) * uAlpha * vTw * smoothstep(0.45, 0.08, d);
        gl_FragColor = vec4(col * a * 1.4, 1.0);
      }`
  });
  group.add(new THREE.Points(sparkGeo, sparkMat));

  // Главная искра, которая вылетает ближе к зрителю и превращается в карточку
  const heroSparkPos = new Float32Array(3);
  const heroSparkGeo = new THREE.BufferGeometry();
  heroSparkGeo.setAttribute('position', new THREE.BufferAttribute(heroSparkPos, 3));
  const heroSparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 0 }, uSize: { value: 120 } },
    vertexShader: `uniform float uPx; uniform float uSize;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * uPx / max(0.8, -mv.z), 4.0, 260.0); }`,
    fragmentShader: `uniform float uAlpha;
      void main(){ float d = length(gl_PointCoord - 0.5);
        float core = exp(-d * d * 36.0);
        float halo = exp(-d * d * 6.5);
        vec3 col = mix(vec3(1.0, 0.18, 0.58), vec3(1.0, 0.90, 0.96), core);
        gl_FragColor = vec4(col * (halo * 0.9 + core * 1.8) * uAlpha * smoothstep(0.5, 0.02, d), 1.0); }`
  });
  group.add(new THREE.Points(heroSparkGeo, heroSparkMat));

  return {
    group,
    setPx(px) { sparkMat.uniforms.uPx.value = px; heroSparkMat.uniforms.uPx.value = px; },
    update(time, { reveal, colorMix, coilOpacity, burst, sparkAlpha, heroT }) {
      const any = coilOpacity > 0.005 || sparkAlpha > 0.005 || heroT > 0.001;
      group.visible = any;
      if (!any) return;

      // Медленное гипнотическое проворачивание самой спирали
      group.rotation.z = -0.35 * smooth(0.0, 1.0, reveal) - 0.55 * burst;

      tubeMat.uniforms.uTime.value = time;
      tubeMat.uniforms.uReveal.value = THREE.MathUtils.clamp(reveal, -0.01, 1.0);
      tubeMat.uniforms.uColorMix.value = colorMix;
      tubeMat.uniforms.uOpacity.value = coilOpacity;

      wireMat.uniforms.uTime.value = time;
      wireMat.uniforms.uReveal.value = THREE.MathUtils.clamp(reveal, -0.01, 1.0);
      wireMat.uniforms.uColorMix.value = colorMix;
      wireMat.uniforms.uOpacity.value = coilOpacity * 0.85;

      // Взрыв и плавный бесконечный дрейф искр
      const spread = 1.0 - Math.exp(-burst * 3.8);
      for (let i = 0; i < SPARKS; i++) {
        const s1 = seeds[i * 3], s2 = seeds[i * 3 + 1], s3 = seeds[i * 3 + 2];
        const driftX = Math.sin(time * (0.35 + 0.35 * s1) + s2 * 25.0) * (0.28 + 0.55 * spread);
        const driftY = Math.cos(time * (0.28 + 0.32 * s2) + s3 * 25.0) * (0.24 + 0.45 * spread) + Math.sin(time * 0.2 + s1 * 12) * 0.16;
        const driftZ = Math.sin(time * (0.24 + 0.22 * s3) + s1 * 19.0) * 0.35 * spread;
        const swirl = burst * (0.45 + 0.65 * s2);
        const dx = dirs[i * 3] * spread;
        const dy = dirs[i * 3 + 1] * spread;
        const cs = Math.cos(swirl), sn = Math.sin(swirl);
        posArr[i * 3] = basePos[i * 3] + dx * cs - dy * sn + driftX;
        posArr[i * 3 + 1] = basePos[i * 3 + 1] + dx * sn + dy * cs + driftY;
        posArr[i * 3 + 2] = basePos[i * 3 + 2] + dirs[i * 3 + 2] * spread + driftZ;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkMat.uniforms.uAlpha.value = sparkAlpha;
      sparkMat.uniforms.uBurst.value = burst;

      // Главная приближающаяся искра (летит к камере и вспыхивает перед появлением карточки)
      const hEase = easeOut(clamp01(heroT));
      heroSparkPos[0] = THREE.MathUtils.lerp(0.28, 0.0, hEase);
      heroSparkPos[1] = THREE.MathUtils.lerp(-0.14, 0.0, hEase);
      heroSparkPos[2] = THREE.MathUtils.lerp(0.85, 5.2, hEase);
      heroSparkGeo.attributes.position.needsUpdate = true;
      const hVis = smooth(0.0, 0.22, heroT) * (1.0 - smooth(0.68, 1.0, heroT));
      heroSparkMat.uniforms.uAlpha.value = hVis * 1.4;
      heroSparkMat.uniforms.uSize.value = THREE.MathUtils.lerp(75, 290, hEase);
    }
  };
}

/* =====================================================================
   АКТЫ 4 И 5: ГОРИЗОНТАЛЬНАЯ НИТЬ ВОСПОМИНАНИЙ (ЖЁЛТАЯ → И ЗЕЛЁНАЯ ←)
   ===================================================================== */
export const MEM_STEP_X = 4.6;

function makeMemoryCardTexture(item, idx, total, accent, img, maxAniso) {
  const W = 1024, H = 660;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#060a15';
  g.fillRect(0, 0, W, H);
  if (img) {
    const sc = Math.max(W / img.width, H / img.height);
    const w = img.width * sc, h = img.height * sc;
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  }
  // Чистое фото без текста внутри рамки — подпись выведена отдельно в карточке рядом,
  // чтобы мягко скруглённая форма «воспоминания» никогда не обрезала буквы.
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createMemoryRig({ dir = 1, items, startNum = 0, totalNum = 8, colorHex, entryColorHex, exitColorHex, root }, bg, maxAniso) {
  const group = new THREE.Group();
  group.visible = false;
  const N = items.length;
  const CW = 3.15, CH = 2.02, CM = 0.52;

  // Кривая горизонтального движения: плавный вход → волна через 4 фото → петля на выходе
  const SEG = 480;
  const pts = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const s = -1.15 + t * (N + 1.35); // s ∈ [-1.15, 4.2]
    let x = dir * s * MEM_STEP_X;
    let y, z;
    if (s < 0) {
      const k = smooth(-1.15, 0, s);
      y = (dir > 0 ? 2.4 : 2.1) * (1 - k) + 0.55 * Math.sin(s * 1.1) * k;
      z = -1.1 * (1 - k) + 0.45 * k;
    } else if (s <= N - 1) {
      y = 0.52 * Math.sin(s * 1.75 + (dir > 0 ? 0.3 : 1.8));
      z = -0.35 + 0.58 * Math.cos(s * 1.75);
    } else {
      const e = (s - (N - 1)) / 1.2; // 0..1 — изящная петля-разворот
      const ex = (N - 1) * MEM_STEP_X;
      x = dir * (ex + 2.75 * Math.sin(e * Math.PI * 0.72));
      y = 0.52 * Math.sin((N - 1) * 1.75 + (dir > 0 ? 0.3 : 1.8)) - e * e * 3.1;
      z = -0.35 - Math.sin(e * Math.PI) * 1.65;
    }
    pts.push(new THREE.Vector3(x, y, z));
  }
  const frames = buildCurveFrames(pts);
  const idxForS = (s) => THREE.MathUtils.clamp(Math.round(((s + 1.15) / (N + 1.35)) * SEG), 0, SEG);

  const tubeMat = makeStripedTubeMat({
    colorA: colorHex, colorB: colorHex,
    colorStart: entryColorHex, colorEnd: exitColorHex,
    stripes: 36, bg, fogNear: 12, fogFar: 28
  });
  group.add(new THREE.Mesh(
    buildTubeFromFrames(frames, (u) => 0.115 * (0.35 + 0.65 * smooth(0.0, 0.12, u)), null, 20),
    tubeMat
  ));

  const wireMat = makeWireMat(colorHex, colorHex, bg, 12, 28);
  [0, Math.PI].forEach((ph) => {
    const g = buildTubeFromFrames(
      frames,
      () => 0.011,
      (i, u, fr) => {
        const th = u * 44 * Math.PI + ph;
        const rr = 0.21;
        return fr.normals[i].clone().multiplyScalar(Math.cos(th) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(th) * rr));
      },
      6
    );
    group.add(new THREE.Mesh(g, wireMat));
  });

  // Искры вдоль цветной нити
  const SPARKS = 68;
  const spPos = new Float32Array(SPARKS * 3), spSeed = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) spSeed[i] = Math.random();
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));
  const spColor = new THREE.Color(colorHex);
  const spMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uColor: { value: spColor }, uAlpha: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uPx; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.45 + 0.55 * aSeed; gl_PointSize = clamp((20.0 + 28.0 * aSeed) * uPx / max(1.0, -mv.z), 2.0, 28.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.35) * a * a * 1.45 * vA * uAlpha, 1.0); }`
  });
  group.add(new THREE.Points(spGeo, spMat));

  // 4 карточки-воспоминания (чётки центр, мягко размытый и подсвеченный край, органическая форма)
  const cardGeo = new THREE.PlaneGeometry(CW + CM * 2, CH + CM * 2);
  const cards = [];
  items.forEach((item, i) => {
    const tex = makeMemoryCardTexture(item, startNum + i, totalNum, colorHex, null, maxAniso);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uAccent: { value: new THREE.Color(colorHex) },
        uSize: { value: new THREE.Vector2(CW, CH) },
        uHover: { value: 0 },
        uActive: { value: 0 },
        uAppear: { value: 0 },
        uTime: { value: 0 },
        uPhase: { value: i * 1.9 + (dir > 0 ? 0 : 3.2) }
      },
      vertexShader: `varying vec2 vP; varying float vDepth;
        void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uAccent; uniform vec2 uSize;
        uniform float uHover; uniform float uActive; uniform float uAppear; uniform float uTime; uniform float uPhase;
        varying vec2 vP; varying float vDepth;

        // Суперэллипс + мягкое органическое дыхание контура — эффект живого воспоминания
        float sdMemory(vec2 p, vec2 b) {
          vec2 q = abs(p) / b;
          float shape = pow(pow(q.x, 3.0) + pow(q.y, 3.0), 1.0 / 3.0);
          return (shape - 1.0) * min(b.x, b.y);
        }

        vec3 sampleBlurred(vec2 uv, float r) {
          vec3 s = texture2D(uMap, uv).rgb * 0.24;
          s += texture2D(uMap, uv + vec2( r,  0.0)).rgb * 0.11;
          s += texture2D(uMap, uv + vec2(-r,  0.0)).rgb * 0.11;
          s += texture2D(uMap, uv + vec2(0.0,  r)).rgb * 0.11;
          s += texture2D(uMap, uv + vec2(0.0, -r)).rgb * 0.11;
          s += texture2D(uMap, uv + vec2( r,  r) * 0.72).rgb * 0.08;
          s += texture2D(uMap, uv + vec2(-r,  r) * 0.72).rgb * 0.08;
          s += texture2D(uMap, uv + vec2( r, -r) * 0.72).rgb * 0.08;
          s += texture2D(uMap, uv + vec2(-r, -r) * 0.72).rgb * 0.08;
          return s;
        }

        void main() {
          vec2 halfSz = uSize * 0.5;
          float d = sdMemory(vP, halfSz);
          float aa = fwidth(d) * 1.4;
          // мягкая растушёвка внешнего края воспоминания
          float inside = 1.0 - smoothstep(-0.04, 0.03 + aa, d);
          vec2 uv = clamp(vP / uSize + 0.5, 0.002, 0.998);

          // Чёткое фото в центре, плавное размытие к краям
          float edgeBlur = smoothstep(-0.26, -0.02, d);
          vec3 sharp = texture2D(uMap, uv).rgb;
          vec3 soft = sampleBlurred(uv, 0.011 + 0.005 * edgeBlur);
          vec3 img = mix(sharp, soft * 0.92 + uAccent * 0.10, edgeBlur * 0.85);
          float bri = 0.52 + 0.44 * uActive + 0.14 * uHover;
          img *= bri;

          float pulse = 0.88 + 0.12 * sin(uTime * 2.0 + uPhase);
          float lit = 0.42 + 0.58 * uActive + 0.35 * uHover;
          float border = 1.0 - smoothstep(0.0, 0.020 + aa, abs(d + 0.012));
          float glow = exp(-max(d, 0.0) * 6.5) * (1.0 - inside * 0.92);
          float innerGlow = exp(d * 10.0) * inside * 0.35 * lit;

          vec3 col = img * inside;
          col += uAccent * innerGlow;
          col += mix(uAccent, vec3(1.0), 0.18) * border * (1.05 + 0.65 * lit) * pulse;
          col += uAccent * glow * (0.34 + 0.58 * lit) * pulse;

          float alpha = max(inside * smoothstep(0.04, -0.06, d), max(border * 0.95, glow * (0.48 + 0.42 * lit)));
          gl_FragColor = vec4(col, alpha * uAppear);
        }`
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.userData.index = i;
    const pivot = new THREE.Group();
    const k = idxForS(i);
    const nodePos = frames.centers[k].clone();
    const cardPos = new THREE.Vector3(dir * i * MEM_STEP_X, (i % 2 === 0 ? 0.34 : -0.26), 0.72);
    pivot.position.copy(cardPos);
    pivot.add(mesh);
    group.add(pivot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.02, 10, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(1.4), transparent: true, opacity: 0 })
    );
    ring.position.copy(nodePos);
    ring.lookAt(nodePos.clone().add(frames.tangents[k]));
    group.add(ring);

    const tether = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([nodePos, cardPos]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(1.2), transparent: true, opacity: 0 })
    );
    group.add(tether);

    cards.push({ item, mesh, pivot, mat, ring, tether, baseY: cardPos.y, hover: 0, active: 0, appear: 0 });
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      const draw = () => { mat.uniforms.uMap.value.dispose(); mat.uniforms.uMap.value = makeMemoryCardTexture(item, startNum + i, totalNum, colorHex, im, maxAniso); };
      (document.fonts && document.fonts.load) ? document.fonts.load('800 44px "Montserrat Variable"').then(draw, draw) : draw();
    };
    im.src = root + item.img;
  });

  const tmp = new THREE.Vector3();
  return {
    group,
    cards,
    CW, CH,
    setPx(px) { spMat.uniforms.uPx.value = px; },
    pick(raycaster) {
      const list = cards.filter((c) => c.appear > 0.45).map((c) => c.mesh);
      const hits = raycaster.intersectObjects(list, false);
      for (const h of hits) {
        const lp = h.object.worldToLocal(h.point.clone());
        if (Math.abs(lp.x) <= CW * 0.5 && Math.abs(lp.y) <= CH * 0.5) return h.object.userData.index;
      }
      return -1;
    },
    update(dt, time, { prog, enter, exit, hovered, reduced }) {
      const alpha = enter * (1.0 - exit);
      group.visible = alpha > 0.01;
      if (!group.visible) return;

      const kf = (r) => 1 - Math.exp(-dt * r);
      const reveal = THREE.MathUtils.clamp(0.18 + enter * 0.25 + prog * 0.62, 0, 1);
      tubeMat.uniforms.uTime.value = time;
      tubeMat.uniforms.uReveal.value = reveal;
      tubeMat.uniforms.uOpacity.value = alpha;
      wireMat.uniforms.uTime.value = time;
      wireMat.uniforms.uReveal.value = reveal;
      wireMat.uniforms.uOpacity.value = alpha * 0.85;
      spMat.uniforms.uAlpha.value = alpha;

      for (let i = 0; i < SPARKS; i++) {
        const u = ((spSeed[i] + time * (0.014 + 0.012 * spSeed[i])) % 1) * Math.max(0.05, reveal);
        const id = Math.min(frames.seg, Math.floor(u * frames.seg));
        const th = spSeed[i] * 38 + time * 1.8;
        tmp.copy(frames.centers[id])
          .addScaledVector(frames.normals[id], Math.cos(th) * 0.26)
          .addScaledVector(frames.binormals[id], Math.sin(th) * 0.26);
        spPos[i * 3] = tmp.x; spPos[i * 3 + 1] = tmp.y; spPos[i * 3 + 2] = tmp.z;
      }
      spGeo.attributes.position.needsUpdate = true;

      const s = prog * (N - 1);
      cards.forEach((c, i) => {
        const bob = reduced ? 0 : Math.sin(time * 0.85 + i * 1.4) * 0.06;
        c.pivot.position.y = c.baseY + bob;
        // лёгкий поворот навстречу камере при приближении к центру
        const d = i - s;
        c.pivot.rotation.y = THREE.MathUtils.clamp(-d * dir * 0.28, -0.45, 0.45);
        const act = Math.max(0, 1 - Math.abs(d) * 1.15);
        c.active += (act - c.active) * kf(9);
        c.hover += ((hovered === i ? 1 : 0) - c.hover) * kf(10);
        const app = smooth(i - 0.9, i - 0.05, s + enter * 0.85) * alpha;
        c.appear += (app - c.appear) * kf(7);
        const sc = (0.72 + 0.28 * easeOut(clamp01(c.appear))) * (1 + 0.055 * c.active + 0.045 * c.hover);
        c.mesh.scale.setScalar(sc);
        c.mesh.position.z = 0.35 * c.active;
        c.mat.uniforms.uTime.value = time;
        c.mat.uniforms.uActive.value = c.active;
        c.mat.uniforms.uHover.value = c.hover;
        c.mat.uniforms.uAppear.value = c.appear;
        c.ring.material.opacity = c.appear * 0.92;
        c.tether.material.opacity = c.appear * (0.3 + 0.45 * c.active);
        c.ring.scale.setScalar(1 + 0.2 * c.active + 0.06 * Math.sin(time * 2.8 + i));
      });
    }
  };
}

/* =====================================================================
   АКТ 6: ПЕРЕПЛЕТЁННАЯ 4-ЦВЕТНАЯ ПЕТЛЯ ФИНАЛА + НЕНАВЯЗЧИВЫЕ ФОНОВЫЕ НИТИ
   ===================================================================== */
export function createFinaleRig(bg) {
  const group = new THREE.Group();
  group.visible = false;
  const COLORS = ['#00F0FF', '#FF3B9A', '#FFB82E', '#1EE698'];

  // Основная театральная петля, которая «выносит» финальную фразу
  const SEG = 560;
  const pts = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const th = (t - 0.5) * Math.PI * 2.15;
    // Из нижнего левого края → широкая петля вокруг центрального заголовка → мягкий уход вправо-вниз
    const x = THREE.MathUtils.lerp(-8.0, 8.0, t) - 2.9 * Math.sin(th) * Math.exp(-Math.pow((t - 0.5) * 2.5, 2.0));
    const y = 2.65 * Math.cos(th) * Math.exp(-Math.pow((t - 0.5) * 2.4, 2.0)) - 0.72 * (1.0 - Math.exp(-Math.pow((t - 0.5) * 2.8, 2.0)));
    const z = -1.6 + 2.2 * Math.sin((t - 0.25) * Math.PI * 1.45) * Math.exp(-Math.pow((t - 0.5) * 2.1, 2.0));
    pts.push(new THREE.Vector3(x, y, z));
  }
  const frames = buildCurveFrames(pts);

  const strandMats = COLORS.map((hex, k) => {
    const mat = makeStripedTubeMat({ colorA: hex, colorB: hex, stripes: 20, bg, fogNear: 14, fogFar: 32, solid: true });
    const ph = (k / 4) * Math.PI * 2;
    const g = buildTubeFromFrames(
      frames,
      (u) => 0.044 * (0.55 + 0.45 * Math.sin(u * Math.PI)),
      (i, u, fr) => {
        const tw = u * Math.PI * 16 + ph;
        const rr = 0.13;
        return fr.normals[i].clone().multiplyScalar(Math.cos(tw) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(tw) * rr));
      },
      10
    );
    group.add(new THREE.Mesh(g, mat));
    return mat;
  });

  // 2 сдержанные фоновые нити вдалеке (без перегруза)
  const bgMats = [];
  [
    { yOff: 2.35, zOff: -6.8, amp: 0.75, freq: 1.5, color: '#00F0FF', op: 0.24 },
    { yOff: -2.25, zOff: -8.2, amp: 0.65, freq: 1.9, color: '#FFB82E', op: 0.20 }
  ].forEach((cfg, idx) => {
    const bPts = [];
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      bPts.push(new THREE.Vector3(
        THREE.MathUtils.lerp(-10.5, 10.5, t),
        cfg.yOff + Math.sin(t * Math.PI * cfg.freq + idx * 1.6) * cfg.amp,
        cfg.zOff + Math.cos(t * Math.PI * 1.2 + idx) * 1.2
      ));
    }
    const bf = buildCurveFrames(bPts);
    const bm = makeWireMat(cfg.color, COLORS[(idx + 1) * 2 - 1], bg, 14, 34);
    bm.uniforms.uOpacity.value = 0;
    const bgMesh = new THREE.Mesh(buildTubeFromFrames(bf, () => 0.026, null, 8), bm);
    group.add(bgMesh);
    bgMats.push({ mat: bm, op: cfg.op });
  });

  // 52 многоцветные искры вокруг переплетённой петли
  const SPARKS = 52;
  const spPos = new Float32Array(SPARKS * 3), spCol = new Float32Array(SPARKS * 3), spSeed = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) {
    const col = new THREE.Color(COLORS[i % 4]);
    spCol[i * 3] = col.r; spCol[i * 3 + 1] = col.g; spCol[i * 3 + 2] = col.b;
    spSeed[i] = Math.random();
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  spGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 1));
  const spMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 0 } },
    vertexShader: `attribute float aSeed; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.55 + 0.45 * aSeed; gl_PointSize = clamp((22.0 + 28.0 * aSeed) * uPx / max(1.0, -mv.z), 2.0, 28.0); }`,
    fragmentShader: `uniform float uAlpha; varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(mix(vC, vec3(1.0), 0.3) * a * a * 1.45 * vA * uAlpha, 1.0); }`
  });
  group.add(new THREE.Points(spGeo, spMat));

  const tmp = new THREE.Vector3();
  return {
    group,
    setPx(px) { spMat.uniforms.uPx.value = px; },
    update(time, { alpha, reveal, reduced }) {
      group.visible = alpha > 0.01;
      if (!group.visible) return;
      const rev = THREE.MathUtils.clamp(reveal, 0, 1);
      strandMats.forEach((m) => {
        m.uniforms.uTime.value = time * 1.15;
        m.uniforms.uReveal.value = rev;
        m.uniforms.uOpacity.value = alpha;
      });
      bgMats.forEach((b, i) => {
        b.mat.uniforms.uTime.value = time * 0.7;
        b.mat.uniforms.uColorMix.value = 0.5 + 0.5 * Math.sin(time * 0.35 + i * 2.1);
        b.mat.uniforms.uOpacity.value = alpha * b.op;
        b.mat.uniforms.uReveal.value = smooth(0.05, 0.85, rev);
      });
      spMat.uniforms.uAlpha.value = alpha;
      for (let i = 0; i < SPARKS; i++) {
        const u = ((spSeed[i] + time * (reduced ? 0.004 : 0.018)) % 1) * Math.max(0.05, rev);
        const id = Math.min(frames.seg, Math.floor(u * frames.seg));
        const th = spSeed[i] * 36 + time * 1.6;
        const rr = 0.24 + 0.38 * spSeed[i];
        tmp.copy(frames.centers[id])
          .addScaledVector(frames.normals[id], Math.cos(th) * rr)
          .addScaledVector(frames.binormals[id], Math.sin(th) * rr);
        spPos[i * 3] = tmp.x; spPos[i * 3 + 1] = tmp.y; spPos[i * 3 + 2] = tmp.z;
      }
      spGeo.attributes.position.needsUpdate = true;
    }
  };
}
