/* =====================================================================
   Пробная А. квест — 3D-спираль квестов («ВЫБЕРИ СВОЮ ИСТОРИЮ»)
   Неоновая чёрно-бирюзовая труба выходит из героя и спиралью уходит вниз,
   вдоль неё — карточки квестов с подсветкой контура.
   Управление: прокрутка, клики по карточкам/пустому месту, перетаскивание,
   кнопки ← →, клавиши-стрелки.
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const section = document.getElementById('quest-spiral');
if (section) init();

function init() {
  const ROOT = document.body.getAttribute('data-root') || '';
  const canvas = section.querySelector('.qs-canvas');
  const sticky = section.querySelector('.qs-sticky');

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
  const N = QUESTS.length;

  /* ---------- геометрия спирали ---------- */
  const DA = 1.32;          // угол между карточками (рад)
  const DH = 2.35;          // шаг по высоте между карточками
  const RT = 1.5;           // радиус спирали трубы
  const RC = 3.35;          // радиус орбиты карточек
  const TUBE_R = 0.15;      // толщина трубы
  const CW = 2.6, CH = 1.625, CM = 0.42; // карточка 16:10 + поле под свечение
  const S_START = -5.2, S_END = N - 1 + 1.6;
  const S_INTRO = -2.55;    // положение камеры до закрепления секции
  const FUNNEL_A = -1.7, FUNNEL_B = -0.3; // где вертикальный луч раскрывается в спираль
  const BG = new THREE.Color('#060a15');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = () => innerWidth < 960;

  /* ---------- WebGL ---------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    section.classList.add('qs-nogl');
    return;
  }
  section.classList.add('qs-ready');
  renderer.setClearColor(BG, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = BG;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  const world = new THREE.Group();
  scene.add(world);

  /* центр-линия: вход сверху по оси, раскрытие воронкой, затем спираль */
  function centerAt(s) {
    const r = RT * smooth(FUNNEL_A, FUNNEL_B, s);
    const a = s * DA;
    return new THREE.Vector3(r * Math.sin(a), -s * DH, r * Math.cos(a));
  }
  const SEG = 2600, RAD = 28;
  const centers = [], tangents = [], normals = [], binormals = [];
  for (let i = 0; i <= SEG; i++) centers.push(centerAt(S_START + (S_END - S_START) * i / SEG));
  for (let i = 0; i <= SEG; i++) {
    const a = centers[Math.max(0, i - 1)], b = centers[Math.min(SEG, i + 1)];
    tangents.push(b.clone().sub(a).normalize());
  }
  // параллельный перенос — без перекручивания
  let n0 = new THREE.Vector3(1, 0, 0);
  n0.sub(tangents[0].clone().multiplyScalar(n0.dot(tangents[0]))).normalize();
  normals.push(n0); binormals.push(new THREE.Vector3().crossVectors(tangents[0], n0));
  for (let i = 1; i <= SEG; i++) {
    const axis = new THREE.Vector3().crossVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone();
    if (axis.length() > 1e-6) {
      axis.normalize();
      const ang = Math.acos(THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1));
      n.applyAxisAngle(axis, ang);
    }
    normals.push(n); binormals.push(new THREE.Vector3().crossVectors(tangents[i], n));
  }
  const sToU = (s) => (s - S_START) / (S_END - S_START);
  const idxAt = (s) => THREE.MathUtils.clamp(Math.round(sToU(s) * SEG), 0, SEG);

  function buildTube(radiusFn, offsetFn, radial) {
    const pos = [], nor = [], uv = [], ind = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const c = centers[i].clone();
      if (offsetFn) c.add(offsetFn(i, u));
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
    for (let i = 0; i < SEG; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      ind.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    return g;
  }

  const FOG = `
    uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
    vec3 applyFog(vec3 c, float depth){ return mix(c, uBg, smoothstep(uFogNear, uFogFar, depth) * 0.92); }`;
  const common = () => ({
    uTime: { value: 0 }, uReveal: { value: 0 }, uBg: { value: BG },
    uFogNear: { value: 9.5 }, uFogFar: { value: 22 }
  });

  /* ---- главная труба: чёрно-бирюзовые закрученные полосы + неоновый ободок ---- */
  const LEN = S_END - S_START;
  const tubeMat = new THREE.ShaderMaterial({
    uniforms: { ...common(), uStripes: { value: LEN * 3.2 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uReveal; uniform float uStripes;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDepth;
      ${FOG}
      void main(){
        if (vUv.x > uReveal) discard;
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float k = vUv.x * uStripes + vUv.y * 2.0 - uTime * 0.55;
        float f = fract(k);
        float band = smoothstep(0.10, 0.16, f) * (1.0 - smoothstep(0.42, 0.48, f));
        vec3 teal = vec3(0.0, 0.55, 0.66);
        vec3 deep = vec3(0.003, 0.008, 0.02);
        vec3 base = mix(deep, teal * (0.35 + 0.65 * ndv), band);
        float edge = exp(-pow((f - 0.13) * 46.0, 2.0)) + exp(-pow((f - 0.45) * 46.0, 2.0));
        vec3 L = normalize(vec3(-0.4, 0.7, 0.6));
        float diff = 0.45 + 0.55 * max(dot(N, L), 0.0);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);
        float fres = pow(1.0 - ndv, 2.4);
        vec3 col = base * diff;
        col += vec3(0.4, 1.0, 1.0) * edge * 0.8;
        col += vec3(0.0, 0.9, 1.0) * fres * 0.6;
        col += vec3(0.8, 1.0, 1.0) * spec * 0.45;
        float p = fract(vUv.x * 2.6 - uTime * 0.09);
        col += vec3(0.3, 1.0, 1.0) * exp(-pow((p - 0.5) * 70.0, 2.0)) * 1.2;
        float head = exp(-(uReveal - vUv.x) * 260.0);
        col += vec3(0.75, 1.0, 1.0) * head * 2.4;
        gl_FragColor = vec4(applyFog(col, vDepth), 1.0);
      }`
  });
  const tubeGeo = buildTube((u) => {
    const s = S_START + u * LEN;
    return TUBE_R * (0.14 + 0.86 * smooth(FUNNEL_A - 0.6, FUNNEL_B, s));
  }, null, RAD);
  world.add(new THREE.Mesh(tubeGeo, tubeMat));

  /* ---- две тонкие светящиеся нити, обвивающие трубу ---- */
  const wireMat = new THREE.ShaderMaterial({
    uniforms: { ...common(), uColor: { value: new THREE.Color('#9ffcff') } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying float vDepth;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float uReveal; uniform vec3 uColor; varying vec2 vUv; varying float vDepth;
      ${FOG}
      void main(){
        if (vUv.x > uReveal - 0.002) discard;
        float dash = 0.55 + 0.45 * sin(vUv.x * 900.0 - uTime * 6.0);
        vec3 c = uColor * (0.22 + 0.4 * dash);
        float fade = 1.0 - smoothstep(uFogNear, uFogFar, vDepth) * 0.9;
        gl_FragColor = vec4(c * fade, 1.0);
      }`
  });
  const WRAP = 2.4 * LEN; // витков нити
  [0, Math.PI].forEach((ph) => {
    const g = buildTube(() => 0.011, (i, u) => {
      const th = u * WRAP * Math.PI * 2 + ph;
      const s = S_START + u * LEN;
      const rr = (TUBE_R + 0.085) * (0.2 + 0.8 * smooth(FUNNEL_A - 0.6, FUNNEL_B, s));
      return normals[i].clone().multiplyScalar(Math.cos(th) * rr).add(binormals[i].clone().multiplyScalar(Math.sin(th) * rr));
    }, 6);
    world.add(new THREE.Mesh(g, wireMat));
  });

  /* ---- искры, бегущие по трубе ---- */
  const SPARKS = 90;
  const sparkPos = new Float32Array(SPARKS * 3), sparkSeed = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) sparkSeed[i] = Math.random();
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uPx; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.5 + 0.5 * aSeed; gl_PointSize = (26.0 + 30.0 * aSeed) * uPx / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(0.6, 1.0, 1.0) * a * a * 1.8 * vA, 1.0); }`
  });
  world.add(new THREE.Points(sparkGeo, sparkMat));

  /* ---- звёздная пыль вокруг ---- */
  const DUST = isSmall() ? 900 : 1800;
  const dPos = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    const r = 1.2 + Math.pow(Math.random(), 0.7) * 9, a = Math.random() * Math.PI * 2;
    dPos[i * 3] = Math.sin(a) * r; dPos[i * 3 + 1] = 10 - Math.random() * (DH * N + 18); dPos[i * 3 + 2] = Math.cos(a) * r;
    dSeed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; uniform float uPx; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime * 0.25 + aSeed * 30.0) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
        vA = (0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0))) * (1.0 - smoothstep(8.0, 24.0, -mv.z));
        gl_PointSize = (6.0 + 10.0 * aSeed) * uPx / -mv.z * 4.0; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d);
      gl_FragColor = vec4(mix(vec3(0.2,0.55,1.0), vec3(0.5,1.0,1.0), vA) * a * vA * 0.7, 1.0); }`
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* ---- карточки ---- */
  const cardGeo = new THREE.PlaneGeometry(CW + CM * 2, CH + CM * 2);
  const cards = [];
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function makeCardTexture(q, i, img) {
    const W = 1024, H = 640, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#060a15'; g.fillRect(0, 0, W, H);
    if (img) {
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s, h = img.height * s;
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    }
    const gr = g.createLinearGradient(0, H * 0.35, 0, H);
    gr.addColorStop(0, 'rgba(6,10,21,0)'); gr.addColorStop(0.55, 'rgba(6,10,21,.62)'); gr.addColorStop(1, 'rgba(6,10,21,.94)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const top = g.createLinearGradient(0, 0, 0, 140);
    top.addColorStop(0, 'rgba(6,10,21,.55)'); top.addColorStop(1, 'rgba(6,10,21,0)');
    g.fillStyle = top; g.fillRect(0, 0, W, 140);
    const font = '"Montserrat Variable", Montserrat, system-ui, sans-serif';
    g.fillStyle = q.accent; g.font = `800 30px ${font}`;
    g.fillText(String(i + 1).padStart(2, '0') + '  /  ' + String(N).padStart(2, '0'), 52, 74);
    g.font = `700 26px ${font}`; g.fillStyle = q.accent;
    g.fillText(q.genre.toUpperCase(), 52, H - 128);
    g.fillStyle = '#f7faff'; g.font = `900 ${q.title.length > 16 ? 54 : 62}px ${font}`;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
    g.fillText(q.title.toUpperCase(), 50, H - 62);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  const cardMatBase = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP; varying float vDepth;
      void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uAccent; uniform vec2 uSize; uniform float uHover; uniform float uActive;
      uniform float uAppear; uniform float uTime; uniform float uPhase;
      varying vec2 vP; varying float vDepth;
      ${FOG}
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
        vec3 col = img * inside;
        col += uAccent * inner * 0.45 * lit;
        col += uAccent * border * (1.25 + 0.9 * lit) * pulse;
        col += uAccent * glow * (0.35 + 0.75 * lit) * pulse;
        float alpha = max(inside, max(border, glow * (0.5 + 0.5 * lit)));
        col = applyFog(col, vDepth);
        gl_FragColor = vec4(col, alpha * uAppear);
      }`
  };

  QUESTS.forEach((q, i) => {
    const mat = new THREE.ShaderMaterial({
      ...cardMatBase,
      uniforms: {
        ...common(),
        uMap: { value: makeCardTexture(q, i, null) },
        uAccent: { value: new THREE.Color(q.accent) },
        uSize: { value: new THREE.Vector2(CW, CH) },
        uHover: { value: 0 }, uActive: { value: 0 }, uAppear: { value: 0 }, uPhase: { value: i * 1.7 }
      }
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.userData.index = i;
    const pivot = new THREE.Group();
    pivot.add(mesh);
    world.add(pivot);
    // узел-кольцо на трубе в месте крепления карточки
    const k = idxAt(i);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(TUBE_R + 0.11, 0.022, 10, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.6), transparent: true, opacity: 0 })
    );
    ring.position.copy(centers[k]);
    ring.lookAt(centers[k].clone().add(tangents[k]));
    world.add(ring);
    // тонкая «нить» от трубы к карточке
    const a = i * DA;
    const from = centers[k].clone().add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(TUBE_R + 0.12));
    const to = new THREE.Vector3(Math.sin(a) * (RC - 0.05), -i * DH, Math.cos(a) * (RC - 0.05));
    const tether = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({ color: new THREE.Color(q.accent).multiplyScalar(1.3), transparent: true, opacity: 0 })
    );
    world.add(tether);
    cards.push({ q, mesh, pivot, mat, ring, tether, hover: 0, active: 0, appear: 0 });
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      const draw = () => { mat.uniforms.uMap.value.dispose(); mat.uniforms.uMap.value = makeCardTexture(q, i, im); };
      (document.fonts && document.fonts.load) ? document.fonts.load('900 60px "Montserrat Variable"').then(draw, draw) : draw();
    };
    im.src = ROOT + q.img;
  });

  /* ---------- постобработка: неоновое свечение ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.42, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  if (new URLSearchParams(location.search).has('nobloom')) bloom.enabled = false;

  /* ---------- UI ---------- */
  const ui = {
    num: section.querySelector('.qs-num strong'),
    title: section.querySelector('.qs-title'),
    genre: section.querySelector('.qs-genre'),
    desc: section.querySelector('.qs-desc'),
    enter: section.querySelector('.qs-enter'),
    book: section.querySelector('.qs-book'),
    info: section.querySelector('.qs-info'),
    dots: section.querySelector('.qs-dots'),
    prev: section.querySelector('.qs-prev'),
    next: section.querySelector('.qs-next')
  };
  const pageUrl = (p) => ROOT + p;
  QUESTS.forEach((q, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qs-dot'; b.style.setProperty('--c', q.accent);
    b.setAttribute('aria-label', q.title);
    b.addEventListener('click', () => goTo(i));
    ui.dots.appendChild(b);
  });
  let shown = -1;
  function showInfo(i) {
    if (i === shown) return;
    shown = i;
    const q = QUESTS[i];
    section.style.setProperty('--qs-accent', q.accent);
    ui.info.classList.remove('qs-swap'); void ui.info.offsetWidth; ui.info.classList.add('qs-swap');
    ui.num.textContent = String(i + 1).padStart(2, '0');
    ui.title.textContent = q.title;
    ui.genre.textContent = q.genre;
    ui.desc.textContent = q.desc;
    ui.enter.href = pageUrl('quests/' + q.slug + '/');
    ui.book.href = pageUrl('booking/?program=' + encodeURIComponent(q.title));
    Array.prototype.forEach.call(ui.dots.children, (d, k) => d.classList.toggle('is-active', k === i));
  }
  showInfo(0);

  /* ---------- прокрутка → положение на спирали ---------- */
  const debug = new URLSearchParams(location.search).get('qs');
  function scrollState() {
    const rect = section.getBoundingClientRect();
    const vh = innerHeight;
    const total = Math.max(1, section.offsetHeight - vh);
    if (rect.top > 0) {
      const intro = THREE.MathUtils.clamp(1 - rect.top / vh, 0, 1);
      return { s: THREE.MathUtils.lerp(S_INTRO, 0, easeInOut(intro)), reveal: THREE.MathUtils.lerp(S_START, -0.5, intro) };
    }
    const p = THREE.MathUtils.clamp(-rect.top / total, 0, 1);
    const s = p * (N - 1);
    return { s, reveal: Math.max(0.4, s + 1.9) };
  }
  function scrollTopFor(i) {
    const top = section.getBoundingClientRect().top + scrollY;
    const total = section.offsetHeight - innerHeight;
    return top + (i / (N - 1)) * total + 2;
  }
  function goTo(i) {
    i = THREE.MathUtils.clamp(i, 0, N - 1);
    scrollTo({ top: scrollTopFor(i), behavior: reduced ? 'auto' : 'smooth' });
  }
  const nearest = () => THREE.MathUtils.clamp(Math.round(state.s), 0, N - 1);
  ui.prev.addEventListener('click', () => goTo(nearest() - 1));
  ui.next.addEventListener('click', () => goTo(nearest() + 1));
  sticky.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goTo(nearest() + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goTo(nearest() - 1); }
  });

  /* ---------- указатель: наведение, клик, перетаскивание ---------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2(-9, -9), ptrSmooth = new THREE.Vector2();
  let hovered = -1, drag = null;
  function setPtr(e) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function pick() {
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(cards.filter((c) => c.appear > 0.5).map((c) => c.mesh), false);
    for (const h of hits) {
      // попадание только по самой карточке, не по полю свечения
      const lp = h.object.worldToLocal(h.point.clone());
      if (Math.abs(lp.x) <= CW / 2 && Math.abs(lp.y) <= CH / 2) return h.object.userData.index;
    }
    return -1;
  }
  canvas.addEventListener('pointermove', (e) => {
    setPtr(e);
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      const per = (section.offsetHeight - innerHeight) / (N - 1);
      scrollTo({ top: drag.scroll - dx / (canvas.clientWidth * 0.32) * per, behavior: 'auto' });
    }
  });
  canvas.addEventListener('pointerleave', () => { ptr.set(-9, -9); });
  canvas.addEventListener('pointerdown', (e) => {
    setPtr(e);
    drag = { x: e.clientX, scroll: scrollY, moved: false, id: e.pointerId };
  });
  const endDrag = (e) => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    if (wasDrag) { goTo(nearest()); return; }
    setPtr(e);
    const i = pick();
    if (i >= 0) {
      if (i === nearest() && Math.abs(state.s - i) < 0.35) location.href = pageUrl('quests/' + QUESTS[i].slug + '/');
      else goTo(i);
    } else if (state.s > -0.5) {
      goTo(nearest() + 1 > N - 1 ? 0 : nearest() + 1);
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { drag = null; });

  /* ---------- размер ---------- */
  let W = 0, H = 0, camDist = 7.6, viewShift = 0;
  function resize() {
    W = sticky.clientWidth; H = sticky.clientHeight;
    const px = Math.min(devicePixelRatio || 1, isSmall() ? 1.5 : 1.75);
    renderer.setPixelRatio(px);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(px);
    composer.setSize(W, H);
    bloom.resolution.set(W * px * 0.5, H * px * 0.5);
    camera.aspect = W / H;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camDist = Math.max(7.6, (CW * 1.42 / 2) / (t * camera.aspect));
    // десктоп: спираль чуть правее центра (на оси актёра); телефон: выше, над панелью
    if (isSmall()) camera.setViewOffset(W, H, 0, H * 0.09, W, H);
    else camera.setViewOffset(W, H, -W * 0.1, 0, W, H);
    camera.updateProjectionMatrix();
    sparkMat.uniforms.uPx.value = H * px / 900;
    dustMat.uniforms.uPx.value = H * px / 900;
  }
  addEventListener('resize', resize);
  resize();

  /* ---------- цикл ---------- */
  const state = { s: S_INTRO, reveal: S_START };
  let visible = true, last = performance.now(), time = 0;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(frame); } },
    { rootMargin: '200px 0px' }).observe(section);
  if (debug !== null) {
    requestAnimationFrame(() => {
      const v = parseFloat(debug);
      if (v >= 0) scrollTo(0, scrollTopFor(v)); else scrollTo(0, section.getBoundingClientRect().top + scrollY - innerHeight * (1 + v / 2));
    });
  }

  const tmp = new THREE.Vector3();
  function frame(now) {
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += reduced ? dt * 0.25 : dt;
    const target = scrollState();
    const kf = (rate) => 1 - Math.exp(-dt * rate);
    const k = 1 - Math.exp(-dt * (drag ? 14 : 5));
    state.s += (target.s - state.s) * k;
    state.reveal += (target.reveal - state.reveal) * (1 - Math.exp(-dt * 3.2));
    if (debug !== null) { state.s = target.s; state.reveal = target.reveal; }

    const s = state.s;
    world.rotation.y = -s * DA + (reduced ? 0 : Math.sin(time * 0.35) * 0.025);
    ptrSmooth.lerp(ptr.x < -5 ? new THREE.Vector2() : ptr, 0.05);
    const camY = -s * DH + 0.2;
    const par = smooth(-1.2, 0, s);
    camera.position.set(ptrSmooth.x * 0.35 * par, camY + ptrSmooth.y * 0.2 * par + 0.25, RC + camDist);
    camera.lookAt(0, camY - 0.05, 0);

    const uRev = sToU(state.reveal);
    tubeMat.uniforms.uTime.value = time; tubeMat.uniforms.uReveal.value = uRev;
    wireMat.uniforms.uTime.value = time; wireMat.uniforms.uReveal.value = uRev;
    dustMat.uniforms.uTime.value = time;
    dust.rotation.y = time * 0.01 - s * 0.15;

    // искры
    for (let i = 0; i < SPARKS; i++) {
      const ss = S_START + 1 + ((sparkSeed[i] + time * (0.012 + 0.01 * sparkSeed[i])) % 1) * (state.reveal - S_START - 1);
      const id = idxAt(ss), th = sparkSeed[i] * 40 + time * 2;
      tmp.copy(centers[id]).addScaledVector(normals[id], Math.cos(th) * (TUBE_R + 0.06)).addScaledVector(binormals[id], Math.sin(th) * (TUBE_R + 0.06));
      sparkPos[i * 3] = tmp.x; sparkPos[i * 3 + 1] = tmp.y; sparkPos[i * 3 + 2] = tmp.z;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    // наведение
    hovered = (ptr.x < -5 || drag) ? -1 : pick();
    canvas.style.cursor = hovered >= 0 ? 'pointer' : (drag && drag.moved ? 'grabbing' : 'grab');

    // карточки
    const ROT_K = 0.5;
    cards.forEach((c, i) => {
      const a = i * DA;
      const w = a + world.rotation.y;               // мировой угол карточки
      const bob = reduced ? 0 : Math.sin(time * 0.9 + i * 1.3) * 0.05;
      c.pivot.position.set(Math.sin(a) * RC, -i * DH + bob, Math.cos(a) * RC);
      c.pivot.rotation.set(0, a - ROT_K * wrapAngle(w), 0);
      const act = Math.max(0, 1 - Math.abs(s - i) * 1.4);
      c.active += (act - c.active) * kf(9);
      c.hover += ((hovered === i ? 1 : 0) - c.hover) * kf(10);
      const app = smooth(i - 0.55, i + 0.25, state.reveal);
      c.appear += (app - c.appear) * kf(6);
      const sc = (0.6 + 0.4 * easeOut(c.appear)) * (1 + 0.05 * c.hover + 0.06 * c.active);
      c.mesh.scale.setScalar(sc);
      c.mesh.position.z = 0.25 * c.active;
      const u = c.mat.uniforms;
      u.uTime.value = time; u.uHover.value = c.hover; u.uActive.value = c.active; u.uAppear.value = c.appear;
      c.ring.material.opacity = c.appear;
      c.tether.material.opacity = c.appear * (0.35 + 0.5 * c.active);
      c.ring.scale.setScalar(1 + 0.25 * c.active + 0.08 * Math.sin(time * 3 + i));
    });
    // сортировка прозрачных карточек по глубине
    cards.forEach((c) => { c.pivot.getWorldPosition(tmp); c.mesh.renderOrder = 10 + tmp.z; });

    if (s > -0.5) showInfo(nearest());
    section.classList.toggle('qs-live', s > -0.3);

    composer.render(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
