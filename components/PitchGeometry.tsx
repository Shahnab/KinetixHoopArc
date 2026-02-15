import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { 
  HALF_LENGTH, HALF_WIDTH, COLORS, 
  KEY_DEPTH, KEY_WIDTH,
  THREE_POINT_RADIUS,
  HOOP_HEIGHT, HOOP_RADIUS, HOOP_OFFSET,
  BACKBOARD_WIDTH, BACKBOARD_HEIGHT
} from '../constants';

const LineShape: React.FC<{ points: [number, number, number][], color?: string, lineWidth?: number, opacity?: number }> = ({ 
  points, 
  color = COLORS.lines, 
  lineWidth = 3,
  opacity = 0.8 
}) => {
  const vectors = useMemo(() => points.map(p => new THREE.Vector3(...p)), [points]);
  return <Line points={vectors} color={color} lineWidth={lineWidth} transparent opacity={opacity} />;
};

// Procedural Basketball Net Component
const BasketballNet: React.FC = () => {
    // Generate the geometry for a realistic diamond-pattern net
    const { geometry } = useMemo(() => {
        const points: THREE.Vector3[] = [];
        
        // Net parameters
        const topRadius = 0.23;
        const midRadius = 0.15; // Narrows down
        const bottomRadius = 0.18; // Flares slightly or stays narrow
        const height = 0.45;
        const verticalSegments = 5; // Rows of diamonds
        const radialSegments = 12; // 12 loops standard for NBA rims

        for (let row = 0; row < verticalSegments; row++) {
            const y1 = - (row / verticalSegments) * height;
            const y2 = - ((row + 1) / verticalSegments) * height;
            
            // Interpolate radius
            const t1 = row / verticalSegments;
            const t2 = (row + 1) / verticalSegments;
            
            // Custom curve profile for the net (Wide -> Narrow -> Vertical)
            const getRadius = (t: number) => {
                if (t < 0.6) return THREE.MathUtils.lerp(topRadius, midRadius, t / 0.6);
                return midRadius; // Stay narrow at bottom
            };

            const r1 = getRadius(t1);
            const r2 = getRadius(t2);

            for (let i = 0; i < radialSegments; i++) {
                // Diamond pattern logic: staggered angles
                // Row 0: angles 0, 30, 60...
                // Row 1: angles 15, 45, 75...
                
                const angleStep = (Math.PI * 2) / radialSegments;
                const offset1 = (row % 2) * (angleStep / 2);
                const offset2 = ((row + 1) % 2) * (angleStep / 2);

                const angle1 = i * angleStep + offset1;
                // Connect to two points below to form diamonds? 
                // Actually simple zigzag works best for low poly look
                // Connect current knot to next row's two adjacent knots
                
                // Let's just draw lines from current row knot to next row knot (zigzag)
                // Current knot
                const p1 = new THREE.Vector3(Math.cos(angle1) * r1, y1, Math.sin(angle1) * r1);
                
                // Next row neighbors
                // We connect to the knot "left" and "right" below us to form the diamond
                // Standard net: 12 loops. Each loop connects to neighbors.
                
                // Simplified construction:
                // Draw line from (Row, i) to (Row+1, i) ? No that's vertical.
                // Draw line from (Row, i) to (Row+1, i) with angular shift
                
                const angle2A = i * angleStep + offset2;
                const angle2B = ((i + 1) % radialSegments) * angleStep + offset2; // Wrap around?
                
                // Let's rely on a simpler "Lines" approach: 
                // A series of zig-zags rings.
                
                const p2 = new THREE.Vector3(Math.cos(angle2A) * r2, y2, Math.sin(angle2A) * r2);
               
                points.push(p1);
                points.push(p2);
                
                // Cross diagonals for fuller look?
                const anglePrev = (i === 0 ? radialSegments -1 : i - 1) * angleStep + offset2;
                const p3 = new THREE.Vector3(Math.cos(anglePrev) * r2, y2, Math.sin(anglePrev) * r2);
                points.push(p1);
                points.push(p3);
            }
        }
        
        const geom = new THREE.BufferGeometry().setFromPoints(points);
        return { geometry: geom };
    }, []);

    return (
        <group position={[0, -0.015, 0]}>
             <lineSegments geometry={geometry}>
                <lineBasicMaterial color="#dddddd" linewidth={1} transparent opacity={0.6} />
             </lineSegments>
             {/* Add a subtle thicker white rope look using tube if performance allows, 
                 but for webgl lines are cleaner for nets usually unless close up.
                 Let's add a "Rim Tie" ring at the top */}
             <mesh position={[0, 0, 0]} rotation={[Math.PI/2, 0, 0]}>
                <torusGeometry args={[0.225, 0.003, 8, 32]} />
                <meshBasicMaterial color="white" />
             </mesh>
        </group>
    );
};

