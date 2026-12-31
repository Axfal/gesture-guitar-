import { useMemo } from 'react';
import * as THREE from 'three';
import { useInstrumentStore } from '../state/useInstrumentStore';

export function InteractionSpace() {
  const stringDraft = useInstrumentStore((s) => s.stringDraft);

  const beam = useMemo(() => {
    if (!stringDraft) return null;
    const a = new THREE.Vector3(stringDraft.start.x, stringDraft.start.y, stringDraft.start.z);
    const b = new THREE.Vector3(stringDraft.current.x, stringDraft.current.y, stringDraft.current.z);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion();
    if (len > 1e-5) {
      quat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    return { mid, len, quat };
  }, [stringDraft]);

  if (!stringDraft || !beam) return null;

  return (
    <group>
      {beam.len > 0.02 && (
        <mesh position={beam.mid} quaternion={beam.quat}>
          <cylinderGeometry args={[0.014, 0.014, beam.len, 10]} />
          <meshStandardMaterial color="#0f172a" emissive="#1e293b" emissiveIntensity={0.6} />
        </mesh>
      )}
      <mesh position={[stringDraft.start.x, stringDraft.start.y, stringDraft.start.z]}>
        <sphereGeometry args={[0.048, 16, 16]} />
        <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[stringDraft.current.x, stringDraft.current.y, stringDraft.current.z]}>
        <sphereGeometry args={[0.048, 16, 16]} />
        <meshStandardMaterial color="#9333ea" emissive="#9333ea" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}
