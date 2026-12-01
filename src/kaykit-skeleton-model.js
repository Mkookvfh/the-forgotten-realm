import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const ASSET_ROOT = (import.meta.env?.BASE_URL || '/') + 'assets/characters/kaykit-skeletons/';
let assetPromise = null;

async function loadSkeletonAsset() {
  if (!assetPromise) {
    assetPromise = (async () => {
      const response = await fetch(ASSET_ROOT + 'manifest.json');
      if (!response.ok) throw new Error('KayKit Skeleton manifest is unavailable');
      const manifest = await response.json();
      const models = Array.isArray(manifest.models) ? manifest.models : [];
      const characterModels = models.filter((path) =>
        typeof path === 'string' &&
        /\.(glb|gltf)$/i.test(path) &&
        /skeleton/i.test(path) &&
        !/(weapon|sword|bow|shield|axe|staff)/i.test(path)
      );
      const modelPath = characterModels[0] || models.find((path) =>
        typeof path === 'string' && /\.(glb|gltf)$/i.test(path)
      );
      if (!modelPath) throw new Error('No KayKit Skeleton character model found');

      const encodedPath = modelPath.split('/').map(encodeURIComponent).join('/');
      const loader = new GLTFLoader();
      return loader.loadAsync(ASSET_ROOT + encodedPath);
    })().catch((error) => {
      assetPromise = null;
      throw error;
    });
  }
  return assetPromise;
}

function normalizeModel(model) {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const height = Math.max(size.y, 0.001);
  const scale = 1.7 / height;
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

function clipForMode(clips, mode) {
  const names = {
    idle: ['idle', 'stand', 'breath'],
    walk: ['walk', 'run', 'move'],
    attack: ['attack', 'combat'],
    hurt: ['hurt', 'hit', 'damage'],
    death: ['death', 'die', 'dead']
  };
  const keywords = names[mode] || names.idle;
  return clips.find((clip) => keywords.some((word) => clip.name.toLowerCase().includes(word)));
}

function animationMode(data) {
  if (data.deathTimer > 0) return 'death';
  if (data.hurtTimer > 0) return 'hurt';
  if (data.attackTimer > 0 || data.telegraphTimer > 0) return 'attack';
  return data.moving ? 'walk' : 'idle';
}

export async function attachKayKitSkeletonModel(enemy) {
  if (!enemy || !enemy.userData) return null;
  const gltf = await loadSkeletonAsset();
  const model = cloneSkinnedModel(gltf.scene);
  normalizeModel(model);

  const root = new THREE.Group();
  root.add(model);
  root.position.y = 0;
  enemy.add(root);

  const data = enemy.userData;
  data.kaykitSkeletonRoot = root;
  data.kaykitSkeletonMixer = new THREE.AnimationMixer(model);
  data.kaykitSkeletonClips = gltf.animations || [];
  data.kaykitSkeletonActions = new Map();
  data.kaykitSkeletonCurrentAction = null;
  data.kaykitSkeletonAnimTime = 0;

  for (const clip of data.kaykitSkeletonClips) {
    const action = data.kaykitSkeletonMixer.clipAction(clip);
    if (/death|die|dead/i.test(clip.name)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    data.kaykitSkeletonActions.set(clip.name, action);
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
  if (clips.length && actions) {
    const mode = animationMode(data);
    const clip = clipForMode(clips, mode) || (mode === 'idle' ? clips[0] : null);
    const nextAction = clip ? actions.get(clip.name) : null;
    if (nextAction && nextAction !== data.kaykitSkeletonCurrentAction) {
      if (data.kaykitSkeletonCurrentAction) {
        data.kaykitSkeletonCurrentAction.fadeOut(0.12);
      }
      nextAction.reset();
      nextAction.fadeIn(0.12).play();
      data.kaykitSkeletonCurrentAction = nextAction;
    }
    data.kaykitSkeletonMixer?.update(delta);
    return;
  }

  const t = data.kaykitSkeletonAnimTime;
  root.position.y = Math.sin(t * (data.moving ? 8 : 2.6)) * (data.moving ? 0.035 : 0.018);
  root.rotation.z = data.moving ? Math.sin(t * 4) * 0.025 : Math.sin(t * 1.5) * 0.012;
}

export function resetKayKitSkeletonAnimation(data) {
  if (!data?.kaykitSkeletonRoot) return;
  data.kaykitSkeletonMixer?.stopAllAction();
  data.kaykitSkeletonCurrentAction = null;
  data.kaykitSkeletonAnimTime = 0;
  data.kaykitSkeletonRoot.position.set(0, 0, 0);
  data.kaykitSkeletonRoot.rotation.set(0, 0, 0);
}
