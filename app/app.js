// 渲染进程：素材库（3DM）+ 建模场景 + 3D 视口 + 基本属性面板
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildFactoryModel, buildCoolingTower, buildFloorSlab, buildCoalDome, buildGrassSlab, buildCoalShed, buildBoilerHouse, buildOfficeBuilding, buildOfficeBlock, buildChimney, buildAbsorberTower, buildFlueGasUnit, buildMainPowerHouse, buildConveyorGallery, buildTransferStation, buildSubstation, buildHeatingStation, buildPipeRack, buildAirCooledIsland, buildAshSilo, buildWaterTreatment, buildFireWaterPool, buildOilTankArea, buildAmmoniaArea, buildPerimeterWall, buildGateHouse, buildRoadSlab, buildWeighBridge, buildCoalTruck, buildWorkshop, buildTreeRow, buildTurbineHall } from './kernel/models.js';
import { setupEnvironment, applyTransform, disposeObject, DEG } from './kernel/build.js';
import { preloadPlantModels } from './kernel/plantModels.js';

const $ = (s) => document.querySelector(s);
const viewport = $('#viewport');
const propsEl = $('#props');
const treeEl = $('#tree');
const libEl = $('#libList');
let libQuery = '';

/* ============================================================
 * 整体模型的“基本属性”字段定义（唯一支持的对象类型）
 * ============================================================ */
const FACTORY_DIMS = [
  { key: 'width', label: '宽度 X · 面宽', short: '面宽', min: 8, max: 600, step: 0.1 },
  { key: 'depth', label: '长度 Z · 进深', short: '进深', min: 8, max: 600, step: 0.1 },
  { key: 'height', label: '高度 Y · 檐高', short: '檐高', min: 5, max: 30, step: 0.1 },
  { key: 'roofOverhang', label: '屋顶出挑 (m)', short: '出挑', min: 0, max: 2, step: 0.02 },
  { key: 'roofThickness', label: '屋顶厚度 (m)', short: '屋顶厚', min: 0.08, max: 1, step: 0.02 },
];
const FACTORY_COLORS = [
  { key: 'wallColor', label: '墙体颜色' },
  { key: 'roofColor', label: '屋顶颜色' },
];
const TOWER_DIMS = [
  { key: 'height', label: '高度 Y (m)', short: '高', min: 10, max: 300, step: 0.5 },
  { key: 'baseRadius', label: '底部半径 (m)', short: '底半径', min: 4, max: 300, step: 0.5 },
  { key: 'throatRadius', label: '喉部半径 (m)', short: '喉部半径', min: 2, max: 300, step: 0.5 },
  { key: 'topRadius', label: '顶部半径 (m)', short: '顶半径', min: 3, max: 300, step: 0.5 },
];
const TOWER_COLORS = [
  { key: 'shellColor', label: '塔筒颜色' },
  { key: 'rimColor', label: '顶部环梁颜色' },
];

