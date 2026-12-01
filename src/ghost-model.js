import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = `${import.meta.env?.BASE_URL || '/'}assets/models/ghost.glb`;
let modelPromise = null;

function loadBaseModel() {
  if (!modelPromise) {
    modelPromise = new Promise((resolve, reject) => {
      new GLTFLoader().load(
        MODEL_URL,
        (gltf) => {
          const model = gltf.scene;
          model.updateMatrixWorld(true);

          // The supplied Ghost GLB is a static mesh (no skin or animation clips).
          // Normalize it to a game-friendly height and place its feet at y = 0.
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());
          const height = Math.max(size.y, 0.001);
          model.scale.setScalar(1.75 / height);
          model.position.set(
            -center.x * model.scale.x,
            -bounds.min.y * model.scale.y,
            -center.z * model.scale.z
          );
          model.traverse((object) => {
            if (!object.isMesh) return;
            object.castShadow = true;
            object.receiveShadow = true;
            if (object.material) {
              const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];
              const clonedMaterials = materials.map((material) => {
                const cloned = material.clone();
                cloned.transparent = true;
                cloned.opacity = 1;
                cloned.depthWrite = true;
                cloned.side = THREE.DoubleSide;
                if (cloned.color) cloned.color.multiplyScalar(1.08);
                return cloned;
              });
              object.material = Array.isArray(object.material)
                ? clonedMaterials
                : clonedMaterials[0];
            }
          });
          resolve(model);
        },
        undefined,
        reject
      );
    }).catch((error) => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

export function chooseGhostAnimation(data) {
  if (!data?.alive || data.deathTimer > 0) return 'death';
  if (data.hurtTimer > 0) return 'hurt';
  if (data.attackTimer > 0 || data.telegraphTimer > 0) return 'attack';
  return data.moving ? 'walk' : 'idle';
}

export async function attachGhostModel(enemy) {
  const baseModel = await loadBaseModel();
  if (!enemy?.userData) return null;

  const modelRoot = new THREE.Group();
  const model = baseModel.clone(true);
  model.traverse((object) => {
    if (!object.isMesh || !object.material) return;
    object.material = Array.isArray(object.material)
      ? object.material.map((material) => material.clone())
      : object.material.clone();
  });
  modelRoot.add(model);
  modelRoot.position.y = 0;
  modelRoot.rotation.y = 0; // Follow the enemy's AI yaw (forward is +Z).
  modelRoot.scale.setScalar(1);
  modelRoot.userData.baseY = 0;
  modelRoot.userData.baseRotationZ = 0;

  enemy.add(modelRoot);
  enemy.userData.ghostModel = modelRoot;
  enemy.userData.sprite.visible = false;
  enemy.userData.ghostAnimTime = 0;
  enemy.userData.ghostFadeMaterials = [];
  model.traverse((object) => {
    if (!object.isMesh || !object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if ('opacity' in material) enemy.userData.ghostFadeMaterials.push(material);
    }
  });
  return modelRoot;
}

export function updateGhostModelAnimation(data, dt) {
  const root = data?.ghostModel;
  if (!root) return;

  data.ghostAnimTime = (data.ghostAnimTime || 0) + Math.min(dt, 0.05);
  const t = data.ghostAnimTime;
  const mode = chooseGhostAnimation(data);
  const bob = Math.sin(t * (mode === 'walk' ? 8.5 : 2.8)) * (mode === 'walk' ? 0.08 : 0.035);

  root.position.y = bob;
  root.rotation.x = 0;
  root.rotation.z = 0;
  root.scale.setScalar(1);
  for (const material of data.ghostFadeMaterials || []) material.opacity = 1;

  if (mode === 'walk') {
    root.rotation.z = Math.sin(t * 4.2) * 0.055;
    root.scale.set(1, 1 + Math.abs(Math.sin(t * 8.5)) * 0.025, 1);
  } else if (mode === 'attack') {
    const pulse = Math.sin(Math.min(1, (data.attackTimer || data.telegraphTimer || 0) * 3) * Math.PI);
    root.position.y += 0.04 + pulse * 0.07;
    root.rotation.x = -0.22 - pulse * 0.12;
    root.scale.set(1.08, 0.94, 1.08);
  } else if (mode === 'hurt') {
    root.rotation.x = 0.3;
    root.rotation.z = Math.sin(t * 45) * 0.08;
    root.position.y -= 0.06;
  } else if (mode === 'death') {
    const duration = Math.max(0.01, data.deathDuration || 0.55);
    const progress = THREE.MathUtils.clamp(1 - (data.deathTimer || 0) / duration, 0, 1);
    root.position.y = -progress * 0.8;
    root.rotation.z = progress * 0.65;
    root.scale.setScalar(Math.max(0.05, 1 - progress * 0.75));
    for (const material of data.ghostFadeMaterials || []) {
      material.opacity = Math.max(0, 1 - progress);
    }
  } else {
    root.rotation.z = Math.sin(t * 1.7) * 0.025;
  }
}

export function resetGhostModelAnimation(data) {
  if (!data?.ghostModel) return;
  data.ghostAnimTime = 0;
  data.ghostModel.position.set(0, 0, 0);
  data.ghostModel.rotation.set(0, 0, 0);
  data.ghostModel.scale.setScalar(1);
  for (const material of data.ghostFadeMaterials || []) material.opacity = 1;
}
