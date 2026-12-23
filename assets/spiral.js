/* =====================================================================
   Пробная А. квест — единый 6-актный режиссёр 3D-сцены:
   Акт 1: Главный экран (гипноз крутится ТОЛЬКО от скролла, актёр, карты)
   Акт 2: Праздник (нить → малина → взрыв искр → искра-карточка)
   Акт 3: Спираль квестов (7 карточек на синей 3D-нити)
   Акт 4: Миры (жёлтая нить вправо → 4 фото-воспоминания)
   Акт 5: Миры (зелёная нить петлёй влево → 4 фото-воспоминания)
   Акт 6: Финал (4-цветная переплетённая петля + «Ваша история…»)
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  smooth, easeOut, buildCurveFrames, buildTubeFromFrames,
  createBirthdayRig, createMemoryRig, createFinaleRig, MEM_STEP_X
} from './scene-acts.js';

const zone = document.getElementById('cinema-zone');
const hero = document.querySelector('[data-testid="home-hero"]');
const bdaySec = document.getElementById('act-birthday');
const questSec = document.getElementById('quest-spiral');
const goldSec = document.getElementById('act-worlds-gold');
const greenSec = document.getElementById('act-worlds-green');
const finSec = document.getElementById('act-finale-stage');

if (zone && hero && bdaySec && questSec && goldSec && greenSec && finSec) init();

function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

function init() {
  const ROOT = document.body.getAttribute('data-root') || '';
  const canvas = zone.querySelector('.cinema-stage .qs-canvas');
  const actorEl = zone.querySelector('.hx-actor');
  const cardsEl = zone.querySelector('.hx-cards');
  const bdayCard = bdaySec.querySelector('.bday-card');
  const qsSticky = questSec.querySelector('.qs-sticky');
  const qsHit = questSec.querySelector('.qs-hit');
  const finUi = finSec.querySelector('.fin-ui');

  /* ---------- данные ---------- */
  const QUESTS = [
    { slug: 'fort-boyard', title: 'Форт Боярд', genre: 'Командное приключение', desc: 'Ключи, тайны и испытания. Легендарный форт ждёт вашу команду.', img: 'images/hd/quest-01-fort-boyard.jpg', accent: '#FFB82E' },
    { slug: 'hogwarts', title: 'Двери в Хогвартс', genre: 'Магическое приключение', desc: 'По ту сторону обычного мира. Ваша история волшебства начинается здесь.', img: 'images/hd/quest-02-hogwarts.jpg', accent: '#1EE698' },
    { slug: 'circus', title: 'Цирк ужасов', genre: 'Иммерсивный хоррор', desc: 'Представление 1926 года. Билет в один конец — или всё-таки нет?', img: 'images/hd/quest-03-circus.jpg', accent: '#FF2E4C' },
    { slug: 'bosporus', title: 'Золото Боспора', genre: 'Историческое приключение', desc: 'Сокровища древнего царства достанутся тем, кто раскроет его тайны.', img: 'images/hd/quest-04-bosporus.jpg', accent: '#FF922B' },
    { slug: 'sherlock', title: 'Тайны Шерлока Холмса', genre: 'Детективное расследование', desc: 'У каждой улики есть история. Соберите их в одно безупречное решение.', img: 'images/hd/quest-05-sherlock.jpg', accent: '#00F0FF' },
    { slug: 'alice', title: 'Алиса в стране чудес', genre: 'Сказочное путешествие', desc: 'Следуйте за любопытством. Здесь невозможное — только начало.', img: 'images/hd/quest-06-alice.jpg', accent: '#FF3B9A' },
    { slug: 'squid-game', title: 'Игра в кальмара', genre: 'Квест', desc: 'Новая история в каталоге — «Игра в кальмара». Подробности программы уточняются.', img: 'images/hd/quest-07-squid-game.jpg', accent: '#FF2E7E' }
  ];
  const NQ = QUESTS.length;

  const MEMORIES = [
    { img: 'images/hd/loc-01-mirror.jpg', title: 'Зеркальный лабиринт бесконечности', tag: 'Иллюзия пространства', desc: 'Десятки зеркальных коридоров, игра света и ощущение бесконечности вокруг — локация, из которой не хочется уходить без фото.', accent: '#FFB82E' },
    { img: 'images/hd/loc-02-portal.jpg', title: 'Портал в Страну чудес', tag: 'Сказочная локация', desc: 'Стоит шагнуть сквозь светящуюся арку — и привычный город остаётся далеко позади. Начинается мир чудес и неожиданных открытий.', accent: '#FFB82E' },
    { img: 'images/hd/loc-03-dino.jpg', title: 'Оживший динозавр T-Rex', tag: 'Вау-локация', desc: 'Реалистичный гигант из древнего мира, который впечатляет и детей, и взрослых. Одно из самых ярких воспоминаний парка.', accent: '#FFB82E' },
    { img: 'images/hd/loc-04-spider.jpg', title: 'Гигантский паук', tag: 'Фото-приключение', desc: 'Настоящая декорация для смелых команд: здесь легко поймать кадр с живыми эмоциями, улыбками и лёгкой дрожью.', accent: '#FFB82E' },
    { img: 'images/hd/loc-06-lounge.jpg', title: 'Арт-лаунж и грибы', tag: 'Атмосферный зал', desc: 'Мягкий свет, сказочные силуэты и уютное пространство, где можно перевести дух между приключениями и сделать кадр на память.', accent: '#1EE698' },
    { img: 'images/hd/loc-07-tea.jpg', title: 'Чаепитие в Зазеркалье', tag: 'Мир Алисы', desc: 'Стол, где всё немного не по правилам — отличное место для весёлых семейных фотографий и праздничного настроения.', accent: '#1EE698' },
    { img: 'images/hd/loc-08-ballpit.jpg', title: 'Розовый сухой бассейн', tag: 'Праздничная зона', desc: 'Море мягких шаров и чистая радость движения — любимая остановка для детей и яркий фон для праздничных снимков.', accent: '#1EE698' },
    { img: 'images/hd/loc-09-vortex.jpg', title: 'Вихревой тоннель', tag: 'Оптическая иллюзия', desc: 'Голова слегка кружится, а ноги сами делают шаг вперёд. Тот самый легендарный тоннель Magic Park в Сочи.', accent: '#1EE698' }
  ];

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = () => innerWidth < 960;
  const BG = new THREE.Color('#060a15');

  /* ---------- WebGL ---------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    zone.classList.add('qs-nogl');
    questSec.classList.add('qs-nogl');
    return;
  }
  zone.classList.add('qs-ready');
  questSec.classList.add('qs-ready');
  renderer.setClearColor(BG, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = BG;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);

  /* ---------- АКТ 1: гипнотический фон (движется ТОЛЬКО от скролла) ---------- */
  const hypnoMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uAspect: { value: 16 / 9 },
      uCenter: { value: new THREE.Vector2(0.555, 0.56) },
      uSpin: { value: 0 },
      uTravel: { value: 0 },
      uFade: { value: 1 },
      uBirth: { value: 0 },
      uBg: { value: BG }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      uniform float uAspect; uniform vec2 uCenter; uniform float uSpin; uniform float uTravel;
      uniform float uFade; uniform float uBirth; uniform vec3 uBg; varying vec2 vUv;
      void main() {
        if (uFade <= 0.001) { gl_FragColor = vec4(uBg, 1.0); return; }
        vec2 d = (vUv - uCenter) * vec2(uAspect, 1.0);
        float r = length(d);
        float ang = atan(d.y, d.x);
        float logR = log(max(r, 0.012));
        float arms = 8.0, twist = 3.4;
        float phase = ang * arms + logR * twist + uSpin * arms;
        float wave = sin(phase);
        float stripe = smoothstep(-0.28, 0.28, wave);
        float coreRib = smoothstep(0.55, 0.98, wave);
        float depth = 0.44 / (r + 0.085);
        float rings = 0.80 + 0.20 * sin(depth * 3.2 - uTravel * 5.0);
        vec3 blackBand = vec3(0.0018, 0.0036, 0.0085);
        vec3 tealMid = vec3(0.0, 0.145, 0.205);
        vec3 tealHi = vec3(0.0, 0.34, 0.43);
        vec3 bandCol = mix(blackBand, mix(tealMid, tealHi, coreRib * 0.85), stripe) * rings;
        float edge = exp(-pow(wave * 5.2, 2.0));
        bandCol += vec3(0.14, 0.86, 1.0) * edge * 0.085;
        float centerHole = smoothstep(0.015, 0.19, r);
        float midBoost = mix(0.68, 1.18, smoothstep(0.08, 0.34, r) * (1.0 - smoothstep(0.42, 0.95, r)));
        float vignette = 1.0 - smoothstep(0.38, 1.12, r) * 0.82;
        vec3 col = mix(blackBand, bandCol * midBoost, centerHole) * vignette;
        col += vec3(0.0, 0.24, 0.31) * exp(-r * 3.5) * 0.62;
        float coilWave = sin(ang * 2.0 + logR * 7.5 + uSpin * 5.5);
        float coil = pow(max(0.0, coilWave), 6.0) * smoothstep(0.015, 0.06, r) * (1.0 - smoothstep(0.14, 0.34, r));
        float coreGlow = exp(-r * 10.5);
        col += vec3(0.32, 0.98, 1.0) * (coil * 1.35 + coreGlow * 0.95) * uBirth;
        col = max(uBg * 0.6, col);
        gl_FragColor = vec4(mix(uBg, col, uFade), 1.0);
      }`
  });
  const hypnoQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hypnoMat);
  hypnoQuad.frustumCulled = false;
  hypnoQuad.renderOrder = -100;
  scene.add(hypnoQuad);

  /* ---------- звёздная пыль (общая атмосфера вне героя) ---------- */
  const DUST = isSmall() ? 800 : 1500;
  const dPos = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    const r = 1.5 + Math.pow(Math.random(), 0.7) * 14, a = Math.random() * Math.PI * 2;
    dPos[i * 3] = Math.sin(a) * r; dPos[i * 3 + 1] = (Math.random() - 0.5) * 26; dPos[i * 3 + 2] = Math.cos(a) * r - 4;
    dSeed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uAlpha: { value: 0 }, uTint: { value: new THREE.Color('#4aa8ff') } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; uniform float uPx; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime * 0.25 + aSeed * 30.0) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
        vA = (0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0))) * (1.0 - smoothstep(10.0, 28.0, -mv.z));
        gl_PointSize = clamp((6.0 + 10.0 * aSeed) * uPx / max(1.0, -mv.z) * 4.0, 1.5, 16.0); }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uTint; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(mix(uTint, vec3(0.75, 1.0, 1.0), vA * 0.5) * a * vA * 0.65 * uAlpha, 1.0); }`
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* ---------- АКТ 2: Birthday rig ---------- */
  const birthRig = createBirthdayRig(BG);
  scene.add(birthRig.group);

  /* ---------- АКТ 3: Синяя спираль квестов ---------- */
  const world = new THREE.Group();
  scene.add(world);
  const DA = 1.32, DH = 2.35, RT = 1.5, RC = 3.35, TUBE_R = 0.15;
  const CW = 2.6, CH = 1.625, CM = 0.42;
  const S_START = -2.2, S_END = NQ - 1 + 2.1;

  function qCenterAt(s) {
    if (s <= NQ - 1) {
      const a = s * DA;
      const r = RT * (0.18 + 0.82 * smooth(S_START, -0.35, s));
      return new THREE.Vector3(r * Math.sin(a), -s * DH, r * Math.cos(a));
    }
    // плавный выход нижней синей нити вправо навстречу жёлтому акту
    const e = s - (NQ - 1);
    const a0 = (NQ - 1) * DA;
    const p0 = new THREE.Vector3(RT * Math.sin(a0), -(NQ - 1) * DH, RT * Math.cos(a0));
    const sw = smooth(0, 2.1, e);
    return new THREE.Vector3(p0.x + e * 1.45 + sw * 2.4, p0.y - e * DH * (1.0 - 0.55 * sw), p0.z - sw * 0.8);
  }
  const qPts = [];
  const QSEG = 2000;
  for (let i = 0; i <= QSEG; i++) qPts.push(qCenterAt(S_START + (S_END - S_START) * i / QSEG));
  const qFrames = buildCurveFrames(qPts);
  const sToU = (s) => (s - S_START) / (S_END - S_START);
  const qIdxAt = (s) => THREE.MathUtils.clamp(Math.round(sToU(s) * QSEG), 0, QSEG);

  const FOG = `uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
    vec3 applyFog(vec3 c, float depth){ return mix(c, uBg, smoothstep(uFogNear, uFogFar, depth) * 0.92); }`;
  const QLEN = S_END - S_START;
  const qTubeMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 }, uReveal: { value: 1 }, uOpacity: { value: 1 },
      uStripes: { value: QLEN * 3.2 }, uBg: { value: BG }, uFogNear: { value: 9.5 }, uFogFar: { value: 22 }
    },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float uReveal; uniform float uOpacity; uniform float uStripes;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth; ${FOG}
      void main(){
        if (vUv.x > uReveal || uOpacity <= 0.005 || uReveal <= 0.001) discard;
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float k = vUv.x * uStripes + vUv.y * 2.0 - uTime * 0.55;
        float f = fract(k);
        float band = smoothstep(0.10, 0.16, f) * (1.0 - smoothstep(0.42, 0.48, f));
        // в самом низу (выход в акт 4) синий плавно переходит в жёлтый
        float goldMix = smoothstep(0.84, 0.98, vUv.x);
        vec3 hue = mix(vec3(0.0, 0.58, 0.72), vec3(1.0, 0.68, 0.12), goldMix);
        vec3 deep = vec3(0.003, 0.008, 0.02);
        vec3 base = mix(deep, hue * (0.35 + 0.65 * ndv), band);
        float edge = exp(-pow((f - 0.13) * 46.0, 2.0)) + exp(-pow((f - 0.45) * 46.0, 2.0));
        vec3 L = normalize(vec3(-0.4, 0.7, 0.6));
        float diff = 0.45 + 0.55 * max(dot(N, L), 0.0);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);
        float fres = pow(1.0 - ndv, 2.4);
        vec3 col = base * diff;
        col += mix(vec3(0.4, 1.0, 1.0), vec3(1.0, 0.88, 0.45), goldMix) * edge * 0.8;
        col += hue * fres * 0.7;
        col += vec3(0.85, 1.0, 1.0) * spec * 0.45;
        float p = fract(vUv.x * 2.6 - uTime * 0.09);
        col += mix(vec3(0.3, 1.0, 1.0), vec3(1.0, 0.85, 0.3), goldMix) * exp(-pow((p - 0.5) * 70.0, 2.0)) * 1.15;
        float head = exp(-(uReveal - vUv.x) * 240.0) * smoothstep(0.0, 0.05, uReveal) * step(uReveal, 0.99);
        col += vec3(0.75, 1.0, 1.0) * head * 2.2;
        gl_FragColor = vec4(applyFog(col, vDepth), uOpacity);
      }`
  });
  world.add(new THREE.Mesh(
    buildTubeFromFrames(qFrames, (u) => TUBE_R * (0.14 + 0.86 * smooth(S_START, -0.4, S_START + u * QLEN)), null, 24),
    qTubeMat
  ));

  const qWireMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uReveal: { value: 1 }, uOpacity: { value: 1 }, uBg: { value: BG }, uFogNear: { value: 9.5 }, uFogFar: { value: 22 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying float vDepth; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float uReveal; uniform float uOpacity; varying vec2 vUv; varying float vDepth; ${FOG}
      void main(){ if (vUv.x > uReveal - 0.002 || uOpacity <= 0.005) discard;
        float dash = 0.55 + 0.45 * sin(vUv.x * 860.0 - uTime * 6.0);
        vec3 c = mix(vec3(0.62, 0.99, 1.0), vec3(1.0, 0.82, 0.35), smoothstep(0.84, 0.98, vUv.x));
        float fade = 1.0 - smoothstep(uFogNear, uFogFar, vDepth) * 0.9;
        gl_FragColor = vec4(c * (0.22 + 0.4 * dash) * fade * uOpacity, 1.0); }`
  });
  [0, Math.PI].forEach((ph) => {
    const g = buildTubeFromFrames(qFrames, () => 0.011, (i, u, fr) => {
      const th = u * 2.4 * QLEN * Math.PI * 2 + ph;
      const rr = (TUBE_R + 0.085) * (0.2 + 0.8 * smooth(S_START, -0.4, S_START + u * QLEN));
      return fr.normals[i].clone().multiplyScalar(Math.cos(th) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(th) * rr));
    }, 6);
    world.add(new THREE.Mesh(g, qWireMat));
  });

  const QSPARKS = 80;
  const qsPos = new Float32Array(QSPARKS * 3), qsSeed = new Float32Array(QSPARKS);
  for (let i = 0; i < QSPARKS; i++) qsSeed[i] = Math.random();
  const qsGeo = new THREE.BufferGeometry();
  qsGeo.setAttribute('position', new THREE.BufferAttribute(qsPos, 3));
  qsGeo.setAttribute('aSeed', new THREE.BufferAttribute(qsSeed, 1));
  const qsMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uPx; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.5 + 0.5 * aSeed; gl_PointSize = clamp((24.0 + 28.0 * aSeed) * uPx / max(1.0, -mv.z), 2.0, 28.0); }`,
    fragmentShader: `uniform float uAlpha; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(0.6, 1.0, 1.0) * a * a * 1.65 * vA * uAlpha, 1.0); }`
  });
  world.add(new THREE.Points(qsGeo, qsMat));

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const qCardGeo = new THREE.PlaneGeometry(CW + CM * 2, CH + CM * 2);
  function makeQuestTex(q, i, img) {
    const W = 1024, H = 640, cv = document.createElement('canvas');
    cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#060a15'; g.fillRect(0, 0, W, H);
    if (img) { const s = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); }
    const gr = g.createLinearGradient(0, H * 0.35, 0, H);
    gr.addColorStop(0, 'rgba(6,10,21,0)'); gr.addColorStop(0.55, 'rgba(6,10,21,.62)'); gr.addColorStop(1, 'rgba(6,10,21,.94)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const font = '"Montserrat Variable", Montserrat, system-ui, sans-serif';
    g.fillStyle = q.accent; g.font = `800 30px ${font}`;
    g.fillText(String(i + 1).padStart(2, '0') + '  /  ' + String(NQ).padStart(2, '0'), 52, 74);
    g.font = `700 26px ${font}`; g.fillText(q.genre.toUpperCase(), 52, H - 128);
    g.fillStyle = '#f7faff'; g.font = `900 ${q.title.length > 16 ? 54 : 62}px ${font}`;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
    g.fillText(q.title.toUpperCase(), 50, H - 62);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso; return tex;
  }
  const qCards = [];
  QUESTS.forEach((q, i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uBg: { value: BG }, uFogNear: { value: 9.5 }, uFogFar: { value: 22 },
        uMap: { value: makeQuestTex(q, i, null) }, uAccent: { value: new THREE.Color(q.accent) },
        uSize: { value: new THREE.Vector2(CW, CH) }, uHover: { value: 0 }, uActive: { value: 0 },
        uAppear: { value: 0 }, uTime: { value: 0 }, uPhase: { value: i * 1.7 }
      },
      vertexShader: `varying vec2 vP; varying float vDepth;
        void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uAccent; uniform vec2 uSize; uniform float uHover;
        uniform float uActive; uniform float uAppear; uniform float uTime; uniform float uPhase;
        varying vec2 vP; varying float vDepth; ${FOG}
        float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
        void main(){
          float d = sdRound(vP, uSize * 0.5, 0.11);
          float aa = fwidth(d) * 1.2;
          float inside = 1.0 - smoothstep(-aa, aa, d);
          float pulse = 0.85 + 0.15 * sin(uTime * 2.2 + uPhase);
          float lit = 0.35 + 0.65 * uActive + 0.35 * uHover;
          float border = 1.0 - smoothstep(0.0, 0.014 + aa, abs(d + 0.008));
          float glow = exp(-max(d, 0.0) * 8.5) * (1.0 - inside);
          float inner = exp(d * 16.0) * inside;
          vec2 uv = vP / uSize + 0.5;
          vec3 img = gl_FrontFacing ? texture2D(uMap, uv).rgb : vec3(0.02, 0.035, 0.07);
          img *= (0.4 + 0.42 * uActive + 0.14 * uHover);
          vec3 col = img * inside + uAccent * inner * 0.45 * lit + uAccent * border * (1.25 + 0.9 * lit) * pulse + uAccent * glow * (0.35 + 0.75 * lit) * pulse;
          float alpha = max(inside, max(border, glow * (0.5 + 0.5 * lit)));
          gl_FragColor = vec4(applyFog(col, vDepth), alpha * uAppear);
        }`
    });
    const mesh = new THREE.Mesh(qCardGeo, mat); mesh.userData.index = i;
    const pivot = new THREE.Group(); pivot.add(mesh); world.add(pivot);
    const k = qIdxAt(i);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(TUBE_R + 0.11, 0.022, 10, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.6), transparent: true, opacity: 0 })
    );
    ring.position.copy(qFrames.centers[k]); ring.lookAt(qFrames.centers[k].clone().add(qFrames.tangents[k])); world.add(ring);
    const a = i * DA;
    const from = qFrames.centers[k].clone().add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(TUBE_R + 0.12));
    const to = new THREE.Vector3(Math.sin(a) * (RC - 0.05), -i * DH, Math.cos(a) * (RC - 0.05));
    const tether = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), new THREE.LineBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.3), transparent: true, opacity: 0 }));
    world.add(tether);
    qCards.push({ q, mesh, pivot, mat, ring, tether, hover: 0, active: 0, appear: 0 });
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      const draw = () => { mat.uniforms.uMap.value.dispose(); mat.uniforms.uMap.value = makeQuestTex(q, i, im); };
      (document.fonts && document.fonts.load) ? document.fonts.load('900 60px "Montserrat Variable"').then(draw, draw) : draw();
    };
    im.src = ROOT + q.img;
  });

  /* ---------- АКТЫ 4 И 5: Жёлтая (вправо) и Зелёная (влево) нити воспоминаний ---------- */
  const goldRig = createMemoryRig({
    dir: 1, items: MEMORIES.slice(0, 4), startNum: 0, totalNum: 8,
    colorHex: '#FFB82E', entryColorHex: '#00F0FF', exitColorHex: '#1EE698', root: ROOT
  }, BG, maxAniso);
  scene.add(goldRig.group);

  const greenRig = createMemoryRig({
    dir: -1, items: MEMORIES.slice(4, 8), startNum: 4, totalNum: 8,
    colorHex: '#1EE698', entryColorHex: '#FFB82E', exitColorHex: '#00F0FF', root: ROOT
  }, BG, maxAniso);
  scene.add(greenRig.group);

  /* ---------- АКТ 6: 4-цветная переплетённая петля финала ---------- */
  const finaleRig = createFinaleRig(BG);
  scene.add(finaleRig.group);

  /* ---------- Постобработка: неоновое свечение ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.68, 0.42, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const params = new URLSearchParams(location.search);
  if (params.has('nobloom')) bloom.enabled = false;

  /* ---------- UI: квесты ---------- */
  const qsUi = {
    num: questSec.querySelector('.qs-num strong'), title: questSec.querySelector('.qs-title'),
    genre: questSec.querySelector('.qs-genre'), desc: questSec.querySelector('.qs-desc'),
    enter: questSec.querySelector('.qs-enter'), book: questSec.querySelector('.qs-book'),
    info: questSec.querySelector('.qs-info'), dots: questSec.querySelector('.qs-dots'),
    prev: questSec.querySelector('.qs-prev'), next: questSec.querySelector('.qs-next')
  };
  const pageUrl = (p) => ROOT + p;
  QUESTS.forEach((q, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qs-dot'; b.style.setProperty('--c', q.accent);
    b.setAttribute('aria-label', q.title); b.addEventListener('click', () => goQuest(i));
    qsUi.dots.appendChild(b);
  });
  let shownQ = -1;
  function showQuestInfo(i) {
    if (i === shownQ) return; shownQ = i;
    const q = QUESTS[i];
    questSec.style.setProperty('--qs-accent', q.accent);
    qsUi.info.classList.remove('qs-swap'); void qsUi.info.offsetWidth; qsUi.info.classList.add('qs-swap');
    qsUi.num.textContent = String(i + 1).padStart(2, '0');
    qsUi.title.textContent = q.title; qsUi.genre.textContent = q.genre; qsUi.desc.textContent = q.desc;
    qsUi.enter.href = pageUrl('quests/' + q.slug + '/');
    qsUi.book.href = pageUrl('booking/?program=' + encodeURIComponent(q.title));
    Array.prototype.forEach.call(qsUi.dots.children, (d, k) => d.classList.toggle('is-active', k === i));
  }
  showQuestInfo(0);

  /* ---------- UI: воспоминания (Gold & Emerald) ---------- */
  function setupMemUi(sec, startNum, items, scrollFn) {
    const numEl = sec.querySelector('.mem-num strong');
    const tagEl = sec.querySelector('.mem-tag');
    const titleEl = sec.querySelector('.mem-title');
    const openBtn = sec.querySelector('.mem-open');
    const dotsEl = sec.querySelector('.mem-dots');
    const prevBtn = sec.querySelector('.mem-prev');
    const nextBtn = sec.querySelector('.mem-next');
    const capEl = sec.querySelector('.mem-caption');
    const hit = sec.querySelector('.mem-hit');
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mem-dot'; b.setAttribute('aria-label', it.title);
      b.addEventListener('click', () => scrollFn(i)); dotsEl.appendChild(b);
    });
    let shown = -1;
    const show = (i) => {
      if (i === shown) return; shown = i;
      const it = items[i];
      capEl.classList.remove('mem-swap'); void capEl.offsetWidth; capEl.classList.add('mem-swap');
      numEl.textContent = String(startNum + i + 1).padStart(2, '0');
      tagEl.textContent = it.tag; titleEl.textContent = it.title;
      Array.prototype.forEach.call(dotsEl.children, (d, k) => d.classList.toggle('is-active', k === i));
    };
    show(0);
    openBtn.addEventListener('click', () => openMemModal(startNum + Math.max(0, shown)));
    prevBtn.addEventListener('click', () => scrollFn(Math.max(0, shown - 1)));
    nextBtn.addEventListener('click', () => scrollFn(Math.min(items.length - 1, shown + 1)));
    sec.querySelector('.act-sticky').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); scrollFn(Math.min(items.length - 1, shown + 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); scrollFn(Math.max(0, shown - 1)); }
    });
    return { show, hit, getShown: () => Math.max(0, shown) };
  }

  /* ---------- Модальное окно воспоминаний (Gold / Emerald тема) ---------- */
  const modal = document.getElementById('mem-modal');
  const mImg = modal && modal.querySelector('.mem-modal-media img');
  const mNum = modal && modal.querySelector('.mem-modal-num');
  const mTag = modal && modal.querySelector('.mem-modal-tag');
  const mTitle = modal && modal.querySelector('.mem-modal-title');
  const mDesc = modal && modal.querySelector('.mem-modal-desc');
  const mCta = modal && modal.querySelector('.mem-modal-cta');
  let modalIdx = 0;
  function renderModal(i) {
    modalIdx = (i + MEMORIES.length) % MEMORIES.length;
    const it = MEMORIES[modalIdx];
    modal.style.setProperty('--mem-accent', it.accent);
    mImg.src = ROOT + it.img; mImg.alt = it.title;
    mNum.textContent = String(modalIdx + 1).padStart(2, '0') + ' / 08';
    mTag.textContent = it.tag; mTitle.textContent = it.title; mDesc.textContent = it.desc;
    mCta.href = pageUrl('booking/?program=' + encodeURIComponent(it.title));
  }
  function openMemModal(i) {
    if (!modal) return;
    renderModal(i);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector('.mem-modal-close').focus();
  }
  function closeMemModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }
  if (modal) {
    modal.querySelector('.mem-modal-close').addEventListener('click', closeMemModal);
    modal.querySelector('.mem-modal-backdrop').addEventListener('click', closeMemModal);
    modal.querySelector('.mem-modal-prev').addEventListener('click', () => renderModal(modalIdx - 1));
    modal.querySelector('.mem-modal-next').addEventListener('click', () => renderModal(modalIdx + 1));
    document.addEventListener('keydown', (e) => {
      if (modal.hidden) return;
      if (e.key === 'Escape') closeMemModal();
      if (e.key === 'ArrowLeft') renderModal(modalIdx - 1);
      if (e.key === 'ArrowRight') renderModal(modalIdx + 1);
    });
  }

  /* ---------- Клик по карточке Дня рождения ---------- */
  if (bdayCard) {
    bdayCard.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      const href = bdayCard.getAttribute('data-href');
      if (href) location.href = pageUrl(href);
    });
  }

  /* ---------- Прокрутка к элементам секций ---------- */
  const scrollToSecFrac = (sec, frac) => {
    const top = sec.getBoundingClientRect().top + scrollY;
    const span = Math.max(1, sec.offsetHeight - innerHeight);
    scrollTo({ top: top + frac * span + 2, behavior: reduced ? 'auto' : 'smooth' });
  };
  const goQuest = (i) => scrollToSecFrac(questSec, THREE.MathUtils.clamp(i, 0, NQ - 1) / (NQ - 1));
  const goGold = (i) => scrollToSecFrac(goldSec, THREE.MathUtils.clamp(i, 0, 3) / 3);
  const goGreen = (i) => scrollToSecFrac(greenSec, THREE.MathUtils.clamp(i, 0, 3) / 3);

  const goldUi = setupMemUi(goldSec, 0, MEMORIES.slice(0, 4), goGold);
  const greenUi = setupMemUi(greenSec, 4, MEMORIES.slice(4, 8), goGreen);

  qsUi.prev.addEventListener('click', () => goQuest(Math.max(0, Math.round(state.qs) - 1)));
  qsUi.next.addEventListener('click', () => goQuest(Math.min(NQ - 1, Math.round(state.qs) + 1)));
  qsSticky.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goQuest(Math.min(NQ - 1, Math.round(state.qs) + 1)); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goQuest(Math.max(0, Math.round(state.qs) - 1)); }
  });

  /* ---------- Указатель: hover / drag / click ---------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2(-9, -9), ptrSmooth = new THREE.Vector2();
  let drag = null;
  const setPtrFrom = (el, e) => {
    const r = el.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  function pickQuest() {
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(qCards.filter((c) => c.appear > 0.45).map((c) => c.mesh), false);
    for (const h of hits) {
      const lp = h.object.worldToLocal(h.point.clone());
      if (Math.abs(lp.x) <= CW / 2 && Math.abs(lp.y) <= CH / 2) return h.object.userData.index;
    }
    return -1;
  }

  function wireHit(el, sec, count, scrollFn, onClickActive, dir = 1) {
    el.addEventListener('pointermove', (e) => {
      setPtrFrom(el, e);
      if (drag && drag.el === el) {
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6) drag.moved = true;
        const per = (sec.offsetHeight - innerHeight) / (count - 1);
        scrollTo({ top: drag.scroll - (dx * dir) / (el.clientWidth * 0.32) * per, behavior: 'auto' });
      }
    });
    el.addEventListener('pointerleave', () => ptr.set(-9, -9));
    el.addEventListener('pointerdown', (e) => { setPtrFrom(el, e); drag = { el, x: e.clientX, scroll: scrollY, moved: false }; });
    el.addEventListener('pointerup', (e) => {
      if (!drag || drag.el !== el) return;
      const moved = drag.moved; drag = null;
      setPtrFrom(el, e);
      const cur = Math.round(THREE.MathUtils.clamp(-sec.getBoundingClientRect().top / Math.max(1, sec.offsetHeight - innerHeight), 0, 1) * (count - 1));
      if (moved) { scrollFn(cur); return; }
      onClickActive(cur);
    });
    el.addEventListener('pointercancel', () => { drag = null; });
  }

  wireHit(qsHit, questSec, NQ, goQuest, (cur) => {
    const i = pickQuest();
    if (i >= 0) { if (i === cur) location.href = pageUrl('quests/' + QUESTS[i].slug + '/'); else goQuest(i); }
    else goQuest((cur + 1) % NQ);
  }, 1);

  wireHit(goldUi.hit, goldSec, 4, goGold, (cur) => {
    ray.setFromCamera(ptr, camera);
    const i = goldRig.pick(ray);
    if (i >= 0) { if (i === cur) openMemModal(i); else goGold(i); }
    else goGold(Math.min(3, cur + 1));
  }, 1);

  wireHit(greenUi.hit, greenSec, 4, goGreen, (cur) => {
    ray.setFromCamera(ptr, camera);
    const i = greenRig.pick(ray);
    if (i >= 0) { if (i === cur) openMemModal(4 + i); else goGreen(i); }
    else goGreen(Math.min(3, cur + 1));
  }, -1);

  /* ---------- Прогресс всех 6 актов по прокрутке ---------- */
  const progOf = (sec) => {
    const r = sec.getBoundingClientRect();
    const vh = innerHeight;
    const span = Math.max(1, sec.offsetHeight - vh);
    return {
      p: THREE.MathUtils.clamp(-r.top / span, 0, 1),
      enter: THREE.MathUtils.clamp(1 - r.top / vh, 0, 1),
      exit: THREE.MathUtils.clamp(1 - r.bottom / vh, 0, 1),
      r
    };
  };

  function readScroll() {
    const hr = hero.getBoundingClientRect();
    const h = THREE.MathUtils.clamp(-hr.top / Math.max(1, hr.height), 0, 1);
    const b = progOf(bdaySec);
    const q = progOf(questSec);
    const g = progOf(goldSec);
    const e = progOf(greenSec);
    const f = progOf(finSec);
    return { h, b: b.p, bEnter: b.enter, bExit: b.exit, q: q.p, qEnter: q.enter, g: g.p, gEnter: g.enter, e: e.p, eEnter: e.enter, f: f.p, fEnter: f.enter };
  }

  /* ---------- Размер ---------- */
  let W = 0, H = 0, qCamDist = 7.6, memCamDist = 7.6, finCamDist = 8.4;
  let lastOx = 1e9, lastOy = 1e9;
  function setOffset(ox, oy) {
    if (Math.abs(ox - lastOx) > 0.25 || Math.abs(oy - lastOy) > 0.25) {
      lastOx = ox; lastOy = oy;
      camera.setViewOffset(W, H, ox, oy, W, H);
      camera.updateProjectionMatrix();
    }
  }
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const px = Math.min(devicePixelRatio || 1, isSmall() ? 1.5 : 1.75);
    renderer.setPixelRatio(px); renderer.setSize(W, H, false);
    composer.setPixelRatio(px); composer.setSize(W, H);
    bloom.resolution.set(W * px * 0.5, H * px * 0.5);
    camera.aspect = W / H;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    qCamDist = Math.max(7.6, (CW * 1.42 / 2) / (t * camera.aspect));
    memCamDist = Math.max(7.2, (3.15 * 1.65 / 2) / (t * camera.aspect));
    finCamDist = Math.max(7.6, (isSmall() ? 4.4 : 5.3) / (t * camera.aspect));
    hypnoMat.uniforms.uAspect.value = W / H;
    hypnoMat.uniforms.uCenter.value.set(isSmall() ? 0.50 : 0.555, isSmall() ? 0.65 : 0.56);
    const scalePx = H * px / 900;
    dustMat.uniforms.uPx.value = scalePx;
    qsMat.uniforms.uPx.value = scalePx;
    birthRig.setPx(scalePx);
    goldRig.setPx(scalePx);
    greenRig.setPx(scalePx);
    finaleRig.setPx(scalePx);
    lastOx = 1e9;
  }

  const state = { h: 0, b: 0, bEnter: 0, q: 0, qEnter: 0, g: 0, gEnter: 0, e: 0, eEnter: 0, f: 0, fEnter: 0, qs: 0 };
  addEventListener('resize', resize);
  resize();

  /* ---------- Отладочные прыжки ?h= ?b= ?qs= ?gold= ?green= ?finale= ---------- */
  const dbgKeys = ['h', 'b', 'qs', 'gold', 'green', 'finale'];
  const isDebug = dbgKeys.some((k) => params.has(k));
  if (isDebug) {
    requestAnimationFrame(() => {
      if (params.has('h')) scrollTo(0, THREE.MathUtils.clamp(parseFloat(params.get('h')), 0, 1) * hero.offsetHeight);
      else if (params.has('b')) scrollTo(0, bdaySec.getBoundingClientRect().top + scrollY + parseFloat(params.get('b')) * (bdaySec.offsetHeight - innerHeight));
      else if (params.has('qs')) scrollTo(0, questSec.getBoundingClientRect().top + scrollY + (parseFloat(params.get('qs')) / (NQ - 1)) * (questSec.offsetHeight - innerHeight) + 2);
      else if (params.has('gold')) scrollTo(0, goldSec.getBoundingClientRect().top + scrollY + (parseFloat(params.get('gold')) / 3) * (goldSec.offsetHeight - innerHeight) + 2);
      else if (params.has('green')) scrollTo(0, greenSec.getBoundingClientRect().top + scrollY + (parseFloat(params.get('green')) / 3) * (greenSec.offsetHeight - innerHeight) + 2);
      else if (params.has('finale')) scrollTo(0, finSec.getBoundingClientRect().top + scrollY + parseFloat(params.get('finale')) * (finSec.offsetHeight - innerHeight));
    });
  }

  /* ---------- Главный цикл ---------- */
  let visible = true, last = performance.now(), time = 0;
  new IntersectionObserver((en) => {
    visible = en[0].isIntersecting;
    if (visible) { last = performance.now(); requestAnimationFrame(frame); }
  }, { rootMargin: '200px 0px' }).observe(zone);

  const tmp = new THREE.Vector3();
  const damp = (cur, tgt, rate, dt) => isDebug ? tgt : cur + (tgt - cur) * (1 - Math.exp(-dt * rate));

  function frame(now) {
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += reduced ? dt * 0.25 : dt;

    const tg = readScroll();
    state.h = damp(state.h, tg.h, 6.5, dt);
    state.b = damp(state.b, tg.b, 6.0, dt);
    state.bEnter = damp(state.bEnter, tg.bEnter, 6.0, dt);
    state.q = damp(state.q, tg.q, drag && drag.el === qsHit ? 14 : 6.0, dt);
    state.qEnter = damp(state.qEnter, tg.qEnter, 6.0, dt);
    state.g = damp(state.g, tg.g, drag && drag.el === goldUi.hit ? 14 : 6.0, dt);
    state.gEnter = damp(state.gEnter, tg.gEnter, 6.0, dt);
    state.e = damp(state.e, tg.e, drag && drag.el === greenUi.hit ? 14 : 6.0, dt);
    state.eEnter = damp(state.eEnter, tg.eEnter, 6.0, dt);
    state.f = damp(state.f, tg.f, 6.0, dt);
    state.fEnter = damp(state.fEnter, tg.fEnter, 6.0, dt);
    state.qs = state.q * (NQ - 1);

    /* ---- АКТ 1: герой (актёр, карты, гипноз строго от скролла) ---- */
    if (actorEl) {
      const actorOp = 1.0 - smooth(0.02, 0.36, state.h);
      actorEl.style.opacity = actorOp.toFixed(3);
      actorEl.style.visibility = actorOp > 0.005 ? 'visible' : 'hidden';
      actorEl.style.setProperty('--hx-fade-scale', (1.0 - 0.06 * smooth(0.02, 0.38, state.h)).toFixed(4));
    }
    if (cardsEl) {
      const cardsOp = 1.0 - smooth(0.04, 0.40, state.h);
      cardsEl.style.opacity = cardsOp.toFixed(3);
      cardsEl.style.visibility = cardsOp > 0.005 ? 'visible' : 'hidden';
    }
    const hypnoFade = 1.0 - smooth(0.58, 0.98, state.h);
    hypnoMat.uniforms.uSpin.value = state.h * 1.9 + state.b * 0.45;
    hypnoMat.uniforms.uTravel.value = state.h * 1.6;
    hypnoMat.uniforms.uFade.value = hypnoFade;
    hypnoMat.uniforms.uBirth.value = smooth(0.16, 0.42, state.h) * (1.0 - smooth(0.75, 1.0, state.h));
    if (params.has('debug')) window.__hypnoState = { spin: hypnoMat.uniforms.uSpin.value, travel: hypnoMat.uniforms.uTravel.value, fade: hypnoFade, h: state.h, b: state.b };

    /* ---- АКТ 2: малина → взрыв искр → искра-карточка Праздника ---- */
    const bdayActAlpha = smooth(0.18, 0.36, state.h) * (1.0 - smooth(0.0, 0.45, state.qEnter));
    const bReveal = smooth(0.20, 0.98, state.h) + state.b * 0.08;
    const bColorMix = smooth(0.52, 0.96, state.h);
    const bBurst = smooth(0.02, 0.30, state.b);
    const bCoilOp = bdayActAlpha * (1.0 - smooth(0.05, 0.28, state.b));
    const bSparkAlpha = bdayActAlpha * smooth(0.0, 0.16, state.b);
    const bHeroT = THREE.MathUtils.clamp((state.b - 0.12) / 0.24, 0, 1);
    birthRig.update(time, { reveal: bReveal, colorMix: bColorMix, coilOpacity: bCoilOp, burst: bBurst, sparkAlpha: bSparkAlpha, heroT: bdayActAlpha > 0.01 ? bHeroT : 0 });

    if (bdayCard) {
      const cIn = smooth(0.24, 0.44, state.b);
      const cOut = smooth(0.84, 1.0, state.b) || 0;
      const cOp = cIn * (1.0 - Math.max(cOut, smooth(0.0, 0.38, state.qEnter)));
      const cSc = 0.08 + 0.92 * easeOut(cIn) + 0.04 * cOut;
      const cY = -cOut * 36;
      bdayCard.style.opacity = cOp.toFixed(3);
      bdayCard.style.transform = `translateY(${cY.toFixed(1)}px) scale(${cSc.toFixed(3)})`;
      bdayCard.style.pointerEvents = cOp > 0.55 ? 'auto' : 'none';
      bdayCard.classList.toggle('is-lit', cOp > 0.65);
    }

    /* ---- Видимость актов и переключение пространства камеры ---- */
    const qVis = smooth(0.08, 0.45, state.qEnter) * (1.0 - smooth(0.08, 0.52, state.gEnter));
    const gVis = smooth(0.08, 0.48, state.gEnter) * (1.0 - smooth(0.08, 0.52, state.eEnter));
    const eVis = smooth(0.08, 0.48, state.eEnter) * (1.0 - smooth(0.08, 0.52, state.fEnter));
    const fVis = smooth(0.08, 0.48, state.fEnter);

    /* ---- Выбор активного актёра камеры (в одном моменте доминирует один акт) ---- */
    ptrSmooth.lerp(ptr.x < -5 ? new THREE.Vector2() : ptr, 0.06);
    if (fVis > Math.max(qVis, gVis, eVis) && state.fEnter > 0.35) {
      // АКТ 6: Финал
      camera.position.set(ptrSmooth.x * 0.3, ptrSmooth.y * 0.2, finCamDist);
      camera.lookAt(0, 0.05, 0);
      setOffset(0, isSmall() ? H * 0.04 : 0);
      dustMat.uniforms.uTint.value.set('#80d4ff');
      dustMat.uniforms.uAlpha.value = 0.72 * fVis;
    } else if (eVis > Math.max(qVis, gVis) && state.eEnter > 0.35) {
      // АКТ 5: Зелёная нить влево
      const camX = -state.e * 3 * MEM_STEP_X;
      camera.position.set(camX + ptrSmooth.x * 0.25, 0.18 * Math.sin(state.e * 3.1) + ptrSmooth.y * 0.15, memCamDist);
      camera.lookAt(camX - 0.15, 0, 0);
      setOffset(0, isSmall() ? H * 0.05 : 0);
      dustMat.uniforms.uTint.value.set('#1EE698');
      dustMat.uniforms.uAlpha.value = 0.7 * eVis;
    } else if (gVis > qVis && state.gEnter > 0.35) {
      // АКТ 4: Жёлтая нить вправо
      const camX = state.g * 3 * MEM_STEP_X;
      camera.position.set(camX + ptrSmooth.x * 0.25, 0.18 * Math.sin(state.g * 3.1) + ptrSmooth.y * 0.15, memCamDist);
      camera.lookAt(camX + 0.15, 0, 0);
      setOffset(0, isSmall() ? H * 0.05 : 0);
      dustMat.uniforms.uTint.value.set('#FFB82E');
      dustMat.uniforms.uAlpha.value = 0.7 * gVis;
    } else if (state.qEnter > 0.35) {
      // АКТ 3: Синяя спираль квестов
      const s = state.qs;
      const camY = -s * DH + 0.2;
      camera.position.set(ptrSmooth.x * 0.35, camY + ptrSmooth.y * 0.2 + 0.25, RC + qCamDist);
      camera.lookAt(0, camY - 0.05, 0);
      setOffset(isSmall() ? 0 : -W * 0.10, isSmall() ? H * 0.09 : 0);
      dustMat.uniforms.uTint.value.set('#28a8ff');
      dustMat.uniforms.uAlpha.value = 0.85 * qVis;
    } else {
      // АКТЫ 1–2: Герой и Праздник (закреплены строго в глазу гипноза uCenter)
      camera.position.set(0, 0, 8.2);
      camera.lookAt(0, 0, 0);
      setOffset(isSmall() ? 0 : -W * 0.055, isSmall() ? H * 0.15 : H * 0.06);
      dustMat.uniforms.uTint.value.set('#ff3b9a');
      dustMat.uniforms.uAlpha.value = (1.0 - hypnoFade) * 0.55;
    }
    dustMat.uniforms.uTime.value = time;
    dust.rotation.y = time * 0.01;

    /* ---- Обновление АКТА 3 (синяя спираль квестов) ---- */
    world.visible = qVis > 0.01;
    if (world.visible) {
      const s = state.qs;
      const revealS = state.qEnter < 0.99 ? THREE.MathUtils.lerp(S_START, 0.9, state.qEnter) : Math.max(0.9, s + 2.0);
      const uRev = THREE.MathUtils.clamp(sToU(revealS), 0, 1);
      world.rotation.y = -s * DA + (reduced ? 0 : Math.sin(time * 0.35) * 0.025);
      qTubeMat.uniforms.uTime.value = time; qTubeMat.uniforms.uReveal.value = uRev; qTubeMat.uniforms.uOpacity.value = qVis;
      qWireMat.uniforms.uTime.value = time; qWireMat.uniforms.uReveal.value = uRev; qWireMat.uniforms.uOpacity.value = qVis;
      qsMat.uniforms.uAlpha.value = qVis;
      for (let i = 0; i < QSPARKS; i++) {
        const ss = S_START + 0.3 + ((qsSeed[i] + time * (0.012 + 0.01 * qsSeed[i])) % 1) * Math.max(0.2, revealS - S_START - 0.3);
        const id = qIdxAt(ss), th = qsSeed[i] * 40 + time * 2;
        tmp.copy(qFrames.centers[id]).addScaledVector(qFrames.normals[id], Math.cos(th) * (TUBE_R + 0.06)).addScaledVector(qFrames.binormals[id], Math.sin(th) * (TUBE_R + 0.06));
        qsPos[i * 3] = tmp.x; qsPos[i * 3 + 1] = tmp.y; qsPos[i * 3 + 2] = tmp.z;
      }
      qsGeo.attributes.position.needsUpdate = true;

      const hovQ = (ptr.x < -5 || drag || state.qEnter < 0.85 || state.gEnter > 0.3) ? -1 : pickQuest();
      qsHit.style.cursor = hovQ >= 0 ? 'pointer' : (drag && drag.el === qsHit && drag.moved ? 'grabbing' : 'grab');
      const kf = (r) => 1 - Math.exp(-dt * r);
      qCards.forEach((c, i) => {
        const a = i * DA, w = a + world.rotation.y;
        const bob = reduced ? 0 : Math.sin(time * 0.9 + i * 1.3) * 0.05;
        c.pivot.position.set(Math.sin(a) * RC, -i * DH + bob, Math.cos(a) * RC);
        c.pivot.rotation.set(0, a - 0.5 * wrapAngle(w), 0);
        const act = Math.max(0, 1 - Math.abs(s - i) * 1.4);
        c.active += (act - c.active) * kf(9);
        c.hover += ((hovQ === i ? 1 : 0) - c.hover) * kf(10);
        const app = smooth(i - 0.55, i + 0.25, revealS) * qVis;
        c.appear += (app - c.appear) * kf(6);
        c.mesh.scale.setScalar((0.6 + 0.4 * easeOut(c.appear)) * (1 + 0.05 * c.hover + 0.06 * c.active));
        c.mesh.position.z = 0.25 * c.active;
        const u = c.mat.uniforms; u.uTime.value = time; u.uHover.value = c.hover; u.uActive.value = c.active; u.uAppear.value = c.appear;
        c.ring.material.opacity = c.appear; c.tether.material.opacity = c.appear * (0.35 + 0.5 * c.active);
        c.ring.scale.setScalar(1 + 0.25 * c.active + 0.08 * Math.sin(time * 3 + i));
      });
      qCards.forEach((c) => { c.pivot.getWorldPosition(tmp); c.mesh.renderOrder = 10 + tmp.z; });
      if (state.qEnter > 0.65) showQuestInfo(THREE.MathUtils.clamp(Math.round(s), 0, NQ - 1));
    }
    questSec.classList.toggle('qs-live', state.qEnter > 0.72 && state.gEnter < 0.35);

    /* ---- Обновление АКТОВ 4–5 (Gold & Emerald) ---- */
    let hovG = -1, hovE = -1;
    if (gVis > 0.4 && state.gEnter > 0.5 && state.eEnter < 0.35 && ptr.x > -5 && !drag) {
      ray.setFromCamera(ptr, camera); hovG = goldRig.pick(ray);
      goldUi.hit.style.cursor = hovG >= 0 ? 'pointer' : 'grab';
    }
    if (eVis > 0.4 && state.eEnter > 0.5 && state.fEnter < 0.35 && ptr.x > -5 && !drag) {
      ray.setFromCamera(ptr, camera); hovE = greenRig.pick(ray);
      greenUi.hit.style.cursor = hovE >= 0 ? 'pointer' : 'grab';
    }
    goldRig.update(dt, time, { prog: state.g, enter: smooth(0.08, 0.5, state.gEnter), exit: smooth(0.08, 0.52, state.eEnter), hovered: hovG, reduced });
    goldSec.classList.toggle('mem-live', state.gEnter > 0.65 && state.eEnter < 0.35);
    if (gVis > 0.2) goldUi.show(THREE.MathUtils.clamp(Math.round(state.g * 3), 0, 3));

    greenRig.update(dt, time, { prog: state.e, enter: smooth(0.08, 0.5, state.eEnter), exit: smooth(0.08, 0.52, state.fEnter), hovered: hovE, reduced });
    greenSec.classList.toggle('mem-live', state.eEnter > 0.65 && state.fEnter < 0.35);
    if (eVis > 0.2) greenUi.show(THREE.MathUtils.clamp(Math.round(state.e * 3), 0, 3));

    /* ---- Обновление АКТА 6 (4-цветная петля финала) ---- */
    const finRev = smooth(0.06, 0.85, state.fEnter * 0.45 + state.f * 0.65);
    finaleRig.update(time, { alpha: fVis, reveal: finRev, reduced });
    if (finUi) {
      const fOp = smooth(0.32, 0.85, state.fEnter * 0.55 + state.f * 0.6);
      finUi.style.opacity = fOp.toFixed(3);
      finUi.style.transform = `translateY(${((1 - fOp) * 26).toFixed(1)}px) scale(${(0.92 + 0.08 * fOp).toFixed(3)})`;
    }

    composer.render(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
