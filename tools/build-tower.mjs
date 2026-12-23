// 生成冷却塔整体模型素材：node tools/build-tower.mjs  →  3DM/冷却塔.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '冷却塔',
    description: '整体冷却塔模型素材：双曲线自然通风冷却塔（长/宽/高/半径/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 600,
    position: [92, 62, 112],
    target: [0, 24, 0],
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
          position: [30, 90, 120], target: [0, 10, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 70, near: 1, far: 320, bias: -0.0006, normalBias: 0.05, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [120, 50, 40] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 600, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'tower',
      type: 'coolingTower',
      name: '双曲线冷却塔',
      params: {
        height: 55,           // 总高（Y）
        baseRadius: 22,       // 塔筒底部半径
        throatRadius: 11,     // 喉部半径
        topRadius: 14.5,      // 顶部半径
        shellColor: '#d8cdbc',// 塔筒颜色
        rimColor: '#8f5a49',  // 顶部环梁颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '冷却塔.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/冷却塔.json（整体模型素材）');
