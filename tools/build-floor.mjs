// 生成地板素材：node tools/build-floor.mjs  →  3DM/地板.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '地板',
    description: '独立地板台座素材：与厂房地面同款（宽/长/厚/位置坐标/颜色）',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 600,
    position: [32, 30, 42],
    target: [0, 0, 0.5],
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
          position: [26, 40, 34], target: [0, 0, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 34, near: 1, far: 140, bias: -0.0004, normalBias: 0.02, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [40, 16, 14] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'floor',
      type: 'floorSlab',
      name: '地板',
      params: {
        width: 22.2,        // 宽度（X）
        depth: 30.5,        // 长度（Z）
        thickness: 0.56,    // 厚度（Y）
        color: '#7c7568',   // 地板颜色（顶面斑驳贴图基色）
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '地板.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/地板.json（地板素材）');
