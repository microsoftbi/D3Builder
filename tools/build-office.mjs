// 生成办公楼素材：node tools/build-office.mjs  →  3DM/办公楼.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const spec = {
  format: 'd3play.scene',
  version: 2,
  meta: {
    name: '办公楼',
    description: '整体办公楼模型素材：白色壁柱 + 米黄砖墙板 + 竖向大窗 + 转角玻璃塔（宽/长/层高/层数/位置坐标/颜色），不拆分内部结构',
    units: 'm',
    rotationUnit: 'deg',
  },
  camera: {
    fov: 26, near: 0.5, far: 800,
    position: [54, 36, 62],
    target: [0, 6, 0],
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
          position: [26, 46, 46], target: [0, 2, 0], castShadow: true,
          shadow: { mapSize: 2048, bounds: 46, near: 1, far: 160, bias: -0.0005, normalBias: 0.03, radius: 4 },
        },
        { name: '辅光', color: '#dfe6ff', intensity: 0.42, position: [64, 26, 20] },
      ],
    },
    ground: {
      type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2',
      haze: { color: '#b7c0d8', opacity: 0.58 },
    },
  },
  objects: [
    {
      id: 'office',
      type: 'officeBuilding',
      name: '办公楼',
      params: {
        width: 40,              // 宽度（X）
        depth: 26,              // 长度（Z）
        floorHeight: 4.5,       // 层高（m）
        floors: 2,              // 层数
        wallColor: '#f4f5f6',   // 墙面颜色（白色壁柱/檐口）
        accentColor: '#d9c9a8', // 面砖颜色（米黄砖墙板）
        glassColor: '#3f536b',  // 玻璃颜色（窗/玻璃塔）
      },
      transform: { position: [0, 0, 0], rotationY: 0 },
    },
  ],
};

mkdirSync(resolve(ROOT, '3DM'), { recursive: true });
writeFileSync(resolve(ROOT, '3DM', '办公楼.json'), JSON.stringify(spec, null, 2), 'utf8');
console.log('已生成 3DM/办公楼.json（办公楼素材）');
