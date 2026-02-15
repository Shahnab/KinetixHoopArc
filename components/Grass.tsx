import React, { useMemo } from 'react';
import { PITCH_LENGTH, PITCH_WIDTH } from '../constants';

export const Grass: React.FC = () => {
  return (
    // Lowered Y slightly to avoid z-fighting with lines
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[PITCH_LENGTH + 20, PITCH_WIDTH + 20]} />
      <meshStandardMaterial 
        color="#000000"
        roughness={0.05}
        metalness={0.9}
        envMapIntensity={1.0}
      />
    </mesh>
  );
};
