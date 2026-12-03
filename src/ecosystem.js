import * as THREE from 'three';
import { corpseStage } from './world-life.js';

// Carrion layer of the world: animals that die leave a corpse that rots in
// stages, and vultures fly down to scavenge the freshest ones.
export function createEcosystem({ scene, getHeight = () => 0, toast = () => {} }) {
  const corpses = [];
  const vultures = [];
  const MAX_VULTURES = 4;
  let nextVultureId = 1;

  const fleshMat = new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: .95 });
  const darkFleshMat = new THREE.MeshStandardMaterial({ color: 0x4b3528, roughness: 1 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8d2bd, roughness: .8 });
  const featherMat = new THREE.MeshBasicMaterial({ color: 0x2c2a2e });
  const vultureHeadMat = new THREE.MeshStandardMaterial({ color: 0xa8664a, roughness: .9 });
  const groundMat = new THREE.MeshBasicMaterial({ color: 0x2a1f18, transparent: true, opacity: .28, depthWrite: false });

  const bodyGeo = new THREE.CapsuleGeometry(.28, .62, 3, 8);
  const headGeo = new THREE.SphereGeometry(.2, 8, 6);
  const antlerGeo = new THREE.ConeGeometry(.05, .38, 5);
  const boneGeo = new THREE.BoxGeometry(.1, .6, .1);
  const patchGeo = new THREE.CircleGeometry(.85, 14);
  const vultureBodyGeo = new THREE.SphereGeometry(.18, 7, 5);
  const vultureHeadGeo = new THREE.SphereGeometry(.11, 6, 5);
  const vultureWingGeo = new THREE.BufferGeometry();
  vultureWingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, -.85, -.05, -.16, -.22, -.02, .12
  ], 3));
  vultureWingGeo.setIndex([0, 1, 2]);
  vultureWingGeo.computeVertexNormals();

  function terrainY(x, z) {
    const height = getHeight(x, z);
    return Number.isFinite(height) ? height : 0;
  }

  function buildCorpse(x, z) {
    const group = new THREE.Group();
    group.name = 'AnimalCorpse';
    const y = terrainY(x, z);
    group.position.set(x, y, z);
    group.rotation.y = Math.random() * Math.PI * 2;

    const patch = new THREE.Mesh(patchGeo, groundMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = .03;
    group.add(patch);

    const flesh = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, fleshMat);
    body.rotation.z = Math.PI / 2;
    body.position.y = .3;
    body.castShadow = true;
    flesh.add(body);
    const head = new THREE.Mesh(headGeo, darkFleshMat);
    head.position.set(.5, .34, 0);
    head.castShadow = true;
    flesh.add(head);
    for (const side of [-1, 1]) {
      const antler = new THREE.Mesh(antlerGeo, boneMat);
      antler.position.set(.56, .56, side * .12);
      antler.rotation.z = side * .28;
      flesh.add(antler);
      for (const legZ of [-.16, .16]) {
        const leg = new THREE.Mesh(boneGeo, darkFleshMat);
        leg.scale.set(.5, .55, .5);
        leg.position.set(-.35, .22, legZ);
        leg.rotation.z = .5;
        flesh.add(leg);
      }
    }
    group.add(flesh);

    const bones = new THREE.Group();
    bones.visible = false;
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(boneGeo, boneMat);
      rib.scale.set(.6, .7, .6);
      rib.position.set(-.2 + i * .16, .16, 0);
      rib.rotation.z = Math.PI / 2 * .92;
      bones.add(rib);
    }
    const skull = new THREE.Mesh(headGeo, boneMat);
    skull.scale.setScalar(.7);
    skull.position.set(.5, .16, 0);
    bones.add(skull);
    group.add(bones);

    scene.add(group);
    return {
      mesh: group, flesh, bones, patch, x, z, y,
      age: 0, stage: 'fresh', vultures: 0, noted: false, source: 'player'
    };
  }

  function spawnCorpse(x, z, source = 'player') {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    // Reuse an existing carcass instead of stacking bodies on one spot.
    const existing = corpses.find((corpse) => Math.hypot(corpse.x - x, corpse.z - z) < 1.2);
    if (existing) return existing;
    const corpse = buildCorpse(x, z);
    corpse.source = source;
    corpses.push(corpse);
    if (corpses.length > 8) {
      const oldest = corpses.shift();
      removeCorpse(oldest);
    }
    return corpse;
  }

  function removeCorpse(corpse) {
    scene.remove(corpse.mesh);
    corpse.mesh.traverse((part) => {
      if (part.geometry && part.geometry !== bodyGeo && part.geometry !== headGeo &&
        part.geometry !== antlerGeo && part.geometry !== boneGeo && part.geometry !== patchGeo) {
        part.geometry.dispose();
      }
    });
  }

  function buildVulture(corpse) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(vultureBodyGeo, featherMat);
    body.scale.set(1.3, .8, .75);
    group.add(body);
    const head = new THREE.Mesh(vultureHeadGeo, vultureHeadMat);
    head.position.set(.22, .06, 0);
    group.add(head);
    const left = new THREE.Mesh(vultureWingGeo, featherMat);
    const right = new THREE.Mesh(vultureWingGeo, featherMat);
    right.rotation.y = Math.PI;
    group.add(left, right);
    group.position.set(corpse.x + (Math.random() - .5) * 6, corpse.y + 14, corpse.z + (Math.random() - .5) * 6);
    scene.add(group);
    const vulture = {
      id: nextVultureId++, mesh: group, left, right,
      corpse, state: 'descend', peck: 0, life: 0,
      phase: Math.random() * Math.PI * 2
    };
    vultures.push(vulture);
    return vulture;
  }

  function removeVulture(vulture) {
    scene.remove(vulture.mesh);
  }

  function update(dt, playerPosition = null) {
    for (let i = corpses.length - 1; i >= 0; i--) {
      const corpse = corpses[i];
      corpse.age += dt;
      const stage = corpseStage(corpse.age);
      if (stage.id !== corpse.stage) {
        corpse.stage = stage.id;
        corpse.flesh.visible = stage.id !== 'bones';
        corpse.bones.visible = stage.id === 'bones';
        if (stage.id === 'rotting') {
          corpse.flesh.traverse((part) => {
            if (part.isMesh && part.material === fleshMat) part.material = darkFleshMat;
          });
          corpse.patch.material.opacity = .16;
        }
        if (stage.id === 'fresh' && !corpse.noted) {
          corpse.noted = true;
        }
      }
      if (stage.id === 'rotting') {
        corpse.flesh.scale.setScalar(Math.max(.55, 1 - (corpse.age - 45) / 160));
      }
      if (stage.expired) {
        removeCorpse(corpse);
        corpses.splice(i, 1);
        for (let v = vultures.length - 1; v >= 0; v--) {
          if (vultures[v].corpse === corpse) {
            removeVulture(vultures[v]);
            vultures.splice(v, 1);
          }
        }
      }
    }

    // Scavengers only bother with fresh carrion.
    for (const corpse of corpses) {
      if (corpse.stage !== 'fresh' || corpse.age < 3) continue;
      const swarm = vultures.filter((vulture) => vulture.corpse === corpse).length;
      if (swarm >= 2 || vultures.length >= MAX_VULTURES) continue;
      if (Math.random() < dt * .55) {
        buildVulture(corpse);
        if (!corpse.noted) {
          corpse.noted = true;
          toast('ฝูงแร้งบินลงมากินซากที่ทิ้งไว้');
        }
      }
    }

    for (let i = vultures.length - 1; i >= 0; i--) {
      const vulture = vultures[i];
      const corpse = vulture.corpse;
      if (!corpse || !corpses.includes(corpse)) {
        removeVulture(vulture);
        vultures.splice(i, 1);
        continue;
      }
      vulture.life += dt;
      const target = new THREE.Vector3(corpse.x, corpse.y + .42, corpse.z);
      const dx = target.x - vulture.mesh.position.x;
      const dz = target.z - vulture.mesh.position.z;
      const distance = Math.hypot(dx, dz);

      if (vulture.state === 'descend') {
        const step = Math.min(distance, dt * 4.2);
        if (distance > .001) {
          vulture.mesh.position.x += dx / distance * step;
          vulture.mesh.position.z += dz / distance * step;
        }
        vulture.mesh.position.y += (target.y - vulture.mesh.position.y) * Math.min(1, dt * 1.6);
        vulture.mesh.rotation.y = Math.atan2(dx, dz);
        if (distance < 1 && Math.abs(vulture.mesh.position.y - target.y) < .5) {
          vulture.state = 'peck';
          vulture.peck = 0;
        }
      } else {
        vulture.peck += dt;
        vulture.mesh.position.y = target.y + Math.abs(Math.sin(vulture.peck * 4.5)) * .12;
        vulture.mesh.rotation.y = Math.atan2(corpse.x - vulture.mesh.position.x, corpse.z - vulture.mesh.position.z);
        // Pecking hastens the decay of the carcass.
        corpse.age += dt * .8;
        if (vulture.peck > 14) {
          vulture.state = 'leave';
        }
      }

      if (vulture.state === 'leave') {
        vulture.mesh.position.y += dt * 5.5;
        vulture.mesh.position.x += dx > 0 ? -dt * .6 : dt * .6;
        if (vulture.mesh.position.y > target.y + 16) {
          removeVulture(vulture);
          vultures.splice(i, 1);
          continue;
        }
      }

      const flap = vulture.state === 'peck'
        ? Math.sin(vulture.peck * 9) * .12
        : Math.sin(performance.now() * .012 + vulture.phase) * .55;
      vulture.left.rotation.z = flap;
      vulture.right.rotation.z = -flap;
    }

    if (playerPosition) {
      // Never leave a carcass or bird stranded across the map from the player.
      for (let i = corpses.length - 1; i >= 0; i--) {
        const corpse = corpses[i];
        if (Math.hypot(corpse.x - playerPosition.x, corpse.z - playerPosition.z) > 260) {
          removeCorpse(corpse);
          corpses.splice(i, 1);
        }
      }
    }
  }

  function dispose() {
    for (const corpse of corpses) removeCorpse(corpse);
    for (const vulture of vultures) removeVulture(vulture);
    corpses.length = 0;
    vultures.length = 0;
    fleshMat.dispose();
    darkFleshMat.dispose();
    boneMat.dispose();
    featherMat.dispose();
    vultureHeadMat.dispose();
    groundMat.dispose();
    bodyGeo.dispose();
    headGeo.dispose();
    antlerGeo.dispose();
    boneGeo.dispose();
    patchGeo.dispose();
    vultureBodyGeo.dispose();
    vultureHeadGeo.dispose();
    vultureWingGeo.dispose();
  }

  return {
    spawnCorpse,
    update,
    dispose,
    countCorpses: () => corpses.length,
    countVultures: () => vultures.length
  };
}
