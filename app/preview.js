// 素材预览小窗：读取 3DM/<file> 并单独渲染模型（只读，可旋转缩放）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildFactoryModel, buildCoolingTower, buildFloorSlab, buildCoalDome, buildGrassSlab, buildCoalShed, buildBoilerHouse, buildOfficeBuilding, buildOfficeBlock, buildChimney, buildAbsorberTower, buildFlueGasUnit, buildMainPowerHouse, buildConveyorGallery, buildTransferStation, buildSubstation, buildHeatingStation, buildPipeRack, buildAirCooledIsland, buildAshSilo, buildWaterTreatment, buildFireWaterPool, buildOilTankArea, buildAmmoniaArea, buildPerimeterWall, buildGateHouse, buildRoadSlab, buildWeighBridge, buildCoalTruck, buildWorkshop, buildTreeRow, buildTurbineHall } from './kernel/models.js';
import { setupEnvironment } from './kernel/build.js';
import { preloadPlantModels } from './kernel/plantModels.js';

const BUILDERS = {
  factoryModel: buildFactoryModel,
  coolingTower: buildCoolingTower,
  floorSlab: buildFloorSlab,
  coalDome: buildCoalDome,
  grassSlab: buildGrassSlab,
  coalShed: buildCoalShed,
  boilerHouse: buildBoilerHouse,
  officeBuilding: buildOfficeBuilding,
  officeBlock: buildOfficeBlock,
  chimney: buildChimney,
  absorberTower: buildAbsorberTower,
  flueGasUnit: buildFlueGasUnit,
  mainPowerHouse: buildMainPowerHouse,
  conveyorGallery: buildConveyorGallery,
  transferStation: buildTransferStation,
  substation: buildSubstation,
  heatingStation: buildHeatingStation,
  pipeRack: buildPipeRack,
  airCooledIsland: buildAirCooledIsland,
  ashSilo: buildAshSilo,
  waterTreatment: buildWaterTreatment,
  fireWaterPool: buildFireWaterPool,
  oilTankArea: buildOilTankArea,
  ammoniaArea: buildAmmoniaArea,
  perimeterWall: buildPerimeterWall,
  gateHouse: buildGateHouse,
  roadSlab: buildRoadSlab,
  weighBridge: buildWeighBridge,
  coalTruck: buildCoalTruck,
  workshop: buildWorkshop,
  treeRow: buildTreeRow,
  turbineHall: buildTurbineHall,
};
const DEFAULT_CAMERA = {
  fov: 26, near: 0.5, far: 600,
  position: [31.5, 21.5, 23.5], target: [10.2, 3.1, -9.0],
};

const file = new URLSearchParams(location.search).get('file') || '';
const viewEl = document.getElementById('view');
const errEl = document.getElementById('err');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 0.7; // 与主窗口一致：允许放大到原来的三倍
controls.maxDistance = 800; // 最远距离：较原 400 再拉远一倍

let baseFov = 26;

// 与主窗口一致的画幅适配：窄窗口保持水平视野不变
const REF_ASPECT = 1024 / 606;
function updateFov() {
  const aspect = camera.aspect || 1;
  const factor = Math.max(1, REF_ASPECT / aspect);
  camera.fov = 2 * Math.atan(Math.tan((baseFov * Math.PI / 180) / 2) * factor) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}

function resize() {
  const w = viewEl.clientWidth, h = viewEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
  camera.aspect = w / h;
  updateFov();
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(viewEl);

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

function showError(msg) {
  errEl.style.display = 'flex';
  errEl.textContent = msg;
}

(async function boot() {
  resize();
  try {
    await preloadPlantModels();
    const { spec } = await window.desktop.getAsset(file);
    const list = Array.isArray(spec.objects) ? spec.objects : [];
    const obj = list.find((o) => BUILDERS[o.type]);
    if (!obj) throw new Error('该素材不是受支持的模型格式');

    setupEnvironment(spec, scene);
    const model = BUILDERS[obj.type](obj.params || {});
    scene.add(model);

    const c = spec.camera || DEFAULT_CAMERA;
    baseFov = c.fov ?? 26;
    camera.near = c.near ?? 0.5;
    camera.far = Math.max(c.far ?? 600, 2200);
    camera.position.set(...(c.position || DEFAULT_CAMERA.position));
    controls.target.set(...(c.target || DEFAULT_CAMERA.target));
    controls.update();
    updateFov();

    const title = spec.meta?.name || obj.name || file;
    document.title = `素材预览 · ${title}`;
    document.getElementById('name').textContent = `素材预览 · ${title}`;
  } catch (err) {
    showError(`无法预览该素材：${err.message}`);
  }
})();
