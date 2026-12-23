// 生成储煤穹顶素材：node tools/build-dome.mjs  →  3DM/储煤穹顶.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '储煤穹顶',
    description: '整体储煤穹顶模型素材：白色半球穹顶（半径/穹顶高/底墙高/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 600,
    position: [56, 42, 70],
    target: [0, 12, 0],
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
          position: [20, 46, 50], target: [0, 8, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 40, near: 1, far: 160, bias: -0.0004, normalBias: 0.03, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [60, 28, 22] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'dome',
      type: 'coalDome',
      name: '储煤穹顶',
      params: {
        radius: 26,           // 平面半径
        domeHeight: 21.3,     // 穹顶高度
        baseHeight: 5.7,      // 底墙高度
        shellColor: '#f2f1ec',// 穹顶颜色
        baseColor: '#d9d7d1', // 底墙颜色
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '储煤穹顶.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/储煤穹顶.json（储煤穹顶素材）');
