// 生成电厂第二批素材：node tools/build-plant2.mjs  →  3DM/*.json
// 素材：空冷岛、灰库、化学水处理车间、消防水池、点火油罐区、氨区
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const ENV = {
  background: {
    type: 'gradient',
    stops: [[0, '#c8d0e4'], [0.42, '#c6cde1'], [0.72, '#b9c2da'], [1, '#a4afcc']],
  },
  lights: {
    hemisphere: { sky: '#ffffff', ground: '#9d968b', intensity: 1.15 },
    directional: [
      {
        name: '主光', color: '#ffffff', intensity: 1.15,
        position: [40, 60, 50], target: [0, 2, 0], castShadow: true,
        shadow: { mapSize: 2048, bounds: 80, near: 1, far: 360, bias: -0.0005, normalBias: 0.03, radius: 4 },
      },
      { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [80, 40, 30] },
    ],
  },
  ground: {
    type: 'mirror', y: -0.56, size: 600, color: '#aeb9d2',
    haze: { color: '#b7c0d8', opacity: 0.58 },
  },
};

function cameraFor(w, d, h) {
  const dist = Math.max(18, h * 3.05, Math.hypot(w, d) * 2.6);
  const dir = [0.56, 0.4, 0.72];
  const n = Math.hypot(...dir);
  const ty = h * 0.42;
  return {
    fov: 26, near: 0.5, far: Math.max(800, Math.round(dist * 4)),
    position: [dir[0] / n * dist, ty + dir[1] / n * dist, dir[2] / n * dist].map((v) => +v.toFixed(1)),
    target: [0, +ty.toFixed(1), 0],
  };
}

const ASSETS = [
  {
    file: '空冷岛.json', type: 'airCooledIsland', name: '空冷岛', id: 'acc',
    desc: '整体空冷岛模型素材：钢结构平台 + 板下轴流风机群 + 两侧换热管束墙 + 检修通道与楼梯塔',
    params: { width: 60, depth: 25, height: 18, bodyColor: '#cfd5da', accentColor: '#3272b5' },
    cam: [60, 25, 18],
  },
  {
    file: '灰库.json', type: 'ashSilo', name: '灰库', id: 'ashsilo',
    desc: '整体灰库模型素材：锥底圆形筒仓 + 支腿 + 顶盖 + 环向饰带 + 爬梯',
    params: { diameter: 8, height: 24, bodyColor: '#d8dadd', accentColor: '#3272b5' },
    cam: [20, 20, 24],
  },
  {
    file: '化学水处理车间.json', type: 'waterTreatment', name: '化学水处理车间', id: 'watertreat',
    desc: '整体化学水处理车间模型素材：主车间 + 室外立式储罐群 + 管道集管',
    params: { width: 42, depth: 26, height: 12, wallColor: '#eef0f1', accentColor: '#3a78b5' },
    cam: [42, 26, 12],
  },
  {
    file: '消防水池.json', type: 'fireWaterPool', name: '消防水池', id: 'firepool',
    desc: '整体消防水池模型素材：矩形混凝土水池（蓝水面）+ 池边消防泵房',
    params: { width: 30, depth: 20, wallHeight: 2.2, wallColor: '#b9bcbf', waterColor: '#4a86a8' },
    cam: [30, 28, 6],
  },
  {
    file: '点火油罐区.json', type: 'oilTankArea', name: '点火油罐区', id: 'oiltank',
    desc: '整体点火油罐区模型素材：防火堤围堰 + 立式储油罐阵列',
    params: { width: 24, depth: 16, tankDiameter: 6, tankHeight: 8, tanks: 3, tankColor: '#e2e4e5', accentColor: '#c1493f' },
    cam: [24, 16, 9],
  },
  {
    file: '氨区.json', type: 'ammoniaArea', name: '氨区', id: 'ammonia',
    desc: '整体氨区模型素材：防火堤内立式氨罐 + 卧式储罐 + 气化小间',
    params: { width: 26, depth: 18, tankDiameter: 5, tankHeight: 10, bodyColor: '#e6e8ea', accentColor: '#d9a441' },
    cam: [26, 18, 10],
  },
];

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
for (const a of ASSETS) {
  const [w, d, h] = a.cam;
  const spec = {
    format: 'd3play.scene',
    version: 2,
    meta: { name: a.name, description: a.desc, units: 'm', rotationUnit: 'deg' },
    camera: cameraFor(w, d, h),
    environment: ENV,
    objects: [
      {
        id: a.id,
        type: a.type,
        name: a.name,
        params: a.params,
        transform: { position: [0, 0, 0], rotationY: 0 },
      },
    ],
  };
  writeFileSync(resolve(ROOT, '3DM', a.file), JSON.stringify(spec, null, 2), 'utf8');
  console.log('已生成 3DM/' + a.file);
}
