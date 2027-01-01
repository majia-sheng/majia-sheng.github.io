import * as THREE from "three";

/**
 * 构建工作室柔光箱环境贴图（PMREM）
 * 让物理光学玻璃与拉丝钛金倒角拥有真实影棚级高光反射条纹
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040406);

  const addPanel = (w, h, color, intensity, pos, lookAt = [0, 0, 0]) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // 顶部主柔光箱（暖香槟象牙白）
  addPanel(14, 5.5, 0xfff3e2, 2.8, [0, 8.5, 2.5]);
  // 顶部细长锐利高光条（勾勒镜片边缘）
  addPanel(16, 0.7, 0xffffff, 5.2, [0, 9.2, -1.5]);
  // 左侧冷银轮廓柔光条
  addPanel(2.6, 12, 0xc4daf2, 2.6, [-9.5, 1.2, 2.8]);
  // 右下暖香槟反光板
  addPanel(6.5, 3.2, 0xe8caa5, 1.9, [8.5, -3.5, 4.2]);
  // 后方低亮度深银背光带
  addPanel(18, 2.0, 0x8ea4bd, 1.2, [0, 2.0, -10.0]);
  // 底部极暗吸收面，保持暗部深邃对比
  addPanel(24, 24, 0x050508, 1.0, [0, -9.0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  return rt;
}

/**
 * 精密双凸非球面光学镜片几何（LatheGeometry 绕 Y 轴生成，再旋转对齐 Z 轴）
 */
function createMeniscusLensGeometry(radius, centerThickness, edgeThickness, curveOffset, radialSegments = 96) {
  const pts = [];
  const steps = 28;
  const halfCenter = centerThickness * 0.5;
  const halfEdge = edgeThickness * 0.5;

  // 前表面：从中心 (r=0) 到外缘 (r=radius)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * radius;
    // 光学非球面平滑曲线
    const sag = Math.pow(t, 2) * (halfCenter - halfEdge) * 0.86 + Math.pow(t, 4) * (halfCenter - halfEdge) * 0.14;
    const y = halfCenter - sag + curveOffset * (1 - t * t);
    pts.push(new THREE.Vector2(r, y));
  }

  // 精密微小倒角边缘
  pts.push(new THREE.Vector2(radius, halfEdge * 0.88));
  pts.push(new THREE.Vector2(radius, -halfEdge * 0.88));

  // 后表面：从外缘回到中心
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const r = t * radius;
    const sag = Math.pow(t, 2) * (halfCenter - halfEdge) * 0.82 + Math.pow(t, 4) * (halfCenter - halfEdge) * 0.18;
    const y = -(halfCenter - sag) + curveOffset * 0.45 * (1 - t * t);
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 倒角精密环（用于拉丝钛金镜框与烟熏晶体光环）
 */
