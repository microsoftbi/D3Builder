// 渲染内核公共层：环境（背景/灯光/镜面地坪）、材质、几何与释放工具
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { getTexture, makeGradientTexture } from './textures.js';

export const DEG = Math.PI / 180;

/* ---------------- 材质 ---------------- */
export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.0, ...opts });
}

export function texMat(texDesc, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xffffff,
    map: getTexture(texDesc),
    roughness: opts.roughness ?? 0.88,
    metalness: opts.metalness ?? 0.0,
  });
}

/* ---------------- 几何 ---------------- */
export function addEdges(mesh, threshold = 40, color = 0x30323a, opacity = 0.55) {
  const e = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, threshold),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
  e.userData.isEdge = true;
  mesh.add(e);
  return e;
}

// 创建并挂载一个带投影、接收阴影与可选轮廓线的长方体
export function bx(parent, w, h, d, material, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = true;
  if (opts.name) m.name = opts.name;
  if (opts.rotation) m.rotation.set(opts.rotation[0] * DEG, opts.rotation[1] * DEG, opts.rotation[2] * DEG);
  if (opts.edges) addEdges(m, opts.edges.threshold ?? 40, opts.edges.color ?? 0x30323a, opts.edges.opacity ?? 0.55);
  parent.add(m);
  return m;
}

// 拉伸轮廓：type = 'elbow'（90° 弯头烟道）| 'cowl'（四分之一圆筒弧形罩）
export function extrudeShape(shapeDesc, depth, curveSegments, translate, material) {
  const s = shapeDesc;
  const shape = new THREE.Shape();
  if (s.type === 'elbow') {
    const { xL, yB, yS, w, Ri } = s;
    const Ro = w + Ri;
    const Cx = xL + Ro, Cy = yS;
    shape.moveTo(xL, yB);
    shape.lineTo(xL, yS);
    shape.absarc(Cx, Cy, Ro, Math.PI, Math.PI / 2, true);
    shape.lineTo(Cx, Cy + Ri);
    shape.absarc(Cx, Cy, Ri, Math.PI / 2, Math.PI, false);
    shape.lineTo(xL + w, yB);
    shape.closePath();
  } else if (s.type === 'cowl') {
    const { cx, cy, Ro, Ri } = s;
    shape.moveTo(cx + Ro, cy);
    shape.absarc(cx, cy, Ro, 0, Math.PI / 2, false);
    shape.lineTo(cx, cy + Ri);
    shape.absarc(cx, cy, Ri, Math.PI / 2, 0, true);
    shape.closePath();
  } else {
    throw new Error(`未知轮廓类型: ${s.type}`);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  geo.translate(translate[0], translate[1], translate[2]);
  return { geometry: geo, material };
}

/* ---------------- 变换 ---------------- */
// transform: { position:[x,y,z], rotationY: 度, scale: 数值 }
export function applyTransform(object, transform = {}) {
  const p = transform.position || [0, 0, 0];
  object.position.set(p[0], p[1], p[2]);
  object.rotation.set(0, (transform.rotationY || 0) * DEG, 0);
  const s = transform.scale ?? 1;
  object.scale.setScalar(s);
}

/* ---------------- 环境 ---------------- */
export function setupEnvironment(spec, scene) {
  const env = spec.environment || {};

  // 背景
  if (env.background?.type === 'gradient') {
    scene.background = makeGradientTexture(env.background.stops);
  } else if (env.background?.color) {
    scene.background = new THREE.Color(env.background.color);
  }

  // 灯光
  const L = env.lights || {};
  if (L.hemisphere) {
    scene.add(new THREE.HemisphereLight(L.hemisphere.sky ?? '#ffffff', L.hemisphere.ground ?? '#888888', L.hemisphere.intensity ?? 1));
  }
  for (const d of L.directional || []) {
    const light = new THREE.DirectionalLight(d.color ?? '#ffffff', d.intensity ?? 1);
    light.position.set(...(d.position || [0, 10, 10]));
    light.target.position.set(...(d.target || [0, 0, 0]));
    if (d.castShadow) {
      light.castShadow = true;
      const s = d.shadow || {};
      light.shadow.mapSize.set(s.mapSize ?? 2048, s.mapSize ?? 2048);
      const b = s.bounds ?? 26;
      light.shadow.camera.left = -b; light.shadow.camera.right = b;
      light.shadow.camera.top = b; light.shadow.camera.bottom = -b;
      light.shadow.camera.near = s.near ?? 1;
      light.shadow.camera.far = s.far ?? 90;
      light.shadow.bias = s.bias ?? -0.0004;
      light.shadow.normalBias = s.normalBias ?? 0.02;
      light.shadow.radius = s.radius ?? 4;
    }
    scene.add(light, light.target);
  }

  // 镜面地坪 + 雾化层
  const G = env.ground;
  if (G?.type === 'mirror') {
    const mirror = new Reflector(new THREE.PlaneGeometry(G.size ?? 320, G.size ?? 320), {
      clipBias: 0.003,
      textureWidth: 1024,
      textureHeight: 1024,
      color: new THREE.Color(G.color ?? '#aeb9d2'),
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = G.y ?? -0.5;
    mirror.userData.isEnvironment = true;
    scene.add(mirror);
    if (G.haze) {
      const haze = new THREE.Mesh(
        new THREE.PlaneGeometry(G.size ?? 320, G.size ?? 320),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(G.haze.color ?? '#b7c0d8'),
          transparent: true,
          opacity: G.haze.opacity ?? 0.55,
          depthWrite: false,
        })
      );
      haze.rotation.x = -Math.PI / 2;
      haze.position.y = (G.y ?? -0.5) + 0.005;
      haze.userData.isEnvironment = true;
      scene.add(haze);
    }
  }
}

/* ---------------- 释放 ---------------- */
export function disposeObject(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData?.sharedAsset) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m && m.dispose && !m.userData?.sharedAsset) m.dispose();
      });
    }
  });
}
