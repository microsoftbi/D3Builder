// 参数化模型库：根据“基本属性”参数（长/宽/高/位置等）生成 three.js 对象
import * as THREE from 'three';
import { std, texMat, addEdges, bx, extrudeShape } from './build.js';
import { buildPlantModel } from './plantModels.js';

// 本地封装：edges 传 undefined 用默认边线，传 null 不加边线，传对象自定义
function B(parent, w, h, d, m, x, y, z, edges, extra = {}) {
  return bx(parent, w, h, d, m, x, y, z, {
    ...extra,
    edges: edges === null ? undefined : (edges || {}),
  });
}

/* ============================================================
 * 场地台座
 * params: { width(X), depth(Z), thickness }
 * 原点 = 台座中心
 * ============================================================ */
function shadeHex(hex, f) {
  const h = String(hex || '#7c7568').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = ch((n >> 16) & 255), gg = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function buildBasePad(params = {}) {
  const width = params.width ?? 22.2;
  const depth = params.depth ?? 30.5;
  const thickness = params.thickness ?? 0.56;
  const color = params.color ?? '#7c7568';

  const g = new THREE.Group();
  g.name = '场地台座';

  const topM = texMat({ preset: 'slabTop', base: color, repeat: [6, 8] }, { roughness: 0.95 });
  const sideA = std(shadeHex(color, 0.78), { roughness: 0.95 });
  const sideB = std(shadeHex(color, 0.65), { roughness: 0.95 });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, depth), [sideB, sideB, topM, sideA, sideA, sideA]);
  slab.name = '台座主体';
  slab.castShadow = true;
  slab.receiveShadow = true;
  addEdges(slab, 30, 0x2e2b22, 0.4);
  g.add(slab);
  return g;
}

/* ============================================================
 * 厂房建筑（参数化）
 * params: { width(X 面宽), depth(Z 进深), height(Y 檐高),
 *           roofOverhang, roofThickness, wallColor, roofColor }
 * 原点 = 厂房前左地面角点（x: 0→width，z: 0→-depth，y: 0→height）
 * ============================================================ */
export function buildFactoryBuilding(params = {}) {
  const W = Math.max(6, params.width ?? 11.5);
  const L = Math.max(6, params.depth ?? 20);
  const H = Math.max(4, params.height ?? 8.0);
  const OW = Math.max(0, params.roofOverhang ?? 0.42);
  const RT = Math.max(0.05, params.roofThickness ?? 0.24);
  const wallColor = params.wallColor ?? '#f3f2ef';
  const roofColor = params.roofColor ?? '#f1efe9';

  const g = new THREE.Group();
  g.name = '厂房建筑';

  /* ---------- 墙体 ---------- */
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), [
    std('#d3d5d8'),   // +X（长侧墙，略暗）
    std('#cfd2d6'),   // -X
    std(wallColor),   // +Y
    std('#9fa2a8'),   // -Y
    std(wallColor),   // +Z 门窗墙
    std('#bfc2c7'),   // -Z
  ]);
  walls.name = '墙体';
  walls.position.set(W / 2, H / 2, -L / 2);
  walls.castShadow = true;
  walls.receiveShadow = true;
  addEdges(walls, 25, 0x3b3d44, 0.55);
  g.add(walls);

  // 长侧墙板缝贴面（板缝密度随进深自适应）
  const seams = Math.max(4, Math.min(18, Math.round(L / 1.9)));
  const sidePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(L - 0.3, H - 0.25),
    texMat({ preset: 'sideWall', seams, bg: '#d5d7da', line: '#9b9ea3' }, { roughness: 0.9 })
  );
  sidePanel.name = '长侧墙贴面';
  sidePanel.rotation.y = Math.PI / 2;
  sidePanel.position.set(W + 0.012, H / 2, -L / 2);
  sidePanel.receiveShadow = true;
  g.add(sidePanel);

  // 前角包边
  const cornerMat = std('#e6e7e9');
  B(g, 0.22, H, 0.16, cornerMat, 0.11, H / 2, 0.02, { threshold: 30 });
  B(g, 0.22, H, 0.16, cornerMat, W - 0.11, H / 2, 0.02, { threshold: 30 });

  /* ---------- 屋顶 ---------- */
  const roofTopMat = texMat({ preset: 'roofTop', strips: 8 }, { color: roofColor, roughness: 0.92 });
  const roofSide = std('#e9e7e2');
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(W + OW * 2, RT, L + OW * 2),
    [roofSide, roofSide, roofTopMat, roofSide, roofSide, roofSide]
  );
  roof.name = '屋顶';
  roof.position.set(W / 2, H + RT / 2, -L / 2);
  roof.castShadow = true;
  roof.receiveShadow = true;
  addEdges(roof, 25, 0x3b3d44, 0.6);
  g.add(roof);

  // 檐口下沿细线
  B(g, W + OW * 2 + 0.02, 0.05, L + OW * 2 + 0.02, std('#d8d6d0'), W / 2, H + 0.03, -L / 2, null);

  /* ---------- 四扇蓝色大门（随面宽、檐高自适应） ---------- */
  {
    const FR_L = W * 0.1696;
    const FR_R = W * 0.8174;
    const POST = 0.20;
    const doorBot = 0.05;
    const doorTop = H * 0.70;
    const beamBot = doorTop;
    const beamTop = doorTop + H * 0.035;
    const headerTop = H - 0.18;

    const frameWhite = std('#e9eaec', { roughness: 0.7 });
    const whitePanel = std('#f2f1ee');
    const blue = std('#2a7ba6', { roughness: 0.72 });
    const doorSeam = std('#17465f');
    const hinge = std('#c7c9cc', { roughness: 0.6 });
    const innerGlass = std('#c8ccd1', { roughness: 0.6 });
    const doorHandle = std('#6d7176', { roughness: 0.6 });
    const glassMats = [0, 1, 2, 3].map((v) =>
      texMat({ preset: 'blinds', variant: v }, { roughness: 0.35, metalness: 0.05 }));

    // 门框
    B(g, POST, beamBot, 0.16, frameWhite, FR_L + POST / 2, beamBot / 2, 0.08, { threshold: 40 });
    B(g, POST, beamBot, 0.16, frameWhite, FR_R - POST / 2, beamBot / 2, 0.08, { threshold: 40 });
    B(g, FR_R - FR_L, beamTop - beamBot, 0.16, frameWhite, (FR_L + FR_R) / 2, (beamTop + beamBot) / 2, 0.08, { threshold: 40 });
    B(g, FR_R - FR_L - 0.04, headerTop - beamTop, 0.07, whitePanel, (FR_L + FR_R) / 2, (headerTop + beamTop) / 2, 0.03, { threshold: 40 });

    const innerL = FR_L + POST;
    const innerR = FR_R - POST;
    const mull = 0.085;
    const leafW = (innerR - innerL - 3 * mull) / 4;
    const leafH = doorTop - doorBot;
    const leafCY = doorBot + leafH / 2;
    const winW = leafW * 0.435;
    const winH = leafH * 0.436;
    const winBot = leafH * 0.165;
    const winY = winBot + winH / 2;
    const hingeY = [leafH * 0.18, leafH * 0.54, leafH * 0.90];

    for (let i = 0; i < 4; i++) {
      const x0 = innerL + i * (leafW + mull);
      const cx = x0 + leafW / 2;

      // 蓝色门扇
      B(g, leafW, leafH, 0.09, blue, cx, leafCY, 0.085,
        { threshold: 40, color: 0x1d3542, opacity: 0.45 }, { cast: false, name: `门扇 ${i + 1}` });
      // 门扇右侧缝隙阴影
      B(g, 0.035, leafH, 0.10, doorSeam, x0 + leafW + 0.01, leafCY, 0.085, null);
      // 白色窗框
      B(g, winW + 0.2, winH + 0.2, 0.10, frameWhite, cx, winY, 0.105, { threshold: 40 });
      // 百叶玻璃
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMats[i]);
      glass.position.set(cx, winY, 0.162);
      glass.castShadow = true;
      g.add(glass);
      // 玻璃内衬
      B(g, winW, winH, 0.02, innerGlass, cx, winY, 0.158, null);

      // 铰链
      hingeY.forEach((hy) => B(g, 0.09, 0.22, 0.12, hinge, x0 - 0.035, hy, 0.10, null));

      // 门间竖梃
      if (i < 3) {
        const mx = x0 + leafW + mull / 2;
        B(g, mull, leafH, 0.17, frameWhite, mx, leafCY, 0.085, { threshold: 40 });
        hingeY.forEach((hy) => B(g, mull + 0.05, 0.16, 0.19, hinge, mx, hy, 0.085, null));
      }
    }
    // 最右侧门扇把手
    B(g, 0.07, 0.36, 0.07, doorHandle, innerR - 0.14, doorBot + leafH * 0.35, 0.17, null);
  }

  /* ---------- 长侧墙：疏散小门 + 落地配电箱（随檐高等比缩放） ---------- */
  {
    const k = H / 8.0;
    const darkFrame = std('#5f6267', { roughness: 0.7 });
    const greyDoor = std('#909498', { roughness: 0.8 });
    const sideWin = std('#d9dbde', { roughness: 0.7 });
    const sideHandle = std('#74787d', { roughness: 0.6 });

    // 疏散门
    B(g, 0.12, 3.02 * k, 1.30, darkFrame, W + 0.06, 1.51 * k, -1.10, { threshold: 40 });
    B(g, 0.10, 2.86 * k, 1.06, greyDoor, W + 0.10, 1.46 * k, -1.10, { threshold: 40 });
    B(g, 0.10, 1.44 * k, 0.62, sideWin, W + 0.13, 1.86 * k, -1.10, { threshold: 40 });
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 1.30 * k),
      std('#dfe5ea', { roughness: 0.25 })
    );
    pane.rotation.y = Math.PI / 2;
    pane.position.set(W + 0.185, 1.86 * k, -1.10);
    g.add(pane);
    B(g, 0.06, 0.22, 0.07, sideHandle, W + 0.17, 1.12 * k, -0.70, null);

    // 落地配电箱
    const cbH = 1.95 * k;
    const cbFront = texMat({ preset: 'controlBox' }, { roughness: 0.75 });
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.55, cbH, 1.15), [
      cbFront, std('#bcbec1'), std('#cfd1d3'), std('#9c9fa3'), std('#c4c6c8'), std('#b4b6b9'),
    ]);
    cb.name = '落地配电箱';
    cb.position.set(W + 0.30, cbH / 2, -2.80);
    cb.castShadow = true;
    cb.receiveShadow = true;
    addEdges(cb, 30, 0x30323a, 0.55);
    g.add(cb);
  }

  return g;
}

/* ============================================================
 * 设备机组（B 标志主机组 + 弯头烟罩 + 弧形罩柜体）
 * 坐标系与厂房一致：以厂房前左角点为基准，贴着厂房右侧（+X）排布
 * ============================================================ */