// 支持的整体模型类型
const MODEL_TYPES = {
  perimeterWall: {
    label: '围墙',
    typeName: '围墙',
    build: (params) => buildPerimeterWall(params),
    dims: [
      { key: 'length', label: '长度 X (m)', short: '长', min: 3, max: 600, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 1, max: 10, step: 0.1 },
      { key: 'thickness', label: '厚度 (m)', short: '厚', min: 0.1, max: 2, step: 0.05 },
    ],
    colors: [
      { key: 'wallColor', label: '墙体颜色' },
      { key: 'capColor', label: '压顶颜色' },
    ],
    note: '整体围墙模型：墙身、柱墩、基础与压顶按长度、高度、厚度一次性重建，可沿厂区边界多段拼接。',
  },
  gateHouse: {
    label: '厂区大门',
    typeName: '厂区大门',
    build: (params) => buildGateHouse(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 6, max: 80, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 4, max: 40, step: 0.5 },
      { key: 'height', label: '门卫室高 Y (m)', short: '卫室高', min: 2.5, max: 12, step: 0.1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面/门柱颜色' },
      { key: 'accentColor', label: '饰带/门楣颜色' },
    ],
    note: '整体厂区大门模型：门柱、门楣、栅栏门、门卫室与道闸按参数一次性重建。',
  },
  roadSlab: {
    label: '厂区道路',
    typeName: '厂区道路',
    build: (params) => buildRoadSlab(params),
    dims: [
      { key: 'width', label: '宽度 X · 路长 (m)', short: '路长', min: 5, max: 600, step: 1 },
      { key: 'depth', label: '长度 Z · 路宽 (m)', short: '路宽', min: 3, max: 100, step: 0.5 },
      { key: 'thickness', label: '厚度 Y (m)', short: '厚', min: 0.05, max: 2, step: 0.01 },
    ],
    colors: [
      { key: 'color', label: '路面颜色' },
      { key: 'lineColor', label: '标线颜色' },
    ],
    note: '独立道路素材：沥青路面带两侧边线与中心虚线，顶面位于 y = 0。',
  },
  weighBridge: {
    label: '地磅房',
    typeName: '地磅房',
    build: (params) => buildWeighBridge(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 8, max: 60, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 6, max: 40, step: 0.5 },
      { key: 'height', label: '值守室高 Y (m)', short: '室高', min: 2.5, max: 10, step: 0.1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带/道闸颜色' },
    ],
    note: '整体地磅房模型：地磅台（含引坡）、值守室与道闸按参数一次性重建。',
  },
  coalTruck: {
    label: '运煤卡车',
    typeName: '运煤卡车',
    build: (params) => buildCoalTruck(params),
    dims: [
      { key: 'length', label: '车长 X (m)', short: '长', min: 4, max: 20, step: 0.2 },
      { key: 'width', label: '车宽 Z (m)', short: '宽', min: 1.8, max: 5, step: 0.1 },
      { key: 'height', label: '车高 Y (m)', short: '高', min: 2, max: 8, step: 0.1 },
    ],
    colors: [
      { key: 'cabColor', label: '车头颜色' },
      { key: 'bodyColor', label: '煤箱颜色' },
    ],
    note: '低模运煤卡车：车头朝向 +X，车轮落地 y = 0，含驾驶室、自卸煤箱与载煤。',
  },
  workshop: {
    label: '检修车间',
    typeName: '检修车间',
    build: (params) => buildWorkshop(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 8, max: 200, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 6, max: 120, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 4, max: 30, step: 0.5 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体检修车间模型：金属板立面、蓝色檐口饰带、平屋面与双卷帘门按参数一次性重建。',
  },
  treeRow: {
    label: '绿化树木',
    typeName: '绿化树木',
    build: (params) => buildTreeRow(params),
    dims: [
      { key: 'length', label: '排列长度 X (m)', short: '长', min: 3, max: 200, step: 0.5 },
      { key: 'count', label: '树木数量', short: '数量', min: 1, max: 30, step: 1 },
      { key: 'height', label: '树高 Y (m)', short: '树高', min: 2, max: 20, step: 0.2 },
      { key: 'crownRadius', label: '冠幅半径 (m)', short: '冠幅', min: 0.5, max: 6, step: 0.1 },
    ],
    colors: [
      { key: 'leafColor', label: '树叶颜色' },
      { key: 'trunkColor', label: '树干颜色' },
    ],
    note: '整体绿化树木模型：一排乔木（树干 + 球冠）与绿化带底条按长度、数量、树高、冠幅一次性重建。',
  },
  airCooledIsland: {
    label: '空冷岛',
    typeName: '空冷岛',
    build: (params) => buildAirCooledIsland(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 300, step: 1 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 150, step: 1 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 4, max: 60, step: 0.5 },
    ],
    colors: [
      { key: 'bodyColor', label: '管束墙颜色' },
      { key: 'accentColor', label: '饰带/楼梯颜色' },
    ],
    note: '整体空冷岛模型：钢结构平台、板下轴流风机群、两侧换热管束墙、检修通道与楼梯塔按参数一次性重建。',
  },
  ashSilo: {
    label: '灰库',
    typeName: '灰库',
    build: (params) => buildAshSilo(params),
    dims: [
      { key: 'diameter', label: '直径 (m)', short: '直径', min: 3, max: 30, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 6, max: 80, step: 0.5 },
    ],
    colors: [
      { key: 'bodyColor', label: '筒仓颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体灰库模型：锥底圆形筒仓、支腿、顶盖、环向饰带与爬梯按参数一次性重建。',
  },
  waterTreatment: {
    label: '化学水处理车间',
    typeName: '化学水处理车间',
    build: (params) => buildWaterTreatment(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 200, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 120, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 5, max: 50, step: 0.5 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带/管道颜色' },
    ],
    note: '整体化学水处理车间模型：主车间、室外立式储罐群与管道集管按参数一次性重建。',
  },
  fireWaterPool: {
    label: '消防水池',
    typeName: '消防水池',
    build: (params) => buildFireWaterPool(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 8, max: 200, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 6, max: 150, step: 0.5 },
      { key: 'wallHeight', label: '池壁高度 (m)', short: '池深', min: 0.5, max: 8, step: 0.1 },
    ],
    colors: [
      { key: 'wallColor', label: '池体颜色' },
      { key: 'waterColor', label: '水面颜色' },
    ],
    note: '整体消防水池模型：矩形混凝土水池（含水面）、池边消防泵房按参数一次性重建。',
  },
  oilTankArea: {
    label: '点火油罐区',
    typeName: '点火油罐区',
    build: (params) => buildOilTankArea(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 150, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 100, step: 0.5 },
      { key: 'tankDiameter', label: '油罐直径 (m)', short: '罐径', min: 2, max: 20, step: 0.5 },
      { key: 'tankHeight', label: '油罐高度 (m)', short: '罐高', min: 2, max: 30, step: 0.5 },
      { key: 'tanks', label: '油罐数量', short: '数量', min: 1, max: 6, step: 1 },
    ],
    colors: [
      { key: 'tankColor', label: '油罐颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体点火油罐区模型：防火堤围堰 + 立式储油罐阵列（数量、罐径、罐高可调）按参数一次性重建。',
  },
  ammoniaArea: {
    label: '氨区',
    typeName: '氨区',
    build: (params) => buildAmmoniaArea(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 8, max: 150, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 6, max: 100, step: 0.5 },
      { key: 'tankDiameter', label: '罐体直径 (m)', short: '罐径', min: 2, max: 16, step: 0.5 },
      { key: 'tankHeight', label: '罐体高度 (m)', short: '罐高', min: 2, max: 30, step: 0.5 },
    ],
    colors: [
      { key: 'bodyColor', label: '罐体颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体氨区模型：防火堤内立式氨罐、卧式储罐与气化小间按参数一次性重建。',
  },
  chimney: {
    label: '烟囱',
    typeName: '套筒烟囱',
    build: (params) => buildChimney(params),
    dims: [
      { key: 'height', label: '高度 Y (m)', short: '高', min: 20, max: 600, step: 1 },
      { key: 'baseRadius', label: '底部半径 (m)', short: '底半径', min: 2, max: 60, step: 0.2 },
      { key: 'topRadius', label: '顶部半径 (m)', short: '顶半径', min: 1, max: 30, step: 0.1 },
    ],
    colors: [
      { key: 'shellColor', label: '筒身颜色' },
      { key: 'bandColor', label: '航标条带颜色' },
    ],
    note: '整体烟囱模型：锥形筒身、红白航标条带（8 段）、顶部内衬与航标灯按参数一次性重建。',
  },
  absorberTower: {
    label: '脱硫吸收塔',
    typeName: '脱硫吸收塔',
    build: (params) => buildAbsorberTower(params),
    dims: [
      { key: 'diameter', label: '直径 (m)', short: '直径', min: 4, max: 60, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 10, max: 120, step: 0.5 },
    ],
    colors: [
      { key: 'bodyColor', label: '塔身颜色' },
      { key: 'accentColor', label: '环梁/烟道颜色' },
    ],
    note: '整体脱硫吸收塔模型：圆柱塔身、顶部环梁、检修平台环与爬梯按参数一次性重建。',
  },
  flueGasUnit: {
    label: '烟气净化区',
    typeName: '烟气净化区',
    build: (params) => buildFlueGasUnit(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 200, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 120, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 6, max: 60, step: 0.5 },
    ],
    colors: [
      { key: 'bodyColor', label: '本体颜色' },
      { key: 'accentColor', label: '饰带/烟道颜色' },
    ],
    note: '整体烟气净化区模型：除尘器本体、顶部出口烟道、进口烟道与引风机房按参数一次性重建。',
  },
  mainPowerHouse: {
    label: '主厂房',
    typeName: '主厂房',
    build: (params) => buildMainPowerHouse(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 15, max: 300, step: 1 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 10, max: 200, step: 1 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 12, max: 200, step: 1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体主厂房模型：前低汽机房 + 后高锅炉房双体量，金属板立面、蓝色檐口饰带、平屋面与正面卷帘门按参数一次性重建。',
  },
  conveyorGallery: {
    label: '输煤栈桥',
    typeName: '输煤栈桥',
    build: (params) => buildConveyorGallery(params),
    dims: [
      { key: 'length', label: '水平长度 X (m)', short: '长', min: 10, max: 500, step: 1 },
      { key: 'riseHeight', label: '落差高度 Y (m)', short: '落差', min: 0, max: 120, step: 0.5 },
      { key: 'galleryWidth', label: '廊道宽度 (m)', short: '宽', min: 2, max: 12, step: 0.2 },
    ],
    colors: [
      { key: 'bodyColor', label: '廊道颜色' },
      { key: 'accentColor', label: '顶棚/端部颜色' },
    ],
    note: '整体输煤栈桥模型：斜向封闭廊道、端部转运头与支架排架按参数一次性重建（低端在 -X，高端在 +X）。',
  },
  transferStation: {
    label: '转运站',
    typeName: '转运站',
    build: (params) => buildTransferStation(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 4, max: 60, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 4, max: 60, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 6, max: 80, step: 0.5 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    note: '整体转运站模型：方形塔楼、金属板立面、蓝色饰带、平屋面与转角钢梯塔按参数一次性重建。',
  },
  substation: {
    label: '升压站',
    typeName: '升压站',
    build: (params) => buildSubstation(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 15, max: 200, step: 1 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 10, max: 150, step: 1 },
      { key: 'height', label: '构架高度 Y (m)', short: '构架高', min: 6, max: 40, step: 0.5 },
    ],
    colors: [
      { key: 'equipmentColor', label: '设备颜色' },
      { key: 'frameColor', label: '构架颜色' },
    ],
    note: '整体升压站模型：围墙场地、主变压器阵列（含套管/储油柜）、构架龙门与母线、控制楼按参数一次性重建。',
  },
  heatingStation: {
    label: '热网首站',
    typeName: '热网首站',
    build: (params) => buildHeatingStation(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 200, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 120, step: 0.5 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 6, max: 60, step: 0.5 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带/管道颜色' },
    ],
    note: '整体热网首站模型：首站车间、室外缓冲罐、出口集箱供回水管道按参数一次性重建。',
  },
  pipeRack: {
    label: '蒸汽管廊',
    typeName: '蒸汽管廊',
    build: (params) => buildPipeRack(params),
    dims: [
      { key: 'length', label: '长度 X (m)', short: '长', min: 5, max: 500, step: 1 },
      { key: 'height', label: '管廊高度 Y (m)', short: '高', min: 2, max: 30, step: 0.2 },
      { key: 'rackWidth', label: '管廊宽度 Z (m)', short: '宽', min: 1.5, max: 12, step: 0.1 },
    ],
    colors: [
      { key: 'pipeColor', label: '主管颜色' },
      { key: 'accentColor', label: '蒸汽管颜色' },
    ],
    note: '整体蒸汽管廊模型：立柱排架、纵横梁与三根管道（主管/蒸汽管/水管）按参数一次性重建。',
  },
  factoryModel: {
    label: '整体模型',
    typeName: '厂房整体模型',
    build: (params) => buildFactoryModel(params),
    dims: FACTORY_DIMS,
    colors: FACTORY_COLORS,
    note: '对整体模型进行属性编辑：修改长、宽、高、屋顶参数或颜色后，台座、厂房大门与设备机组按整体参数一次性重建，不做拆分编辑。',
  },
  grassSlab: {
    label: '绿地',
    typeName: '绿地',
    build: (params) => buildGrassSlab(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 2, max: 600, step: 0.1 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 2, max: 600, step: 0.1 },
      { key: 'thickness', label: '厚度 Y (m)', short: '厚', min: 0.05, max: 5, step: 0.02 },
    ],
    colors: [
      { key: 'color', label: '绿地颜色' },
    ],
    note: '独立绿地素材：修改宽、长、厚或颜色后，顶面草地斑驳贴图与侧面色阶按参数整体重建。',
  },
  floorSlab: {
    label: '地板',
    typeName: '地板台座',
    build: (params) => buildFloorSlab(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 2, max: 600, step: 0.1 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 2, max: 600, step: 0.1 },
      { key: 'thickness', label: '厚度 Y (m)', short: '厚', min: 0.1, max: 5, step: 0.02 },
    ],
    colors: [
      { key: 'color', label: '地板颜色' },
    ],
    note: '独立地板台座素材（与厂房地面同款）：修改宽、长、厚或颜色后，顶面斑驳贴图与侧面色阶按参数整体重建。',
  },
  officeBlock: {
    label: '办公楼 2',
    typeName: '长条办公楼',
    build: (params) => buildOfficeBlock(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 12, max: 600, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 600, step: 0.5 },
      { key: 'floorHeight', label: '层高 (m)', short: '层高', min: 3, max: 15, step: 0.5 },
      { key: 'floors', label: '层数', short: '层数', min: 2, max: 10, step: 1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙板颜色' },
      { key: 'accentColor', label: '装饰板颜色' },
      { key: 'glassColor', label: '玻璃颜色' },
    ],
    note: '整体长条办公楼模型：首层内退玻璃柱廊 + 上层悬挑，米黄横墙板立面、玻璃窗与红色装饰板相间，顶部深色压顶平屋面。总高度 = 层高 × 层数。',
  },
  officeBuilding: {
    label: '办公楼',
    typeName: '办公楼',
    build: (params) => buildOfficeBuilding(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 10, max: 600, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 10, max: 600, step: 0.5 },
      { key: 'floorHeight', label: '层高 (m)', short: '层高', min: 3, max: 15, step: 0.5 },
      { key: 'floors', label: '层数', short: '层数', min: 1, max: 20, step: 1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '面砖颜色' },
      { key: 'glassColor', label: '玻璃颜色' },
    ],
    note: '整体办公楼模型：总高度 = 层高 × 层数。白色壁柱与米黄砖墙板立面、顶部通长高窗带、转角玻璃塔、檐口与入口雨棚按整体参数一次性重建。',
  },
  boilerHouse: {
    label: '锅炉房',
    typeName: '锅炉房',
    build: (params) => buildBoilerHouse(params),
    dims: [
      { key: 'width', label: '宽度 X (m)', short: '宽', min: 8, max: 600, step: 0.5 },
      { key: 'depth', label: '长度 Z (m)', short: '长', min: 8, max: 600, step: 0.5 },
      { key: 'floorHeight', label: '层高 (m)', short: '层高', min: 2, max: 15, step: 0.5 },
      { key: 'floors', label: '层数', short: '层数', min: 1, max: 20, step: 1 },
    ],
    colors: [
      { key: 'wallColor', label: '墙面颜色' },
      { key: 'accentColor', label: '饰带颜色' },
    ],
    cutaway: true,
    note: '整体锅炉房模型：总高度 = 层高 × 层数（层高默认 5，最大 15）。修改宽、长、层高、层数或颜色后，带窗带的金属板立面、蓝色檐口饰带、平屋顶与卷帘门按整体参数一次性重建；支持剖视查看内部锅炉本体、汽包、省煤器与空预器等设备。',
  },
  coalShed: {
    label: '干煤棚',
    typeName: '干煤棚',
    build: (params) => buildCoalShed(params),
    dims: [
      { key: 'width', label: '跨度 X (m)', short: '跨度', min: 6, max: 600, step: 0.5 },
      { key: 'length', label: '长度 Z (m)', short: '长度', min: 6, max: 600, step: 0.5 },
      { key: 'height', label: '拱高 Y (m)', short: '拱高', min: 2, max: 200, step: 0.2 },
    ],
    colors: [
      { key: 'shellColor', label: '棚面颜色' },
      { key: 'ribColor', label: '拱肋颜色' },
    ],
    note: '整体干煤棚模型：修改跨度、长度、拱高或颜色后，半椭圆筒拱屋面、拱肋、山墙端门与裙脚按整体参数一次性重建。',
  },
  coalDome: {
    label: '储煤穹顶',
    typeName: '储煤穹顶',
    build: (params) => buildCoalDome(params),
    dims: [
      { key: 'radius', label: '平面半径 (m)', short: '半径', min: 5, max: 300, step: 0.5 },
      { key: 'domeHeight', label: '穹顶高度 (m)', short: '穹顶高', min: 2, max: 200, step: 0.5 },
      { key: 'baseHeight', label: '底墙高度 (m)', short: '底墙高', min: 1, max: 60, step: 0.2 },
    ],
    colors: [
      { key: 'shellColor', label: '穹顶颜色' },
      { key: 'baseColor', label: '底墙颜色' },
    ],
    note: '整体储煤穹顶模型：修改平面半径、穹顶高度、底墙高度或颜色后，半球穹顶、底墙、环梁、顶部通风帽与通风器按整体参数一次性重建。',
  },
  coolingTower: {
    label: '冷却塔',
    typeName: '双曲线冷却塔',
    build: (params) => buildCoolingTower(params),
    dims: TOWER_DIMS,
    colors: TOWER_COLORS,
    note: '对整体冷却塔模型进行属性编辑：修改高度、底部/喉部/顶部半径或颜色后，塔筒、环梁、进风斜柱与集水池按整体参数一次性重建。',
  },
  turbineHall: {
    label: '汽轮机房',
    typeName: '汽轮机房',
    build: (params) => buildTurbineHall(params),
    dims: [
      { key: 'width', label: '长度 X (m)', short: '长', min: 97, max: 581, step: 1, auto: true },
      { key: 'depth', label: '宽度 Z (m)', short: '宽', min: 10, max: 300, step: 1 },
      { key: 'height', label: '高度 Y (m)', short: '高', min: 10, max: 200, step: 1 },
    ],
    counts: [
      { key: 'turbineCount', label: '汽轮机组数量 (台)', short: '机组', min: 1, max: 6, step: 1, integer: true },
    ],
    colors: [],
    cutaway: true,
    note: '高精度汽轮机房模型：外维护结构（墙面板、屋面、玻璃幕墙）＋内部钢屋架、汽轮发电机组与双梁桥式起重机；可设置汽轮机组数量，机房长度会按 96.8 m/台 自动调整，并支持剖视查看内部设备。',
  },
};

