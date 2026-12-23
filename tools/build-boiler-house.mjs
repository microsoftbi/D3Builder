// 生成锅炉房素材：node tools/build-boiler-house.mjs  →  3DM/锅炉房.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '锅炉房',
    description: '整体锅炉房模型素材：工业厂房，平屋顶（宽/长/层高/层数/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 800,
    position: [56, 40, 66],
    target: [0, 9, 0],
  },
  environment: {
    background: {
      type: 'gradient',
      stops: [[0, '#c8d0e4'], [0.42, '#c6cde1'], [0.72, '#b9c2da'], [1, '#a4afcc']],
    },
    lights: {
      hemisphere: { sky: '#ffffff', ground: '#9d968b', intensity: 1.15 },
      directional: [
        {
          name: '主光', color: '#ffffff', intensity: 1.15,
          position: [28, 46, 42], target: [0, 2, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 42, near: 1, far: 160, bias: -0.0005, normalBias: 0.03, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [60, 24, 20] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'boiler',
      type: 'boilerHouse',
      name: '锅炉房',
      params: {
        width: 36,             // 宽度（X）
        depth: 24,             // 长度（Z）
        floorHeight: 5,        // 层高（默认 5，最大 15）
        floors: 4,             // 层数（总高 = 层高 × 层数 = 20 m）
        wallColor: '#e6e8ea',  // 墙面颜色
        accentColor: '#2c5fa5',// 饰带颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '锅炉房.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/锅炉房.json（锅炉房素材）');