export function buildHvacCluster() {
  const g = new THREE.Group();
  g.name = '设备机组';

  const M = {
    cabA: std('#cfd1d4'), cabB: std('#f4f3f1'), cabC: std('#b9bcc0'),
    cowl: std('#56524f', { roughness: 0.9 }),
    capLight: std('#b9b9ba', { roughness: 0.9 }),
    strip: std('#dadbdd'),
    fanBase: std('#3a3c3f'), fanBody: std('#24262a', { roughness: 0.55 }),
    fanGrille: std('#c3c8cc', { roughness: 0.4, metalness: 0.5 }),
    fanHub: std('#8b9196'), metal: std('#9aa0a5', { roughness: 0.45, metalness: 0.35 }),
    bandDark: std('#262628', { roughness: 0.7 }), lip: std('#38383a'),
    stone: texMat({ preset: 'stone' }, { roughness: 0.96 }),
    grid2x4W: texMat({ preset: 'grid', cols: 2, rows: 4, bg: '#f2f1ef' }),
    grid2x4G: texMat({ preset: 'grid', cols: 2, rows: 4, bg: '#dcdee0' }),
    grid2x2W: texMat({ preset: 'grid', cols: 2, rows: 2, bg: '#f2f1ef' }),
    grid2x2G: texMat({ preset: 'grid', cols: 2, rows: 2, bg: '#dcdee0' }),
    grid2x2LG: texMat({ preset: 'grid', cols: 2, rows: 2, bg: '#e7e8e9' }),
    grid2x2MG: texMat({ preset: 'grid', cols: 2, rows: 2, bg: '#d3d5d8' }),
    grid2x3G: texMat({ preset: 'grid', cols: 2, rows: 3, bg: '#dfe1e3' }),
    metalTop: texMat({ preset: 'metalTop' }, { roughness: 0.7, metalness: 0.25 }),
    topSeam: texMat({ preset: 'topSeam' }),
    uf1: texMat({ preset: 'unitFront', width: 3.5, height: 4.3 }, { roughness: 0.86 }),
    uf2: texMat({ preset: 'unitFront', width: 4.0, height: 5.0 }, { roughness: 0.86 }),
  };

  /* ---------- 弧形罩柜体组件 ---------- */
  function cowlUnit({ x0, x1, z0, z1, yB, yT, Ro, Ri, frontM, sideM, capZ, depth, translateZ }) {
    const W = x1 - x0, D = z0 - z1, H = yT - yB;
    B(g, W + 0.08, yB, D + 0.08, M.stone, (x0 + x1) / 2, yB / 2, (z0 + z1) / 2);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [frontM, M.cabA, M.cabB, M.cabC, sideM, M.cabA]);
    cab.position.set((x0 + x1) / 2, yB + H / 2, (z0 + z1) / 2);
    cab.castShadow = true; cab.receiveShadow = true;
    addEdges(cab, 30, 0x30323a, 0.55);
    g.add(cab);

    const shape = { type: 'cowl', cx: x0 - 0.02, cy: yT, Ro, Ri };
    const cowl = extrudeShape(shape, depth, 44, [0, 0, translateZ], M.cowl);
    const cowlMesh = new THREE.Mesh(cowl.geometry, cowl.material);
    cowlMesh.castShadow = true; cowlMesh.receiveShadow = true;
    addEdges(cowlMesh, 50, 0x2e2c2b, 0.45);
    g.add(cowlMesh);

    const cap = extrudeShape(shape, 0.05, 44, [0, 0, capZ], M.capLight);
    g.add(new THREE.Mesh(cap.geometry, cap.material));

    B(g, W + 0.03, 0.14, depth, M.strip, (x0 + x1) / 2, yT - 0.29, (z0 + z1) / 2, null);
  }

  /* ---------- 顶部小风机 ---------- */
  function makeFan(x, y, z) {
    const fan = new THREE.Group();
    fan.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.9), M.fanBase);
    base.position.y = 0.04; base.castShadow = true; fan.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.26, 28), M.fanBody);
    body.position.y = 0.21; body.castShadow = true; fan.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 10, 30), M.metal);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.34; fan.add(ring);
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 0.05), M.fanGrille);
      bar.position.y = 0.35; bar.rotation.y = (i * Math.PI) / 4; fan.add(bar);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), M.fanHub);
    hub.position.y = 0.37; fan.add(hub);
    g.add(fan);
  }

  /* ---------- B 标志主机组 ---------- */
  function mainUnit({ x0, x1, z0, z1, yTop, frontM, fanPos }) {
    const yBody = 0.42, pleat = 0.10;
    const W = x1 - x0, D = z0 - z1, H = yTop - yBody;
    B(g, W + pleat * 2, yBody, D + pleat * 2, M.stone, (x0 + x1) / 2, yBody / 2, (z0 + z1) / 2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [frontM, M.cabA, M.topSeam, M.cabC, M.grid2x3G, M.cabA]);
    body.position.set((x0 + x1) / 2, yBody + H / 2, (z0 + z1) / 2);
    body.castShadow = true; body.receiveShadow = true;
    addEdges(body, 30, 0x2c2d31, 0.6);
    g.add(body);
    makeFan(fanPos[0], fanPos[1], fanPos[2]);
  }

  /* ---------- 90° 弯头烟罩 ---------- */
  function makeElbow({ xL, yB, yS, w, Ri, zFront, zBack }) {
    const Ro = w + Ri, Cx = xL + Ro, Cy = yS;
    const depth = zFront - zBack;
    const zMid = (zFront + zBack) / 2;
    const duct = extrudeShape({ type: 'elbow', xL, yB, yS, w, Ri }, depth, 48, [0, 0, zBack], M.stone);
    const mesh = new THREE.Mesh(duct.geometry, duct.material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    addEdges(mesh, 55, 0x232323, 0.5);
    g.add(mesh);

    [yB + (yS - yB) * 0.42, yS - 0.02].forEach((by) => {
      B(g, w + 0.10, 0.075, depth + 0.08, M.bandDark, xL + w / 2, by, zMid, null);
    });
    B(g, 0.04, Ro - Ri, depth, M.lip, Cx + 0.01, Cy + (Ro + Ri) / 2, zMid, null);
  }

  // 左侧高柜 + 弧形罩
  cowlUnit({
    x0: 11.80, x1: 14.00, z0: -3.50, z1: -5.70, yB: 0.20, yT: 4.85,
    Ro: 2.34, Ri: 2.17, frontM: M.grid2x4W, sideM: M.grid2x4G,
    capZ: -3.48, depth: 2.30, translateZ: -5.75,
  });

  // 左侧矮柜
  B(g, 2.28, 0.16, 2.20, M.stone, 15.10, 0.08, -4.64);
  {
    const L2 = new THREE.Mesh(new THREE.BoxGeometry(2.20, 2.40, 2.12), [M.grid2x2W, M.cabA, M.metalTop, M.cabC, M.grid2x2G, M.cabA]);
    L2.position.set(15.10, 1.36, -4.64);
    L2.castShadow = true; L2.receiveShadow = true;
    addEdges(L2, 30, 0x30323a, 0.55);
    g.add(L2);
  }

  // 主机组 1 / 2
  mainUnit({ x0: 12.10, x1: 15.10, z0: -6.05, z1: -9.55, yTop: 4.72, frontM: M.uf1, fanPos: [13.75, 4.72, -6.62] });
  mainUnit({ x0: 12.35, x1: 15.45, z0: -9.95, z1: -13.95, yTop: 5.42, frontM: M.uf2, fanPos: [14.05, 5.42, -10.55] });

  // 两座弯头烟罩
  makeElbow({ xL: 12.58, yB: 4.50, yS: 5.98, w: 1.24, Ri: 0.34, zFront: -6.55, zBack: -8.35 });
  makeElbow({ xL: 12.82, yB: 5.20, yS: 7.38, w: 1.30, Ri: 0.36, zFront: -10.40, zBack: -12.40 });

  // 尾部弧形罩机组
  cowlUnit({
    x0: 12.60, x1: 15.00, z0: -14.05, z1: -16.45, yB: 0.18, yT: 4.30,
    Ro: 2.52, Ri: 2.35, frontM: M.grid2x2W, sideM: M.grid2x2G,
    capZ: -14.03, depth: 2.52, translateZ: -16.51,
  });

  // 右侧灰白矮柜
  B(g, 1.98, 0.16, 3.08, M.stone, 16.40, 0.08, -12.45);
  {
    const L3 = new THREE.Mesh(new THREE.BoxGeometry(1.90, 2.62, 3.00), [M.grid2x2LG, M.cabA, M.metalTop, M.cabC, M.grid2x2MG, M.cabA]);
    L3.position.set(16.40, 1.47, -12.45);
    L3.castShadow = true; L3.receiveShadow = true;
    addEdges(L3, 30, 0x30323a, 0.55);
    g.add(L3);
  }

  return g;
}

/* ============================================================
 * 整体模型：台座 + 厂房建筑 + 设备机组 合成为一个整体对象
 * params 与厂房建筑一致；台座按尺寸自动外扩，设备机组自动贴合厂房右侧
 * 原点 = 厂房前左地面角点
 * ============================================================ */
export function buildFactoryModel(params = {}) {
  const W = Math.max(6, params.width ?? 11.5);
  const L = Math.max(6, params.depth ?? 20);

  const g = new THREE.Group();
  g.name = '厂房模型';

  // 台座：以厂房为基准自动外扩（左 2.6 / 右 8.1 / 前 7.0 / 后 3.5），顶面位于 y = 0
  const pad = buildBasePad({ width: W + 10.7, depth: L + 10.5, thickness: 0.56 });
  pad.position.set((W + 5.5) / 2, -0.28, (3.5 - L) / 2);
  g.add(pad);

  // 厂房建筑
  g.add(buildFactoryBuilding(params));

  // 设备机组：贴合厂房右侧墙
  const equip = buildHvacCluster();
  equip.position.set(W - 11.5, 0, 0);
  g.add(equip);

  return g;
}

/* ============================================================
 * 双曲线自然通风冷却塔（参数化）
 * params: { height, baseRadius, throatRadius, topRadius, shellColor, rimColor }
 * 原点 = 塔底中心（水池底面 y = 0）
 * ============================================================ */
export function buildCoolingTower(params = {}) {
  const baked = buildPlantModel('coolingTower', params);
  if (baked) return baked;
  const H = Math.max(10, params.height ?? 55);
  const Rb = Math.max(4, params.baseRadius ?? 22);
  const Rt = Math.max(2, params.throatRadius ?? 11);
  const Rtop = Math.max(3, params.topRadius ?? 14.5);
  const shellColor = params.shellColor ?? '#d8cdbc';
  const rimColor = params.rimColor ?? '#8f5a49';

  const g = new THREE.Group();
  g.name = '冷却塔';

  // ---------- 台座 ----------
  const basinR = Rb * 1.18;
  const pad = buildBasePad({ width: basinR * 2 + 14, depth: basinR * 2 + 14, thickness: 0.56 });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 集水池 ----------
  const basinH = Math.max(1.2, H * 0.045);
  const concrete = std('#a8a299', { roughness: 0.92 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(basinR, basinR, basinH, 64), concrete);
  basin.name = '集水池';
  basin.position.y = basinH / 2;
  basin.castShadow = true;
  basin.receiveShadow = true;
  g.add(basin);

  // 池壁压顶环
  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(basinR - 0.15, Math.max(0.3, Rb * 0.02), 8, 64), std('#bcb6aa', { roughness: 0.9 }));
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.y = basinH;
  g.add(basinRim);

  // 水面
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(basinR - 0.9, 64),
    std('#6fa7c2', { roughness: 0.18, metalness: 0.12 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = basinH - 0.22;
  water.receiveShadow = true;
  g.add(water);

  // ---------- 双曲线塔筒 ----------
  const inletH = Math.max(2, H * 0.085);        // 进风口高度（池顶到塔筒下沿）
  const yShellBot = basinH + inletH;
  const yThroat = yShellBot + (H - yShellBot) * 0.70;

  function radiusAt(y) {
    if (y <= yThroat) {
      const span = Math.max(0.001, yThroat - yShellBot);
      const t = Math.min(1, Math.max(0, (yThroat - y) / span));
      return Rt + (Rb - Rt) * t * t;
    }
    const span = Math.max(0.001, H - yThroat);
    const t = Math.min(1, Math.max(0, (y - yThroat) / span));
    return Rt + (Rtop - Rt) * t * t;
  }

  const STEPS = 56;
  const profile = [];
  for (let i = 0; i <= STEPS; i++) {
    const y = yShellBot + (H - yShellBot) * i / STEPS;
    profile.push(new THREE.Vector2(radiusAt(y), y));
  }
  const shellGeo = new THREE.LatheGeometry(profile, 72);
  const shell = new THREE.Mesh(
    shellGeo,
    std(shellColor, { roughness: 0.9, side: THREE.DoubleSide })
  );
  shell.name = '双曲线塔筒';
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  // 塔筒下沿环梁
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(Rb, Math.max(0.35, Rb * 0.028), 10, 72),
    std('#c9c2b5', { roughness: 0.88 })
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = yShellBot;
  baseRing.castShadow = true;
  g.add(baseRing);

  // 顶部环梁（风口檐口）
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(Rtop, Math.max(0.4, Rtop * 0.045), 12, 72),
    std(rimColor, { roughness: 0.8 })
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = H;
  topRing.castShadow = true;
  g.add(topRing);

  // 筒口内壁（暗示中空）
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(Rtop - 0.35, 72),
    std('#3b3f45', { roughness: 0.95, side: THREE.DoubleSide })
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = H - 1.2;
  g.add(inner);

  // ---------- 进风斜柱（沿圆周） ----------
  const colMat = std('#cfc8bc', { roughness: 0.9 });
  const addStrut = (a, b, thick) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), colMat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  const N = 28;
  const footR = basinR - Math.max(0.6, Rb * 0.03);
  const headR = Rb;
  const thick = Math.max(0.5, Rb * 0.045);
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const foot = new THREE.Vector3(c * footR, basinH, s * footR);
    const head = new THREE.Vector3(c * headR, yShellBot, s * headR);
    addStrut(foot, head, thick);
    // 交叉斜撑（相邻柱脚 → 柱顶），形成 X 形进风支撑
    const ang2 = ((i + 0.5) / N) * Math.PI * 2;
    const c2 = Math.cos(ang2), s2 = Math.sin(ang2);
    const foot2 = new THREE.Vector3(c2 * footR, basinH, s2 * footR);
    addStrut(foot2, head, thick * 0.72);
  }

  return g;
}

/* ============================================================
 * 地板台座（独立素材）：与厂房地面同款，顶面位于 y = 0
 * params: { width(X), depth(Z), thickness(Y), color }
 * ============================================================ */
export function buildFloorSlab(params = {}) {
  const width = Math.max(2, params.width ?? 22.2);
  const depth = Math.max(2, params.depth ?? 30.5);
  const thickness = Math.max(0.1, params.thickness ?? 0.56);

  const g = new THREE.Group();
  g.name = '地板';

  const pad = buildBasePad({ width, depth, thickness, color: params.color ?? '#7c7568' });
  pad.position.y = -thickness / 2;
  g.add(pad);
  return g;
}

/* ============================================================
 * 储煤穹顶（参数化）
 * params: { radius, domeHeight, baseHeight, shellColor, baseColor }
 * 原点 = 穹顶底部中心（地面 y = 0）
 * ============================================================ */
export function buildCoalDome(params = {}) {
  const R = Math.max(5, params.radius ?? 26);
  const domeH = Math.max(2, params.domeHeight ?? R * 0.82);
  const baseH = Math.max(1, params.baseHeight ?? R * 0.22);
  const shellColor = params.shellColor ?? '#f2f1ec';
  const baseColor = params.baseColor ?? '#d9d7d1';

  const g = new THREE.Group();
  g.name = '储煤穹顶';

  // ---------- 台座 ----------
  const pad = buildBasePad({ width: R * 2 + 14, depth: R * 2 + 14, thickness: 0.56 });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 底墙（圆柱裙座） ----------
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R * 1.008, baseH, 72, 1, true),
    std(baseColor, { roughness: 0.9, side: THREE.DoubleSide })
  );
  wall.name = '底墙';
  wall.position.y = baseH / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // 底墙顶/底环线
  for (const [y, tube] of [[baseH, R * 0.011], [0.06, R * 0.014]]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(R + (y === baseH ? 0.04 : R * 0.008), Math.max(0.12, tube), 8, 72),
      std('#c6c3bb', { roughness: 0.88 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }

  // ---------- 半球穹顶（经纬轮廓旋转体） ----------
  const STEPS = 48;
  const profile = [];
  for (let i = 0; i <= STEPS; i++) {
    const a = (i / STEPS) * (Math.PI / 2);
    profile.push(new THREE.Vector2(R * Math.cos(a), baseH + domeH * Math.sin(a)));
  }
  const dome = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 72),
    std(shellColor, { roughness: 0.86 })
  );
  dome.name = '穹顶';
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // 穹顶底部环梁
  const skirt = new THREE.Mesh(
    new THREE.TorusGeometry(R, Math.max(0.22, R * 0.014), 8, 72),
    std(baseColor, { roughness: 0.88 })
  );
  skirt.rotation.x = Math.PI / 2;
  skirt.position.y = baseH;
  g.add(skirt);

  // 顶部采光帽 / 通风帽
  const capR = R * 0.09;
  const capH = Math.max(0.6, R * 0.035);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.86, capR, capH, 36),
    std('#e6e4de', { roughness: 0.8 })
  );
  cap.position.y = baseH + domeH + capH / 2 - 0.25;
  cap.castShadow = true;
  g.add(cap);
  const capTop = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.72, capR * 0.72, 0.12, 36),
    std('#9da3ab', { roughness: 0.6, metalness: 0.25 })
  );
  capTop.position.y = baseH + domeH + capH - 0.2;
  g.add(capTop);

  // 穹顶上部一圈小型通风器（照片中顶部的小凸起）
  const NV = 6;
  const ventR = R * 0.055;
  for (let i = 0; i < NV; i++) {
    const ang = (i / NV) * Math.PI * 2 + Math.PI / NV;
    const rr = R * 0.44;                       // 所在环的平面半径
    const cosA = Math.min(1, rr / R);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const vent = new THREE.Mesh(
      new THREE.CylinderGeometry(ventR * 0.8, ventR, Math.max(0.5, R * 0.028), 20),
      std('#d5d1c8', { roughness: 0.82 })
    );
    vent.position.set(Math.cos(ang) * rr, baseH + domeH * sinA + R * 0.012, Math.sin(ang) * rr);
    vent.castShadow = true;
    g.add(vent);
  }

  return g;
}

