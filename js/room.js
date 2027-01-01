import * as THREE from "../vendor/three.module.min.js";

/**
 * 100% 程序化生成的「深夜 AI 小屋」低多边形 3D 场景
 * 零外部模型文件，首屏极速加载。
 */

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.08,
    flatShading: opts.flatShading ?? true,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

function addHitbox(parent, w, h, d, x, y, z, interactiveId) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.userData.interactiveId = interactiveId;
  mesh.userData.isHitbox = true;
  parent.add(mesh);
  return mesh;
}

function tagGroup(group, interactiveId) {
  group.userData.interactiveId = interactiveId;
  group.traverse((obj) => {
    if (obj.isMesh && !obj.userData.interactiveId) {
      obj.userData.interactiveId = interactiveId;
    }
  });
}

export function createRoomScene() {
  const scene = new THREE.Scene();
  const nightBg = new THREE.Color(0x14122b);
  const dayBg = new THREE.Color(0xdbe9f6);
  scene.background = nightBg.clone();

  const root = new THREE.Group();
  scene.add(root);

  // ==========================================================
  // 光照系统（支持开场点亮、昼夜渐变、派对灯彩蛋）
  // ==========================================================
  const hemiLight = new THREE.HemisphereLight(0x9894e8, 0x2f2958, 0.96);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xb8c0ff, 0.68);
  dirLight.position.set(6, 10, 6);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 26;
  dirLight.shadow.camera.left = -6;
  dirLight.shadow.camera.right = 6;
  dirLight.shadow.camera.top = 6;
  dirLight.shadow.camera.bottom = -6;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  // 暖橙台灯主光源 (#FFB86B)
  const lampLight = new THREE.PointLight(0xffb86b, 0, 14, 1.3);
  lampLight.position.set(-1.15, 2.05, -2.2);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(512, 512);
  lampLight.shadow.bias = -0.002;
  root.add(lampLight);

  // 青色屏幕光 (#5CE1E6)
  const screenLight = new THREE.PointLight(0x5ce1e6, 0, 8.5, 1.45);
  screenLight.position.set(-0.2, 1.85, -1.75);
  root.add(screenLight);

  // 电视微光
  const tvLight = new THREE.PointLight(0x7ca8ff, 1.25, 6.5, 1.4);
  const shelfFillLight = new THREE.PointLight(0xffc98b, 1.1, 7.5, 1.5);
  shelfFillLight.position.set(1.9, 2.35, -1.2);
  root.add(shelfFillLight);
  tvLight.position.set(1.75, 1.25, 0.75);
  root.add(tvLight);

  // 派对灯（彩蛋 1）
  const partyLightA = new THREE.PointLight(0xff55cc, 0, 12, 1.4);
  partyLightA.position.set(-1.2, 3.6, 0.6);
  root.add(partyLightA);

  const partyLightB = new THREE.PointLight(0x5ce1e6, 0, 12, 1.4);
  partyLightB.position.set(1.4, 3.6, -0.6);
  root.add(partyLightB);

  // ==========================================================
  // 房间主体：地板、两面墙、踢脚线、地毯
  // ==========================================================
  const floorMat = makeMat(0x312b59, { roughness: 0.84 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 6.6), floorMat);
  floor.position.set(0, -0.14, 0);
  floor.receiveShadow = true;
  root.add(floor);

  // 地板木纹装饰条
  const plankMat = makeMat(0x201c3a, { roughness: 0.9 });
  for (let i = -2.4; i <= 2.4; i += 0.8) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.015, 0.04), plankMat);
    strip.position.set(0, 0.006, i);
    strip.receiveShadow = true;
    root.add(strip);
  }

  // 两面墙（左后墙 x=-3.2, 右后墙 z=-3.2）
  const wallMat = makeMat(0x292452, { roughness: 0.86 });
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.1, 6.6), wallMat);
  wallLeft.position.set(-3.2, 2.05, 0);
  wallLeft.receiveShadow = true;
  root.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.1, 0.24), wallMat);
  wallRight.position.set(0, 2.05, -3.2);
  wallRight.receiveShadow = true;
  root.add(wallRight);

  // 踢脚线
  const trimMat = makeMat(0x36305e, { roughness: 0.75 });
  const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 6.4), trimMat);
  trimLeft.position.set(-3.06, 0.11, 0.05);
  root.add(trimLeft);

  const trimRight = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 0.08), trimMat);
  trimRight.position.set(0.05, 0.11, -3.06);
  root.add(trimRight);

  // 温馨地毯
  const rugOuter = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.04, 2.5),
    makeMat(0x332b66, { roughness: 0.95 })
  );
  rugOuter.position.set(-0.25, 0.02, 0.75);
  rugOuter.receiveShadow = true;
  root.add(rugOuter);

  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.046, 2.05),
    makeMat(0x282154, { roughness: 0.95 })
  );
  rugInner.position.set(-0.25, 0.022, 0.75);
  rugInner.receiveShadow = true;
  root.add(rugInner);

  const rugStripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.05, 0.1),
    makeMat(0xffb86b, { roughness: 0.85, emissive: 0xffb86b, emissiveIntensity: 0.08 })
  );
  rugStripe.position.set(-0.25, 0.023, 1.6);
  root.add(rugStripe);

  // ==========================================================
  // 书桌与椅子（承载电脑、台灯、手机、咖啡杯）
  // ==========================================================
  const deskWoodMat = makeMat(0x4a3959, { roughness: 0.72 });
  const deskLegMat = makeMat(0x26213d, { roughness: 0.6, metalness: 0.25 });

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.12, 1.32), deskWoodMat);
  deskTop.position.set(-0.25, 1.12, -2.36);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  root.add(deskTop);

  [
    [-1.7, 0.54, -2.9],
    [1.2, 0.54, -2.9],
    [-1.7, 0.54, -1.82],
    [1.2, 0.54, -1.82]
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.08, 0.1), deskLegMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    root.add(leg);
  });

  // 简约书桌椅
  const chairGroup = new THREE.Group();
  const chairMat = makeMat(0x3a3463, { roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.68), chairMat);
  seat.position.set(0, 0.62, 0);
  seat.castShadow = true;
  chairGroup.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.1), chairMat);
  back.position.set(0, 0.98, 0.3);
  back.castShadow = true;
  chairGroup.add(back);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.58, 6), deskLegMat);
  stem.position.set(0, 0.3, 0);
  chairGroup.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 6), deskLegMat);
  base.position.set(0, 0.03, 0);
  chairGroup.add(base);
  chairGroup.position.set(-0.25, 0, -1.25);
  chairGroup.rotation.y = 0.22;
  root.add(chairGroup);

  // 角落盆栽
  const plantGroup = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.2, 0.42, 7),
    makeMat(0xc46d5e, { roughness: 0.82 })
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  plantGroup.add(pot);
  const leafMat = makeMat(0x3fa37c, { roughness: 0.72 });
  [
    [0, 0.62, 0, 0.28],
    [0.18, 0.52, 0.12, 0.2],
    [-0.17, 0.54, 0.1, 0.21],
    [0.08, 0.56, -0.17, 0.19],
    [-0.12, 0.76, -0.05, 0.18]
  ].forEach(([x, y, z, r]) => {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), leafMat);
    leaf.position.set(x, y, z);
    leaf.castShadow = true;
    plantGroup.add(leaf);
  });
  plantGroup.position.set(-2.45, 0, -2.45);
  root.add(plantGroup);

  // ==========================================================
  // 交互物件 1：电脑 (computer)
  // ==========================================================
  const computerGroup = new THREE.Group();
  computerGroup.position.set(-0.22, 1.18, -2.48);

  const monitorBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.78, 0.09),
    makeMat(0x1b1933, { roughness: 0.5, metalness: 0.25 })
  );
  monitorBody.position.set(0, 0.58, 0);
  monitorBody.castShadow = true;
  computerGroup.add(monitorBody);

  const monitorScreenMat = makeMat(0x5ce1e6, {
    roughness: 0.25,
    emissive: 0x5ce1e6,
    emissiveIntensity: 0.9
  });
  const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.66), monitorScreenMat);
  monitorScreen.position.set(0, 0.58, 0.05);
  computerGroup.add(monitorScreen);

  // 屏幕上的小代码条
  const barMat = makeMat(0x14122b, { roughness: 0.4 });
  [
    [-0.24, 0.72, 0.46],
    [-0.12, 0.62, 0.68],
    [-0.28, 0.52, 0.36],
    [-0.16, 0.42, 0.58]
  ].forEach(([bx, by, bw]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, 0.01), barMat);
    bar.position.set(bx, by, 0.056);
    computerGroup.add(bar);
  });

  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.1), deskLegMat);
  monitorStand.position.set(0, 0.11, -0.02);
  computerGroup.add(monitorStand);

  const monitorBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), deskLegMat);
  monitorBase.position.set(0, 0.02, 0.02);
  computerGroup.add(monitorBase);

  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.04, 0.26),
    makeMat(0x2a264d, { roughness: 0.65 })
  );
  keyboard.position.set(-0.04, 0.02, 0.42);
  computerGroup.add(keyboard);

  const mouse = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.04, 0.18),
    makeMat(0x3a3463, { roughness: 0.6 })
  );
  mouse.position.set(0.48, 0.02, 0.44);
  computerGroup.add(mouse);

  tagGroup(computerGroup, "computer");
  addHitbox(computerGroup, 1.24, 0.92, 0.72, 0, 0.54, 0.1, "computer");
  root.add(computerGroup);

  // ==========================================================
  // 彩蛋物件 1：暖橙色台灯 (lamp)
  // ==========================================================
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.52, 1.18, -2.5);

  const lampMetal = makeMat(0x2b264a, { roughness: 0.45, metalness: 0.35 });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 8), lampMetal);
  lampBase.position.y = 0.03;
  lampGroup.add(lampBase);

  const lampArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), lampMetal);
  lampArm1.position.set(-0.06, 0.34, -0.02);
  lampArm1.rotation.z = 0.22;
  lampGroup.add(lampArm1);

  const lampArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.055), lampMetal);
  lampArm2.position.set(0.04, 0.78, 0.06);
  lampArm2.rotation.z = -0.45;
  lampArm2.rotation.x = 0.25;
  lampGroup.add(lampArm2);

  const lampShadeMat = makeMat(0xffb86b, {
    roughness: 0.45,
    emissive: 0xffb86b,
    emissiveIntensity: 0.35
  });
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 8, 1, false), lampShadeMat);
  lampShade.position.set(0.22, 0.88, 0.18);
  lampShade.rotation.z = -0.55;
  lampShade.rotation.x = 0.28;
  lampShade.castShadow = true;
  lampGroup.add(lampShade);

  const lampBulbMat = makeMat(0xffe0a8, {
    roughness: 0.2,
    emissive: 0xffb86b,
    emissiveIntensity: 0
  });
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lampBulbMat);
  lampBulb.position.set(0.24, 0.78, 0.21);
  lampGroup.add(lampBulb);

  tagGroup(lampGroup, "lamp");
  addHitbox(lampGroup, 0.62, 1.08, 0.62, 0.04, 0.56, 0.06, "lamp");
  root.add(lampGroup);

  // ==========================================================
  // 交互物件 3：手机（AI 操控实验室）(phone)
  // ==========================================================
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0.95, 1.18, -2.58);

  const phoneDock = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.07, 0.28),
    makeMat(0x282447, { roughness: 0.5, metalness: 0.3 })
  );
  phoneDock.position.y = 0.035;
  phoneGroup.add(phoneDock);

  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.44, 0.045),
    makeMat(0x16142b, { roughness: 0.4, metalness: 0.3 })
  );
  phoneBody.position.set(0, 0.25, -0.02);
  phoneBody.rotation.x = -0.25;
  phoneBody.castShadow = true;
  phoneGroup.add(phoneBody);

  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.19, 0.36),
    makeMat(0x5ce1e6, { roughness: 0.2, emissive: 0x5ce1e6, emissiveIntensity: 0.75 })
  );
  phoneScreen.position.set(0, 0.25, 0.005);
  phoneScreen.rotation.x = -0.25;
  phoneGroup.add(phoneScreen);

  tagGroup(phoneGroup, "phone");
  addHitbox(phoneGroup, 0.5, 0.64, 0.42, 0, 0.34, -0.02, "phone");
  root.add(phoneGroup);

  // ==========================================================
  // 彩蛋物件 3：桌上热咖啡杯 (coffee)
  // ==========================================================
  const coffeeGroup = new THREE.Group();
  coffeeGroup.position.set(0.52, 1.18, -1.84);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.095, 0.2, 8),
    makeMat(0xf4eee6, { roughness: 0.45 })
  );
  mug.position.y = 0.1;
  mug.castShadow = true;
  coffeeGroup.add(mug);

  const coffeeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.02, 8),
    makeMat(0x5c3624, { roughness: 0.35 })
  );
  coffeeTop.position.y = 0.195;
  coffeeGroup.add(coffeeTop);

  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.018, 6, 10),
    makeMat(0xf4eee6, { roughness: 0.45 })
  );
  mugHandle.position.set(0.11, 0.1, 0);
  coffeeGroup.add(mugHandle);

  // 咖啡热气粒子
  const steamParticles = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.045, 0),
      makeMat(0xffffff, { transparent: true, opacity: 0.38, roughness: 1 })
    );
    puff.position.set((i % 2 - 0.5) * 0.06, 0.28 + i * 0.09, 0);
    puff.userData.phase = i * 1.05;
    coffeeGroup.add(puff);
    steamParticles.push(puff);
  }

  tagGroup(coffeeGroup, "coffee");
  addHitbox(coffeeGroup, 0.36, 0.36, 0.36, 0, 0.16, 0, "coffee");
  root.add(coffeeGroup);

  // ==========================================================
  // 交互物件 2：书架 (bookshelf — VOXIS)
  // ==========================================================
  const bookshelfGroup = new THREE.Group();
  bookshelfGroup.position.set(2.22, 0, -2.52);

  const shelfMat = makeMat(0x4c3a5c, { roughness: 0.78 });
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.55, 0.66), shelfMat);
  shelfFrame.position.set(0, 1.275, 0);
  shelfFrame.castShadow = true;
  shelfFrame.receiveShadow = true;
  bookshelfGroup.add(shelfFrame);

  // 书架隔层凹槽背景
  const shelfBackMat = makeMat(0x231d3d, { roughness: 0.9 });
  [0.42, 1.02, 1.62, 2.2].forEach((sy) => {
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.46, 0.38), shelfBackMat);
    cavity.position.set(0, sy, 0.15);
    bookshelfGroup.add(cavity);
  });

  // 彩色低多边形书本
  const bookColors = [0xffb86b, 0x5ce1e6, 0xff79c6, 0x8be9fd, 0xbd93f9, 0xf1fa8c, 0x50fa7b];
  let colorIdx = 0;
  [0.42, 1.02, 1.62, 2.2].forEach((sy, row) => {
    let bx = -0.5;
    while (bx < 0.46) {
      const bw = 0.09 + ((colorIdx * 3) % 4) * 0.02;
      const bh = 0.31 + ((colorIdx * 5) % 4) * 0.03;
      const isVoxis = row === 2 && bx > -0.15 && bx < 0.15;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.34),
        makeMat(isVoxis ? 0x5ce1e6 : bookColors[colorIdx % bookColors.length], {
          roughness: 0.65,
          emissive: isVoxis ? 0x5ce1e6 : 0x000000,
          emissiveIntensity: isVoxis ? 0.45 : 0
        })
      );
      book.position.set(bx + bw / 2, sy - 0.23 + bh / 2, 0.23);
      book.castShadow = true;
      bookshelfGroup.add(book);
      bx += bw + 0.025;
      colorIdx++;
    }
  });

  tagGroup(bookshelfGroup, "bookshelf");
  addHitbox(bookshelfGroup, 1.65, 2.7, 0.95, 0, 1.35, 0.08, "bookshelf");
  root.add(bookshelfGroup);

  // ==========================================================
  // 交互物件 4：电视 (tv — 视频作品)
  // ==========================================================
  const tvGroup = new THREE.Group();
  tvGroup.position.set(2.15, 0, 0.95);
  tvGroup.rotation.y = -0.38;

  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.68, 0.72),
    makeMat(0x3f3254, { roughness: 0.8 })
  );
  cabinet.position.y = 0.34;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  tvGroup.add(cabinet);

  const tvBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.82, 0.56),
    makeMat(0x23203d, { roughness: 0.55, metalness: 0.2 })
  );
  tvBody.position.set(0, 1.1, 0);
  tvBody.castShadow = true;
  tvGroup.add(tvBody);

  const tvScreenMat = makeMat(0x6e85ff, {
    roughness: 0.25,
    emissive: 0x5ce1e6,
    emissiveIntensity: 0.72
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.6), tvScreenMat);
  tvScreen.position.set(-0.08, 1.1, 0.286);
  tvGroup.add(tvScreen);

  // 复古旋钮
  [1.24, 1.02].forEach((ky) => {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8),
      makeMat(0xffb86b, { roughness: 0.45 })
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.42, ky, 0.28);
    tvGroup.add(knob);
  });

  // 兔耳天线
  const antMat = makeMat(0x8884ad, { metalness: 0.5, roughness: 0.35 });
  const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 6), antMat);
  antL.position.set(-0.16, 1.72, 0);
  antL.rotation.z = 0.45;
  tvGroup.add(antL);

  const antR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 6), antMat);
  antR.position.set(0.16, 1.72, 0);
  antR.rotation.z = -0.45;
  tvGroup.add(antR);

  tagGroup(tvGroup, "tv");
  addHitbox(tvGroup, 1.75, 2.05, 1.05, 0, 1.02, 0.05, "tv");
  root.add(tvGroup);

  // ==========================================================
  // 交互物件 5：窗户 (window — 切换白天/深夜)
  // ==========================================================
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-3.06, 2.25, -0.35);

  const winFrameMat = makeMat(0x4f436e, { roughness: 0.7 });
  const winTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.96), winFrameMat);
  winTop.position.set(0, 0.84, 0);
  windowGroup.add(winTop);

  const winBot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 2.06), winFrameMat);
  winBot.position.set(0.04, -0.84, 0);
  windowGroup.add(winBot);

  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.78, 0.14), winFrameMat);
  winL.position.set(0, 0, -0.92);
  windowGroup.add(winL);

  const winR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.78, 0.14), winFrameMat);
  winR.position.set(0, 0, 0.92);
  windowGroup.add(winR);

  const winCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.64, 0.07), winFrameMat);
  windowGroup.add(winCrossV);
  const winCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 1.8), winFrameMat);
  windowGroup.add(winCrossH);

  // 窗外天空面（昼夜渐变）
  const skyNightColor = new THREE.Color(0x0d1030);
  const skyDayColor = new THREE.Color(0x88c9f9);
  const windowSkyMat = makeMat(0x0d1030, {
    roughness: 0.5,
    emissive: 0x162052,
    emissiveIntensity: 0.9
  });
  const windowSky = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.56), windowSkyMat);
  windowSky.rotation.y = Math.PI / 2;
  windowSky.position.set(-0.04, 0, 0);
  windowGroup.add(windowSky);

  // 月亮与星星（深夜显示）
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    makeMat(0xfff1c1, { emissive: 0xffdf8e, emissiveIntensity: 0.95 })
  );
  moonMesh.position.set(0.01, 0.36, -0.4);
  windowGroup.add(moonMesh);

  const stars = [];
  [
    [0.48, 0.25],
    [0.24, 0.54],
    [-0.18, 0.38],
    [0.54, -0.08],
    [-0.3, -0.46]
  ].forEach(([sy, sz]) => {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.04, 0),
      makeMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 })
    );
    star.position.set(0.02, sy, sz);
    windowGroup.add(star);
    stars.push(star);
  });

  // 太阳与白云（白天显示）
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    makeMat(0xffe066, { emissive: 0xffcc33, emissiveIntensity: 1 })
  );
  sunMesh.position.set(0.01, 0.34, 0.35);
  sunMesh.scale.setScalar(0.001);
  windowGroup.add(sunMesh);

  const cloudGroup = new THREE.Group();
  [
    [0.02, -0.22, -0.35, 0.14],
    [0.02, -0.18, -0.2, 0.18],
    [0.02, -0.24, -0.05, 0.13]
  ].forEach(([cx, cy, cz, r]) => {
    const c = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      makeMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.35 })
    );
    c.position.set(cx, cy, cz);
    cloudGroup.add(c);
  });
  cloudGroup.scale.setScalar(0.001);
  windowGroup.add(cloudGroup);

  tagGroup(windowGroup, "window");
  addHitbox(windowGroup, 0.65, 2.05, 2.25, 0.12, 0, 0, "window");
  root.add(windowGroup);

  // ==========================================================
  // 交互物件 6：信箱 (mailbox — 联系方式)
  // ==========================================================
  const mailboxGroup = new THREE.Group();
  mailboxGroup.position.set(-2.96, 1.48, 1.98);

  const mbBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.44, 0.56),
    makeMat(0x3a4278, { roughness: 0.55, metalness: 0.25 })
  );
  mbBody.castShadow = true;
  mailboxGroup.add(mbBody);

  const mbRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.08, 0.62),
    makeMat(0x5ce1e6, { roughness: 0.45, emissive: 0x5ce1e6, emissiveIntensity: 0.18 })
  );
  mbRoof.position.set(0.02, 0.25, 0);
  mailboxGroup.add(mbRoof);

  const mbEnvelope = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.14, 0.28),
    makeMat(0xfff4e2, { roughness: 0.6 })
  );
  mbEnvelope.position.set(0.16, 0.08, 0);
  mailboxGroup.add(mbEnvelope);

  const mbFlag = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.24, 0.1),
    makeMat(0xffb86b, { emissive: 0xffb86b, emissiveIntensity: 0.3 })
  );
  mbFlag.position.set(0.06, 0.22, 0.31);
  mailboxGroup.add(mbFlag);

  tagGroup(mailboxGroup, "mailbox");
  addHitbox(mailboxGroup, 0.72, 0.9, 0.95, 0.14, 0.06, 0, "mailbox");
  root.add(mailboxGroup);

  // ==========================================================
  // 小机器人 (robot — 自由走动、眼睛跟随指针、点击对话、彩蛋 2 转圈舞)
  // ==========================================================
  const robotGroup = new THREE.Group();
  robotGroup.position.set(-0.6, 0, 1.05);

  const robotWhite = makeMat(0xe7e6fa, { roughness: 0.42, metalness: 0.15 });
  const robotDark = makeMat(0x18162e, { roughness: 0.35, metalness: 0.2 });
  const robotCyan = makeMat(0x5ce1e6, {
    roughness: 0.2,
    emissive: 0x5ce1e6,
    emissiveIntensity: 0.95
  });
  const robotWarm = makeMat(0xffb86b, {
    roughness: 0.3,
    emissive: 0xffb86b,
    emissiveIntensity: 0.65
  });

  const robotBodyWrap = new THREE.Group();
  robotGroup.add(robotBodyWrap);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.36), robotWhite);
  torso.position.y = 0.46;
  torso.castShadow = true;
  robotBodyWrap.add(torso);

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), robotCyan);
  chestCore.position.set(0, 0.48, 0.19);
  robotBodyWrap.add(chestCore);

  // 头部与眼睛
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.86, 0);
  robotBodyWrap.add(headGroup);

  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.4), robotWhite);
  headBox.castShadow = true;
  headGroup.add(headBox);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.04), robotDark);
  visor.position.set(0, 0.01, 0.2);
  headGroup.add(visor);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), robotCyan);
  eyeLeft.position.set(-0.1, 0.01, 0.225);
  headGroup.add(eyeLeft);

  const eyeRight = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), robotCyan);
  eyeRight.position.set(0.1, 0.01, 0.225);
  headGroup.add(eyeRight);

  const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), robotDark);
  antennaStem.position.set(0, 0.26, 0);
  headGroup.add(antennaStem);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), robotWarm);
  antennaTip.position.set(0, 0.36, 0);
  headGroup.add(antennaTip);

  // 左右手臂（用于挥手与走路摆动）
  const armLeft = new THREE.Group();
  armLeft.position.set(-0.3, 0.62, 0);
  const armLeftMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), robotWhite);
  armLeftMesh.position.y = -0.14;
  armLeftMesh.castShadow = true;
  armLeft.add(armLeftMesh);
  robotBodyWrap.add(armLeft);

  const armRight = new THREE.Group();
  armRight.position.set(0.3, 0.62, 0);
  const armRightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), robotWhite);
  armRightMesh.position.y = -0.14;
  armRightMesh.castShadow = true;
  armRight.add(armRightMesh);
  robotBodyWrap.add(armRight);

  // 左右腿
  const legLeft = new THREE.Group();
  legLeft.position.set(-0.12, 0.24, 0);
  const legLeftMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), robotDark);
  legLeftMesh.position.y = -0.12;
  legLeft.add(legLeftMesh);
  robotBodyWrap.add(legLeft);

  const legRight = new THREE.Group();
  legRight.position.set(0.12, 0.24, 0);
  const legRightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), robotDark);
  legRightMesh.position.y = -0.12;
  legRight.add(legRightMesh);
  robotBodyWrap.add(legRight);

  // 开心转圈舞的闪光粒子（彩蛋 2）
  const danceSparkles = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      makeMat(i % 2 === 0 ? 0xff79c6 : 0xffb86b, {
        emissive: i % 2 === 0 ? 0xff79c6 : 0xffb86b,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0
      })
    );
    robotGroup.add(sp);
    danceSparkles.push(sp);
  }

  tagGroup(robotGroup, "robot");
  addHitbox(robotGroup, 0.95, 1.45, 0.95, 0, 0.72, 0, "robot");
  root.add(robotGroup);

  // ==========================================================
  // 空气中漂浮的温暖微尘
  // ==========================================================
  const dustCount = 26;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 5.2;
    dustPos[i * 3 + 1] = 0.5 + Math.random() * 2.8;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 5.2;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffd7a1,
    size: 0.06,
    transparent: true,
    opacity: 0.55
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  // ==========================================================
  // 交互物件注册表（聚焦镜头位置 + 悬停发光支持）
  // ==========================================================
  const interactives = {
    computer: {
      group: computerGroup,
      focusPos: new THREE.Vector3(-0.15, 2.35, 0.55),
      focusLookAt: new THREE.Vector3(-0.25, 1.65, -2.35)
    },
    bookshelf: {
      group: bookshelfGroup,
      focusPos: new THREE.Vector3(1.65, 2.15, 0.7),
      focusLookAt: new THREE.Vector3(2.15, 1.35, -2.4)
    },
    phone: {
      group: phoneGroup,
      focusPos: new THREE.Vector3(0.85, 2.1, -0.35),
      focusLookAt: new THREE.Vector3(0.78, 1.45, -2.45)
    },
    tv: {
      group: tvGroup,
      focusPos: new THREE.Vector3(-0.25, 2.05, 1.25),
      focusLookAt: new THREE.Vector3(2.25, 1.1, 0.78)
    },
    window: {
      group: windowGroup,
      focusPos: new THREE.Vector3(0.35, 2.5, 0.35),
      focusLookAt: new THREE.Vector3(-3.0, 2.2, -0.35)
    },
    mailbox: {
      group: mailboxGroup,
      focusPos: new THREE.Vector3(-0.35, 2.1, 2.45),
      focusLookAt: new THREE.Vector3(-2.9, 1.5, 1.98)
    },
    lamp: { group: lampGroup },
    coffee: { group: coffeeGroup },
    robot: { group: robotGroup }
  };

  // 保存原始 emissiveIntensity 以便悬停时平滑高亮与还原
  Object.values(interactives).forEach(({ group }) => {
    group.traverse((obj) => {
      if (obj.isMesh && !obj.userData.isHitbox && obj.material && obj.material.emissive) {
        obj.userData.baseEmissiveIntensity = obj.material.emissiveIntensity ?? 0;
        obj.userData.baseEmissiveHex = obj.material.emissive.getHex();
      }
    });
  });

  let hoveredId = null;
  function setHovered(id) {
    if (hoveredId === id) return;
    if (hoveredId && interactives[hoveredId]) {
      interactives[hoveredId].group.traverse((obj) => {
        if (obj.isMesh && !obj.userData.isHitbox && obj.material && obj.material.emissive) {
          obj.material.emissive.setHex(obj.userData.baseEmissiveHex);
          obj.material.emissiveIntensity = obj.userData.baseEmissiveIntensity;
        }
      });
    }
    hoveredId = id;
    if (hoveredId && interactives[hoveredId]) {
      interactives[hoveredId].group.traverse((obj) => {
        if (obj.isMesh && !obj.userData.isHitbox && obj.material && obj.material.emissive) {
          if (obj.userData.baseEmissiveHex === 0x000000) {
            obj.material.emissive.setHex(0x5ce1e6);
            obj.material.emissiveIntensity = 0.24;
          } else {
            obj.material.emissiveIntensity = Math.min(1.4, obj.userData.baseEmissiveIntensity + 0.32);
          }
        }
      });
    }
  }

  // ==========================================================
  // 动态状态（昼夜渐变、台灯点亮、派对灯、机器人漫步、咖啡热气）
  // ==========================================================
  const state = {
    lampOnProgress: 0, // 0 -> 1（开场点亮）
    targetDay: 0,      // 0 = 深夜, 1 = 白天
    dayProgress: 0,
    partyMode: false,
    coffeeBurstTimer: 0,
    // 机器人状态
    robotWaypoints: [
      new THREE.Vector3(-1.35, 0, 0.35),
      new THREE.Vector3(-0.35, 0, 1.55),
      new THREE.Vector3(0.75, 0, 0.65),
      new THREE.Vector3(-1.15, 0, 1.8),
      new THREE.Vector3(0.35, 0, -0.05)
    ],
    robotWpIndex: 1,
    robotWaitTimer: 1.5,
    robotWaveTimer: 0,
    robotDanceTimer: 0,
    pointerNdc: new THREE.Vector2(0, 0)
  };

  function update(dt, elapsed, reducedMotion) {
    // 1. 昼夜平滑插值
    const daySpeed = reducedMotion ? 10 : 1.6;
    state.dayProgress += (state.targetDay - state.dayProgress) * Math.min(1, dt * daySpeed);
    const d = state.dayProgress;

    scene.background.copy(nightBg).lerp(dayBg, d);
    hemiLight.color.setHex(0x9894e8).lerp(new THREE.Color(0xffffff), d);
    hemiLight.groundColor.setHex(0x2f2958).lerp(new THREE.Color(0xb8a898), d);
    hemiLight.intensity = THREE.MathUtils.lerp(0.96, 1.38, d) * (0.25 + 0.75 * state.lampOnProgress);

    dirLight.color.setHex(0x9ea8ff).lerp(new THREE.Color(0xfff1d6), d);
    dirLight.intensity = THREE.MathUtils.lerp(0.68, 1.25, d) * state.lampOnProgress;

    // 墙面和地板在白天稍微提亮
    wallMat.color.setHex(0x292452).lerp(new THREE.Color(0xeae4dc), d);
    floorMat.color.setHex(0x312b59).lerp(new THREE.Color(0xc9b49a), d);

    // 窗外天空与日月星云
    windowSkyMat.color.copy(skyNightColor).lerp(skyDayColor, d);
    windowSkyMat.emissive.setHex(0x162052).lerp(new THREE.Color(0x7cc4fa), d);
    moonMesh.scale.setScalar(Math.max(0.001, 1 - d));
    stars.forEach((s, idx) => {
      const twinkle = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(elapsed * 2.5 + idx * 1.4);
      s.scale.setScalar(Math.max(0.001, (1 - d) * twinkle));
    });
    sunMesh.scale.setScalar(Math.max(0.001, d));
    cloudGroup.scale.setScalar(Math.max(0.001, d));

    // 2. 台灯与屏幕光源
    const lampBaseIntensity = THREE.MathUtils.lerp(4.4, 0.9, d) * state.lampOnProgress;
    lampLight.intensity = lampBaseIntensity;
    lampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(1.25, 0.35, d) * state.lampOnProgress;
    screenLight.intensity = THREE.MathUtils.lerp(2.2, 0.55, d) * state.lampOnProgress;
    tvLight.intensity = THREE.MathUtils.lerp(1.25, 0.25, d) * state.lampOnProgress;
    shelfFillLight.intensity = THREE.MathUtils.lerp(1.1, 0.2, d) * state.lampOnProgress;

    // 3. 派对灯模式（彩蛋 1）
    if (state.partyMode) {
      const h1 = (elapsed * 0.45) % 1;
      const h2 = (elapsed * 0.45 + 0.5) % 1;
      partyLightA.color.setHSL(h1, 0.9, 0.6);
      partyLightB.color.setHSL(h2, 0.9, 0.6);
      partyLightA.intensity = 2.6;
      partyLightB.intensity = 2.6;
      lampLight.color.setHSL((elapsed * 0.6) % 1, 0.85, 0.65);
    } else {
      partyLightA.intensity = Math.max(0, partyLightA.intensity - dt * 5);
      partyLightB.intensity = Math.max(0, partyLightB.intensity - dt * 5);
      lampLight.color.setHex(0xffb86b);
    }

    // 4. 咖啡热气动画（彩蛋 3 爆发）
    if (state.coffeeBurstTimer > 0) {
      state.coffeeBurstTimer = Math.max(0, state.coffeeBurstTimer - dt);
    }
    const burst = state.coffeeBurstTimer > 0 ? 1 : 0;
    steamParticles.forEach((puff, idx) => {
      const speed = burst ? 1.8 : 0.45;
      const cycle = ((elapsed * speed + puff.userData.phase) % 1);
      puff.position.y = 0.25 + cycle * (burst ? 0.95 : 0.48);
      puff.position.x = Math.sin(elapsed * 2 + idx) * (burst ? 0.14 : 0.05);
      const s = (burst ? 1.65 : 0.85) * (0.6 + cycle * 0.8);
      puff.scale.setScalar(reducedMotion ? 0.7 : s);
      puff.material.opacity = (1 - cycle) * (burst ? 0.75 : 0.34);
    });

    // 5. 悬浮微尘
    if (!reducedMotion) {
      dustPoints.rotation.y = elapsed * 0.03;
      dustPoints.position.y = Math.sin(elapsed * 0.5) * 0.06;
    }

    // 6. 小机器人自由走动、眼睛跟随、挥手与开心转圈舞
    // 眼睛跟随鼠标/手指
    const eyeOffX = THREE.MathUtils.clamp(state.pointerNdc.x * 0.045, -0.045, 0.045);
    const eyeOffY = THREE.MathUtils.clamp(state.pointerNdc.y * 0.035, -0.03, 0.035);
    eyeLeft.position.x = -0.1 + eyeOffX;
    eyeRight.position.x = 0.1 + eyeOffX;
    eyeLeft.position.y = 0.01 + eyeOffY;
    eyeRight.position.y = 0.01 + eyeOffY;

    if (state.robotDanceTimer > 0) {
      // 彩蛋 2：开心转圈舞
      state.robotDanceTimer = Math.max(0, state.robotDanceTimer - dt);
      robotGroup.rotation.y += dt * 9.5;
      robotBodyWrap.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.22;
      armLeft.rotation.z = -2.3 + Math.sin(elapsed * 14) * 0.35;
      armRight.rotation.z = 2.3 - Math.sin(elapsed * 14) * 0.35;
      danceSparkles.forEach((sp, idx) => {
        const angle = elapsed * 5 + (idx * Math.PI * 2) / danceSparkles.length;
        sp.position.set(Math.cos(angle) * 0.62, 0.65 + Math.sin(elapsed * 6 + idx) * 0.3, Math.sin(angle) * 0.62);
        sp.material.opacity = 0.9;
      });
    } else {
      danceSparkles.forEach((sp) => {
        sp.material.opacity = 0;
      });

      if (state.robotWaveTimer > 0) {
        // 挥手欢迎（转身面向镜头）
        state.robotWaveTimer = Math.max(0, state.robotWaveTimer - dt);
        const targetYaw = Math.PI * 0.25;
        let diff = targetYaw - robotGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        robotGroup.rotation.y += diff * Math.min(1, dt * 6);
        robotBodyWrap.position.y = Math.sin(elapsed * 4) * 0.025;
        armRight.rotation.z = 2.45 + Math.sin(elapsed * 14) * 0.35;
        armLeft.rotation.z = -0.15;
        legLeft.rotation.x = 0;
        legRight.rotation.x = 0;
      } else if (!reducedMotion) {
        // 自主巡逻走动
        if (state.robotWaitTimer > 0) {
          state.robotWaitTimer -= dt;
          robotBodyWrap.position.y = Math.sin(elapsed * 2.6) * 0.02;
          armLeft.rotation.z += (-0.12 - armLeft.rotation.z) * Math.min(1, dt * 8);
          armRight.rotation.z += (0.12 - armRight.rotation.z) * Math.min(1, dt * 8);
          legLeft.rotation.x *= 0.85;
          legRight.rotation.x *= 0.85;
        } else {
          const target = state.robotWaypoints[state.robotWpIndex];
          const dx = target.x - robotGroup.position.x;
          const dz = target.z - robotGroup.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.08) {
            state.robotWpIndex = (state.robotWpIndex + 1) % state.robotWaypoints.length;
            state.robotWaitTimer = 1.4 + Math.random() * 1.6;
          } else {
            const speed = 0.68;
            robotGroup.position.x += (dx / dist) * speed * dt;
            robotGroup.position.z += (dz / dist) * speed * dt;
            const desiredYaw = Math.atan2(dx, dz);
            let diff = desiredYaw - robotGroup.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            robotGroup.rotation.y += diff * Math.min(1, dt * 5.5);
            const stride = Math.sin(elapsed * 9);
            robotBodyWrap.position.y = Math.abs(stride) * 0.045;
            legLeft.rotation.x = stride * 0.45;
            legRight.rotation.x = -stride * 0.45;
            armLeft.rotation.x = -stride * 0.3;
            armRight.rotation.x = stride * 0.3;
            armLeft.rotation.z = -0.12;
            armRight.rotation.z = 0.12;
          }
        }
      }
    }
  }

  return {
    scene,
    root,
    interactives,
    robotGroup,
    state,
    setHovered,
    update
  };
}