function modelDef(type) {
  return MODEL_TYPES[type] || MODEL_TYPES.factoryModel;
}

function buildModel(type, params) {
  return modelDef(type).build(params);
}

// 把素材参数钳制到该类型允许的范围内（长/宽类尺寸上限 600 m）
function clampParams(type, params) {
  const tdef = modelDef(type);
  const out = { ...params };
  for (const d of [...tdef.dims, ...(tdef.counts || [])]) {
    if (out[d.key] == null) continue;
    const v = Number(out[d.key]);
    if (Number.isFinite(v)) {
      const clamped = Math.min(d.max, Math.max(d.min, v));
      out[d.key] = d.integer ? Math.round(clamped) : clamped;
    }
  }
  if (type === 'turbineHall') {
    const n = Math.min(6, Math.max(1, Math.round(Number(out.turbineCount ?? 2))));
    out.turbineCount = n;
    out.width = Math.round(96.8 * n * 10) / 10;
  }
  return out;
}

const clone = (v) => JSON.parse(JSON.stringify(v));

const DEFAULT_CAMERA = {
  fov: 26, near: 0.5, far: 400,
  position: [31.5, 21.5, 23.5], target: [10.2, 3.1, -9.0],
};
const DEFAULT_ENV = {
  background: { type: 'gradient', stops: [[0, '#c8d0e4'], [0.42, '#c6cde1'], [0.72, '#b9c2da'], [1, '#a4afcc']] },
  lights: {
    hemisphere: { sky: '#ffffff', ground: '#9d968b', intensity: 1.15 },
    directional: [
      { color: '#ffffff', intensity: 1.15, position: [2, 26, 30], target: [9, 0, -8], castShadow: true,
        shadow: { mapSize: 2048, bounds: 26, near: 1, far: 90, bias: -0.0004, normalBias: 0.02, radius: 4 } },
      { color: '#dfe6ff', intensity: 0.42, position: [34, 14, 12] },
    ],
  },
  ground: { type: 'mirror', y: -0.56, size: 320, color: '#aeb9d2', haze: { color: '#b7c0d8', opacity: 0.58 } },
};

/* ============================================================
 * 基础场景：渲染器 / 相机 / 控制器
 * ============================================================ */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sceneRoot = new THREE.Group();    // 建模场景中的实例
scene.add(sceneRoot);