/* ============================================================
 * 绿地台座（独立素材）：顶面草地贴图，顶面位于 y = 0
 * params: { width(X), depth(Z), thickness(Y), color }
 * ============================================================ */
export function buildGrassSlab(params = {}) {
  const width = Math.max(2, params.width ?? 30);
  const depth = Math.max(2, params.depth ?? 20);
  const thickness = Math.max(0.05, params.thickness ?? 0.2);
  const color = params.color ?? '#6f9e55';

  const g = new THREE.Group();
  g.name = '绿地';

  const topM = texMat({
    preset: 'grassTop',
    base: color,
    repeat: [Math.max(1, Math.round(width / 6)), Math.max(1, Math.round(depth / 6))],
  }, { roughness: 0.96 });
  const sideA = std(shadeHex(color, 0.66), { roughness: 0.95 });
  const sideB = std(shadeHex(color, 0.52), { roughness: 0.95 });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, depth), [sideB, sideB, topM, sideA, sideA, sideA]);
  slab.name = '绿地主体';
  slab.position.y = thickness / 2;
  slab.castShadow = true;
  slab.receiveShadow = true;
  addEdges(slab, 30, 0x2c3a24, 0.35);
  g.add(slab);
  return g;
}

/* ============================================================
 * 干煤棚（参数化）：长条形半圆拱（筒拱）煤棚
 * params: { width(X 跨度), length(Z 长度), height(Y 拱高), shellColor, ribColor }
 * 原点 = 棚底中心，地面 y = 0
 * ============================================================ */
export function buildCoalShed(params = {}) {
  const W = Math.max(6, params.width ?? 30);
  const L = Math.max(6, params.length ?? 80);
  const H = Math.max(2, params.height ?? 12);
  const shellColor = params.shellColor ?? '#eceef0';
  const ribColor = params.ribColor ?? '#2c5fa5';

  const R = W / 2;             // 半圆半径（跨度的一半）
  const scaleY = H / R;        // 拱高 / 半径：将半圆压/拉成半椭圆

  const g = new THREE.Group();
  g.name = '干煤棚';

  // ---------- 台座 ----------
  const pad = buildBasePad({ width: W + 12, depth: L + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 筒拱屋面（半椭圆筒壳，轴向沿 Z） ----------
  const shellGeo = new THREE.CylinderGeometry(R, R, L, 48, 1, true, Math.PI / 2, Math.PI);
  shellGeo.rotateX(Math.PI / 2); // 圆柱轴由 Y 转到 Z，拱面朝上
  const shell = new THREE.Mesh(
    shellGeo,
    std(shellColor, { roughness: 0.82, side: THREE.DoubleSide })
  );
  shell.name = '拱形屋面';
  shell.scale.y = scaleY;
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  // ---------- 拱肋（沿长度方向等距排布的深色弧形肋） ----------
  const ribMat = std(ribColor, { roughness: 0.55, metalness: 0.2 });
  const ribThick = Math.max(0.16, R * 0.022);
  const M = Math.max(4, Math.round(L / 7));
  for (let i = 0; i <= M; i++) {
    const z = -L / 2 + (L * i) / M;
    const isEnd = i === 0 || i === M;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(R, ribThick * (isEnd ? 1.8 : 1), 8, 32, Math.PI),
      ribMat
    );
    rib.position.set(0, 0, z);
    rib.scale.y = scaleY;
    rib.castShadow = true;
    g.add(rib);
  }

  // ---------- 两端山墙封板 + 端门 ----------
  const endShape = new THREE.Shape();
  endShape.moveTo(-R, 0);
  endShape.absellipse(0, 0, R, H, Math.PI, 0, true, 0);
  endShape.lineTo(-R, 0);
  const endGeo = new THREE.ShapeGeometry(endShape, 32);
  const endMat = std(shadeHex(shellColor, 0.92), { roughness: 0.85, side: THREE.DoubleSide });
  for (const z of [L / 2 - 0.05, -L / 2 + 0.05]) {
    const endWall = new THREE.Mesh(endGeo, endMat);
    endWall.position.z = z;
    endWall.castShadow = true;
    g.add(endWall);

    // 端门（深色矩形洞口）
    const doorW = Math.max(2, R * 0.34);
    const doorH = Math.max(2.2, H * 0.46);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), std('#3d4c5c', { roughness: 0.8 }));
    door.position.set(0, doorH / 2, z + Math.sign(z) * 0.06);
    if (z < 0) door.rotation.y = Math.PI;
    g.add(door);
  }

  // ---------- 两侧蓝色裙脚 ----------
  const skirtMat = std(ribColor, { roughness: 0.6, metalness: 0.15 });
  const skirtH = Math.max(0.35, H * 0.055);
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.25, R * 0.03), skirtH, L + 0.3), skirtMat);
    skirt.position.set(sx * (R + ribThick * 1.4), skirtH / 2, 0);
    skirt.castShadow = true;
    g.add(skirt);
  }

  return g;
}

/* ============================================================
 * 锅炉房（参数化）：工业厂房体量，浅色金属板墙 + 窗带 + 蓝色檐口饰带 + 平屋顶设备
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * 原点 = 建筑前左角在地面的投影中心（实际以底中心为原点，y: 0 → height）
 * ============================================================ */
export function buildBoilerHouse(params = {}) {
  const baked = buildPlantModel('boilerHouse', params);
  if (baked) return baked;
  const W = Math.max(8, params.width ?? 36);
  const L = Math.max(8, params.depth ?? 24);
  // 层高（默认 5，最大 15）× 层数 = 总高度；兼容旧数据仅有 height 的情况
  const floorHeight = Math.min(15, Math.max(2, params.floorHeight ?? 5));
  const floors = Math.min(20, Math.max(1, Math.round(params.floors ?? (params.height ? params.height / 5 : 10))));
  const H = floors * floorHeight;
  const wallColor = params.wallColor ?? '#e6e8ea';
  const accentColor = params.accentColor ?? '#2c5fa5';

  const g = new THREE.Group();
  g.name = '锅炉房';

  // ---------- 台座 ----------
  const pad = buildBasePad({ width: W + 12, depth: L + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 主厂房体量（四面墙 + 平屋面） ----------
  const baysX = Math.max(2, Math.round(W / 8));   // 面宽方向开间数
  const baysZ = Math.max(2, Math.round(L / 8));
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows: floors, repeat: [baysZ, 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows: floors, repeat: [baysX, 1] }, { roughness: 0.82 });
  const roofM = std('#9da1a6', { roughness: 0.9 });
  const mainMat = [wallLong, wallLong, roofM, wallLong, wallFront, wallFront];

  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), mainMat);
  main.name = '主厂房';
  main.position.y = H / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  addEdges(main, 30, 0x353a42, 0.45);
  g.add(main);

  // ---------- 底部混凝土勒脚 ----------
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.35, Math.max(0.8, H * 0.055), L + 0.35),
    std('#8f9296', { roughness: 0.92 })
  );
  skirt.position.y = Math.max(0.4, H * 0.0275);
  skirt.receiveShadow = true;
  g.add(skirt);

  // ---------- 顶部蓝色檐口饰带 + 平屋顶板 ----------
  const bandH = Math.max(0.7, H * 0.055);
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.6, bandH, L + 0.6),
    std(accentColor, { roughness: 0.6, metalness: 0.15 })
  );
  cornice.position.y = H - bandH / 2;
  cornice.castShadow = true;
  g.add(cornice);

  const roofSlab = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.9, Math.max(0.35, H * 0.025), L + 0.9),
    std('#a7abb0', { roughness: 0.9 })
  );
  roofSlab.position.y = H + Math.max(0.18, H * 0.0125);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  addEdges(roofSlab, 30, 0x3a3f46, 0.4);
  g.add(roofSlab);

  // ---------- 正面（+Z）大型卷帘门 ----------
  // 门高固定为 5 m，不随层高 / 层数变化
  const doorW = Math.max(3.2, W * 0.2);
  const doorH = 5;
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(doorW, doorH, Math.max(0.28, W * 0.012)),
    std('#59636e', { roughness: 0.7, metalness: 0.15 })
  );
  door.position.set(-W * 0.22, doorH / 2, L / 2 + Math.max(0.14, W * 0.006));
  door.castShadow = true;
  addEdges(door, 30, 0x2c333c, 0.5);
  g.add(door);

  // 卷帘门上方雨棚
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + 1.4, Math.max(0.18, H * 0.014), 1.6),
    std(accentColor, { roughness: 0.6, metalness: 0.15 })
  );
  canopy.position.set(-W * 0.22, doorH + 0.35, L / 2 + 0.75);
  canopy.castShadow = true;
  g.add(canopy);

  return g;
}

/* ============================================================
 * 办公楼（参数化）：白色壁柱 + 米黄砖墙板 + 竖向大窗 + 顶部高窗带 + 转角玻璃塔 + 入口雨棚
 * params: { width(X), depth(Z), floors, floorHeight(Y 每层), wallColor, accentColor, glassColor }
 * 原点 = 办公楼底中心，地面 y = 0
 * ============================================================ */
export function buildOfficeBuilding(params = {}) {
  const baked = buildPlantModel('officeBuilding', params);
  if (baked) return baked;
  const W = Math.max(10, params.width ?? 40);
  const L = Math.max(10, params.depth ?? 26);
  const floorHeight = Math.min(15, Math.max(3, params.floorHeight ?? 4.5));
  const floors = Math.min(20, Math.max(1, Math.round(params.floors ?? 2)));
  const H = floors * floorHeight;
  const wallColor = params.wallColor ?? '#f4f5f6';
  const accentColor = params.accentColor ?? '#d9c9a8';
  const glassColor = params.glassColor ?? '#3f536b';

  const g = new THREE.Group();
  g.name = '办公楼';

  // ---------- 台座 ----------
  const pad = buildBasePad({ width: W + 14, depth: L + 14, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 主体（四面立面 + 屋顶） ----------
  const baysX = Math.max(2, Math.round(W / 5.5));
  const baysZ = Math.max(2, Math.round(L / 5.5));
  const wallLong = texMat({ preset: 'officeFacade', bg: wallColor, accent: accentColor, glass: glassColor, cols: baysZ, rows: floors }, { roughness: 0.86 });
  const wallFront = texMat({ preset: 'officeFacade', bg: wallColor, accent: accentColor, glass: glassColor, cols: baysX, rows: floors }, { roughness: 0.86 });
  const roofM = std('#9aa0a6', { roughness: 0.92 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  main.name = '办公楼主体';
  main.position.y = H / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  addEdges(main, 30, 0x3a3f47, 0.45);
  g.add(main);

  // ---------- 底部石材勒脚 ----------
  const plinthH = Math.max(0.8, 1.1);
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.4, plinthH, L + 0.4),
    std('#9b9d9f', { roughness: 0.92 })
  );
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  // ---------- 顶部白色檐口 + 平屋面 ----------
  const corniceH = Math.max(0.55, H * 0.055 + 0.35);
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(W + 1.6, corniceH, L + 1.6),
    std(wallColor, { roughness: 0.86 })
  );
  cornice.position.y = H + corniceH / 2 - 0.05;
  cornice.castShadow = true;
  addEdges(cornice, 30, 0x3a3f47, 0.4);
  g.add(cornice);
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(W + 1.5, 0.12, L + 1.5),
    std('#9aa0a6', { roughness: 0.92 })
  );
  roofCap.position.y = H + corniceH - 0.01;
  g.add(roofCap);

  // ---------- 顶部通长高窗带（檐口下方一圈） ----------
  const clH = Math.min(1.35, floorHeight * 0.3);
  const clY = H - clH / 2 - 0.15;
  const stripFront = texMat({ preset: 'grid', cols: baysX, rows: 1, bg: glassColor, line: '#e6eaee', lw: 6 }, { roughness: 0.4, metalness: 0.2 });
  const stripSide = texMat({ preset: 'grid', cols: baysZ, rows: 1, bg: glassColor, line: '#e6eaee', lw: 6 }, { roughness: 0.4, metalness: 0.2 });
  for (const sz of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, clH, 0.12), stripFront);
    strip.position.set(0, clY, sz * (L / 2 + 0.02));
    g.add(strip);
  }
  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, clH, L + 0.12), stripSide);
    strip.position.set(sx * (W / 2 + 0.02), clY, 0);
    g.add(strip);
  }

  // ---------- 转角玻璃塔（左前角，高出屋面） ----------
  const T = Math.min(10, Math.max(4, Math.min(W, L) * 0.24));
  const towerH = H + Math.max(2.2, floorHeight * 0.6);
  const gridRows = Math.max(4, Math.round(towerH / 2.1));
  const towerGlass = texMat({ preset: 'grid', cols: 3, rows: gridRows, bg: glassColor, line: '#d9dfe6', lw: 6 }, { roughness: 0.35, metalness: 0.25 });
  const towerTop = std('#3d4249', { roughness: 0.8 });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(T, towerH, T), [towerGlass, towerGlass, towerTop, towerTop, towerGlass, towerGlass]);
  tower.name = '转角玻璃塔';
  tower.position.set(-W / 2 + T * 0.15, towerH / 2, L / 2 - T * 0.15);
  tower.castShadow = true;
  tower.receiveShadow = true;
  addEdges(tower, 30, 0x272d35, 0.5);
  g.add(tower);
  // 塔顶白色线脚 + 深色压顶
  const twTrim = new THREE.Mesh(new THREE.BoxGeometry(T + 0.5, 0.32, T + 0.5), std(wallColor, { roughness: 0.86 }));
  twTrim.position.set(tower.position.x, towerH - 0.4, tower.position.z);
  g.add(twTrim);
  const twCap = new THREE.Mesh(new THREE.BoxGeometry(T + 0.9, 0.42, T + 0.9), std('#3d4249', { roughness: 0.8 }));
  twCap.position.set(tower.position.x, towerH + 0.21, tower.position.z);
  twCap.castShadow = true;
  g.add(twCap);
  const twCapTop = new THREE.Mesh(new THREE.BoxGeometry(T + 0.55, 0.16, T + 0.55), std('#565c64', { roughness: 0.85 }));
  twCapTop.position.set(tower.position.x, towerH + 0.48, tower.position.z);
  g.add(twCapTop);

  // ---------- 正面入口雨棚 + 立柱 + 台阶 ----------
  const entX = W * 0.16;
  const entW = Math.max(5, W * 0.24);
  const entY = floorHeight * 0.76;
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(entW, 0.42, 3.4),
    std(wallColor, { roughness: 0.82 })
  );
  canopy.position.set(entX, entY, L / 2 + 1.55);
  canopy.castShadow = true;
  addEdges(canopy, 30, 0x3a3f47, 0.45);
  g.add(canopy);
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, entY, 0.5),
      std(wallColor, { roughness: 0.86 })
    );
    col.position.set(entX + sx * (entW / 2 - 0.65), entY / 2, L / 2 + 2.9);
    col.castShadow = true;
    g.add(col);
  }
  // 入口门（深色玻璃 + 白色门框）
  const doorW = Math.max(3.4, entW * 0.72);
  const doorH = Math.max(2.8, floorHeight - 1.1);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(doorW, doorH, 0.22),
    std(shadeHex(glassColor, 0.85), { roughness: 0.35, metalness: 0.25 })
  );
  door.position.set(entX, doorH / 2, L / 2 + 0.1);
  g.add(door);
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + 0.5, 0.24, 0.3),
    std(wallColor, { roughness: 0.86 })
  );
  doorFrame.position.set(entX, doorH + 0.08, L / 2 + 0.12);
  g.add(doorFrame);
  // 入口台阶
  for (let k = 0; k < 2; k++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(entW + 0.8 - k * 0.6, 0.16, 2.6 - k * 0.5),
      std('#b0b2b4', { roughness: 0.92 })
    );
    step.position.set(entX, 0.08 + k * 0.16, L / 2 + 1.5 - k * 0.15);
    step.receiveShadow = true;
    g.add(step);
  }

  return g;
}

