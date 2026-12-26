// 来自「哥本哈士奇 · 火力发电厂三维数字孪生」项目的电厂模型素材（GLB 烘焙）
// 模型在项目启动时预加载，构建时按本项目素材的尺寸参数缩放并落位到地面中心
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SPECS = {
  coolingTower: {
    name: '冷却塔',
    fit: (p) => {
      const Rb = Math.min(300, Math.max(4, p.baseRadius ?? 22));
      const H = Math.min(300, Math.max(10, p.height ?? 55));
      const d = Rb * 2 * 1.18;
      return { w: d, d, h: H };
    },
  },
  chimney: {
    name: '烟囱',
    fit: (p) => {
      const r0 = Math.min(60, Math.max(2, p.baseRadius ?? 9));
      const H = Math.min(600, Math.max(20, p.height ?? 180));
      const d = (r0 + 2) * 2;
      return { w: d, d, h: H };
    },
  },
  mainPowerHouse: {
    name: '主厂房',
    rotY: Math.PI / 2,
    fit: (p) => ({
      w: Math.min(300, Math.max(15, p.width ?? 70)),
      d: Math.min(200, Math.max(10, p.depth ?? 40)),
      h: Math.min(200, Math.max(12, p.height ?? 48)),
    }),
  },
  boilerHouse: {
    name: '锅炉房',
    cutaway: true,
    fit: (p) => {
      const W = Math.max(8, p.width ?? 36);
      const D = Math.max(8, p.depth ?? 24);
      const floorHeight = Math.min(15, Math.max(2, p.floorHeight ?? 5));
      const floors = Math.min(20, Math.max(1, Math.round(p.floors ?? (p.height ? p.height / 5 : 10))));
      return { w: W, d: D, h: floors * floorHeight };
    },
  },
  substation: {
    name: '升压站',
    fit: (p) => ({
      w: Math.min(200, Math.max(15, p.width ?? 60)),
      d: Math.min(150, Math.max(10, p.depth ?? 40)),
      h: Math.min(40, Math.max(6, p.height ?? 16)),
    }),
  },
  absorberTower: {
    name: '脱硫吸收塔',
    fit: (p) => {
      const D = Math.min(60, Math.max(4, p.diameter ?? 14));
      const H = Math.min(120, Math.max(10, p.height ?? 38));
      const d = D * 2.2;
      return { w: d, d, h: H };
    },
  },
  flueGasUnit: {
    name: '烟气净化区',
    fit: (p) => ({
      w: Math.min(200, Math.max(10, p.width ?? 36)),
      d: Math.min(120, Math.max(8, p.depth ?? 18)),
      h: Math.min(60, Math.max(6, p.height ?? 16)) * 1.15,
    }),
  },
  ashSilo: {
    name: '灰库',
    fit: (p) => {
      const D = Math.min(30, Math.max(3, p.diameter ?? 9));
      const H = Math.min(80, Math.max(6, p.height ?? 26));
      const d = D * 2.8;
      return { w: d, d, h: H };
    },
  },
  waterTreatment: {
    name: '化学水处理车间',
    rotY: Math.PI / 2,
    fit: (p) => ({
      w: Math.min(200, Math.max(10, p.width ?? 40)),
      d: Math.min(120, Math.max(8, p.depth ?? 24)),
      h: Math.min(50, Math.max(5, p.height ?? 12)),
    }),
  },
  workshop: {
    name: '检修车间',
    fit: (p) => ({
      w: Math.min(200, Math.max(8, p.width ?? 30)),
      d: Math.min(120, Math.max(6, p.depth ?? 18)),
      h: Math.min(30, Math.max(4, p.height ?? 8)),
    }),
  },
  oilTankArea: {
    name: '点火油罐区',
    rotY: Math.PI / 2,
    fit: (p) => ({
      w: Math.min(150, Math.max(10, p.width ?? 24)),
      d: Math.min(100, Math.max(8, p.depth ?? 16)),
      h: Math.min(30, Math.max(2, p.tankHeight ?? 8)) + 0.6,
    }),
  },
  officeBuilding: {
    name: '办公楼',
    fit: (p) => {
      const floorHeight = Math.min(15, Math.max(3, p.floorHeight ?? 4.5));
      const floors = Math.min(20, Math.max(1, Math.round(p.floors ?? 2)));
      return {
        w: Math.max(10, p.width ?? 40),
        d: Math.max(10, p.depth ?? 26),
        h: floors * floorHeight,
      };
    },
  },
  gateHouse: {
    name: '厂区大门',
    fit: (p) => ({
      w: Math.min(80, Math.max(6, p.width ?? 18)),
      d: Math.min(40, Math.max(4, p.depth ?? 8)),
      h: Math.min(12, Math.max(2.5, p.height ?? 4.2)),
    }),
  },
  transferStation: {
    name: '转运站',
    fit: (p) => ({
      w: Math.min(60, Math.max(4, p.width ?? 8)),
      d: Math.min(60, Math.max(4, p.depth ?? 8)),
      h: Math.min(80, Math.max(6, p.height ?? 16)),
    }),
  },
  conveyorGallery: {
    name: '输煤栈桥',
    fit: (p) => {
      const L = Math.min(500, Math.max(10, p.length ?? 80));
      const gw = Math.min(12, Math.max(2, p.galleryWidth ?? 5));
      const rise = Math.min(120, Math.max(0, p.riseHeight ?? 28));
      return { w: L, d: gw, h: rise + 4 };
    },
  },
  turbineHall: {
    name: '汽轮机房',
    rotY: Math.PI / 2,
    cutaway: true,
    // 单台汽轮机组占用的机房长度（m）；机房长度 = 96.8 × 机组数量
    bay: 96.8,
    fit: (p) => {
      const count = Math.min(6, Math.max(1, Math.round(Number(p.turbineCount ?? 2))));
      return {
        w: 96.8 * count,
        d: Math.min(300, Math.max(10, p.depth ?? 46)),
        h: Math.min(200, Math.max(10, p.height ?? 20)),
      };
    },
  },
};

