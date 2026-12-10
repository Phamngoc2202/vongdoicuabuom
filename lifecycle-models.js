// All geometry, materials and animation are owned here; no external assets are loaded.
export function createLifecycleModels(THREE) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), skeletons = [];
  const animations = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const geometry = (g) => { geometries.add(g); return g; };
  const mat = (color, options = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...options });
    materials.add(m);
    return m;
  };
  const sphere = geometry(new THREE.SphereGeometry(1, 32, 24));
  const palette = {
    leaf: mat('#45833e', { side: THREE.DoubleSide, roughness: 0.7 }),
    vein: mat('#9abf60'), stem: mat('#517540'), bark: mat('#715039'),
    dark: mat('#252625', { roughness: 0.48 }), gold: mat('#d8b75d', { metalness: 0.65, roughness: 0.3 }),
    ivory: mat('#fff2ca'), jade: mat('#369c79', { roughness: 0.35 }),
    moss: mat('#6b8a43'), white: mat('#fff5df'), ochre: mat('#d6aa39'),
    plinth: mat('#ddd9c9', { roughness: 0.85 }), rim: mat('#aa9161', { metalness: 0.35 })
  };
  function mesh(parent, g, m, position = [0, 0, 0], scale = [1, 1, 1]) {
    const object = new THREE.Mesh(g, m);
    object.position.set(...position);
    object.scale.set(...scale);
    object.castShadow = object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  const oval = (parent, m, p, scale) => mesh(parent, sphere, m, p, scale);
  function group(parent, p = [0, 0, 0]) {
    const result = new THREE.Group();
    result.position.set(...p);
    parent?.add(result);
    return result;
  }
  function curve(parent, points, radius, material, segments = 24) {
    const path = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
    return mesh(parent, geometry(new THREE.TubeGeometry(path, segments, radius, 8, false)), material);
  }
  function rod(parent, a, b, r1, r2, material) {
    const start = V(...a), end = V(...b), direction = end.clone().sub(start);
    const result = mesh(parent, geometry(new THREE.CylinderGeometry(r2, r1, direction.length(), 16)),
      material, start.add(end).multiplyScalar(0.5).toArray());
    result.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize());
    return result;
  }
  function texture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 4;
    textures.add(result);
    return result;
  }
  function base() {
    const model = group();
    mesh(model, geometry(new THREE.CylinderGeometry(1.48, 1.52, 0.10, 96)), palette.rim, [0, 0.015, 0]);
    mesh(model, geometry(new THREE.CylinderGeometry(1.45, 1.48, 0.065, 96)), palette.plinth, [0, 0.09, 0]);
    return model;
  }
  function leaf(parent, position, length = 2.45, width = 0.65, bitten = false, surface = null) {
    const leafGroup = group(parent, position);
    const positions = [], uvs = [], indices = [];
    const point = surface || ((u, v) => {
      const edge = Math.sin(Math.PI * u) ** 0.8;
      let w = width * edge;
      if (bitten && v > 0) {
        const bites = 0.30 * Math.exp(-(((u - 0.36) / 0.065) ** 2))
          + 0.38 * Math.exp(-(((u - 0.68) / 0.07) ** 2));
        w *= 1 - bites * v * v;
      }
      return [(u - 0.5) * length, 0.10 * Math.sin(Math.PI * u) - 0.07 * v * v * edge, v * w];
    });
    for (let i = 0; i <= 48; i++) {
      for (let j = 0; j <= 12; j++) {
        positions.push(...point(i / 48, j / 6 - 1));
        uvs.push(i / 48, j / 12);
        if (i < 48 && j < 12) {
          const a = i * 13 + j, b = a + 13;
          indices.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
    }
    const g = geometry(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices); g.computeVertexNormals();
    mesh(leafGroup, g, palette.leaf);
    const raised = (u, v) => { const p = point(u, v); p[1] += 0.009; return p; };
    const veinScale = Math.max(0.35, length / 2.45);
    curve(leafGroup, Array.from({ length: 33 }, (_, i) => raised(i / 32, 0)), 0.009 * veinScale, palette.vein, 32);
    for (let i = 1; i <= 6; i++) {
      const u = i / 8;
      for (const side of [-1, 1]) {
        const points = Array.from({ length: 13 }, (_, j) => {
          const t = j / 12;
          return raised(u + 0.15 * t * t, side * 0.93 * t);
        });
        curve(leafGroup, points, 0.003 * veinScale, palette.vein, 16);
      }
    }
    leafGroup.userData.point = point;
    return leafGroup;
  }
  function foliage(model, bitten = false) {
    oval(model, palette.moss, [-0.8, 0.16, -0.12], [0.30, 0.07, 0.23]);
    if (!bitten) {
      const plant = group(model);
      const surface = (u, v) => {
        const arch = Math.sin(Math.PI * u);
        const width = 0.62 * arch ** 0.95 * (1 + 0.24 * (0.5 - u));
        return [(u - 0.5) * 2.42,
          0.10 * arch - 0.065 * v * v * arch + 0.022 * Math.sin(3 * Math.PI * u) * v + 0.035 * u * u,
          v * width + 0.035 * arch * (u - 0.5)];
      };
      const main = leaf(plant, [0, 0.76, 0], 2.42, 0.62, false, surface);
      main.name = 'egg-main-leaf';
      main.rotation.set(0, -0.12, 0.055);
      // The petiole ends at the blade's basal point, not under its center.
      const bladeBase = V(...surface(0, 0)).applyEuler(main.rotation).add(main.position);
      const stemPoints = [[-0.8, 0.15, -0.12], [-1.08, 0.39, -0.17], bladeBase.toArray()];
      const stem = curve(plant, stemPoints, 0.027, palette.stem, 32);
      stem.name = 'egg-stem';
      const stemPath = new THREE.CatmullRomCurve3(stemPoints.map(p => V(...p)));
      const branch = group(plant, stemPath.getPoint(0.48).toArray());
      branch.name = 'egg-leaf-branch';
      branch.rotation.set(0, 1.7, 0.24);
      curve(branch, [[0, 0, 0], [0.08, 0.025, 0], [0.18, 0.055, 0]], 0.009, palette.stem, 16);
      const small = leaf(branch, [0.18 + 0.62 / 2, 0.055, 0], 0.62, 0.17);
      small.name = 'egg-side-leaf';
      const blade = main.children[0];
      const uv = blade.geometry.attributes.uv;
      const colors = [];
      for (let i = 0; i < uv.count; i++) {
        const shade = 0.25 + uv.getX(i) * 0.35 + Math.abs(uv.getY(i) - 0.5) * 0.2;
        const color = new THREE.Color('#39743b').lerp(new THREE.Color('#81a84d'), shade);
        colors.push(color.r, color.g, color.b);
      }
      blade.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      blade.material = mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 });
      return { plant, main };
    }
    curve(model, [[-0.8, 0.15, -0.12], [-1.28, 0.45, -0.1], [-1.15, 0.70, 0]], 0.035, palette.stem);
    const plant = group(model);
    const main = leaf(plant, [0, 0.72, 0], 2.48, 0.65, bitten);
    const small = leaf(model, [-0.95, 0.42, -0.38], 0.68, 0.19);
    small.rotation.set(0.2, -0.7, 0.25);
    return { plant, main };
  }
  function eggs() {
    const model = base();
    const { plant, main } = foliage(model);
    const shell = mat('#f2e5b5', { roughness: 0.4 });
    const ridge = mat('#fff3d0', { roughness: 0.45 });
    // Closed lathed shell with fine raised longitudinal ridges.
    const profile = Array.from({ length: 33 }, (_, i) => {
      const t = i / 32;
      return new THREE.Vector2(i === 0 || i === 32 ? 0 : 0.125 * Math.sin(Math.PI * t) ** 0.5 * (1 - 0.22 * t), t * 0.33);
    });
    const shellGeometry = geometry(new THREE.LatheGeometry(profile, 48));
    for (const [u, v, size] of [[0.34, 0.3, 1], [0.54, -0.25, 0.9], [0.68, 0.22, 0.84], [0.45, 0.65, 0.74]]) {
      const p = main.userData.point(u, v);
      const egg = group(main, p);
      egg.scale.setScalar(size);
      mesh(egg, shellGeometry, shell);
      for (let j = 0; j < 16; j++) {
        const angle = j / 16 * Math.PI * 2;
        const points = profile.slice(2, -2).map(p => [Math.cos(angle) * (p.x + 0.002), p.y, Math.sin(angle) * (p.x + 0.002)]);
        curve(egg, points, 0.0028, ridge, 24);
      }
      oval(egg, ridge, [0, 0.324, 0], [0.022, 0.007, 0.022]);
    }
    const dew = mat('#c8e8db', { metalness: 0.1, roughness: 0.12, transparent: true, opacity: 0.8 });
    for (const [u, v] of [[0.23, -0.45], [0.76, 0.6], [0.6, -0.7]]) {
      const p = main.userData.point(u, v); p[1] += 0.022;
      oval(main, dew, p, [0.035, 0.024, 0.035]);
    }
    animations.push({ model, tick(t) { plant.rotation.x = Math.sin(t * 1.1) * 0.018; } });
    return model;
  }
  function caterpillar() {
    const model = base();
    const { plant, main } = foliage(model, true);
    const stripes = texture(64, 1024, (ctx, w, h) => {
      ctx.fillStyle = '#252825'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 11; i++) {
        const y = i * h / 11;
        ctx.fillStyle = '#ead068'; ctx.fillRect(0, y + 15, w, 36);
        ctx.fillStyle = '#f0ead1'; ctx.fillRect(0, y + 62, w, 18);
      }
    });
    const skin = mat('#ffffff', { map: stripes, roughness: 0.62 });
    const points = Array.from({ length: 161 }, (_, i) => {
      const t = i / 160;
      const taper = i === 0 || i === 160 ? 0 : Math.sin(Math.PI * t) ** 0.29;
      return new THREE.Vector2(0.195 * taper * (1 + 0.085 * Math.cos(t * Math.PI * 22)), (t - 0.5) * 2.05);
    });
    const g = geometry(new THREE.LatheGeometry(points, 40));
    g.rotateZ(-Math.PI / 2);
    const positions = g.attributes.position;
    const skinIndices = [], skinWeights = [];
    for (let i = 0; i < positions.count; i++) {
      const index = THREE.MathUtils.clamp((positions.getX(i) + 1.025) / 2.05 * 11, 0, 11);
      const lo = Math.min(10, Math.floor(index)), blend = index - lo;
      skinIndices.push(lo, lo + 1, 0, 0); skinWeights.push(1 - blend, blend, 0, 0);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    const body = new THREE.SkinnedMesh(g, skin);
    body.position.set(0, 0.98, 0);
    body.castShadow = body.receiveShadow = true;
    // Conservative bound: the skeleton bends outside the resting body.
    body.frustumCulled = false;
    plant.add(body);
    const bones = Array.from({ length: 12 }, (_, i) => {
      const bone = new THREE.Bone(); bone.position.x = -1.025 + i / 11 * 2.05;
      body.add(bone); return bone;
    });
    model.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    body.bind(skeleton); skeletons.push(skeleton);
    const head = group(bones[11], [0.015, 0.015, 0]);
    const headShell = mat('#393b2e', { roughness: 0.5 });
    const headLobe = mat('#51513b', { roughness: 0.5 });
    const headStripe = mat('#d8c478', { roughness: 0.55 });
    const mouthMaterial = mat('#62503a');
    oval(head, headShell, [0, 0, 0], [0.18, 0.18, 0.165]);
    // Paired epicranial lobes, median suture and frontal plate face along +X.
    for (const side of [-1, 1]) {
      oval(head, headLobe, [0.064, 0.04, side * 0.075], [0.135, 0.145, 0.093]);
      const stripe = Array.from({ length: 16 }, (_, i) => {
        const y = -0.065 + i / 15 * 0.23;
        const z = side * (0.09 + Math.sin(i / 15 * Math.PI) * 0.018);
        const x = 0.064 + 0.135 * Math.sqrt(Math.max(0, 1 - ((y - 0.04) / 0.145) ** 2 - ((Math.abs(z) - 0.075) / 0.093) ** 2));
        return [x + 0.006, y, z];
      });
      curve(head, stripe, 0.009, headStripe, 24);
      const cheekStripe = Array.from({ length: 20 }, (_, i) => {
        const y = -0.125 + i / 19 * 0.27, x = 0.035;
        const shellZ = 0.165 * Math.sqrt(Math.max(0, 1 - (x / 0.18) ** 2 - (y / 0.18) ** 2));
        const lobeZ = 0.075 + 0.093 * Math.sqrt(Math.max(0, 1 - ((x - 0.064) / 0.135) ** 2 - ((y - 0.04) / 0.145) ** 2));
        return [x, y, side * (Math.max(shellZ, lobeZ) + 0.004)];
      });
      curve(head, cheekStripe, 0.009, headStripe, 24);
      oval(head, palette.dark, [0.143, -0.1, side * 0.039], [0.044, 0.036, 0.032]).rotation.y = side * 0.2;
      // Six small lateral stemmata; caterpillars do not have large cartoon eyes.
      for (let j = 0; j < 6; j++) {
        const a = -0.9 + j / 5 * 2.5;
        oval(head, palette.dark, [0.09 + Math.cos(a) * 0.035, -0.015 + Math.sin(a) * 0.044, side * 0.176], [0.012, 0.013, 0.009]);
        oval(head, headStripe, [0.094 + Math.cos(a) * 0.035, -0.011 + Math.sin(a) * 0.044, side * 0.183], [0.003, 0.003, 0.002]);
      }
      curve(head, [[0.155, -0.067, side * 0.09], [0.202, -0.06, side * 0.115], [0.224, -0.043, side * 0.125]], 0.009, headLobe, 12);
      oval(head, mouthMaterial, [0.19, -0.116, side * 0.028], [0.028, 0.022, 0.022]);
    }
    const plate = new THREE.Shape();
    plate.moveTo(0, 0.105); plate.quadraticCurveTo(-0.065, 0.02, -0.05, -0.07);
    plate.quadraticCurveTo(0, -0.1, 0.05, -0.07); plate.quadraticCurveTo(0.065, 0.02, 0, 0.105);
    const plateMesh = mesh(head, geometry(new THREE.ExtrudeGeometry(plate, { depth: 0.012, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.006, bevelThickness: 0.006, curveSegments: 16 })), headShell, [0.18, 0, 0]);
    plateMesh.rotation.y = Math.PI / 2;
    curve(head, [[0.11, 0.16, 0], [0.16, 0.115, 0], [0.19, 0.04, 0]], 0.0035, mouthMaterial, 16);
    const filaments = [];
    for (const [boneIndex, length] of [[10, 0.33], [1, 0.20]]) {
      for (const side of [-1, 1]) {
        const filament = group(bones[boneIndex], [0, 0.12, side * 0.09]);
        curve(filament, [[0, 0, 0], [0.02, length * 0.55, side * 0.03], [-0.06, length, side * 0.07]], 0.011, palette.dark);
        filaments.push(filament);
      }
    }
    const legs = [];
    for (const index of [1, 3, 4, 5, 6, 8, 9, 10]) {
      const thoracic = index >= 8;
      for (const side of [-1, 1]) {
        const leg = group(bones[index], [0, -0.10, side * 0.1]);
        if (thoracic) {
          curve(leg, [[0, 0, 0], [0.055, -0.075, side * 0.045], [0.08, -0.15, side * 0.06]], 0.014, palette.dark, 16);
          oval(leg, palette.ochre, [0.02, -0.025, side * 0.018], [0.025, 0.04, 0.025]);
        } else {
          oval(leg, headStripe, [0, -0.045, side * 0.025], [0.042, 0.075, 0.04]);
          oval(leg, mouthMaterial, [0.01, -0.11, side * 0.035], [0.044, 0.018, 0.038]);
        }
        legs.push({ leg, index, side });
      }
    }
    animations.push({ model, tick(t) {
      plant.rotation.x = Math.sin(t * 1.1) * 0.014;
      bones.forEach((bone, i) => {
        bone.position.y = 0.018 * Math.sin(t * 2.5 - i * 0.62) + 0.026 * Math.sin(i / 11 * Math.PI);
        bone.position.z = 0.012 * Math.sin(t * 1.3 - i * 0.4);
        bone.rotation.z = 0.018 * Math.cos(t * 2.5 - i * 0.62);
      });
      head.rotation.y = Math.sin(t * 0.9) * 0.055;
      head.rotation.z = 0.04 + Math.sin(t * 1.6) * 0.035;
      filaments.forEach((f, i) => { f.rotation.x = Math.sin(t * 2.8 + i) * 0.09; });
      legs.forEach(({ leg, index, side }) => { leg.rotation.z = Math.sin(t * 2.5 - index * 0.62 + side * 0.4) * 0.12; });
    } });
    return model;
  }
  function chrysalis() {
    const model = base();
    oval(model, palette.moss, [-0.95, 0.16, -0.15], [0.3, 0.075, 0.25]);
    curve(model, [[-0.95, 0.14, -0.15], [-1.03, 0.8, -0.15], [-0.84, 1.65, -0.12], [-0.65, 1.95, -0.05], [0.25, 2.06, 0], [1.05, 2.13, -0.04]], 0.052, palette.bark, 48);
    curve(model, [[-0.72, 1.88, -0.07], [-0.9, 2.14, -0.3], [-1.12, 2.25, -0.4]], 0.025, palette.bark);
    for (const [p, length, yaw] of [[[-0.98, 1.45, -0.15], 0.6, 2.5], [[0.82, 2.12, -0.04], 0.65, -0.4], [[-1.1, 2.24, -0.4], 0.48, 2.2]]) {
      const l = leaf(model, p, length, length * 0.25); l.rotation.y = yaw; l.rotation.z = 0.15;
    }
    const hanging = group(model, [0.18, 2.04, 0]);
    oval(hanging, palette.white, [0, -0.015, 0], [0.065, 0.023, 0.05]);
    rod(hanging, [0, 0, 0], [0, -0.16, 0], 0.018, 0.027, palette.dark);
    const profile = [[0, 0], [0.08, 0.035], [0.18, 0.12], [0.25, 0.3], [0.29, 0.64], [0.32, 0.95], [0.30, 1.08], [0.21, 1.2], [0.11, 1.32], [0.025, 1.39], [0, 1.42]];
    const profileCurve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
    const shell = mesh(hanging, geometry(new THREE.LatheGeometry(profileCurve.getPoints(96), 64)), palette.jade, [0, -1.55, 0]);
    const band = mesh(hanging, geometry(new THREE.TorusGeometry(0.313, 0.012, 10, 80)), palette.gold, [0, -0.49, 0]);
    band.rotation.x = Math.PI / 2;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      oval(hanging, palette.gold, [Math.cos(a) * 0.316, -0.51, Math.sin(a) * 0.316], [0.016, 0.016, 0.016]);
    }
    const vein = mat('#8ac7a0', { roughness: 0.45 });
    for (const side of [-1, 1]) {
      curve(hanging, [[side * 0.04, -1.38, 0.13], [side * 0.14, -1.1, 0.23], [side * 0.2, -0.78, 0.22], [side * 0.12, -0.59, 0.27]], 0.006, vein);
      for (let j = 0; j < 3; j++) oval(hanging, palette.gold, [side * (0.11 + j * 0.035), -1.16 + j * 0.19, 0.24], [0.012, 0.014, 0.01]);
    }
    shell.castShadow = true;
    animations.push({ model, tick(t) { hanging.rotation.z = Math.sin(t * 1.2) * 0.035; hanging.rotation.x = Math.cos(t * 0.8) * 0.02; } });
    return model;
  }
  function butterfly() {
    const model = base();
    const flowerStem = group(model, [-0.35, 0, 0.85]);
    flowerStem.name = 'butterfly-flower';
    const stemPoints = [[0, 0.14, 0], [-0.05, 0.36, 0], [0.03, 0.59, 0]];
    const stemPath = new THREE.CatmullRomCurve3(stemPoints.map(p => V(...p)));
    curve(flowerStem, stemPoints, 0.023, palette.stem);
    const petal = mat('#fff0cc', { side: THREE.DoubleSide, roughness: 0.6 });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const p = oval(flowerStem, petal, [0.03 + Math.cos(a) * 0.17, 0.57, Math.sin(a) * 0.17], [0.145, 0.025, 0.065]);
      p.rotation.y = -a;
    }
    oval(flowerStem, palette.ochre, [0.03, 0.6, 0], [0.1, 0.045, 0.1]);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4, r = 0.08 * Math.sqrt(i / 30);
      oval(flowerStem, palette.gold, [0.03 + Math.cos(a) * r, 0.634, Math.sin(a) * r], [0.008, 0.012, 0.008]);
    }
    for (const [t, yaw, length] of [[0.2, -0.45, 0.48], [0.42, Math.PI + 0.55, 0.38]]) {
      const branch = group(flowerStem, stemPath.getPoint(t).toArray());
      branch.name = 'flower-leaf-branch';
      branch.rotation.set(0, yaw, 0.16);
      curve(branch, [[0, 0, 0], [0.06, 0.015, 0], [0.12, 0.025, 0]], 0.008, palette.stem, 12);
      leaf(branch, [0.12 + length / 2, 0.025, 0], length, length * 0.25);
    }
    // Keep the flower in front of the complete hindwing sweep, including hover motion.
    const insect = group(model, [0, 1.18, -0.38]);
    insect.name = 'butterfly-insect';
    oval(insect, palette.dark, [0, -0.2, 0], [0.072, 0.3, 0.065]);
    oval(insect, palette.dark, [0, 0.08, 0.015], [0.10, 0.19, 0.09]);
    oval(insect, palette.dark, [0, 0.27, 0.03], [0.085, 0.09, 0.075]);
    for (const side of [-1, 1]) {
      oval(insect, palette.dark, [side * 0.067, 0.28, 0.066], [0.035, 0.04, 0.03]);
      for (let j = 0; j < 5; j++) oval(insect, palette.white, [side * 0.062, 0.19 - j * 0.057, 0.07], [0.012, 0.014, 0.009]);
      curve(insect, [[side * 0.035, 0.32, 0.03], [side * 0.13, 0.52, 0.03], [side * 0.23, 0.61, 0.06]], 0.009, palette.dark);
      oval(insect, palette.dark, [side * 0.23, 0.61, 0.06], [0.018, 0.028, 0.018]);
      for (let j = 0; j < 3; j++) curve(insect, [[side * 0.055, 0.15 - j * 0.09, 0.04], [side * 0.16, -0.05 - j * 0.09, 0.16], [side * 0.13, -0.22 - j * 0.07, 0.24]], 0.007, palette.dark, 16);
    }
    const coil = Array.from({ length: 36 }, (_, i) => {
      const a = i / 35 * Math.PI * 3, r = 0.055 * (1 - i / 45);
      return [Math.cos(a) * r, 0.17 + Math.sin(a) * r, 0.13];
    });
    curve(insect, coil, 0.006, palette.dark, 48);
    const wings = [];
    const outlines = [
      [[0.04, 0.06], [0.22, 0.38], [0.68, 0.78], [1.22, 1.0], [1.5, 0.85], [1.43, 0.49], [1.16, 0.12], [0.69, -0.06], [0.05, -0.13]],
      [[0.03, -0.1], [0.47, -0.02], [0.91, -0.16], [1.15, -0.45], [0.99, -0.75], [0.66, -0.86], [0.32, -0.65], [0.08, -0.35]]
    ];
    const wingMaterials = outlines.map((outline, type) => {
      const map = texture(1024, 1024, (ctx, w, h) => {
        const sx = x => x / 1.6 * w, sy = y => (1.1 - y) / 2.1 * h;
        const gradient = ctx.createLinearGradient(0, 0, w, h);
        gradient.addColorStop(0, '#ffc261'); gradient.addColorStop(0.5, '#ef8a25'); gradient.addColorStop(1, '#b94a1c');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
        const path = () => {
          ctx.beginPath();
          const edge = new THREE.CatmullRomCurve3(outline.map(([x, y]) => V(x, y, 0)), true, 'centripetal').getPoints(160);
          edge.forEach(({ x, y }, i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)));
          ctx.closePath();
        };
        path(); ctx.strokeStyle = '#242522'; ctx.lineWidth = 80; ctx.lineJoin = 'round'; ctx.stroke();
        const origin = type ? [0.22, -0.2] : [0.15, 0.04];
        ctx.lineWidth = 11;
        outline.forEach(([x, y], i) => {
          if (x < 0.35) return;
          ctx.beginPath(); ctx.moveTo(sx(origin[0]), sy(origin[1]));
          ctx.quadraticCurveTo(sx(x * 0.6), sy((origin[1] + y) * 0.5), sx(x), sy(y)); ctx.stroke();
          if (i > 1) {
            const previous = outline[i - 1];
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(sx(origin[0] * 0.3 + x * 0.7), sy(origin[1] * 0.3 + y * 0.7));
            ctx.quadraticCurveTo(sx(x * 0.7), sy(y * 0.7), sx(origin[0] * 0.3 + previous[0] * 0.7), sy(origin[1] * 0.3 + previous[1] * 0.7));
            ctx.stroke(); ctx.lineWidth = 11;
          }
          if (i > 1) {
            ctx.fillStyle = '#fff2cf';
            ctx.beginPath(); ctx.ellipse(sx(x * 0.92), sy(y * 0.92 + origin[1] * 0.08), 12, 9, 0, 0, Math.PI * 2); ctx.fill();
          }
        });
        const border = new THREE.CatmullRomCurve3(outline.map(([x, y]) => V(x, y, 0)), true, 'centripetal');
        for (let i = 0; i < 36; i++) {
          const p = border.getPointAt(i / 36);
          if (p.x < 0.3) continue;
          ctx.fillStyle = '#fff2cf';
          ctx.beginPath();
          ctx.ellipse(sx(p.x * 0.965 + origin[0] * 0.035), sy(p.y * 0.965 + origin[1] * 0.035), 7, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      return mat('#ffffff', { map, side: THREE.DoubleSide, roughness: 0.65 });
    });
    for (const side of [-1, 1]) {
      outlines.forEach((outline, type) => {
        const pivot = group(insect, [side * 0.04, 0, type ? -0.025 : 0]);
        const spline = new THREE.CatmullRomCurve3(outline.map(([x, y]) => V(x, y, 0)), true, 'centripetal');
        const shape = new THREE.Shape(spline.getPoints(80).map(p => new THREE.Vector2(p.x, p.y)));
        const g = geometry(new THREE.ShapeGeometry(shape, 48));
        const p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i);
          uv.setXY(i, x / 1.6, (y + 1) / 2.1);
          p.setZ(i, Math.sin(x / 1.55 * Math.PI) * 0.08);
        }
        g.computeVertexNormals();
        const wing = mesh(pivot, g, wingMaterials[type]); wing.scale.x = side;
        wing.name = type ? 'butterfly-hindwing' : 'butterfly-forewing';
        wings.push({ pivot, side, type });
      });
    }
    animations.push({ model, tick(t) {
      insect.position.y = 1.18 + Math.sin(t * 2.5) * 0.025;
      wings.forEach(({ pivot, side, type }) => { pivot.rotation.y = side * (0.22 + Math.sin(t * 2.8 - type * 0.13) * 0.43); });
      flowerStem.rotation.z = Math.sin(t * 1.2) * 0.015;
    } });
    return model;
  }
  const models = [eggs(), caterpillar(), chrysalis(), butterfly()];
  return {
    models,
    update(time, stage) { animations[stage].tick(time); },
    dispose() {
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
      textures.forEach(t => t.dispose()); skeletons.forEach(s => s.dispose());
    }
  };
}
