/* =====================================================================
   Пробная А. квест — ЕДИНАЯ НЕПРЕРЫВНАЯ 3D-НИТЬ НА ВСЕ 6 АКТОВ
   Герой (гипноз, голубой) → Малиновый обхват карточки Праздника →
   Синяя спираль 7 квестов → Жёлтая волна вправо (4 фото) →
   Зелёная петля влево (4 фото) → 4-цветная переплетённая петля финала.
   ===================================================================== */
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const ACT_CONST = {
  BDAY_Y: -4.4,
  Q_Y0: -10.0,
  Q_DA: Math.PI / 3,     // 60° между квестами → 6 шагов = ровно 360°!
  Q_DH: 2.65,
  Q_RT: 0.95,
  Q_RC: 3.55,
  Q_COUNT: 7,
  GOLD_Y: -30.0,
  GREEN_Y: -37.2,
  MEM_X0: 6.0,
  MEM_STEP_X: 4.6,
  FIN_Y: -45.0,
  TUBE_R: 0.14
};

/* ---------- параллельный перенос фреймов вдоль кривой (без перекручивания) ---------- */
export function buildCurveFrames(points) {
  const seg = points.length - 1;
  const tangents = [], normals = [], binormals = [];
  for (let i = 0; i <= seg; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(seg, i + 1)];
    const t = b.clone().sub(a);
    if (t.lengthSq() < 1e-10) t.set(0, -1, 0);
    tangents.push(t.normalize());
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

export function buildTubeFromFrames(frames, radiusFn, offsetFn, radial = 20, iStart = 0, iEnd = frames.seg) {
  const { centers, normals, binormals, seg } = frames;
  const pos = [], nor = [], uv = [], ind = [];
  const count = iEnd - iStart;
  for (let k = 0; k <= count; k++) {
    const i = iStart + k;
    const u = i / seg;
    const uLocal = count > 0 ? k / count : 0;
    const c = centers[i].clone();
    if (offsetFn) c.add(offsetFn(i, u, uLocal, frames));
    const r = radiusFn(u, uLocal);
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
  for (let k = 0; k < count; k++) {
    for (let j = 0; j < radial; j++) {
      const a = k * (radial + 1) + j, b = a + radial + 1;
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

function closestIdx(pts, target, minIdx = 0, maxIdx = pts.length - 1) {
  let best = minIdx, bestD = Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    const d = pts[i].distanceToSquared(target);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/* =====================================================================
   ЕДИНАЯ НЕПРЕРЫВНАЯ МАСТЕР-КРИВАЯ ВСЕХ 6 АКТОВ
   ===================================================================== */
export function createMasterPath() {
  const { BDAY_Y, Q_Y0, Q_DA, Q_DH, Q_RT, Q_COUNT, GOLD_Y, GREEN_Y, MEM_X0, MEM_STEP_X, FIN_Y } = ACT_CONST;
  const P = [];
  const push = (x, y, z) => P.push(new THREE.Vector3(x, y, z));

  // 1) Акт 1: 20-точечная спираль по часовой стрелке из самого центра гипноза (100% голубая)
  let birthEndPt = new THREE.Vector3();
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const ang = -0.35 - t * Math.PI * 2.55;
    const rad = 0.015 + Math.pow(t, 1.55) * 1.95;
    const z = THREE.MathUtils.lerp(-9.2, 1.15, Math.pow(t, 0.88));
    const y = Math.sin(ang) * rad - Math.pow(t, 2.2) * 0.65;
    const x = Math.cos(ang) * rad;
    push(x, y, z);
    if (k === 20) birthEndPt.set(x, y, z);
  }

  // 2) Акт 2: Заход (голубой → малиновый) и вынос карточки Праздника вперёд к зрителю
  const bdayApproachPt = new THREE.Vector3(-3.55, -2.95, -0.35);
  push(-1.35, -2.05, 0.35);
  push(bdayApproachPt.x, bdayApproachPt.y, bdayApproachPt.z);

  const bdayAnchor = new THREE.Vector3(-4.55, BDAY_Y - 0.55, 0.35);
  const bdayBotPt = new THREE.Vector3(0.0, BDAY_Y - 2.45, 1.55);
  const bdayRightPt = new THREE.Vector3(4.60, BDAY_Y - 0.35, 0.35);
  const bdayExitPt = new THREE.Vector3(0.0, -9.2, 0.88);
  push(bdayAnchor.x, bdayAnchor.y, bdayAnchor.z);
  push(-3.15, BDAY_Y - 2.25, 1.15);
  push(bdayBotPt.x, bdayBotPt.y, bdayBotPt.z);     // нижняя несущая дуга вперёд к зрителю
  push(3.15, BDAY_Y - 2.15, 1.10);
  push(bdayRightPt.x, bdayRightPt.y, bdayRightPt.z);
  push(4.15, BDAY_Y + 1.70, -0.55);
  push(1.55, BDAY_Y + 2.45, -1.45);                 // мягкая дуга позади верха карточки
  push(-0.65, BDAY_Y - 0.65, -1.75);                // аккуратный уход за карточку
  push(-0.25, -7.85, 0.25);
  push(bdayExitPt.x, bdayExitPt.y, bdayExitPt.z);

  // 3) Акт 3: Синяя спираль квестов (60° × 6 = 360°, старт и финиш лицом на +Z!)
  const qAnchors = [];
  for (let i = 0; i < Q_COUNT; i++) {
    const a = i * Q_DA;
    qAnchors.push(new THREE.Vector3(Q_RT * Math.sin(a), Q_Y0 - i * Q_DH, Q_RT * Math.cos(a)));
  }
  const stepsQ = 24; // каждые 15° — идеально ровный цилиндр-спираль
  for (let k = 0; k <= stepsQ; k++) {
    const s = (k / stepsQ) * (Q_COUNT - 1);
    const a = s * Q_DA;
    push(Q_RT * Math.sin(a), Q_Y0 - s * Q_DH, Q_RT * Math.cos(a));
  }

  // 4) Переход Квест 07 → Жёлтая волна вправо (4 фото) — нить всегда глубже карточек
  const qEnd = qAnchors[Q_COUNT - 1];
  push(qEnd.x + 1.1, qEnd.y - 1.5, 0.3);
  push(2.6, GOLD_Y + 0.9, -0.65);
  const goldAnchors = [];
  for (let i = 0; i < 4; i++) {
    const x = MEM_X0 + i * MEM_STEP_X;
    const y = GOLD_Y + (i % 2 === 0 ? -0.48 : 0.48);
    const z = i % 2 === 0 ? -1.15 : -1.45;
    goldAnchors.push(new THREE.Vector3(x, y, z));
    if (i > 0) {
      const mx = x - MEM_STEP_X * 0.5;
      push(mx, GOLD_Y + (i % 2 === 0 ? 0.58 : -0.58), -1.05);
    }
    push(x, y, z);
  }

  // 5) Плавная петля-разворот справа (Жёлтый → Зелёный влево)
  const gxLast = MEM_X0 + 3 * MEM_STEP_X;
  const uTurnMid = new THREE.Vector3(gxLast + 3.85, (GOLD_Y + GREEN_Y) * 0.5, -1.15);
  push(gxLast + 2.85, GOLD_Y - 0.95, -1.25);
  push(gxLast + 3.85, (GOLD_Y + GREEN_Y) * 0.5, -1.15);
  push(gxLast + 2.85, GREEN_Y + 0.95, -1.05);

  const greenAnchors = [];
  for (let i = 0; i < 4; i++) {
    const x = gxLast - i * MEM_STEP_X;
    const y = GREEN_Y + (i % 2 === 0 ? -0.46 : 0.46);
    const z = i % 2 === 0 ? -1.15 : -1.45;
    greenAnchors.push(new THREE.Vector3(x, y, z));
    if (i > 0) {
      const mx = x + MEM_STEP_X * 0.5;
      push(mx, GREEN_Y + (i % 2 === 0 ? 0.58 : -0.58), -1.05);
    }
    push(x, y, z);
  }

  // 6) Переход Зелёный → 4-цветная многопетлевая радуга Финала (вокруг, НЕ поверх текста!)
  const finEnter = new THREE.Vector3(-6.8, FIN_Y + 2.6, -1.3);
  push(2.6, GREEN_Y - 1.5, -1.1);
  push(-1.8, -40.2, -1.15);
  push(finEnter.x, finEnter.y, finEnter.z);

  // Верхняя двойная волна (выше кикера)
  const finTop = new THREE.Vector3(0.2, FIN_Y + 2.25, -0.85);
  push(-4.4, FIN_Y + 1.85, -0.9);
  push(-2.2, FIN_Y + 2.60, -0.8);
  push(finTop.x, finTop.y, finTop.z);
  push(2.6, FIN_Y + 2.62, -0.8);
  // Правая петля (снаружи заголовка)
  push(5.0, FIN_Y + 1.65, -0.65);
  push(5.55, FIN_Y - 0.15, -0.5);
  push(4.55, FIN_Y - 2.05, -0.45);
  // Нижняя двойная колыбель (под кнопками)
  push(2.1, FIN_Y - 2.55, -0.35);
  push(0.0, FIN_Y - 2.10, -0.30);
  push(-2.2, FIN_Y - 2.55, -0.35);
  // Левая петля (аккуратно снаружи слева и чистый уход за край экрана без обрубка)
  push(-4.75, FIN_Y - 1.95, -0.55);
  push(-5.6, FIN_Y - 0.20, -0.75);
  push(-4.65, FIN_Y + 0.95, -1.0);
  push(-9.6, FIN_Y + 0.55, -1.7);

  const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal', 0.5);
  const SAMPLES = 3200;
  const spacedPts = curve.getSpacedPoints(SAMPLES);
  const frames = buildCurveFrames(spacedPts);
  const seg = frames.seg;

  // Находим точные u всех ключевых точек строго по порядку возрастания
  let cursor = 0;
  const findU = (vec, pad = 0) => {
    const idx = closestIdx(spacedPts, vec, cursor, seg);
    cursor = Math.max(cursor, idx + pad);
    return idx / seg;
  };
  const uBirthEnd = findU(birthEndPt);
  const uBdayApproach = findU(bdayApproachPt);
  const uBdayLeft = findU(bdayAnchor);
  const uBdayBot = findU(bdayBotPt);
  const uBdayRight = findU(bdayRightPt);
  const uBdayExit = findU(bdayExitPt);
  const uQuests = qAnchors.map((v) => findU(v));
  const uGolds = goldAnchors.map((v) => findU(v));
  const uTurn = findU(uTurnMid);
  const uGreens = greenAnchors.map((v) => findU(v));
  const uBraidStart = findU(finEnter);
  const uFinTop = findU(finTop);

  // Для корректного перекрытия: чуть раньше uBraidStart основная труба начинает переходить в 4 нити
  const uBraidBlend0 = Math.max(uGreens[3] + 0.015, uBraidStart - 0.025);
  const uBraidBlend1 = Math.min(0.99, uBraidStart + 0.025);

  return {
    frames,
    spacedPts,
    u: {
      birthEnd: uBirthEnd,
      bdayApproach: uBdayApproach,
      birthMid: uBdayApproach,
      bdayLeft: uBdayLeft,
      bdayBot: uBdayBot,
      bdayRight: uBdayRight,
      bdayExit: uBdayExit,
      quests: uQuests,
      golds: uGolds,
      turn: uTurn,
      greens: uGreens,
      braidStart: uBraidBlend0,
      braidFull: uBraidBlend1,
      finTop: uFinTop
    },
    qAnchors,
    goldAnchors,
    greenAnchors,
    totalLen: curve.getLength()
  };
}

/* ---------- Единая неоновая полосатая труба с равномерной яркостью всех цветов ---------- */
export function makeMasterTubeMat(mp, bg) {
  const { u } = mp;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStripes: { value: mp.totalLen * 1.18 },
      uUMagIn: { value: u.bdayApproach },
      uUMagOut: { value: u.bdayExit },
      uUQuest0: { value: u.quests[0] },
      uUQuestEnd: { value: u.quests[u.quests.length - 1] },
      uUGold0: { value: u.golds[0] },
      uUGoldEnd: { value: u.golds[3] },
      uUTurn: { value: u.turn },
      uUGreen0: { value: u.greens[0] },
      uUBraid0: { value: u.braidStart },
      uUBraid1: { value: u.braidFull },
      uBg: { value: bg },
      uFogNear: { value: 20.0 },
      uFogFar: { value: 44.0 }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uReveal; uniform float uStripes;
      uniform float uUMagIn; uniform float uUMagOut; uniform float uUQuest0; uniform float uUQuestEnd;
      uniform float uUGold0; uniform float uUGoldEnd; uniform float uUTurn; uniform float uUGreen0;
      uniform float uUBraid0; uniform float uUBraid1;
      uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;

      vec3 paletteAt(float x) {
        vec3 cyan    = vec3(0.0, 0.72, 0.88);
        vec3 magenta = vec3(1.0, 0.16, 0.62); // яркий электрический малиновый (уровень свечения = cyan)
        vec3 gold    = vec3(1.0, 0.70, 0.10);
        vec3 green   = vec3(0.08, 0.92, 0.58);
        vec3 c = cyan;
        c = mix(c, magenta, smoothstep(uUMagIn - 0.015, uUMagIn + 0.025, x));
        c = mix(c, cyan,    smoothstep(uUMagOut - 0.02, uUQuest0 + 0.005, x));
        c = mix(c, gold,    smoothstep(uUQuestEnd + 0.005, uUGold0 - 0.008, x));
        c = mix(c, green,   smoothstep(uUGoldEnd + 0.005, uUTurn + 0.012, x));
        return c;
      }

      void main() {
        if (vUv.x > uReveal || uReveal <= 0.001) discard;
        // плавное растворение основной трубы при разделении на 4 переплетённые нити
        float braidFade = 1.0 - smoothstep(uUBraid0, uUBraid1, vUv.x);
        if (braidFade <= 0.005) discard;

        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        vec3 hue = paletteAt(vUv.x);
        vec3 hi = mix(hue, vec3(1.0), 0.52);

        float k = vUv.x * uStripes + vUv.y * 2.0 - uTime * 0.52;
        float f = fract(k);
        float band = smoothstep(0.10, 0.16, f) * (1.0 - smoothstep(0.42, 0.48, f));
        vec3 deep = vec3(0.0015, 0.003, 0.008);
        vec3 base = mix(deep, hue * (0.38 + 0.62 * ndv), band);

        float edge = exp(-pow((f - 0.13) * 44.0, 2.0)) + exp(-pow((f - 0.45) * 44.0, 2.0));
        vec3 L = normalize(vec3(-0.4, 0.7, 0.6));
        float diff = 0.48 + 0.52 * max(dot(N, L), 0.0);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 26.0);
        float fres = pow(1.0 - ndv, 2.2);

        vec3 col = base * diff;
        col += hi * edge * 0.85;
        col += hue * fres * 0.92;
        col += hi * spec * 0.55;

        // бегущие световые импульсы вдоль всей длины
        float p = fract(vUv.x * 16.0 - uTime * 0.18);
        col += hi * exp(-pow((p - 0.5) * 58.0, 2.0)) * 1.15;

        // яркий головной огонёк на конце растущей нити
        float head = exp(-(uReveal - vUv.x) * 320.0) * smoothstep(0.0, 0.015, uReveal) * step(uReveal, 0.995);
        col += mix(hue, vec3(1.0), 0.65) * head * 2.6;

        col = mix(col, uBg, smoothstep(uFogNear, uFogFar, vDepth) * 0.84);
        gl_FragColor = vec4(col, braidFade);
      }`
  });
}

/* ---------- Тонкие обвивающие нити по всей длине мастер-кривой ---------- */
export function makeMasterWireMat(mp, bg) {
  const { u } = mp;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uReveal: { value: 0 },
      uUMagIn: { value: u.bdayApproach }, uUMagOut: { value: u.bdayExit },
      uUQuest0: { value: u.quests[0] }, uUQuestEnd: { value: u.quests[u.quests.length - 1] },
      uUGold0: { value: u.golds[0] }, uUGoldEnd: { value: u.golds[3] },
      uUTurn: { value: u.turn }, uUBraid0: { value: u.braidStart }, uUBraid1: { value: u.braidFull },
      uBg: { value: bg }, uFogNear: { value: 20.0 }, uFogFar: { value: 44.0 }
    },
    vertexShader: `varying vec2 vUv; varying float vDepth;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime; uniform float uReveal;
      uniform float uUMagIn; uniform float uUMagOut; uniform float uUQuest0; uniform float uUQuestEnd;
      uniform float uUGold0; uniform float uUGoldEnd; uniform float uUTurn; uniform float uUBraid0; uniform float uUBraid1;
      uniform float uFogNear; uniform float uFogFar;
      varying vec2 vUv; varying float vDepth;
      void main(){
        if (vUv.x > uReveal - 0.001 || uReveal <= 0.002) discard;
        float bf = 1.0 - smoothstep(uUBraid0, uUBraid1, vUv.x);
        if (bf <= 0.005) discard;
        vec3 cyan = vec3(0.55, 0.99, 1.0), magenta = vec3(1.0, 0.45, 0.78), gold = vec3(1.0, 0.85, 0.42), green = vec3(0.45, 1.0, 0.78);
        vec3 c = cyan;
        c = mix(c, magenta, smoothstep(uUMagIn - 0.015, uUMagIn + 0.025, vUv.x));
        c = mix(c, cyan,    smoothstep(uUMagOut - 0.02, uUQuest0 + 0.005, vUv.x));
        c = mix(c, gold,    smoothstep(uUQuestEnd + 0.005, uUGold0 - 0.008, vUv.x));
        c = mix(c, green,   smoothstep(uUGoldEnd + 0.005, uUTurn + 0.012, vUv.x));
        float dash = 0.55 + 0.45 * sin(vUv.x * 2600.0 - uTime * 5.8);
        float fade = 1.0 - smoothstep(uFogNear, uFogFar, vDepth) * 0.88;
        gl_FragColor = vec4(c * (0.24 + 0.42 * dash) * fade * bf, 1.0);
      }`
  });
}

/* ---------- 4-цветная переплетённая коса, выходящая прямо из хвоста мастер-кривой ---------- */
export function buildFinaleBraid(mp, bg) {
  const { frames, u } = mp;
  const COLORS = ['#00F0FF', '#FF3B9A', '#FFB82E', '#1EE698'];
  const iStart = Math.max(0, Math.floor(u.braidStart * frames.seg));
  const iEnd = frames.seg;
  const group = new THREE.Group();
  const mats = [];
  COLORS.forEach((hex, k) => {
    const ph = (k / 4) * Math.PI * 2;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: {
        uTime: { value: 0 }, uReveal: { value: 0 }, uBraidStart: { value: u.braidStart },
        uColor: { value: new THREE.Color(hex) },
        uBg: { value: bg }, uFogNear: { value: 20.0 }, uFogFar: { value: 44.0 }
      },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * normal); vV = -mv.xyz; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime; uniform float uReveal; uniform float uBraidStart; uniform vec3 uColor; uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
        void main(){
          if (vUv.x > uReveal || uReveal <= uBraidStart + 0.0005) discard;
          vec3 N = normalize(vN), V = normalize(vV);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fres = pow(1.0 - ndv, 2.0);
          float pulse = 0.90 + 0.16 * sin(vUv.x * 95.0 - uTime * 3.4);
          vec3 hi = mix(uColor, vec3(1.0), 0.36);
          vec3 col = uColor * (0.58 + 0.44 * ndv) * pulse + hi * fres * 0.65;
          float tip = smoothstep(uReveal, uReveal - 0.016, vUv.x);
          float headGlow = exp(-(uReveal - vUv.x) * 180.0) * smoothstep(uBraidStart, uBraidStart + 0.01, uReveal) * step(uReveal, 0.992);
          col += mix(uColor, vec3(1.0), 0.6) * headGlow * 1.1;
          col = mix(col, uBg, smoothstep(uFogNear, uFogFar, vDepth) * 0.82);
          gl_FragColor = vec4(col, tip);
        }`
    });
    const g = buildTubeFromFrames(
      frames,
      (_uu, ul) => 0.016 + 0.032 * smooth(0.0, 0.20, ul),
      (i, _uu, ul, fr) => {
        const tw = ul * Math.PI * 28 + ph;
        const rr = 0.145 * smooth(0.0, 0.28, ul);
        return fr.normals[i].clone().multiplyScalar(Math.cos(tw) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(tw) * rr));
      },
      10, iStart, iEnd
    );
    group.add(new THREE.Mesh(g, mat));
    mats.push(mat);
  });

  // 2 сдержанные дальние фоновые нити в районе Финала
  const bgMats = [];
  const fy = ACT_CONST.FIN_Y;
  [
    { yOff: fy + 3.4, zOff: -8.5, amp: 0.72, color: '#00F0FF', op: 0.20 },
    { yOff: fy - 3.3, zOff: -10.0, amp: 0.65, color: '#FFB82E', op: 0.16 }
  ].forEach((cfg, idx) => {
    const pts = [];
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      pts.push(new THREE.Vector3(
        THREE.MathUtils.lerp(-11.5, 11.5, t),
        cfg.yOff + Math.sin(t * Math.PI * 1.6 + idx * 1.7) * cfg.amp,
        cfg.zOff + Math.cos(t * Math.PI * 1.2 + idx) * 1.0
      ));
    }
    const bf = buildCurveFrames(pts);
    const bm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(cfg.color) }, uAlpha: { value: 0 } },
      vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; void main(){ gl_FragColor = vec4(uColor * uAlpha, 1.0); }`
    });
    group.add(new THREE.Mesh(buildTubeFromFrames(bf, () => 0.025, null, 6), bm));
    bgMats.push({ mat: bm, op: cfg.op });
  });

  return {
    group,
    update(time, progress, finVis) {
      const uTip = THREE.MathUtils.lerp(u.braidStart, 1.0, THREE.MathUtils.clamp(progress, 0, 1));
      mats.forEach((m) => { m.uniforms.uTime.value = time; m.uniforms.uReveal.value = uTip; });
      bgMats.forEach((b) => { b.mat.uniforms.uAlpha.value = b.op * finVis; });
    }
  };
}

/* ---------- 260 круглых малиновых искр, облетающих карточку Праздника ---------- */
export function createBirthdaySparks() {
  const N = 260;
  const base = new Float32Array(N * 3), seeds = new Float32Array(N * 3), pos = new Float32Array(N * 3);
  const by = ACT_CONST.BDAY_Y;
  for (let i = 0; i < N; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.6 + Math.pow(Math.random(), 0.72) * 5.8;
    base[i * 3] = Math.cos(ang) * rad * 1.25;
    base[i * 3 + 1] = by + Math.sin(ang) * rad * 0.78;
    base[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.5;
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 0 }, uBurst: { value: 0 } },
    vertexShader: `attribute vec3 aSeed; uniform float uPx; uniform float uBurst; varying float vMix; varying float vTw;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vMix = aSeed.x; vTw = 0.62 + 0.38 * sin(uBurst * 5.0 + aSeed.y * 40.0);
        float sz = mix(16.0, 56.0, aSeed.z * aSeed.z);
        gl_PointSize = clamp(sz * uPx / max(1.2, -mv.z), 2.5, 42.0); }`,
    fragmentShader: `uniform float uAlpha; varying float vMix; varying float vTw;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.48) discard;
        float core = exp(-d * d * 54.0);
        float halo = exp(-d * d * 22.0);
        vec3 col = mix(vec3(1.0, 0.16, 0.62), vec3(1.0, 0.80, 0.94), core * 0.85 + vMix * 0.2);
        float a = (halo * 0.85 + core * 1.4) * uAlpha * vTw * smoothstep(0.45, 0.08, d);
        gl_FragColor = vec4(col * a * 1.35, 1.0);
      }`
  });
  const pts = new THREE.Points(geo, mat);
  return {
    points: pts,
    setPx(px) { mat.uniforms.uPx.value = px; },
    update(time, burst, alpha) {
      pts.visible = alpha > 0.005;
      if (!pts.visible) return;
      const spread = 1.0 - Math.exp(-burst * 3.4);
      for (let i = 0; i < N; i++) {
        const s1 = seeds[i * 3], s2 = seeds[i * 3 + 1], s3 = seeds[i * 3 + 2];
        const dx = Math.sin(time * (0.35 + 0.3 * s1) + s2 * 25) * 0.42;
        const dy = Math.cos(time * (0.28 + 0.25 * s2) + s3 * 25) * 0.35;
        const dz = Math.sin(time * (0.22 + 0.2 * s3) + s1 * 18) * 0.3;
        pos[i * 3] = base[i * 3] * (0.25 + 0.75 * spread) + dx;
        pos[i * 3 + 1] = ACT_CONST.BDAY_Y + (base[i * 3 + 1] - ACT_CONST.BDAY_Y) * (0.25 + 0.75 * spread) + dy;
        pos[i * 3 + 2] = base[i * 3 + 2] * spread + dz;
      }
      geo.attributes.position.needsUpdate = true;
      mat.uniforms.uAlpha.value = alpha;
      mat.uniforms.uBurst.value = burst;
    }
  };
}

/* ---------- 4 фото-воспоминания в мировых координатах (без текста внутри рамки) ---------- */
function makeCleanMemTex(img, maxAniso) {
  const W = 1024, H = 660;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#060a15'; g.fillRect(0, 0, W, H);
  if (img) {
    const sc = Math.max(W / img.width, H / img.height);
    g.drawImage(img, (W - img.width * sc) / 2, (H - img.height * sc) / 2, img.width * sc, img.height * sc);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createMemoryCardsOnPath({ anchors, items, colorHex, root, dir = 1 }, maxAniso) {
  const group = new THREE.Group();
  const CW = 3.15, CH = 2.02, CM = 0.52;
  const cardGeo = new THREE.PlaneGeometry(CW + CM * 2, CH + CM * 2);
  const cards = [];

  items.forEach((item, i) => {
    const anc = anchors[i];
    const tex = makeCleanMemTex(null, maxAniso);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex }, uAccent: { value: new THREE.Color(colorHex) },
        uSize: { value: new THREE.Vector2(CW, CH) },
        uHover: { value: 0 }, uActive: { value: 0 }, uAppear: { value: 0 },
        uTime: { value: 0 }, uPhase: { value: i * 1.9 + (dir > 0 ? 0 : 3.2) }
      },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uAccent; uniform vec2 uSize;
        uniform float uHover; uniform float uActive; uniform float uAppear; uniform float uTime; uniform float uPhase;
        varying vec2 vP;
        float sdMemory(vec2 p, vec2 b) {
          vec2 q = abs(p) / b;
          return (pow(pow(q.x, 3.0) + pow(q.y, 3.0), 1.0 / 3.0) - 1.0) * min(b.x, b.y);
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
          float d = sdMemory(vP, uSize * 0.5);
          float aa = fwidth(d) * 1.4;
          float inside = 1.0 - smoothstep(-0.04, 0.03 + aa, d);
          vec2 uv = clamp(vP / uSize + 0.5, 0.002, 0.998);
          float edgeBlur = smoothstep(-0.07, -0.005, d);
          vec3 sharp = texture2D(uMap, uv).rgb;
          vec3 soft = sampleBlurred(uv, 0.007 + 0.004 * edgeBlur);
          vec3 img = mix(sharp, soft, edgeBlur * 0.65) * (0.76 + 0.24 * uActive + 0.08 * uHover);
          float pulse = 0.90 + 0.10 * sin(uTime * 2.0 + uPhase);
          float lit = 0.42 + 0.58 * uActive + 0.35 * uHover;
          float border = 1.0 - smoothstep(0.0, 0.016 + aa, abs(d - 0.014));
          float glow = exp(-max(d, 0.0) * 9.5) * (1.0 - inside);
          vec3 col = img * inside
                   + mix(uAccent, vec3(1.0), 0.16) * border * (0.85 + 0.30 * lit) * pulse
                   + uAccent * glow * (0.22 + 0.34 * lit) * pulse;
          float alpha = max(inside * smoothstep(0.03, -0.02, d), max(border * 0.95, glow * (0.42 + 0.38 * lit)));
          gl_FragColor = vec4(col, alpha * uAppear);
        }`
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.userData.index = i;
    mesh.renderOrder = 10;
    const baseY = (dir > 0 ? ACT_CONST.GOLD_Y : ACT_CONST.GREEN_Y) + (i % 2 === 0 ? 0.34 : -0.26);
    const cardPos = new THREE.Vector3(anc.x, baseY, 0.90);
    const pivot = new THREE.Group();
    pivot.position.copy(cardPos);
    pivot.add(mesh);
    group.add(pivot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.20, 0.022, 10, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(1.45), transparent: true, opacity: 0 })
    );
    ring.position.copy(anc);
    ring.renderOrder = 3;
    group.add(ring);

    const tether = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([anc.clone(), cardPos]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(1.2), transparent: true, opacity: 0 })
    );
    tether.renderOrder = 3;
    group.add(tether);

    cards.push({ item, mesh, pivot, mat, ring, tether, baseY, hover: 0, active: 0, appear: 0 });
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { mat.uniforms.uMap.value.dispose(); mat.uniforms.uMap.value = makeCleanMemTex(im, maxAniso); };
    im.src = root + item.img;
  });

  return {
    group,
    pick(raycaster) {
      const hits = raycaster.intersectObjects(cards.filter((c) => c.appear > 0.45).map((c) => c.mesh), false);
      for (const h of hits) {
        const lp = h.object.worldToLocal(h.point.clone());
        if (Math.abs(lp.x) <= CW * 0.5 && Math.abs(lp.y) <= CH * 0.5) return h.object.userData.index;
      }
      return -1;
    },
    update(dt, time, { prog, vis, hovered, reduced }) {
      const kf = (r) => 1 - Math.exp(-dt * r);
      const s = prog * 3;
      group.visible = vis > 0.01;
      if (!group.visible) return;
      cards.forEach((c, i) => {
        c.pivot.position.y = c.baseY + (reduced ? 0 : Math.sin(time * 0.85 + i * 1.4) * 0.06);
        const d = i - s;
        c.pivot.rotation.y = THREE.MathUtils.clamp(-d * dir * 0.20, -0.26, 0.26);
        c.active += (Math.max(0, 1 - Math.abs(d) * 1.15) - c.active) * kf(9);
        c.hover += ((hovered === i ? 1 : 0) - c.hover) * kf(10);
        c.appear += (vis - c.appear) * kf(16);
        if (vis > 0.85 && c.appear > 0.85) c.appear = 1.0;
        c.mesh.scale.setScalar((0.78 + 0.22 * easeOut(clamp01(c.appear))) * (1 + 0.055 * c.active + 0.045 * c.hover));
        c.mesh.position.z = 0.28 * c.active;
        c.mat.uniforms.uTime.value = time;
        c.mat.uniforms.uActive.value = c.active;
        c.mat.uniforms.uHover.value = c.hover;
        c.mat.uniforms.uAppear.value = c.appear;
        c.ring.material.opacity = c.appear * 0.92;
        c.tether.material.opacity = c.appear * (0.35 + 0.45 * c.active);
        c.ring.scale.setScalar(1 + 0.22 * c.active + 0.06 * Math.sin(time * 2.8 + i));
      });
    }
  };
}
