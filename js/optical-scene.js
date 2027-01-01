import * as THREE from "three";

/**
 * 构建工作室柔光箱环境贴图（PMREM）
 * 保留大面积深邃暗部负空间，仅在关键方位布置柔光条，打造莱卡镜头级的锋利高光反射
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x030305);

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

  // 顶部窄幅暖象牙主柔光条
  addPanel(12, 2.2, 0xfff3e0, 2.6, [0, 9.0, 2.2]);
  // 顶部极细锐利高光刃（勾勒玻璃倒角）
  addPanel(15, 0.45, 0xffffff, 5.4, [0, 9.6, -1.8]);
  // 左侧冷银轮廓柔光条
  addPanel(1.6, 11, 0xbcd4ec, 2.4, [-10.0, 1.4, 2.4]);
  // 右下暖香槟微弱反光板
  addPanel(5.2, 1.8, 0xe6c8a2, 1.55, [8.8, -4.0, 4.0]);
  // 底部极暗吸收面
  addPanel(24, 24, 0x030305, 1.0, [0, -9.5, 0]);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  return rt;
}

/**
 * 精密双凸非球面光学镜片几何
 */
function createMeniscusLensGeometry(radius, centerThickness, edgeThickness, curveOffset, radialSegments = 96) {
  const pts = [];
  const steps = 28;
  const halfCenter = centerThickness * 0.5;
  const halfEdge = edgeThickness * 0.5;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * radius;
    const sag = Math.pow(t, 2) * (halfCenter - halfEdge) * 0.86 + Math.pow(t, 4) * (halfCenter - halfEdge) * 0.14;
    const y = halfCenter - sag + curveOffset * (1 - t * t);
    pts.push(new THREE.Vector2(r, y));
  }

  pts.push(new THREE.Vector2(radius, halfEdge * 0.88));
  pts.push(new THREE.Vector2(radius, -halfEdge * 0.88));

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
 * 倒角精密环（拉丝钛金镜框与烟熏晶体光环）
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
 * 深邃暗调焦散光场（去掉厚重网格，仅留丝绸般克制的暖香槟与冷银焦散光束 + 极细光学圆弧）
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
      vec2 p = (vUv - 0.5) * vec2(2.8, 1.8);
      float t = uTime * mix(0.2, 0.025, uStill);

      vec2 q = p - uPointer * 0.12;
      float angle = -0.38 + uScroll * 0.56;
      mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
      vec2 rq = rot * q;

      // 丝绸主暖香槟焦散带（高对比、收窄光芯，周围保持深邃近黑）
      float wave1 = sin(rq.x * 1.9 + t * 0.8) * 0.17 + cos(rq.x * 0.85 - t * 0.4) * 0.11;
      float d1 = abs(rq.y - wave1 + 0.08);
      float ribbonWarm = exp(-d1 * 11.5) * 0.34 + exp(-d1 * 38.0) * 0.46;

      // 次冷银光学折射丝带
      float wave2 = cos(rq.x * 1.55 - t * 0.62 + 1.2) * 0.21;
      float d2 = abs(rq.y - wave2 - 0.34);
      float ribbonCool = exp(-d2 * 9.5) * 0.24 + exp(-d2 * 30.0) * 0.26;

      // 极细暖象牙锐利光丝（透过凸镜时展现精准弯曲与微弱色散）
      float wave3 = sin(rq.x * 2.5 - t * 0.48 + 2.1) * 0.09;
      float d3 = abs(rq.y - wave3 + 0.26);
      float hairlineBeam = exp(-d3 * 58.0) * 0.38;

      // 仅保留一道极微弱的同心光学细弧，绝不喧宾夺主
      float r = length(p);
      float radialFade = exp(-dot(p, p) * 0.68);
      float subtleArc = exp(-abs(r - 0.92) * 190.0) * 0.075 * radialFade;

      vec3 baseCol = vec3(0.014, 0.015, 0.021);
      vec3 warmCol = vec3(0.92, 0.80, 0.64);
      vec3 coolCol = vec3(0.66, 0.77, 0.90);
      vec3 ivoryCol = vec3(0.96, 0.93, 0.88);

      float stillnessAtten = mix(1.0, 0.58, smoothstep(0.76, 1.0, uScroll));

      vec3 col = baseCol;
      col += warmCol * ribbonWarm * 0.68 * radialFade * stillnessAtten;
      col += coolCol * ribbonCool * 0.52 * radialFade * stillnessAtten;
      col += ivoryCol * hairlineBeam * 0.58 * radialFade * stillnessAtten;
      col += ivoryCol * subtleArc;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const geo = new THREE.PlaneGeometry(15.0, 9.6);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: true
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -3.6);
  return { mesh, uniforms };
}

/**
 * 极克制的光学焦心（平滑高斯光晕，避免平面实心圆点感）
 */