/* ============================================================
 * 长条办公楼（参数化）：首层内退玻璃柱廊 + 上层悬挑，米黄横墙板立面，玻璃窗与红色装饰板相间
 * params: { width(X), depth(Z), floors, floorHeight(Y 每层), wallColor, accentColor, glassColor }
 * 原点 = 建筑底中心，地面 y = 0
 * ============================================================ */
export function buildOfficeBlock(params = {}) {
  const W = Math.max(12, params.width ?? 72);
  const D = Math.max(8, params.depth ?? 18);
  const floorHeight = Math.min(15, Math.max(3, params.floorHeight ?? 4.2));
  const floors = Math.max(2, Math.min(10, Math.round(params.floors ?? 2)));
  const wallColor = params.wallColor ?? '#e7d8a4';
  const accentColor = params.accentColor ?? '#b94a32';
  const glassColor = params.glassColor ?? '#3f4e5c';

  const g = new THREE.Group();
  g.name = '办公楼 2';

  // ---------- 台座 ----------
  const pad = buildBasePad({ width: W + 14, depth: D + 14, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // ---------- 首层：内退玻璃幕墙 + 外圈灰色柱廊 ----------
  const ins = Math.min(1.8, D * 0.12);     // 首层内退距离（形成上层悬挑）
  const gh = floorHeight;
  const baysX = Math.max(3, Math.round(W / 4.6));
  const baysZ = Math.max(2, Math.round(D / 4.6));
  const shopFront = texMat({ preset: 'grid', cols: baysX, rows: 1, bg: glassColor, line: '#2b2f34', lw: 8 }, { roughness: 0.4, metalness: 0.2 });
  const shopSide = texMat({ preset: 'grid', cols: baysZ, rows: 1, bg: glassColor, line: '#2b2f34', lw: 8 }, { roughness: 0.4, metalness: 0.2 });
  const shopMat = [shopSide, shopSide, std('#8d9094', { roughness: 0.9 }), shopSide, shopFront, shopFront];
  const core = new THREE.Mesh(new THREE.BoxGeometry(W - ins * 2, gh, D - ins * 2), shopMat);
  core.name = '首层玻璃幕墙';
  core.position.y = gh / 2;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // 首层深灰基座
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(W - ins * 2 + 0.2, 0.35, D - ins * 2 + 0.2),
    std('#55585b', { roughness: 0.9 })
  );
  base.position.y = 0.175;
  base.receiveShadow = true;
  g.add(base);

  // 柱廊：外圈灰色方柱
  const colMat = std('#6e6e6c', { roughness: 0.9 });
  const colSize = 0.72;
  const colH = gh;
  const addCol = (x, z) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(colSize, colH, colSize), colMat);
    col.position.set(x, colH / 2, z);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  };
  const nX = Math.max(3, Math.round(W / 5.4));
  const nZ = Math.max(1, Math.round(D / 6));
  for (let i = 0; i <= nX; i++) {
    const x = -W / 2 + colSize / 2 + (W - colSize) * (i / nX);
    addCol(x, D / 2 - colSize / 2);
    addCol(x, -D / 2 + colSize / 2);
  }
  for (let j = 1; j < nZ; j++) {
    const z = -D / 2 + colSize / 2 + (D - colSize) * (j / nZ);
    addCol(-W / 2 + colSize / 2, z);
    addCol(W / 2 - colSize / 2, z);
  }

  // ---------- 楼层分隔挑板（上层悬挑底部阴影带） ----------
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.5, 0.3, D + 0.5),
    std('#55585b', { roughness: 0.9 })
  );
  slab.position.y = gh + 0.15;
  slab.castShadow = true;
  addEdges(slab, 30, 0x2e3236, 0.45);
  g.add(slab);

  // ---------- 上部楼层：米黄横墙板 + 玻璃窗 / 红板相间 ----------
  const upFloors = floors - 1;
  const upH = upFloors * floorHeight;
  const upBase = gh + 0.3;
  const wallLong = texMat({ preset: 'officeBlockFacade', bg: wallColor, accent: accentColor, glass: glassColor, cols: baysZ, rows: upFloors }, { roughness: 0.86 });
  const wallFront = texMat({ preset: 'officeBlockFacade', bg: wallColor, accent: accentColor, glass: glassColor, cols: baysX, rows: upFloors }, { roughness: 0.86 });
  const roofM = std('#8d9094', { roughness: 0.92 });
  const upper = new THREE.Mesh(new THREE.BoxGeometry(W, upH, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  upper.name = '上部楼层';
  upper.position.y = upBase + upH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  addEdges(upper, 30, 0x373b3f, 0.45);
  g.add(upper);

  // ---------- 顶部深色压顶（平屋面） ----------
  const H = upBase + upH;
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.3, 0.38, D + 0.3),
    std('#3b3d40', { roughness: 0.85 })
  );
  cap.position.y = H + 0.19;
  cap.castShadow = true;
  addEdges(cap, 30, 0x222427, 0.5);
  g.add(cap);

  return g;
}

/* ============================================================
 * 烟囱（参数化）：锥形混凝土套筒 + 红白航标条带 + 顶部内衬 + 航标灯
 * params: { height(Y), baseRadius, topRadius, shellColor, bandColor }
 * 原点 = 烟囱底中心，地面 y = 0
 * ============================================================ */
export function buildChimney(params = {}) {
  const baked = buildPlantModel('chimney', params);
  if (baked) return baked;
  const H = Math.min(600, Math.max(20, params.height ?? 180));
  const r0 = Math.min(60, Math.max(2, params.baseRadius ?? 9));
  const r1 = Math.min(30, Math.max(1, params.topRadius ?? 3.2));
  const shellColor = params.shellColor ?? '#d9d5cc';
  const bandColor = params.bandColor ?? '#c1493f';
  const g = new THREE.Group();
  g.name = '烟囱';

  const pad = buildBasePad({ width: r0 * 4 + 6, depth: r0 * 4 + 6, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(r0 + 1.4, r0 + 2.0, 2.6, 36), std('#a9a8a2', { roughness: 0.92 }));
  base.position.y = 1.3;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const bands = 8;
  const y0 = 2.6;
  const hBody = H - y0;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const ra = r0 + (r1 - r0) * t0;
    const rb = r0 + (r1 - r0) * t1;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rb, ra, hBody / bands, 40, 1, true),
      std(i % 2 === 0 ? shellColor : bandColor, { roughness: 0.82, side: THREE.DoubleSide })
    );
    seg.position.y = y0 + hBody * (t0 + t1) / 2;
    seg.castShadow = true;
    seg.receiveShadow = true;
    g.add(seg);
  }
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r1 + 0.35, r1 + 0.35, 0.6, 40), std('#9c9a95', { roughness: 0.85 }));
  rim.position.y = H - 0.3;
  g.add(rim);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 0.82, r1 * 0.82, 0.4, 32), std('#2f3134', { roughness: 0.95 }));
  inner.position.y = H - 0.05;
  g.add(inner);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.35, r1 * 0.16), 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  beacon.position.set(r1 * 0.9, H + 0.15, 0);
  g.add(beacon);
  return g;
}

/* ============================================================
 * 脱硫吸收塔（参数化）：圆柱钢塔 + 顶部环梁 + 检修平台环 + 侧向进口烟道 + 爬梯
 * params: { diameter, height(Y), bodyColor, accentColor }
 * ============================================================ */
export function buildAbsorberTower(params = {}) {
  const baked = buildPlantModel('absorberTower', params);
  if (baked) return baked;
  const D = Math.min(60, Math.max(4, params.diameter ?? 14));
  const H = Math.min(120, Math.max(10, params.height ?? 38));
  const bodyColor = params.bodyColor ?? '#dfe2e4';
  const accentColor = params.accentColor ?? '#3272b5';
  const R = D / 2;
  const g = new THREE.Group();
  g.name = '脱硫吸收塔';

  const pad = buildBasePad({ width: D * 2.6 + 6, depth: D * 2.6 + 6, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.8, R + 1.1, 2.4, 36), std('#a3a6a8', { roughness: 0.92 }));
  base.position.y = 1.2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const bodyH = H - 2.4;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bodyH, 36), std(bodyColor, { roughness: 0.72, metalness: 0.12 }));
  body.position.y = 2.4 + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  addEdges(body, 35, 0x3a4047, 0.4);
  g.add(body);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.5, R + 0.5, 1.1, 36), std(accentColor, { roughness: 0.6, metalness: 0.15 }));
  rim.position.y = H - 0.55;
  rim.castShadow = true;
  g.add(rim);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.8, 0.35, 32), std('#3f444a', { roughness: 0.9 }));
  cap.position.y = H + 0.15;
  g.add(cap);

  for (const f of [0.42, 0.7, 0.88]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.35, R + 0.35, 0.45, 36), std(f === 0.88 ? accentColor : '#a9adb1', { roughness: 0.8 }));
    ring.position.y = 2.4 + bodyH * f;
    g.add(ring);
  }

  // 侧向进口烟道（由烟气净化区接入）
  const duct = new THREE.Mesh(new THREE.BoxGeometry(R * 0.8, bodyH * 0.28, R * 0.8), std(accentColor, { roughness: 0.7 }));
  duct.position.set(-(R + R * 0.36), 2.4 + bodyH * 0.2, 0);
  duct.castShadow = true;
  addEdges(duct, 30, 0x2a333d, 0.45);
  g.add(duct);

  // 爬梯
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.4, bodyH, 0.22), std('#8f9499', { roughness: 0.8 }));
  ladder.position.set(0, 2.4 + bodyH / 2, R + 0.22);
  g.add(ladder);
  return g;
}

/* ============================================================
 * 烟气净化区（参数化）：除尘器本体 + 顶部烟道 + 引风机房
 * params: { width(X), depth(Z), height(Y), bodyColor, accentColor }
 * ============================================================ */
export function buildFlueGasUnit(params = {}) {
  const baked = buildPlantModel('flueGasUnit', params);
  if (baked) return baked;
  const W = Math.min(200, Math.max(10, params.width ?? 36));
  const D = Math.min(120, Math.max(8, params.depth ?? 18));
  const H = Math.min(60, Math.max(6, params.height ?? 16));
  const bodyColor = params.bodyColor ?? '#cfd4d9';
  const accentColor = params.accentColor ?? '#3a6ea5';
  const g = new THREE.Group();
  g.name = '烟气净化区';

  const pad = buildBasePad({ width: W + 12, depth: D + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.2;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, plinthH, D + 0.6), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const baysX = Math.max(2, Math.round(W / 6));
  const rows = Math.max(1, Math.round(H / 6));
  const wallLong = texMat({ preset: 'boilerFacade', bg: bodyColor, rows, repeat: [Math.max(1, Math.round(D / 6)), 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: bodyColor, rows, repeat: [baysX, 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  main.position.y = plinthH + H / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  addEdges(main, 30, 0x353a42, 0.45);
  g.add(main);

  const topY = plinthH + H;
  const bandH = Math.max(0.6, H * 0.06);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, bandH, D + 0.5), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.y = topY - bandH / 2;
  g.add(band);

  // 顶部出口烟道（接向脱硫吸收塔）
  const duct = new THREE.Mesh(new THREE.BoxGeometry(W * 0.55, H * 0.16, D * 0.3), std('#c6cacf', { roughness: 0.8 }));
  duct.position.set(W * 0.1, topY + H * 0.08, 0);
  duct.castShadow = true;
  addEdges(duct, 30, 0x3a4047, 0.45);
  g.add(duct);
  const outlet = new THREE.Mesh(new THREE.BoxGeometry(W * 0.1, H * 0.18, D * 0.3), std(accentColor, { roughness: 0.7 }));
  outlet.position.set(W * 0.42, topY + H * 0.09, 0);
  g.add(outlet);
  // 进口烟道（接自锅炉房）
  const inlet = new THREE.Mesh(new THREE.BoxGeometry(W * 0.12, H * 0.2, D * 0.36), std('#b9bec3', { roughness: 0.82 }));
  inlet.position.set(-W * 0.56, plinthH + H * 0.74, 0);
  inlet.castShadow = true;
  addEdges(inlet, 30, 0x3a4047, 0.45);
  g.add(inlet);
  // 引风机房（顶部小体量）
  const fan = new THREE.Mesh(new THREE.BoxGeometry(W * 0.14, H * 0.24, D * 0.26), std('#aab0b5', { roughness: 0.85 }));
  fan.position.set(-W * 0.3, topY + H * 0.12, 0);
  fan.castShadow = true;
  addEdges(fan, 30, 0x3a4047, 0.45);
  g.add(fan);
  return g;
}

/* ============================================================
 * 主厂房（参数化）：汽机房（前低）+ 锅炉房（后高）双体量，金属板立面 + 蓝色檐口饰带 + 卷帘门
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * ============================================================ */
export function buildMainPowerHouse(params = {}) {
  const baked = buildPlantModel('mainPowerHouse', params);
  if (baked) return baked;
  const W = Math.min(300, Math.max(15, params.width ?? 70));
  const D = Math.min(200, Math.max(10, params.depth ?? 40));
  const H = Math.min(200, Math.max(12, params.height ?? 48));
  const wallColor = params.wallColor ?? '#e8eaec';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '主厂房';

  const pad = buildBasePad({ width: W + 16, depth: D + 16, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.4;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 1, plinthH, D + 1), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const addMass = (w, h, d, x, z, name) => {
    const rows = Math.max(2, Math.round(h / 7));
    const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(2, Math.round(d / 8)), 1] }, { roughness: 0.82 });
    const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(2, Math.round(w / 8)), 1] }, { roughness: 0.82 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
    mesh.name = name;
    mesh.position.set(x, plinthH + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addEdges(mesh, 30, 0x353a42, 0.45);
    g.add(mesh);
    const bandH = Math.max(0.7, h * 0.05);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, bandH, d + 0.6), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
    band.position.set(x, plinthH + h - bandH / 2, z);
    band.castShadow = true;
    g.add(band);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, Math.max(0.35, h * 0.02), d + 0.9), std('#a7abb0', { roughness: 0.9 }));
    cap.position.set(x, plinthH + h + Math.max(0.18, h * 0.01), z);
    cap.castShadow = true;
    cap.receiveShadow = true;
    addEdges(cap, 30, 0x3a3f46, 0.4);
    g.add(cap);
  };

  const Dt = D * 0.55, Db = D * 0.45;
  const Ht = H * 0.68;
  addMass(W, Ht, Dt, 0, D / 2 - Dt / 2, '汽机房');
  addMass(W * 0.8, H, Db, 0, -D / 2 + Db / 2, '锅炉房');

  // 汽机房正面卷帘门（固定高 8 m）
  const doorW = Math.max(6, W * 0.14);
  const doorH = Math.min(8, Ht * 0.5);
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.32), std('#59636e', { roughness: 0.7, metalness: 0.15 }));
  door.position.set(W * 0.18, plinthH + doorH / 2, D / 2 + 0.14);
  door.castShadow = true;
  addEdges(door, 30, 0x2c333c, 0.5);
  g.add(door);
  return g;
}