const Hoop: React.FC<{ side: 'left' | 'right' }> = ({ side }) => {
    // Coordinates
    const isLeft = side === 'left';
    const direction = isLeft ? 1 : -1;
    const baseline = isLeft ? -HALF_LENGTH : HALF_LENGTH;
    
    // FIBA Specs
    const backboardX = baseline + (direction * 1.2);
    const hoopX = baseline + (direction * 1.575);
    
    // Dimensions
    const boardW = 1.8;
    const boardH = 1.05;
    const boardThick = 0.05;

    // Materials - High Fidelity
    // "Schelde Blue" Padding -> Changed to Light Greyish per user request
    const paddingMaterial = useMemo(() => new THREE.MeshStandardMaterial({ 
        color: "#b0b3b8", // Light Greyish (Concrete/Cloud)
        roughness: 0.6,
        metalness: 0.1,
    }), []); 
    
    const metalWhite = useMemo(() => new THREE.MeshStandardMaterial({  
        color: "#eeeeee", 
        metalness: 0.3, 
        roughness: 0.4 
    }), []);

    const glassMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({ 
        color: "#ffffff", 
        transmission: 0.99, 
        opacity: 0.2, 
        transparent: true,
        roughness: 0.05, 
        metalness: 0.1,
        thickness: 0.02,
        ior: 1.5,
        clearcoat: 1.0,
        side: THREE.DoubleSide
    }), []);

    const metalBlack = useMemo(() => new THREE.MeshStandardMaterial({ 
        color: "#1a1a1a", 
        metalness: 0.6, 
        roughness: 0.4 
    }), []);
    
    // ... rest of materials ...
    const rimOrange = useMemo(() => new THREE.MeshStandardMaterial({ 
        color: "#ff3b00", 
        metalness: 0.2, 
        roughness: 0.3,
        emissive: "#aa1100",
        emissiveIntensity: 0.1
    }), []);

    return (
        <group>
            {/* --- PRO ARENA STANCHION (Modern "Super Sam" Style) --- */}
            
            {/* 1. The BASE UNIT (Massive padded block) */}
            {/* Positioned far back from baseline */}
            <group position={[baseline - (direction * 2.8), 0, 0]}>
                 
                 {/* Main Housing Body */}
                 <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
                     <boxGeometry args={[2.5, 1.6, 1.3]} />
                     <primitive object={paddingMaterial} />
                 </mesh>

                 {/* Tapered Front Nose */}
                 {/* Uses a rotated box to create the wedge shape */}
                 <mesh position={[direction * 1.55, 0.6, 0]} rotation={[0, 0, isLeft ? -0.4 : 0.4]} castShadow>
                     <boxGeometry args={[1.8, 1.2, 1.3]} />
                     <primitive object={paddingMaterial} />
                 </mesh>

                 {/* Rear Stability Weight */}
                 <mesh position={[-direction * 1.4, 0.5, 0]} castShadow>
                     <boxGeometry args={[0.8, 1.0, 1.3]} />
                     <primitive object={paddingMaterial} />
                 </mesh>
            </group>
            
            {/* 2. The BOOM ARM (Hydra-Rib / Parallel Linkage) */}
            {/* The main structure that holds the board */}
            
            <group position={[baseline - (direction * 2.2), 0, 0]}>
                
                {/* Main Lower Upright (Angled forward) */}
                <mesh position={[0, 1.8, 0]} rotation={[0, 0, isLeft ? -0.25 : 0.25]} castShadow>
                     <boxGeometry args={[0.5, 3.8, 0.5]} />
                     <primitive object={metalWhite} />
                </mesh>

                {/* Secondary Support Struts (Pistons behind main arm) */}
                <mesh position={[-direction * 0.4, 1.6, 0.3]} rotation={[0, 0, isLeft ? -0.28 : 0.28]}>
                     <cylinderGeometry args={[0.08, 0.08, 3.5]} />
                     <meshStandardMaterial color="#333" />
                </mesh>
                <mesh position={[-direction * 0.4, 1.6, -0.3]} rotation={[0, 0, isLeft ? -0.28 : 0.28]}>
                     <cylinderGeometry args={[0.08, 0.08, 3.5]} />
                     <meshStandardMaterial color="#333" />
                </mesh>

                {/* Top Extension Arm (Reaches out to board) */}
                {/* Connects from top of upright to back of board */}
                
                {/* 1. The main beam - positioned BEHIND the board */}
                {/* Lowered slightly to not clip through the shot path if camera is high */}
                {/* Shortened so it stops at the back of the board, doesn't go through it */}
                <mesh position={[direction * 1.5, 3.4, 0]} rotation={[0, 0, isLeft ? -0.05 : 0.05]} castShadow>
                     <boxGeometry args={[3.2, 0.4, 0.4]} />
                     <primitive object={metalWhite} />
                </mesh>
                
                {/* Padding SLEEVE on the Extension Arm (Safety) */}
                {/* This was obstructing the view/shot - moved back */}
                <mesh position={[direction * 1.5, 3.35, 0]} rotation={[0, 0, isLeft ? -0.05 : 0.05]} castShadow>
                     <boxGeometry args={[2.0, 0.5, 0.5]} />
                     <primitive object={paddingMaterial} />
                </mesh>

                {/* The "Neck" Joint (Pivot point at top of upright) */}
                <mesh position={[direction * 0.2, 3.2, 0]}>
                    <cylinderGeometry args={[0.3, 0.3, 0.7]} rotation={[Math.PI/2, 0, 0]} />
                    <primitive object={metalWhite} />
                </mesh>
            </group>

            {/* --- BACKBOARD SYSTEM --- */}
            <group position={[backboardX, 3.05 - 0.15 + (boardH/2), 0]} rotation={[0, isLeft ? 0 : Math.PI, 0]}>
                
                {/* Rear Mounting Frame (H-Bracket) */}
                <group position={[-0.08, 0, 0]}>
                    <mesh position={[0, 0, 0.4]}> <boxGeometry args={[0.05, 0.7, 0.05]} /> <primitive object={metalBlack} /> </mesh>
                    <mesh position={[0, 0, -0.4]}> <boxGeometry args={[0.05, 0.7, 0.05]} /> <primitive object={metalBlack} /> </mesh>
                    <mesh position={[0, 0.3, 0]}> <boxGeometry args={[0.05, 0.05, 1.0]} /> <primitive object={metalBlack} /> </mesh>
                    <mesh position={[0, -0.3, 0]}> <boxGeometry args={[0.05, 0.05, 1.0]} /> <primitive object={metalBlack} /> </mesh>
                </group>

                {/* THE GLASS (Main Board) */}
                <mesh castShadow receiveShadow>
                    <boxGeometry args={[boardThick, boardH, boardW]} /> 
                    <primitive object={glassMaterial} />
                </mesh>

                {/* Outer Frame (Aluminum) */}
                <group>
                     {/* Top/Bottom */}
                     <mesh position={[0, boardH/2, 0]}> <boxGeometry args={[0.06, 0.03, boardW]} /> <meshStandardMaterial color="#silver" metalness={0.8} /> </mesh>
                     <mesh position={[0, -boardH/2, 0]}> <boxGeometry args={[0.06, 0.03, boardW]} /> <meshStandardMaterial color="#silver" metalness={0.8} /> </mesh>
                     {/* Sides */}
                     <mesh position={[0, 0, boardW/2]}> <boxGeometry args={[0.06, boardH + 0.06, 0.03]} /> <meshStandardMaterial color="#silver" metalness={0.8} /> </mesh>
                     <mesh position={[0, 0, -boardW/2]}> <boxGeometry args={[0.06, boardH + 0.06, 0.03]} /> <meshStandardMaterial color="#silver" metalness={0.8} /> </mesh>
                </group>

                {/* Bottom Safety Padding (Blue) */}
                <mesh position={[0, -boardH/2 + 0.035, 0]}>
                     <boxGeometry args={[0.08, 0.07, boardW]} />
                     <primitive object={paddingMaterial} />
                </mesh>

                {/* --- MARKINGS (White Tape) --- */}
                {/* We use thin boxes slightly pushed out from the glass to avoid Z-fighting */}
                <group position={[boardThick/2 + 0.002, 0, 0]}> 
                    
                     {/* 1. Target Square (Connected box) */}
                     <group position={[0, -0.2, 0]}>
                         {/* Top segment */}
                         <mesh position={[0, 0.225, 0]}> <boxGeometry args={[0.001, 0.05, 0.64]} /> <meshBasicMaterial color="white" /> </mesh>
                         {/* Bottom segment */}
                         <mesh position={[0, -0.225, 0]}> <boxGeometry args={[0.001, 0.05, 0.64]} /> <meshBasicMaterial color="white" /> </mesh>
                         {/* Left vertical */}
                         <mesh position={[0, 0, -0.295]}> <boxGeometry args={[0.001, 0.5, 0.05]} /> <meshBasicMaterial color="white" /> </mesh>
                         {/* Right vertical */}
                         <mesh position={[0, 0, 0.295]}> <boxGeometry args={[0.001, 0.5, 0.05]} /> <meshBasicMaterial color="white" /> </mesh>
                     </group>

                     {/* 2. Outer Border (Perimeter tape) */}
                     {/* Top */}
                     <mesh position={[0, boardH/2 - 0.025, 0]}> <boxGeometry args={[0.001, 0.05, boardW - 0.1]} /> <meshBasicMaterial color="white" /> </mesh>
                     {/* Sides */}
                     <mesh position={[0, 0, boardW/2 - 0.025]}> <boxGeometry args={[0.001, boardH - 0.1, 0.05]} /> <meshBasicMaterial color="white" /> </mesh>
                     <mesh position={[0, 0, -boardW/2 + 0.025]}> <boxGeometry args={[0.001, boardH - 0.1, 0.05]} /> <meshBasicMaterial color="white" /> </mesh>
                </group>
            </group>

            {/* --- RIM & NET ASSEMBLY --- */}
            <group position={[hoopX, 3.05, 0]}>
                
                {/* 1. Breakaway Box (Spring housing) - MOVED BEHIND RIM */}
                {/* Positioned towards the backboard (negative X relative to hoop center if isLeft) */}
                <mesh position={[isLeft ? -0.28 : 0.28, 0, 0]} castShadow>
                     <boxGeometry args={[0.15, 0.12, 0.15]} />
                     <primitive object={rimOrange} />
                </mesh>
                
                {/* 2. L-Plate Connector - BEHIND BOX */}
                <mesh position={[isLeft ? -0.38 : 0.38, 0.02, 0]}>
                     <boxGeometry args={[0.1, 0.15, 0.2]} />
                     <primitive object={metalBlack} />
                </mesh>

                {/* 3. The Rim (Torus) */}
                <mesh rotation={[Math.PI/2, 0, 0]} castShadow>
                    <torusGeometry args={[0.23, 0.012, 16, 64]} />
                    <primitive object={rimOrange} />
                </mesh>
                
                {/* 4. Net Hooks (Tiny details under rim) */}
                <mesh position={[0, -0.01, 0]} rotation={[Math.PI/2, 0, 0]}>
                     <torusGeometry args={[0.23, 0.002, 8, 32]} />
                     <meshBasicMaterial color="#cc3300" />
                </mesh>

                {/* 5. The Procedural Net */}
                <BasketballNet />

            </group>
        </group>
    )
}