const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 400);
camera.position.set(31.5, 21.5, 23.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(10.2, 3.1, -9.0);
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 1.6; // 最近距离：较原 5 再放大三倍以上，可贴近查看细节
controls.maxDistance = 600; // 最远距离：较原 300 再拉远一倍
controls.update();

/* ============================================================
 * 状态
 * ============================================================ */
let library = [];          // 素材库：3DM 目录下所有模型 [{ file, name, spec }]
let libDir = '';
let sceneSpec = null;      // 建模场景：{ format, version:3, meta, camera, environment, instances: [] }
let filePath = null;
let dirty = false;
let selectedInstanceId = null;
let boxHelper = null;
let baseFov = 26;
let envNodes = [];
const instances = new Map(); // instanceId -> { def, object }
let posInputs = [];        // 属性面板中位置 X/Y/Z 输入框，供拖拽时同步

/* ============================================================
 * 通用小工具
 * ============================================================ */
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function section(title, tag) {
  const s = el('div', 'prop-section');
  const h = el('div', 'prop-section-title');
  h.appendChild(el('span', '', title));
  if (tag) h.appendChild(el('span', 'tag', tag));
  s.appendChild(h);
  return s;
}

function field(labelText, controlEl) {
  const f = el('div', 'field');
  f.appendChild(el('label', '', labelText));
  if (Array.isArray(controlEl)) {
    const c = el('div', 'control');
    controlEl.forEach((x) => c.appendChild(x));
    f.appendChild(c);
  } else {
    controlEl.classList.add('control');
    f.appendChild(controlEl);
  }
  return f;
}

function numInput(value, onChange, { step = 0.01, min, max } = {}) {
  const input = el('input');
  input.type = 'number';
  input.step = step;
  if (min != null) input.min = min;
  if (max != null) input.max = max;
  const fmt = (v) => String(Math.round(v * 1000) / 1000);
  let lastCommitted = Number.isFinite(value) ? value : 0;
  input.value = fmt(lastCommitted);
  // 输入过程中不校验、不应用；焦点离开（blur）后再校验并提交
  const commit = () => {
    const raw = input.value.trim();
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) {
      // 非法输入：恢复为上一次有效值
      input.value = fmt(lastCommitted);
      return;
    }
    let next = parsed;
    if (min != null && next < min) next = min;
    if (max != null && next > max) next = max;
    input.value = fmt(next);
    if (next !== lastCommitted) {
      lastCommitted = next;
      onChange(next);
    }
  };
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });
  return input;
}

function vecField(labelText, arr, onChange, step = 0.05) {
  const wrap = el('div', 'vec-row');
  wrap.style.flex = '1';
  ['X', 'Y', 'Z'].forEach((axis, i) => {
    const cell = el('div', 'vec-cell');
    cell.dataset.axis = axis;
    const input = numInput(arr[i] ?? 0, (v) => {
      const next = [...arr];
      next[i] = v;
      onChange(next);
    }, { step });
    cell.appendChild(input);
    wrap.appendChild(cell);
  });
  const ctrl = el('div', 'control');
  ctrl.appendChild(wrap);
  return field(labelText, ctrl);
}

function textInput(value, onChange, placeholder = '') {
  const input = el('input');
  input.type = 'text';
  input.value = value ?? '';
  input.placeholder = placeholder;
  input.addEventListener('input', () => onChange(input.value));
  return input;
}

function colorField(labelText, value, onChange) {
  const apply = (v) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return;
    colorInput.value = v;
    hexText.value = v;
    onChange(v);
  };
  const colorInput = el('input');
  colorInput.type = 'color';
  colorInput.value = value || '#ffffff';
  const hexText = el('input');
  hexText.type = 'text';
  hexText.value = value || '#ffffff';
  colorInput.addEventListener('input', () => apply(colorInput.value));
  hexText.addEventListener('input', () => apply(hexText.value.trim()));
  return field(labelText, [colorInput, hexText]);
}

function placeholderEl(title, desc) {
  const wrap = el('div', 'placeholder');
  wrap.innerHTML = `<div class="placeholder-icon">☰</div><p>${title}<br/>${desc || ''}</p>`;
  return wrap;
}

/* ============================================================
 * 状态栏 / 标题 / 提示
 * ============================================================ */
function setStatus(msg) { $('#status').textContent = msg; }

// 界面顶部浮动提示（保存成功等操作反馈）
let toastTimer = null;
function showToast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = el('div', 'toast');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth; // 重启过渡动画
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

function setDirty(v) {
  dirty = v;
  window.desktop?.setDirty?.(dirty);
  document.title = `${dirty ? '● ' : ''}D3Builder · 3D 属性编辑器`;
  updateCrumbs();
  if (dirty) setStatus('有未保存的修改');
}

function updateCrumbs() {
  const name = sceneSpec?.meta?.name || '建模场景';
  const short = filePath ? filePath.split('/').slice(-2).join('/') : '新场景';
  $('#crumbs').textContent = `${name} · ${short}${dirty ? ' *' : ''}`;
}

function updateStats() {
  const parts = [`素材 ${library.length}`, `场景对象 ${sceneSpec?.instances?.length ?? 0}`];
  if (selectedInstanceId) {
    const ent = instances.get(selectedInstanceId);
    if (ent) {
      parts.push(`选中：${modelDef(ent.def.type).typeName}`);
    }
  }
  $('#stats').textContent = parts.join(' · ');
}

function markDirty() {
  setDirty(true);
  updateStats();
}

function updateHud() {
  const hud = $('#hudSelection');
  if (selectedInstanceId && instances.has(selectedInstanceId)) {
    const def = instances.get(selectedInstanceId).def;
    hud.textContent = `已选中：${def.name}`;
    $('#propType').textContent = modelDef(def.type).label;
  } else {
    hud.textContent = '未选中对象';
    $('#propType').textContent = '';
  }
}

function updateEmpty() {
  const box = $('#vpEmpty');
  if (instances.size === 0) {
    box.classList.remove('hidden');
    if (library.length === 0) {
      $('#vpEmptyTitle').textContent = '3DM 素材库为空';
      $('#vpEmptyDesc').textContent = '未在应用的 3DM 目录中找到模型素材，请放入模型 JSON 后点击工具栏“重读素材库”';
    } else {
      $('#vpEmptyTitle').textContent = '建模场景为空';
      $('#vpEmptyDesc').textContent = '在左侧素材库点击“+ 加入”，把模型素材加入建模场景';
    }
  } else {
    box.classList.add('hidden');
  }
}

/* ============================================================
 * 环境（背景 / 灯光 / 镜面地坪）
 * ============================================================ */
function clearEnv() {
  envNodes.forEach((n) => scene.remove(n));
  envNodes = [];
}

function buildEnv() {
  clearEnv();
  const before = new Set(scene.children);
  setupEnvironment(sceneSpec, scene);
  envNodes = scene.children.filter((c) => !before.has(c));
}

/* ============================================================
 * 素材库（3DM）
 * ============================================================ */
function assetObject(asset) {
  const list = asset?.spec?.objects || [];
  return list.find((o) => MODEL_TYPES[o.type]) || list[0] || null;
}

function assetType(asset) {
  return assetObject(asset)?.type || 'factoryModel';
}

function assetSummary(asset) {
  const obj = assetObject(asset);
  const def = modelDef(obj?.type);
  const p = obj?.params || {};
  return def.dims.slice(0, 3).map((d) => `${d.short} ${p[d.key] ?? '-'} m`).join(' × ');
}

function assetParams(asset) {
  const obj = assetObject(asset);
  return clone(obj?.params || {});
}

async function reloadLibrary(silent = false) {
  try {
    const res = await window.desktop.listLibrary();
    library = res.assets || [];
    libDir = res.dir || '';
  } catch (err) {
    library = [];
    setStatus(`读取素材库失败：${err.message}`);
  }
  renderLibrary();
  if (!silent) {
    updateEmpty();
    updateStats();
    setStatus(`已重读素材库：${library.length} 个模型（${libDir}）`);
  }
}

function renderLibrary() {
  libEl.innerHTML = '';
  const q = libQuery.trim().toLowerCase();
  const filtered = q
    ? library.filter((a) => String(a.name || '').toLowerCase().includes(q) || String(a.file || '').toLowerCase().includes(q))
    : library;
  $('#libCount').textContent = q ? `${filtered.length}/${library.length}` : String(library.length);
  if (library.length === 0) {
    libEl.appendChild(el('div', 'lib-empty', '3DM 目录中没有模型素材。'));
    return;
  }
  if (filtered.length === 0) {
    libEl.appendChild(el('div', 'lib-empty', `未找到名称包含「${libQuery.trim()}」的素材。`));
    return;
  }
  for (const asset of filtered) {
    const row = el('div', 'lib-row');
    row.dataset.file = asset.file;
    row.appendChild(el('span', 'lib-icon', '▣'));

    const info = el('div', 'lib-info');
    info.appendChild(el('div', 'lib-name', asset.name));
    info.appendChild(el('div', 'lib-meta', assetSummary(asset) || modelDef(assetType(asset)).typeName));
    row.appendChild(info);

    const actions = el('div', 'lib-actions');
    const viewBtn = el('button', 'mini-btn', '查看');
    viewBtn.title = '单独弹窗预览该素材的模型';
    viewBtn.addEventListener('click', () => window.desktop.openPreview(asset.file));
    const addBtn = el('button', 'mini-btn primary', '+ 加入');
    addBtn.title = '把该模型素材加入建模场景';
    addBtn.addEventListener('click', () => addAssetToScene(asset));
    actions.append(viewBtn, addBtn);
    row.appendChild(actions);

    libEl.appendChild(row);
  }
}

function enterScene(selectId = null) {
  renderLibrary();
  select(selectId);
  updateEmpty();
  updateStats();
}

