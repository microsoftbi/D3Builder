// 生成电厂第一优先级素材：node tools/build-plant.mjs  →  3DM/*.json
// 素材：烟囱、脱硫吸收塔、烟气净化区、主厂房、输煤栈桥、转运站、升压站、热网首站、蒸汽管廊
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

// 按包围盒估算相机（fov 26°）：方向固定，距离按半径自适应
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
    file: '烟囱.json', type: 'chimney', name: '烟囱', id: 'chimney',
    desc: '整体烟囱模型素材：锥形混凝土筒身 + 红白航标条带 + 顶部内衬与航标灯',
    params: { height: 180, baseRadius: 9, topRadius: 3.2, shellColor: '#d9d5cc', bandColor: '#c1493f' },
    cam: [36, 36, 190],
  },
  {
    file: '脱硫吸收塔.json', type: 'absorberTower', name: '脱硫吸收塔', id: 'absorber',
    desc: '整体脱硫吸收塔模型素材：圆柱钢塔 + 顶部环梁 + 检修平台环 + 侧向进口烟道 + 爬梯',
    params: { diameter: 14, height: 38, bodyColor: '#dfe2e4', accentColor: '#3272b5' },
    cam: [24, 24, 38],
  },
  {
    file: '烟气净化区.json', type: 'flueGasUnit', name: '烟气净化区', id: 'fluegas',
    desc: '整体烟气净化区模型素材：除尘器本体 + 顶部出口烟道 + 进口烟道 + 引风机房',
    params: { width: 36, depth: 18, height: 16, bodyColor: '#cfd4d9', accentColor: '#3a6ea5' },
    cam: [58, 20, 18],
  },
  {
    file: '主厂房.json', type: 'mainPowerHouse', name: '主厂房', id: 'powerhouse',
    desc: '整体主厂房模型素材：汽机房（前低）+ 锅炉房（后高）双体量 + 蓝色檐口饰带 + 卷帘门',
    params: { width: 70, depth: 40, height: 48, wallColor: '#e8eaec', accentColor: '#2c5fa5' },
    cam: [72, 42, 48],
  },
  {
    file: '输煤栈桥.json', type: 'conveyorGallery', name: '输煤栈桥', id: 'gallery',
    desc: '整体输煤栈桥模型素材：斜向封闭带式输送廊道 + 支架排架 + 端部转运头',
    params: { length: 80, riseHeight: 28, galleryWidth: 5, bodyColor: '#e9ebed', accentColor: '#2c5fa5' },
    cam: [80, 30, 5],
  },
  {
    file: '转运站.json', type: 'transferStation', name: '转运站', id: 'transfer',
    desc: '整体转运站模型素材：方形转运塔楼 + 金属板立面 + 蓝色饰带 + 转角钢梯塔',
    params: { width: 10, depth: 10, height: 22, wallColor: '#e9eaec', accentColor: '#2c5fa5' },
    cam: [16, 22, 10],
  },
  {
    file: '升压站.json', type: 'substation', name: '升压站', id: 'substation',
    desc: '整体升压站模型素材：围墙场地 + 主变压器阵列 + 构架龙门与母线 + 控制楼',
    params: { width: 60, depth: 40, height: 16, equipmentColor: '#8a9096', frameColor: '#a2a7ac' },
    cam: [62, 40, 16],
  },
  {
    file: '热网首站.json', type: 'heatingStation', name: '热网首站', id: 'heatstation',
    desc: '整体热网首站模型素材：首站车间 + 室外缓冲罐 + 出口集箱供回水管道',
    params: { width: 42, depth: 22, height: 16, wallColor: '#e9eaec', accentColor: '#c9523a' },
    cam: [44, 22, 16],
  },
  {
    file: '蒸汽管廊.json', type: 'pipeRack', name: '蒸汽管廊', id: 'piperack',
    desc: '整体蒸汽管廊模型素材：低支架管廊 + 立柱排架 + 多根蒸汽/水管道',
    params: { length: 60, height: 6, rackWidth: 4, pipeColor: '#d5d7d9', accentColor: '#c9523a' },
    cam: [60, 7, 5],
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
