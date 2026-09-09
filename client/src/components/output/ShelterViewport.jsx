import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { heatmapVertexShader, heatmapFragmentShader, HEATMAP_MAX_PROFILE } from './heatmapShader';
import { buildShelterGeometry, SIZE_SCALE } from './shelterGeometry';
import { useSimulation } from '../../context/SimulationContext';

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
      <mesh position={position} rotation={[0, rotationY, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial
          color="#bfe9f5"
          emissive="#3fb6c4"
          emissiveIntensity={0.35}
          roughness={0.2}
          side={THREE.DoubleSide}
        />
      </mesh>
    );
  }

  // door — free orbit means either face can end up toward the camera, so
  // render both sides rather than relying on winding/normal direction.
  return (
    <mesh position={position} rotation={[0, rotationY, 0]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color="#2a1c10" roughness={0.85} side={THREE.DoubleSide} />
    </mesh>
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

      {/* base accent ring — reflects the primary selected wall material */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15 * (SIZE_SCALE[size] || 1), 1.32 * (SIZE_SCALE[size] || 1), 48]} />
        <meshStandardMaterial color={firstMaterial?.color || '#4f8bf2'} opacity={0.85} transparent />
      </mesh>

      <Html position={[0, geometry.boundingBox.max.y + 0.35, 0]} center distanceFactor={8}>
        <div className="px-2 py-1 rounded bg-black/60 border border-white/10 text-white text-xs font-semibold whitespace-nowrap backdrop-blur-sm">
          {avgTemp >= 0 ? '+' : ''}
          {avgTemp.toFixed(1)}°C Avg
        </div>
      </Html>
    </group>
  );
}

export default function ShelterViewport() {
  return (
    <div className="w-full h-full">
      <Canvas
        shadows
        camera={{ position: [3.2, 2.4, 3.6], fov: 42 }}
        gl={{ preserveDrawingBuffer: true }}
      >
        <color attach="background" args={['#0a0e1a']} />
        <ambientLight intensity={0.55} />
        <directionalLight
          position={[4, 6, 3]}
          intensity={1.1}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-4, 2, -3]} intensity={0.25} />

        <Suspense fallback={null}>
          <ShelterMesh />
          <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={10} blur={2} far={2} />
        </Suspense>

        <gridHelper args={[14, 28, '#26304f', '#161d33']} />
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