/* ============================================================
 * 建模场景实例
 * ============================================================ */
let instanceSeq = 0;
function nextInstanceId() {
  instanceSeq += 1;
  return `inst-${Date.now().toString(36)}-${instanceSeq}`;
}

function appendInstance(def) {
  if (!def.type) def.type = 'factoryModel';
  const object = buildModel(def.type, def.params);
  object.userData.entityId = def.id;
  applyTransform(object, def.transform);
  sceneRoot.add(object);
  instances.set(def.id, { def, object });
}

const GROUND_SLAB_TYPES = new Set(['floorSlab', 'grassSlab', 'roadSlab']);

// 当前视野正中央位置：取相机注视点（OrbitControls target）在地面上的投影
function viewportCenterGroundPoint() {
  return { x: controls.target.x, z: controls.target.z };
}

// 若新加入的模型与已有模型重叠，则向右侧依次错开，避免直接堆叠
function avoidOverlapOnAdd(def) {
  const ent = instances.get(def.id);
  if (!ent || GROUND_SLAB_TYPES.has(def.type)) return;
  const others = [];
  for (const [id, other] of instances) {
    if (id === def.id || GROUND_SLAB_TYPES.has(other.def.type)) continue;
    others.push(new THREE.Box3().setFromObject(other.object));
  }
  if (others.length === 0) return;
  let box = new THREE.Box3().setFromObject(ent.object);
  const hitAny = () => others.some((b) => box.intersectsBox(b));
  if (!hitAny()) return;
  const size = box.getSize(new THREE.Vector3());
  const step = Math.max(4, size.x + 10);
  for (let i = 0; i < 60 && hitAny(); i++) {
    ent.def.transform.position[0] = Math.round((ent.def.transform.position[0] + step) * 1000) / 1000;
    applyTransform(ent.object, ent.def.transform);
    box = new THREE.Box3().setFromObject(ent.object);
  }
}

function addAssetToScene(asset) {
  const type = assetType(asset);
  const params = clampParams(type, assetParams(asset));
  const idx = sceneSpec.instances.length;
  const suffix = idx === 0 ? '' : ` ${idx + 1}`;
  // 默认放到当前视野的中间位置（地面 y=0 平面上）
  const center = viewportCenterGroundPoint();
  const def = {
    id: nextInstanceId(),
    type,
    asset: asset.file,
    name: `${asset.name || '模型'}${suffix}`,
    params,
    transform: {
      position: [Math.round(center.x * 100) / 100, 0, Math.round(center.z * 100) / 100],
      rotationY: 0,
    },
  };
  sceneSpec.instances.push(def);
  appendInstance(def);
  avoidOverlapOnAdd(def);
  select(def.id);
  renderLibrary();
  updateEmpty();
  if (sceneSpec.instances.length === 1) fitCameraToContent();
  markDirty();
  updateCrumbs();
  setStatus(`已将「${asset.name}」加入建模场景`);
}

function removeInstance(id) {
  const ent = instances.get(id);
  if (!ent) return;
  if (selectedInstanceId === id) {
    if (boxHelper) { scene.remove(boxHelper); boxHelper = null; }
    selectedInstanceId = null;
  }
  sceneRoot.remove(ent.object);
  disposeObject(ent.object);
  instances.delete(id);
  sceneSpec.instances = sceneSpec.instances.filter((it) => it.id !== id);
  renderSceneList();
  renderProps();
  updateHud();
  updateEmpty();
  markDirty();
  setStatus('已从建模场景移除对象');
}

function rebuildInstance(id) {
  const ent = instances.get(id);
  if (!ent) return;
  const old = ent.object;
  sceneRoot.remove(old);
  disposeObject(old);
  const fresh = buildModel(ent.def.type, ent.def.params);
  fresh.userData.entityId = id;
  applyTransform(fresh, ent.def.transform);
  sceneRoot.add(fresh);
  ent.object = fresh;
  refreshHelper();
}

const ICON_COPY = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><rect x="5.2" y="5.2" width="7.2" height="7.2" rx="1.2"/><path d="M3.8 10.6h-.4A1.2 1.2 0 0 1 2.2 9.4V3.6a1.2 1.2 0 0 1 1.2-1.2h5.8a1.2 1.2 0 0 1 1.2 1.2v.4"/></svg>';
const ICON_LOCK_CLOSED = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.4"/><path d="M5.4 7.2V5a2.6 2.6 0 0 1 5.2 0v2.2"/></svg>';
const ICON_LOCK_OPEN = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.4"/><path d="M5.4 7.2V5a2.6 2.6 0 0 1 4.9-1.2"/></svg>';

function duplicateInstance(id) {
  const ent = instances.get(id);
  if (!ent) return;
  const def = ent.def;
  const pos = def.transform?.position || [0, 0, 0];
  // 按模型当前实际宽度在其右侧留出 12 m 间隙，生成一个一模一样的新元素
  let sizeX = 10;
  try {
    const box = new THREE.Box3().setFromObject(ent.object);
    const size = box.getSize(new THREE.Vector3());
    if (Number.isFinite(size.x) && size.x > 0) sizeX = size.x;
  } catch {}
  const names = new Set(sceneSpec.instances.map((it) => it.name));
  const base = (def.name || '模型').replace(/\s*副本(?:\s*\d+)?$/, '');
  let candidate = `${base} 副本`;
  let n = 2;
  while (names.has(candidate)) { candidate = `${base} 副本 ${n}`; n += 1; }
  const step = Math.max(2, sizeX + 12);
  let offset = step;
  const occupied = (x, z) => sceneSpec.instances.some((it) => {
    const p = it.transform?.position || [0, 0, 0];
    return Math.abs((p[0] || 0) - x) < 0.5 && Math.abs((p[2] || 0) - z) < 0.5;
  });
  while (occupied((pos[0] || 0) + offset, pos[2] || 0)) offset += step;
  const nextDef = {
    id: nextInstanceId(),
    type: def.type,
    asset: def.asset,
    locked: false,
    name: candidate,
    params: clone(def.params || {}),
    transform: {
      position: [
        Math.round(((pos[0] || 0) + offset) * 1000) / 1000,
        pos[1] || 0,
        pos[2] || 0,
      ],
      rotationY: def.transform?.rotationY || 0,
    },
  };
  sceneSpec.instances.push(nextDef);
  appendInstance(nextDef);
  select(nextDef.id);
  updateEmpty();
  markDirty();
  updateCrumbs();
  setStatus(`已复制「${def.name}」为「${candidate}」`);
}

function toggleLock(id) {
  const ent = instances.get(id);
  if (!ent) return;
  ent.def.locked = !ent.def.locked;
  renderSceneList();
  if (selectedInstanceId === id) renderProps();
  markDirty();
  setStatus(ent.def.locked ? `已锁定「${ent.def.name}」：属性不可修改` : `已解除锁定「${ent.def.name}」：可以继续编辑属性`);
}

function renderSceneList() {
  treeEl.innerHTML = '';
  const list = sceneSpec?.instances || [];
  $('#objCount').textContent = String(list.length);
  if (list.length === 0) {
    treeEl.appendChild(el('div', 'lib-empty', '场景中暂无对象，请从左侧素材库加入模型。'));
    return;
  }
  for (const def of list) {
    const row = el('div', 'tree-row group-node entity-row' + (def.id === selectedInstanceId ? ' selected' : '') + (def.locked ? ' locked' : ''));
    row.dataset.id = def.id;
    row.appendChild(el('span', 'tree-glyph', '▣'));
    row.appendChild(el('span', 'tree-label', def.name || def.id));
    row.appendChild(el('span', 'entity-sub', def.asset ? def.asset.replace(/\.json$/i, '') : '内嵌'));
    const copy = el('button', 'inst-copy');
    copy.title = '复制元素（在旁边创建副本）';
    copy.innerHTML = ICON_COPY;
    copy.addEventListener('click', (e) => { e.stopPropagation(); duplicateInstance(def.id); });
    row.appendChild(copy);
    const lock = el('button', 'inst-lock' + (def.locked ? ' locked' : ''));
    lock.title = def.locked ? '解除锁定' : '锁定（锁定后属性不可修改）';
    lock.innerHTML = def.locked ? ICON_LOCK_CLOSED : ICON_LOCK_OPEN;
    lock.addEventListener('click', (e) => { e.stopPropagation(); toggleLock(def.id); });
    row.appendChild(lock);
    const del = el('button', 'inst-del', '×');
    del.title = '从建模场景移除';
    del.addEventListener('click', (e) => { e.stopPropagation(); removeInstance(def.id); });
    row.appendChild(del);
    row.addEventListener('click', () => select(def.id));
    treeEl.appendChild(row);
  }
}

/* ============================================================
 * 选择 / 高亮
 * ============================================================ */