/* ============================================================
 * 输煤栈桥（参数化）：斜向封闭带式输送廊道 + 支架排架 + 端部转运头
 * params: { length(水平长度 X), riseHeight(落差高度 Y), galleryWidth, bodyColor, accentColor }
 * 原点 = 栈桥水平投影中心地面
 * ============================================================ */
export function buildConveyorGallery(params = {}) {
  const baked = buildPlantModel('conveyorGallery', params);
  if (baked) return baked;
  const L = Math.min(500, Math.max(10, params.length ?? 80));
  const rise = Math.min(120, Math.max(0, params.riseHeight ?? 28));
  const gw = Math.min(12, Math.max(2, params.galleryWidth ?? 5));
  const bodyColor = params.bodyColor ?? '#e9ebed';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '输煤栈桥';

  const pad = buildBasePad({ width: L + 14, depth: gw + 16, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const H0 = 1.4;           // 低端廊道底面离地高度
  const gh = gw * 0.72;     // 廊道断面高度
  const len = Math.hypot(L, rise);
  const theta = Math.atan2(rise, L);
  const bodyM = std(bodyColor, { roughness: 0.82 });
  const topM = std(accentColor, { roughness: 0.65, metalness: 0.12 });
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(len, gh, gw), [bodyM, bodyM, topM, bodyM, bodyM, bodyM]);
  tunnel.name = '输煤廊道';
  tunnel.position.set(0, H0 + gh / 2 + rise / 2, 0);
  tunnel.rotation.z = theta;
  tunnel.castShadow = true;
  tunnel.receiveShadow = true;
  addEdges(tunnel, 30, 0x353a42, 0.45);
  g.add(tunnel);

  // 端部转运头（低端落地 + 高端衔接）
  const lowHeadH = H0 + gh + 0.6;
  const lowHead = new THREE.Mesh(new THREE.BoxGeometry(gw * 1.15, lowHeadH, gw * 1.15), std(accentColor, { roughness: 0.7 }));
  lowHead.position.set(-L / 2, lowHeadH / 2, 0);
  lowHead.castShadow = true;
  addEdges(lowHead, 30, 0x2a333d, 0.45);
  g.add(lowHead);
  const highHead = new THREE.Mesh(new THREE.BoxGeometry(gw * 1.15, gh * 1.25, gw * 1.15), std(accentColor, { roughness: 0.7 }));
  highHead.position.set(L / 2, H0 + gh / 2 + rise, 0);
  highHead.castShadow = true;
  addEdges(highHead, 30, 0x2a333d, 0.45);
  g.add(highHead);

  // 支架排架
  const n = Math.max(2, Math.round(L / 32));
  const colM = std('#9a9da0', { roughness: 0.9 });
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = -L / 2 + t * L;
    const yUnder = H0 + rise * t;
    const colH = Math.max(0.8, yUnder - 0.25);
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, colH, 0.55), colM);
      col.position.set(x, colH / 2, sz * (gw / 2 - 0.45));
      col.castShadow = true;
      g.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, gw - 0.4), colM);
    beam.position.set(x, colH + 0.21, 0);
    g.add(beam);
  }
  return g;
}

/* ============================================================
 * 转运站（参数化）：方形转运塔楼 + 金属板立面 + 蓝色饰带 + 平屋面
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * ============================================================ */
export function buildTransferStation(params = {}) {
  const baked = buildPlantModel('transferStation', params);
  if (baked) return baked;
  const W = Math.min(60, Math.max(4, params.width ?? 10));
  const D = Math.min(60, Math.max(4, params.depth ?? 10));
  const H = Math.min(80, Math.max(6, params.height ?? 22));
  const wallColor = params.wallColor ?? '#e9eaec';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '转运站';

  const pad = buildBasePad({ width: W + 12, depth: D + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.0;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, plinthH, D + 0.4), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const rows = Math.max(1, Math.round(H / 6));
  const baysX = Math.max(1, Math.round(W / 5));
  const baysZ = Math.max(1, Math.round(D / 5));
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [baysZ, 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [baysX, 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  main.position.y = plinthH + H / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  addEdges(main, 30, 0x353a42, 0.45);
  g.add(main);

  const bandH = Math.max(0.6, H * 0.06);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, bandH, D + 0.5), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.y = plinthH + H - bandH / 2;
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, Math.max(0.32, H * 0.025), D + 0.9), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.y = plinthH + H + Math.max(0.16, H * 0.0125);
  roofCap.castShadow = true;
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);

  // 转角钢梯塔（蓝色竖条）
  const tw = Math.min(W, D) * 0.24;
  const stair = new THREE.Mesh(new THREE.BoxGeometry(tw, H * 0.92, tw), std(accentColor, { roughness: 0.68, metalness: 0.1 }));
  stair.position.set(-W / 2 + tw / 2, plinthH + H * 0.46, D / 2 + 0.02);
  stair.castShadow = true;
  addEdges(stair, 30, 0x2a333d, 0.45);
  g.add(stair);
  return g;
}

/* ============================================================
 * 升压站（参数化）：围墙场地 + 主变压器阵列 + 构架龙门 + 母线 + 控制楼
 * params: { width(X), depth(Z), height(构架高度 Y), equipmentColor, frameColor }
 * ============================================================ */
export function buildSubstation(params = {}) {
  const baked = buildPlantModel('substation', params);
  if (baked) return baked;
  const W = Math.min(200, Math.max(15, params.width ?? 60));
  const D = Math.min(150, Math.max(10, params.depth ?? 40));
  const H = Math.min(40, Math.max(6, params.height ?? 16));
  const eqColor = params.equipmentColor ?? '#8a9096';
  const frameColor = params.frameColor ?? '#a2a7ac';
  const g = new THREE.Group();
  g.name = '升压站';

  // 碎石场地
  const yard = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, D), std('#b3b5b6', { roughness: 0.95 }));
  yard.position.y = -0.15;
  yard.receiveShadow = true;
  addEdges(yard, 30, 0x55585b, 0.4);
  g.add(yard);

  // 围栏矮墙
  const wallH = 1.6, wallT = 0.35;
  const fenceM = std('#8d9094', { roughness: 0.9 });
  const fence = [
    [W, wallT, 0, D / 2 - wallT / 2], [W, wallT, 0, -D / 2 + wallT / 2],
    [wallT, D, -W / 2 + wallT / 2, 0], [wallT, D, W / 2 - wallT / 2, 0],
  ];
  for (const [fw, fd, fx, fz] of fence) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fw, wallH, fd), fenceM);
    m.position.set(fx, wallH / 2, fz);
    m.castShadow = true;
    g.add(m);
  }

  // 主变压器阵列（前部，沿 X 排列）
  const eqM = std(eqColor, { roughness: 0.75, metalness: 0.15 });
  const bushingM = std('#c9ccce', { roughness: 0.6 });
  const tW = 5.2, tH = 4.2, tD = 3.8;
  const txCount = 3;
  for (let i = 0; i < txCount; i++) {
    const x = (i - (txCount - 1) / 2) * W * 0.28;
    const z = D * 0.16;
    const body = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, tD), eqM);
    body.position.set(x, tH / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    addEdges(body, 30, 0x3a3f46, 0.45);
    g.add(body);
    // 顶部套管
    for (let k = -1; k <= 1; k++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 10), bushingM);
      b.position.set(x + k * 1.4, tH + 0.9, z);
      g.add(b);
    }
    // 储油柜
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, tW * 0.7, 14), eqM);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(x, tH + 0.4, z - tD / 2 - 0.35);
    g.add(tank);
  }

  // 构架龙门（后部，沿 X 三榀，横梁沿 Z 方向）
  const frameM = std(frameColor, { roughness: 0.7, metalness: 0.2 });
  const colS = 0.5;
  const zA = -D * 0.3, zB = D * 0.02;
  const gantryXs = [-W * 0.3, 0, W * 0.3];
  for (const gx of gantryXs) {
    for (const gz of [zA, zB]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(colS, H, colS), frameM);
      col.position.set(gx, H / 2, gz);
      col.castShadow = true;
      g.add(col);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.4, 8), std('#dfe1e3', { roughness: 0.5 }));
      rod.position.set(gx, H + 1.2, gz);
      g.add(rod);
    }
    for (const gy of [H - 0.3, H * 0.72]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, Math.abs(zB - zA)), frameM);
      beam.position.set(gx, gy, (zA + zB) / 2);
      beam.castShadow = true;
      g.add(beam);
    }
  }
  // 母线（沿 X 贯通）
  for (const gy of [H * 0.66, H * 0.54]) {
    for (const gz of [zA + 1.5, zA + 4.5, zA + 7.5]) {
      if (gz > zB) continue;
      const bus = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, 0.2, 0.2), std('#c37b3a', { roughness: 0.6 }));
      bus.position.set(0, gy, gz);
      g.add(bus);
    }
  }

  // 控制楼（左后角）
  const bw = Math.min(14, W * 0.22), bd = Math.min(8, D * 0.24), bh = Math.max(4, Math.min(7, H * 0.42));
  const building = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), std('#eef0f1', { roughness: 0.86 }));
  building.position.set(-W / 2 + bw / 2 + 2, bh / 2 + 0.15, -D / 2 + bd / 2 + 2);
  building.castShadow = true;
  addEdges(building, 30, 0x3a3f47, 0.45);
  g.add(building);
  const bband = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.6, bd + 0.4), std('#2c5fa5', { roughness: 0.65 }));
  bband.position.set(building.position.x, bh + 0.15 - 0.3, building.position.z);
  g.add(bband);
  return g;
}

/* ============================================================
 * 热网首站（参数化）：主车间 + 室外热网加热器/缓冲罐 + 出口集箱管道
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * ============================================================ */
export function buildHeatingStation(params = {}) {
  const W = Math.min(200, Math.max(10, params.width ?? 42));
  const D = Math.min(120, Math.max(8, params.depth ?? 22));
  const H = Math.min(60, Math.max(6, params.height ?? 16));
  const wallColor = params.wallColor ?? '#e9eaec';
  const accentColor = params.accentColor ?? '#c9523a';
  const g = new THREE.Group();
  g.name = '热网首站';

  const pad = buildBasePad({ width: W + 12, depth: D + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.1;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, plinthH, D + 0.5), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  // 主车间（偏左）
  const hw = W * 0.66, hd = D;
  const sx = -W * 0.5 + hw / 2;
  const rows = Math.max(1, Math.round(H / 6));
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(1, Math.round(hd / 6)), 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(1, Math.round(hw / 6)), 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(hw, H, hd), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  hall.name = '首站车间';
  hall.position.set(sx, plinthH + H / 2, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  addEdges(hall, 30, 0x353a42, 0.45);
  g.add(hall);
  const bandH = Math.max(0.6, H * 0.055);
  const band = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.5, bandH, hd + 0.5), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.set(sx, plinthH + H - bandH / 2, 0);
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.8, Math.max(0.3, H * 0.02), hd + 0.8), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.set(sx, plinthH + H + Math.max(0.15, H * 0.01), 0);
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);
  // 卷帘门
  const doorW = Math.max(3.2, hw * 0.2), doorH = Math.min(5, H * 0.45);
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.3), std('#59636e', { roughness: 0.7, metalness: 0.15 }));
  door.position.set(sx - hw * 0.18, plinthH + doorH / 2, D / 2 + 0.14);
  addEdges(door, 30, 0x2c333c, 0.5);
  door.castShadow = true;
  g.add(door);

  // 室外缓冲罐 2 座（右侧）
  const rTank = Math.min(2.4, Math.max(1.2, W * 0.05));
  const hTank = H * 0.82;
  const tankM = std('#c5c9cc', { roughness: 0.65, metalness: 0.18 });
  const ex = W * 0.5 - rTank - 0.5;
  for (const sz of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(rTank, rTank, hTank, 28), tankM);
    tank.position.set(ex, hTank / 2 + 0.1, sz * (D * 0.22));
    tank.castShadow = true;
    tank.receiveShadow = true;
    addEdges(tank, 35, 0x3a4047, 0.4);
    g.add(tank);
    const capT = new THREE.Mesh(new THREE.SphereGeometry(rTank, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), tankM);
    capT.position.set(ex, hTank + 0.1, sz * (D * 0.22));
    g.add(capT);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(rTank + 0.08, rTank + 0.08, 0.5, 28), std(accentColor, { roughness: 0.6 }));
    stripe.position.set(ex, hTank * 0.62, sz * (D * 0.22));
    g.add(stripe);
  }

  // 出口集箱（热网供回水管道，沿 Z 向）
  const pipeM = std('#d5d7d9', { roughness: 0.62, metalness: 0.22 });
  for (const k of [0, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, D * 0.9, 16), k === 0 ? pipeM : std(accentColor, { roughness: 0.62, metalness: 0.15 }));
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex + rTank + 1.1, 1.6 + k * 1.9, 0);
    pipe.castShadow = true;
    g.add(pipe);
    for (const sz of [-1, 1]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.35, pipe.position.y - 0.45, 0.35), std('#8f9499', { roughness: 0.85 }));
      stand.position.set(pipe.position.x, (pipe.position.y - 0.45) / 2, sz * (D * 0.32));
      g.add(stand);
    }
  }
  return g;
}