// 3-Point Line Helper Component
const ThreePointLine: React.FC<{ side: 'left' | 'right', y: number }> = ({ side, y }) => {
    const isLeft = side === 'left';
    // Center of the arc is exactly under the hoop center
    // Hoop center x = baseline + 1.575. 
    // Baseline = -HALF_LENGTH (left) or HALF_LENGTH (right)
    const hoopX = isLeft ? (-HALF_LENGTH + 1.575) : (HALF_LENGTH - 1.575);
    const rotation = isLeft ? -Math.PI / 2 : Math.PI / 2;

    // Dimensions
    const radius = 6.75; // FIBA
    const sideLineCheck = 0.9; // Distance from sideline in meters (FIBA rules: min 0.9m)
    // The arc intersect point calculation:
    // If the court is narrow (15m width), the arc might go out of bounds if we don't cut it.
    // 15m width => +/- 7.5m
    // 0.9m from sideline => max width of 3pt line is +/- 6.6m
    // BUT radius is 6.75m! So the arc MUST be cut by straight lines.
    
    // Calculate the Z where the arc meets the straight lines.
    // The straight line is at z = +/- 6.6m (if adhering to 0.9m rule) or usually just tangent.
    // For FIBA, the straight line is simply perpendicular to the baseline.
    // Actually, in FIBA 2010+, the arc is 6.75m radius. The straight lines are 0.9m from the sideline.
    // Court width = 15m. Half width = 7.5m. 
    // Straight line Z position = +/- (7.5 - 0.9) = +/- 6.6m.
    
    // We need to draw:
    // 1. Straight line from baseline to intersection point
    // 2. Arc between intersection points
    // 3. Straight line back to baseline
    
    const maxZ = HALF_WIDTH - 0.9; // 6.6m
    // Intersection X calculation: x^2 + z^2 = r^2  (relative to hoop center)
    // x = sqrt(r^2 - z^2)
    const dx = Math.sqrt(radius * radius - maxZ * maxZ); // sqrt(6.75^2 - 6.6^2) = sqrt(45.56 - 43.56) = sqrt(1.99) ~= 1.41m
    
    // Vertex Points for the line
    const points: [number, number, number][] = [];
    const segments = 32;
    
    const startAngle = Math.asin(maxZ / radius); // Angle where straight line meets arc
    const endAngle = -startAngle;
    
    // 1. Top Straight Line (relative to hoop center)
    // Starts at baseline (x = -1.575 relative to hoop), z = -maxZ
    // Ends at arc start (x = dx, z = -maxZ)
    points.push([-1.575, 0, -maxZ]); 
    points.push([dx, 0, -maxZ]);

    // 2. The Arc
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        // Interpolate angle from -Start to +Start (or vice versa depending on winding)
        // We want to go from z = -6.6 to z = +6.6
        // Angle 0 is straight forward (x=r, z=0)
        // So we go from -angle to +angle
        const currentAngle = -startAngle + t * (2 * startAngle); // -1.36 to +1.36 rads
        
        const px = Math.cos(currentAngle) * radius;
        const pz = Math.sin(currentAngle) * radius;
        points.push([px, 0, pz]);
    }

    // 3. Bottom Straight Line
    // Ends at baseline (x = -1.575 relative to hoop), z = maxZ
    points.push([dx, 0, maxZ]); // Redundant but safe
    points.push([-1.575, 0, maxZ]);
    
    const vectors = useMemo(() => {
        return points.map(p => {
            // Transform local point to world point
            // Local P is (x, 0, z) relative to hoop center, facing +X
            
            // 1. Rotation? No, points calculated assuming +X is "forward".
            // 2. Direction flip
            const px = p[0] * (isLeft ? 1 : -1); 
            const pz = p[2] * (isLeft ? 1 : -1); // Symmetry across Z doesn't matter for Z coords actually
            
            // 3. Translation
            const wx = hoopX + px;
            const wy = y;
            const wz = p[2]; // Z is centered at 0
            
            return new THREE.Vector3(wx, wy, wz);
        })
    }, [points, hoopX, y, isLeft]);

    return <Line points={vectors} color={COLORS.lines} lineWidth={3} transparent opacity={0.8} />;
};

