// 生成电厂第三批（厂区环境）素材：node tools/build-site.mjs  →  3DM/*.json
// 素材：围墙、厂区大门、厂区道路、地磅房、运煤卡车、检修车间、绿化树木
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

function cameraFor(w, d, h, factor = 2.6) {
  const dist = Math.max(18, h * 3.05, Math.hypot(w, d) * factor);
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
    file: '围墙.json', type: 'perimeterWall', name: '围墙', id: 'wall',
    desc: '整体围墙模型素材：带柱墩与压顶的厂区围墙段',
    params: { length: 40, height: 2.4, thickness: 0.3, wallColor: '#d8d6d0', capColor: '#2c5fa5' },
    cam: [40, 4, 3], factor: 1.85,
  },
  {
    file: '厂区大门.json', type: 'gateHouse', name: '厂区大门', id: 'gate',
    desc: '整体厂区大门模型素材：门柱 + 门楣 + 栅栏门 + 门卫室 + 道闸',
    params: { width: 16, depth: 8, height: 4, wallColor: '#e9eaec', accentColor: '#2c5fa5' },
    cam: [16, 8, 7],
  },
  {
    file: '厂区道路.json', type: 'roadSlab', name: '厂区道路', id: 'road',
    desc: '独立道路板状素材：沥青路面 + 两侧边线 + 中心虚线，顶面 y = 0',
    params: { width: 60, depth: 8, thickness: 0.15, color: '#5c6168', lineColor: '#e8e6dc' },
    cam: [60, 8, 1], factor: 1.75,
  },
  {
    file: '地磅房.json', type: 'weighBridge', name: '地磅房', id: 'weigh',
    desc: '整体地磅房模型素材：地磅台（含引坡）+ 值守室 + 道闸',
    params: { width: 18, depth: 12, height: 3.6, wallColor: '#eef0f1', accentColor: '#2c5fa5' },
    cam: [18, 12, 4],
  },
  {
    file: '运煤卡车.json', type: 'coalTruck', name: '运煤卡车', id: 'truck',
    desc: '低模运煤卡车素材：驾驶室（车头 +X）+ 自卸煤箱 + 载煤 + 车轮',
    params: { length: 9, width: 2.8, height: 3.4, cabColor: '#3b6fb5', bodyColor: '#d7d8d6' },
    cam: [9, 2.8, 3.4],
  },
  {
    file: '检修车间.json', type: 'workshop', name: '检修车间', id: 'workshop',
    desc: '整体检修车间模型素材：单层工业厂房 + 金属板立面 + 双卷帘门',
    params: { width: 30, depth: 18, height: 8, wallColor: '#e6e8ea', accentColor: '#2c5fa5' },
    cam: [30, 18, 8],
  },
  {
    file: '绿化树木.json', type: 'treeRow', name: '绿化树木', id: 'treerow',
    desc: '整体绿化树木模型素材：一排乔木（树干 + 球冠）+ 绿化带底条',
    params: { length: 20, count: 5, height: 6, crownRadius: 1.8, leafColor: '#4f7a43', trunkColor: '#6b5744' },
    cam: [20, 5, 6],
  },
];

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
for (const a of ASSETS) {
  const [w, d, h] = a.cam;
  const spec = {
    format: 'd3play.scene',
    version: 2,
    meta: { name: a.name, description: a.desc, units: 'm', rotationUnit: 'deg' },
    camera: cameraFor(w, d, h, a.factor),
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
