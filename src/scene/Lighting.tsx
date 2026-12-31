export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[2, 5, 4]} intensity={1.1} color="#e2e8f0" />
      <pointLight position={[-3.5, 2.2, 2.8]} intensity={3.2} color="#22d3ee" distance={10} />
      <pointLight position={[3.5, 1.8, 2.8]} intensity={3.0} color="#a855f7" distance={10} />
      <pointLight position={[0, -2.5, 2.0]} intensity={1.4} color="#38bdf8" distance={8} />
    </>
  );
}
