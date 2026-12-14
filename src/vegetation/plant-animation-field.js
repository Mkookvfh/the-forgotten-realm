import * as THREE from 'three';
import { VEGETATION_CONFIG } from './vegetation-config.js';

export const PLANT_ANIMATIONS = {
  BlueFlower1: { startFrame: 0, frameCount: 60, fps: 10 },
  BlueFlower2: { startFrame: 60, frameCount: 60, fps: 10 },
  'Plant 1': { startFrame: 120, frameCount: 90, fps: 10 },
  'Plant 2': { startFrame: 216, frameCount: 90, fps: 10 },
  'Plant 3': { startFrame: 312, frameCount: 90, fps: 10 },
  'Plant 4': { startFrame: 408, frameCount: 60, fps: 10 },
  'Plant 5': { startFrame: 468, frameCount: 60, fps: 10 },
  'Plant 6': { startFrame: 528, frameCount: 60, fps: 10 },
  'Plant 7': { startFrame: 588, frameCount: 60, fps: 10 },
  'Plant 8 Poison': { startFrame: 648, frameCount: 30, fps: 10 },
  'Plant Wind 1': { startFrame: 684, frameCount: 30, fps: 10 },
  PlantJump: { startFrame: 720, frameCount: 20, fps: 10 },
  PlantJump2: { startFrame: 744, frameCount: 20, fps: 10 }
};

const BIOME_PLANTS = {
  wasteland: ['Plant 1', 'Plant 4', 'BlueFlower1'],
  ravenhold: ['Plant 2', 'Plant 3', 'Plant 5', 'BlueFlower1', 'PlantJump'],
  deadwood: ['Plant 3', 'Plant 6', 'Plant 7', 'BlueFlower2', 'PlantJump2'],
  varnhal: ['Plant 1', 'Plant 4', 'BlueFlower1', 'Plant 5'],
  emberpeak: ['Plant 5', 'Plant 7', 'Plant 8 Poison', 'Plant Wind 1'],
  mirefall: ['Plant 2', 'Plant 6', 'Plant 8 Poison', 'BlueFlower2']
};

export function getPlantFrameIndex(animation, elapsedTime, phase = 0) {
  if (!animation || !Number.isFinite(animation.frameCount) || animation.frameCount <= 0) {
    return 0;
  }
  const fps = Number.isFinite(animation.fps) ? animation.fps : 10;
  const frame = Math.floor((Math.max(0, elapsedTime) + phase) * fps);
  return animation.startFrame + ((frame % animation.frameCount) + animation.frameCount) % animation.frameCount;
}

function makeRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function tileSeed(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createPlantAnimationField({
  scene,
  getHeight,
  mobile = true,
  atlasUrl = 'assets/vegetation/plant-atlas.webp'
}) {
  if (!scene || typeof getHeight !== 'function') {
    throw new Error('PlantAnimationField requires scene and getHeight');
  }

  const tiles = new Map();
  const loader = new THREE.TextureLoader();
  const columns = 12;
  const rows = 64;
  const wind = VEGETATION_CONFIG.wind.enabled
    ? VEGETATION_CONFIG.wind.strength * (mobile ? 0.55 : 0.78)
    : 0;
  let elapsedTime = 0;
  let atlas = null;
  let mesh = null;
  let disposed = false;

  function makeTile(tileX, tileZ, tileSize, regionId) {
    const key = `${tileX},${tileZ}`;
    const random = makeRandom(tileSeed(key));
    const choices = BIOME_PLANTS[regionId] || BIOME_PLANTS.ravenhold;
    const count = mobile ? 3 : 5;
    const instances = [];

    for (let i = 0; i < count; i++) {
      const x = tileX * tileSize + random() * tileSize;
      const z = tileZ * tileSize + random() * tileSize;
      const y = getHeight(x, z);
      if (!Number.isFinite(y)) continue;

      const name = choices[Math.floor(random() * choices.length)];
      const animation = PLANT_ANIMATIONS[name];
      if (!animation) continue;

      const height = 0.85 + random() * 0.7;
      instances.push({
        center: [x, y + height * 0.5, z],
        size: [height * 0.72, height],
        anim: [
          animation.startFrame,
          animation.frameCount,
          animation.fps,
          random() * 8
        ],
        wind: wind * (0.65 + random() * 0.7)
      });
    }

    tiles.set(key, instances);
    rebuild();
  }

  function rebuild() {
    if (!atlas || disposed) return;

    const instances = [];
    for (const entries of tiles.values()) instances.push(...entries);

    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh = null;
    }
    if (!instances.length) return;

    const base = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.attributes.position);
    geometry.setAttribute('uv', base.attributes.uv);

    const centers = new Float32Array(instances.length * 3);
    const sizes = new Float32Array(instances.length * 2);
    const animations = new Float32Array(instances.length * 4);
    const winds = new Float32Array(instances.length);

    instances.forEach((entry, index) => {
      centers.set(entry.center, index * 3);
      sizes.set(entry.size, index * 2);
      animations.set(entry.anim, index * 4);
      winds[index] = entry.wind;
    });

    geometry.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 2));
    geometry.setAttribute('aAnim', new THREE.InstancedBufferAttribute(animations, 4));
    geometry.setAttribute('aWind', new THREE.InstancedBufferAttribute(winds, 1));
    geometry.instanceCount = instances.length;
    base.dispose();

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: atlas },
        uTime: { value: elapsedTime },
        uColumns: { value: columns },
        uRows: { value: rows }
      },
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec2 aSize;
        attribute vec4 aAnim;
        attribute float aWind;
        uniform float uTime;
        uniform float uColumns;
        uniform float uRows;
        varying vec2 vAtlasUv;

        void main() {
          float frame = mod(floor((uTime + aAnim.w) * aAnim.z), max(aAnim.y, 1.0));
          float frameIndex = aAnim.x + frame;
          float column = mod(frameIndex, uColumns);
          float row = floor(frameIndex / uColumns);

          vec2 cellUv = mix(
            vec2(0.5 / 64.0),
            vec2(63.5 / 64.0),
            uv
          );
          vAtlasUv = vec2(
            (column + cellUv.x) / uColumns,
            1.0 - (row + (1.0 - cellUv.y)) / uRows
          );

          vec4 viewCenter = modelViewMatrix * vec4(aCenter, 1.0);
          float topWeight = pow(max(uv.y, 0.0), 2.0);
          float gust = sin(uTime * 1.35 + aAnim.w * 2.0 + aCenter.x * 0.07 + aCenter.z * 0.07);
          viewCenter.x += position.x * aSize.x + gust * aWind * topWeight;
          viewCenter.y += position.y * aSize.y;

          gl_Position = projectionMatrix * viewCenter;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec2 vAtlasUv;

        void main() {
          vec4 color = texture2D(uAtlas, vAtlasUv);
          if (color.a < 0.08) discard;
          gl_FragColor = color;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'AnimatedVegetation';
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
  }

  loader.load(
    atlasUrl,
    (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      atlas = texture;
      atlas.colorSpace = THREE.SRGBColorSpace;
      atlas.magFilter = THREE.LinearFilter;
      atlas.minFilter = THREE.LinearFilter;
      atlas.generateMipmaps = false;
      rebuild();
    },
    undefined,
    () => {
      // The game remains playable if the optional plant atlas has not been installed.
      atlas = null;
    }
  );

  return {
    addTile(tileX, tileZ, tileSize, regionId) {
      makeTile(tileX, tileZ, tileSize, regionId);
    },
    removeTile(tileX, tileZ) {
      tiles.delete(`${tileX},${tileZ}`);
      rebuild();
    },
    update(deltaTime = 0) {
      elapsedTime += Math.max(0, deltaTime);
      if (mesh?.material?.uniforms?.uTime) {
        mesh.material.uniforms.uTime.value = elapsedTime;
      }
    },
    dispose() {
      disposed = true;
      tiles.clear();
      if (mesh) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh = null;
      }
      atlas?.dispose();
      atlas = null;
    },
    get instanceCount() {
      let count = 0;
      for (const entries of tiles.values()) count += entries.length;
      return count;
    }
  };
}
