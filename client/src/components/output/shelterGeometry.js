import * as THREE from 'three';

// Builds the three shelter archetypes as single merged, heatmap-colorable
// meshes, plus a list of small decoration meshes (door / windows / glazing)
// rendered with their own materials on top. Door/window counts come from
// the user's Openings input, so the model visibly reflects that choice.

const SIZE_SCALE = { small: 0.78, medium: 1, large: 1.32 };

// Extrudes a 2D cross-section (defined in the X/Y "front view" plane) along
// Z into a solid prism — used for both the gabled house and the lean-to
// vault, so wall + roof are one continuous, correctly-capped mesh.
function extrudeProfile(points, depth) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// Manual merge (avoids pulling in BufferGeometryUtils). Flattens indexed
// geometries first — otherwise reading .position.array sequentially
// produces garbage triangles — then recomputes flat per-face normals,
// which suits the low-poly architectural look used throughout.
function mergeGeometries(geoms) {
  const merged = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  geoms.forEach((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.computeVertexNormals();
    const pos = flat.attributes.position.array;
    const norm = flat.attributes.normal.array;
    for (let i = 0; i < pos.length; i++) positions.push(pos[i]);
    for (let i = 0; i < norm.length; i++) normals.push(norm[i]);
  });
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

function clampCount(n, max) {
  const v = Number.isFinite(Number(n)) ? Math.round(Number(n)) : 0;
  return Math.max(0, Math.min(max, v));
}

/**
 * @returns {{ geometry: THREE.BufferGeometry, decorations: Array<{type:string, position:[number,number,number], size:[number,number], rotationY?:number}> }}
 */
export function buildShelterGeometry(shape, size, openings = {}) {
  const scale = SIZE_SCALE[size] || 1;
  const doors = clampCount(openings.doors, 2);
  const windows = clampCount(openings.windows, 6);
  const decorations = [];

  if (shape === 'dome') {
    const radius = 1.15 * scale;
    const dome = new THREE.SphereGeometry(radius, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52);

    // Entrance vestibule: a small gabled porch protruding from the dome's
    // south face — matches the reference SECMOL-style Ladakh dome shelters
    // and gives the door somewhere flat to sit.
    const tunnelW = 0.5 * scale;
    const tunnelH = 0.66 * scale;
    const tunnelD = 0.42 * scale;
    const tunnelProfile = extrudeProfile(
      [
        [-tunnelW / 2, 0],
        [tunnelW / 2, 0],
        [tunnelW / 2, tunnelH * 0.72],
        [0, tunnelH],
        [-tunnelW / 2, tunnelH * 0.72],
      ],
      tunnelD
    );
    tunnelProfile.translate(0, 0, radius * 0.72 + tunnelD / 2);

    const geometry = mergeGeometries([dome, tunnelProfile]);
    geometry.computeBoundingBox();

    const doorH = tunnelH * 0.66;
    decorations.push({
      type: 'door',
      position: [0, doorH / 2, radius * 0.72 + tunnelD + 0.02],
      size: [tunnelW * 0.42, doorH],
    });
    // A couple of small windows on the dome shoulder, either side of the entrance.
    for (let i = 0; i < Math.min(windows, 4); i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ring = Math.floor(i / 2);
      const angle = side * (0.55 + ring * 0.32);
      const wy = radius * 0.62;
      const wx = Math.sin(angle) * radius * 0.82;
      const wz = Math.cos(angle) * radius * 0.82;
      decorations.push({
        type: 'window',
        position: [wx, wy, wz],
        size: [0.14 * scale, 0.14 * scale],
        rotationY: angle,
      });
    }

    return { geometry, decorations };
  }

  if (shape === 'vault') {
    // Lean-to / Trombe-wall archetype: a low glazed south face rising to a
    // taller insulated back wall under a single-slope roof — a real passive-
    // solar shape (see Ansys simulation/reports/phase5 Trombe-wall study),
    // distinct from the dome and the gabled house.
    const w = 1.7 * scale;
    const d = 1.5 * scale;
    const hFront = 0.85 * scale;
    const hBack = 1.75 * scale;
    const overhang = 0.12 * scale;

    const profile = extrudeProfile(
      [
        [-w / 2 - overhang, hFront - 0.18 * scale],
        [-w / 2, 0],
        [w / 2, 0],
        [w / 2 + overhang, hBack - 0.05 * scale],
        [w / 2, hBack],
        [-w / 2, hFront],
      ],
      d
    );

    const geometry = mergeGeometries([profile]);
    geometry.computeBoundingBox();

    // Full-height glazing panel on the low (south) face — the Trombe wall's
    // solar collector — plus a door on one of the shorter side faces.
    decorations.push({
      type: 'glazing',
      position: [-w / 2 - 0.015, hFront / 2, 0],
      size: [d * 0.92, hFront * 0.86],
      rotationY: Math.PI / 2,
    });
    const doorSideX = doors > 1 ? [-1, 1] : [1];
    doorSideX.forEach((sideSign) => {
      decorations.push({
        type: 'door',
        position: [sideSign * 0.15 * scale, hFront * 0.42, d / 2 + 0.02],
        size: [0.32 * scale, hFront * 0.82],
      });
    });

    return { geometry, decorations };
  }

  // Rectangular — gabled house: rectangle walls + triangular roof with eave
  // overhangs, extruded as one prism, plus door(s) and window insets.
  const w = 1.7 * scale;
  const d = 1.5 * scale;
  const wallH = 1.05 * scale;
  const roofOverhang = 0.16 * scale;
  const roofPeak = 0.62 * scale;

  const profile = extrudeProfile(
    [
      [-w / 2, 0],
      [w / 2, 0],
      [w / 2, wallH],
      [w / 2 + roofOverhang, wallH],
      [0, wallH + roofPeak],
      [-w / 2 - roofOverhang, wallH],
      [-w / 2, wallH],
    ],
    d
  );

  const geometry = mergeGeometries([profile]);
  geometry.computeBoundingBox();

  const doorH = wallH * 0.72;
  const doorPositionsX = doors >= 2 ? [-0.32 * scale, 0.32 * scale] : [0];
  doorPositionsX.slice(0, Math.max(1, doors)).forEach((x) => {
    decorations.push({ type: 'door', position: [x, doorH / 2, d / 2 + 0.02], size: [0.26 * scale, doorH] });
  });

  // Maroon parapet trim band + wood beam-ends under the roofline — the
  // single most recognizable feature of vernacular Ladakhi flat/low-slope
  // roof houses (a dark band at the eave line with exposed timber ends).
  const parapetBandH = 0.09 * scale;
  const parapetY = wallH - parapetBandH / 2;
  const trimEps = 0.016;
  decorations.push({ type: 'trim', position: [0, parapetY, d / 2 + trimEps], size: [w + roofOverhang * 0.4, parapetBandH] });
  decorations.push({ type: 'trim', position: [0, parapetY, -d / 2 - trimEps], size: [w + roofOverhang * 0.4, parapetBandH] });
  decorations.push({ type: 'trim', position: [w / 2 + trimEps, parapetY, 0], size: [d, parapetBandH], rotationY: Math.PI / 2 });

  // A dusting of snow sitting along the ridge line — small touch, but it's
  // the difference between "generic 3D house" and "this is in the snow."
  decorations.push({ type: 'snowcap', position: [0, wallH + roofPeak - 0.028 * scale, 0], size: [0.24 * scale, d * 0.96] });
  decorations.push({ type: 'trim', position: [-w / 2 - trimEps, parapetY, 0], size: [d, parapetBandH], rotationY: Math.PI / 2 });

  const beamCount = 6;
  for (let i = 0; i < beamCount; i++) {
    const t = i / (beamCount - 1);
    const bx = -w * 0.42 + t * w * 0.84;
    decorations.push({
      type: 'beam',
      position: [bx, parapetY, d / 2 + trimEps + 0.05 * scale],
      size: [0.11 * scale, 0.022 * scale],
    });
  }

  const windowCount = Math.min(windows, 6);
  const windowY = wallH * 0.62;
  const windowSize = 0.15 * scale;
  const usableWidth = w - roofOverhang * 1.2;
  // Oversample candidate slots (more than the max window count) and drop
  // only the ones that collide with a door, then take as many as requested
  // — so raising the window count always adds visible windows instead of
  // silently landing on an already-skipped slot.
  const SLOT_COUNT = 9;
  const candidateSlots = Array.from({ length: SLOT_COUNT }, (_, i) => -usableWidth / 2 + (i / (SLOT_COUNT - 1)) * usableWidth).filter(
    (x) => !doorPositionsX.some((dx) => Math.abs(dx - x) < 0.22 * scale)
  );
  candidateSlots.slice(0, windowCount).forEach((x) => {
    decorations.push({
      type: 'window',
      position: [x, windowY, d / 2 + 0.02],
      size: [windowSize, windowSize],
    });
  });

  return { geometry, decorations };
}

export { SIZE_SCALE };
