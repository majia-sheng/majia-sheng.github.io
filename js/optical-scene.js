import * as THREE from "three";

const MODE_PRESETS = {
  sunk: {
    sunAngle: 0.55,
    cityBoost: 1.0,
    fluxBoost: 1.0,
    atmoTint: new THREE.Color(0x5bb2ff),
    twilightTint: new THREE.Color(0xf0a85b),
    bgTint: new THREE.Color(0x0b1526),
    dispersion: 0.42
  },
  night: {
    sunAngle: 2.35,
    cityBoost: 1.85,
    fluxBoost: 0.92,
    atmoTint: new THREE.Color(0x4b8fe8),
    twilightTint: new THREE.Color(0xffb45c),
    bgTint: new THREE.Color(0x130e19),
    dispersion: 0.36
  },
  flux: {
    sunAngle: 1.15,
    cityBoost: 1.25,
    fluxBoost: 2.15,
    atmoTint: new THREE.Color(0x6fd8ff),
    twilightTint: new THREE.Color(0x9ec9ea),
    bgTint: new THREE.Color(0x08192a),
    dispersion: 0.58
  },
  void: {
    sunAngle: -0.35,
    cityBoost: 0.72,
    fluxBoost: 0.68,
    atmoTint: new THREE.Color(0x8bb6e8),
    twilightTint: new THREE.Color(0xd8c3a5),
    bgTint: new THREE.Color(0x06080f),
    dispersion: 0.68
  }
};

function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x03050a);

  const addPanel = (color, intensity, pos, rot, w, h) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  addPanel(0xf6f0e6, 2.8, [7.5, 5.5, 6.0], [-0.45, -0.75, 0], 7.0, 2.4);
  addPanel(0x8ac4f4, 2.1, [-8.5, 2.2, 4.0], [0, 1.15, 0], 6.5, 3.2);
  addPanel(0xe8c492, 1.6, [2.0, -6.8, 3.0], [1.25, 0, 0], 8.0, 1.6);
  addPanel(0xffffff, 1.4, [0, 9.0, -3.5], [1.45, 0, 0], 9.0, 1.4);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT;
}