export const PLANT_MODEL_TYPES = Object.keys(SPECS);

const TEMPLATES = new Map();

export async function preloadPlantModels() {
  const loader = new GLTFLoader();
  await Promise.all(
    PLANT_MODEL_TYPES.map(async (type) => {
      try {
        const raw = await window.desktop.getPlantModel(type);
        const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        const gltf = await loader.parseAsync(ab, '');
        const root = gltf.scene;
        root.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.geometry) o.geometry.userData.sharedAsset = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m) m.userData.sharedAsset = true;
          }
        });
        const shell = root.getObjectByName('shell');
        if (shell) shell.traverse((o) => { if (o.isMesh) o.userData.cutShell = true; });
        // 汽轮机房采用分部件装配：额外加载单台桥式起重机部件
        if (type === 'turbineHall') {
          const rawC = await window.desktop.getPlantModel('turbineCrane');
          const bytesC = rawC instanceof Uint8Array ? rawC : new Uint8Array(rawC);
          const abC = bytesC.buffer.slice(bytesC.byteOffset, bytesC.byteOffset + bytesC.byteLength);
          const gltfC = await loader.parseAsync(abC, '');
          const craneRoot = gltfC.scene;
          craneRoot.name = 'crane';
          craneRoot.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.geometry) o.geometry.userData.sharedAsset = true;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) { if (m) m.userData.sharedAsset = true; }
          });
          root.add(craneRoot);
        }
        const partCenterZ = (name) => {
          const g = root.getObjectByName(name);
          if (!g) return 0;
          const b = new THREE.Box3().setFromObject(g);
          return (b.min.z + b.max.z) / 2;
        };
        const partCenters = {
          turbine: partCenterZ('turbine'),
          crane: partCenterZ('crane'),
        };
        const rotY = SPECS[type].rotY || 0;
        const probe = root.clone(true);
        probe.rotation.y = rotY;
        probe.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(probe);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        TEMPLATES.set(type, { root, rotY, size, centerY: center.y, minY: box.min.y, centerXZ: new THREE.Vector2(center.x, center.z), partCenters });
      } catch (err) {
        console.warn(`[plantModels] 加载 ${type} 失败:`, err && err.message);
      }
    })
  );
}