/* ============================================================
 * 蒸汽管廊（参数化）：低支架管廊 + 立柱排架 + 多根蒸汽/水管道
 * params: { length(X), height(Y 管廊高度), rackWidth(Z), pipeColor, accentColor }
 * ============================================================ */
export function buildPipeRack(params = {}) {
  const L = Math.min(500, Math.max(5, params.length ?? 60));
  const H = Math.min(30, Math.max(2, params.height ?? 6));
  const rw = Math.min(12, Math.max(1.5, params.rackWidth ?? 4));
  const pipeColor = params.pipeColor ?? '#d5d7d9';
  const accentColor = params.accentColor ?? '#c9523a';
  const g = new THREE.Group();
  g.name = '蒸汽管廊';

  const strip = new THREE.Mesh(new THREE.BoxGeometry(L + 4, 0.2, rw + 4), std('#9a9c9e', { roughness: 0.95 }));
  strip.position.y = 0.1;
  strip.receiveShadow = true;
  addEdges(strip, 30, 0x4b4e52, 0.4);
  g.add(strip);

  const frameM = std('#8f9498', { roughness: 0.72, metalness: 0.2 });
  const beamY = H - 0.45;
  const n = Math.max(2, Math.round(L / 8));
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + L * (i / n);
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, beamY, 0.32), frameM);
      col.position.set(x, beamY / 2, sz * (rw / 2 - 0.18));
      col.castShadow = true;
      g.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, rw), frameM);
    beam.position.set(x, beamY + 0.16, 0);
    g.add(beam);
  }
  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L - 0.6, 0.3, 0.26), frameM);
    rail.position.set(0, beamY + 0.15, sz * (rw / 2 - 0.3));
    g.add(rail);
  }

  const pipeY = beamY + 0.55;
  const pipes = [
    { r: Math.min(0.6, rw * 0.16), z: rw * 0.24, m: std(pipeColor, { roughness: 0.6, metalness: 0.2 }) },
    { r: Math.min(0.45, rw * 0.12), z: 0, m: std(accentColor, { roughness: 0.62, metalness: 0.15 }) },
    { r: Math.min(0.32, rw * 0.09), z: -rw * 0.25, m: std('#7f9bb5', { roughness: 0.65, metalness: 0.15 }) },
  ];
  for (const p of pipes) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, L, 18), p.m);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, pipeY + p.r * 0.2, p.z);
    pipe.castShadow = true;
    g.add(pipe);
  }
  return g;
}

/* ============================================================
 * 空冷岛（参数化）：钢结构平台 + 板下轴流风机群 + 两侧换热管束墙 + 中间检修通道
 * params: { width(X), depth(Z), height(Y), bodyColor, accentColor }
 * ============================================================ */
export function buildAirCooledIsland(params = {}) {
  const W = Math.min(300, Math.max(10, params.width ?? 60));
  const L = Math.min(150, Math.max(8, params.depth ?? 25));
  const H = Math.min(60, Math.max(4, params.height ?? 18));
  const bodyColor = params.bodyColor ?? '#cfd5da';
  const accentColor = params.accentColor ?? '#3272b5';
  const g = new THREE.Group();
  g.name = '空冷岛';

  const pad = buildBasePad({ width: W + 14, depth: L + 14, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const deckY = H * 0.42;
  const colM = std('#8f9499', { roughness: 0.78, metalness: 0.18 });
  const nX = Math.max(2, Math.round(W / 10));
  const legZ = L / 2 - 2.4;
  for (let i = 0; i <= nX; i++) {
    const x = -W / 2 + 1.2 + (W - 2.4) * (i / nX);
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, deckY - 0.4, 0.5), colM);
      col.position.set(x, (deckY - 0.4) / 2, sz * legZ);
      col.castShadow = true;
      g.add(col);
    }
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, legZ * 2), colM);
    tie.position.set(x, deckY - 0.65, 0);
    g.add(tie);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 0.9, L), std('#aeb3b8', { roughness: 0.85 }));
  deck.position.y = deckY;
  deck.castShadow = true;
  deck.receiveShadow = true;
  addEdges(deck, 30, 0x353a42, 0.45);
  g.add(deck);

  // 板下轴流风机群（2 排）
  const nFan = Math.max(2, Math.round(W / 8));
  const fanR = Math.min(2.4, L * 0.19, (W / nFan) * 0.34);
  for (let i = 0; i < nFan; i++) {
    const x = -W / 2 + (i + 0.5) * W / nFan;
    for (const sz of [-1, 1]) {
      const z = sz * L * 0.21;
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(fanR, fanR, 0.5, 24), std('#5c636b', { roughness: 0.85 }));
      fan.position.set(x, deckY - 0.85, z);
      g.add(fan);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(fanR + 0.25, fanR + 0.25, 0.35, 24), std('#7b8288', { roughness: 0.8 }));
      rim.position.set(x, deckY - 0.95, z);
      g.add(rim);
    }
  }

  // 两侧换热管束墙
  const bundleH = H - deckY;
  for (const sz of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, bundleH, 0.9), std(bodyColor, { roughness: 0.72, metalness: 0.12 }));
    wall.position.set(0, deckY + bundleH / 2, sz * (L / 2 - 0.95));
    wall.castShadow = true;
    wall.receiveShadow = true;
    addEdges(wall, 30, 0x3a4047, 0.42);
    g.add(wall);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(W * 0.97, 0.5, 1.15), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
    topBand.position.set(0, H - 0.25, sz * (L / 2 - 0.95));
    g.add(topBand);
  }

  // 中间检修通道与端部楼梯塔
  const walk = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.45, 1.4), std('#aeb3b8', { roughness: 0.85 }));
  walk.position.set(0, deckY + 0.9, 0);
  g.add(walk);
  const stair = new THREE.Mesh(new THREE.BoxGeometry(2.2, H * 0.92, Math.min(3.4, L * 0.3)), std(accentColor, { roughness: 0.68, metalness: 0.1 }));
  stair.position.set(W / 2 - 1.2, H * 0.46, 0);
  stair.castShadow = true;
  addEdges(stair, 30, 0x2a333d, 0.45);
  g.add(stair);
  return g;
}

/* ============================================================
 * 灰库（参数化）：锥底圆形筒仓 + 支腿 + 顶盖 + 环向饰带 + 爬梯
 * params: { diameter, height(Y), bodyColor, accentColor }
 * ============================================================ */
export function buildAshSilo(params = {}) {
  const baked = buildPlantModel('ashSilo', params);
  if (baked) return baked;
  const D = Math.min(30, Math.max(3, params.diameter ?? 8));
  const H = Math.min(80, Math.max(6, params.height ?? 24));
  const bodyColor = params.bodyColor ?? '#d8dadd';
  const accentColor = params.accentColor ?? '#3272b5';
  const R = D / 2;
  const g = new THREE.Group();
  g.name = '灰库';

  const pad = buildBasePad({ width: D * 2.6 + 6, depth: D * 2.6 + 6, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const legH = Math.min(4.5, H * 0.22);
  const hopH = Math.min(3.2, H * 0.18);
  const capH = Math.min(1.8, H * 0.1);
  const bodyFrom = legH + hopH;
  const bodyH = Math.max(0.8, H - bodyFrom - capH);

  // 支腿
  const legM = std('#8f9499', { roughness: 0.78, metalness: 0.18 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, legH, 0.45), legM);
    leg.position.set(Math.cos(a) * R * 0.82, legH / 2, Math.sin(a) * R * 0.82);
    leg.castShadow = true;
    g.add(leg);
  }
  // 锥形料斗
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.28, hopH, 32), std(shadeHex(bodyColor, 0.85), { roughness: 0.8, metalness: 0.1 }));
  hopper.position.y = legH + hopH / 2;
  hopper.castShadow = true;
  addEdges(hopper, 35, 0x3a4047, 0.4);
  g.add(hopper);
  // 仓体
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bodyH, 36), std(bodyColor, { roughness: 0.68, metalness: 0.15 }));
  body.position.y = bodyFrom + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  addEdges(body, 35, 0x3a4047, 0.38);
  g.add(body);
  // 顶部锥盖 + 呼吸阀
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R, capH, 32), std(shadeHex(bodyColor, 1.06), { roughness: 0.72, metalness: 0.12 }));
  cap.position.y = bodyFrom + bodyH + capH / 2;
  cap.castShadow = true;
  g.add(cap);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.14, R * 0.14, Math.max(0.5, capH * 0.5), 14), std('#6f767d', { roughness: 0.8 }));
  vent.position.y = H + Math.max(0.25, capH * 0.25);
  g.add(vent);
  // 环向饰带
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.16, R + 0.16, Math.max(0.5, bodyH * 0.06), 36), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  rim.position.y = bodyFrom + bodyH - Math.max(0.25, bodyH * 0.03);
  g.add(rim);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, Math.max(0.35, bodyH * 0.04), 36), std(accentColor, { roughness: 0.68 }));
  mid.position.y = bodyFrom + bodyH * 0.45;
  g.add(mid);
  // 爬梯
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.4, bodyH + hopH, 0.22), std('#8f9499', { roughness: 0.8 }));
  ladder.position.set(0, legH + (bodyH + hopH) / 2, R + 0.2);
  g.add(ladder);
  return g;
}

/* ============================================================
 * 化学水处理车间（参数化）：主车间 + 室外立式储罐群 + 管道集管
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * ============================================================ */
export function buildWaterTreatment(params = {}) {
  const baked = buildPlantModel('waterTreatment', params);
  if (baked) return baked;
  const W = Math.min(200, Math.max(10, params.width ?? 42));
  const D = Math.min(120, Math.max(8, params.depth ?? 26));
  const H = Math.min(50, Math.max(5, params.height ?? 12));
  const wallColor = params.wallColor ?? '#eef0f1';
  const accentColor = params.accentColor ?? '#3a78b5';
  const g = new THREE.Group();
  g.name = '化学水处理车间';

  const pad = buildBasePad({ width: W + 12, depth: D + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.0;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, plinthH, D + 0.5), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const hw = W * 0.66;
  const sx = -W / 2 + hw / 2;
  const rows = Math.max(1, Math.round(H / 6));
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(1, Math.round(D / 6)), 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [Math.max(1, Math.round(hw / 6)), 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(hw, H, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  hall.name = '水处理车间';
  hall.position.set(sx, plinthH + H / 2, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  addEdges(hall, 30, 0x353a42, 0.45);
  g.add(hall);
  const bandH = Math.max(0.55, H * 0.06);
  const band = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.5, bandH, D + 0.5), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.set(sx, plinthH + H - bandH / 2, 0);
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.8, Math.max(0.28, H * 0.02), D + 0.8), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.set(sx, plinthH + H + Math.max(0.14, H * 0.01), 0);
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);
  const doorW = Math.max(3.2, hw * 0.2), doorH = Math.min(4.5, H * 0.48);
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.3), std('#59636e', { roughness: 0.7, metalness: 0.15 }));
  door.position.set(sx - hw * 0.18, plinthH + doorH / 2, D / 2 + 0.14);
  addEdges(door, 30, 0x2c333c, 0.5);
  door.castShadow = true;
  g.add(door);

  // 室外立式储罐 3 座（右侧）
  const rTank = Math.min(2.4, Math.max(1.1, W * 0.045));
  const hTank = H * 0.78;
  const tankM = std('#c8ccd0', { roughness: 0.65, metalness: 0.18 });
  const zs = [-D * 0.26, D * 0.26];
  const tx = W * 0.5 - rTank - 1.2;
  for (const z of zs) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(rTank, rTank, hTank, 26), tankM);
    tank.position.set(tx, hTank / 2 + 0.2, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    addEdges(tank, 35, 0x3a4047, 0.4);
    g.add(tank);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rTank, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), tankM);
    cap.position.set(tx, hTank + 0.2, z);
    g.add(cap);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(rTank + 0.08, rTank + 0.08, 0.45, 26), std(accentColor, { roughness: 0.62 }));
    stripe.position.set(tx, hTank * 0.62, z);
    g.add(stripe);
  }
  // 中间小加药罐
  const small = new THREE.Mesh(new THREE.CylinderGeometry(rTank * 0.6, rTank * 0.6, hTank * 0.6, 20), tankM);
  small.position.set(tx, hTank * 0.3 + 0.2, 0);
  small.castShadow = true;
  g.add(small);
  // 管廊集管（沿 Z 向）
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, D * 0.85, 14), std(accentColor, { roughness: 0.62, metalness: 0.15 }));
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(tx - rTank - 1.2, 1.4, 0);
  pipe.castShadow = true;
  g.add(pipe);
  for (const z of zs) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 0.3), std('#8f9499', { roughness: 0.85 }));
    stand.position.set(pipe.position.x, 0.5, z * 1.4);
    g.add(stand);
  }
  return g;
}

/* ============================================================
 * 消防水池（参数化）：矩形混凝土水池（蓝水面）+ 池边消防泵房
 * params: { width(X), depth(Z), wallHeight, wallColor, waterColor }
 * ============================================================ */
export function buildFireWaterPool(params = {}) {
  const W = Math.min(200, Math.max(8, params.width ?? 30));
  const L = Math.min(150, Math.max(6, params.depth ?? 20));
  const WH = Math.min(8, Math.max(0.5, params.wallHeight ?? 2.2));
  const wallColor = params.wallColor ?? '#b9bcbf';
  const waterColor = params.waterColor ?? '#4a86a8';
  const g = new THREE.Group();
  g.name = '消防水池';

  const pw = Math.min(10, Math.max(5, W * 0.3));
  const pd = Math.min(7, Math.max(4, L * 0.32));
  const ph = Math.max(3.6, WH * 2.0);
  const totalZ = L + 1.2 + pd;

  const pad = buildBasePad({ width: W + 12, depth: totalZ + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const basinZ = -(totalZ / 2) + L / 2;
  const wallT = Math.min(0.5, Math.max(0.25, WH * 0.25));
  const concrete = std(wallColor, { roughness: 0.92 });

  const addWall = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), concrete);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    addEdges(m, 30, 0x4b4e52, 0.4);
    g.add(m);
  };
  addWall(W, WH, wallT, 0, WH / 2, basinZ + L / 2 - wallT / 2);
  addWall(W, WH, wallT, 0, WH / 2, basinZ - L / 2 + wallT / 2);
  addWall(wallT, WH, L - wallT * 2, W / 2 - wallT / 2, WH / 2, basinZ);
  addWall(wallT, WH, L - wallT * 2, -W / 2 + wallT / 2, WH / 2, basinZ);

  const bottom = new THREE.Mesh(new THREE.BoxGeometry(W - wallT * 2, 0.2, L - wallT * 2), std(shadeHex(wallColor, 0.62), { roughness: 0.95 }));
  bottom.position.set(0, 0.1, basinZ);
  bottom.receiveShadow = true;
  g.add(bottom);

  const waterH = Math.max(0.15, WH - 0.45);
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(W - wallT * 2 - 0.04, waterH, L - wallT * 2 - 0.04),
    std(waterColor, { roughness: 0.16, metalness: 0.1 })
  );
  water.name = '水面';
  water.position.set(0, 0.2 + waterH / 2, basinZ);
  g.add(water);

  // 池边消防泵房
  const pz = basinZ + L / 2 + 1.2 + pd / 2;
  const px = -W / 2 + pw / 2 + 0.8;
  const pump = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), std('#eef0f1', { roughness: 0.86 }));
  pump.name = '消防泵房';
  pump.position.set(px, ph / 2, pz);
  pump.castShadow = true;
  pump.receiveShadow = true;
  addEdges(pump, 30, 0x353a42, 0.45);
  g.add(pump);
  const pband = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.4, Math.max(0.45, ph * 0.1), pd + 0.4), std('#2c5fa5', { roughness: 0.65 }));
  pband.position.set(px, ph - Math.max(0.225, ph * 0.05), pz);
  g.add(pband);
  const pdoor = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.8, pw * 0.4), Math.min(2.6, ph * 0.65), 0.2), std('#59636e', { roughness: 0.7 }));
  pdoor.position.set(px, Math.min(1.3, ph * 0.325), pz + pd / 2 + 0.1);
  g.add(pdoor);
  return g;
}

