// 参数化模型库：根据“基本属性”参数（长/宽/高/位置等）生成 three.js 对象
import * as THREE from 'three';
import { std, texMat, addEdges, bx, extrudeShape } from './build.js';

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
  const W = Math.max(8, params.width ?? 36);
  const L = Math.max(8, params.depth ?? 24);
  // 层高（默认 5，最大 15）× 层数 = 总高度；兼容旧数据仅有 height 的情况
  const floorHeight = Math.min(15, Math.max(2, params.floorHeight ?? 5));
  const floors = Math.min(20, Math.max(1, Math.round(params.floors ?? (params.height ? params.height / 5 : 4))));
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