function createMeniscusLensGeometry(radius, centerThickness, edgeThickness, curveOffset, radialSegments = 88) {
  const pts = [];
  const steps = 26;
  const halfCenter = centerThickness * 0.5;
  const halfEdge = edgeThickness * 0.5;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * radius;
    const dome = (1 - t * t) * (halfCenter - halfEdge);
    const curve = t * t * curveOffset;
    pts.push(new THREE.Vector2(r, halfEdge + dome + curve));
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const r = t * radius;
    const dome = (1 - t * t) * (halfCenter - halfEdge);
    const curve = t * t * curveOffset * 0.55;
    pts.push(new THREE.Vector2(r, -(halfEdge + dome) + curve));
  }

  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledRingGeometry(innerR, outerR, depth, bevel, radialSegments = 96) {
  const hd = depth * 0.5;
  const b = Math.min(bevel, (outerR - innerR) * 0.35, hd * 0.45);
  const pts = [
    new THREE.Vector2(innerR + b, -hd),
    new THREE.Vector2(outerR - b, -hd),
    new THREE.Vector2(outerR, -hd + b),
    new THREE.Vector2(outerR, hd - b),
    new THREE.Vector2(outerR - b, hd),
    new THREE.Vector2(innerR + b, hd),
    new THREE.Vector2(innerR, hd - b),
    new THREE.Vector2(innerR, -hd + b),
    new THREE.Vector2(innerR + b, -hd)
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createSpaceBackdrop() {
  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uVelocity: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uBgTint: { value: MODE_PRESETS.sunk.bgTint.clone() },
    uAtmoTint: { value: MODE_PRESETS.sunk.atmoTint.clone() }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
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
      uniform float uScroll;
      uniform float uVelocity;
      uniform vec2 uPointer;
      uniform vec3 uBgTint;
      uniform vec3 uAtmoTint;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 p = vUv - 0.5;
        vec2 ptr = uPointer * 0.08;
        float dist = length(p - ptr * 0.4);

        vec3 base = vec3(0.011, 0.015, 0.028);
        base += uBgTint * smoothstep(0.95, 0.08, dist) * 0.85;

        // 流动光学焦散丝带
        float wave1 = sin(p.x * 5.2 - uTime * 0.16 + uScroll * 4.2 + noise(p * 3.0) * 1.4);
        float wave2 = cos(p.y * 4.6 + p.x * 2.1 + uTime * 0.12 - uScroll * 3.0);
        float caustic = smoothstep(0.35, 1.0, wave1 * wave2);

        vec3 warmCaustic = vec3(0.92, 0.78, 0.56) * caustic * (0.045 + uVelocity * 0.08);
        vec3 coolCaustic = uAtmoTint * pow(max(0.0, 1.0 - dist * 1.35), 2.4) * (0.11 + uVelocity * 0.12);

        // 轻微径向镜头色散光晕
        float ring = exp(-pow((dist - 0.34 - uVelocity * 0.04) * 9.0, 2.0));
        vec3 prism = vec3(0.55, 0.82, 1.0) * ring * (0.04 + uVelocity * 0.09);

        vec3 col = base + warmCaustic + coolCaustic + prism;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(58, 36), mat);
  mesh.position.set(0, 0, -14);
  return { mesh, uniforms };
}

function createEarthSystem(radius = 1.46) {
  const group = new THREE.Group();

  const earthUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.75, 0.25, 0.61).normalize() },
    uCityBoost: { value: 1.0 },
    uAtmoTint: { value: MODE_PRESETS.sunk.atmoTint.clone() },
    uTwilightTint: { value: MODE_PRESETS.sunk.twilightTint.clone() },
    uVelocity: { value: 0 },
    uGraticule: { value: 0.32 }
  };

  const earthMat = new THREE.ShaderMaterial({
    uniforms: earthUniforms,
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uCityBoost;
      uniform vec3 uAtmoTint;
      uniform vec3 uTwilightTint;
      uniform float uVelocity;
      uniform float uGraticule;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x),
            f.y
          ),
          mix(
            mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * noise3(p);
          p = p * 2.07 + vec3(13.1, -7.4, 5.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // 大陆与洋盆程序地貌
        float cont = fbm(p * 2.25 + vec3(0.35, -0.18, 0.62));
        float detail = fbm(p * 6.8 + vec3(-1.4, 2.1, 0.5));
        float elevation = cont + (detail - 0.5) * 0.16;

        float landMask = smoothstep(0.495, 0.535, elevation);
        float coastalShelf = smoothstep(0.41, 0.505, elevation) * (1.0 - landMask);
        float ridge = smoothstep(0.58, 0.76, elevation);

        // 克制高端深色行星配色：深邃钴蓝海洋 + 建筑感玄石微暖陆地
        vec3 deepOcean = vec3(0.018, 0.052, 0.115);
        vec3 shallowOcean = vec3(0.042, 0.135, 0.235);
        vec3 oceanCol = mix(deepOcean, shallowOcean, coastalShelf);

        vec3 landLow = vec3(0.068, 0.088, 0.112);
        vec3 landHigh = vec3(0.165, 0.175, 0.188);
        vec3 landCol = mix(landLow, landHigh, ridge);

        // 极地微霜
        float polar = smoothstep(0.76, 0.94, abs(p.y) + (detail - 0.5) * 0.12);
        landCol = mix(landCol, vec3(0.52, 0.60, 0.68), polar * 0.55);

        vec3 surface = mix(oceanCol, landCol, landMask);

        // 漂移平流云带
        float cloudShift = uTime * 0.015;
        vec3 cp = vec3(
          p.x * cos(cloudShift) - p.z * sin(cloudShift),
          p.y * 1.15,
          p.x * sin(cloudShift) + p.z * cos(cloudShift)
        );
        float cBase = fbm(cp * 3.8 + vec3(0.0, p.y * 1.9, 0.0));
        float cDetail = noise3(cp * 14.0 + vec3(uTime * 0.03, 0.0, 0.0));
        float clouds = smoothstep(0.57, 0.84, cBase * 0.76 + cDetail * 0.28);

        // 晨昏线光照
        float ndotl = dot(N, L);
        float dayFactor = smoothstep(-0.14, 0.30, ndotl);
        float nightFactor = smoothstep(0.16, -0.22, ndotl);
        float twilightBand = exp(-pow((ndotl + 0.02) * 5.6, 2.0));

        // 海洋镜面掠射高光
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 46.0) * (1.0 - landMask) * (1.0 - clouds * 0.85);
        vec3 oceanSpec = mix(vec3(0.78, 0.90, 1.0), uTwilightTint, twilightBand * 0.7) * spec * 0.72 * dayFactor;

        // 白昼表面与云层
        vec3 litSurface = surface * (0.06 + dayFactor * 1.05);
        litSurface *= (1.0 - clouds * 0.22);
        vec3 cloudLit = mix(vec3(0.68, 0.79, 0.92), uTwilightTint * 1.1, twilightBand * 0.85);
        litSurface = mix(litSurface, cloudLit, clouds * (0.06 + dayFactor * 0.36));
        litSurface += oceanSpec;

        // 暮线琥珀散射余晖
        litSurface += uTwilightTint * twilightBand * (0.16 + clouds * 0.14);

        // 夜面城市灯光集群（沿海岸与大陆走廊分布）
        float coastZone = smoothstep(0.495, 0.535, elevation) * (1.0 - smoothstep(0.57, 0.68, elevation));
        float metroMacro = smoothstep(0.56, 0.78, noise3(p * 13.0 + vec3(2.3, -1.7, 0.9)));
        float metroFine = pow(max(0.0, noise3(p * 42.0 + vec3(-4.1, 1.2, 3.7))), 4.8);
        float metroSpark = pow(max(0.0, noise3(p * 92.0)), 6.5);
        float shimmer = 0.86 + 0.14 * sin(uTime * 2.0 + p.x * 36.0 + p.z * 30.0);

        float cityMask = landMask * (coastZone * 1.1 + 0.22) * (metroMacro * 0.35 + metroFine * 1.6 + metroSpark * 3.4);
        cityMask *= (1.0 - polar * 0.92) * (1.0 - clouds * 0.48) * nightFactor * shimmer;

        vec3 cityColor = mix(vec3(0.94, 0.56, 0.20), vec3(1.0, 0.88, 0.64), clamp(metroSpark * 2.2 + 0.18, 0.0, 1.0));
        litSurface += cityColor * cityMask * 1.55 * uCityBoost;

        // 极细轨道经纬刻度线（仅在边缘显现，保持精密光学仪表感）
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);
        float latLine = smoothstep(0.985, 0.998, abs(cos(lat * 6.0)));
        float lonLine = smoothstep(0.992, 0.999, abs(cos(lon * 12.0)));
        float grat = max(latLine, lonLine) * (1.0 - polar * 0.75) * fresnel * uGraticule;
        litSurface += vec3(0.68, 0.85, 1.0) * grat * 0.34;

        // 表面瑞利边缘散射
        float rimLight = smoothstep(-0.35, 0.65, ndotl);
        vec3 rimCol = mix(uAtmoTint * 0.65, uAtmoTint * 1.25, rimLight);
        rimCol = mix(rimCol, uTwilightTint, twilightBand * 0.55);
        litSurface += rimCol * fresnel * (0.58 + uVelocity * 0.35);

        gl_FragColor = vec4(litSurface, 1.0);
      }
    `
  });

  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 96), earthMat);
  group.add(earthMesh);

  // 外层瑞利 / 米氏大气散射薄壳
  const atmoUniforms = {
    uSunDir: earthUniforms.uSunDir,
    uAtmoTint: earthUniforms.uAtmoTint,
    uTwilightTint: earthUniforms.uTwilightTint,
    uVelocity: earthUniforms.uVelocity
  };

  const atmoMat = new THREE.ShaderMaterial({
    uniforms: atmoUniforms,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      uniform vec3 uSunDir;
      uniform vec3 uAtmoTint;
      uniform vec3 uTwilightTint;
      uniform float uVelocity;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float viewRim = max(0.0, dot(-N, V));
        float halo = pow(clamp(0.72 - viewRim, 0.0, 1.0), 2.8) * 1.9;
        float sunSide = smoothstep(-0.45, 0.65, dot(N, L));
        float twilight = exp(-pow((dot(N, L) + 0.05) * 4.5, 2.0));

        vec3 col = mix(uAtmoTint * 0.45, uAtmoTint * 1.3, sunSide);
        col = mix(col, uTwilightTint * 1.15, twilight * 0.52);

        // 滑动速度引发极轻微光学色散增益
        col.r += halo * uVelocity * 0.14;
        col.b += halo * uVelocity * 0.22;

        float alpha = clamp(halo * (0.38 + sunSide * 0.62 + uVelocity * 0.28), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.135, 72, 72), atmoMat);
  group.add(atmoMesh);

  // 16 个全球轨道枢纽 + 28 道大圆脉冲光弧（合并单次 Draw Call）
  const hubsLatLon = [
    [31.2, 121.5],  // 上海
    [35.7, 139.7],  // 东京
    [1.35, 103.8],  // 新加坡
    [51.5, -0.12],  // 伦敦
    [40.7, -74.0],  // 纽约
    [37.8, -122.4], // 旧金山
    [50.1, 8.68],   // 法兰克福
    [25.2, 55.3],   // 迪拜
    [-33.9, 151.2], // 悉尼
    [-23.5, -46.6], // 圣保罗
    [-26.2, 28.0],  // 约翰内斯堡
    [64.1, -21.9],  // 雷克雅未克
    [19.1, 72.9],   // 孟买
    [37.6, 127.0],  // 首尔
    [34.0, -118.2], // 洛杉矶
    [47.4, 8.54]    // 苏黎世
  ];

  const latLonToVec3 = (lat, lon, r) => {
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon + 180);
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  };

  const hubVecs = hubsLatLon.map(([lat, lon]) => latLonToVec3(lat, lon, radius * 1.006));

  // 枢纽微光信标
  const hubPos = new Float32Array(hubVecs.length * 3);
  const hubSeed = new Float32Array(hubVecs.length);
  hubVecs.forEach((v, i) => {
    hubPos[i * 3] = v.x;
    hubPos[i * 3 + 1] = v.y;
    hubPos[i * 3 + 2] = v.z;
    hubSeed[i] = i * 0.618;
  });
  const hubGeo = new THREE.BufferGeometry();
  hubGeo.setAttribute("position", new THREE.BufferAttribute(hubPos, 3));
  hubGeo.setAttribute("aSeed", new THREE.BufferAttribute(hubSeed, 1));

  const hubUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uFluxBoost: { value: 1.0 }
  };
  const hubMat = new THREE.ShaderMaterial({
    uniforms: hubUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying float vPulse;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uFluxBoost;
      void main() {
        vPulse = 0.65 + 0.35 * sin(uTime * 2.4 + aSeed * 6.2831);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (18.0 + uFluxBoost * 7.0) * vPulse * uPixelRatio / max(-mv.z, 1.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vPulse;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.18, 0.0, d);
        float ring = exp(-pow((d - 0.32) * 14.0, 2.0)) * 0.55;
        vec3 col = mix(vec3(0.66, 0.86, 1.0), vec3(1.0, 0.86, 0.62), core);
        gl_FragColor = vec4(col, (core + ring) * vPulse);
      }
    `
  });
  const hubPoints = new THREE.Points(hubGeo, hubMat);
  group.add(hubPoints);

  // 28 道洲际大圆光弧
  const pairs = [
    [0, 1], [0, 2], [0, 3], [0, 5], [0, 7], [0, 12], [0, 13],
    [1, 5], [1, 8], [1, 14], [2, 8], [2, 12], [2, 7],
    [3, 4], [3, 6], [3, 7], [3, 11], [3, 10],
    [4, 5], [4, 9], [4, 14], [4, 15],
    [5, 14], [6, 15], [6, 7], [7, 10], [7, 12], [9, 10]
  ];

  const segsPerArc = 48;
  const arcPositions = [];
  const arcProgress = [];
  const arcSeeds = [];
  const arcTiers = [];
  const arcIndices = [];

  let vertexCursor = 0;
  pairs.forEach(([aIdx, bIdx], idx) => {
    const start = hubVecs[aIdx].clone().normalize();
    const end = hubVecs[bIdx].clone().normalize();
    const angle = start.angleTo(end);
    const arcLift = Math.min(0.62, 0.14 + angle * 0.24);
    const seed = (idx * 0.371) % 1.0;
    const tier = idx % 3 === 0 ? 1.0 : 0.0;

    for (let s = 0; s <= segsPerArc; s++) {
      const t = s / segsPerArc;
      const dir = new THREE.Vector3().copy(start).lerp(end, t).normalize();
      const lift = Math.sin(Math.PI * t) * arcLift;
      const pt = dir.multiplyScalar(radius * 1.008 + lift);

      arcPositions.push(pt.x, pt.y, pt.z);
      arcProgress.push(t);
      arcSeeds.push(seed);
      arcTiers.push(tier);

      if (s < segsPerArc) {
        arcIndices.push(vertexCursor + s, vertexCursor + s + 1);
      }
    }
    vertexCursor += segsPerArc + 1;
  });

  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute("position", new THREE.Float32BufferAttribute(arcPositions, 3));
  arcGeo.setAttribute("aProgress", new THREE.Float32BufferAttribute(arcProgress, 1));
  arcGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(arcSeeds, 1));
  arcGeo.setAttribute("aTier", new THREE.Float32BufferAttribute(arcTiers, 1));
  arcGeo.setIndex(arcIndices);

  const arcUniforms = {
    uTime: { value: 0 },
    uVelocity: { value: 0 },
    uFluxBoost: { value: 1.0 },
    uAtmoTint: earthUniforms.uAtmoTint
  };

  const arcMat = new THREE.ShaderMaterial({
    uniforms: arcUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aProgress;
      attribute float aSeed;
      attribute float aTier;
      varying float vProgress;
      varying float vSeed;
      varying float vTier;
      void main() {
        vProgress = aProgress;
        vSeed = aSeed;
        vTier = aTier;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vProgress;
      varying float vSeed;
      varying float vTier;
      uniform float uTime;
      uniform float uVelocity;
      uniform float uFluxBoost;
      uniform vec3 uAtmoTint;

      void main() {
        float speed = (0.28 + vSeed * 0.22) * (1.0 + uVelocity * 2.8 + (uFluxBoost - 1.0) * 0.45);
        float p1 = fract(vProgress - uTime * speed + vSeed * 3.1);
        float p2 = fract(vProgress - uTime * speed * 0.72 + vSeed * 5.7 + 0.5);

        float packet1 = smoothstep(0.24, 0.0, p1) * smoothstep(0.0, 0.025, p1);
        float packet2 = smoothstep(0.18, 0.0, p2) * smoothstep(0.0, 0.02, p2);
        float pulse = max(packet1, packet2 * 0.85);

        float edgeFade = sin(vProgress * 3.14159265);
        float baseLine = (0.18 + uFluxBoost * 0.09) * edgeFade;
        float alpha = (baseLine + pulse * (0.95 + uFluxBoost * 0.42 + uVelocity * 0.5)) * edgeFade;

        vec3 iceCol = mix(uAtmoTint, vec3(0.92, 0.97, 1.0), pulse * 0.7);
        vec3 goldCol = mix(vec3(0.92, 0.76, 0.50), vec3(1.0, 0.95, 0.84), pulse * 0.75);
        vec3 col = mix(iceCol, goldCol, vTier);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `
  });

  const dataArcs = new THREE.LineSegments(arcGeo, arcMat);
  group.add(dataArcs);

  // 两道精密轨道经纬刻度环
  const createOrbitalRing = (r, tiltX, tiltZ, opacity) => {
    const segs = 180;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xa6cbe8,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const line = new THREE.Line(geo, mat);
    line.rotation.set(tiltX, 0, tiltZ);
    return line;
  };

  const orbitRingA = createOrbitalRing(radius * 1.44, 0.42, 0.22, 0.16);
  const orbitRingB = createOrbitalRing(radius * 1.72, -0.58, -0.34, 0.1);
  group.add(orbitRingA);
  group.add(orbitRingB);

  return {
    group,
    earthMesh,
    earthUniforms,
    hubUniforms,
    arcUniforms,
    orbitRingA,
    orbitRingB
  };
}

function createStarfield(count = 820) {
  const pos = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const tints = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const r = 13 + Math.random() * 18;
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = r * s * Math.cos(theta);
    pos[i * 3 + 1] = r * u;
    pos[i * 3 + 2] = r * s * Math.sin(theta) - 3.0;
    sizes[i] = 0.7 + Math.random() * 1.8;
    tints[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aTint", new THREE.BufferAttribute(tints, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aTint;
      varying float vTint;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      void main() {
        vTint = aTint;
        vTwinkle = 0.55 + 0.45 * sin(uTime * (0.9 + aTint * 1.8) + aTint * 40.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * 22.0 / max(-mv.z, 4.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vTint;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.04, d) * vTwinkle * 0.65;
        vec3 col = mix(vec3(0.75, 0.88, 1.0), vec3(0.98, 0.90, 0.76), vTint);
        gl_FragColor = vec4(col, a);
      }
    `
  });

  return { points: new THREE.Points(geo, mat), uniforms };
}

function createOrbitalFluxParticles(count = 460) {
  const angles = new Float32Array(count);
  const radii = new Float32Array(count);
  const heights = new Float32Array(count);
  const speeds = new Float32Array(count);
  const tints = new Float32Array(count);
  const dummyPos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    angles[i] = Math.random() * Math.PI * 2;
    radii[i] = 1.9 + Math.random() * 2.6;
    heights[i] = (Math.random() - 0.5) * 1.65;
    speeds[i] = (0.12 + Math.random() * 0.28) * (Math.random() < 0.18 ? -1 : 1);
    tints[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(dummyPos, 3));
  geo.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));
  geo.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
  geo.setAttribute("aHeight", new THREE.BufferAttribute(heights, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute("aTint", new THREE.BufferAttribute(tints, 1));

  const uniforms = {
    uTime: { value: 0 },
    uVelocity: { value: 0 },
    uFluxBoost: { value: 1.0 },
    uPixelRatio: { value: 1 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aRadius;
      attribute float aHeight;
      attribute float aSpeed;
      attribute float aTint;
      varying float vTint;
      varying float vAlpha;
      uniform float uTime;
      uniform float uVelocity;
      uniform float uFluxBoost;
      uniform float uPixelRatio;

      void main() {
        vTint = aTint;
        float theta = aAngle + uTime * aSpeed * (1.0 + uVelocity * 3.5 + (uFluxBoost - 1.0) * 0.5);
        float r = aRadius + sin(theta * 2.0 + aTint * 6.0) * 0.14;
        vec3 p = vec3(
          cos(theta) * r,
          aHeight + sin(theta * 1.5 + aTint * 10.0) * 0.16,
          sin(theta) * r - 0.35
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 1.2);
        gl_PointSize = (11.0 + aTint * 10.0 + uVelocity * 10.0) * uPixelRatio / dist;
        vAlpha = clamp((0.28 + uFluxBoost * 0.24 + uVelocity * 0.4) * smoothstep(12.0, 2.5, dist), 0.0, 0.9);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vTint;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.02, d);
        vec3 col = mix(vec3(0.58, 0.84, 1.0), vec3(0.96, 0.82, 0.58), smoothstep(0.45, 0.9, vTint));
        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms };
}

function createWarpStreaks(count = 110) {
  // 前景散景与速度拉伸光丝（每条为 2 顶点线段，静止时极短如微尘，高速滚动时拉长成速度光丝）
  const positions = new Float32Array(count * 2 * 3);
  const ends = new Float32Array(count * 2);
  const seeds = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 9.5;
    const y = (Math.random() - 0.5) * 6.5;
    const z = 0.8 + Math.random() * 5.2;
    const seed = Math.random();

    for (let k = 0; k < 2; k++) {
      const idx = i * 2 + k;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      ends[idx] = k;
      seeds[idx] = seed;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uVelocity: { value: 0 },
    uScrollDir: { value: 1 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aEnd;
      attribute float aSeed;
      varying float vEnd;
      varying float vAlpha;
      uniform float uTime;
      uniform float uScroll;
      uniform float uVelocity;
      uniform float uScrollDir;

      void main() {
        vEnd = aEnd;
        vec3 p = position;
        // 沿 Y 与 Z 随滚动循环流动
        p.y = mod(p.y + uScroll * 14.0 + uTime * (0.12 + aSeed * 0.14) + 3.25, 6.5) - 3.25;
        float streakLen = 0.03 + uVelocity * (0.55 + aSeed * 0.75);
        p.y -= aEnd * streakLen * uScrollDir;
        p.z -= aEnd * uVelocity * 0.45;

        vAlpha = (0.12 + uVelocity * 0.55) * (0.5 + 0.5 * aSeed);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vEnd;
      varying float vAlpha;
      void main() {
        float fade = mix(1.0, 0.08, vEnd);
        vec3 col = mix(vec3(0.95, 0.86, 0.72), vec3(0.62, 0.86, 1.0), vEnd);
        gl_FragColor = vec4(col, vAlpha * fade);
      }
    `
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { lines, uniforms };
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
  } catch (err) {
    return null;
  }

  const isMobile = window.innerWidth <= 820;
  const maxDpr = isMobile ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030408);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 0, 7.8);

  const envRT = buildStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // 电影感三点光
  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.2);
  keyLight.position.set(4.5, 3.8, 5.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88c4f4, 1.8);
  rimLight.position.set(-5.2, 2.2, 3.0);
  scene.add(rimLight);

  const accentPoint = new THREE.PointLight(0xe8c492, 2.6, 18);
  accentPoint.position.set(2.2, -1.8, 3.6);
  scene.add(accentPoint);

  // 1. 深空焦散背景
  const backdrop = createSpaceBackdrop();
  scene.add(backdrop.mesh);

  // 2. 远景星幕、中景轨道粒子流、前景速度拉伸光丝
  const stars = createStarfield(isMobile ? 420 : 820);
  scene.add(stars.points);

  const fluxParticles = createOrbitalFluxParticles(isMobile ? 240 : 460);
  scene.add(fluxParticles.points);

  const warpStreaks = createWarpStreaks(isMobile ? 56 : 110);
  scene.add(warpStreaks.lines);

  // 3. 地球与大气、夜城、大圆光弧系统
  const earth = createEarthSystem(1.46);
  earth.group.position.set(0, 0, -0.35);
  scene.add(earth.group);

  // 4. 「沉光」同轴光学镜组（环抱并折射行星）
  const assembly = new THREE.Group();
  assembly.position.set(0, 0, -0.35);
  scene.add(assembly);

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x202530),
    metalness: 0.94,
    roughness: 0.24,
    envMapIntensity: 1.7
  });

  const champagneMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd9be94),
    metalness: 0.96,
    roughness: 0.17,
    envMapIntensity: 1.9
  });

  // 前组高透光学弯月镜片（物理折射地球）
  const frontLensGeo = createMeniscusLensGeometry(1.76, 0.28, 0.06, 0.12, 84);
  const frontLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x9ec8eb),
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    roughness: 0.03,
    metalness: 0.08,
    ior: 1.52,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.72,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [140, 420],
    envMapIntensity: 2.1
  });
  const frontLens = new THREE.Mesh(frontLensGeo, frontLensMat);
  frontLens.position.z = 1.68;
  assembly.add(frontLens);

  const primaryBezel = new THREE.Mesh(
    createBeveledRingGeometry(1.75, 1.88, 0.16, 0.025, 96),
    titaniumMat
  );
  primaryBezel.position.z = 1.68;
  assembly.add(primaryBezel);

  // 中层烟熏晶体外环与香槟刻度环
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x161c28),
    transmission: 0.62,
    transparent: true,
    roughness: 0.08,
    metalness: 0.08,
    ior: 1.52,
    thickness: 0.45,
    clearcoat: 0.9,
    envMapIntensity: 1.5
  });
  const outerRing = new THREE.Mesh(
    createBeveledRingGeometry(2.04, 2.24, 0.14, 0.022, 96),
    smokedGlassMat
  );
  outerRing.position.z = 0.25;
  assembly.add(outerRing);

  const indexRing = new THREE.Mesh(
    createBeveledRingGeometry(1.94, 1.99, 0.065, 0.012, 96),
    champagneMetalMat
  );
  indexRing.position.z = 0.65;
  assembly.add(indexRing);

  // 后组副光学镜片与钛金倒角环
  const rearLensGeo = createMeniscusLensGeometry(1.62, 0.26, 0.06, -0.09, 76);
  const rearLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe5cfa8),
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    roughness: 0.04,
    metalness: 0.06,
    ior: 1.49,
    clearcoat: 0.95,
    iridescence: 0.48,
    envMapIntensity: 1.75
  });
  const rearLens = new THREE.Mesh(rearLensGeo, rearLensMat);
  rearLens.position.z = -1.72;
  assembly.add(rearLens);

  const rearBezel = new THREE.Mesh(
    createBeveledRingGeometry(1.61, 1.72, 0.13, 0.02, 88),
    titaniumMat
  );
  rearBezel.position.z = -1.72;
  assembly.add(rearBezel);

  // 状态机与平滑阻尼参数
  const state = {
    targetPointerX: 0,
    targetPointerY: 0,
    pointerX: 0,
    pointerY: 0,
    targetScroll: 0,
    scroll: 0,
    prevScroll: 0,
    velocity: 0,
    scrollDir: 1,
    stillMode: false,
    stillBlend: 0,
    elapsed: 0,
    mode: "sunk",
    focusNode: null,
    sunAngle: MODE_PRESETS.sunk.sunAngle,
    cityBoost: MODE_PRESETS.sunk.cityBoost,
    fluxBoost: MODE_PRESETS.sunk.fluxBoost,
    dispersion: MODE_PRESETS.sunk.dispersion,
    atmoTint: MODE_PRESETS.sunk.atmoTint.clone(),
    twilightTint: MODE_PRESETS.sunk.twilightTint.clone(),
    bgTint: MODE_PRESETS.sunk.bgTint.clone()
  };

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  let rafId = 0;
  let lastNow = performance.now();

  const renderFrame = (now) => {
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min((now - lastNow) * 0.001, 0.05);
    lastNow = now;

    const ptrDamp = 1 - Math.exp(-3.0 * dt);
    const scrDamp = 1 - Math.exp(-5.4 * dt);
    const modeDamp = 1 - Math.exp(-2.8 * dt);
    const stillDamp = 1 - Math.exp(-3.2 * dt);

    state.pointerX += (state.targetPointerX - state.pointerX) * ptrDamp;
    state.pointerY += (state.targetPointerY - state.pointerY) * ptrDamp;

    state.prevScroll = state.scroll;
    state.scroll += (state.targetScroll - state.scroll) * scrDamp;
    state.stillBlend += ((state.stillMode ? 1 : 0) - state.stillBlend) * stillDamp;

    const motionScale = 1 - state.stillBlend * 0.9;
    state.elapsed += dt * (1 - state.stillBlend * 0.86);

    // 滚动瞬时速度与惯性衰减
    const rawDelta = state.scroll - state.prevScroll;
    if (Math.abs(rawDelta) > 0.00005) {
      state.scrollDir = rawDelta > 0 ? 1 : -1;
    }
    const instVel = Math.min(1.6, Math.abs(rawDelta) / Math.max(dt, 0.016) * 2.2) * motionScale;
    const velDamp = instVel > state.velocity ? 1 - Math.exp(-10 * dt) : 1 - Math.exp(-3.8 * dt);
    state.velocity += (instVel - state.velocity) * velDamp;

    const s = state.scroll;
    const v = state.velocity;
    const px = state.pointerX * motionScale;
    const py = state.pointerY * motionScale;

    // 章节权重（五章强烈视觉切换）
    const wFlow = smoothstep(0.12, 0.30, s) * (1 - smoothstep(0.38, 0.54, s));
    const wNight = smoothstep(0.36, 0.54, s) * (1 - smoothstep(0.64, 0.78, s));
    const wLens = smoothstep(0.58, 0.74, s) * (1 - smoothstep(0.83, 0.94, s));
    const wClose = smoothstep(0.84, 0.97, s);

    // 氛围模式 + 章节 + 悬停节点平滑融合
    const preset = MODE_PRESETS[state.mode] || MODE_PRESETS.sunk;
    let targetSun = preset.sunAngle + wNight * 1.45 - wLens * 0.45;
    let targetCity = preset.cityBoost + wNight * 0.85;
    let targetFlux = preset.fluxBoost + wFlow * 0.95;
    let targetDisp = preset.dispersion + wLens * 0.25 + v * 0.35;

    if (state.focusNode === "flux-arcs" || state.focusNode === "flux-particles" || state.focusNode === "flux-warp") {
      targetFlux += 0.65;
    } else if (state.focusNode === "night-cities") {
      targetCity += 0.75;
      targetSun += 0.35;
    } else if (state.focusNode === "night-atmosphere" || state.focusNode === "night-ocean") {
      targetSun -= 0.45;
    } else if (state.focusNode === "lens-explode") {
      targetDisp += 0.28;
    }

    state.sunAngle += (targetSun - state.sunAngle) * modeDamp;
    state.cityBoost += (targetCity - state.cityBoost) * modeDamp;
    state.fluxBoost += (targetFlux - state.fluxBoost) * modeDamp;
    state.dispersion += (targetDisp - state.dispersion) * modeDamp;
    state.atmoTint.lerp(preset.atmoTint, modeDamp);
    state.twilightTint.lerp(preset.twilightTint, modeDamp);
    state.bgTint.lerp(preset.bgTint, modeDamp);

    // 镜头强冲击轨道潜入与视场微张（FOV punch）
    const isNarrow = window.innerWidth <= 980;
    const shift = isNarrow ? 0.16 : 1.0;
    const baseZ = isNarrow ? 9.6 : 7.4;

    const camX =
      0.0 +
      wFlow * (-1.65 * shift) +
      wNight * (1.72 * shift) +
      wLens * (-2.35 * shift) +
      wClose * 0.0;

    const camY =
      (isNarrow ? -0.18 : 0.08) +
      wFlow * (0.62) +
      wNight * (-0.34) +
      wLens * (0.48) +
      wClose * (0.14);

    const camZ =
      baseZ +
      wFlow * (-2.15) +
      wNight * (-2.35) +
      wLens * (-0.85) +
      wClose * (0.65);

    camera.position.set(camX + px * 0.78, camY - py * 0.48, camZ);

    const targetFov = 36 + Math.min(7.5, v * 6.2) + wFlow * 3.0 + wNight * 2.2;
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6 * dt));
    camera.updateProjectionMatrix();

    const lookX =
      wFlow * (-0.42 * shift) +
      wNight * (0.58 * shift) +
      wLens * (0.52 * shift);
    const lookY = (isNarrow ? -0.08 : 0.02) + wNight * (-0.12);
    camera.lookAt(lookX, lookY, -0.35);

    // 地球自转、倾角与日光方向
    earth.group.rotation.z = THREE.MathUtils.degToRad(23.4) + wFlow * 0.12 - wNight * 0.08;
    earth.group.rotation.y = state.elapsed * 0.095 + s * 2.45 + px * 0.24;
    earth.group.rotation.x = py * 0.16 + wFlow * 0.14 - wNight * 0.18;

    earth.orbitRingA.rotation.y = state.elapsed * 0.14 + s * 1.6;
    earth.orbitRingB.rotation.y = -state.elapsed * 0.09 - s * 1.2;

    const sunAngle = state.sunAngle + px * 0.28;
    earth.earthUniforms.uSunDir.value.set(
      Math.cos(sunAngle),
      0.24 - py * 0.25,
      Math.sin(sunAngle)
    ).normalize();
    earth.earthUniforms.uTime.value = state.elapsed;
    earth.earthUniforms.uCityBoost.value = state.cityBoost;
    earth.earthUniforms.uAtmoTint.value.copy(state.atmoTint);
    earth.earthUniforms.uTwilightTint.value.copy(state.twilightTint);
    earth.earthUniforms.uVelocity.value = v;
    earth.earthUniforms.uGraticule.value = 0.26 + wFlow * 0.34 + wLens * 0.2;

    earth.hubUniforms.uTime.value = state.elapsed;
    earth.hubUniforms.uFluxBoost.value = state.fluxBoost;

    earth.arcUniforms.uTime.value = state.elapsed;
    earth.arcUniforms.uVelocity.value = v;
    earth.arcUniforms.uFluxBoost.value = state.fluxBoost;

    // 同轴光学镜组：潜入时展开让路，第四章大幅同轴爆裂展示纵深
    const breathY = Math.sin(state.elapsed * 0.65) * 0.04 * motionScale;
    assembly.position.set(
      wLens * (0.55 * shift),
      breathY,
      -0.35
    );
    assembly.rotation.y = lerp(0.16, -0.34, wFlow) + wNight * 0.28 + wLens * 1.12 + px * 0.22;
    assembly.rotation.x = lerp(-0.08, 0.16, wFlow) - wNight * 0.12 + wLens * 0.14 + py * 0.16;
    assembly.rotation.z = -s * 0.42 + Math.sin(state.elapsed * 0.25) * 0.03 * motionScale;

    const diveOpen = wFlow * 0.65 + wNight * 0.82;
    const explode = wLens * 1.48 + diveOpen * 0.42;

    frontLens.position.z = 1.68 + explode * 1.05;
    primaryBezel.position.z = 1.68 + explode * 1.05;
    const frontScale = 1.0 + diveOpen * 0.36;
    frontLens.scale.setScalar(frontScale);
    primaryBezel.scale.setScalar(frontScale);

    frontLensMat.dispersion = Math.min(1.1, state.dispersion);
    frontLensMat.iridescence = 0.36 + wLens * 0.38 + v * 0.22;

    outerRing.position.z = 0.25 - explode * 0.18;
    outerRing.rotation.z = state.elapsed * 0.08 + s * 1.4;
    indexRing.position.z = 0.65 + explode * 0.46;
    indexRing.rotation.z = -state.elapsed * 0.12 - s * 1.1;

    rearLens.position.z = -1.72 - explode * 0.92;
    rearBezel.position.z = -1.72 - explode * 0.92;

    // 灯光与背景同步
    keyLight.position.set(4.5 + px * 2.4, 3.8 - py * 1.8, 5.2);
    rimLight.position.set(-5.2 - px * 2.0, 2.2 + py * 1.6, 3.0);

    backdrop.mesh.position.x = lookX * 0.35 - px * 0.22;
    backdrop.mesh.position.y = lookY * 0.35 + py * 0.16;
    backdrop.uniforms.uTime.value = state.elapsed;
    backdrop.uniforms.uScroll.value = s;
    backdrop.uniforms.uVelocity.value = v;
    backdrop.uniforms.uPointer.value.set(px, py);
    backdrop.uniforms.uBgTint.value.copy(state.bgTint);
    backdrop.uniforms.uAtmoTint.value.copy(state.atmoTint);

    // 三层粒子场
    stars.uniforms.uTime.value = state.elapsed;
    stars.points.rotation.y = s * 0.22 + px * 0.06;
    stars.points.rotation.x = py * 0.04;

    fluxParticles.uniforms.uTime.value = state.elapsed;
    fluxParticles.uniforms.uVelocity.value = v;
    fluxParticles.uniforms.uFluxBoost.value = state.fluxBoost;
    fluxParticles.points.rotation.z = 0.32 + wFlow * 0.25;
    fluxParticles.points.rotation.x = 0.22 + py * 0.12;

    warpStreaks.uniforms.uTime.value = state.elapsed;
    warpStreaks.uniforms.uScroll.value = s;
    warpStreaks.uniforms.uVelocity.value = v;
    warpStreaks.uniforms.uScrollDir.value = state.scrollDir;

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
    earth.hubUniforms.uPixelRatio.value = dpr;
    stars.uniforms.uPixelRatio.value = dpr;
    fluxParticles.uniforms.uPixelRatio.value = dpr;
  };

  resize();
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
    setMode(mode) {
      if (MODE_PRESETS[mode]) {
        state.mode = mode;
      }
    },
    setFocusNode(nodeName) {
      state.focusNode = nodeName || null;
    },
    setStillMode(isStill) {
      state.stillMode = Boolean(isStill);
    },
    getMetrics() {
      return {
        scroll: state.scroll,
        velocity: state.velocity,
        dispersion: state.dispersion,
        fluxBoost: state.fluxBoost,
        mode: state.mode
      };
    },
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      envRT.dispose();
      renderer.dispose();
    }
  };
}