// 剖视：外墙与屋面半透明，露出内部汽轮发电机组与桥式起重机
function applyCutaway(assembly) {
  const matCache = new Map();
  assembly.traverse((o) => {
    if (!o.isMesh || !o.userData.cutShell) return;
    o.castShadow = false;
    o.receiveShadow = false;
    const isArr = Array.isArray(o.material);
    const src = isArr ? o.material : [o.material];
    const cloned = src.map((m) => {
      let c = matCache.get(m.uuid);
      if (!c) {
        c = m.clone();
        c.transparent = true;
        c.opacity = 0.14;
        c.depthWrite = false;
        c.needsUpdate = true;
        c.userData = { ...(c.userData || {}), sharedAsset: false };
        matCache.set(m.uuid, c);
      }
      return c;
    });
    o.material = isArr ? cloned : cloned[0];
  });
}

// 汽轮机房：按机组数量 N 装配 N 台汽轮机组与 N 台桥式起重机，
// 机房围护与钢架沿长度方向按 N/2 拉伸（原模型为 2 台机组、长 193.6 m）
function buildTurbineHallModel(t, spec, params) {
  const count = Math.min(6, Math.max(1, Math.round(Number(params.turbineCount ?? 2))));
  const fit = spec.fit({ ...params, turbineCount: count });
  const root = t.root;
  const hallTpl = root.getObjectByName('hall');
  const shellTpl = root.getObjectByName('shell');
  const turbineTpl = root.getObjectByName('turbine');
  const craneTpl = root.getObjectByName('crane');
  const k = count / 2;
  const assembly = new THREE.Group();

  const addHallPart = (tpl) => {
    if (!tpl) return;
    const wrap = new THREE.Group();
    wrap.scale.set(1, 1, k);
    wrap.add(tpl.clone(true));
    assembly.add(wrap);
  };
  addHallPart(hallTpl);
  addHallPart(shellTpl);

  const bay = spec.bay || 96.8;
  const tz = t.partCenters?.turbine ?? 0;
  const cz = t.partCenters?.crane ?? 0;
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * bay;
    if (turbineTpl) {
      const wrap = new THREE.Group();
      wrap.position.z = z - tz;
      wrap.add(turbineTpl.clone(true));
      assembly.add(wrap);
    }
    if (craneTpl) {
      const wrap = new THREE.Group();
      wrap.position.z = z - cz;
      wrap.add(craneTpl.clone(true));
      assembly.add(wrap);
    }
  }

  if (spec.cutaway && params.cutaway) applyCutaway(assembly);

  assembly.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(assembly);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const outer = new THREE.Group();
  outer.name = spec.name;
  const inner = new THREE.Group();
  inner.rotation.y = spec.rotY || 0;
  const sx = fit.d / (size.x || 1);
  const sy = fit.h / (size.y || 1);
  const sz = fit.w / (size.z || 1);
  inner.scale.set(sx, sy, sz);
  // 旋转 Y 90° 后：局部 z → 世界 x，局部 x → 世界 -z
  inner.position.set(-center.z * sz, -box.min.y * sy, center.x * sx);
  inner.add(assembly);
  outer.add(inner);
  return outer;
}

export function buildPlantModel(type, params = {}) {
  const t = TEMPLATES.get(type);
  const spec = SPECS[type];
  if (!t || !spec) return null;
  if (type === 'turbineHall') return buildTurbineHallModel(t, spec, params || {});
  const fit = spec.fit(params || {});
  const outer = new THREE.Group();
  outer.name = spec.name;
  const inner = t.root.clone(true);
  const sx = fit.w / t.size.x, sy = fit.h / t.size.y, sz = fit.d / t.size.z;
  inner.rotation.y = t.rotY;
  inner.scale.set(sx, sy, sz);
  inner.position.set(-t.centerXZ.x * sx, -t.minY * sy, -t.centerXZ.y * sz);
  if (spec.cutaway && params.cutaway) applyCutaway(inner);
  outer.add(inner);
  return outer;
}
