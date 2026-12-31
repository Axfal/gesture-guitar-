import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { StringInstrumentConfig, VirtualString } from '../../types';
import type { StringPhysicsEngine } from './StringPhysics';

interface StringRendererProps {
  config: StringInstrumentConfig;
  physics: StringPhysicsEngine;
  onPluckString: (stringId: string) => void;
}

export function StringRenderer({
  config,
  physics,
  onPluckString,
}: StringRendererProps) {
  useFrame((_, delta) => {
    physics.step(Math.min(delta, 0.05), config.strings);
  });

  return (
    <group>
      {config.strings.map((str) => (
        <SingleARString
          key={str.id}
          str={str}
          physics={physics}
          onPluck={() => onPluckString(str.id)}
        />
      ))}
    </group>
  );
}

const SEGMENTS = 36;

function SingleARString({
  str,
  physics,
  onPluck,
}: {
  str: VirtualString;
  physics: StringPhysicsEngine;
  onPluck: () => void;
}) {
  const segMeshRef = useRef<THREE.InstancedMesh>(null);
  const blurMeshRef = useRef<THREE.Mesh>(null);
  const blurMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const pA = useMemo(() => new THREE.Vector3(), []);
  const pB = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const mid = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);

  const dx = str.endAnchor.x - str.startAnchor.x;
  const dy = str.endAnchor.y - str.startAnchor.y;
  const dz = str.endAnchor.z - str.startAnchor.z;
  const len2d = Math.hypot(dx, dy);
  const normX = len2d > 1e-6 ? -dy / len2d : 0;
  const normY = len2d > 1e-6 ? dx / len2d : 1;
  const totalLength = Math.hypot(dx, dy, dz);

  const hitQuaternion = useMemo(() => {
    const v = new THREE.Vector3(dx, dy, dz).normalize();
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v);
    return q;
  }, [dx, dy, dz]);

  useFrame(() => {
    const mesh = segMeshRef.current;
    if (!mesh) return;

    const a = str.startAnchor;
    const state = physics.getState(str.id);
    const energy = state
      ? Math.min(1, state.amplitude * 4.5 + Math.abs(state.pullDisplacement) * 2.5)
      : 0;
    const radiusScale = 1 + energy * 0.35;

    for (let i = 0; i < SEGMENTS; i++) {
      const t0 = i / SEGMENTS;
      const t1 = (i + 1) / SEGMENTS;
      const d0 = physics.sampleDisplacementAt(str.id, t0);
      const d1 = physics.sampleDisplacementAt(str.id, t1);

      pA.set(
        a.x + dx * t0 + d0 * normX,
        a.y + dy * t0 + d0 * normY,
        a.z + dz * t0 + Math.abs(d0) * 0.16,
      );
      pB.set(
        a.x + dx * t1 + d1 * normX,
        a.y + dy * t1 + d1 * normY,
        a.z + dz * t1 + Math.abs(d1) * 0.16,
      );

      dir.subVectors(pB, pA);
      const segLen = dir.length();
      if (segLen < 1e-5) {
        dummy.scale.setScalar(0);
      } else {
        mid.addVectors(pA, pB).multiplyScalar(0.5);
        dir.normalize();
        quat.setFromUnitVectors(upVec, dir);
        dummy.position.copy(mid);
        dummy.quaternion.copy(quat);
        dummy.scale.set(radiusScale, segLen * 1.06, radiusScale);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;

    // Subtle realistic motion-blur envelope while string is vibrating fast
    if (blurMeshRef.current && blurMatRef.current) {
      const amp = state?.amplitude ?? 0;
      blurMeshRef.current.visible = amp > 0.015;
      if (amp > 0.015) {
        blurMeshRef.current.scale.set(1, 1 + amp * 8, 1);
        blurMatRef.current.opacity = Math.min(0.28, amp * 1.1);
      }
    }
  });

  const midX = (str.startAnchor.x + str.endAnchor.x) / 2;
  const midY = (str.startAnchor.y + str.endAnchor.y) / 2;
  const midZ = (str.startAnchor.z + str.endAnchor.z) / 2;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onPluck();
  };

  return (
    <group>
      <mesh position={[str.startAnchor.x, str.startAnchor.y, str.startAnchor.z]}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshStandardMaterial color={str.color} metalness={0.75} roughness={0.22} />
      </mesh>
      <mesh position={[str.endAnchor.x, str.endAnchor.y, str.endAnchor.z]}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshStandardMaterial color={str.color} metalness={0.75} roughness={0.22} />
      </mesh>

      {/* Smooth 36-segment dark metallic vibrating guitar string */}
      <instancedMesh ref={segMeshRef} args={[undefined, undefined, SEGMENTS]}>
        <cylinderGeometry args={[0.014, 0.014, 1, 12]} />
        <meshStandardMaterial
          color={str.color}
          emissive={str.color}
          emissiveIntensity={0.3}
          metalness={0.7}
          roughness={0.25}
        />
      </instancedMesh>

      {/* Soft optical vibration envelope when struck */}
      <mesh
        ref={blurMeshRef}
        position={[midX, midY, midZ]}
        quaternion={hitQuaternion}
        visible={false}
      >
        <planeGeometry args={[Math.max(0.05, totalLength), 0.045]} />
        <meshBasicMaterial
          ref={blurMatRef}
          color={str.color}
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh
        position={[midX, midY, midZ]}
        quaternion={hitQuaternion}
        onClick={handleClick}
      >
        <boxGeometry args={[Math.max(0.05, totalLength), 0.1, 0.06]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}