function createBeveledRingGeometry(innerR, outerR, depth, bevel, radialSegments = 96) {
  const hd = depth * 0.5;
  const b = Math.min(bevel, (outerR - innerR) * 0.35, hd * 0.45);
  const pts = [
    new THREE.Vector2(innerR + b, hd),
    new THREE.Vector2(outerR - b, hd),
    new THREE.Vector2(outerR, hd - b),
    new THREE.Vector2(outerR, -hd + b),
    new THREE.Vector2(outerR - b, -hd),
    new THREE.Vector2(innerR + b, -hd),
    new THREE.Vector2(innerR, -hd + b),
    new THREE.Vector2(innerR, hd - b),
    new THREE.Vector2(innerR + b, hd)
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 远景建筑级焦散光场平面（置于玻璃镜组之后，供物理折射与色散实时扭曲成像）
 */
function createLightFieldBackdrop() {
  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uStill: { value: 0 }
  };

  const vertexShader = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uScroll;
    uniform vec2 uPointer;
    uniform float uStill;

    void main() {
      vec2 p = (vUv - 0.5) * vec2(2.6, 1.65);
      float t = uTime * mix(0.22, 0.03, uStill);

      // 随光标与滚动缓慢漂移的光带坐标系
      vec2 q = p - uPointer * 0.14;
      float angle = -0.34 + uScroll * 0.52;
      mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
      vec2 rq = rot * q;

      // 主暖香槟焦散丝带
      float wave1 = sin(rq.x * 2.1 + t * 0.85) * 0.18 + cos(rq.x * 0.9 - t * 0.45) * 0.12;
      float d1 = abs(rq.y - wave1 + 0.06);
      float ribbonWarm = exp(-d1 * 6.2) * 0.52 + exp(-d1 * 22.0) * 0.48;

      // 次冷银光学丝带
      float wave2 = cos(rq.x * 1.65 - t * 0.65 + 1.1) * 0.22;
      float d2 = abs(rq.y - wave2 - 0.28);
      float ribbonCool = exp(-d2 * 5.4) * 0.36 + exp(-d2 * 18.0) * 0.26;

      // 第三道极细暖象牙光丝（透过厚镜片时呈现极清晰折射位移）
      float wave3 = sin(rq.x * 2.8 - t * 0.52 + 2.4) * 0.1;
      float d3 = abs(rq.y - wave3 + 0.32);
      float hairlineBeam = exp(-d3 * 36.0) * 0.42;

      // 建筑级极微弱校准细线（被凸透镜物理放大弯曲）
      vec2 gridUv = p * 5.5;
      float gx = smoothstep(0.986, 1.0, abs(cos(gridUv.x * 3.14159)));
      float gy = smoothstep(0.986, 1.0, abs(cos(gridUv.y * 3.14159)));
      float radialFade = exp(-dot(p, p) * 0.58);
      float archLines = max(gx, gy) * 0.065 * radialFade;

      // 同心光学细圆环
      float r = length(p);
      float circleLine = exp(-abs(r - 0.72) * 140.0) * 0.14 + exp(-abs(r - 1.18) * 120.0) * 0.08;

      // 颜色混合（克制深黑基底 + 暖香槟与冷银）
      vec3 baseCol = vec3(0.018, 0.019, 0.026);
      vec3 warmCol = vec3(0.91, 0.80, 0.66);
      vec3 coolCol = vec3(0.68, 0.78, 0.89);
      vec3 ivoryCol = vec3(0.95, 0.92, 0.87);

      // 随滚动在第四章归于静谧
      float stillnessAtten = mix(1.0, 0.62, smoothstep(0.76, 1.0, uScroll));

      vec3 col = baseCol;
      col += warmCol * ribbonWarm * 0.72 * radialFade * stillnessAtten;
      col += coolCol * ribbonCool * 0.56 * radialFade * stillnessAtten;
      col += ivoryCol * hairlineBeam * 0.62 * radialFade * stillnessAtten;
      col += ivoryCol * (archLines + circleLine * radialFade);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const geo = new THREE.PlaneGeometry(13.5, 8.6);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: true
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -3.4);
  return { mesh, uniforms };
}

/**
 * 克制的焦心微光（非夸张白球，而是如精密光学仪器中心的一点暖象牙焦点）
 */
function createFocalFilament() {
  const group = new THREE.Group();

  const coreGeo = new THREE.SphereGeometry(0.075, 32, 32);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf6ead8)
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  const haloUniforms = {
    uTime: { value: 0 },
    uStill: { value: 0 }
  };

  const haloMat = new THREE.ShaderMaterial({
    uniforms: haloUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uStill;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float pulse = 0.94 + 0.06 * sin(uTime * mix(1.1, 0.15, uStill));
        float inner = exp(-d * 5.2) * 0.42;
        float outer = exp(-d * 2.1) * 0.14;
        float alpha = (inner + outer) * smoothstep(1.0, 0.18, d) * pulse;
        vec3 col = mix(vec3(0.76, 0.84, 0.93), vec3(0.95, 0.86, 0.74), exp(-d * 2.4));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), haloMat);
  group.add(halo);

  return { group, halo, haloUniforms };
}

/**
 * 极克制的画廊微尘（仅 110 颗，低透明度、多层 Z 景深）
 */
