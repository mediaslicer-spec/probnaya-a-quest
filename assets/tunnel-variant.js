/* =====================================================================
   Пробная А. квест — ЕДИНЫЙ НЕПРЕРЫВНЫЙ 6-АКТНЫЙ РЕЖИССЁР 3D-СЦЕНЫ
   Нить НЕ прерывается от центра гипноза до 4-цветного финала.
   Камера непрерывно сопровождает нить без телепортов.
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  smooth, easeOut, easeInOut, ACT_CONST,
  createMasterPath, buildTubeFromFrames, makeMasterTubeMat, makeMasterWireMat,
  buildFinaleBraid, createBirthdaySparks, createMemoryCardsOnPath
} from './scene-acts.js';

const zone = document.getElementById('cinema-zone');
const hero = document.querySelector('[data-testid="home-hero"]');
const bdaySec = document.getElementById('act-birthday');
const questSec = document.getElementById('quest-spiral');
const goldSec = document.getElementById('act-worlds-gold');
const greenSec = document.getElementById('act-worlds-green');
const finSec = document.getElementById('act-finale-stage');

if (zone && hero && bdaySec && questSec && goldSec && greenSec && finSec) init();

function init() {
  const ROOT = document.body.getAttribute('data-root') || '';
  const canvas = zone.querySelector('.cinema-stage .qs-canvas');
  const actorEl = zone.querySelector('.hx-actor');
  const bridgeImg = actorEl ? actorEl.querySelector('img') : null;
  let tvCx = 0.60, tvCy = 0.48;
  function syncTunnelCenter() {
    if (!bridgeImg) return;
    const br = bridgeImg.getBoundingClientRect();
    if (br.width > 50 && W > 0 && H > 0) {
      tvCx = THREE.MathUtils.clamp((br.left + br.width * 0.498) / W, 0.15, 0.85);
      tvCy = THREE.MathUtils.clamp(1.0 - (br.top + br.height * 0.445) / H, 0.15, 0.85);
      hypnoMat.uniforms.uCenter.value.set(tvCx, tvCy);
    }
  }
  if (bridgeImg) bridgeImg.addEventListener('load', syncTunnelCenter);
  const atmoEl = zone.querySelector('.hx-atmo');
  const cardsEl = zone.querySelector('.hx-cards');
  const bdayCard = bdaySec.querySelector('.bday-card');
  const qsSticky = questSec.querySelector('.qs-sticky');
  const qsHit = questSec.querySelector('.qs-hit');
  const finUi = finSec.querySelector('.fin-ui');

  const QUESTS = [
    { slug: 'fort-boyard', title: 'Форт Боярд', genre: 'Командное приключение', desc: 'Ключи, тайны и испытания. Легендарный форт ждёт вашу команду.', img: 'images/hd/quest-01-fort-boyard.jpg', accent: '#FFB82E' },
    { slug: 'hogwarts', title: 'Двери в Хогвартс', genre: 'Магическое приключение', desc: 'По ту сторону обычного мира. Ваша история волшебства начинается здесь.', img: 'images/hd/quest-02-hogwarts.jpg', accent: '#1EE698' },
    { slug: 'circus', title: 'Цирк ужасов', genre: 'Иммерсивный хоррор', desc: 'Представление 1926 года. Билет в один конец — или всё-таки нет?', img: 'images/hd/quest-03-circus.jpg', accent: '#FF2E4C' },
    { slug: 'bosporus', title: 'Золото Боспора', genre: 'Историческое приключение', desc: 'Сокровища древнего царства достанутся тем, кто раскроет его тайны.', img: 'images/hd/quest-04-bosporus.jpg', accent: '#FF922B' },
    { slug: 'sherlock', title: 'Тайны Шерлока Холмса', genre: 'Детективное расследование', desc: 'У каждой улики есть история. Соберите их в одно безупречное решение.', img: 'images/hd/quest-05-sherlock.jpg', accent: '#00F0FF' },
    { slug: 'alice', title: 'Алиса в стране чудес', genre: 'Сказочное путешествие', desc: 'Следуйте за любопытством. Здесь невозможное — только начало.', img: 'images/hd/quest-06-alice.jpg', accent: '#FF3B9A' },
    { slug: 'squid-game', title: 'Игра в кальмара', genre: 'Квест', desc: 'Новая история в каталоге — «Игра в кальмара». Подробности программы уточняются.', img: 'images/hd/quest-07-squid-game.jpg', accent: '#FF2E7E' }
  ];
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

  const { BDAY_Y, Q_Y0, Q_DA, Q_DH, Q_RC, Q_COUNT: NQ, GOLD_Y, GREEN_Y, MEM_X0, MEM_STEP_X, FIN_Y, TUBE_R } = ACT_CONST;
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
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  /* ---------- АКТ 1: чёткая неоновая воронка в стиле мастер-нити (крутится ТОЛЬКО от скролла) ---------- */
  const hypnoMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      uAspect: { value: 16 / 9 }, uCenter: { value: new THREE.Vector2(0.56, 0.54) },
      uSpin: { value: 0 }, uTravel: { value: 0 }, uFade: { value: 1 }, uBirth: { value: 0 }, uBg: { value: BG }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      uniform float uAspect; uniform vec2 uCenter; uniform float uSpin; uniform float uTravel;
      uniform float uFade; uniform float uBirth; uniform vec3 uBg; varying vec2 vUv;
      void main() {
        if (uFade <= 0.001) { gl_FragColor = vec4(uBg, 1.0); return; }
        vec2 d = (vUv - uCenter) * vec2(uAspect, 1.0);
        float r = length(d), ang = atan(d.y, d.x), logR = log(max(r, 0.012));

        // 6 чётких глянцевых спиральных лент, повторяющих дизайн мастер-трубы
        float arms = 6.0, twist = 3.2;
        float k = (ang * arms + logR * twist + uSpin * arms) / 6.2831853;
        float f = fract(k);
        float band = smoothstep(0.08, 0.12, f) * (1.0 - smoothstep(0.38, 0.42, f));

        // чёткие неоновые кромки вдоль каждой ленты + тонкие обвивающие нити-филаменты
        float edge = exp(-pow((f - 0.10) * 52.0, 2.0)) + exp(-pow((f - 0.40) * 52.0, 2.0));
        float wire = exp(-pow((fract(k * 2.0 + 0.25) - 0.5) * 44.0, 2.0));

        // перспективные глубинные кольца (двигаются только от uTravel при скролле)
        float depth = 0.48 / (r + 0.075);
        float rings = 0.84 + 0.16 * smoothstep(-0.3, 0.6, sin(depth * 3.8 - uTravel * 5.2));
        float spec = pow(max(0.0, sin((f - 0.25) * 10.0)), 6.0) * band;

        vec3 baseDark = vec3(0.0012, 0.0024, 0.0065);
        vec3 cobalt = vec3(0.0, 0.18, 0.36);
        vec3 cyanBand = vec3(0.0, 0.66, 0.94);
        vec3 pinCyan = vec3(0.32, 0.96, 1.0);

        float gradR = smoothstep(0.05, 0.55, r);
        vec3 ribbonCol = mix(cyanBand, cobalt, gradR * 0.55) * rings + pinCyan * spec * 0.18;
        vec3 col = mix(baseDark, ribbonCol, band);
        col += pinCyan * edge * 0.52 * rings;
        col += vec3(0.18, 0.88, 1.0) * wire * 0.22 * rings;

        // мягкий тёмный карман за актёром в покое, сжимается в яркое ядро при закрутке и выходе нити
        float centerHole = smoothstep(0.03, mix(0.24, 0.08, uBirth), r);
        float vignette = 1.0 - smoothstep(0.36, 1.08, r) * 0.86;
        col = mix(baseDark, col, centerHole) * vignette;

        // чистый глаз воронки, из которого по часовой стрелке вытекает тонкая 3D-нить
        float eye = exp(-r * mix(6.8, 10.5, uBirth)) * mix(0.30, 0.65, uBirth);
        col += vec3(0.0, 0.48, 0.66) * eye;

        float coilWave = sin(ang * 2.0 + logR * 7.8 + uSpin * 5.8);
        float coil = pow(max(0.0, coilWave), 6.0) * smoothstep(0.012, 0.055, r) * (1.0 - smoothstep(0.14, 0.36, r));
        col += pinCyan * (coil * 1.25 + exp(-r * 12.0) * 0.90) * uBirth;

        // контролируемая яркость в покое — без засвеченного тумана под заголовком
        col = min(col, vec3(0.88 + 0.35 * uBirth));
        gl_FragColor = vec4(mix(uBg, max(uBg, col), uFade), 1.0);
      }`
  });
  const hypnoQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hypnoMat);
  hypnoQuad.frustumCulled = false; hypnoQuad.renderOrder = -100;
  scene.add(hypnoQuad);

  /* ---------- Звёздная пыль (следует за камерой) ---------- */
  const DUST = isSmall() ? 700 : 1200;
  const dPos = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dPos[i * 3] = (Math.random() - 0.5) * 28;
    dPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
    dPos[i * 3 + 2] = (Math.random() - 0.5) * 26 - 2;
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
        vA = (0.22 + 0.72 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0))) * (1.0 - smoothstep(20.0, 44.0, -mv.z));
        gl_PointSize = clamp((6.0 + 10.0 * aSeed) * uPx / max(1.0, -mv.z) * 3.8, 1.5, 14.0); }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uTint; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.48) discard;
        float a = smoothstep(0.46, 0.06, d);
        gl_FragColor = vec4(mix(uTint, vec3(0.85, 0.96, 1.0), vA * 0.45) * a * vA * 0.62 * uAlpha, 1.0); }`
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* ---------- ЕДИНАЯ НЕПРЕРЫВНАЯ МАСТЕР-ТРУБА ---------- */
  const mp = createMasterPath();
  const { frames, u } = mp;
  const masterTubeMat = makeMasterTubeMat(mp, BG);
  const masterTube = new THREE.Mesh(
    buildTubeFromFrames(frames, (uu) => TUBE_R * (0.055 + 0.945 * smooth(0.0, u.birthEnd * 0.95, uu)) * (1.0 - 0.65 * smooth(u.braidStart, u.braidFull, uu)), null, 22),
    masterTubeMat
  );
  masterTube.renderOrder = 1;
  scene.add(masterTube);

  const masterWireMat = makeMasterWireMat(mp, BG);
  [0, Math.PI].forEach((ph) => {
    const g = buildTubeFromFrames(frames, () => 0.011, (i, uu, _ul, fr) => {
      const th = uu * Math.PI * 2 * (mp.totalLen * 0.95) + ph;
      const rr = (TUBE_R + 0.085) * (0.06 + 0.94 * smooth(0.0, u.birthEnd * 0.95, uu)) * (1.0 - 0.6 * smooth(u.braidStart, u.braidFull, uu));
      return fr.normals[i].clone().multiplyScalar(Math.cos(th) * rr).add(fr.binormals[i].clone().multiplyScalar(Math.sin(th) * rr));
    }, 6);
    const wm = new THREE.Mesh(g, masterWireMat);
    wm.renderOrder = 2;
    scene.add(wm);
  });

  // 140 круглых искр, бегущих вдоль всей единой мастер-нити
  const MSP = 140;
  const mspPos = new Float32Array(MSP * 3), mspCol = new Float32Array(MSP * 3), mspSeed = new Float32Array(MSP);
  const cCyan = new THREE.Color('#42f4ff'), cMag = new THREE.Color('#ff3b9a'), cGold = new THREE.Color('#ffb82e'), cGreen = new THREE.Color('#1ee698');
  for (let i = 0; i < MSP; i++) mspSeed[i] = Math.random();
  const mspGeo = new THREE.BufferGeometry();
  mspGeo.setAttribute('position', new THREE.BufferAttribute(mspPos, 3));
  mspGeo.setAttribute('color', new THREE.BufferAttribute(mspCol, 3));
  mspGeo.setAttribute('aSeed', new THREE.BufferAttribute(mspSeed, 1));
  const mspMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uPx: { value: 1 }, uAlpha: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.55 + 0.45 * aSeed; gl_PointSize = clamp((18.0 + 26.0 * aSeed) * uPx / max(1.0, -mv.z), 2.0, 26.0); }`,
    fragmentShader: `uniform float uAlpha; varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.48) discard;
        float a = smoothstep(0.46, 0.04, d);
        gl_FragColor = vec4(mix(vC, vec3(1.0), 0.35) * a * a * 1.65 * vA * uAlpha, 1.0); }`
  });
  const mspPoints = new THREE.Points(mspGeo, mspMat);
  mspPoints.renderOrder = 3;
  scene.add(mspPoints);

  // Малиновые фоновые искры вокруг карточки Праздника
  const bdaySparks = createBirthdaySparks();
  bdaySparks.points.renderOrder = 4;
  scene.add(bdaySparks.points);

  // 4-цветная переплетённая петля финала (вырастает прямо из хвоста мастер-кривой!)
  const finaleBraid = buildFinaleBraid(mp, BG);
  finaleBraid.group.traverse((o) => { if (o.isMesh) o.renderOrder = 5; });
  scene.add(finaleBraid.group);

  /* ---------- АКТ 3: 7 карточек квестов вдоль 360° участка спирали ---------- */
  const CW = 2.6, CH = 1.625, CM = 0.42;
  const qCardGeo = new THREE.PlaneGeometry(CW + CM * 2, CH + CM * 2);
  function makeQuestTex(q, i, img) {
    const W = 1024, H = 640, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.fillStyle = '#060a15'; g.fillRect(0, 0, W, H);
    if (img) { const s = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); }
    const gr = g.createLinearGradient(0, H * 0.48, 0, H);
    gr.addColorStop(0, 'rgba(6,10,21,0)'); gr.addColorStop(0.72, 'rgba(6,10,21,.42)'); gr.addColorStop(1, 'rgba(6,10,21,.80)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = q.accent; g.font = 'italic 700 28px "Exo 2", sans-serif';
    g.fillText(String(i + 1).padStart(2, '0') + '  /  ' + String(NQ).padStart(2, '0'), 52, 74);
    g.fillText(q.genre.toUpperCase(), 52, H - 128);
    g.fillStyle = '#f7faff'; g.font = `italic 800 ${q.title.length > 16 ? 52 : 60}px "Tektur", sans-serif`;
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 18;
    g.fillText(q.title.toUpperCase(), 50, H - 62);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso; return tex;
  }

  const qGroup = new THREE.Group();
  scene.add(qGroup);
  const qCards = [];
  QUESTS.forEach((q, i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: makeQuestTex(q, i, null) }, uAccent: { value: new THREE.Color(q.accent) },
        uSize: { value: new THREE.Vector2(CW, CH) }, uHover: { value: 0 }, uActive: { value: 0 },
        uAppear: { value: 0 }, uTime: { value: 0 }, uPhase: { value: i * 1.7 }
      },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uAccent; uniform vec2 uSize; uniform float uHover;
        uniform float uActive; uniform float uAppear; uniform float uTime; uniform float uPhase; varying vec2 vP;
        float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
        void main(){
          float d = sdRound(vP, uSize * 0.5, 0.11);
          float aa = fwidth(d) * 1.2;
          float inside = 1.0 - smoothstep(-aa, aa, d);
          float pulse = 0.90 + 0.10 * sin(uTime * 2.2 + uPhase);
          float lit = 0.35 + 0.65 * uActive + 0.35 * uHover;
          float border = 1.0 - smoothstep(0.0, 0.015 + aa, abs(d - 0.010));
          float glow = exp(-max(d, 0.0) * 10.5) * (1.0 - inside);
          vec2 uv = vP / uSize + 0.5;
          vec3 img = gl_FrontFacing ? texture2D(uMap, uv).rgb : vec3(0.02, 0.035, 0.07);
          img *= (0.68 + 0.32 * uActive + 0.08 * uHover);
          vec3 col = img * inside
                   + uAccent * border * (0.88 + 0.32 * lit) * pulse
                   + uAccent * glow * (0.24 + 0.36 * lit) * pulse;
          gl_FragColor = vec4(col, max(inside, max(border, glow * (0.45 + 0.45 * lit))) * uAppear);
        }`
    });
    const mesh = new THREE.Mesh(qCardGeo, mat); mesh.userData.index = i; mesh.renderOrder = 10;
    const a = i * Q_DA;
    const anc = mp.qAnchors[i];
    const cardPos = new THREE.Vector3(Q_RC * Math.sin(a), anc.y, Q_RC * Math.cos(a));
    const pivot = new THREE.Group(); pivot.position.copy(cardPos); pivot.rotation.y = a; pivot.add(mesh); qGroup.add(pivot);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(TUBE_R + 0.10, 0.022, 10, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.55), transparent: true, opacity: 0 })
    );
    ring.position.copy(anc);
    const kIdx = Math.round(u.quests[i] * frames.seg);
    ring.lookAt(anc.clone().add(frames.tangents[kIdx]));
    ring.renderOrder = 3;
    qGroup.add(ring);

    const tether = new THREE.Line(new THREE.BufferGeometry().setFromPoints([anc.clone(), cardPos]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.25), transparent: true, opacity: 0 }));
    tether.renderOrder = 3;
    qGroup.add(tether);

    qCards.push({ q, mesh, pivot, mat, ring, tether, baseY: anc.y, a, hover: 0, active: 0, appear: 0 });
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      const draw = () => { mat.uniforms.uMap.value.dispose(); mat.uniforms.uMap.value = makeQuestTex(q, i, im); };
      if (document.fonts && document.fonts.load) {
        Promise.all([document.fonts.load('italic 800 58px "Tektur"'), document.fonts.load('italic 700 28px "Exo 2"')]).then(draw, draw);
      } else draw();
    };
    im.src = ROOT + q.img;
  });

  /* ---------- АКТЫ 4 И 5: 4+4 фото-воспоминания в тех же мировых координатах ---------- */
  const goldCards = createMemoryCardsOnPath({ anchors: mp.goldAnchors, items: MEMORIES.slice(0, 4), colorHex: '#FFB82E', root: ROOT, dir: 1 }, maxAniso);
  scene.add(goldCards.group);
  const greenCards = createMemoryCardsOnPath({ anchors: mp.greenAnchors, items: MEMORIES.slice(4, 8), colorHex: '#1EE698', root: ROOT, dir: -1 }, maxAniso);
  scene.add(greenCards.group);

  /* ---------- Постобработка (WebGL2 MSAA + контрастный плотный bloom) ---------- */
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: renderer.capabilities.isWebGL2 ? 4 : 0
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.44, 0.26, 0.84);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const params = new URLSearchParams(location.search);
  if (params.has('nobloom')) bloom.enabled = false;

  /* ---------- UI ---------- */
  const pageUrl = (p) => ROOT + p;
  const qsUi = {
    num: questSec.querySelector('.qs-num strong'), title: questSec.querySelector('.qs-title'),
    genre: questSec.querySelector('.qs-genre'), desc: questSec.querySelector('.qs-desc'),
    enter: questSec.querySelector('.qs-enter'), book: questSec.querySelector('.qs-book'),
    info: questSec.querySelector('.qs-info'), dots: questSec.querySelector('.qs-dots'),
    prev: questSec.querySelector('.qs-prev'), next: questSec.querySelector('.qs-next')
  };
  QUESTS.forEach((q, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qs-dot'; b.style.setProperty('--c', q.accent);
    b.setAttribute('aria-label', q.title); b.addEventListener('click', () => goQuest(i)); qsUi.dots.appendChild(b);
  });
  let shownQ = -1;
  function showQuestInfo(i) {
    if (i === shownQ) return; shownQ = i;
    const q = QUESTS[i]; questSec.style.setProperty('--qs-accent', q.accent);
    qsUi.info.classList.remove('qs-swap'); void qsUi.info.offsetWidth; qsUi.info.classList.add('qs-swap');
    qsUi.num.textContent = String(i + 1).padStart(2, '0'); qsUi.title.textContent = q.title;
    qsUi.genre.textContent = q.genre; qsUi.desc.textContent = q.desc;
    qsUi.enter.href = pageUrl('quests/' + q.slug + '/');
    qsUi.book.href = pageUrl('booking/?program=' + encodeURIComponent(q.title));
    Array.prototype.forEach.call(qsUi.dots.children, (d, k) => d.classList.toggle('is-active', k === i));
  }
  showQuestInfo(0);

  function setupMemUi(sec, startNum, items, scrollFn) {
    const numEl = sec.querySelector('.mem-num strong'), tagEl = sec.querySelector('.mem-tag'), titleEl = sec.querySelector('.mem-title');
    const dotsEl = sec.querySelector('.mem-dots'), capEl = sec.querySelector('.mem-caption'), hit = sec.querySelector('.mem-hit');
    items.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mem-dot';
      b.setAttribute('aria-label', it.title); b.addEventListener('click', () => scrollFn(i)); dotsEl.appendChild(b);
    });
    let shown = -1;
    const show = (i) => {
      if (i === shown) return; shown = i;
      capEl.classList.remove('mem-swap'); void capEl.offsetWidth; capEl.classList.add('mem-swap');
      numEl.textContent = String(startNum + i + 1).padStart(2, '0');
      tagEl.textContent = items[i].tag; titleEl.textContent = items[i].title;
      Array.prototype.forEach.call(dotsEl.children, (d, k) => d.classList.toggle('is-active', k === i));
    };
    show(0);
    sec.querySelector('.mem-open').addEventListener('click', () => openMemModal(startNum + Math.max(0, shown)));
    sec.querySelector('.mem-prev').addEventListener('click', () => scrollFn(Math.max(0, shown - 1)));
    sec.querySelector('.mem-next').addEventListener('click', () => scrollFn(Math.min(items.length - 1, shown + 1)));
    sec.querySelector('.act-sticky').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); scrollFn(Math.min(items.length - 1, shown + 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); scrollFn(Math.max(0, shown - 1)); }
    });
    return { show, hit };
  }

  /* ---------- Модальное окно воспоминаний ---------- */
  const modal = document.getElementById('mem-modal');
  let modalIdx = 0;
  function renderModal(i) {
    modalIdx = (i + MEMORIES.length) % MEMORIES.length;
    const it = MEMORIES[modalIdx]; modal.style.setProperty('--mem-accent', it.accent);
    modal.querySelector('.mem-modal-media img').src = ROOT + it.img;
    modal.querySelector('.mem-modal-media img').alt = it.title;
    modal.querySelector('.mem-modal-num').textContent = String(modalIdx + 1).padStart(2, '0') + ' / 08';
    modal.querySelector('.mem-modal-tag').textContent = it.tag;
    modal.querySelector('.mem-modal-title').textContent = it.title;
    modal.querySelector('.mem-modal-desc').textContent = it.desc;
    modal.querySelector('.mem-modal-cta').href = pageUrl('booking/?program=' + encodeURIComponent(it.title));
  }
  function openMemModal(i) { if (!modal) return; renderModal(i); modal.hidden = false; document.body.style.overflow = 'hidden'; modal.querySelector('.mem-modal-close').focus(); }
  function closeMemModal() { if (!modal || modal.hidden) return; modal.hidden = true; document.body.style.overflow = ''; }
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
  if (bdayCard) bdayCard.addEventListener('click', (e) => { if (!e.target.closest('a,button')) location.href = pageUrl('birthdays/'); });

  const scrollToSecFrac = (sec, frac) => scrollTo({ top: sec.getBoundingClientRect().top + scrollY + frac * Math.max(1, sec.offsetHeight - innerHeight) + 2, behavior: reduced ? 'auto' : 'smooth' });
  const goQuest = (i) => scrollToSecFrac(questSec, THREE.MathUtils.clamp(i, 0, NQ - 1) / (NQ - 1));
  const goGold = (i) => scrollToSecFrac(goldSec, THREE.MathUtils.clamp(i, 0, 3) / 3);
  const goGreen = (i) => scrollToSecFrac(greenSec, THREE.MathUtils.clamp(i, 0, 3) / 3);
  const goldUi = setupMemUi(goldSec, 0, MEMORIES.slice(0, 4), goGold);
  const greenUi = setupMemUi(greenSec, 4, MEMORIES.slice(4, 8), goGreen);
  qsUi.prev.addEventListener('click', () => goQuest(Math.max(0, Math.round(state.q * (NQ - 1)) - 1)));
  qsUi.next.addEventListener('click', () => goQuest(Math.min(NQ - 1, Math.round(state.q * (NQ - 1)) + 1)));
  qsSticky.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goQuest(Math.min(NQ - 1, Math.round(state.q * (NQ - 1)) + 1)); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goQuest(Math.max(0, Math.round(state.q * (NQ - 1)) - 1)); }
  });

  /* ---------- Указатель ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(-9, -9), ptrSmooth = new THREE.Vector2();
  let drag = null;
  const setPtrFrom = (el, e) => { const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  function pickQuest() {
    ray.setFromCamera(ptr, camera);
    for (const h of ray.intersectObjects(qCards.filter((c) => c.appear > 0.45).map((c) => c.mesh), false)) {
      const lp = h.object.worldToLocal(h.point.clone());
      if (Math.abs(lp.x) <= CW / 2 && Math.abs(lp.y) <= CH / 2) return h.object.userData.index;
    }
    return -1;
  }
  function wireHit(el, sec, count, scrollFn, onClick, dir = 1) {
    el.addEventListener('pointermove', (e) => {
      setPtrFrom(el, e);
      if (drag && drag.el === el) {
        const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true;
        scrollTo({ top: drag.scroll - (dx * dir) / (el.clientWidth * 0.32) * ((sec.offsetHeight - innerHeight) / (count - 1)), behavior: 'auto' });
      }
    });
    el.addEventListener('pointerleave', () => ptr.set(-9, -9));
    el.addEventListener('pointerdown', (e) => { setPtrFrom(el, e); drag = { el, x: e.clientX, scroll: scrollY, moved: false }; });
    el.addEventListener('pointerup', (e) => {
      if (!drag || drag.el !== el) return;
      const moved = drag.moved; drag = null; setPtrFrom(el, e);
      const cur = Math.round(THREE.MathUtils.clamp(-sec.getBoundingClientRect().top / Math.max(1, sec.offsetHeight - innerHeight), 0, 1) * (count - 1));
      if (moved) scrollFn(cur); else onClick(cur);
    });
    el.addEventListener('pointercancel', () => { drag = null; });
  }
  wireHit(qsHit, questSec, NQ, goQuest, (cur) => { const i = pickQuest(); if (i >= 0) { if (i === cur) location.href = pageUrl('quests/' + QUESTS[i].slug + '/'); else goQuest(i); } else goQuest((cur + 1) % NQ); }, 1);
  wireHit(goldUi.hit, goldSec, 4, goGold, (cur) => { ray.setFromCamera(ptr, camera); const i = goldCards.pick(ray); if (i >= 0) { if (i === cur) openMemModal(i); else goGold(i); } else goGold(Math.min(3, cur + 1)); }, 1);
  wireHit(greenUi.hit, greenSec, 4, goGreen, (cur) => { ray.setFromCamera(ptr, camera); const i = greenCards.pick(ray); if (i >= 0) { if (i === cur) openMemModal(4 + i); else goGreen(i); } else goGreen(Math.min(3, cur + 1)); }, -1);

  /* ---------- Прокрутка ---------- */
  const progOf = (sec) => {
    const r = sec.getBoundingClientRect(), vh = innerHeight;
    return { p: THREE.MathUtils.clamp(-r.top / Math.max(1, sec.offsetHeight - vh), 0, 1), enter: THREE.MathUtils.clamp(1 - r.top / vh, 0, 1) };
  };
  function readScroll() {
    const hr = hero.getBoundingClientRect();
    const h = THREE.MathUtils.clamp(-hr.top / Math.max(1, hr.height), 0, 1);
    const b = progOf(bdaySec), q = progOf(questSec), g = progOf(goldSec), e = progOf(greenSec), f = progOf(finSec);
    return { h, b: b.p, bEnter: b.enter, q: q.p, qEnter: q.enter, g: g.p, gEnter: g.enter, e: e.p, eEnter: e.enter, f: f.p, fEnter: f.enter };
  }

  /* ---------- Размер ---------- */
  let W = 0, H = 0, qCamDist = 7.6, memCamDist = 7.4, finCamDist = 8.4, lastOx = 1e9, lastOy = 1e9;
  function setOffset(ox, oy) {
    if (Math.abs(ox - lastOx) > 0.25 || Math.abs(oy - lastOy) > 0.25) {
      lastOx = ox; lastOy = oy; camera.setViewOffset(W, H, ox, oy, W, H); camera.updateProjectionMatrix();
    }
  }
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const px = Math.min(devicePixelRatio || 1, isSmall() ? 2.25 : 2.0);
    renderer.setPixelRatio(px); renderer.setSize(W, H, false);
    composer.setPixelRatio(px); composer.setSize(W, H);
    bloom.resolution.set(W * px * 0.5, H * px * 0.5);
    if (isSmall()) {
      bloom.strength = 0.28; bloom.radius = 0.16; bloom.threshold = 0.88;
    } else {
      bloom.strength = 0.44; bloom.radius = 0.26; bloom.threshold = 0.84;
    }
    camera.aspect = W / H;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    qCamDist = isSmall()
      ? Math.max(7.6, (CW * 1.24 / 2) / (t * camera.aspect))
      : Math.max(7.6, (CW * 1.42 / 2) / (t * camera.aspect));
    memCamDist = isSmall()
      ? Math.max(7.2, (3.15 * 1.26 / 2) / (t * camera.aspect))
      : Math.max(7.2, (3.15 * 1.65 / 2) / (t * camera.aspect));
    finCamDist = isSmall() ? 11.8 : Math.max(8.2, 5.6 / (t * camera.aspect));
    hypnoMat.uniforms.uAspect.value = W / H;
    tvCx = isSmall() ? 0.50 : 0.60;
    tvCy = isSmall() ? 0.68 : 0.48;
    hypnoMat.uniforms.uCenter.value.set(tvCx, tvCy);
    syncTunnelCenter();
    const spx = H * px / 900;
    dustMat.uniforms.uPx.value = spx; mspMat.uniforms.uPx.value = spx; bdaySparks.setPx(spx);
    lastOx = 1e9;
  }

  const state = { h: 0, b: 0, bEnter: 0, q: 0, qEnter: 0, g: 0, gEnter: 0, e: 0, eEnter: 0, f: 0, fEnter: 0 };
  addEventListener('resize', resize); resize();

  /* ---------- Отладочные прыжки ---------- */
  const dbgKeys = ['h', 'b', 'qs', 'gold', 'green', 'finale', 'bq', 'qg', 'gg'];
  const isDebug = dbgKeys.some((k) => params.has(k));
  if (isDebug) {
    requestAnimationFrame(() => {
      const topOf = (el) => el.getBoundingClientRect().top + scrollY;
      if (params.has('h')) scrollTo(0, THREE.MathUtils.clamp(parseFloat(params.get('h')), 0, 1) * hero.offsetHeight);
      else if (params.has('b')) scrollTo(0, topOf(bdaySec) + parseFloat(params.get('b')) * (bdaySec.offsetHeight - innerHeight));
      else if (params.has('bq')) scrollTo(0, topOf(questSec) - innerHeight * (1 - parseFloat(params.get('bq'))));
      else if (params.has('qs')) scrollTo(0, topOf(questSec) + (parseFloat(params.get('qs')) / (NQ - 1)) * (questSec.offsetHeight - innerHeight) + 2);
      else if (params.has('qg')) scrollTo(0, topOf(goldSec) - innerHeight * (1 - parseFloat(params.get('qg'))));
      else if (params.has('gold')) scrollTo(0, topOf(goldSec) + (parseFloat(params.get('gold')) / 3) * (goldSec.offsetHeight - innerHeight) + 2);
      else if (params.has('gg')) scrollTo(0, topOf(greenSec) - innerHeight * (1 - parseFloat(params.get('gg'))));
      else if (params.has('green')) scrollTo(0, topOf(greenSec) + (parseFloat(params.get('green')) / 3) * (greenSec.offsetHeight - innerHeight) + 2);
      else if (params.has('finale')) scrollTo(0, topOf(finSec) + parseFloat(params.get('finale')) * (finSec.offsetHeight - innerHeight));
    });
  }

  /* ---------- Главный цикл ---------- */
  let visible = true, painted = false, last = performance.now(), time = 0;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(frame); } }, { rootMargin: '200px 0px' }).observe(zone);

  const damp = (cur, tgt, rate, dt) => isDebug ? tgt : cur + (tgt - cur) * (1 - Math.exp(-dt * rate));
  const tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const cTmp = new THREE.Color();

  function frame(now) {
    if (!visible) return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    time += reduced ? dt * 0.25 : dt;

    const tg = readScroll();
    state.h = damp(state.h, tg.h, 6.5, dt);
    state.b = damp(state.b, tg.b, 6.0, dt); state.bEnter = damp(state.bEnter, tg.bEnter, 6.0, dt);
    state.q = damp(state.q, tg.q, drag && drag.el === qsHit ? 14 : 6.0, dt); state.qEnter = damp(state.qEnter, tg.qEnter, 6.0, dt);
    state.g = damp(state.g, tg.g, drag && drag.el === goldUi.hit ? 14 : 6.0, dt); state.gEnter = damp(state.gEnter, tg.gEnter, 6.0, dt);
    state.e = damp(state.e, tg.e, drag && drag.el === greenUi.hit ? 14 : 6.0, dt); state.eEnter = damp(state.eEnter, tg.eEnter, 6.0, dt);
    state.f = damp(state.f, tg.f, 6.0, dt); state.fEnter = damp(state.fEnter, tg.fEnter, 6.0, dt);

    /* ---- 1) Актёр, карты, гипноз (крутится ТОЛЬКО от скролла) ---- */
    if (actorEl) {
      const aOp = 1.0 - smooth(0.02, 0.36, state.h);
      actorEl.style.opacity = aOp.toFixed(3);
      actorEl.style.visibility = aOp > 0.005 ? 'visible' : 'hidden';
      if (state.h < 0.05) syncTunnelCenter();
      actorEl.style.setProperty('--hx-fade-scale', (1.0 + 0.07 * smooth(0.02, 0.40, state.h)).toFixed(4));
    }
    if (atmoEl) {
      const mOp = 1.0 - smooth(0.06, 0.42, state.h);
      atmoEl.style.opacity = mOp.toFixed(3);
      atmoEl.style.visibility = mOp > 0.005 ? 'visible' : 'hidden';
    }
    if (cardsEl) {
      const cOp = 1.0 - smooth(0.04, 0.40, state.h);
      cardsEl.style.opacity = cOp.toFixed(3);
      cardsEl.style.visibility = cOp > 0.005 ? 'visible' : 'hidden';
    }
    const hypnoFade = 1.0 - smooth(0.56, 0.96, state.h);
    hypnoMat.uniforms.uSpin.value = state.h * 1.9 + state.b * 0.45;
    hypnoMat.uniforms.uTravel.value = state.h * 1.6;
    hypnoMat.uniforms.uFade.value = hypnoFade;
    hypnoMat.uniforms.uBirth.value = smooth(0.12, 0.40, state.h) * (1.0 - smooth(0.76, 1.0, state.h));
    if (params.has('debug')) window.__hypnoState = { spin: hypnoMat.uniforms.uSpin.value, travel: hypnoMat.uniforms.uTravel.value, fade: hypnoFade, h: state.h };

    /* ---- 2) ЕДИНОЕ НЕПРЕРЫВНОЕ РАСКРЫТИЕ МАСТЕР-НИТИ uReveal ---- */
    let uReveal = 0;
    if (state.h < 0.12) {
      uReveal = 0;
    } else if (state.b < 0.001 && state.qEnter < 0.01) {
      uReveal = THREE.MathUtils.lerp(0.0, u.bdayApproach, smooth(0.12, 1.0, state.h));
    } else if (state.qEnter < 0.01) {
      uReveal = THREE.MathUtils.lerp(u.bdayApproach, u.bdayExit, smooth(0.0, 0.88, state.b));
    } else if (state.q <= 0.01) {
      uReveal = THREE.MathUtils.lerp(u.bdayExit, u.quests[0] + 0.04, state.qEnter);
    } else if (state.gEnter < 0.01) {
      const qi = state.q * (NQ - 1);
      uReveal = THREE.MathUtils.lerp(u.quests[0] + 0.04, u.quests[NQ - 1] + 0.05, Math.min(1, (qi + 0.5) / NQ));
    } else if (state.g <= 0.01) {
      uReveal = THREE.MathUtils.lerp(u.quests[NQ - 1] + 0.05, u.golds[0] + 0.03, state.gEnter);
    } else if (state.eEnter < 0.01) {
      uReveal = THREE.MathUtils.lerp(u.golds[0] + 0.03, u.turn, state.g);
    } else if (state.e <= 0.01) {
      uReveal = THREE.MathUtils.lerp(u.turn, u.greens[0] + 0.03, state.eEnter);
    } else if (state.fEnter < 0.01) {
      uReveal = THREE.MathUtils.lerp(u.greens[0] + 0.03, u.braidStart + 0.01, state.e);
    } else {
      uReveal = THREE.MathUtils.lerp(u.braidStart + 0.01, u.braidFull, smooth(0.0, 0.72, state.fEnter * 0.8 + state.f * 0.4));
    }
    masterTubeMat.uniforms.uTime.value = time;
    masterTubeMat.uniforms.uReveal.value = uReveal;
    masterWireMat.uniforms.uTime.value = time;
    masterWireMat.uniforms.uReveal.value = uReveal;

    // 4-цветная коса и финальная фраза движутся ОДНОВРЕМЕННО от единого finSync
    const finSync = smooth(0.06, 0.86, state.fEnter * 0.48 + state.f * 0.72);
    finaleBraid.update(time, easeInOut(finSync), smooth(0.05, 0.55, state.fEnter));

    // искры вдоль видимой части мастер-нити
    const span = Math.max(0.005, Math.min(uReveal, u.braidFull));
    for (let i = 0; i < MSP; i++) {
      const uu = ((mspSeed[i] + time * (0.008 + 0.009 * mspSeed[i])) % 1) * span;
      const id = THREE.MathUtils.clamp(Math.floor(uu * frames.seg), 0, frames.seg);
      const th = mspSeed[i] * 38 + time * 1.9;
      tmp.copy(frames.centers[id])
        .addScaledVector(frames.normals[id], Math.cos(th) * 0.24)
        .addScaledVector(frames.binormals[id], Math.sin(th) * 0.24);
      mspPos[i * 3] = tmp.x; mspPos[i * 3 + 1] = tmp.y; mspPos[i * 3 + 2] = tmp.z;
      if (uu < u.bdayApproach) cTmp.copy(cCyan);
      else if (uu < u.bdayExit) cTmp.copy(cMag);
      else if (uu < u.quests[NQ - 1] + 0.015) cTmp.copy(cCyan);
      else if (uu < u.turn) cTmp.copy(cGold);
      else cTmp.copy(cGreen);
      mspCol[i * 3] = cTmp.r; mspCol[i * 3 + 1] = cTmp.g; mspCol[i * 3 + 2] = cTmp.b;
    }
    mspGeo.attributes.position.needsUpdate = true;
    mspGeo.attributes.color.needsUpdate = true;
    mspMat.uniforms.uAlpha.value = uReveal > 0.02 ? 1.0 : 0.0;

    /* ---- 3) Карточка Праздника в объятиях малиновой нити + искры ---- */
    const bSpAlpha = smooth(0.55, 0.95, state.h) * (1.0 - smooth(0.05, 0.55, state.qEnter));
    bdaySparks.update(time, smooth(0.0, 0.55, state.b), bSpAlpha);
    if (bdayCard) {
      const deliver = smooth(0.0, isSmall() ? 0.36 : 0.46, state.b);
      const d = easeOut(deliver);
      const cOut = smooth(0.84, 1.0, state.b);
      const cOp = smooth(0.02, 0.22, state.b) * (1.0 - Math.max(cOut, smooth(0.0, 0.42, state.qEnter)));
      const tx = (isSmall() ? -90 : -240) * (1 - d);
      const ty = (95 * Math.sin(d * Math.PI) - 45 * (1 - d)) - cOut * 38;
      const sc = 0.16 + 0.84 * d - 0.04 * cOut;
      const ry = -22 * (1 - d), rx = 10 * (1 - d), rz = -5 * (1 - d);
      bdayCard.style.opacity = cOp.toFixed(3);
      bdayCard.style.transform = `perspective(1200px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
      bdayCard.style.pointerEvents = cOp > 0.55 ? 'auto' : 'none';
      bdayCard.classList.toggle('is-lit', cOp > 0.65);
    }

    /* ---- 4) ЕДИНАЯ ПЛАВНАЯ КАМЕРА (0 телепортов!) ---- */
    ptrSmooth.lerp(ptr.x < -5 ? new THREE.Vector2() : ptr, 0.06);
    let ox = W * (0.5 - tvCx);
    let oy = H * (tvCy - 0.5);
    let tint = '#ff3b9a', dustA = Math.max(0.32, (1.0 - hypnoFade) * 0.55);

    // Старт: Герой
    camPos.set(0, 0, 8.2);
    camLook.set(0, 0, 0);

    // Герой → Праздник (0, -4.4, 0): держим камеру на глазе воронки, пока выходит голубая спираль
    const tHB = easeInOut(smooth(0.56, 1.0, state.h) * 0.70 + smooth(0.0, 0.28, state.b) * 0.30);
    if (tHB > 0) {
      camPos.lerp(new THREE.Vector3(ptrSmooth.x * 0.28, BDAY_Y + ptrSmooth.y * 0.18, isSmall() ? 10.6 : 9.0), tHB);
      camLook.lerp(new THREE.Vector3(0, BDAY_Y, 0), tHB);
      ox = THREE.MathUtils.lerp(ox, 0, tHB);
      oy = THREE.MathUtils.lerp(oy, 0, tHB);
    }

    // Праздник → Квест 01..07 (360° орбита по оси спирали!)
    const tBQ = easeInOut(state.qEnter);
    if (tBQ > 0) {
      const qs = state.q * (NQ - 1);
      const qa = qs * Q_DA;
      const qR = Q_RC + qCamDist;
      const qY = Q_Y0 - qs * Q_DH;
      camPos.lerp(new THREE.Vector3(qR * Math.sin(qa) + ptrSmooth.x * 0.25, qY + 0.18 + ptrSmooth.y * 0.18, qR * Math.cos(qa)), tBQ);
      camLook.lerp(new THREE.Vector3(0, qY - 0.05, 0), tBQ);
      ox = THREE.MathUtils.lerp(ox, isSmall() ? 0 : -W * 0.10, tBQ);
      oy = THREE.MathUtils.lerp(oy, isSmall() ? H * 0.05 : 0, tBQ);
      tint = '#28a8ff'; dustA = THREE.MathUtils.lerp(dustA, 0.85, tBQ);
    }

    // Квест 07 → Жёлтая волна вправо (Gold 0..3)
    const tQG = easeInOut(state.gEnter);
    if (tQG > 0) {
      const gx = MEM_X0 + state.g * 3 * MEM_STEP_X;
      camPos.lerp(new THREE.Vector3(gx + ptrSmooth.x * 0.25, GOLD_Y + 0.18 * Math.sin(state.g * 3.1) + ptrSmooth.y * 0.15, memCamDist), tQG);
      camLook.lerp(new THREE.Vector3(isSmall() ? gx : gx + 0.15, GOLD_Y, 0), tQG);
      ox = THREE.MathUtils.lerp(ox, 0, tQG);
      oy = THREE.MathUtils.lerp(oy, isSmall() ? H * 0.05 : 0, tQG);
      tint = '#FFB82E'; dustA = THREE.MathUtils.lerp(dustA, 0.72, tQG);
    }

    // Жёлтая 3 → Петля-разворот → Зелёная влево (Green 0..3)
    const tGG = easeInOut(state.eEnter);
    if (tGG > 0) {
      const ex = (MEM_X0 + 3 * MEM_STEP_X) - state.e * 3 * MEM_STEP_X;
      const arcOut = Math.sin(tGG * Math.PI) * 2.8;
      camPos.lerp(new THREE.Vector3(ex + arcOut + ptrSmooth.x * 0.25, GREEN_Y + 0.18 * Math.sin(state.e * 3.1) + ptrSmooth.y * 0.15, memCamDist), tGG);
      camLook.lerp(new THREE.Vector3(isSmall() ? ex : ex - 0.15, GREEN_Y, 0), tGG);
      tint = '#1EE698'; dustA = THREE.MathUtils.lerp(dustA, 0.72, tGG);
    }

    // Зелёная 3 → 4-цветная переплетённая петля Финала
    const tGF = easeInOut(state.fEnter);
    if (tGF > 0) {
      camPos.lerp(new THREE.Vector3(ptrSmooth.x * 0.3, FIN_Y + ptrSmooth.y * 0.2, finCamDist), tGF);
      camLook.lerp(new THREE.Vector3(0, FIN_Y + 0.08, 0), tGF);
      ox = THREE.MathUtils.lerp(ox, 0, tGF);
      oy = THREE.MathUtils.lerp(oy, isSmall() ? H * 0.04 : 0, tGF);
      tint = '#80d4ff'; dustA = THREE.MathUtils.lerp(dustA, 0.75, tGF);
    }

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    setOffset(ox, oy);
    dust.position.set(camLook.x, camLook.y, 0);
    dustMat.uniforms.uTint.value.set(tint);
    dustMat.uniforms.uAlpha.value = dustA;
    dustMat.uniforms.uTime.value = time;

    /* ---- 5) Карточки квестов ---- */
    const qVis = smooth(0.10, 0.55, state.qEnter) * (1.0 - smooth(0.12, 0.58, state.gEnter));
    qGroup.visible = qVis > 0.01;
    if (qGroup.visible) {
      const s = state.q * (NQ - 1);
      const hovQ = (ptr.x < -5 || drag || state.qEnter < 0.85 || state.gEnter > 0.3) ? -1 : pickQuest();
      qsHit.style.cursor = hovQ >= 0 ? 'pointer' : (drag && drag.el === qsHit && drag.moved ? 'grabbing' : 'grab');
      const kf = (r) => 1 - Math.exp(-dt * r);
      qCards.forEach((c, i) => {
        c.pivot.position.y = c.baseY + (reduced ? 0 : Math.sin(time * 0.9 + i * 1.3) * 0.05);
        const act = Math.max(0, 1 - Math.abs(s - i) * 1.25);
        const frontVis = 1.0 - smooth(1.22, 1.72, Math.abs(s - i));
        c.active += (act - c.active) * kf(9);
        c.hover += ((hovQ === i ? 1 : 0) - c.hover) * kf(10);
        c.appear += (qVis * frontVis - c.appear) * kf(16);
        c.mesh.scale.setScalar((0.72 + 0.28 * easeOut(c.appear)) * (1 + 0.05 * c.hover + 0.06 * c.active));
        c.mesh.position.z = 0.25 * c.active;
        c.mat.uniforms.uTime.value = time; c.mat.uniforms.uHover.value = c.hover;
        c.mat.uniforms.uActive.value = c.active; c.mat.uniforms.uAppear.value = c.appear;
        c.ring.material.opacity = c.appear; c.tether.material.opacity = c.appear * (0.35 + 0.5 * c.active);
        c.ring.scale.setScalar(1 + 0.25 * c.active + 0.08 * Math.sin(time * 3 + i));
      });
      if (state.qEnter > 0.65) showQuestInfo(THREE.MathUtils.clamp(Math.round(s), 0, NQ - 1));
    }
    questSec.classList.toggle('qs-live', state.qEnter > 0.72 && state.gEnter < 0.35);

    /* ---- 6) Фото-воспоминания Gold & Emerald ---- */
    const gVis = smooth(0.14, 0.58, state.gEnter) * (1.0 - smooth(0.14, 0.58, state.eEnter));
    const eVis = smooth(0.14, 0.58, state.eEnter) * (1.0 - smooth(0.14, 0.58, state.fEnter));
    let hovG = -1, hovE = -1;
    if (gVis > 0.4 && state.gEnter > 0.5 && state.eEnter < 0.35 && ptr.x > -5 && !drag) { ray.setFromCamera(ptr, camera); hovG = goldCards.pick(ray); goldUi.hit.style.cursor = hovG >= 0 ? 'pointer' : 'grab'; }
    if (eVis > 0.4 && state.eEnter > 0.5 && state.fEnter < 0.35 && ptr.x > -5 && !drag) { ray.setFromCamera(ptr, camera); hovE = greenCards.pick(ray); greenUi.hit.style.cursor = hovE >= 0 ? 'pointer' : 'grab'; }
    goldCards.update(dt, time, { prog: state.g, vis: gVis, hovered: hovG, reduced });
    goldSec.classList.toggle('mem-live', state.gEnter > 0.68 && state.eEnter < 0.35);
    if (gVis > 0.2) goldUi.show(THREE.MathUtils.clamp(Math.round(state.g * 3), 0, 3));

    greenCards.update(dt, time, { prog: state.e, vis: eVis, hovered: hovE, reduced });
    greenSec.classList.toggle('mem-live', state.eEnter > 0.68 && state.fEnter < 0.35);
    if (eVis > 0.2) greenUi.show(THREE.MathUtils.clamp(Math.round(state.e * 3), 0, 3));

    /* ---- 7) Финальная фраза (строго синхронна с косой через finSync) ---- */
    if (finUi) {
      const fOp = smooth(0.10, 0.92, finSync);
      finUi.style.opacity = fOp.toFixed(3);
      finUi.style.transform = `translateY(${((1 - fOp) * 24).toFixed(1)}px) scale(${(0.92 + 0.08 * fOp).toFixed(3)})`;
    }

    composer.render(dt);
    if (!painted) {
      painted = true;
      zone.classList.add('qs-gl-ready');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