/* ============================================================
 * 点火油罐区（参数化）：防火堤围堰 + 立式储油罐阵列
 * params: { width(X), depth(Z), tankDiameter, tankHeight(Y), tanks, tankColor, accentColor }
 * ============================================================ */
export function buildOilTankArea(params = {}) {
  const baked = buildPlantModel('oilTankArea', params);
  if (baked) return baked;
  const W = Math.min(150, Math.max(10, params.width ?? 24));
  const L = Math.min(100, Math.max(8, params.depth ?? 16));
  const D = Math.min(20, Math.max(2, params.tankDiameter ?? 6));
  const TH = Math.min(30, Math.max(2, params.tankHeight ?? 8));
  const n = Math.max(1, Math.min(6, Math.round(params.tanks ?? 3)));
  const tankColor = params.tankColor ?? '#e2e4e5';
  const accentColor = params.accentColor ?? '#c1493f';
  const g = new THREE.Group();
  g.name = '点火油罐区';

  const pad = buildBasePad({ width: W + 10, depth: L + 10, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, L), std('#b9b9b4', { roughness: 0.95 }));
  floorSlab.position.y = 0.08;
  floorSlab.receiveShadow = true;
  g.add(floorSlab);

  const bundH = Math.max(1.2, Math.min(2.4, TH * 0.3));
  const bundT = 0.35;
  const bundM = std('#a9a9a4', { roughness: 0.92 });
  const fence = [
    [W, bundT, 0, L / 2 - bundT / 2], [W, bundT, 0, -L / 2 + bundT / 2],
    [bundT, L, -W / 2 + bundT / 2, 0], [bundT, L, W / 2 - bundT / 2, 0],
  ];
  for (const [fw, fd, fx, fz] of fence) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fw, bundH, fd), bundM);
    m.position.set(fx, bundH / 2 + 0.16, fz);
    m.castShadow = true;
    m.receiveShadow = true;
    addEdges(m, 30, 0x55585b, 0.4);
    g.add(m);
  }

  const r = D / 2;
  const usable = W - 2 * r - 3.2;
  const tankM = std(tankColor, { roughness: 0.5, metalness: 0.22 });
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : -usable / 2 + usable * (i / (n - 1));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.35, r + 0.45, 0.4, 32), std('#9a9c9e', { roughness: 0.92 }));
    base.position.set(x, 0.36, 0);
    base.receiveShadow = true;
    g.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, TH, 36), tankM);
    body.position.set(x, 0.4 + TH / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    addEdges(body, 35, 0x3a4047, 0.4);
    g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.07, r + 0.07, Math.max(0.35, TH * 0.08), 36), std(accentColor, { roughness: 0.62 }));
    band.position.set(x, 0.4 + TH * 0.74, 0);
    g.add(band);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.18, r + 0.05, Math.min(1.3, r * 0.42), 32), std(shadeHex(tankColor, 0.9), { roughness: 0.6, metalness: 0.2 }));
    roof.position.set(x, 0.4 + TH + Math.min(0.65, r * 0.21), 0);
    roof.castShadow = true;
    g.add(roof);
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.35, TH, 0.22), std('#8f9499', { roughness: 0.8 }));
    ladder.position.set(x + r * 0.1, 0.4 + TH / 2, r + 0.2);
    g.add(ladder);
  }
  return g;
}

/* ============================================================
 * 氨区（参数化）：防火堤内立式氨罐 + 卧式储罐 + 气化小间
 * params: { width(X), depth(Z), tankDiameter, tankHeight(Y), bodyColor, accentColor }
 * ============================================================ */
export function buildAmmoniaArea(params = {}) {
  const W = Math.min(150, Math.max(8, params.width ?? 26));
  const L = Math.min(100, Math.max(6, params.depth ?? 18));
  const D = Math.min(16, Math.max(2, params.tankDiameter ?? 5));
  const TH = Math.min(30, Math.max(2, params.tankHeight ?? 10));
  const bodyColor = params.bodyColor ?? '#e6e8ea';
  const accentColor = params.accentColor ?? '#d9a441';
  const g = new THREE.Group();
  g.name = '氨区';

  const pad = buildBasePad({ width: W + 12, depth: L + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, L), std('#b9b9b4', { roughness: 0.95 }));
  slab.position.y = 0.08;
  slab.receiveShadow = true;
  g.add(slab);

  const bundH = Math.max(1.2, Math.min(2.2, TH * 0.26));
  const bundT = 0.35;
  const bundM = std('#a9a9a4', { roughness: 0.92 });
  const fence = [
    [W, bundT, 0, L / 2 - bundT / 2], [W, bundT, 0, -L / 2 + bundT / 2],
    [bundT, L, -W / 2 + bundT / 2, 0], [bundT, L, W / 2 - bundT / 2, 0],
  ];
  for (const [fw, fd, fx, fz] of fence) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fw, bundH, fd), bundM);
    m.position.set(fx, bundH / 2 + 0.16, fz);
    m.castShadow = true;
    m.receiveShadow = true;
    addEdges(m, 30, 0x55585b, 0.4);
    g.add(m);
  }

  const r = D / 2;
  const tankM = std(bodyColor, { roughness: 0.55, metalness: 0.2 });
  // 2 座立式氨罐（带封头）
  const vx = [-W * 0.24, -W * 0.24 + D + 1.2];
  const vh = TH * 0.8;
  for (const x of vx) {
    const baseC = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 0.5, 26), std('#9a9c9e', { roughness: 0.92 }));
    baseC.position.set(x, 0.42, -L * 0.08);
    g.add(baseC);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vh, 28), tankM);
    cyl.position.set(x, 0.65 + vh / 2, -L * 0.08);
    cyl.castShadow = true;
    addEdges(cyl, 35, 0x3a4047, 0.4);
    g.add(cyl);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), tankM);
    dome.position.set(x, 0.65 + vh, -L * 0.08);
    dome.castShadow = true;
    g.add(dome);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.07, r + 0.07, Math.max(0.35, TH * 0.05), 28), std(accentColor, { roughness: 0.62 }));
    band.position.set(x, 0.65 + vh * 0.72, -L * 0.08);
    g.add(band);
  }
  // 1 座卧式储罐（沿 Z 向，右侧）
  const hr = r * 0.78;
  const hlen = Math.min(L * 0.75, D * 2.8);
  const hx = W * 0.28;
  const hbody = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, hlen, 24), tankM);
  hbody.rotation.x = Math.PI / 2;
  hbody.position.set(hx, 0.4 + hr + 0.5, 0);
  hbody.castShadow = true;
  addEdges(hbody, 35, 0x3a4047, 0.4);
  g.add(hbody);
  const hend = new THREE.Mesh(new THREE.SphereGeometry(hr, 18, 12), tankM);
  hend.position.set(hx, 0.4 + hr + 0.5, hlen / 2);
  g.add(hend);
  for (const sz of [-1, 1]) {
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(hr * 1.9, 0.55, 0.9), std('#9a9c9e', { roughness: 0.92 }));
    saddle.position.set(hx, 0.42, sz * hlen * 0.3);
    g.add(saddle);
  }
  const hband = new THREE.Mesh(new THREE.CylinderGeometry(hr + 0.06, hr + 0.06, Math.max(0.3, TH * 0.04), 24), std(accentColor, { roughness: 0.62 }));
  hband.rotation.x = Math.PI / 2;
  hband.position.set(hx, 0.4 + hr + 0.5, 0);
  g.add(hband);

  // 气化小间（右前角）
  const sw = Math.min(5.5, W * 0.22), sd = Math.min(4, L * 0.24), sh = Math.max(2.8, Math.min(4.2, TH * 0.38));
  const shed = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), std('#eef0f1', { roughness: 0.86 }));
  shed.position.set(W * 0.34, sh / 2 + 0.16, L / 2 - sd / 2 - 0.8);
  shed.castShadow = true;
  addEdges(shed, 30, 0x353a42, 0.45);
  g.add(shed);
  const shedBand = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.3, Math.max(0.35, sh * 0.12), sd + 0.3), std(accentColor, { roughness: 0.65 }));
  shedBand.position.set(shed.position.x, sh + 0.16 - Math.max(0.175, sh * 0.06), shed.position.z);
  g.add(shedBand);
  return g;
}

/* ============================================================
 * 围墙（参数化）：带柱墩与压顶的厂区围墙段
 * params: { length(X), height(Y), thickness, wallColor, capColor }
 * ============================================================ */
export function buildPerimeterWall(params = {}) {
  const L = Math.min(600, Math.max(3, params.length ?? 40));
  const H = Math.min(10, Math.max(1, params.height ?? 2.4));
  const T = Math.min(2, Math.max(0.1, params.thickness ?? 0.3));
  const wallColor = params.wallColor ?? '#d8d6d0';
  const capColor = params.capColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '围墙';

  const footingH = Math.min(0.4, H * 0.2);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, footingH, T + 0.3), std('#9a9b98', { roughness: 0.95 }));
  footing.position.y = footingH / 2;
  footing.receiveShadow = true;
  addEdges(footing, 30, 0x4b4e52, 0.4);
  g.add(footing);

  const wallH = H - footingH;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(L, wallH, T), std(wallColor, { roughness: 0.9 }));
  wall.position.y = footingH + wallH / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  addEdges(wall, 30, 0x4a4d51, 0.38);
  g.add(wall);

  // 压顶
  const cap = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, Math.max(0.14, H * 0.07), T + 0.18), std(capColor, { roughness: 0.72 }));
  cap.position.y = H + Math.max(0.07, H * 0.035);
  cap.castShadow = true;
  g.add(cap);

  // 柱墩
  const colM = std(shadeHex(wallColor, 0.9), { roughness: 0.9 });
  const n = Math.max(2, Math.round(L / 4));
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + L * (i / n);
    if (i === 0) continue;
    if (i === n) continue;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, H + 0.12, T + 0.2), colM);
    col.position.set(x, (H + 0.12) / 2, 0);
    col.castShadow = true;
    g.add(col);
  }
  // 两端柱墩
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, H + 0.25, T + 0.28), colM);
    col.position.set(sx * (L / 2), (H + 0.25) / 2, 0);
    col.castShadow = true;
    addEdges(col, 30, 0x4a4d51, 0.38);
    g.add(col);
  }
  return g;
}

/* ============================================================
 * 厂区大门（参数化）：门柱 + 门楣 + 伸缩栅栏门 + 门卫室 + 道闸
 * params: { width(X 总宽), depth(Z), height(门卫室高 Y), wallColor, accentColor }
 * ============================================================ */