function createGalleryDust(count = 110) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const spreadX = (Math.random() - 0.5) * 9.5;
    const spreadY = (Math.random() - 0.5) * 6.2;
    const spreadZ = -2.6 + Math.random() * 4.8;
    positions[i * 3] = spreadX;
    positions[i * 3 + 1] = spreadY;
    positions[i * 3 + 2] = spreadZ;
    scales[i] = 0.5 + Math.random() * 1.15;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uStill: { value: 0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uStill;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float t = uTime * mix(0.18, 0.02, uStill);
        pos.y += sin(t + aPhase) * 0.08;
        pos.x += cos(t * 0.7 + aPhase * 1.3) * 0.06;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aScale * uPixelRatio * (11.5 / max(1.6, -mvPosition.z));
        vAlpha = 0.14 + 0.14 * sin(t * 1.4 + aPhase);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 2.2);
        vec3 col = vec3(0.92, 0.89, 0.84);
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  return { points, uniforms };
}

export function initOpticalScene(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
  } catch {
    return null;
  }

  const isMobile = window.matchMedia("(max-width: 768px)").matches || navigator.maxTouchPoints > 0;
  const maxDpr = isMobile ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050507);

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 40);
  camera.position.set(0, 0.08, 6.2);

  // 影棚柔光箱环境贴图
  const envRT = buildStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // 远景焦散光场（置于镜组后方，供物理折射成像）
  const backdrop = createLightFieldBackdrop();
  scene.add(backdrop.mesh);

  // 克制的光源系统（随光标缓慢滑动，在镜片与倒角金属上形成流动高光）
  const keyLight = new THREE.DirectionalLight(0xf6e6d0, 2.2);
  keyLight.position.set(3.2, 4.2, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xb5cde6, 1.65);
  rimLight.position.set(-4.5, 1.8, 2.6);
  scene.add(rimLight);

  const accentPoint = new THREE.PointLight(0xead4b8, 2.4, 14, 1.8);
  accentPoint.position.set(1.8, -1.4, 3.2);
  scene.add(accentPoint);

  // 同轴精密光学镜组
  const assembly = new THREE.Group();
  scene.add(assembly);

  // 1. 前组非球面高透晶体主镜（物理折射 + 色散 + 薄膜干涉）
  const frontLensGeo = createMeniscusLensGeometry(1.18, 0.56, 0.11, 0.16, 96);
  const frontLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    transmission: 0.98,
    opacity: 1,
    transparent: true,
    roughness: 0.024,
    metalness: 0,
    ior: 1.52,
    thickness: 2.35,
    dispersion: 0.58,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xfff6eb),
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.44,
    iridescenceIOR: 1.33,
    iridescenceThicknessRange: [140, 360],
    attenuationColor: new THREE.Color(0xf1e8dc),
    attenuationDistance: 7.5,
    envMapIntensity: 1.65
  });
  const frontLens = new THREE.Mesh(frontLensGeo, frontLensMat);
  assembly.add(frontLens);

  // 2. 拉丝钛金精密倒角主镜框
  const primaryBezelGeo = createBeveledRingGeometry(1.185, 1.255, 0.14, 0.022, 96);
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x1f2128),
    metalness: 0.94,
    roughness: 0.21,
    envMapIntensity: 1.85
  });
  const primaryBezel = new THREE.Mesh(primaryBezelGeo, titaniumMat);
  assembly.add(primaryBezel);

  // 3. 烟熏光学晶体外环（同轴第二层）
  const outerRingGeo = createBeveledRingGeometry(1.36, 1.72, 0.18, 0.045, 96);
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf6f8fb),
    transmission: 0.94,
    transparent: true,
    roughness: 0.048,
    metalness: 0,
    ior: 1.58,
    thickness: 1.55,
    dispersion: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.36,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [160, 340],
    attenuationColor: new THREE.Color(0xc2d1e0),
    attenuationDistance: 4.2,
    envMapIntensity: 1.4
  });
  const outerRing = new THREE.Mesh(outerRingGeo, smokedGlassMat);
  outerRing.position.z = -0.36;
  assembly.add(outerRing);

  // 4. 极细香槟金属校准环
  const indexRingGeo = createBeveledRingGeometry(1.755, 1.78, 0.035, 0.008, 112);
  const champagneMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb29a7c),
    metalness: 0.96,
    roughness: 0.18,
    envMapIntensity: 1.75
  });
  const indexRing = new THREE.Mesh(indexRingGeo, champagneMetalMat);
  indexRing.position.z = -0.36;
  assembly.add(indexRing);

  // 5. 后组副光学镜片（在第三章景深展开时清晰显现纵深层次）
  const rearLensGeo = createMeniscusLensGeometry(0.84, 0.34, 0.08, -0.08, 84);
  const rearLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    transmission: 0.96,
    transparent: true,
    roughness: 0.032,
    metalness: 0,
    ior: 1.49,
    thickness: 1.4,
    dispersion: 0.38,
    clearcoat: 0.9,
    clearcoatRoughness: 0.03,
    iridescence: 0.3,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [120, 320],
    attenuationColor: new THREE.Color(0xe6d9c8),
    attenuationDistance: 6.0,
    envMapIntensity: 1.45
  });
  const rearLens = new THREE.Mesh(rearLensGeo, rearLensMat);
  rearLens.position.z = -0.78;
  assembly.add(rearLens);

  const rearBezelGeo = createBeveledRingGeometry(0.845, 0.89, 0.09, 0.015, 84);
  const rearBezel = new THREE.Mesh(rearBezelGeo, titaniumMat);
  rearBezel.position.z = -0.78;
  assembly.add(rearBezel);

  // 6. 镜组中心克制暖象牙光核
  const filament = createFocalFilament();
  filament.group.position.z = -0.42;
  assembly.add(filament.group);

  // 7. 极克制画廊微尘
  const dust = createGalleryDust(isMobile ? 75 : 110);
  scene.add(dust.points);

  // 状态量（帧率无关阻尼）
  const state = {
    targetPointerX: 0,
    targetPointerY: 0,
    pointerX: 0,
    pointerY: 0,
    targetScroll: 0,
    scroll: 0,
    stillMode: false,
    stillBlend: 0,
    elapsed: 0
  };

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const lerp = (a, b, t) => a + (b - a) * t;

  let rafId = 0;
  let lastNow = performance.now();

  const renderFrame = (now) => {
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min((now - lastNow) * 0.001, 0.05);
    lastNow = now;

    // 帧率无关指数阻尼
    const ptrDamp = 1 - Math.exp(-2.8 * dt);
    const scrDamp = 1 - Math.exp(-4.4 * dt);
    const stillDamp = 1 - Math.exp(-3.2 * dt);

    state.pointerX += (state.targetPointerX - state.pointerX) * ptrDamp;
    state.pointerY += (state.targetPointerY - state.pointerY) * ptrDamp;
    state.scroll += (state.targetScroll - state.scroll) * scrDamp;
    state.stillBlend += ((state.stillMode ? 1 : 0) - state.stillBlend) * stillDamp;

    const motionScale = 1 - state.stillBlend * 0.88;
    state.elapsed += dt * (1 - state.stillBlend * 0.85);

    const s = state.scroll;
    const px = state.pointerX * motionScale;
    const py = state.pointerY * motionScale;

    // 四章连续运镜编排（无突兀跳变）
    // 第一章 (0.00): 居中略偏上的经典光学构图
    // 第二章 (0.35): 推近并微侧，展现玻璃边缘折射、色散与拉丝高光，同时镜组微向左移让出右侧卡片
    // 第三章 (0.68): 侧四分之三建筑视角，镜组沿 Z 轴层叠展开，略偏右让出左侧规格面板
    // 第四章 (1.00): 镜组归拢同轴，镜头徐缓拉远回归居中静谧
    const wMedium = smoothstep(0.14, 0.42, s) * (1 - smoothstep(0.50, 0.72, s));
    const wDepth = smoothstep(0.46, 0.72, s) * (1 - smoothstep(0.80, 0.98, s));
    const wStill = smoothstep(0.76, 1.0, s);

    const desktopShift = window.innerWidth > 980 ? 1 : 0.18;

    const baseCamX =
      0.0 +
      wMedium * (0.65 * desktopShift) +
      wDepth * (-1.35 * desktopShift) +
      wStill * 0.0;

    const baseCamY =
      0.1 +
      wMedium * (-0.18) +
      wDepth * (0.28) +
      wStill * (0.22);

    const baseCamZ =
      (isMobile ? 7.3 : 6.1) +
      wMedium * (-1.05) +
      wDepth * (0.35) +
      wStill * (0.45);

    camera.position.set(
      baseCamX + px * 0.58,
      baseCamY - py * 0.36,
      baseCamZ
    );

    const lookX =
      wMedium * (0.38 * desktopShift) +
      wDepth * (-0.52 * desktopShift);
    const lookY = wStill * (-0.14);
    camera.lookAt(lookX, lookY, -0.25);

    // 镜组缓慢呼吸与视差倾角
    const breathY = Math.sin(state.elapsed * 0.55) * 0.045 * motionScale;
    const breathRot = Math.cos(state.elapsed * 0.38) * 0.025 * motionScale;

    assembly.position.set(
      wMedium * (-0.28 * desktopShift) + wDepth * (0.38 * desktopShift),
      breathY + (wStill * 0.22),
      0
    );

    assembly.rotation.y =
      lerp(0.14, -0.34, wMedium) +
      wDepth * 0.76 +
      px * 0.24 +
      breathRot;
    assembly.rotation.x =
      lerp(-0.08, 0.14, wMedium) +
      wDepth * 0.06 +
      py * 0.18;
    assembly.rotation.z =
      Math.sin(state.elapsed * 0.22) * 0.03 * motionScale - s * 0.18;

    // 同轴镜组沿 Z 轴景深展开（第三章最显著，第四章归拢）
    const explode = wDepth * 0.92 + wMedium * 0.22;
    frontLens.position.z = 0.06 + explode * 0.62;
    primaryBezel.position.z = 0.06 + explode * 0.62;

    outerRing.position.z = -0.34 - explode * 0.05;
    indexRing.position.z = -0.34 + explode * 0.26;
    outerRing.rotation.z = state.elapsed * 0.05 * motionScale + s * 0.8;

    rearLens.position.z = -0.74 - explode * 0.68;
    rearBezel.position.z = -0.74 - explode * 0.68;

    filament.group.position.z = -0.36 - explode * 0.14;
    filament.halo.lookAt(camera.position);

    // 灯光随光标缓慢滑移，产生真实镜面扫光
    keyLight.position.set(3.2 + px * 2.2, 4.2 - py * 1.6, 4.8);
    rimLight.position.set(-4.5 - px * 1.8, 1.8 + py * 1.4, 2.6);
    accentPoint.position.set(1.8 + px * 1.6, -1.4 - py * 1.2, 3.2);

    // 背景焦散光场同步更新
    backdrop.mesh.position.x = lookX * 0.35 - px * 0.18;
    backdrop.mesh.position.y = lookY * 0.35 + py * 0.12;
    backdrop.uniforms.uTime.value = state.elapsed;
    backdrop.uniforms.uScroll.value = s;
    backdrop.uniforms.uPointer.value.set(px, py);
    backdrop.uniforms.uStill.value = state.stillBlend;

    // 光核与微尘同步
    filament.haloUniforms.uTime.value = state.elapsed;
    filament.haloUniforms.uStill.value = state.stillBlend;
    dust.uniforms.uTime.value = state.elapsed;
    dust.uniforms.uStill.value = state.stillBlend;
    dust.points.rotation.y = px * 0.08 + s * 0.18;
    dust.points.rotation.x = py * 0.05;

    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dust.uniforms.uPixelRatio.value = dpr;
  };

  window.addEventListener("resize", resize);
  rafId = requestAnimationFrame(renderFrame);

  return {
    setPointer(nx, ny) {
      state.targetPointerX = Math.max(-1, Math.min(1, nx));
      state.targetPointerY = Math.max(-1, Math.min(1, ny));
    },
    setScroll(progress) {
      state.targetScroll = Math.max(0, Math.min(1, progress));
    },
    setStillMode(isStill) {
      state.stillMode = Boolean(isStill);
    },
    getSmoothedScroll() {
      return state.scroll;
    },
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      envRT.dispose();
      renderer.dispose();
    }
  };
}
