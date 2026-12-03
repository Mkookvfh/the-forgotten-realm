import * as THREE from 'three';

const BASE_URL = import.meta.env?.BASE_URL || '/';
const SKYBOX_ROOT = BASE_URL + 'assets/skyboxes/kenney/';
const MANIFEST_URL = SKYBOX_ROOT + 'asset-manifest.json';

function fileName(path) {
  return String(path).split('/').pop().toLowerCase();
}

function findPanoramas(files) {
  const images = files.filter(path => /\.(png|jpe?g|webp)$/i.test(path));
  const usable = images.filter(path => !/(sample|preview|contact|tilemap)/i.test(fileName(path)));
  const candidates = usable.length ? usable : images;
  const pick = (name) => candidates.find(path => fileName(path).includes(name)) || null;

  return {
    day: pick('day'),
    morning: pick('morning'),
    night: pick('night') || pick('space') || pick('alien')
  };
}

/**
 * Loads Kenney's committed panoramic sky images when the asset preparation
 * workflow has unpacked them. The procedural sky remains the fallback.
 */
export function createKenneySkybox({ material, onStatus } = {}) {
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  let currentMode = '';
  let activeTexture = null;
  let activePath = '';
  let failedMode = '';
  let disposed = false;

  function loadTexture(path) {
    if (!path) return Promise.reject(new Error('Sky panorama not found'));
    if (cache.has(path)) return cache.get(path);

    const promise = new Promise((resolve, reject) => {
      loader.load(SKYBOX_ROOT + path, texture => {
        const image = texture.image;
        if (!image || image.width / Math.max(image.height, 1) < 1.5) {
          texture.dispose();
          reject(new Error('Sky image is not panoramic'));
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        resolve(texture);
      }, undefined, reject);
    });
    cache.set(path, promise);
    return promise;
  }

  const ready = fetch(MANIFEST_URL)
    .then(response => {
      if (!response.ok) throw new Error('Skybox manifest unavailable');
      return response.json();
    })
    .then(manifest => {
      const panoramas = findPanoramas(Array.isArray(manifest.files) ? manifest.files : []);
      if (!panoramas.day && !panoramas.morning && !panoramas.night) {
        throw new Error('No panorama images in Kenney skybox pack');
      }
      onStatus?.('ready');
      return panoramas;
    })
    .catch(error => {
      onStatus?.('fallback', error);
      return null;
    });

  async function update(sun) {
    const mode = sun > 0.58 ? 'day'
      : sun > 0.18 ? 'morning'
      : 'night';
    if (mode === currentMode || mode === failedMode) return;
    currentMode = mode;

    const panoramas = await ready;
    if (disposed || !panoramas || !material?.uniforms?.uPanorama) return;

    const path = panoramas[mode] || panoramas.day || panoramas.morning || panoramas.night;
    if (!path) return;

    try {
      const texture = await loadTexture(path);
      if (disposed) return;
      if (currentMode !== mode) {
        if (texture !== activeTexture) {
          cache.delete(path);
          texture.dispose();
        }
        return;
      }
      failedMode = '';
      const previousTexture = activeTexture;
      const previousPath = activePath;
      material.uniforms.uPanorama.value = texture;
      material.uniforms.uUsePanorama.value = 1;
      activeTexture = texture;
      activePath = path;
      if (previousTexture && previousTexture !== texture) {
        previousTexture.dispose();
        cache.delete(previousPath);
      }
    } catch (error) {
      cache.delete(path);
      if (currentMode === mode) failedMode = mode;
      onStatus?.('fallback', error);
    }
  }

  function dispose() {
    disposed = true;
    for (const promise of cache.values()) {
      promise.then(texture => {
        if (texture !== activeTexture) texture.dispose();
      }).catch(() => {});
    }
    cache.clear();
    activeTexture?.dispose();
    activeTexture = null;
    activePath = '';
    if (material?.uniforms?.uPanorama) {
      material.uniforms.uPanorama.value = null;
      material.uniforms.uUsePanorama.value = 0;
    }
  }

  return { update, dispose, ready };
}