function refreshHelper() {
  if (!boxHelper || !selectedInstanceId) return;
  const ent = instances.get(selectedInstanceId);
  if (!ent) return;
  boxHelper.setFromObject(ent.object);
}

function select(id) {
  selectedInstanceId = id && instances.has(id) ? id : null;
  if (boxHelper) { scene.remove(boxHelper); boxHelper = null; }
  if (selectedInstanceId) {
    const ent = instances.get(selectedInstanceId);
    boxHelper = new THREE.BoxHelper(ent.object, 0x1f8fff);
    boxHelper.material.depthTest = false;
    boxHelper.material.transparent = true;
    boxHelper.material.opacity = 0.95;
    boxHelper.renderOrder = 999;
    scene.add(boxHelper);
    refreshHelper();
    boxHelper.update();
  }
  renderSceneList();
  renderProps();
  updateHud();
  updateStats();
}

const raycaster = new THREE.Raycaster();
let pointerDown = null;   // { x, y, hitId, startPos, gPlane, vPlane, grabG, grabV }
let dragging = false;

// 屏幕坐标 → 命中的模型实例 id（无命中返回 null）
function pickInstance(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(sceneRoot.children, true);
  for (const h of hits) {
    if (h.object.userData.isEdge) continue;
    let cur = h.object;
    while (cur && !cur.userData.entityId) cur = cur.parent;
    if (cur) return cur.userData.entityId;
  }
  return null;
}

// 屏幕坐标 → 指定平面上的世界坐标交点
function pointerToPlane(clientX, clientY, plane) {
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const out = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, out) ? out : null;
}

const round2 = (v) => Math.round(v * 100) / 100;

function syncPosInputs(pos) {
  if (!posInputs || posInputs.length < 3) return;
  for (let i = 0; i < 3; i++) {
    if (document.activeElement !== posInputs[i]) {
      posInputs[i].value = String(round2(pos[i] || 0));
    }
  }
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
  dragging = false;
  if (e.button !== 0) return; // 右键留给相机平移
  const hitId = pickInstance(e.clientX, e.clientY);
  if (!hitId) return;

  if (hitId !== selectedInstanceId) select(hitId);
  const ent = instances.get(hitId);
  if (ent.def.locked) return; // 已锁定：不进入拖拽移动，仍可旋转相机
  const pos = ent.def.transform.position || (ent.def.transform.position = [0, 0, 0]);

  // 水平移动平面：过模型原点、法线向上；垂直移动平面：过模型原点、面向相机
  const gPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(pos[1] || 0));
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  camDir.y = 0;
  if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, -1);
  camDir.normalize();
  const vPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, new THREE.Vector3(pos[0], pos[1], pos[2]));

  pointerDown.hitId = hitId;
  pointerDown.startPos = [...pos];
  pointerDown.gPlane = gPlane;
  pointerDown.vPlane = vPlane;
  pointerDown.grabG = pointerToPlane(e.clientX, e.clientY, gPlane);
  pointerDown.grabV = pointerToPlane(e.clientX, e.clientY, vPlane);

  // 在模型上按下即禁止相机旋转，避免拖拽模型时相机跟着转
  if (pointerDown.grabG || pointerDown.grabV) controls.enabled = false;
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!pointerDown || !pointerDown.hitId) return;
  const moved = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
  if (!dragging) {
    if (moved < 4) return;
    if (!pointerDown.grabG && !pointerDown.grabV) { controls.enabled = true; return; }
    dragging = true;
    renderer.domElement.style.cursor = 'grabbing';
    markDirty();
  }
  const ent = instances.get(pointerDown.hitId);
  if (!ent) return;
  const start = pointerDown.startPos;
  if (e.shiftKey && pointerDown.grabV) {
    // Shift + 拖拽：垂直方向（Y）移动
    const p = pointerToPlane(e.clientX, e.clientY, pointerDown.vPlane);
    if (!p) return;
    const y = Math.max(0, round2(start[1] + (p.y - pointerDown.grabV.y)));
    ent.def.transform.position = [start[0], y, start[2]];
  } else if (pointerDown.grabG) {
    // 普通拖拽：沿地面（X / Z）移动
    const p = pointerToPlane(e.clientX, e.clientY, pointerDown.gPlane);
    if (!p) return;
    ent.def.transform.position = [
      round2(start[0] + (p.x - pointerDown.grabG.x)),
      start[1],
      round2(start[2] + (p.z - pointerDown.grabG.z)),
    ];
  } else {
    return;
  }
  applyTransform(ent.object, ent.def.transform);
  refreshHelper();
  syncPosInputs(ent.def.transform.position);
  updateHud();
  const [x, y, z] = ent.def.transform.position;
  setStatus(`拖动「${ent.def.name}」：X ${x}  Y ${y}  Z ${z}${e.shiftKey ? '（垂直）' : ''}`);
});

function endPointer(e) {
  if (!pointerDown) return;
  const down = pointerDown;
  pointerDown = null;
  if (dragging) {
    dragging = false;
    controls.enabled = true;
    renderer.domElement.style.cursor = '';
    updateStats();
    return;
  }
  controls.enabled = true;
  if (e.type === 'pointercancel') return;
  // 未拖动：按点击处理（选中 / 取消选中）
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  select(pickInstance(e.clientX, e.clientY));
}

renderer.domElement.addEventListener('pointerup', endPointer);
renderer.domElement.addEventListener('pointercancel', endPointer);
window.addEventListener('pointerup', (e) => { if (pointerDown) endPointer(e); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') select(null);
});

/* ============================================================
 * 视角
 * ============================================================ */
// 默认机位按 1024×606（宽高比约 1.69）参考画幅构图；
// 视口更窄时保持水平视野不变，放大垂直视野，避免主体被左右裁切
const REF_ASPECT = 1024 / 606;
function updateFov() {
  const aspect = camera.aspect || 1;
  const factor = Math.max(1, REF_ASPECT / aspect);
  camera.fov = 2 * Math.atan(Math.tan((baseFov * Math.PI / 180) / 2) * factor) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}

function applyCamera(c) {
  c = c || DEFAULT_CAMERA;
  baseFov = c.fov ?? 26;
  camera.near = c.near ?? 0.5;
  camera.far = Math.max(c.far ?? 400, 6000); // 大尺寸模型自动取景时避免被远裁剪面裁切
  camera.position.set(...(c.position || DEFAULT_CAMERA.position));
  controls.target.set(...(c.target || DEFAULT_CAMERA.target));
  controls.update();
  updateFov();
}