export function buildGateHouse(params = {}) {
  const baked = buildPlantModel('gateHouse', params);
  if (baked) return baked;
  const W = Math.min(80, Math.max(6, params.width ?? 16));
  const D = Math.min(40, Math.max(4, params.depth ?? 8));
  const H = Math.min(12, Math.max(2.5, params.height ?? 4));
  const wallColor = params.wallColor ?? '#e9eaec';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '厂区大门';

  const pad = buildBasePad({ width: W + 8, depth: D + 10, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const whW = Math.max(3.6, W * 0.26);
  const xh = W / 2 - whW / 2;
  const pillarH = H * 1.55;
  const pillarW = Math.max(0.75, W * 0.045);
  const xl = -W / 2 + pillarW / 2;
  const xr = xh - whW / 2 - pillarW / 2;
  const opening = xr - xl - pillarW;

  // 门柱
  for (const px of [xl, xr]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(pillarW, pillarH, pillarW), std(wallColor, { roughness: 0.86 }));
    col.position.set(px, pillarH / 2, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    addEdges(col, 30, 0x3a3f47, 0.45);
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(pillarW + 0.24, 0.34, pillarW + 0.24), std(accentColor, { roughness: 0.65 }));
    cap.position.set(px, pillarH + 0.17, 0);
    g.add(cap);
  }
  // 门楣
  const header = new THREE.Mesh(new THREE.BoxGeometry(opening + pillarW * 2 + 0.4, Math.max(0.7, pillarH * 0.16), pillarW * 0.7), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  header.position.set((xl + xr) / 2, pillarH - Math.max(0.35, pillarH * 0.08), 0);
  header.castShadow = true;
  addEdges(header, 30, 0x2a333d, 0.45);
  g.add(header);

  // 栅栏门（竖向栅条）
  const gateC = (xl + xr) / 2;
  const gateL = opening - 0.5;
  const gateH = Math.min(1.9, H * 0.5);
  const barM = std('#7c858f', { roughness: 0.7, metalness: 0.25 });
  for (const gy of [0.35 + gateH * 0.18, 0.35 + gateH * 0.82]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(gateL, 0.12, 0.1), barM);
    rail.position.set(gateC, gy, 0);
    g.add(rail);
  }
  const nBar = Math.max(5, Math.round(gateL / 0.55));
  for (let i = 0; i <= nBar; i++) {
    const bx0 = gateC - gateL / 2 + gateL * (i / nBar);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, gateH, 0.08), barM);
    bar.position.set(bx0, 0.35 + gateH / 2, 0);
    bar.castShadow = true;
    g.add(bar);
  }

  // 门卫室
  const rows = 1;
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [1, 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [2, 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const wh = new THREE.Mesh(new THREE.BoxGeometry(whW, H, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  wh.name = '门卫室';
  wh.position.set(xh, H / 2, 0);
  wh.castShadow = true;
  wh.receiveShadow = true;
  addEdges(wh, 30, 0x353a42, 0.45);
  g.add(wh);
  const bandH = Math.max(0.4, H * 0.1);
  const band = new THREE.Mesh(new THREE.BoxGeometry(whW + 0.4, bandH, D + 0.4), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.set(xh, H - bandH / 2, 0);
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(whW + 0.8, Math.max(0.22, H * 0.05), D + 0.8), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.set(xh, H + Math.max(0.11, H * 0.025), 0);
  roofCap.castShadow = true;
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(whW * 0.64, Math.min(1.3, H * 0.34), 0.14), std('#3f536b', { roughness: 0.3, metalness: 0.25 }));
  glass.position.set(xh, Math.min(2.3, H * 0.6), D / 2 + 0.07);
  g.add(glass);

  // 道闸
  const postM = std('#8f9499', { roughness: 0.75, metalness: 0.2 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 12), postM);
  post.position.set(xr - 0.9, 0.75, D * 0.3);
  g.add(post);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.min(opening * 0.55, 7), 0.15, 0.15), std(accentColor, { roughness: 0.6 }));
  arm.position.set(xr - 0.9 - Math.min(opening * 0.55, 7) / 2, 1.35, D * 0.3);
  arm.castShadow = true;
  g.add(arm);
  return g;
}

/* ============================================================
 * 厂区道路（参数化）：沥青路面（边线 + 中心虚线）板状素材
 * params: { width(X 路长), depth(Z 路宽), thickness, color, lineColor }
 * 顶面位于 y = 0
 * ============================================================ */
export function buildRoadSlab(params = {}) {
  const W = Math.min(600, Math.max(5, params.width ?? 60));
  const D = Math.min(100, Math.max(3, params.depth ?? 8));
  const T = Math.min(2, Math.max(0.05, params.thickness ?? 0.15));
  const color = params.color ?? '#5c6168';
  const lineColor = params.lineColor ?? '#e8e6dc';
  const g = new THREE.Group();
  g.name = '厂区道路';

  const topM = texMat({ preset: 'roadTop', bg: color, line: lineColor, repeat: [1, 1] }, { roughness: 0.95 });
  const sideM = std(shadeHex(color, 0.8), { roughness: 0.95 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), [sideM, sideM, topM, sideM, sideM, sideM]);
  slab.name = '路面';
  slab.position.y = -T / 2;
  slab.castShadow = true;
  slab.receiveShadow = true;
  addEdges(slab, 30, 0x2e3238, 0.4);
  g.add(slab);
  return g;
}

/* ============================================================
 * 地磅房（参数化）：地磅台（带引坡）+ 值守室 + 道闸
 * params: { width(X), depth(Z), height(值守室高 Y), wallColor, accentColor }
 * ============================================================ */
export function buildWeighBridge(params = {}) {
  const W = Math.min(60, Math.max(8, params.width ?? 18));
  const D = Math.min(40, Math.max(6, params.depth ?? 12));
  const H = Math.min(10, Math.max(2.5, params.height ?? 3.6));
  const wallColor = params.wallColor ?? '#eef0f1';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '地磅房';

  const pad = buildBasePad({ width: W + 8, depth: D + 8, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  // 地磅台
  const px = -W * 0.1;
  const platW = W * 0.6, platD = D * 0.3;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.26, platD), std('#9aa1a8', { roughness: 0.6, metalness: 0.25 }));
  deck.position.set(px, 0.27, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  addEdges(deck, 30, 0x2e3238, 0.45);
  g.add(deck);
  for (const sz of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.1, 0.16), std(accentColor, { roughness: 0.6 }));
    stripe.position.set(px, 0.44, sz * (platD / 2 - 0.08));
    g.add(stripe);
    // 引坡
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(platW * 0.22, 0.14, platD), std('#878e95', { roughness: 0.85 }));
    ramp.position.set(px + sz * (platW / 2 + platW * 0.11), 0.12, 0);
    ramp.receiveShadow = true;
    g.add(ramp);
  }

  // 值守室（右后角）
  const bw = Math.max(3.2, W * 0.28), bd = Math.max(2.8, D * 0.34);
  const bx0 = W / 2 - bw / 2 - 0.5;
  const bz0 = -D / 2 + bd / 2 + 0.5;
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows: 1, repeat: [1, 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows: 1, repeat: [2, 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const booth = new THREE.Mesh(new THREE.BoxGeometry(bw, H, bd), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  booth.name = '值守室';
  booth.position.set(bx0, H / 2, bz0);
  booth.castShadow = true;
  booth.receiveShadow = true;
  addEdges(booth, 30, 0x353a42, 0.45);
  g.add(booth);
  const bandH = Math.max(0.35, H * 0.1);
  const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.36, bandH, bd + 0.36), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.set(bx0, H - bandH / 2, bz0);
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.7, Math.max(0.2, H * 0.05), bd + 0.7), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.set(bx0, H + Math.max(0.1, H * 0.025), bz0);
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, Math.min(1.2, H * 0.34), 0.12), std('#3f536b', { roughness: 0.3, metalness: 0.25 }));
  glass.position.set(bx0, Math.min(2.1, H * 0.6), bz0 + bd / 2 + 0.06);
  g.add(glass);

  // 道闸
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.3, 12), std('#8f9499', { roughness: 0.75, metalness: 0.2 }));
  post.position.set(px + platW / 2 + 1.0, 0.65, D * 0.32);
  g.add(post);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.min(platW * 0.5, 6), 0.13, 0.13), std(accentColor, { roughness: 0.6 }));
  arm.position.set(post.position.x + Math.min(platW * 0.5, 6) / 2, 1.2, D * 0.32);
  arm.castShadow = true;
  g.add(arm);
  return g;
}

/* ============================================================
 * 运煤卡车（低模，参数化）：车头 + 自卸煤箱（载煤）+ 车轮
 * params: { length(X), width(Z), height(Y), cabColor, bodyColor }
 * 车头朝向 +X，原点 = 车辆底中心，车轮落地 y = 0
 * ============================================================ */
export function buildCoalTruck(params = {}) {
  const L = Math.min(20, Math.max(4, params.length ?? 9));
  const Wd = Math.min(5, Math.max(1.8, params.width ?? 2.8));
  const H = Math.min(8, Math.max(2, params.height ?? 3.4));
  const cabColor = params.cabColor ?? '#3b6fb5';
  const bodyColor = params.bodyColor ?? '#d7d8d6';
  const g = new THREE.Group();
  g.name = '运煤卡车';

  const wheelR = Wd * 0.17;
  const wheelT = Wd * 0.13;
  const chassisY = wheelR * 1.35;
  const chassisH = Math.max(0.18, H * 0.07);
  const wheelM = std('#3a3d41', { roughness: 0.9 });

  // 车架
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, chassisH, Wd * 0.52), std('#565b61', { roughness: 0.8, metalness: 0.2 }));
  chassis.position.y = chassisY;
  chassis.castShadow = true;
  g.add(chassis);

  // 车轮（前 1 轴 + 后 2 轴）
  for (const ax of [L * 0.31, -L * 0.2, -L * 0.34]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelT, 18), wheelM);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(ax, wheelR, sz * (Wd / 2 - wheelT / 2));
      wheel.castShadow = true;
      g.add(wheel);
    }
  }

  // 驾驶室（车头 +X）
  const cabL = L * 0.2;
  const cabH = H * 0.44;
  const cabX = L * 0.34;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(cabL, cabH, Wd * 0.94), std(cabColor, { roughness: 0.62, metalness: 0.12 }));
  cab.position.set(cabX, chassisY + chassisH / 2 + cabH / 2, 0);
  cab.castShadow = true;
  addEdges(cab, 30, 0x2a333d, 0.45);
  g.add(cab);
  const glassM = std('#2e3d4c', { roughness: 0.22, metalness: 0.3 });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, cabH * 0.42, Wd * 0.78), glassM);
  windshield.position.set(cabX + cabL / 2 + 0.03, chassisY + cabH * 0.7, 0);
  g.add(windshield);
  for (const sz of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(cabL * 0.6, cabH * 0.34, 0.05), glassM);
    side.position.set(cabX - cabL * 0.05, chassisY + cabH * 0.68, sz * (Wd * 0.47 + 0.03));
    g.add(side);
  }

  // 自卸煤箱
  const bedL = L * 0.6;
  const bedH = H * 0.44;
  const bedX = -L * 0.14;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(bedL, bedH, Wd * 0.98), std(bodyColor, { roughness: 0.7, metalness: 0.08 }));
  bed.position.set(bedX, chassisY + chassisH / 2 + bedH / 2, 0);
  bed.castShadow = true;
  bed.receiveShadow = true;
  addEdges(bed, 30, 0x3a3f46, 0.42);
  g.add(bed);
  // 煤堆
  const coalH = Math.max(0.25, H * 0.2);
  const coal = new THREE.Mesh(new THREE.BoxGeometry(bedL * 0.88, coalH, Wd * 0.84), std('#3b3d40', { roughness: 0.95 }));
  coal.position.set(bedX, chassisY + chassisH / 2 + bedH + coalH / 2, 0);
  coal.castShadow = true;
  addEdges(coal, 30, 0x1f2123, 0.5);
  g.add(coal);
  const heap = new THREE.Mesh(new THREE.BoxGeometry(bedL * 0.6, coalH * 0.5, Wd * 0.56), std('#474a4e', { roughness: 0.95 }));
  heap.position.set(bedX, chassisY + chassisH / 2 + bedH + coalH + coalH * 0.25, 0);
  g.add(heap);
  return g;
}

/* ============================================================
 * 检修车间（参数化）：单层工业厂房 + 金属板立面 + 双卷帘门
 * params: { width(X), depth(Z), height(Y), wallColor, accentColor }
 * ============================================================ */
export function buildWorkshop(params = {}) {
  const baked = buildPlantModel('workshop', params);
  if (baked) return baked;
  const W = Math.min(200, Math.max(8, params.width ?? 30));
  const D = Math.min(120, Math.max(6, params.depth ?? 18));
  const H = Math.min(30, Math.max(4, params.height ?? 8));
  const wallColor = params.wallColor ?? '#e6e8ea';
  const accentColor = params.accentColor ?? '#2c5fa5';
  const g = new THREE.Group();
  g.name = '检修车间';

  const pad = buildBasePad({ width: W + 12, depth: D + 12, thickness: 0.56, color: '#8b8a84' });
  pad.position.set(0, -0.28, 0);
  g.add(pad);

  const plinthH = 1.0;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, plinthH, D + 0.4), std('#8f9296', { roughness: 0.92 }));
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  const rows = Math.max(1, Math.round(H / 6));
  const baysX = Math.max(2, Math.round(W / 7));
  const baysZ = Math.max(2, Math.round(D / 7));
  const wallLong = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [baysZ, 1] }, { roughness: 0.82 });
  const wallFront = texMat({ preset: 'boilerFacade', bg: wallColor, rows, repeat: [baysX, 1] }, { roughness: 0.82 });
  const roofM = std('#9aa0a6', { roughness: 0.9 });
  const main = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallLong, wallLong, roofM, wallLong, wallFront, wallFront]);
  main.position.y = plinthH + H / 2;
  main.castShadow = true;
  main.receiveShadow = true;
  addEdges(main, 30, 0x353a42, 0.45);
  g.add(main);

  const bandH = Math.max(0.55, H * 0.07);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, bandH, D + 0.5), std(accentColor, { roughness: 0.65, metalness: 0.12 }));
  band.position.y = plinthH + H - bandH / 2;
  g.add(band);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, Math.max(0.3, H * 0.025), D + 0.9), std('#a7abb0', { roughness: 0.9 }));
  roofCap.position.y = plinthH + H + Math.max(0.15, H * 0.0125);
  roofCap.castShadow = true;
  roofCap.receiveShadow = true;
  addEdges(roofCap, 30, 0x3a3f46, 0.4);
  g.add(roofCap);

  const doorW = Math.max(3, W * 0.16);
  const doorH = Math.min(4.4, H * 0.62);
  for (const sx of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.28), std('#59636e', { roughness: 0.7, metalness: 0.15 }));
    door.position.set(sx * W * 0.23, plinthH + doorH / 2, D / 2 + 0.13);
    door.castShadow = true;
    addEdges(door, 30, 0x2c333c, 0.5);
    g.add(door);
  }
  return g;
}

/* ============================================================
 * 绿化树木（参数化）：一排乔木（树干 + 球冠）+ 绿化带底条
 * params: { length(X), count, height(Y), crownRadius, leafColor, trunkColor }
 * ============================================================ */
export function buildTreeRow(params = {}) {
  const L = Math.min(200, Math.max(3, params.length ?? 20));
  const n = Math.max(1, Math.min(30, Math.round(params.count ?? 5)));
  const H = Math.min(20, Math.max(2, params.height ?? 6));
  const R = Math.min(6, Math.max(0.5, params.crownRadius ?? 1.8));
  const leafColor = params.leafColor ?? '#4f7a43';
  const trunkColor = params.trunkColor ?? '#6b5744';
  const g = new THREE.Group();
  g.name = '绿化树木';

  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(L + 2.5, 0.14, R * 2 + 2.4),
    std(shadeHex(leafColor, 0.85), { roughness: 0.95 })
  );
  strip.position.y = -0.07;
  strip.receiveShadow = true;
  addEdges(strip, 30, 0x304425, 0.35);
  g.add(strip);

  const trunkM = std(trunkColor, { roughness: 0.92 });
  const leafM = std(leafColor, { roughness: 0.9 });
  const leafM2 = std(shadeHex(leafColor, 1.14), { roughness: 0.9 });
  const trunkH = H * 0.42;
  const crownR = R;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : -L / 2 + 1.4 + (L - 2.8) * (i / (n - 1));
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.1, crownR * 0.11), Math.max(0.16, crownR * 0.16), trunkH, 10), trunkM);
    trunk.position.set(x, trunkH / 2, 0);
    trunk.castShadow = true;
    g.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(crownR, 16, 12), leafM);
    crown.position.set(x, trunkH + crownR * 0.82, 0);
    crown.scale.y = 1.12;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(crownR * 0.62, 14, 10), leafM2);
    crown2.position.set(x + crownR * 0.32, trunkH + crownR * 1.28, crownR * 0.22);
    crown2.castShadow = true;
    g.add(crown2);
  }
  return g;
}

/* ============================================================
 * 汽轮机房（高精度整体模型）：外维护 + 钢架 + 两台汽轮发电机组 + 桥式起重机
 * params: { width(X 长度), depth(Z 宽度), height(Y), cutaway }
 * 支持剖视：外维护半透明，查看内部设备
 * ============================================================ */
export function buildTurbineHall(params = {}) {
  const baked = buildPlantModel('turbineHall', params);
  if (baked) return baked;
  return buildMainPowerHouse(params);
}