export const PitchGeometry: React.FC = () => {
  const y = 0.04; // Slightly raised above floor

  return (
    <group>
      {/* Main Court Lines */}
      <group>
        {/* Outer Boundary */}
        <LineShape points={[
          [-HALF_LENGTH, y, -HALF_WIDTH],
          [HALF_LENGTH, y, -HALF_WIDTH],
          [HALF_LENGTH, y, HALF_WIDTH],
          [-HALF_LENGTH, y, HALF_WIDTH],
          [-HALF_LENGTH, y, -HALF_WIDTH],
        ]} color={COLORS.lines} lineWidth={4} opacity={0.9} />

        {/* Half Court Line */}
        <LineShape points={[
          [0, y, -HALF_WIDTH],
          [0, y, HALF_WIDTH],
        ]} />

        {/* Center Circle */}
        <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <ringGeometry args={[1.8, 1.85, 64]} />
            <meshBasicMaterial color={COLORS.lines} transparent opacity={0.8} />
          </mesh>
        </group>

        {/* Left Key (Restricted Area) */}
        <LineShape points={[
          [-HALF_LENGTH, y, -KEY_WIDTH / 2],
          [-HALF_LENGTH + KEY_DEPTH, y, -KEY_WIDTH / 2],
          [-HALF_LENGTH + KEY_DEPTH, y, KEY_WIDTH / 2],
          [-HALF_LENGTH, y, KEY_WIDTH / 2],
        ]} />

        {/* Left 3-Point Line (Correct Geometry) */}
        <ThreePointLine side="left" y={y} />

        {/* Right Key */}
        <LineShape points={[
          [HALF_LENGTH, y, -KEY_WIDTH / 2],
          [HALF_LENGTH - KEY_DEPTH, y, -KEY_WIDTH / 2],
          [HALF_LENGTH - KEY_DEPTH, y, KEY_WIDTH / 2],
          [HALF_LENGTH, y, KEY_WIDTH / 2],
        ]} />

        {/* Right 3-Point Line (Correct Geometry) */}
        <ThreePointLine side="right" y={y} />

      </group>

      {/* Hoops - Only rendering the target hoop (Left) */}
      <Hoop side="left" />
      {/* <Hoop side="right" /> Removed per user request */}

    </group>
  );
};