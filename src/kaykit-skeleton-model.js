import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const MODEL_URL = (import.meta.env?.BASE_URL || '/') + 'assets/characters/kaykit-skeletons/Skeleton_Minion.glb';
let modelPromise = null;

function loadModel() {
  if (!modelPromise) {
    modelPromise = new GLTFLoader().loadAsync(MODEL_URL).catch((error) => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

function normalizeModel(model) {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 1.65 / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const cloned = materials.map((material) => material.clone());
      object.material = Array.isArray(object.material) ? cloned : cloned[0];
    }
  });
}

function modeFor(data) {
  if (data.deathTimer > 0) return 'death';
  if (data.hurtTimer > 0) return 'hurt';
  if (data.attackTimer > 0 || data.telegraphTimer > 0) return 'attack';
  return data.moving ? 'walk' : 'idle';
}

function findClip(clips, mode) {
  const keys = {
    idle: ['idle', 'stand'],
    walk: ['walk', 'run', 'move'],
    attack: ['attack', 'cast'],
    hurt: ['hurt', 'hit'],
    death: ['death', 'die']
  }[mode] || ['idle'];
  return clips.find((clip) => keys.some((key) => clip.name.toLowerCase().includes(key)));
}

export async function attachKayKitSkeletonModel(enemy) {
  if (!enemy?.userData) return null;
  const gltf = await loadModel();
  const model = cloneSkinnedModel(gltf.scene);
  normalizeModel(model);
  const root = new THREE.Group();
  root.add(model);
  enemy.add(root);

  const data = enemy.userData;
  data.kaykitSkeletonRoot = root;
  data.kaykitSkeletonMixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
  data.kaykitSkeletonClips = gltf.animations || [];
  data.kaykitSkeletonActions = new Map();
  data.kaykitSkeletonCurrentAction = null;
  data.kaykitSkeletonAnimTime = 0;
  for (const clip of data.kaykitSkeletonClips) {
    data.kaykitSkeletonActions.set(clip.name, data.kaykitSkeletonMixer.clipAction(clip));
  }
  if (data.sprite) data.sprite.visible = false;
  return root;
}

export function updateKayKitSkeletonAnimation(data, dt) {
  const root = data?.kaykitSkeletonRoot;
  if (!root) return;
  const delta = Math.max(0, Math.min(Number(dt) || 0, 0.05));
  data.kaykitSkeletonAnimTime = (data.kaykitSkeletonAnimTime || 0) + delta;
  const clips = data.kaykitSkeletonClips || [];
  const actions = data.kaykitSkeletonActions;
  if (clips.length && actions?.size) {
    const mode = modeFor(data);
    const clip = findClip(clips, mode) || findClip(clips, 'idle') || clips[0];
    const next = actions.get(clip.name);
    if (next && next !== data.kaykitSkeletonCurrentAction) {
      data.kaykitSkeletonCurrentAction?.fadeOut(0.12);
      next.reset().fadeIn(0.12).play();
      data.kaykitSkeletonCurrentAction = next;
    }
    data.kaykitSkeletonMixer?.update(delta);
    return;
  }
  // Rigged character packs may not contain animation clips; use a gentle
  // procedural idle/movement sway until a matching animation pack is added.
  const t = data.kaykitSkeletonAnimTime;
  root.position.y = Math.sin(t * (data.moving ? 7.5 : 2.4)) * (data.moving ? 0.035 : 0.018);
  root.rotation.z = data.moving ? Math.sin(t * 3.8) * 0.025 : Math.sin(t * 1.4) * 0.012;
  if (modeFor(data) === 'death') {
    const progress = THREE.MathUtils.clamp(1 - data.deathTimer / Math.max(data.deathDuration || 0.55, 0.01), 0, 1);
    root.rotation.z = progress * 0.5;
    root.position.y = -progress * 0.25;
  }
}

export function resetKayKitSkeletonAnimation(data) {
  if (!data?.kaykitSkeletonRoot) return;
  data.kaykitSkeletonMixer?.stopAllAction();
  data.kaykitSkeletonCurrentAction = null;
  data.kaykitSkeletonAnimTime = 0;
  data.kaykitSkeletonRoot.position.set(0, 0, 0);
  data.kaykitSkeletonRoot.rotation.set(0, 0, 0);
}
