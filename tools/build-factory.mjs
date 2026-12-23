// 生成厂房参数化素材：node tools/build-factory.mjs  →  data/factory.json
// 素材只保存“基本属性”（长/宽/高/位置坐标/颜色等），详细模型由 app/kernel/models.js 按参数生成
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '厂房整体模型',
    description: '整体厂房模型素材：仅保存整体基本属性（长/宽/高/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 400,
    position: [31.5, 21.5, 23.5],
    target: [10.2, 3.1, -9.0],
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
          position: [2, 26, 30], target: [9, 0, -8], castShadow: true,
          shadow: { mapSize: 2048, bounds: 26, near: 1, far: 90, bias: -0.0004, normalBias: 0.02, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [34, 14, 12] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'model',
      type: 'factoryModel',
      name: '厂房整体模型',
      params: {
        width: 11.5,          // 宽度（X，面宽）
        depth: 20,            // 长度（Z，进深）
        height: 8.0,          // 高度（Y，檐高）
        roofOverhang: 0.42,   // 屋顶出挑
        roofThickness: 0.24,  // 屋顶厚度
        wallColor: '#f3f2ef', // 墙体颜色
        roofColor: '#f1efe9', // 屋顶颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '厂房.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/厂房.json（整体模型素材）');
