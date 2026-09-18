import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { heatmapVertexShader, heatmapFragmentShader, HEATMAP_MAX_PROFILE } from './heatmapShader';
import { buildShelterGeometry, SIZE_SCALE } from './shelterGeometry';
import { useSimulation } from '../../context/SimulationContext';

const FLAG_COLORS = ['#3f7fd6', '#e6e6e6', '#d6482f', '#3fae5e', '#e8c23f']; // blue/white/red/green/yellow — traditional prayer-flag order

function Decoration({ decoration }) {
  const { type, position, size, rotationY = 0 } = decoration;
  const [w, h] = size;

  if (type === 'glazing') {
    return (
      <mesh position={position} rotation={[0, rotationY, 0]}>
        <planeGeometry args={[w, h]} />
        <meshPhysicalMaterial
          color="#7fd8ec"
          emissive="#2fb6d9"
          emissiveIntensity={0.18}
          transparent
          opacity={0.55}
          roughness={0.12}
          metalness={0.15}
          side={THREE.DoubleSide}
        />
      </mesh>
    );
  }

  if (type === 'window') {
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial
            color="#bfe9f5"
            emissive="#3fb6c4"
            emissiveIntensity={0.35}
            roughness={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* frame */}
        <mesh position={[0, 0, -0.004]}>
          <planeGeometry args={[w * 1.28, h * 1.28]} />
          <meshStandardMaterial color="#3a2a1c" roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  if (type === 'trim') {
    // Maroon parapet band — a thin box, not a plane, so it reads as real trim.
    return (
      <mesh position={position} rotation={[0, rotationY, 0]} castShadow>
        <boxGeometry args={[w, h, 0.045]} />
        <meshStandardMaterial color="#6e2430" roughness={0.75} />
      </mesh>
    );
  }

  if (type === 'snowcap') {
    return (
      <mesh position={position} receiveShadow>
        <boxGeometry args={[w, 0.05, h]} />
        <meshStandardMaterial color="#eef3fa" roughness={0.85} />
      </mesh>
    );
  }

  if (type === 'beam') {
    const [length, radius] = size;
    return (
      <mesh position={position} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, length, 8]} />
        <meshStandardMaterial color="#4a3420" roughness={0.9} />
      </mesh>
    );
  }

  // door — free orbit means either face can end up toward the camera, so
  // render both sides rather than relying on winding/normal direction.
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#2a1c10" roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -0.004]}>
        <planeGeometry args={[w * 1.22, h * 1.12]} />
        <meshStandardMaterial color="#4a3420" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// Small bunting of colored prayer flags on a string between a pole and the
// roof peak — a genuine, instantly-recognizable Ladakhi/Himalayan rooftop
// detail, not just a generic 3D-primitive house.
function PrayerFlags({ anchor, scale }) {
  const poleH = 0.34 * scale;
  const flagCount = FLAG_COLORS.length;
  const spread = 0.42 * scale;

  return (
    <group position={anchor}>
      <mesh position={[0, poleH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.012 * scale, 0.012 * scale, poleH, 6]} />
        <meshStandardMaterial color="#7a6a52" roughness={0.9} />
      </mesh>
      {FLAG_COLORS.map((color, i) => {
        const t = flagCount === 1 ? 0.5 : i / (flagCount - 1);
        const x = -spread / 2 + t * spread;
        const sag = Math.sin(t * Math.PI) * 0.05 * scale;
        return (
          <mesh key={color} position={[x, poleH - 0.05 * scale - sag, 0]} rotation={[0, 0, -0.15]}>
            <planeGeometry args={[0.1 * scale, 0.13 * scale]} />
            <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.6} />
          </mesh>
        );
      })}
    </group>
  );
}

