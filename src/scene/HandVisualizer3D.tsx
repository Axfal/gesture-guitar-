import { useFrame } from '@react-three/fiber';
import { type MutableRefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GestureFrameSnapshot, Handedness } from '../types';

const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

interface HandVisualizer3DProps {
  snapshotRef: MutableRefObject<GestureFrameSnapshot | null>;
}

/**
 * Renders crisp white 3D cylindrical hand & finger bone lines,
 * white joint spheres, and white fingertip reticles over the user's hands.
 */
export function HandVisualizer3D({ snapshotRef }: HandVisualizer3DProps) {
  return (
    <group>
      <SingleHandAR side="Left" snapshotRef={snapshotRef} />
      <SingleHandAR side="Right" snapshotRef={snapshotRef} />
    </group>
  );
}

function SingleHandAR({
  side,
  snapshotRef,
}: {
  side: Handedness;
  snapshotRef: MutableRefObject<GestureFrameSnapshot | null>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const jointMeshRef = useRef<THREE.InstancedMesh>(null);
  const boneMeshRef = useRef<THREE.InstancedMesh>(null);
  const indexCursorRef = useRef<THREE.Mesh>(null);
  const pinchRingRef = useRef<THREE.Mesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const vecA = useMemo(() => new THREE.Vector3(), []);
  const vecB = useMemo(() => new THREE.Vector3(), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const midVec = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);

  useFrame(() => {
    const group = groupRef.current;
    const joints = jointMeshRef.current;
    const bones = boneMeshRef.current;
    const indexCursor = indexCursorRef.current;
    const pinchRing = pinchRingRef.current;
    if (!group || !joints || !bones) return;

    const snapshot = snapshotRef.current;
    const hand = snapshot?.hands.find((h) => h.handedness === side);

    if (!hand || hand.worldLandmarks.length < 21) {
      group.visible = false;
      return;
    }

    group.visible = true;

    for (let i = 0; i < 21; i++) {
      const pt = hand.worldLandmarks[i];
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.rotation.set(0, 0, 0);
      const isTip = FINGERTIP_INDICES.has(i);
      dummy.scale.setScalar(isTip ? 1.4 : 0.9);
      dummy.updateMatrix();
      joints.setMatrixAt(i, dummy.matrix);
    }
    joints.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const [aIdx, bIdx] = HAND_CONNECTIONS[i];
      const a = hand.worldLandmarks[aIdx];
      const b = hand.worldLandmarks[bIdx];

      vecA.set(a.x, a.y, a.z);
      vecB.set(b.x, b.y, b.z);
      dirVec.subVectors(vecB, vecA);
      const len = dirVec.length();

      if (len < 1e-5) {
        dummy.scale.setScalar(0);
      } else {
        midVec.addVectors(vecA, vecB).multiplyScalar(0.5);
        dirVec.normalize();
        quat.setFromUnitVectors(upVec, dirVec);
        dummy.position.copy(midVec);
        dummy.quaternion.copy(quat);
        dummy.scale.set(1, len, 1);
      }
      dummy.updateMatrix();
      bones.setMatrixAt(i, dummy.matrix);
    }
    bones.instanceMatrix.needsUpdate = true;

    if (indexCursor) {
      const tip = hand.fingertips.index;
      indexCursor.position.set(tip.x, tip.y, tip.z + 0.03);
    }

    if (pinchRing && snapshot) {
      const pinch = snapshot.pinches[side];
      pinchRing.visible = pinch.isPinching;
      if (pinch.isPinching) {
        pinchRing.position.set(pinch.position.x, pinch.position.y, pinch.position.z + 0.04);
        const s = 0.85 + pinch.strength * 0.6;
        pinchRing.scale.set(s, s, 1);
      }
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <instancedMesh ref={jointMeshRef} args={[undefined, undefined, 21]}>
        <sphereGeometry args={[0.024, 14, 14]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.65}
          roughness={0.2}
        />
      </instancedMesh>

      <instancedMesh ref={boneMeshRef} args={[undefined, undefined, HAND_CONNECTIONS.length]}>
        <cylinderGeometry args={[0.012, 0.012, 1, 10]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.55}
          transparent
          opacity={0.95}
          roughness={0.25}
        />
      </instancedMesh>

      <mesh ref={indexCursorRef}>
        <ringGeometry args={[0.046, 0.072, 28]} />
        <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.95} />
      </mesh>

      <mesh ref={pinchRingRef} visible={false}>
        <ringGeometry args={[0.065, 0.098, 28]} />
        <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.98} />
      </mesh>
    </group>
  );
}