function createFocalFilament() {
  const group = new THREE.Group();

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
        vec2 uv = (vUv - 0.5) * 2.0;
        float d = length(uv);
        float pulse = 0.92 + 0.08 * sin(uTime * mix(1.05, 0.14, uStill));

        // 极小晶莹焦心 + 细腻径向光晕 + 微弱光学十字星芒
        float pinpoint = exp(-d * d * 190.0) * 0.85;
        float innerGlow = exp(-d * 6.5) * 0.34;
        float outerGlow = exp(-d * 2.6) * 0.12;
        float crossFlare = (exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 4.5) + exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 4.5)) * 0.14;

        float alpha = (pinpoint + innerGlow + outerGlow + crossFlare) * smoothstep(1.0, 0.15, d) * pulse;
        vec3 col = mix(vec3(0.75, 0.84, 0.94), vec3(0.96, 0.88, 0.76), exp(-d * 2.8));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), haloMat);
  group.add(halo);

  return { group, halo, haloUniforms };
}

/**
 * 极克制的画廊微尘（100 颗，低透明度、多层 Z 景深）
 */
function createGalleryDust(count = 100) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10.5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 6.8;
    positions[i * 3 + 2] = -2.8 + Math.random() * 5.0;
    scales[i] = 0.45 + Math.random() * 1.05;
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
        float t = uTime * mix(0.16, 0.02, uStill);
        pos.y += sin(t + aPhase) * 0.08;
        pos.x += cos(t * 0.7 + aPhase * 1.3) * 0.06;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aScale * uPixelRatio * (10.5 / max(1.8, -mvPosition.z));
        vAlpha = 0.12 + 0.13 * sin(t * 1.3 + aPhase);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 2.2);
        gl_FragColor = vec4(vec3(0.92, 0.89, 0.84), soft * vAlpha);
      }
    `
  });

  return { points: new THREE.Points(geo, mat), uniforms };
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
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050507);

  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 45);
  camera.position.set(0, 0.08, isMobile ? 9.8 : 7.5);

  const envRT = buildStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  const backdrop = createLightFieldBackdrop();
  scene.add(backdrop.mesh);

  const keyLight = new THREE.DirectionalLight(0xf6e6d0, 2.25);
  keyLight.position.set(3.4, 4.4, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xb5cde6, 1.7);
  rimLight.position.set(-4.6, 1.8, 2.8);
  scene.add(rimLight);

  const accentPoint = new THREE.PointLight(0xead4b8, 2.2, 14, 1.8);
  accentPoint.position.set(1.8, -1.4, 3.4);
  scene.add(accentPoint);

  // 同轴精密光学镜组
  const assembly = new THREE.Group();
  scene.add(assembly);

  // 1. 前组非球面高透晶体主镜
  const frontLensGeo = createMeniscusLensGeometry(1.16, 0.56, 0.11, 0.17, 96);
  const frontLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    transmission: 0.98,
    opacity: 1,
    transparent: true,
    roughness: 0.022,
    metalness: 0,
    ior: 1.53,
    thickness: 2.4,
    dispersion: 0.62,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xfff6eb),
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.48,
    iridescenceIOR: 1.33,
    iridescenceThicknessRange: [140, 360],
    attenuationColor: new THREE.Color(0xf0e6d9),
    attenuationDistance: 7.2,
    envMapIntensity: 1.7
  });
  const frontLens = new THREE.Mesh(frontLensGeo, frontLensMat);
  assembly.add(frontLens);

  // 2. 拉丝钛金精密倒角主镜框
  const primaryBezelGeo = createBeveledRingGeometry(1.165, 1.235, 0.14, 0.022, 96);
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x1d1f26),
    metalness: 0.95,
    roughness: 0.2,
    envMapIntensity: 1.9
  });
  const primaryBezel = new THREE.Mesh(primaryBezelGeo, titaniumMat);
  assembly.add(primaryBezel);

  // 3. 烟熏光学晶体外环
  const outerRingGeo = createBeveledRingGeometry(1.34, 1.68, 0.18, 0.045, 96);
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf5f7fb),
    transmission: 0.94,
    transparent: true,
    roughness: 0.045,
    metalness: 0,
    ior: 1.58,
    thickness: 1.55,
    dispersion: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    iridescence: 0.38,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [160, 340],
    attenuationColor: new THREE.Color(0xbecde0),
    attenuationDistance: 4.0,
    envMapIntensity: 1.45
  });
  const outerRing = new THREE.Mesh(outerRingGeo, smokedGlassMat);
  outerRing.position.z = -0.36;
  assembly.add(outerRing);

  // 4. 极细香槟金属校准环
  const indexRingGeo = createBeveledRingGeometry(1.715, 1.74, 0.034, 0.008, 112);
  const champagneMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb89f80),
    metalness: 0.96,
    roughness: 0.17,
    envMapIntensity: 1.8
  });
  const indexRing = new THREE.Mesh(indexRingGeo, champagneMetalMat);
  indexRing.position.z = -0.36;
  assembly.add(indexRing);

  // 5. 后组副光学镜片
  const rearLensGeo = createMeniscusLensGeometry(0.82, 0.34, 0.08, -0.08, 84);
  const rearLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    transmission: 0.96,
    transparent: true,
    roughness: 0.03,
    metalness: 0,
    ior: 1.49,
    thickness: 1.4,
    dispersion: 0.4,
    clearcoat: 0.9,
    clearcoatRoughness: 0.03,
    iridescence: 0.32,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [120, 320],
    attenuationColor: new THREE.Color(0xe6d9c8),
    attenuationDistance: 6.0,
    envMapIntensity: 1.5
  });
  const rearLens = new THREE.Mesh(rearLensGeo, rearLensMat);
  rearLens.position.z = -0.78;
  assembly.add(rearLens);

  const rearBezelGeo = createBeveledRingGeometry(0.825, 0.87, 0.09, 0.015, 84);
  const rearBezel = new THREE.Mesh(rearBezelGeo, titaniumMat);
  rearBezel.position.z = -0.78;
  assembly.add(rearBezel);

  // 6. 镜组中心晶莹焦心
  const filament = createFocalFilament();
  filament.group.position.z = -0.42;
  assembly.add(filament.group);

  // 7. 极克制画廊微尘
  const dust = createGalleryDust(isMobile ? 68 : 100);
  scene.add(dust.points);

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

    const wMedium = smoothstep(0.14, 0.42, s) * (1 - smoothstep(0.50, 0.72, s));
    const wDepth = smoothstep(0.46, 0.72, s) * (1 - smoothstep(0.80, 0.98, s));
    const wStill = smoothstep(0.76, 1.0, s);

    const isNarrow = window.innerWidth <= 980;
    const desktopShift = isNarrow ? 0.14 : 1;

    // 留出充裕的建筑感负空间：首屏与各章节均不裁切镜片外环
    const baseZ = isNarrow ? 10.6 : 7.6;

    const baseCamX =
      0.0 +
      wMedium * (0.52 * desktopShift) +
      wDepth * (-1.38 * desktopShift) +
      wStill * 0.0;

    const baseCamY =
      (isNarrow ? -0.35 : -0.14) +
      wMedium * (-0.12) +
      wDepth * (0.26) +
      wStill * (0.24);

    const baseCamZ =
      baseZ +
      wMedium * (-0.85) +
      wDepth * (0.35) +
      wStill * (0.45);

    camera.position.set(
      baseCamX + px * 0.56,
      baseCamY - py * 0.34,
      baseCamZ
    );

    const lookX =
      wMedium * (0.24 * desktopShift) +
      wDepth * (-0.48 * desktopShift);
    const lookY = (isNarrow ? -0.22 : -0.06) + wStill * (-0.16);
    camera.lookAt(lookX, lookY, -0.25);

    const breathY = Math.sin(state.elapsed * 0.52) * 0.045 * motionScale;
    const breathRot = Math.cos(state.elapsed * 0.36) * 0.025 * motionScale;

    assembly.position.set(
      wMedium * (-0.18 * desktopShift) + wDepth * (0.42 * desktopShift),
      breathY + (isNarrow ? 0.32 : 0.14) + (wStill * 0.2),
      0
    );

    assembly.rotation.y =
      lerp(0.18, -0.36, wMedium) +
      wDepth * 0.78 +
      px * 0.24 +
      breathRot;
    assembly.rotation.x =
      lerp(-0.1, 0.14, wMedium) +
      wDepth * 0.08 +
      py * 0.18;
    assembly.rotation.z =
      Math.sin(state.elapsed * 0.22) * 0.03 * motionScale - s * 0.18;

    const explode = wDepth * 0.96 + wMedium * 0.22;
    frontLens.position.z = 0.06 + explode * 0.65;
    primaryBezel.position.z = 0.06 + explode * 0.65;

    outerRing.position.z = -0.34 - explode * 0.05;
    indexRing.position.z = -0.34 + explode * 0.28;
    outerRing.rotation.z = state.elapsed * 0.05 * motionScale + s * 0.8;

    rearLens.position.z = -0.74 - explode * 0.72;
    rearBezel.position.z = -0.74 - explode * 0.72;

    filament.group.position.z = -0.36 - explode * 0.14;
    filament.halo.lookAt(camera.position);

    keyLight.position.set(3.4 + px * 2.2, 4.4 - py * 1.6, 5.0);
    rimLight.position.set(-4.6 - px * 1.8, 1.8 + py * 1.4, 2.8);
    accentPoint.position.set(1.8 + px * 1.6, -1.4 - py * 1.2, 3.4);

    backdrop.mesh.position.x = lookX * 0.35 - px * 0.18;
    backdrop.mesh.position.y = lookY * 0.35 + py * 0.12;
    backdrop.uniforms.uTime.value = state.elapsed;
    backdrop.uniforms.uScroll.value = s;
    backdrop.uniforms.uPointer.value.set(px, py);
    backdrop.uniforms.uStill.value = state.stillBlend;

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
