/* ==========================================================================
   YEP Three.js r128 High-Craft 3D Model, Environment & Performance Engine
   - Shared Geometry & Material Pools (zero per-entity geometry allocation!)
   - Stylized Chibi/Party 3D Characters, Sculpted Lathe Koi Fish, Luxury Cards
   - Procedural Sky Domes, Stage Rings, Instanced Trees & Confetti
   - Zero-DOM-Reflow 2D Canvas Name-Tag Overlay (60 FPS even with 100+ players)
   ========================================================================== */
(function (global) {
  'use strict';

  const textureCache = new Map();
  const geoCache = new Map();
  const matCache = new Map();
  const glbCache = new Map();
  const glbPromises = new Map();
  const inlineScriptPromises = new Map();
  const activeMixers = [];

  const MODEL_SPECS = {
    robot: { url: 'assets/models/RobotExpressive.glb', height: 3.2, rotY: 0, clipPref: ['Running', 'Walking', 'Dance', 'Idle'] },
    soldier: { url: 'assets/models/Soldier.glb', height: 2.85, rotY: Math.PI, clipPref: ['Run', 'Walk', 'Idle'] },
    human: { url: 'assets/models/CesiumMan.glb', height: 2.75, rotY: 0, clipPref: [''] },
    flamingo: { url: 'assets/models/Flamingo.glb', height: 1.9, rotY: 0, clipPref: [''] },
    duck: { url: 'assets/models/Duck.glb', height: 2.1, rotY: -Math.PI / 2, clipPref: [''] },
    fox: { url: 'assets/models/Fox.glb', height: 2.3, rotY: 0, clipPref: ['Run', 'Walk', 'Survey'] },
    parrot: { url: 'assets/models/Parrot.glb', height: 2.0, rotY: 0, clipPref: [''] },
    stork: { url: 'assets/models/Stork.glb', height: 2.1, rotY: 0, clipPref: [''] },
    truck: { url: 'assets/models/CesiumMilkTruck.glb', height: 2.5, rotY: 0, clipPref: [''] },
    horse: { url: 'assets/models/Horse.glb', height: 2.75, rotY: 0, clipPref: [''] },
    // Arcade CC0/MIT 3D GLB pack
    drone:          { url: 'assets/models/arcade/drone.glb',          height: 1.6, rotY: Math.PI, clipPref: [''] },
    evtol:          { url: 'assets/models/arcade/evtol.glb',          height: 1.9, rotY: Math.PI, clipPref: [''] },
    craft_cargoA:   { url: 'assets/models/arcade/craft_cargoA.glb',   height: 2.2, rotY: Math.PI, clipPref: [''] },
    craft_cargoB:   { url: 'assets/models/arcade/craft_cargoB.glb',   height: 5.5, rotY: 0, clipPref: [''] },
    craft_racer:    { url: 'assets/models/arcade/craft_racer.glb',    height: 1.8, rotY: 0, clipPref: [''] },
    craft_speederC: { url: 'assets/models/arcade/craft_speederC.glb', height: 1.8, rotY: 0, clipPref: [''] },
    craft_miner:    { url: 'assets/models/arcade/craft_miner.glb',    height: 3.0, rotY: 0, clipPref: [''] },
    turret_double:  { url: 'assets/models/arcade/turret_double.glb',  height: 3.4, rotY: 0, clipPref: [''] },
    turret_single:  { url: 'assets/models/arcade/turret_single.glb',  height: 3.2, rotY: 0, clipPref: [''] },
    radar_dish:     { url: 'assets/models/arcade/radar_dish.glb',     height: 6.2, rotY: 0, clipPref: [''] },
    hangar_large:   { url: 'assets/models/arcade/hangar_large.glb',   height: 11.0, rotY: 0, clipPref: [''] },
    hangar_round:   { url: 'assets/models/arcade/hangar_round.glb',   height: 8.5, rotY: 0, clipPref: [''] },
    hangar_small:   { url: 'assets/models/arcade/hangar_small.glb',   height: 6.5, rotY: 0, clipPref: [''] },
    military_truck: { url: 'assets/models/arcade/military_truck.glb', height: 3.4, rotY: 0, clipPref: [''] },
    rover:          { url: 'assets/models/arcade/rover.glb',          height: 2.8, rotY: 0, clipPref: [''] },
    tank:           { url: 'assets/models/arcade/tank.glb',           height: 3.8, rotY: 0, clipPref: [''] },
    crystal_a:      { url: 'assets/models/arcade/crystal_a.glb',      height: 4.0, rotY: 0, clipPref: [''] },
    crystal_b:      { url: 'assets/models/arcade/crystal_b.glb',      height: 3.2, rotY: 0, clipPref: [''] },
    generator:      { url: 'assets/models/arcade/generator.glb',      height: 3.2, rotY: 0, clipPref: [''] },
    wireless_tower: { url: 'assets/models/arcade/wireless_tower.glb', height: 6.8, rotY: 0, clipPref: [''] },
    alien_boss:     { url: 'assets/models/arcade/alien_boss.glb',     height: 4.5, rotY: 0, clipPref: [''] },
    cyber_drone:    { url: 'assets/models/arcade/cyber_drone.glb',    height: 2.3, rotY: 0, clipPref: ['Flying', 'Idle', ''] },
    cyber_boss:     { url: 'assets/models/arcade/cyber_boss.glb',     height: 4.8, rotY: 0, clipPref: ['Run', 'Walk', 'Idle', ''] },
    cyber_server:   { url: 'assets/models/arcade/cyber_server.glb',   height: 7.2, rotY: 0, clipPref: [''] },
    fish_koi:       { url: 'assets/models/arcade/fish_koi.glb',       height: 2.6, rotY: Math.PI / 2, fitMaxDim: true, clipPref: ['Swim', ''] },
    fish_snapper:   { url: 'assets/models/arcade/fish_snapper.glb',   height: 2.6, rotY: Math.PI / 2, fitMaxDim: true, clipPref: ['Swim', ''] },
    fish_puffer:    { url: 'assets/models/arcade/fish_puffer.glb',    height: 2.7, rotY: Math.PI / 2, fitMaxDim: true, clipPref: ['Swim', ''] },
    fish_gold:      { url: 'assets/models/arcade/fish_gold.glb',      height: 2.7, rotY: Math.PI / 2, fitMaxDim: true, clipPref: ['Swim', ''] },
    fruit_melon:    { url: 'assets/models/arcade/fruit_melon.glb',    height: 2.6, rotY: 0, fitMaxDim: true, clipPref: [''] },
    fruit_orange:   { url: 'assets/models/arcade/fruit_orange.glb',   height: 2.4, rotY: 0, fitMaxDim: true, clipPref: [''] },
  };

  function isFileProtocol() {
    try {
      return Boolean(global.location && global.location.protocol === 'file:');
    } catch (_) {
      return false;
    }
  }

  function decodeBase64ToArrayBuffer(b64) {
    const bin = global.atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function loadInlineScript(key) {
    if (global.__YEP_GLB_B64 && global.__YEP_GLB_B64[key]) {
      return Promise.resolve(global.__YEP_GLB_B64[key]);
    }
    if (inlineScriptPromises.has(key)) return inlineScriptPromises.get(key);
    const p = new Promise((resolve) => {
      if (typeof document === 'undefined' || !document.head) {
        resolve(null);
        return;
      }
      const script = document.createElement('script');
      script.src = 'assets/models/inline/' + key + '.glb.js';
      script.async = true;
      script.onload = () => {
        const b64 = (global.__YEP_GLB_B64 && global.__YEP_GLB_B64[key]) || null;
        if (global.__YEP_GLB_B64 && b64) delete global.__YEP_GLB_B64[key];
        resolve(b64);
      };
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
    inlineScriptPromises.set(key, p);
    return p;
  }

  function finalizeGltf(key, spec, gltf) {
    const THREE = global.THREE;
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const refDim = spec.fitMaxDim ? Math.max(0.01, size.x, size.y, size.z) : Math.max(0.01, size.y);
    const normScale = spec.height / refDim;
    const offsetY = -box.min.y * normScale;
    const entry = {
      key,
      scene: root,
      animations: gltf.animations || [],
      normScale,
      offsetX: -center.x * normScale,
      offsetY,
      offsetZ: -center.z * normScale,
      centerOffsetY: -center.y * normScale,
      rotY: spec.rotY || 0,
      clipPref: spec.clipPref || [],
    };
    glbCache.set(key, entry);
    return entry;
  }

  function preloadModel(key) {
    if (glbCache.has(key)) return Promise.resolve(glbCache.get(key));
    if (glbPromises.has(key)) return glbPromises.get(key);
    const spec = MODEL_SPECS[key];
    if (!spec || typeof global.THREE === 'undefined' || !global.THREE.GLTFLoader) {
      return Promise.resolve(null);
    }
    const THREE = global.THREE;
    const loader = new THREE.GLTFLoader();
    const p = new Promise((resolve) => {
      if (isFileProtocol()) {
        // Zero-CORS offline .glb loading via lazy <script> wrapper (works directly on file://!)
        loadInlineScript(key).then((b64) => {
          if (!b64) { resolve(null); return; }
          try {
            const buf = decodeBase64ToArrayBuffer(b64);
            loader.parse(
              buf,
              '',
              (gltf) => resolve(finalizeGltf(key, spec, gltf)),
              () => resolve(null)
            );
          } catch (_) {
            resolve(null);
          }
        });
        return;
      }
      loader.load(
        spec.url,
        (gltf) => resolve(finalizeGltf(key, spec, gltf)),
        undefined,
        () => resolve(null)
      );
    });
    glbPromises.set(key, p);
    return p;
  }

  function preloadModels(keys) {
    return Promise.all((keys || []).map(preloadModel));
  }

  function updateMixers(dt) {
    const safeDt = Math.min(Number(dt) || 0.016, 0.05);
    for (let i = activeMixers.length - 1; i >= 0; i--) {
      const m = activeMixers[i];
      if (!m.owner || !m.owner.parent) {
        activeMixers.splice(i, 1);
        continue;
      }
      if (!m.owner.visible) continue;
      m.mixer.update(safeDt * (m.speed || 1));
    }
  }

  function clearMixers() {
    activeMixers.length = 0;
  }

  function attachPropToGroup(holder, propType) {
    const THREE = global.THREE;
    const propPivot = new THREE.Group();
    propPivot.position.set(0.58, 1.35, 0.36);
    if (propType === 'beer') {
      const mugGlass = new THREE.Mesh(
        cachedGeo('geo:mugGlass', () => new THREE.CylinderGeometry(0.22, 0.19, 0.48, 12)),
        cachedMat('mat:mugAmber', () => new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.2 }))
      );
      const foam = new THREE.Mesh(
        cachedGeo('geo:mugFoam', () => new THREE.SphereGeometry(0.23, 10, 8)),
        cachedMat('mat:mugFoam', () => new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.7 }))
      );
      foam.scale.set(1, 0.55, 1);
      foam.position.y = 0.25;
      propPivot.add(mugGlass, foam);
    } else if (propType === 'pan') {
      const panMat = cachedMat('mat:panSteel', () => new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.88 }));
      const goldTrimMat = cachedMat('trim:gold', () => new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 }));
      const handle = new THREE.Mesh(cachedGeo('geo:panHandle', () => new THREE.CylinderGeometry(0.055, 0.055, 0.72, 8)), panMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.32;
      const head = new THREE.Mesh(cachedGeo('geo:panHead', () => new THREE.CylinderGeometry(0.46, 0.42, 0.12, 16)), panMat);
      head.position.z = 0.92;
      const rim = new THREE.Mesh(cachedGeo('geo:panRim', () => new THREE.TorusGeometry(0.45, 0.04, 8, 18)), goldTrimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.05, 0.92);
      propPivot.add(handle, head, rim);
    }
    holder.add(propPivot);
    return propPivot;
  }

  // ── Pure Three.js r128 Vertex-Color Geometry Merger (Turns N-part models into 1 Draw Call!) ──
  function mergeColoredParts(parts) {
    const THREE = global.THREE;
    const expanded = [];
    let totalVerts = 0;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const vPos = new THREE.Vector3();
    const vScale = new THREE.Vector3();
    const col = new THREE.Color();

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p || !p.geo) continue;
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      vPos.set(p.pos ? p.pos[0] : 0, p.pos ? p.pos[1] : 0, p.pos ? p.pos[2] : 0);
      eul.set(p.rot ? p.rot[0] : 0, p.rot ? p.rot[1] : 0, p.rot ? p.rot[2] : 0);
      q.setFromEuler(eul);
      vScale.set(p.scale ? p.scale[0] : 1, p.scale ? p.scale[1] : 1, p.scale ? p.scale[2] : 1);
      m4.compose(vPos, q, vScale);
      g.applyMatrix4(m4);
      if (!g.attributes.normal) g.computeVertexNormals();
      const posArr = g.attributes.position.array;
      const normArr = g.attributes.normal.array;
      const count = g.attributes.position.count;
      col.set(p.color != null ? p.color : 0xffffff);
      expanded.push({ posArr, normArr, count, r: col.r, g: col.g, b: col.b });
      totalVerts += count;
      g.dispose();
    }

    const outPos = new Float32Array(totalVerts * 3);
    const outNorm = new Float32Array(totalVerts * 3);
    const outCol = new Float32Array(totalVerts * 3);
    let off = 0;
    for (let i = 0; i < expanded.length; i++) {
      const e = expanded[i];
      outPos.set(e.posArr, off);
      outNorm.set(e.normArr, off);
      for (let v = 0; v < e.count; v++) {
        outCol[off + v * 3] = e.r;
        outCol[off + v * 3 + 1] = e.g;
        outCol[off + v * 3 + 2] = e.b;
      }
      off += e.count * 3;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(outCol, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  function createThemedCrowdLite(key, opts) {
    const THREE = global.THREE;
    const o = opts || {};
    const group = new THREE.Group();
    const scale = (o.scale || 1) * 0.92;
    const colHex = o.color != null ? o.color : 0xfbbf24;
    const saddleHex = o.saddleColor != null ? o.saddleColor : 0xef4444;
    const propKey = o.prop || '';
    const clipPlanes = Array.isArray(o.clippingPlanes) ? o.clippingPlanes : null;
    let vtxMat;
    if (clipPlanes || o.emissive != null) {
      vtxMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.4,
        metalness: 0.16,
        emissive: o.emissive != null ? new THREE.Color(o.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: o.emissiveIntensity != null ? o.emissiveIntensity : (o.emissive != null ? 0.35 : 0),
        clippingPlanes: clipPlanes || [],
        clipShadows: Boolean(clipPlanes),
        side: clipPlanes ? THREE.DoubleSide : THREE.FrontSide,
      });
    } else {
      vtxMat = cachedMat('mat:crowdVtxStd', () => new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.14,
      }));
    }

    // Build & cache ONE merged BufferGeometry per (key, colHex, prop) -> 1 SINGLE DRAW CALL per actor!
    const geoKey = `mergedLite:${key}:${colHex}:${propKey}:${key === 'horse' ? saddleHex : ''}`;
    const mergedGeo = cachedGeo(geoKey, () => {
      if (key === 'duck') {
        return mergeColoredParts([
          { geo: cachedGeo('p:sph10', () => new THREE.SphereGeometry(0.85, 8, 6)), color: 0xfde047, pos: [0, 0.65, 0], scale: [0.85, 0.72, 1.2] },
          { geo: cachedGeo('p:sph8', () => new THREE.SphereGeometry(0.5, 8, 6)), color: 0xfde047, pos: [0, 1.38, 0.55] },
          { geo: cachedGeo('p:beak', () => new THREE.ConeGeometry(0.22, 0.48, 6)), color: 0xf97316, pos: [0, 1.32, 1.05], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:ring12', () => new THREE.TorusGeometry(0.92, 0.18, 6, 12)), color: colHex, pos: [0, 0.42, 0], rot: [Math.PI / 2, 0, 0] },
        ]);
      }
      if (key === 'fox') {
        return mergeColoredParts([
          { geo: cachedGeo('p:foxB', () => new THREE.BoxGeometry(0.75, 0.72, 1.65)), color: colHex, pos: [0, 0.95, 0] },
          { geo: cachedGeo('p:foxH', () => new THREE.ConeGeometry(0.45, 0.9, 6)), color: colHex, pos: [0, 1.32, 1.02], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:foxT', () => new THREE.ConeGeometry(0.28, 1.05, 6)), color: 0xfff7ed, pos: [0, 1.15, -1.1], rot: [-Math.PI / 2.4, 0, 0] },
          { geo: cachedGeo('p:foxL', () => new THREE.BoxGeometry(0.2, 0.62, 0.2)), color: 0x1e293b, pos: [-0.24, 0.31, 0.52] },
          { geo: cachedGeo('p:foxL', () => new THREE.BoxGeometry(0.2, 0.62, 0.2)), color: 0x1e293b, pos: [0.24, 0.31, 0.52] },
          { geo: cachedGeo('p:foxL', () => new THREE.BoxGeometry(0.2, 0.62, 0.2)), color: 0x1e293b, pos: [-0.24, 0.31, -0.52] },
          { geo: cachedGeo('p:foxL', () => new THREE.BoxGeometry(0.2, 0.62, 0.2)), color: 0x1e293b, pos: [0.24, 0.31, -0.52] },
        ]);
      }
      if (key === 'parrot' || key === 'stork' || key === 'flamingo') {
        return mergeColoredParts([
          { geo: cachedGeo('p:birdB', () => new THREE.ConeGeometry(0.45, 1.5, 6)), color: colHex, pos: [0, 1.0, 0], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:birdW', () => new THREE.BoxGeometry(1.6, 0.1, 0.65)), color: colHex, pos: [-0.75, 1.05, 0], rot: [0, 0, 0.18] },
          { geo: cachedGeo('p:birdW', () => new THREE.BoxGeometry(1.6, 0.1, 0.65)), color: colHex, pos: [0.75, 1.05, 0], rot: [0, 0, -0.18] },
        ]);
      }
      if (key === 'truck') {
        return mergeColoredParts([
          { geo: cachedGeo('p:trkCargo', () => new THREE.BoxGeometry(1.4, 1.25, 2.2)), color: colHex, pos: [0, 1.1, -0.35] },
          { geo: cachedGeo('p:trkCab', () => new THREE.BoxGeometry(1.3, 0.95, 0.95)), color: 0xfbbf24, pos: [0, 0.92, 1.12] },
          { geo: cachedGeo('p:trkBase', () => new THREE.BoxGeometry(1.48, 0.32, 3.2)), color: 0x1e293b, pos: [0, 0.32, 0.15] },
        ]);
      }
      if (key === 'horse') {
        const legG = cachedGeo('p:hLeg', () => new THREE.BoxGeometry(0.18, 1.12, 0.2));
        return mergeColoredParts([
          { geo: cachedGeo('p:hTorso', () => new THREE.BoxGeometry(0.76, 0.82, 2.15)), color: colHex, pos: [0, 1.48, 0] },
          { geo: cachedGeo('p:hNeck', () => new THREE.BoxGeometry(0.42, 0.95, 0.52)), color: colHex, pos: [0, 2.08, 0.95], rot: [0.42, 0, 0] },
          { geo: cachedGeo('p:hHead', () => new THREE.BoxGeometry(0.36, 0.38, 0.85)), color: colHex, pos: [0, 2.42, 1.42], rot: [0.25, 0, 0] },
          { geo: cachedGeo('p:hTail', () => new THREE.ConeGeometry(0.18, 0.95, 6)), color: 0x1e293b, pos: [0, 1.42, -1.32], rot: [-0.8, 0, 0] },
          { geo: cachedGeo('p:hSaddle', () => new THREE.BoxGeometry(0.84, 0.28, 0.85)), color: saddleHex, pos: [0, 1.85, -0.05] },
          { geo: legG, color: colHex, pos: [-0.24, 0.56, 0.78] },
          { geo: legG, color: colHex, pos: [0.24, 0.56, 0.78] },
          { geo: legG, color: colHex, pos: [-0.24, 0.56, -0.78] },
          { geo: legG, color: colHex, pos: [0.24, 0.56, -0.78] },
        ]);
      }
      if (key === 'fish_koi' || key === 'fish_snapper' || key === 'fish_puffer' || key === 'fish_gold') {
        const fishCol = key === 'fish_gold' ? 0xfbbf24 : key === 'fish_snapper' ? 0xf43f5e : key === 'fish_puffer' ? 0xf59e0b : 0xf97316;
        const finCol = key === 'fish_koi' ? 0xf8fafc : 0xfde047;
        const isPuffer = key === 'fish_puffer';
        return mergeColoredParts([
          { geo: cachedGeo('p:fBody', () => new THREE.SphereGeometry(0.95, 10, 8)), color: fishCol, pos: [0, 1.1, 0], scale: isPuffer ? [1.1, 1.0, 1.15] : [0.65, 0.75, 1.35] },
          { geo: cachedGeo('p:fTail', () => new THREE.ConeGeometry(0.62, 0.95, 5)), color: finCol, pos: [0, 1.1, -1.35], rot: [Math.PI / 2, 0, 0], scale: [0.35, 1, 1] },
          { geo: cachedGeo('p:fFin', () => new THREE.BoxGeometry(0.14, 0.52, 0.78)), color: finCol, pos: [0, 1.85, -0.05] },
          { geo: cachedGeo('p:fEye', () => new THREE.SphereGeometry(0.16, 6, 5)), color: 0x0f172a, pos: [-0.46, 1.24, 0.72] },
          { geo: cachedGeo('p:fEye', () => new THREE.SphereGeometry(0.16, 6, 5)), color: 0x0f172a, pos: [0.46, 1.24, 0.72] },
        ]);
      }
      if (key === 'fruit_melon' || key === 'fruit_orange') {
        const isMelon = key === 'fruit_melon';
        return mergeColoredParts([
          { geo: cachedGeo('p:frBall', () => new THREE.SphereGeometry(1.05, 12, 10)), color: isMelon ? 0x16a34a : 0xf97316, pos: [0, 1.1, 0], scale: isMelon ? [1.05, 1.15, 1.05] : [1.0, 0.95, 1.0] },
          { geo: cachedGeo('p:frLeaf', () => new THREE.BoxGeometry(0.45, 0.14, 0.28)), color: 0x22c55e, pos: [0.22, 2.18, 0], rot: [0, 0, -0.35] },
          { geo: cachedGeo('p:frStem', () => new THREE.CylinderGeometry(0.08, 0.1, 0.32, 6)), color: 0x713f12, pos: [0, 2.18, 0] },
        ]);
      }
      if (key === 'evtol') {
        return mergeColoredParts([
          { geo: cachedGeo('p:chBody', () => new THREE.BoxGeometry(1.5, 1.1, 2.8)), color: colHex || 0xf59e0b, pos: [0, 1.0, 0] },
          { geo: cachedGeo('p:chGlass', () => new THREE.SphereGeometry(0.76, 8, 6)), color: 0x38bdf8, pos: [0, 1.1, 1.15] },
          { geo: cachedGeo('p:chTail', () => new THREE.BoxGeometry(0.4, 0.45, 2.4)), color: 0x334155, pos: [0, 1.15, -2.3] },
          { geo: cachedGeo('p:chBlade', () => new THREE.BoxGeometry(5.2, 0.08, 0.28)), color: 0xe2e8f0, pos: [0, 1.85, 0] },
          { geo: cachedGeo('p:chBlade', () => new THREE.BoxGeometry(5.2, 0.08, 0.28)), color: 0xe2e8f0, pos: [0, 1.85, 0], rot: [0, Math.PI / 2, 0] },
        ]);
      }
      if (key === 'drone' || key === 'cyber_drone' || key.startsWith('craft_')) {
        const cBody = o.color != null ? colHex : (key === 'cyber_drone' ? 0xf43f5e : 0x38bdf8);
        return mergeColoredParts([
          { geo: cachedGeo('p:jetFus', () => new THREE.ConeGeometry(0.65, 2.8, 6)), color: cBody, pos: [0, 1.0, 0], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:jetWng', () => new THREE.BoxGeometry(3.2, 0.14, 0.95)), color: 0xe2e8f0, pos: [0, 0.96, -0.2] },
          { geo: cachedGeo('p:jetCock', () => new THREE.SphereGeometry(0.42, 8, 6)), color: 0x22d3ee, pos: [0, 1.25, 0.35] },
          { geo: cachedGeo('p:jetEng', () => new THREE.CylinderGeometry(0.32, 0.38, 0.5, 8)), color: 0xf97316, pos: [0, 0.98, -1.35], rot: [Math.PI / 2, 0, 0] },
        ]);
      }
      if (key === 'tank' || key === 'military_truck' || key === 'rover') {
        const cArm = o.color != null ? colHex : 0x475569;
        return mergeColoredParts([
          { geo: cachedGeo('p:tnkHull', () => new THREE.BoxGeometry(2.1, 0.95, 3.2)), color: cArm, pos: [0, 0.72, 0] },
          { geo: cachedGeo('p:tnkTrk', () => new THREE.BoxGeometry(0.45, 0.7, 3.4)), color: 0x0f172a, pos: [-1.1, 0.4, 0] },
          { geo: cachedGeo('p:tnkTrk', () => new THREE.BoxGeometry(0.45, 0.7, 3.4)), color: 0x0f172a, pos: [1.1, 0.4, 0] },
          { geo: cachedGeo('p:tnkTur', () => new THREE.BoxGeometry(1.3, 0.75, 1.45)), color: 0x64748b, pos: [0, 1.5, -0.1] },
          { geo: cachedGeo('p:tnkGun', () => new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6)), color: 0x94a3b8, pos: [0, 1.55, 1.4], rot: [Math.PI / 2, 0, 0] },
        ]);
      }
      if (key === 'turret_double' || key === 'turret_single') {
        return mergeColoredParts([
          { geo: cachedGeo('p:turBase', () => new THREE.CylinderGeometry(1.1, 1.35, 1.1, 8)), color: 0x334155, pos: [0, 0.55, 0] },
          { geo: cachedGeo('p:turHead', () => new THREE.BoxGeometry(1.2, 0.95, 1.4)), color: colHex || 0x38bdf8, pos: [0, 1.55, 0] },
          { geo: cachedGeo('p:turBar', () => new THREE.CylinderGeometry(0.14, 0.16, 1.8, 6)), color: 0xe2e8f0, pos: [-0.28, 1.6, 1.2], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:turBar', () => new THREE.CylinderGeometry(0.14, 0.16, 1.8, 6)), color: 0xe2e8f0, pos: [0.28, 1.6, 1.2], rot: [Math.PI / 2, 0, 0] },
        ]);
      }
      if (key === 'radar_dish' || key === 'wireless_tower') {
        return mergeColoredParts([
          { geo: cachedGeo('p:radMast', () => new THREE.CylinderGeometry(0.32, 0.75, 4.2, 8)), color: 0x475569, pos: [0, 2.1, 0] },
          { geo: cachedGeo('p:radDish', () => new THREE.ConeGeometry(1.6, 0.85, 12)), color: 0xe2e8f0, pos: [0, 4.5, 0.45], rot: [-Math.PI / 3, 0, 0] },
          { geo: cachedGeo('p:radTip', () => new THREE.SphereGeometry(0.32, 8, 6)), color: 0x22d3ee, pos: [0, 5.2, 0.7] },
        ]);
      }
      if (key.startsWith('hangar_') || key === 'generator' || key === 'cyber_server') {
        const hH = key === 'hangar_large' ? 7.5 : key === 'hangar_round' ? 5.8 : key === 'cyber_server' ? 5.6 : 3.2;
        return mergeColoredParts([
          { geo: cachedGeo('p:bldCore', () => new THREE.BoxGeometry(3.8, hH, 3.8)), color: 0x334155, pos: [0, hH / 2, 0] },
          { geo: cachedGeo('p:bldTrim', () => new THREE.BoxGeometry(4.0, 0.42, 4.0)), color: colHex || 0x22d3ee, pos: [0, hH * 0.78, 0] },
          { geo: cachedGeo('p:bldTop', () => new THREE.CylinderGeometry(1.4, 1.8, 0.9, 8)), color: 0x64748b, pos: [0, hH + 0.45, 0] },
        ]);
      }
      if (key === 'crystal_a' || key === 'crystal_b') {
        const cCol = o.color != null ? colHex : 0x22d3ee;
        return mergeColoredParts([
          { geo: cachedGeo('p:cryM', () => new THREE.ConeGeometry(0.85, 3.6, 5)), color: cCol, pos: [0, 1.8, 0] },
          { geo: cachedGeo('p:cryS', () => new THREE.ConeGeometry(0.52, 2.2, 5)), color: 0xa78bfa, pos: [0.72, 1.05, 0.35], rot: [0.15, 0, -0.32] },
          { geo: cachedGeo('p:cryS', () => new THREE.ConeGeometry(0.48, 1.9, 5)), color: 0x38bdf8, pos: [-0.68, 0.9, -0.28], rot: [-0.15, 0, 0.28] },
        ]);
      }
      if (key === 'alien_boss' || key === 'cyber_boss') {
        const bCol = o.color != null ? colHex : 0xf43f5e;
        return mergeColoredParts([
          { geo: cachedGeo('p:bsBody', () => new THREE.BoxGeometry(1.9, 2.2, 1.3)), color: bCol, pos: [0, 2.4, 0] },
          { geo: cachedGeo('p:bsHead', () => new THREE.SphereGeometry(0.75, 10, 8)), color: 0x1e293b, pos: [0, 3.9, 0] },
          { geo: cachedGeo('p:bsEye', () => new THREE.BoxGeometry(1.0, 0.26, 0.45)), color: 0x22d3ee, pos: [0, 3.95, 0.56] },
          { geo: cachedGeo('p:bsLeg', () => new THREE.BoxGeometry(0.55, 1.4, 0.65)), color: 0x334155, pos: [-0.55, 0.7, 0] },
          { geo: cachedGeo('p:bsLeg', () => new THREE.BoxGeometry(0.55, 1.4, 0.65)), color: 0x334155, pos: [0.55, 0.7, 0] },
          { geo: cachedGeo('p:bsArm', () => new THREE.BoxGeometry(0.5, 1.7, 0.55)), color: bCol, pos: [-1.35, 2.4, 0.2] },
          { geo: cachedGeo('p:bsArm', () => new THREE.BoxGeometry(0.5, 1.7, 0.55)), color: bCol, pos: [1.35, 2.4, 0.2] },
        ]);
      }
      // Human / Robot / Soldier stylized 1-draw-call character
      const isRobot = key === 'robot';
      const isSoldier = key === 'soldier';
      const torsoCol = isSoldier && o.color == null ? 0x3f6212 : colHex;
      const headCol = isRobot ? torsoCol : 0xffd5b5;
      const hairCol = isRobot ? 0x22d3ee : isSoldier ? 0x334155 : 0x1e293b;
      const parts = [
        { geo: cachedGeo('p:cLeg', () => new THREE.CylinderGeometry(0.16, 0.14, 0.78, 6)), color: 0x1e293b, pos: [-0.2, 0.39, 0] },
        { geo: cachedGeo('p:cLeg', () => new THREE.CylinderGeometry(0.16, 0.14, 0.78, 6)), color: 0x1e293b, pos: [0.2, 0.39, 0] },
        { geo: cachedGeo('p:cTorso', () => new THREE.CylinderGeometry(0.38, 0.44, 0.98, 8)), color: torsoCol, pos: [0, 1.24, 0] },
        { geo: cachedGeo('p:cArm', () => new THREE.CylinderGeometry(0.12, 0.11, 0.74, 6)), color: torsoCol, pos: [-0.52, 1.24, 0], rot: [0, 0, 0.22] },
        { geo: cachedGeo('p:cArm', () => new THREE.CylinderGeometry(0.12, 0.11, 0.74, 6)), color: torsoCol, pos: [0.52, 1.24, 0], rot: [0, 0, -0.22] },
        { geo: cachedGeo('p:cHead', () => new THREE.SphereGeometry(0.42, 8, 7)), color: headCol, pos: [0, 2.08, 0] },
        { geo: cachedGeo('p:cCap', () => new THREE.SphereGeometry(0.43, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52)), color: hairCol, pos: [0, 2.13, 0] },
      ];
      if (propKey === 'beer') {
        parts.push(
          { geo: cachedGeo('p:cBeer', () => new THREE.CylinderGeometry(0.2, 0.17, 0.44, 6)), color: 0xf59e0b, pos: [0.64, 1.05, 0.28] },
          { geo: cachedGeo('p:cFoam', () => new THREE.SphereGeometry(0.2, 6, 5)), color: 0xfffbeb, pos: [0.64, 1.28, 0.28], scale: [1, 0.55, 1] }
        );
      } else if (propKey === 'pan') {
        parts.push(
          { geo: cachedGeo('p:cPanH', () => new THREE.CylinderGeometry(0.05, 0.05, 0.65, 5)), color: 0x334155, pos: [0.64, 1.0, 0.35], rot: [Math.PI / 2, 0, 0] },
          { geo: cachedGeo('p:cPan', () => new THREE.CylinderGeometry(0.4, 0.38, 0.12, 8)), color: 0x1e293b, pos: [0.64, 1.0, 0.9] }
        );
      }
      return mergeColoredParts(parts);
    });

    const bodyMesh = new THREE.Mesh(mergedGeo, vtxMat);
    if (o.centerY) {
      if (!mergedGeo.boundingBox) mergedGeo.computeBoundingBox();
      if (mergedGeo.boundingBox) {
        const cy = (mergedGeo.boundingBox.min.y + mergedGeo.boundingBox.max.y) * 0.5;
        bodyMesh.position.y = -cy;
      }
    }
    group.add(bodyMesh);
    group.scale.setScalar(scale);

    // Provide safe lightweight dummy animation hooks so legacy scripts never throw if accessing .rotation
    const dummyJoint = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
    group.userData.leftLeg = dummyJoint();
    group.userData.rightLeg = dummyJoint();
    group.userData.leftArm = dummyJoint();
    group.userData.rightArm = dummyJoint();
    group.userData.head = dummyJoint();
    group.userData.outfitColor = colHex;
    group.userData.isMergedLite = true;
    return group;
  }

  function createGLBActor(key, opts) {
    const THREE = global.THREE;
    const o = opts || {};
    const group = new THREE.Group();
    const scale = o.scale || 1;

    // Automatic Crowd LOD: for large crowds (>48 players), keep heroes/bosses as full .glb
    // while switching crowd extras to lightweight matching shared-geometry models for 60 FPS!
    if ((o.crowdTotal || 0) > 48 && !o.forceGLB && !o.forceAnimate) {
      const lite = createThemedCrowdLite(key, {
        color: o.color,
        saddleColor: o.saddleColor,
        prop: o.prop,
        hat: o.hat,
        scale: scale,
      });
      if (o.extraRotY) lite.rotation.y = o.extraRotY;
      group.add(lite);
      group.userData = Object.assign(group.userData, lite.userData);
      group.userData.isCrowdLite = true;
      return group;
    }

    group.scale.setScalar(scale);

    // Baked soft contact shadow disc
    if (o.shadow !== false) {
      const shadowMat = cachedMat('mat:contactShadow', () => new THREE.MeshBasicMaterial({
        map: getProceduralTexture('contactShadow', { size: 64 }),
        transparent: true,
        depthWrite: false,
      }));
      const shadowDisc = new THREE.Mesh(cachedGeo('geo:shadowDisc', () => new THREE.PlaneGeometry(1.9, 1.9)), shadowMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.04;
      group.add(shadowDisc);
    }

    // Separate prop socket (never conflicts with arm/body animation!)
    const rightArmDummy = new THREE.Group();
    rightArmDummy.position.set(0.58, 1.5, 0.2);
    group.add(rightArmDummy);
    group.userData.rightArm = rightArmDummy;
    group.userData.leftArm = rightArmDummy;

    if (o.prop) {
      const p = attachPropToGroup(group, o.prop);
      group.userData.propPivot = p;
      if (o.prop === 'beer') group.userData.beer = p;
      if (o.prop === 'pan') group.userData.pan = p;
    }

    const modelHolder = new THREE.Group();
    group.add(modelHolder);
    let placeholderNode = null;

    function mountEntry(entry) {
      if (!entry) {
        // Keep themed placeholder if already mounted; otherwise mount matching themed fallback (NEVER wrong chibi human!)
        if (!placeholderNode) {
          const fb = createThemedCrowdLite(key, {
            color: o.color,
            saddleColor: o.saddleColor,
            hat: o.hat,
            scale: 1,
            centerY: o.centerY,
            clippingPlanes: o.clippingPlanes,
            emissive: o.emissive,
            emissiveIntensity: o.emissiveIntensity,
          });
          if (o.extraRotY) fb.rotation.y = o.extraRotY;
          modelHolder.add(fb);
          placeholderNode = fb;
        }
        return;
      }
      if (placeholderNode) {
        modelHolder.remove(placeholderNode);
        placeholderNode = null;
      }
      const cloned = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(entry.scene) : entry.scene.clone(true);
      cloned.scale.setScalar(entry.normScale);
      if (o.centerY) {
        cloned.position.set(entry.offsetX || 0, entry.centerOffsetY != null ? entry.centerOffsetY : 0, entry.offsetZ || 0);
      } else {
        cloned.position.set(entry.offsetX || 0, entry.offsetY, entry.offsetZ || 0);
      }
      cloned.rotation.y = entry.rotY + (o.extraRotY || 0);

      // Apply optional tint, emissive glow, or clipping planes cleanly while preserving textures & shading
      const tintColor = o.color != null ? new THREE.Color(o.color) : null;
      const clipPlanes = Array.isArray(o.clippingPlanes) ? o.clippingPlanes : null;
      const emColor = o.emissive != null ? new THREE.Color(o.emissive) : null;
      cloned.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = Boolean(o.castShadow);
        node.receiveShadow = Boolean(o.receiveShadow);
        if ((tintColor || clipPlanes || emColor || node.morphTargetInfluences) && node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          const nextMats = mats.map((baseMat) => {
            if (!baseMat || typeof baseMat.clone !== 'function') return baseMat;
            const buildMat = () => {
              const m = baseMat.clone();
              if (tintColor && m.color) {
                const blend = o.tintStrength != null ? o.tintStrength : (key === 'horse' ? 0.62 : key === 'robot' ? 0.52 : 0.34);
                m.color.lerp(tintColor, blend);
              }
              if (emColor && m.emissive) {
                m.emissive.copy(emColor);
                m.emissiveIntensity = o.emissiveIntensity != null ? o.emissiveIntensity : 0.35;
              }
              if (clipPlanes) {
                m.clippingPlanes = clipPlanes;
                m.clipShadows = true;
                m.side = THREE.DoubleSide;
              }
              if (node.morphTargetInfluences) m.morphTargets = true;
              return m;
            };
            // Cache tinted GLB materials by palette key (unless unique clippingPlanes are used) to eliminate shader-compile stutter on Start!
            if (clipPlanes) return buildMat();
            const matKey = `glbMat:${key}:${baseMat.uuid}:${tintColor ? tintColor.getHexString() : '-'}:${emColor ? emColor.getHexString() : '-'}:${o.emissiveIntensity ?? '-'}:${node.morphTargetInfluences ? 1 : 0}`;
            return cachedMat(matKey, buildMat);
          });
          node.material = Array.isArray(node.material) ? nextMats : nextMats[0];
        }
      });

      modelHolder.add(cloned);

      // Budgeted skeletal/morph animation mixer (caps active mixers to preserve 60 FPS on large crowds!)
      const qId = getQuality().id;
      const maxMixers = qId === 'low' ? 10 : qId === 'high' ? 40 : 22;
      if (entry.animations.length > 0 && (o.forceAnimate || activeMixers.length < maxMixers)) {
        const mixer = new THREE.AnimationMixer(cloned);
        let clip = entry.animations[0];
        const wanted = o.clip ? [o.clip, ...entry.clipPref] : entry.clipPref;
        for (let i = 0; i < wanted.length; i++) {
          const found = entry.animations.find((c) => c.name && c.name.toLowerCase().includes(wanted[i].toLowerCase()));
          if (found) { clip = found; break; }
        }
        const action = mixer.clipAction(clip);
        action.time = Math.random() * (clip.duration || 1);
        action.play();
        activeMixers.push({ owner: group, mixer, speed: o.animSpeed || 1 });
        group.userData.mixer = mixer;
      }
    }

    if (glbCache.has(key)) {
      mountEntry(glbCache.get(key));
    } else {
      // Mount instant themed 3D placeholder at t=0ms so actors are NEVER invisible while .glb downloads!
      placeholderNode = createThemedCrowdLite(key, {
        color: o.color,
        saddleColor: o.saddleColor,
        hat: o.hat,
        scale: 1,
        centerY: o.centerY,
        clippingPlanes: o.clippingPlanes,
        emissive: o.emissive,
        emissiveIntensity: o.emissiveIntensity,
      });
      if (o.extraRotY) placeholderNode.rotation.y = o.extraRotY;
      placeholderNode.userData.isPlaceholder = true;
      modelHolder.add(placeholderNode);
      preloadModel(key).then(mountEntry);
    }

    return group;
  }

  function getQuality(override) {
    if (override && typeof override === 'object') return override;
    if (global.YEP && typeof global.YEP.getQuality === 'function') {
      return global.YEP.getQuality();
    }
    return { id: 'balanced', maxDpr: 1.5, shadowMap: 1024, shadows: true, particles: 0.78 };
  }

  function cachedGeo(key, factory) {
    if (!geoCache.has(key)) geoCache.set(key, factory());
    return geoCache.get(key);
  }

  function cachedMat(key, factory) {
    if (!matCache.has(key)) matCache.set(key, factory());
    return matCache.get(key);
  }

  function configureRenderer(renderer, qualityOverride) {
    if (!renderer || typeof global.THREE === 'undefined') return renderer;
    const THREE = global.THREE;
    const q = getQuality(qualityOverride);

    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, q.maxDpr));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    // Use shadowMap only on High or when explicitly needed; Balanced uses fast contact shadows + 1024 key
    renderer.shadowMap.enabled = q.id === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    return renderer;
  }

  function configureDirectionalShadow(light, qualityOverride, frustum) {
    if (!light) return light;
    const q = getQuality(qualityOverride);
    light.castShadow = q.id === 'high';
    if (light.shadow) {
      light.shadow.mapSize.width = q.shadowMap;
      light.shadow.mapSize.height = q.shadowMap;
      light.shadow.bias = -0.0005;
      if ('normalBias' in light.shadow) light.shadow.normalBias = 0.02;
      if (frustum && light.shadow.camera) {
        light.shadow.camera.left = -frustum;
        light.shadow.camera.right = frustum;
        light.shadow.camera.top = frustum;
        light.shadow.camera.bottom = -frustum;
        light.shadow.camera.updateProjectionMatrix();
      }
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
    }
    return light;
  }

  function bindAutoQuality(renderer, shadowLights, frustum) {
    const lights = Array.isArray(shadowLights)
      ? shadowLights.filter(Boolean)
      : shadowLights
        ? [shadowLights]
        : [];
    const apply = (q) => {
      configureRenderer(renderer, q);
      lights.forEach((l) => configureDirectionalShadow(l, q, frustum));
    };
    global.addEventListener('yep:qualitychange', (e) => apply(e.detail));
    apply(getQuality());
    return apply;
  }

  // ── Cached Procedural Textures ──
  function getProceduralTexture(kind, opts) {
    if (typeof global.THREE === 'undefined') return null;
    const THREE = global.THREE;
    const options = opts || {};
    const key = kind + ':' + JSON.stringify(options);
    if (textureCache.has(key)) return textureCache.get(key);

    const size = options.size || 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (kind === 'contactShadow') {
      const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
      g.addColorStop(0, 'rgba(0,0,0,0.48)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      const t = new THREE.CanvasTexture(canvas);
      textureCache.set(key, t);
      return t;
    }

    if (kind === 'grass') {
      ctx.fillStyle = options.base || '#267339';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1400; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.fillStyle = Math.random() > 0.48 ? 'rgba(110,231,120,0.2)' : 'rgba(12,55,24,0.22)';
        ctx.fillRect(x, y, 2, 6 + Math.random() * 6);
      }
    } else if (kind === 'water') {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.5, '#0284c7');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(224,242,254,0.3)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 28; i++) {
        const y = (i / 28) * size;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + Math.sin((x / size) * Math.PI * 4 + i * 0.7) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    } else if (kind === 'wood') {
      ctx.fillStyle = options.base || '#4c3222';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,180,0.09)' : 'rgba(15,8,4,0.18)';
        ctx.fillRect(0, (i / 70) * size, size, 2 + Math.random() * 4);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      for (let y = 0; y < size; y += size / 4) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      }
    } else if (kind === 'office' || kind === 'marble') {
      ctx.fillStyle = options.base || '#1e293b';
      ctx.fillRect(0, 0, size, size);
      const step = size / 4;
      for (let gx = 0; gx < 4; gx++) {
        for (let gy = 0; gy < 4; gy++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(gx * step, gy * step, step, step);
        }
      }
      ctx.strokeStyle = options.line || 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
    } else if (kind === 'neonGrid') {
      ctx.fillStyle = options.base || '#090b1d';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = options.line || 'rgba(56,189,248,0.32)';
      ctx.lineWidth = 2;
      const step = size / 8;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
    } else if (kind === 'carpet') {
      ctx.fillStyle = options.base || '#6d1739';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(251,191,36,0.12)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#fbbf24');
      grad.addColorStop(0.5, '#fef08a');
      grad.addColorStop(1, '#d97706');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (options.repeat) tex.repeat.set(options.repeat[0], options.repeat[1]);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    textureCache.set(key, tex);
    return tex;
  }

  // ── Gradient Sky Dome (replaces ugly flat void background!) ──
  function createSkyDome(scene, preset) {
    const THREE = global.THREE;
    const themes = {
      daylight: ['#0284c7', '#38bdf8', '#e0f2fe'],
      sunset: ['#1e1b4b', '#7c2d12', '#fb923c'],
      moonlight: ['#030712', '#17153b', '#312e81'],
      forest: ['#0f291e', '#1e4d38', '#86efac'],
      gala: ['#09061a', '#241042', '#4c1d57'],
      office: ['#0f172a', '#1e293b', '#334155'],
    };
    const cols = themes[preset] || themes.gala;
    const key = 'sky:' + (preset || 'gala');
    let tex = textureCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 256;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, cols[0]);
      grad.addColorStop(0.52, cols[1]);
      grad.addColorStop(1, cols[2]);
      g.fillStyle = grad;
      g.fillRect(0, 0, 16, 256);
      tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      textureCache.set(key, tex);
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(900, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    dome.renderOrder = -10;
    scene.add(dome);
    return dome;
  }

  // ── Glowing Gala Stage Ring (frames arenas cleanly) ──
  function addStageRing(scene, radius, colorHex, y) {
    const THREE = global.THREE;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.35, 10, 64),
      new THREE.MeshBasicMaterial({ color: colorHex || 0xfbbf24 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y != null ? y : 0.15;
    scene.add(ring);
    return ring;
  }

  // ── Stylized High-Craft Chibi Character (Shared Geometries + Contact Shadow!) ──
  // Replaces crude 15-mesh stick figures with polished 6-mesh Fall-Guys/Party-Animals style models!
  const OUTFIT_PALETTE = [
    0xf43f5e, 0xf59e0b, 0x10b981, 0x0ea5e9, 0x8b5cf6,
    0xec4899, 0x14b8a6, 0xf97316, 0x6366f1, 0x22c55e,
    0x38bdf8, 0xeab308,
  ];
  const SKIN_TONES = [0xffdbac, 0xf1c27d, 0xffe0bd, 0xe0ac69];

  function createStyledCharacter(opts) {
    const THREE = global.THREE;
    const o = opts || {};
    const group = new THREE.Group();
    const scale = o.scale || 1;
    const outfitHex = o.color != null ? o.color : OUTFIT_PALETTE[Math.floor(Math.random() * OUTFIT_PALETTE.length)];
    const skinHex = o.skin != null ? o.skin : SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    const hairHex = o.hair != null ? o.hair : [0x1e293b, 0x451a03, 0x78350f, 0x312e81, 0xf59e0b][Math.floor(Math.random() * 5)];

    const outfitMat = cachedMat('outfit:' + outfitHex, () => new THREE.MeshStandardMaterial({ color: outfitHex, roughness: 0.42, metalness: 0.12 }));
    const skinMat = cachedMat('skin:' + skinHex, () => new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.55, metalness: 0.02 }));
    const hairMat = cachedMat('hair:' + hairHex, () => new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.45, metalness: 0.08 }));
    const eyeMat = cachedMat('eye:dark', () => new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.4 }));
    const goldTrimMat = cachedMat('trim:gold', () => new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.7 }));
    const shoeMat = cachedMat('shoe:dark', () => new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.15 }));

    // 1. Soft baked contact shadow (ZERO shadow-pass GPU cost!)
    const shadowMat = cachedMat('mat:contactShadow', () => new THREE.MeshBasicMaterial({
      map: getProceduralTexture('contactShadow', { size: 64 }),
      transparent: true,
      depthWrite: false,
    }));
    const shadowDisc = new THREE.Mesh(cachedGeo('geo:shadowDisc', () => new THREE.PlaneGeometry(1.75, 1.75)), shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.04;
    group.add(shadowDisc);

    // 2. Legs / Shoes (compact animated pivots)
    const legGeo = cachedGeo('geo:chibiLeg', () => new THREE.CylinderGeometry(0.19, 0.21, 0.72, 10));
    const leftLeg = new THREE.Mesh(legGeo, shoeMat);
    leftLeg.position.set(-0.24, 0.38, 0);
    const rightLeg = new THREE.Mesh(legGeo, shoeMat);
    rightLeg.position.set(0.24, 0.38, 0);
    group.add(leftLeg, rightLeg);

    // 3. Rounded Stylized Torso + Gold Collar Trim
    const torsoGeo = cachedGeo('geo:chibiTorso', () => new THREE.CylinderGeometry(0.46, 0.54, 1.05, 14));
    const torso = new THREE.Mesh(torsoGeo, outfitMat);
    torso.position.y = 1.18;
    group.add(torso);

    const collarGeo = cachedGeo('geo:chibiCollar', () => new THREE.TorusGeometry(0.36, 0.08, 8, 16));
    const collar = new THREE.Mesh(collarGeo, goldTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.7;
    group.add(collar);

    // 4. Rounded Head + Glossy Eyes + Hair/Hat
    const headGroup = new THREE.Group();
    headGroup.position.y = 2.18;

    const head = new THREE.Mesh(cachedGeo('geo:chibiHead', () => new THREE.SphereGeometry(0.48, 16, 14)), skinMat);
    headGroup.add(head);

    const eyeGeo = cachedGeo('geo:chibiEye', () => new THREE.SphereGeometry(0.065, 8, 8));
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.16, 0.04, 0.42);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.16, 0.04, 0.42);
    headGroup.add(eyeL, eyeR);

    if (o.hat === 'party') {
      const cone = new THREE.Mesh(cachedGeo('geo:partyHat', () => new THREE.ConeGeometry(0.34, 0.62, 12)), goldTrimMat);
      cone.position.y = 0.62;
      headGroup.add(cone);
    } else if (o.hat === 'helmet') {
      const helmMat = cachedMat('mat:helmet', () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.65 }));
      const helm = new THREE.Mesh(cachedGeo('geo:helmet', () => new THREE.SphereGeometry(0.52, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), helmMat);
      helm.position.y = 0.04;
      headGroup.add(helm);
    } else if (o.hat === 'cap') {
      const cap = new THREE.Mesh(cachedGeo('geo:cap', () => new THREE.SphereGeometry(0.51, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), outfitMat);
      cap.position.y = 0.05;
      headGroup.add(cap);
    } else {
      const hair = new THREE.Mesh(cachedGeo('geo:hairCap', () => new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), hairMat);
      hair.position.y = 0.05;
      headGroup.add(hair);
    }
    group.add(headGroup);

    // 5. Rounded Arms (with rightArm pivot for holding Beer Mug / PUBG Pan!)
    const armGeo = cachedGeo('geo:chibiArm', () => new THREE.CylinderGeometry(0.14, 0.13, 0.78, 10));
    const leftArm = new THREE.Mesh(armGeo, outfitMat);
    leftArm.position.set(-0.62, 1.32, 0);
    leftArm.rotation.z = 0.25;
    group.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.62, 1.56, 0);
    const rightArmMesh = new THREE.Mesh(armGeo, outfitMat);
    rightArmMesh.position.set(0, -0.32, 0);
    rightArmMesh.rotation.z = -0.22;
    rightArm.add(rightArmMesh);

    if (o.prop === 'beer') {
      const mugGlass = new THREE.Mesh(
        cachedGeo('geo:mugGlass', () => new THREE.CylinderGeometry(0.2, 0.18, 0.44, 12)),
        cachedMat('mat:mugAmber', () => new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.28, roughness: 0.2, metalness: 0.15 }))
      );
      mugGlass.position.set(0.08, -0.52, 0.26);
      const foam = new THREE.Mesh(
        cachedGeo('geo:mugFoam', () => new THREE.SphereGeometry(0.21, 10, 8)),
        cachedMat('mat:mugFoam', () => new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.7 }))
      );
      foam.scale.set(1, 0.55, 1);
      foam.position.set(0.08, -0.28, 0.26);
      rightArm.add(mugGlass, foam);
    } else if (o.prop === 'pan') {
      const panMat = cachedMat('mat:panSteel', () => new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.85 }));
      const panHandle = new THREE.Mesh(cachedGeo('geo:panHandle', () => new THREE.CylinderGeometry(0.055, 0.055, 0.65, 8)), panMat);
      panHandle.position.set(0.06, -0.56, 0.35);
      panHandle.rotation.x = Math.PI / 2;
      const panHead = new THREE.Mesh(cachedGeo('geo:panHead', () => new THREE.CylinderGeometry(0.42, 0.38, 0.1, 16)), panMat);
      panHead.position.set(0.06, -0.56, 0.92);
      const panRim = new THREE.Mesh(cachedGeo('geo:panRim', () => new THREE.TorusGeometry(0.41, 0.035, 8, 18)), goldTrimMat);
      panRim.rotation.x = Math.PI / 2;
      panRim.position.set(0.06, -0.51, 0.92);
      rightArm.add(panHandle, panHead, panRim);
    }

    group.add(rightArm);
    group.scale.setScalar(scale);

    // Expose compatible userData animation hooks
    group.userData.leftLeg = leftLeg;
    group.userData.rightLeg = rightLeg;
    group.userData.leftArm = leftArm;
    group.userData.rightArm = rightArm;
    group.userData.head = headGroup;
    group.userData.outfitColor = outfitHex;
    return group;
  }

  // ── Sculpted 3D Koi / Tropical Race Fish (LatheGeometry + Glowing Fins, 100% Shared Geometries!) ──
  function createStyledFish(colorHex, opts) {
    const THREE = global.THREE;
    const compact = Boolean(opts && opts.compact);
    const group = new THREE.Group();

    const bodyGeo = cachedGeo('geo:koiBody', () => {
      // Smooth aerodynamic teardrop profile via LatheGeometry (aligned along -X = head, +X = tail)
      const pts = [
        new THREE.Vector2(0.01, -2.5),
        new THREE.Vector2(0.55, -2.1),
        new THREE.Vector2(1.02, -1.2),
        new THREE.Vector2(1.15, -0.2),
        new THREE.Vector2(0.95, 0.9),
        new THREE.Vector2(0.48, 1.9),
        new THREE.Vector2(0.18, 2.5),
      ];
      const g = new THREE.LatheGeometry(pts, 18);
      g.rotateZ(-Math.PI / 2); // head points toward -X to match fish_race_fixed forward direction
      g.scale(1, 0.85, 0.62);
      g.computeVertexNormals();
      return g;
    });

    const tailGeo = cachedGeo('geo:koiTail', () => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(1.1, 1.15, 2.0, 1.45);
      shape.quadraticCurveTo(1.5, 0.25, 1.45, 0);
      shape.quadraticCurveTo(1.5, -0.25, 2.0, -1.45);
      shape.quadraticCurveTo(1.1, -1.15, 0, 0);
      const g = new THREE.ShapeGeometry(shape, 8);
      return g;
    });

    const dorsalGeo = cachedGeo('geo:koiDorsal', () => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.8, 0);
      shape.quadraticCurveTo(0.2, 1.15, 1.5, 0.55);
      shape.lineTo(1.1, 0);
      shape.closePath();
      return new THREE.ShapeGeometry(shape, 6);
    });

    const pecGeo = cachedGeo('geo:koiPec', () => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(0.9, -0.2, 1.35, -0.85);
      shape.quadraticCurveTo(0.45, -0.75, 0, -0.3);
      return new THREE.ShapeGeometry(shape, 6);
    });

    const c = new THREE.Color(colorHex);
    const koiKey = 'koiTex:' + c.getHexString();
    let koiTex = textureCache.get(koiKey);
    if (!koiTex) {
      const kc = document.createElement('canvas');
      kc.width = 256; kc.height = 256;
      const kg = kc.getContext('2d');
      kg.fillStyle = '#' + c.getHexString();
      kg.fillRect(0, 0, 256, 256);
      // Koi calico cream & gold patches
      kg.fillStyle = 'rgba(255,250,240,0.68)';
      kg.beginPath(); kg.ellipse(75, 95, 52, 34, 0.3, 0, Math.PI * 2); kg.fill();
      kg.beginPath(); kg.ellipse(190, 170, 44, 28, -0.4, 0, Math.PI * 2); kg.fill();
      kg.fillStyle = 'rgba(251,191,36,0.55)';
      kg.beginPath(); kg.ellipse(150, 70, 36, 22, 0.2, 0, Math.PI * 2); kg.fill();
      // Shimmering overlapping fish scales pattern
      kg.strokeStyle = 'rgba(255,255,255,0.28)';
      kg.lineWidth = 1.6;
      for (let y = 8; y < 256; y += 16) {
        for (let x = (y % 32 === 0 ? 0 : 8); x < 256; x += 16) {
          kg.beginPath();
          kg.arc(x, y, 8, 0, Math.PI);
          kg.stroke();
        }
      }
      koiTex = new THREE.CanvasTexture(kc);
      koiTex.encoding = THREE.sRGBEncoding;
      textureCache.set(koiKey, koiTex);
    }
    const bodyMat = cachedMat('fishBody:' + c.getHexString(), () => new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: koiTex,
      roughness: 0.22,
      metalness: 0.26,
      emissive: c,
      emissiveIntensity: 0.14,
    }));
    const finMat = cachedMat('fishFin:' + c.getHexString(), () => new THREE.MeshStandardMaterial({
      color: c.clone().lerp(new THREE.Color(0xffffff), 0.42),
      roughness: 0.3,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }));
    const whiteMat = cachedMat('fish:eyeWhite', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const pupilMat = cachedMat('fish:eyePupil', () => new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    const stripeMat = cachedMat('fish:goldStripe', () => new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25, metalness: 0.65 }));

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    if (compact) {
      // Ultra-fast 1-draw-call fish for large crowds (>48 players) -> cuts draw calls in half!
      const mergedFishKey = 'mergedFish:' + c.getHexString();
      const mergedFishGeo = cachedGeo(mergedFishKey, () => mergeColoredParts([
        { geo: bodyGeo, color: c.getHex(), pos: [0, 0, 0] },
        { geo: tailGeo, color: c.clone().lerp(new THREE.Color(0xffffff), 0.42).getHex(), pos: [2.35, 0, 0] },
        { geo: dorsalGeo, color: 0xfef08a, pos: [-0.2, 0.72, 0] },
      ]));
      const fishVtxMat = cachedMat('mat:crowdVtxStd', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 }));
      group.remove(body);
      group.add(new THREE.Mesh(mergedFishGeo, fishVtxMat));
      group.userData.tail = { rotation: { x: 0, y: 0, z: 0 } };
      return group;
    }

    // Animated Tail Pivot
    const tail = new THREE.Mesh(tailGeo, finMat);
    tail.position.set(2.35, 0, 0);
    group.add(tail);

    if (!compact) {
      // Metallic dorsal accent ring
      const accent = new THREE.Mesh(cachedGeo('geo:koiBand', () => new THREE.TorusGeometry(0.84, 0.08, 8, 16)), stripeMat);
      accent.rotation.y = Math.PI / 2;
      accent.scale.set(0.66, 0.86, 1);
      accent.position.set(-0.35, 0, 0);
      group.add(accent);

      // Dorsal + Pectoral Fins
      const dorsal = new THREE.Mesh(dorsalGeo, finMat);
      dorsal.position.set(-0.2, 0.72, 0);
      group.add(dorsal);

      const pecL = new THREE.Mesh(pecGeo, finMat);
      pecL.position.set(-0.6, -0.25, 0.58);
      pecL.rotation.set(0.45, -0.35, 0);
      const pecR = new THREE.Mesh(pecGeo, finMat);
      pecR.position.set(-0.6, -0.25, -0.58);
      pecR.rotation.set(-0.45, 0.35, 0);
      group.add(pecL, pecR);

      // Glossy Eyes
      const eyeGeo = cachedGeo('geo:fishEye', () => new THREE.SphereGeometry(0.28, 10, 8));
      const pupGeo = cachedGeo('geo:fishPupil', () => new THREE.SphereGeometry(0.15, 8, 8));
      const le = new THREE.Mesh(eyeGeo, whiteMat); le.position.set(-1.68, 0.22, 0.5);
      const re = new THREE.Mesh(eyeGeo, whiteMat); re.position.set(-1.68, 0.22, -0.5);
      const lp = new THREE.Mesh(pupGeo, pupilMat); lp.position.set(-1.84, 0.22, 0.55);
      const rp = new THREE.Mesh(pupGeo, pupilMat); rp.position.set(-1.84, 0.22, -0.55);
      group.add(le, re, lp, rp);
    }

    group.userData.tail = tail;
    return group;
  }

  // ── Instanced Multi-Tier Stylized Trees (N trees -> ONLY 3 draw calls total!) ──
  function createInstancedTrees(scene, positions, opts) {
    const THREE = global.THREE;
    if (!positions || !positions.length) return null;
    const o = opts || {};
    const count = positions.length;
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 3.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: o.trunkColor || 0x5c3a21, roughness: 0.9 });
    const leaf1Geo = new THREE.ConeGeometry(2.3, 4.0, 9);
    const leaf2Geo = new THREE.ConeGeometry(1.7, 3.2, 9);
    const leafMat = new THREE.MeshStandardMaterial({ color: o.leafColor || 0x1f7a3e, roughness: 0.78 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const tier1 = new THREE.InstancedMesh(leaf1Geo, leafMat, count);
    const tier2 = new THREE.InstancedMesh(leaf2Geo, leafMat, count);

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const greens = [0x15803d, 0x16a34a, 0x22c55e, 0x166534, 0x10b981];

    for (let i = 0; i < count; i++) {
      const p = positions[i];
      const sc = p.scale || (0.85 + Math.random() * 0.55);
      const rotY = Math.random() * Math.PI * 2;

      dummy.position.set(p.x, 1.6 * sc, p.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 4.0 * sc, p.z);
      dummy.updateMatrix();
      tier1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 6.2 * sc, p.z);
      dummy.updateMatrix();
      tier2.setMatrixAt(i, dummy.matrix);

      col.setHex(greens[i % greens.length]);
      tier1.setColorAt(i, col);
      tier2.setColorAt(i, col.clone().offsetHSL(0, 0, 0.06));
    }

    trunks.instanceMatrix.needsUpdate = true;
    tier1.instanceMatrix.needsUpdate = true;
    tier2.instanceMatrix.needsUpdate = true;
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;

    scene.add(trunks, tier1, tier2);
    return { trunks, tier1, tier2 };
  }

  // ── Zero-DOM-Reflow 2D Canvas Name-Tag Layer (60 FPS for 100+ players!) ──
  function createCanvasLabelLayer() {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:12;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const projVec = new global.THREE.Vector3();
    const textWidthCache = new Map();

    function getTextWidth(fs, text) {
      const k = fs + '|' + text;
      let w = textWidthCache.get(k);
      if (w === undefined) {
        ctx.font = `800 ${fs}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
        w = ctx.measureText(text).width;
        if (textWidthCache.size > 2400) textWidthCache.clear();
        textWidthCache.set(k, w);
      }
      return w;
    }

    function resize() {
      dpr = Math.min(global.devicePixelRatio || 1, getQuality().maxDpr);
      W = global.innerWidth;
      H = global.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    global.addEventListener('resize', resize);
    global.addEventListener('yep:qualitychange', resize);

    function render(items, camera) {
      ctx.clearRect(0, 0, W, H);
      if (!items || !items.length || !camera) return;

      const count = items.length;
      const baseFontSize = count > 90 ? 15 : count > 36 ? 17 : 19;
      const useCollisionCull = count > 18;
      const maxChars = count > 80 ? 22 : 28;
      const maxDrawn = count > 100 ? 26 : count > 40 ? 34 : count;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Project visible items first so we can prioritize highlights/leaders and avoid overlapping walls!
      const projected = [];
      for (let i = 0; i < count; i++) {
        const it = items[i];
        if (!it || !it.pos || it.hidden) continue;
        projVec.set(it.pos.x, it.pos.y + (it.yOffset || 3.4), it.pos.z);
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) continue;

        const x = Math.round((projVec.x * 0.5 + 0.5) * W);
        const y = Math.round((projVec.y * -0.5 + 0.5) * H) + (it.screenYOffset || 0);
        if (x < -120 || x > W + 120 || y < -40 || y > H + 40) continue;

        projected.push({
          it,
          x,
          y,
          z: projVec.z,
          prio: (it.highlight ? 1e6 : 0) + (typeof it.priority === 'number' ? it.priority : 0) - projVec.z * 10,
        });
      }

      if (useCollisionCull) {
        projected.sort((a, b) => b.prio - a.prio);
      }

      const placed = [];
      const pad = 6;
      const toDraw = [];

      for (let i = 0; i < projected.length; i++) {
        if (useCollisionCull && toDraw.length >= maxDrawn && !projected[i].it.highlight && !projected[i].it.alwaysShow) continue;
        const p = projected[i];
        const fs = p.it.highlight ? Math.max(20, baseFontSize + 2) : baseFontSize;
        const raw = String(p.it.name || '');
        const text = raw.length > maxChars ? raw.slice(0, maxChars - 1) + '…' : raw;
        const tw = getTextWidth(fs, text);
        const pw = Math.ceil(tw + 26);
        const ph = fs + 14;
        const rx = Math.round(p.x - pw / 2);
        const ry = Math.round(p.y - ph / 2);

        if (useCollisionCull && !p.it.alwaysShow) {
          let overlaps = false;
          for (let j = 0; j < placed.length; j++) {
            const b = placed[j];
            if (rx < b.x2 + pad && rx + pw + pad > b.x1 && ry < b.y2 + pad && ry + ph + pad > b.y1) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;
          placed.push({ x1: rx, y1: ry, x2: rx + pw, y2: ry + ph });
        }
        toDraw.push({ p, text, pw, ph, rx, ry, fs });
      }

      // Draw back-to-front so highest priority / highlighted pills always sit cleanly on top
      for (let i = toDraw.length - 1; i >= 0; i--) {
        const { p, text, pw, ph, rx, ry, fs } = toDraw[i];
        const it = p.it;
        ctx.font = `800 ${fs}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
        ctx.fillStyle = it.bg || (it.highlight ? '#fbbf24' : 'rgba(9, 12, 20, 0.95)');
        ctx.strokeStyle = it.highlight ? '#ffffff' : (it.color || '#38bdf8');
        ctx.lineWidth = it.highlight ? 3.5 : 2.6;

        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(rx, ry, pw, ph, ph / 2);
        else ctx.rect(rx, ry, pw, ph);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = it.textColor || (it.highlight ? '#090d1f' : '#ffffff');
        ctx.fillText(text, p.x, p.y + 0.5);
      }
    }

    function dispose() {
      canvas.remove();
    }

    return { canvas, render, resize, dispose };
  }

  // ── Crisp Solid Gala Sprite Pill (HiDPI 512x128, opaque dark bg, fog:false, renderOrder:999) ──
  function createCrispSpriteLabel(text, opts) {
    const THREE = global.THREE;
    const o = opts || {};
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = o.bg || '#0b1120';
    ctx.strokeStyle = o.border || '#fbbf24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(10, 10, 492, 108, 48);
    else ctx.rect(10, 10, 492, 108);
    ctx.fill();
    ctx.stroke();

    const rawLabel = String(text || '').trim();
    const label = rawLabel.length > 24 ? rawLabel.slice(0, 23) + '…' : rawLabel;
    let fs = 46;
    ctx.font = `900 ${fs}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
    while (fs > 22 && ctx.measureText(label).width > 452) {
      fs -= 2;
      ctx.font = `900 ${fs}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
    }
    ctx.fillStyle = o.color || '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 66);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      fog: false,
      depthTest: false,
    }));
    sprite.renderOrder = 999;
    sprite.scale.set(o.scaleX || 5.0, o.scaleY || 1.25, 1);
    return sprite;
  }

  // ── Single-draw-call InstancedMesh Confetti System ──
  function createInstancedConfetti(scene, maxCount) {
    const THREE = global.THREE;
    const count = Math.max(40, Math.round((maxCount || 240) * getQuality().particles));
    const geo = new THREE.PlaneGeometry(0.45, 0.24);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;

    const palette = [0xfbbf24, 0xfb7185, 0x38bdf8, 0x34d399, 0xa78bfa, 0xf97316, 0xffffff];
    const color = new THREE.Color();
    const dummy = new THREE.Object3D();
    const particles = [];

    for (let i = 0; i < count; i++) {
      color.setHex(palette[i % palette.length]);
      mesh.setColorAt(i, color);
      particles.push({
        active: false, x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        life: 0, maxLife: 1,
      });
      dummy.position.set(0, -999, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    let cursor = 0;

    function burst(origin, amount, spread) {
      const ox = origin?.x || 0;
      const oy = origin?.y || 12;
      const oz = origin?.z || 0;
      const sp = spread || 12;
      const n = Math.min(count, amount || count);
      for (let i = 0; i < n; i++) {
        const p = particles[cursor];
        cursor = (cursor + 1) % count;
        p.active = true;
        p.x = ox + (Math.random() - 0.5) * sp * 0.4;
        p.y = oy + Math.random() * 2;
        p.z = oz + (Math.random() - 0.5) * sp * 0.4;
        const a = Math.random() * Math.PI * 2;
        const spd = 2 + Math.random() * sp * 0.7;
        p.vx = Math.cos(a) * spd;
        p.vy = 5 + Math.random() * 10;
        p.vz = Math.sin(a) * spd;
        p.rx = Math.random() * 6;
        p.ry = Math.random() * 6;
        p.rz = Math.random() * 6;
        p.vrx = (Math.random() - 0.5) * 10;
        p.vry = (Math.random() - 0.5) * 10;
        p.vrz = (Math.random() - 0.5) * 10;
        p.life = 0;
        p.maxLife = 2.6 + Math.random() * 1.8;
      }
    }

    function update(dt) {
      let dirty = false;
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.vy -= 9.8 * dt;
        p.vx *= 1 - 0.6 * dt;
        p.vz *= 1 - 0.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;
        const fade = p.life > p.maxLife * 0.75 ? 1 - (p.life - p.maxLife * 0.75) / (p.maxLife * 0.25) : 1;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(Math.max(0.01, fade));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    }

    function dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    }

    return { mesh, burst, update, dispose };
  }

  function disposeObject(root) {
    if (!root) return;
    const sharedGeoSet = new Set(geoCache.values());
    const sharedMatSet = new Set(matCache.values());
    const sharedTexSet = new Set(textureCache.values());
    const seenGeo = new Set();
    const seenMat = new Set();
    root.traverse((obj) => {
      if (obj.geometry && !seenGeo.has(obj.geometry) && !sharedGeoSet.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m && !seenMat.has(m) && !sharedMatSet.has(m)) {
            seenMat.add(m);
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach((k) => {
              if (m[k] && typeof m[k].dispose === 'function' && !sharedTexSet.has(m[k])) {
                m[k].dispose();
              }
            });
            m.dispose();
          }
        });
      }
    });
  }

  global.YEP3D = {
    configureRenderer,
    configureDirectionalShadow,
    bindAutoQuality,
    getProceduralTexture,
    createSkyDome,
    addStageRing,
    preloadModel,
    preloadModels,
    createGLBActor,
    updateMixers,
    clearMixers,
    createStyledCharacter,
    createStyledFish,
    createInstancedTrees,
    mergeColoredParts,
    createCanvasLabelLayer,
    createCrispSpriteLabel,
    createInstancedConfetti,
    disposeObject,
  };
})(window);
