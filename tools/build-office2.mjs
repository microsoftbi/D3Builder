// 生成长条办公楼素材：node tools/build-office2.mjs  →  3DM/办公楼2.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '办公楼 2',
    description: '整体长条办公楼模型素材：首层内退玻璃柱廊 + 上层悬挑米黄墙板（玻璃窗/红色装饰板相间），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 800,
    position: [64, 32, 78],
    target: [0, 4.5, 0],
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
          position: [30, 46, 46], target: [0, 2, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 56, near: 1, far: 180, bias: -0.0005, normalBias: 0.03, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [70, 26, 20] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'office2',
      type: 'officeBlock',
      name: '办公楼 2',
      params: {
        width: 72,              // 宽度（X，长边）
        depth: 18,              // 长度（Z，进深）
        floorHeight: 4.2,       // 层高（m）
        floors: 2,              // 层数（2 层：首层柱廊 + 上部楼层）
        wallColor: '#e7d8a4',   // 墙板颜色（米黄）
        accentColor: '#b94a32', // 装饰板颜色（红色）
        glassColor: '#3f4e5c',  // 玻璃颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '办公楼2.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/办公楼2.json（长条办公楼素材）');
