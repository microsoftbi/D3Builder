// 生成干煤棚素材：node tools/build-coal-shed.mjs  →  3DM/干煤棚.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '干煤棚',
    description: '整体干煤棚模型素材：长条半圆拱煤棚（跨度/长度/拱高/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 800,
    position: [72, 52, 88],
    target: [0, 5, 0],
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
          position: [26, 48, 40], target: [0, 0, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 62, near: 1, far: 180, bias: -0.0005, normalBias: 0.03, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [70, 26, 30] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'shed',
      type: 'coalShed',
      name: '干煤棚',
      params: {
        width: 30,            // 跨度（X）
        length: 80,           // 长度（Z）
        height: 12,           // 拱高（Y）
        shellColor: '#eceef0',// 棚面颜色
        ribColor: '#2c5fa5',  // 拱肋颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '干煤棚.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/干煤棚.json（干煤棚素材）');