function ShelterMesh() {
  const { shape, size, result, wallLayers, materials, openings } = useSimulation();
  const materialRef = useRef();

  const { geometry, decorations } = useMemo(
    () => buildShelterGeometry(shape, size, openings),
    [shape, size, openings]
  );

  const avgTemp = useMemo(() => {
    if (!result?.insideTemp?.values?.length) return 0;
    const vals = result.insideTemp.values;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [result]);

  const tempNorm = THREE.MathUtils.clamp((avgTemp + 20) / 50, 0, 1);

  // Real (or synthetic-fallback) floor-to-roof temperature stratification —
  // see result.verticalProfile, sourced from ANSYS's actual per-height
  // nodal field when live, or a physics-informed synthetic profile in mock
  // mode. Normalized onto the same 0-1 color scale as uTempNorm.
  const profile = useMemo(() => {
    const points = result?.verticalProfile;
    if (!Array.isArray(points) || points.length < 2) return null;
    const sorted = [...points].sort((a, b) => a.heightFrac - b.heightFrac);
    const heights = sorted.map((p) => THREE.MathUtils.clamp(p.heightFrac, 0, 1));
    const temps = sorted.map((p) => THREE.MathUtils.clamp((p.tempC + 20) / 50, 0, 1));
    return { heights, temps, count: Math.min(heights.length, HEATMAP_MAX_PROFILE) };
  }, [result]);

  const firstMaterial = materials.find((m) => m.id === wallLayers[0]?.materialId);
  const tintColor = useMemo(() => new THREE.Color(firstMaterial?.color || '#4f8bf2'), [firstMaterial]);

  const uniforms = useMemo(() => {
    const heights = new Array(HEATMAP_MAX_PROFILE).fill(0);
    const temps = new Array(HEATMAP_MAX_PROFILE).fill(0);
    return {
      uMinY: { value: geometry.boundingBox.min.y },
      uMaxY: { value: geometry.boundingBox.max.y },
      uTempNorm: { value: tempNorm },
      uMaterialTint: { value: tintColor },
      uProfileHeights: { value: heights },
      uProfileTemps: { value: temps },
      uProfileCount: { value: 0 },
      uUseProfile: { value: 0 },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometry]);

  useFrame(() => {
    if (!materialRef.current) return;
    const u = materialRef.current.uniforms;
    u.uTempNorm.value = THREE.MathUtils.lerp(u.uTempNorm.value, tempNorm, 0.06);
    u.uMaterialTint.value.lerp(tintColor, 0.08);

    const targetUseProfile = profile ? 1 : 0;
    u.uUseProfile.value = THREE.MathUtils.lerp(u.uUseProfile.value, targetUseProfile, 0.08);
    if (profile) {
      u.uProfileCount.value = profile.count;
      for (let i = 0; i < profile.count; i++) {
        u.uProfileHeights.value[i] = profile.heights[i];
        u.uProfileTemps.value[i] = THREE.MathUtils.lerp(u.uProfileTemps.value[i] || profile.temps[i], profile.temps[i], 0.1);
      }
    }
  });

  const scale = SIZE_SCALE[size] || 1;
  // Sits right on the ridge/apex, not offset sideways into thin air.
  const flagAnchor = [0, geometry.boundingBox.max.y - 0.01, 0];

  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <shaderMaterial
          ref={materialRef}
          uniforms={uniforms}
          vertexShader={heatmapVertexShader}
          fragmentShader={heatmapFragmentShader}
        />
      </mesh>

      {decorations.map((d, i) => (
        <Decoration key={i} decoration={d} />
      ))}

      <PrayerFlags anchor={flagAnchor} scale={scale} />

      {/* base accent ring — reflects the primary selected wall material */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15 * scale, 1.32 * scale, 48]} />
        <meshStandardMaterial color={firstMaterial?.color || '#4f8bf2'} opacity={0.85} transparent />
      </mesh>

      <Html position={[0, geometry.boundingBox.max.y + 0.62, 0]} center distanceFactor={8}>
        <div className="px-2 py-1 rounded bg-black/60 border border-white/10 text-white text-xs font-semibold whitespace-nowrap backdrop-blur-sm">
          {avgTemp >= 0 ? '+' : ''}
          {avgTemp.toFixed(1)}°C Avg
        </div>
      </Html>
    </group>
  );
}

// Cheap vertical-gradient "sky" — a large backwards-facing sphere with a
// custom shader, so the viewport reads as an actual cold-mountain scene
// instead of a flat dark engineering background.
function SkyDome() {
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#0c1830') },
      uHorizon: { value: new THREE.Color('#4a5f82') },
      uBottom: { value: new THREE.Color('#0a0e1a') },
    }),
    []
  );
  return (
    <mesh scale={[1, 1, 1]}>
      <sphereGeometry args={[60, 24, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          varying vec3 vDir;
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uBottom;
          void main() {
            float h = vDir.y;
            vec3 color = h > 0.0
              ? mix(uHorizon, uTop, smoothstep(0.0, 0.7, h))
              : mix(uHorizon, uBottom, smoothstep(0.0, 0.5, -h));
            gl_FragColor = vec4(color, 1.0);
          }
        `}
      />
    </mesh>
  );
}

// A ring of low-poly snow-capped peaks far behind the shelter, purely for
// context/atmosphere ("suitable for Ladakh") — unlit flat-shaded material
// so it never fights the shelter's own lighting for visual attention.
function Mountains() {
  const peaks = useMemo(() => {
    const items = [];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.12 : -0.1);
      const radius = 13 + ((i * 37) % 5);
      const height = 3.2 + ((i * 53) % 10) / 6;
      const width = 3 + ((i * 19) % 7) / 4;
      items.push({
        position: [Math.sin(angle) * radius, height / 2 - 0.3, Math.cos(angle) * radius],
        height,
        width,
        rot: (i * 0.7) % (Math.PI * 2),
      });
    }
    return items;
  }, []);

  return (
    <group>
      {peaks.map((p, i) => (
        <group key={i} position={p.position} rotation={[0, p.rot, 0]}>
          <mesh position={[0, 0, 0]}>
            <coneGeometry args={[p.width, p.height, 4]} />
            <meshBasicMaterial color="#2c3852" />
          </mesh>
          <mesh position={[0, p.height * 0.3, 0]}>
            <coneGeometry args={[p.width * 0.55, p.height * 0.4, 4]} />
            <meshBasicMaterial color="#c9d6e8" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function ShelterViewport() {
  return (
    <div className="w-full h-full">
      <Canvas
        shadows
        camera={{ position: [3.2, 2.4, 3.6], fov: 42 }}
        gl={{
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <SkyDome />
        <fog attach="fog" args={['#0e1626', 14, 34]} />
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[4, 6, 3]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-3}
          shadow-camera-right={3}
          shadow-camera-top={3}
          shadow-camera-bottom={-3}
        />
        <directionalLight position={[-4, 2, -3]} intensity={0.3} color="#8fb4ff" />
        <hemisphereLight args={['#cfe0ff', '#1a2138', 0.35]} />

        <Suspense fallback={null}>
          <Mountains />
          <ShelterMesh />
          <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={12} blur={2.2} far={2.5} />
        </Suspense>

        {/* snow-toned ground disc, with a faint grid kept for the "engineering tool" read */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
          <circleGeometry args={[9, 48]} />
          <meshStandardMaterial color="#131b30" roughness={0.95} />
        </mesh>
        <gridHelper args={[14, 28, '#2c3a5c', '#1a2338']} />

        <OrbitControls
          enablePan={false}
          minDistance={2.5}
          maxDistance={9}
          maxPolarAngle={Math.PI / 2.05}
        />
      </Canvas>
    </div>
  );
}
