import * as THREE from "../vendor/three.module.min.js";

/**
 * Custom GLSL Optical Glass & Chromatic Dispersion Scene
 * - Deep atmospheric caustic backdrop
 * - Pulsing luminous inner core with 3D value noise & iridescent Fresnel caustics
 * - Sculptural dispersive glass torus-knot + smooth outer refractive crystal lens
 * - 3 orbiting precision glass rings + 18 floating dispersive prism shards
 * - Multi-depth optical bokeh particle field (1,900+ particles)
 */

const NOISE_GLSL = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.02 + vec3(17.1, 31.7, 11.3);
      a *= 0.5;
    }
    return v;
  }
`;

const CORE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uPointer;

  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying float vEnergy;
  varying vec3 vLocalPos;

  ${NOISE_GLSL}

  void main() {
    vec3 pos = position;
    float flow = uTime * 0.42 + uScroll * 2.4;
    float n = fbm(pos * 1.45 + vec3(flow * 0.35, -flow * 0.28, flow * 0.22));
    float disp = (n - 0.5) * (0.28 + 0.12 * sin(uScroll * 3.14159));
    pos += normal * disp;

    pos.xy += uPointer * 0.06 * smoothstep(0.0, 1.0, n);

    vEnergy = n;
    vLocalPos = pos;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;

  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying float vEnergy;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDir);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.4);

    vec3 iceCyan = vec3(0.48, 0.89, 1.0);
    vec3 violet  = vec3(0.62, 0.48, 1.0);
    vec3 amber   = vec3(1.0, 0.83, 0.64);
    vec3 white   = vec3(0.96, 0.98, 1.0);

    float band = sin(vEnergy * 9.0 - uTime * 1.15 + vLocalPos.y * 2.2) * 0.5 + 0.5;
    vec3 baseCol = mix(violet * 0.65, iceCyan, smoothstep(0.18, 0.82, vEnergy));
    baseCol = mix(baseCol, amber, smoothstep(0.55, 0.95, band) * (0.42 + 0.35 * uScroll));

    vec3 deepIndigo = vec3(0.06, 0.12, 0.30);
    float veins = pow(band, 2.2);
    float hotspot = pow(ndv, 5.2);

    vec3 col = mix(deepIndigo, baseCol * 0.82, smoothstep(0.15, 0.88, vEnergy));
    col += mix(iceCyan, amber, 0.45 + 0.35 * uScroll) * veins * 0.55;
    col += white * hotspot * 0.85;
    col += mix(iceCyan, violet, 0.5) * fresnel * 0.92;

    float alpha = clamp(0.28 + pow(ndv, 1.3) * 0.58 + fresnel * 0.35, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

const GLASS_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vec3 pos = position;
    float wave = sin(pos.x * 2.2 + uTime * 0.55) * cos(pos.y * 2.0 - uTime * 0.45);
    pos += normal * wave * 0.018;

    vLocalPos = pos;
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLASS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform float uDispersion;
  uniform float uOpacity;
  uniform vec2 uPointer;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  vec3 sampleOpticalEnv(vec3 dir) {
    vec3 d = normalize(dir);
    vec3 l1 = normalize(vec3(0.75 + uPointer.x * 0.5, 0.65 - uPointer.y * 0.4, 0.55));
    vec3 l2 = normalize(vec3(-0.82, -0.35 + uPointer.y * 0.35, 0.45));
    vec3 l3 = normalize(vec3(0.15, 0.92, -0.55));

    float s1 = pow(max(dot(d, l1), 0.0), 18.0);
    float s2 = pow(max(dot(d, l2), 0.0), 12.0);
    float s3 = pow(max(dot(d, l3), 0.0), 26.0);

    float horizon = exp(-abs(d.y) * 4.5);
    float caustic = sin(d.x * 6.0 + uTime * 0.5 + uScroll * 3.0) *
                    cos(d.z * 5.0 - uTime * 0.4) * 0.5 + 0.5;

    vec3 col = vec3(0.02, 0.03, 0.07);
    col += vec3(0.55, 0.92, 1.0) * (s1 * 1.45 + horizon * 0.16);
    col += vec3(0.68, 0.48, 1.0) * (s2 * 1.25 + caustic * 0.14);
    col += vec3(1.0, 0.84, 0.65) * (s3 * 1.35);
    return col;
  }

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDir);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.0);

    float spread = 0.048 * uDispersion;
    vec3 refrR = refract(-V, N, 1.0 / (1.46 - spread));
    vec3 refrG = refract(-V, N, 1.0 / 1.52);
    vec3 refrB = refract(-V, N, 1.0 / (1.58 + spread));

    vec3 refl = reflect(-V, N);

    float envR = sampleOpticalEnv(refrR).r + sampleOpticalEnv(refl + N * spread * 0.7).r * 0.72;
    float envG = sampleOpticalEnv(refrG).g + sampleOpticalEnv(refl).g * 0.72;
    float envB = sampleOpticalEnv(refrB).b + sampleOpticalEnv(refl - N * spread * 0.7).b * 0.72;

    vec3 dispersed = vec3(envR, envG, envB);

    float phase = (1.0 - ndv) * 6.28318 * (0.85 + 0.35 * uDispersion) + uTime * 0.35 + vLocalPos.y * 0.7;
    vec3 spectrum = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
    vec3 rimCol = mix(vec3(0.48, 0.89, 1.0), spectrum, 0.72);

    vec3 H = normalize(normalize(vec3(0.65 + uPointer.x * 0.4, 0.75 - uPointer.y * 0.3, 0.8)) + V);
    float spec = pow(max(dot(N, H), 0.0), 84.0);

    vec3 finalCol = dispersed * 0.88 + rimCol * fresnel * (1.05 + 0.45 * uDispersion) + vec3(0.95, 0.98, 1.0) * spec * 1.1;

    float alpha = clamp(uOpacity + fresnel * 0.58 + spec * 0.45, 0.08, 0.92);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uTint;

  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDir);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.0);
    float pulse = 0.55 + 0.45 * sin(vUv.x * 18.8495 - uTime * 0.9 + uPhase);
    vec3 col = mix(uTint, vec3(0.96, 0.98, 1.0), fresnel * 0.6 + pulse * 0.25);
    float alpha = clamp(0.14 + fresnel * 0.42 + pulse * 0.14, 0.08, 0.72);
    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScroll;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float t = uTime * 0.22 + aPhase;
    pos.x += sin(t * 1.1 + pos.y * 0.4) * 0.18;
    pos.y += cos(t * 0.9 + pos.x * 0.35) * 0.18;
    pos.z += sin(t * 0.7 + aPhase) * 0.14;

    pos.y += (uScroll - 0.5) * (pos.z * 0.22);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.5, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (13.0 / dist), 1.5, 28.0);
    gl_Position = projectionMatrix * mvPos;

    float twinkle = 0.62 + 0.38 * sin(uTime * 1.3 + aPhase * 6.2831);
    float depthFade = smoothstep(22.0, 2.5, dist);
    vColor = aColor;
    vAlpha = twinkle * depthFade * 0.85;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float soft = smoothstep(0.5, 0.08, d);
    float hot = smoothstep(0.22, 0.0, d);
    vec3 col = mix(vColor, vec3(1.0), hot * 0.55);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BACKDROP_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uPointer;

  varying vec2 vUv;

  void main() {
    vec2 uv = vUv - 0.5;
    vec2 p = uv - uPointer * 0.07;

    float r1 = length(p - vec2(-0.18 + sin(uTime * 0.14) * 0.06, 0.12 - uScroll * 0.16));
    float r2 = length(p - vec2(0.22 + cos(uTime * 0.12) * 0.06, -0.14 + uScroll * 0.14));
    float r3 = length(p - vec2(0.0, 0.02));

    vec3 col = vec3(0.012, 0.016, 0.032);
    col += vec3(0.07, 0.24, 0.36) * exp(-r1 * r1 * 7.5) * 0.65;
    col += vec3(0.18, 0.10, 0.34) * exp(-r2 * r2 * 6.5) * 0.62;
    col += vec3(0.24, 0.16, 0.12) * exp(-r3 * r3 * 12.0) * (0.28 + 0.22 * uScroll);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createRadialGlowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, "rgba(255, 255, 255, 0.95)");
  g.addColorStop(0.18, "rgba(145, 232, 255, 0.58)");
  g.addColorStop(0.45, "rgba(155, 123, 255, 0.22)");
  g.addColorStop(0.75, "rgba(255, 214, 165, 0.05)");
  g.addColorStop(1.0, "rgba(3, 4, 8, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sampleKeyframes(keys, t) {
  const n = keys.length - 1;
  const scaled = Math.max(0, Math.min(1, t)) * n;
  const i = Math.min(n - 1, Math.floor(scaled));
  const local = smoothstep(0, 1, scaled - i);
  return lerp(keys[i], keys[i + 1], local);
}

export function createOpticalScene(canvas) {
  const isMobile = window.matchMedia("(max-width: 768px)").matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });

  const maxDpr = isMobile ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x030408, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    isMobile ? 48 : 40,
    window.innerWidth / window.innerHeight,
    0.1,
    60
  );
  camera.position.set(0, 0, 7.6);

  // 1. Deep Atmospheric Caustic Backdrop
  const backdropUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 26),
    new THREE.ShaderMaterial({
      uniforms: backdropUniforms,
      vertexShader: BACKDROP_VERTEX,
      fragmentShader: BACKDROP_FRAGMENT,
      depthWrite: false,
    })
  );
  backdrop.position.set(0, 0, -14);
  scene.add(backdrop);

  const sculptureGroup = new THREE.Group();
  scene.add(sculptureGroup);

  // 2. Luminous Inner Core
  const coreUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  };
  const coreMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.68, isMobile ? 4 : 5),
    new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    })
  );
  sculptureGroup.add(coreMesh);

  const haloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  haloSprite.scale.set(4.6, 4.6, 1);
  sculptureGroup.add(haloSprite);

  // 3. Sculptural Dispersive Glass Torus-Knot + Outer Refractive Crystal Shell
  const knotUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uDispersion: { value: 1.15 },
    uOpacity: { value: 0.24 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  };
  const glassKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.42, 0.32, isMobile ? 140 : 210, isMobile ? 28 : 38, 2, 3),
    new THREE.ShaderMaterial({
      uniforms: knotUniforms,
      vertexShader: GLASS_VERTEX,
      fragmentShader: GLASS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
  );
  sculptureGroup.add(glassKnot);

  const shellUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uDispersion: { value: 1.0 },
    uOpacity: { value: 0.1 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  };
  const outerLens = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.12, isMobile ? 3 : 4),
    new THREE.ShaderMaterial({
      uniforms: shellUniforms,
      vertexShader: GLASS_VERTEX,
      fragmentShader: GLASS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  sculptureGroup.add(outerLens);

  // 4. Orbiting Precision Glass Rings
  const ringConfigs = [
    { radius: 2.68, tube: 0.016, tiltX: 1.12, tiltY: 0.28, tint: new THREE.Color(0x7be3ff), phase: 0.0 },
    { radius: 3.32, tube: 0.013, tiltX: -0.92, tiltY: 0.65, tint: new THREE.Color(0x9b7bff), phase: 2.1 },
    { radius: 4.02, tube: 0.011, tiltX: 0.55, tiltY: -0.88, tint: new THREE.Color(0xffd6a5), phase: 4.2 },
  ];
  const rings = ringConfigs.map((cfg) => {
    const u = {
      uTime: { value: 0 },
      uPhase: { value: cfg.phase },
      uTint: { value: cfg.tint },
    };
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.radius, cfg.tube, 14, 140),
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: RING_VERTEX,
        fragmentShader: RING_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    mesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
    sculptureGroup.add(mesh);
    return { mesh, uniforms: u, cfg };
  });

  // 5. Floating Faceted Crystal Prism Shards
  const shardGroup = new THREE.Group();
  scene.add(shardGroup);

  const shardUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uDispersion: { value: 1.45 },
    uOpacity: { value: 0.22 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  };
  const shardMaterial = new THREE.ShaderMaterial({
    uniforms: shardUniforms,
    vertexShader: GLASS_VERTEX,
    fragmentShader: GLASS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
  const shardCount = isMobile ? 12 : 18;
  const shards = [];
  for (let i = 0; i < shardCount; i++) {
    const angle = (i / shardCount) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = 2.6 + (i % 5) * 0.72;
    const z = ((i % 7) - 3) * 1.15;
    const y = Math.sin(i * 1.9) * 2.1;
    const mesh = new THREE.Mesh(shardGeo, shardMaterial);
    const sx = 0.55 + (i % 4) * 0.22;
    const sy = 1.2 + (i % 3) * 0.55;
    const sz = 0.55 + ((i + 1) % 3) * 0.2;
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(Math.cos(angle) * radius, y, z);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    shardGroup.add(mesh);
    shards.push({
      mesh,
      basePos: mesh.position.clone(),
      speed: 0.25 + (i % 5) * 0.08,
      phase: i * 0.9,
      depthWeight: (z + 4) / 8,
    });
  }

  // 6. Multi-Depth Optical Particle Field
  const particleCount = isMobile ? 1100 : 1900;
  const positions = new Float32Array(particleCount * 3);
  const sizes = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);
  const colors = new Float32Array(particleCount * 3);

  const palette = [
    new THREE.Color(0x7be3ff),
    new THREE.Color(0x9b7bff),
    new THREE.Color(0xffd6a5),
    new THREE.Color(0xe6f0ff),
  ];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < particleCount; i++) {
    const layer = i % 3;
    const spreadX = layer === 0 ? 18 : layer === 1 ? 12 : 8.5;
    const spreadY = layer === 0 ? 13 : layer === 1 ? 9 : 6.5;
    const zMin = layer === 0 ? -11 : layer === 1 ? -4 : 1.2;
    const zMax = layer === 0 ? -4.5 : layer === 1 ? 1.8 : 4.6;

    positions[i * 3] = (rand() - 0.5) * spreadX;
    positions[i * 3 + 1] = (rand() - 0.5) * spreadY;
    positions[i * 3 + 2] = lerp(zMin, zMax, rand());

    sizes[i] = layer === 2 ? lerp(4.5, 9.5, rand()) : layer === 1 ? lerp(2.4, 5.2, rand()) : lerp(1.5, 3.2, rand());
    phases[i] = rand();

    const c = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  particleGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  particleGeo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const particleUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uScroll: { value: 0 },
  };
  const particles = new THREE.Points(
    particleGeo,
    new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(particles);

  const camXKeys = isMobile ? [0.0, -0.35, 0.4, 0.0] : [0.0, -1.65, 1.85, 0.0];
  const camYKeys = isMobile ? [0.4, 0.65, 0.25, 0.85] : [0.15, 0.55, -0.35, 1.05];
  const camZKeys = isMobile ? [8.4, 6.8, 9.2, 7.6] : [7.2, 5.4, 8.6, 6.8];

  const sculpXKeys = isMobile ? [0.0, 0.0, 0.0, 0.0] : [0.0, 1.35, -1.45, 0.0];
  const sculpYKeys = isMobile ? [0.55, 0.8, 0.55, 0.7] : [0.48, 0.12, 0.15, 0.25];
  const sculpScaleKeys = isMobile ? [0.84, 0.92, 0.78, 0.88] : [1.0, 1.08, 0.92, 1.02];

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const mobileNow = w <= 768;
    camera.fov = mobileNow ? 48 : 40;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    particleUniforms.uPixelRatio.value = dpr;
  }

  function render({ time, scroll, pointerX, pointerY, calm }) {
    const motionScale = calm ? 0.32 : 1.0;
    const t = time * motionScale;

    backdropUniforms.uTime.value = t;
    backdropUniforms.uScroll.value = scroll;
    backdropUniforms.uPointer.value.set(pointerX, pointerY);

    coreUniforms.uTime.value = t;
    coreUniforms.uScroll.value = scroll;
    coreUniforms.uPointer.value.set(pointerX, pointerY);

    const dispLevel = 1.05 + Math.sin(scroll * Math.PI) * 0.75 + (Math.abs(pointerX) + Math.abs(pointerY)) * 0.2;
    knotUniforms.uTime.value = t;
    knotUniforms.uScroll.value = scroll;
    knotUniforms.uDispersion.value = dispLevel;
    knotUniforms.uPointer.value.set(pointerX, pointerY);

    shellUniforms.uTime.value = t;
    shellUniforms.uScroll.value = scroll;
    shellUniforms.uDispersion.value = dispLevel * 0.88;
    shellUniforms.uPointer.value.set(pointerX, pointerY);

    shardUniforms.uTime.value = t;
    shardUniforms.uScroll.value = scroll;
    shardUniforms.uDispersion.value = dispLevel * 1.15;
    shardUniforms.uPointer.value.set(pointerX, pointerY);

    particleUniforms.uTime.value = t;
    particleUniforms.uScroll.value = scroll;

    const baseCamX = sampleKeyframes(camXKeys, scroll);
    const baseCamY = sampleKeyframes(camYKeys, scroll);
    const baseCamZ = sampleKeyframes(camZKeys, scroll);

    camera.position.x = baseCamX + pointerX * (isMobile ? 0.55 : 0.95) * motionScale;
    camera.position.y = baseCamY - pointerY * (isMobile ? 0.4 : 0.68) * motionScale;
    camera.position.z = baseCamZ;
    camera.lookAt(
      sampleKeyframes(sculpXKeys, scroll) * 0.35,
      sampleKeyframes(sculpYKeys, scroll) * 0.4,
      0
    );

    sculptureGroup.position.x = sampleKeyframes(sculpXKeys, scroll) - pointerX * 0.22 * motionScale;
    sculptureGroup.position.y = sampleKeyframes(sculpYKeys, scroll) + pointerY * 0.16 * motionScale;
    const sc = sampleKeyframes(sculpScaleKeys, scroll);
    sculptureGroup.scale.setScalar(sc);

    coreMesh.rotation.y = t * 0.24 + scroll * 2.2;
    coreMesh.rotation.x = t * 0.16 + pointerY * 0.35;
    const breath = 1.0 + Math.sin(t * 1.35) * 0.045;
    coreMesh.scale.setScalar(breath);
    haloSprite.scale.setScalar(4.4 + Math.sin(t * 1.35) * 0.28 + Math.sin(scroll * Math.PI) * 0.5);

    glassKnot.rotation.y = t * 0.18 + scroll * 3.1 + pointerX * 0.45;
    glassKnot.rotation.x = t * 0.11 + scroll * 1.4 - pointerY * 0.38;
    glassKnot.rotation.z = scroll * 0.85;

    outerLens.rotation.y = -t * 0.09 - scroll * 1.6 + pointerX * 0.25;
    outerLens.rotation.x = t * 0.06 + pointerY * 0.22;

    const ringExpand = 1.0 + smoothstep(0.35, 0.72, scroll) * 0.22 - smoothstep(0.75, 1.0, scroll) * 0.14;
    rings.forEach((r, idx) => {
      r.uniforms.uTime.value = t;
      r.mesh.rotation.z = t * (0.12 + idx * 0.05) * (idx % 2 === 0 ? 1 : -1) + scroll * (1.2 + idx * 0.5);
      r.mesh.rotation.x = r.cfg.tiltX + Math.sin(scroll * Math.PI * 1.5 + idx) * 0.32 + pointerY * 0.14;
      r.mesh.rotation.y = r.cfg.tiltY + pointerX * 0.18;
      r.mesh.scale.setScalar(ringExpand);
    });

    const fanOut = 1.0 + smoothstep(0.2, 0.75, scroll) * 0.38;
    shards.forEach((s) => {
      s.mesh.position.x = s.basePos.x * fanOut + pointerX * (0.35 + s.depthWeight * 0.65) * motionScale;
      s.mesh.position.y =
        s.basePos.y + Math.sin(t * s.speed + s.phase) * 0.26 - pointerY * (0.28 + s.depthWeight * 0.45) * motionScale;
      s.mesh.position.z = s.basePos.z + Math.cos(t * s.speed * 0.8 + s.phase) * 0.2;
      s.mesh.rotation.x += 0.003 * motionScale;
      s.mesh.rotation.y += 0.004 * motionScale;
    });

    particles.rotation.y = pointerX * 0.12 * motionScale + scroll * 0.28;
    particles.rotation.x = -pointerY * 0.09 * motionScale;

    renderer.render(scene, camera);
  }

  return { resize, render };
}