// 依据场景内容自动取景：沿用场景默认机位方向，保证所有模型完整入画
function fitCameraToContent() {
  const c = sceneSpec?.camera || DEFAULT_CAMERA;
  baseFov = c.fov ?? 26;
  camera.near = c.near ?? 0.5;
  camera.far = Math.max(c.far ?? 400, 6000);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  if (box.isEmpty()) { applyCamera(c); return; }
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.5;
  const dir = new THREE.Vector3(...(c.position || DEFAULT_CAMERA.position))
    .sub(new THREE.Vector3(...(c.target || DEFAULT_CAMERA.target)));
  if (dir.lengthSq() < 1e-6) dir.set(1, 0.7, 1);
  dir.normalize();
  const aspect = camera.aspect || 1;
  const vFov = (baseFov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 1.02;
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(dir, dist);
  controls.maxDistance = Math.max(600, dist * 2.5); // 大模型时放宽最远距离，保证整体可入画
  controls.update();
  updateFov();
}

function resetView() {
  if (instances.size > 0) fitCameraToContent();
  else if (sceneSpec) applyCamera(sceneSpec.camera);
  setStatus('视角已重置为默认机位');
}

/* ============================================================
 * 场景载入 / 保存
 * ============================================================ */
function newSceneSpec(srcSpec) {
  const preferred = library.find((a) => assetType(a) === 'factoryModel')?.spec || srcSpec;
  const cam = clone(preferred?.camera || DEFAULT_CAMERA);
  const env = clone(preferred?.environment || DEFAULT_ENV);
  return {
    format: 'd3play.scene',
    version: 3,
    meta: { name: '建模场景', units: 'm', rotationUnit: 'deg' },
    camera: cam,
    environment: env,
    instances: [],
  };
}

function disposeSceneInstances() {
  for (const { object } of instances.values()) {
    sceneRoot.remove(object);
    disposeObject(object);
  }
  instances.clear();
  if (boxHelper) { scene.remove(boxHelper); boxHelper = null; }
}

function importScene(content, path) {
  let next;
  try {
    next = JSON.parse(content);
  } catch (err) {
    alert(`无法解析该 JSON 文件：\n${err.message}`);
    setStatus(`JSON 解析失败：${err.message}`);
    return false;
  }
  if (!next) { alert('文件内容为空。'); return false; }

  // 情况 1：本应用的建模场景（version 3，含 instances）
  if (Array.isArray(next.instances)) {
    loadSceneSpec(next, path);
    return true;
  }

  // 情况 2：整体模型素材 JSON（含 objects，type = factoryModel）→ 包成一个场景实例
  if (Array.isArray(next.objects)) {
    const obj = next.objects.find((o) => MODEL_TYPES[o.type]) || next.objects[0];
    if (!obj || !MODEL_TYPES[obj.type]) {
      alert('该素材不是受支持的整体模型类型（factoryModel / coolingTower）。');
      setStatus('素材类型不受支持');
      return false;
    }
    const scene = {
      format: 'd3play.scene', version: 3,
      meta: { name: next.meta?.name || obj.name || '建模场景', units: 'm', rotationUnit: 'deg' },
      camera: next.camera ? clone(next.camera) : null,
      environment: next.environment ? clone(next.environment) : null,
      instances: [{
        id: 'inst-imported-1', type: obj.type, asset: null, name: obj.name || '整体模型',
        params: clone(obj.params || {}), transform: clone(obj.transform || { position: [0, 0, 0], rotationY: 0 }),
      }],
    };
    loadSceneSpec(scene, path);
    return true;
  }

  if (Array.isArray(next.nodes)) {
    alert('该文件是旧版“细节节点”格式，当前编辑器只支持整体模型的参数化素材与建模场景。');
  } else {
    alert('该文件不是有效的场景或模型素材：缺少 instances 或 objects 字段。');
  }
  setStatus('文件格式不受支持');
  return false;
}

function loadSceneSpec(next, path) {
  disposeSceneInstances();
  clearEnv();

  sceneSpec = {
    format: 'd3play.scene', version: 3,
    meta: next.meta || { name: '建模场景', units: 'm', rotationUnit: 'deg' },
    camera: clone(next.camera || library[0]?.spec?.camera || DEFAULT_CAMERA),
    environment: clone(next.environment || library[0]?.spec?.environment || DEFAULT_ENV),
    instances: [],
  };
  filePath = path || null;
  buildEnv();

  for (const raw of next.instances || []) {
    const def = {
      id: raw.id || nextInstanceId(),
      type: raw.type || 'factoryModel',
      asset: raw.asset || null,
      locked: !!raw.locked,
      name: raw.name || '整体模型',
      params: clampParams(raw.type || 'factoryModel', clone(raw.params || {})),
      transform: clone(raw.transform || { position: [0, 0, 0], rotationY: 0 }),
    };
    sceneSpec.instances.push(def);
    appendInstance(def);
  }

  sceneRoot.visible = true;
  selectedInstanceId = null;

  // 打开场景后自动取景：把视野调整到能完整显示场景中的全部元素
  if (sceneSpec.instances.length > 0) fitCameraToContent();
  else applyCamera(sceneSpec.camera);
  renderLibrary();
  renderSceneList();
  renderProps();
  updateHud();
  updateEmpty();
  setDirty(false);
  updateStats();
  resize();
  setStatus(`已载入场景：${path ? path.split('/').pop() : '未命名场景'}`);
}

/* ============================================================
 * 属性修改（只针对场景中的整体模型实例）
 * ============================================================ */
function selectedEntry() {
  return selectedInstanceId ? instances.get(selectedInstanceId) : null;
}

function dimDef(type, key) {
  const tdef = modelDef(type);
  return tdef.dims.find((d) => d.key === key) || (tdef.counts || []).find((d) => d.key === key);
}

function dimHintHTML(def) {
  const p = def?.params || {};
  const tdef = modelDef(def?.type);
  if (def?.type === 'turbineHall') {
    const n = Math.min(6, Math.max(1, Math.round(Number(p.turbineCount ?? 2))));
    const len = Math.round(96.8 * n * 10) / 10;
    return `当前：<b>${n}</b> 台机组，机房长 <b>${len}</b> m × 宽 <b>${p.depth}</b> m × 高 <b>${p.height}</b> m`;
  }
  return '当前：' + tdef.dims.slice(0, 4).map((d) => `${d.short} <b>${p[d.key]}</b> m`).join(' × ');
}

function updateDimHint(def) {
  const dh = document.getElementById('dimHint');
  if (dh && def?.params) dh.innerHTML = dimHintHTML(def);
}

function updateParam(id, key, value) {
  const ent = instances.get(id);
  if (!ent || ent.def.locked) return;
  const pd = dimDef(ent.def.type, key);
  if (!pd) return;
  let clamped = Math.min(pd.max, Math.max(pd.min, value));
  if (pd.integer) clamped = Math.round(clamped);
  if (ent.def.params[key] === clamped) return;
  ent.def.params[key] = clamped;
  if (ent.def.type === 'turbineHall' && key === 'turbineCount') {
    ent.def.params.width = Math.round(96.8 * clamped * 10) / 10;
  }
  rebuildInstance(id);
  updateDimHint(ent.def);
  markDirty();
  if (key === 'turbineCount') renderProps();
}

function updateColor(id, key, value) {
  const ent = instances.get(id);
  if (!ent || ent.def.locked) return;
  if (ent.def.params[key] === value) return;
  ent.def.params[key] = value;
  rebuildInstance(id);
  markDirty();
}

function updateCutaway(id, on) {
  const ent = instances.get(id);
  if (!ent || ent.def.locked) return;
  if (!!ent.def.params.cutaway === !!on) return;
  ent.def.params.cutaway = !!on;
  rebuildInstance(id);
  renderProps();
  markDirty();
  setStatus(on ? '已开启剖视：外墙与屋面半透明，显示内部设备' : '已关闭剖视：恢复完整外墙与屋面');
}

function updateTransform(id, patch) {
  const ent = instances.get(id);
  if (!ent || ent.def.locked) return;
  Object.assign(ent.def.transform, patch);
  applyTransform(ent.object, ent.def.transform);
  refreshHelper();
  markDirty();
}

/* ============================================================
 * 属性面板
 * ============================================================ */
function renderProps() {
  propsEl.innerHTML = '';
  posInputs = [];

  // ---- 场景模式：编辑选中的整体模型实例 ----
  const ent = selectedEntry();
  if (!ent) {
    propsEl.appendChild(placeholderEl('在左侧“场景对象”或视口中点选一个模型', '即可编辑它的位置、旋转、长宽高、颜色等基本属性'));
    return;
  }
  const def = ent.def;
  const tdef = modelDef(def.type);

  if (def.locked) {
    const banner = el('div', 'lock-banner');
    banner.innerHTML = `${ICON_LOCK_CLOSED}<span>已锁定：属性不可修改，点击场景对象行中的锁头按钮解除锁定</span>`;
    propsEl.appendChild(banner);
  }

  const s1 = section('基本信息', def.asset || '内嵌模型');
  s1.appendChild(field('名称', textInput(def.name || '', (v) => {
    def.name = v;
    renderSceneList();
    updateHud();
    markDirty();
  }, def.id)));
  s1.appendChild(field('对象类型', Object.assign(el('span', 'ro'), { textContent: `${tdef.typeName} (${def.type})` })));
  const copyBtn = el('button', 'btn prop-copy-btn', '复制元素');
  copyBtn.title = '在旁边复制一个一模一样的元素';
  copyBtn.addEventListener('click', () => duplicateInstance(def.id));
  s1.appendChild(copyBtn);
  propsEl.appendChild(s1);

  const s2 = section('位置与朝向', 'position · rotation');
  s2.appendChild(vecField('位置 X/Y/Z', def.transform.position || (def.transform.position = [0, 0, 0]), (v) => {
    updateTransform(def.id, { position: v });
  }, 0.05));
  s2.appendChild(field('旋转 Y (°)', numInput(def.transform.rotationY || 0, (v) => {
    updateTransform(def.id, { rotationY: v });
  }, { step: 1 })));
  propsEl.appendChild(s2);
  posInputs = [...s2.querySelectorAll('.vec-row input')].slice(0, 3);

  const s3 = section('模型尺寸', tdef.label);
  for (const c of (tdef.counts || [])) {
    const input = numInput(def.params[c.key] ?? 2, (v) => {
      const clamped = Math.min(c.max, Math.max(c.min, v));
      const rounded = c.integer ? Math.round(clamped) : clamped;
      if (rounded !== v) input.value = String(rounded);
      updateParam(def.id, c.key, rounded);
    }, { step: c.step, min: c.min, max: c.max });
    s3.appendChild(field(c.label, input));
  }
  for (const d of tdef.dims) {
    const input = numInput(def.params[d.key] ?? 0, (v) => {
      const clamped = Math.min(d.max, Math.max(d.min, v));
      if (clamped !== v) input.value = String(clamped);
      updateParam(def.id, d.key, clamped);
    }, { step: d.step, min: d.min, max: d.max });
    if (d.auto) {
      input.disabled = true;
      input.title = '随机组数量自动调整';
    }
    s3.appendChild(field(d.label, input));
  }
  const hint = el('div', 'mat-note');
  hint.id = 'dimHint';
  hint.innerHTML = dimHintHTML(def);
  s3.appendChild(hint);
  propsEl.appendChild(s3);

  if (tdef.cutaway) {
    const sCut = section('剖视', 'cutaway');
    const on = !!def.params.cutaway;
    const btn = el('button', 'btn prop-copy-btn' + (on ? ' primary' : ''), on ? '退出剖视（恢复外墙与屋面）' : '开启剖视（透视外墙，查看内部设备）');
    btn.title = '剖视模式下外维护结构变为半透明，可查看内部汽轮发电机组与桥式起重机';
    btn.addEventListener('click', () => updateCutaway(def.id, !on));
    sCut.appendChild(btn);
    propsEl.appendChild(sCut);
  }

  if (tdef.colors && tdef.colors.length) {
    const s4 = section('外观', 'color');
    for (const c of tdef.colors) {
      s4.appendChild(colorField(c.label, def.params[c.key], (v) => updateColor(def.id, c.key, v)));
    }
    propsEl.appendChild(s4);
  }

  const note = el('div', 'prop-note');
  note.textContent = tdef.note;
  propsEl.appendChild(note);

  // 锁定状态：禁用全部属性输入
  if (def.locked) {
    propsEl.querySelectorAll('input').forEach((inp) => { inp.disabled = true; });
  }
}

/* ============================================================
 * 文件操作（建模场景 JSON）
 * ============================================================ */
/* ---------------- 最近项目弹窗 ---------------- */
function formatRecentTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === now.toDateString()) return `今天 ${hm}`;
  const md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}-${md}`;
}

function closeRecentModal() {
  document.getElementById('recentBackdrop')?.classList.add('hidden');
}

function renderRecentItems(items) {
  const listEl = document.getElementById('recentList');
  if (!listEl) return;
  listEl.innerHTML = '';
  if (!items.length) {
    const empty = el('div', 'recent-empty');
    empty.innerHTML = '暂无最近项目<small>打开或保存场景后，会出现在这里</small>';
    listEl.appendChild(empty);
    return;
  }
  for (const item of items) {
    const row = el('button', 'recent-item');
    row.type = 'button';
    row.dataset.path = item.path;
    row.title = item.path;
    row.appendChild(el('span', 'recent-icon', '▣'));
    const main = el('span', 'recent-main');
    main.appendChild(el('span', 'recent-name', item.name || item.path.split('/').pop()));
    main.appendChild(el('span', 'recent-path', item.path));
    row.appendChild(main);
    row.appendChild(el('span', 'recent-time', formatRecentTime(item.time)));
    row.addEventListener('click', () => openRecentPath(item.path));
    listEl.appendChild(row);
  }
}

async function refreshRecentList() {
  const listEl = document.getElementById('recentList');
  if (!listEl) return;
  try {
    const items = await window.desktop.listRecent();
    renderRecentItems(items || []);
  } catch (err) {
    listEl.innerHTML = `<div class="recent-empty">读取最近项目失败：${err.message}</div>`;
  }
}

async function openRecentModal() {
  const backdrop = document.getElementById('recentBackdrop');
  const listEl = document.getElementById('recentList');
  if (!backdrop || !listEl) return;
  backdrop.classList.remove('hidden');
  listEl.innerHTML = '<div class="recent-empty">正在读取最近项目…</div>';
  await refreshRecentList();
}

async function openRecentPath(targetPath) {
  if (dirty && !confirm('当前场景修改尚未保存，确定要打开该最近项目吗？')) return;
  try {
    const res = await window.desktop.openRecent(targetPath);
    if (!res) return;
    if (importScene(res.content, res.path)) {
      closeRecentModal();
      setStatus(`已打开最近项目：${res.path}`);
    }
  } catch (err) {
    setStatus(`打开失败：${err.message}`);
    alert(`打开最近项目失败：\n${err.message}`);
  }
}

async function openFile() {
  if (dirty && !confirm('当前场景修改尚未保存，确定要打开其他 JSON 吗？')) return;
  try {
    const res = await window.desktop.openScene();
    if (!res) return;
    importScene(res.content, res.path);
  } catch (err) {
    setStatus(`打开失败：${err.message}`);
    alert(`打开文件失败：\n${err.message}`);
  }
}

async function saveFile(asNew = false) {
  if (!sceneSpec) return false;
  const content = JSON.stringify(sceneSpec, null, 2);
  try {
    const saved = await window.desktop.saveScene(content, asNew ? null : filePath);
    if (!saved) return false;
    filePath = saved;
    setDirty(false);
    updateCrumbs();
    setStatus(`已保存建模场景：${saved}`);
    showToast(`保存成功：${saved.split('/').pop()}`);
    return true;
  } catch (err) {
    setStatus(`保存失败：${err.message}`);
    alert(`保存失败：\n${err.message}`);
    return false;
  }
}

/* ============================================================
 * 事件绑定
 * ============================================================ */
/* 素材库名称搜索 */
(function initLibrarySearch() {
  const input = $('#libSearch');
  const clearBtn = $('#libSearchClear');
  if (!input || !clearBtn) return;
  const apply = () => {
    libQuery = input.value || '';
    clearBtn.classList.toggle('hidden', !input.value);
    renderLibrary();
  };
  input.addEventListener('input', apply);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      input.value = '';
      apply();
    }
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    apply();
    input.focus();
  });
})();

/* 左侧两列折叠 / 展开 */
function setPanelCollapsed(panel, collapsed) {
  if (!panel) return;
  panel.classList.toggle('collapsed', !!collapsed);
  const btn = panel.querySelector('.collapse-btn');
  if (btn) {
    const label = panel.id === 'panelLibrary' ? '素材库' : '场景对象';
    btn.title = collapsed ? `展开${label}` : `折叠${label}`;
  }
}
document.querySelectorAll('.panel.collapsible').forEach((panel) => {
  const btn = panel.querySelector('.collapse-btn');
  btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setPanelCollapsed(panel, !panel.classList.contains('collapsed'));
  });
  panel.querySelector('.panel-head')?.addEventListener('click', () => {
    if (panel.classList.contains('collapsed')) setPanelCollapsed(panel, false);
  });
});
$('#btnRecent').addEventListener('click', openRecentModal);
$('#recentClose').addEventListener('click', closeRecentModal);
document.getElementById('recentBackdrop').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeRecentModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeRecentModal();
});
$('#btnOpen').addEventListener('click', openFile);
$('#btnSave').addEventListener('click', () => saveFile(false));
$('#btnSaveAs').addEventListener('click', () => saveFile(true));
$('#btnResetView').addEventListener('click', resetView);
$('#btnReload').addEventListener('click', () => reloadLibrary(false));

if (window.desktop) {
  window.desktop.onMenu('menu:open', openFile);
  window.desktop.onMenu('menu:recent', openRecentModal);
  window.desktop.onMenu('menu:save', () => saveFile(false));
  window.desktop.onMenu('menu:save-as', () => saveFile(true));
  window.desktop.onMenu('menu:reload-library', () => reloadLibrary(false));
  window.desktop.onMenu('menu:reset-view', resetView);
  window.desktop.onMenu('app:save-and-close', async () => {
    const ok = await saveFile(false);
    if (ok) await window.desktop.closeNow();
    else await window.desktop.cancelClose?.();
  });
}

/* ============================================================
 * 尺寸 / 渲染循环
 * ============================================================ */
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (w === 0 || h === 0) return;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
  camera.aspect = w / h;
  updateFov();
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(viewport);

renderer.setAnimationLoop(() => {
  controls.update();
  if (boxHelper && selectedInstanceId) refreshHelper();
  renderer.render(scene, camera);
});

/* 调试/测试钩子 */
window.__app = {
  getState: () => ({
    library: library.map((a) => ({ file: a.file, name: a.name })),
    instances: (sceneSpec?.instances || []).map((i) => ({ id: i.id, name: i.name, params: i.params, transform: i.transform })),
    selected: selectedInstanceId,
  }),
  addAsset: (file) => { const a = library.find((x) => x.file === file); if (a) addAssetToScene(a); },
  select,
  setParam: updateParam,
  setTransform: updateTransform,
  setColor: updateColor,
  toast: showToast,
};

/* ============================================================
 * 启动：读取 3DM 素材库 → 初始化建模场景 → 预览第一个素材
 * ============================================================ */
resize();
propsEl.appendChild(placeholderEl('正在载入素材库…', ''));
(async function boot() {
  await preloadPlantModels();
  await reloadLibrary(true);
  sceneSpec = newSceneSpec(library[0]?.spec);
  buildEnv();
  updateCrumbs();
  enterScene();
  updateEmpty();
})();
