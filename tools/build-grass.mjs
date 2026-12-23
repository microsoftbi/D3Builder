// 生成绿地素材：node tools/build-grass.mjs  →  3DM/绿地.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '绿地',
    description: '独立绿地素材：草地台座（宽/长/厚/位置坐标/颜色）',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 600,
    position: [36, 32, 46],
    target: [0, 0, 0],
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
          position: [28, 42, 36], target: [0, 0, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 34, near: 1, far: 140, bias: -0.0004, normalBias: 0.02, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [40, 16, 14] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.2, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'grass',
      type: 'grassSlab',
      name: '绿地',
      params: {
        width: 30,           // 宽度（X）
        depth: 20,           // 长度（Z）
        thickness: 0.2,      // 厚度（Y）
        color: '#6f9e55',    // 绿地颜色（草地贴图基色）
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '绿地.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/绿地.json（绿地素材）');
