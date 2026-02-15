import * as THREE from 'three';
import { Shot } from './types';

// Standard Basketball Court Dimensions (Meters - FIBA ish)
export const PITCH_LENGTH = 28;
export const PITCH_WIDTH = 15;
export const HALF_LENGTH = PITCH_LENGTH / 2;
export const HALF_WIDTH = PITCH_WIDTH / 2;
export const HOOP_HEIGHT = 3.05;
export const HOOP_RADIUS = 0.23; // 45cm diameter
export const BACKBOARD_WIDTH = 1.8;
export const BACKBOARD_HEIGHT = 1.05;
// Center of hoop is 1.575m from baseline. 
// Baseline is at x = -HALF_LENGTH (and +HALF_LENGTH)
export const HOOP_OFFSET = 1.575; 

export const THREE_POINT_RADIUS = 6.75;
export const KEY_WIDTH = 4.9;
export const KEY_DEPTH = 5.8; // From baseline to free throw line

// Aesthetics - Blue/Red Court
export const COLORS = {
  ground: '#1d428a',     // Main Court Blue
  lines: '#ffffff',      // White markings
  linesEmissive: '#ffffff',
  text: '#ffffff',       // White text
  shotTrace: '#ffffff',  
  goalPoint: '#66ff66',  // Lighter Green
  missPoint: '#ff6666',  // Lighter Red
  highlight: '#ffffff',  
};

// Simulation Utils

// Physics Constants
const GRAVITY = 9.81; // m/s^2

/**
 * Calculates a physics-based projectile trajectory.
 * Returns a list of points representing the ball's path.
 * 
 * @param startPos Starting position (Vector3)
 * @param targetPos Target position (Vector3)
 * @param launchAngleDeg Desired launch angle in degrees (typical NBA shot is 45-55 deg)
 */
const calculateProjectilePath = (startPos: THREE.Vector3, targetPos: THREE.Vector3, launchAngleDeg: number = 48): THREE.Vector3[] => {
    const points: THREE.Vector3[] = [];
    
    // Horizontal distance
    const dx = targetPos.x - startPos.x;
    const dz = targetPos.z - startPos.z;
    const distH = Math.sqrt(dx*dx + dz*dz);
    
    // Vertical distance
    const dy = targetPos.y - startPos.y; // H (target) - h (release)
    
    // Physics: Calculate required velocity for the set angle
    // y = x * tan(theta) - (g * x^2) / (2 * v^2 * cos^2(theta))
    // We solve for v (initial speed)
    
    const theta = launchAngleDeg * (Math.PI / 180);
    const tanTheta = Math.tan(theta);
    const cosTheta = Math.cos(theta);
    
    // v^2 = (g * x^2) / (2 * cos^2(theta) * (x * tan(theta) - y))
    const term1 = GRAVITY * distH * distH;
    const term2 = 2 * cosTheta * cosTheta * (distH * tanTheta - dy);
    
    if (term2 <= 0) return []; // Impossible shot (target too high for angle)
    
    const v0 = Math.sqrt(term1 / term2);
    
    // Decomposition
    const v0y = v0 * Math.sin(theta);
    const v0h = v0 * cosTheta; // Horizontal speed
    const v0x = v0h * (dx / distH);
    const v0z = v0h * (dz / distH);
    
    // Simulation loop
    // Total flight time = distH / v0h
    const totalTime = distH / v0h;
    const steps = 30;
    
    for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * totalTime;
        
        // x = x0 + vx * t
        const x = startPos.x + v0x * t;
        const z = startPos.z + v0z * t;
        
        // y = y0 + vy * t - 0.5 * g * t^2
        const y = startPos.y + v0y * t - 0.5 * GRAVITY * t * t;
        
        points.push(new THREE.Vector3(x, y, z));
    }
    
    return points;
};

/**
 * Calculates a 'bounce' trajectory off the rim/backboard.
 */
const calculateBouncePath = (impactPos: THREE.Vector3, incomingVelocity: THREE.Vector3, isGoal: boolean, isBankShot: boolean = false, isBlockedByBackboard: boolean = false): THREE.Vector3[] => {
     const points: THREE.Vector3[] = [];
     
     // Clone velocity to modify it for the bounce
     let v = incomingVelocity.clone();

     // BLOCK SHOT (Behind the backboard)
     if (isBlockedByBackboard) {
         // Reflect BACK towards the shooter violently
         // Normal is -X (facing behind to basline)
         // So bounce should reverse X direction (become negative)
         v.x = Math.abs(v.x) * -0.6; // Hard bounce back
         v.z *= (Math.random() - 0.5) * 2.0; // Scatter wildly
         v.y = Math.abs(v.y) * 0.5 + 2.0; // Pop up
         
         // Standard drop sim
         const dt = 0.03;
         let currPos = impactPos.clone();
         for(let i=0; i<20; i++) {
             points.push(currPos.clone());
             currPos.add(v.clone().multiplyScalar(dt));
             v.y -= GRAVITY * dt;
             if (currPos.y < 0.12) { currPos.y = 0.12; v.y *= -0.5; }
         }
         return points;
     }

     // BANK SHOT SPECIAL LOGIC
     // If it's a bank shot (that goes in), we need an INTERMEDIATE path:
     // From Backboard -> Hoop Center -> Drop
     // However, this function is called once at the end of the main flight path.
     // So 'impactPos' is on the backboard.
     // We need to simulate the ball bouncing off the board, hitting the hoop (swish), and dropping.
     
     if (isBankShot && isGoal) {
         // 1. Bounce off Backboard towards Hoop Center
         // Backboard is aligned with ZY plane (facing X).
         // Normals are (1, 0, 0)
         // Velocity reflection: scale X by -restitution, keep Y/Z (friction).
         
         // Damping
         v.multiplyScalar(0.65); 
         
         // Reflect X (bounce forward towards the hoop)
         // Since incoming v.x is negative (flying towards -X), 
         // we need positive X velocity to go towards the hoop (at greater X).
         v.x = Math.abs(v.x) * 0.4 + 1.5; // Force forward velocity
         
         // Guide Z towards center (0)
         // If we are at Z=0.2, and hoop is at Z=0, we need v.z to be negative
         // Simple propotional control: v.z = -end.z * constant
         v.z = -impactPos.z * 2.0; 
         
         v.y += 1.0; // Slight pop up
         
         const dt = 0.03;
         let currPos = impactPos.clone();
         
         // Run simulation until it nears the hoop ring (approx 0.38m distance in X)
         for(let i=0; i<20; i++) {
             points.push(currPos.clone());
             currPos.add(v.clone().multiplyScalar(dt));
             v.y -= GRAVITY * dt;
             
             // Check if we "reached" the hoop plane/height
             // Hoop is at X = impactPos.x + 0.38
             // If we cross that X threshold and fall into the net...
             // Let's just check drop condition
             if (currPos.y < HOOP_HEIGHT + 0.1 && v.y < 0) {
                 // Trigger SWISH drop
                 // Reset velocity to be purely downward drop
                 v.x *= 0.1;
                 v.z *= 0.1;
                 v.y = -3.5; // Fast drop
                 // And let the loop continue as a drop
             }
         }
         return points;
     }
     
     if (isGoal) {
         // SWISH PHYSICS:
         // The net kills almost all horizontal momentum and accelerates the ball downwards.
         
         // 1. Kill horizontal velocity (net friction)
         v.x *= 0.15; 
         v.z *= 0.15;
         
         // 2. Ensure vertical velocity is downwards
         // If coming in steep, it stays steep. If flat, gravity takes over.
         v.y = Math.min(v.y, -2.5); // Force a minimum downward speed through the net
         
     } else {
         // MISS PHYSICS:
         // Reflection off rim/board
         
         // Damping (energy loss to heat/sound on impact)
         const restitution = 0.6; // Bounciness of rim
         v.multiplyScalar(restitution);
         
         // Reflect direction:
         // Simplified: Reverse X/Z roughly (bounce back) and flip Y (bounce up)
         // In reality depends on normal, but this approximates a "clank"
         v.x *= -0.4; 
         v.z *= -0.4;
         v.y = Math.abs(v.y) * 0.8; // Always bounce up initially
     }

     const dt = 0.03; // Time step for bounce simulation
     let currPos = impactPos.clone();
     
     // Simulate gravity for the drop
     // Run for ~20 frames to show the drop clearly
     for(let i=0; i<25; i++) {
         points.push(currPos.clone());
         
         // Update position: p = p + v*dt
         currPos.add(v.clone().multiplyScalar(dt));
         
         // Update velocity: v = v + a*dt (Gravity)
         v.y -= GRAVITY * dt;
         
         // Floor collision (ground is at y=0)
         if (currPos.y < 0.12) { // 0.12 is ball radius
             currPos.y = 0.12;
             
             // Dynamic damping based on impact speed
             // High drops lose more energy proportionally due to deformation
             const impactSpeed = Math.abs(v.y);
             let damping = 0.65; // Standard basketball floor bounce
             if (impactSpeed > 5) damping = 0.5; // High speed impact loses more energy
             
             v.y = impactSpeed * damping; 
             
             // Friction: Ball loses significant forward speed on bounce
             v.x *= 0.7;
             v.z *= 0.7;
         }
     }
     
     return points;
}


export const generateShotsForCell = (cx: number, cz: number): Shot[] => {
  const seed = Math.abs(cx * 1000 + cz);
  // Dynamic count based on seed - reduced variance for cleaner look
  const numShots = Math.floor((seed % 10) + 8); // 8 to 17 shots
  
  const shots: Shot[] = [];
  
  // Decide which hoop to shoot at based on position
  // If x > 0 generally shoot left? Or always shoot left in this app?
  // Let's assume we always shoot at the Left Basket for consistency if simple tool
  const targetHoopX = -HALF_LENGTH + HOOP_OFFSET;
  
  // Target center (The Hoop)
  // Hoop Height is 3.05.
  const rimHeight = HOOP_HEIGHT;
  const targetPos = new THREE.Vector3(targetHoopX, rimHeight, 0);

  for (let i = 0; i < numShots; i++) {
    const localSeed = seed + i * 13.37; // Better dispersion
    
    // Deterministic pseudo-randoms (0 to 1)
    const r1 = Math.abs(Math.sin(localSeed * 12.9898)); 
    const r2 = Math.abs(Math.cos(localSeed * 78.233)); 
    const r3 = Math.abs(Math.sin(localSeed * 123.456)); 

    // Start point: Shooter's hands
    // Add small jitter to represent subtle movement in the spot
    const startX = cx + (r1 - 0.5) * 0.5; 
    const startZ = cz + (r2 - 0.5) * 0.5;
    const startY = 2.1; // Typical release height for a jump shot
    const start = new THREE.Vector3(startX, startY, startZ);

    // Calc distance to hoop
    const distanceToHoop = Math.sqrt(Math.pow(startX - targetPos.x, 2) + Math.pow(startZ - targetPos.z, 2));

    // CHECK FOR PHYSIALLY IMPOSSIBLE SHOTS (Behind the Backboard)
    // The Backboard is 1.8m wide (Z direction) and sits roughly 1.2m in from the baseline.
    // Hoop center is at ~1.575m from baseline. Backboard is at ~1.2m from baseline.
    // If the shooter is "behind" the backboard plane, the shot is blocked.
    
    // Left Hoop: Baseline is x = -14. Board is at x = -12.8 (approx). Hoop is at -12.425.
    // If startX < -12.8, the shooter is behind the glass.
    // But only if they are also within the width of the board (Z +/- 0.9).
    
    // Let's be precise:
    // TargetPos is hoop center (-12.425). Backboard face is ~0.375m behind hoop (-12.8).
    const undefinedZoneX = targetPos.x - 0.35; // The plane of the glass
    
    // If we are shooting at the Left Hoop
    let isBlockedByBackboard = false;
    
    // Vector from ball to hoop
    const vecToHoop = new THREE.Vector3().subVectors(targetPos, start);
    
    // If Dot product with Backboard Normal is positive (shooting from behind), it's blocked.
    // Backboard Normal for Left Hoop faces +X (towards center court).
    // If startX < undefinedZoneX, we are behind the board.
    
    // But we are only blocked if we are within the Z-width of the board (+/- 0.9m)
    if (startX < undefinedZoneX && Math.abs(startZ) < 0.95) {
        isBlockedByBackboard = true;
    }
    
    // VISUAL MIX LOGIC:
    // The user wants a "good mix" of makes and misses for visualization purposes.
    // Instead of purely realistic percentages (where deep shots might be 20%), 
    // we force a more balanced distribution (e.g. 40-60%) so the user always sees both outcomes.
    
    // We'll alternate or use a modulo to ensure variety, then randomize slightly.
    // i is the shot index (0 to numShots).
    
    // Base pattern: Make, Miss, Make, Miss, Miss...
    // We can use the shot index 'i' to force a distribution.
    
    let isGoal: boolean;
    
    // PATTERN CHECK FOR IMPOSSIBLE SHOTS FIRST
    if (isBlockedByBackboard) {
        // Impossible to score. Must be a MISS.
        // It will hit the back of the backboard or rim.
        isGoal = false;
        isBankShot = false; // Cannot bank from behind
    } else if (distanceToHoop < 3) {
        // Close range: Mostly makes, but ensure at least 1-2 misses for variety
        // e.g. Make, Make, Make, Miss, Make...
        isGoal = (i % 4 !== 3); // 75% makes
        // Add random upset
        if (r3 > 0.85) isGoal = !isGoal; 
    } else if (distanceToHoop > 7.5) {
        // Deep range: Usually low %, but boosting to ~40% for visualization
        // e.g. Make, Miss, Miss, Make, Miss...
        isGoal = (i % 3 === 0); // 33% makes guaranteed
        // Add random upset (allows for strings of makes)
        if (r3 > 0.70) isGoal = !isGoal;
    } else {
        // Mid/3pt range: Near 50/50 split for best visual feedback
        isGoal = (i % 2 === 0); // 50% split base
        // Randomize the pattern so it's not strictly alternating
        if (r3 > 0.6) isGoal = !isGoal; 
    }

    let end: THREE.Vector3;
    let isBankShot = false;

    // Define impact point
    if (isGoal) {
       // Decide if it's a Bank Shot (Glass -> Basket)
       // Bank shots are common from angles (wings) approx 45 degrees
       // Get angle relative to hoop
       const dx = startX - targetPos.x;
       const dz = startZ - targetPos.z;
       const angleFromHoop = Math.atan2(dz, dx); // 0 is right, PI is left
       // Check if we are at a "bankable" angle (approx 45 deg or -45 deg)
       // Normalized angle 
       const absAngle = Math.abs(angleFromHoop); // 0 to PI
       // 45 deg is PI/4 (0.78). Direct front is PI/2 (1.57). 
       // Let's say randomly 20% of goals are bank shots if angle allows
       // Bank shots are harder from straight on (PI/2) or deep corners (0)
       // Best range: 0.5 to 1.2 radians
       const canBank = (Math.abs(dz) > 1.0 && Math.abs(dx) > 1.0) && distanceToHoop < 7;
       
       if (canBank && r2 < 0.35) {
           isBankShot = true;
           // Bank Shot: Target the square on the backboard
           // Coordinates: 
           // Hoop is at (-12.425, 3.05, 0).
           // Backboard is behind the hoop (more negative X).
           // Rim radius = 0.23m. Spacer = 0.15m.
           // Total offset from rim center to backboard face = 0.23 + 0.15 = 0.38m roughly.
           
           const backboardX = targetPos.x - 0.38; 
           
           // Target a point on the glass (Z-axis offset from center)
           // If shooting from left (z < 0), hit left side of square (z < 0).
           // Square target is 0.59m wide. Half is ~0.3m.
           // Aim for the side of the square: +/- 0.2m
           // Just use the sign of the startZ to determine side
           const bankOffsetZ = (startZ > 0) ? 0.20 : -0.20; 
           
           end = new THREE.Vector3(
               backboardX, 
               targetPos.y + 0.30, // Hits the square (0.15m above rim is bottom of square, aim higher)
               targetPos.z + bankOffsetZ
           );
       } else {
           // Swish! Goes through center of hoop with tiny variance
           const swishVariance = 0.10; // 10cm radius variance
           const angle = r1 * Math.PI * 2;
           const radius = r2 * swishVariance;
           end = new THREE.Vector3(
               targetPos.x + Math.cos(angle) * radius, 
               targetPos.y + 0.1, // Hits slightly above the rim plane to drop in
               targetPos.z + Math.sin(angle) * radius
           );
       }
    } else {
       // Miss logic
       const missType = r1; 
       
       if (missType < 0.4) { // Short (Front rim)
           end = new THREE.Vector3(targetPos.x + 0.23, targetPos.y, targetPos.z);
       } else if (missType < 0.7) { // Long (Back rim/Backboard)
           // If blocked by backboard, we hit the BACK of the board/glass
           if (isBlockedByBackboard) {
               // Hitting the BACK surface. Backboard is at undefinedZoneX.
               // We hit near the center or offset slightly
               end = new THREE.Vector3(undefinedZoneX - 0.05, targetPos.y + 0.3, targetPos.z + (r2-0.5)*0.5);
           } else {
               end = new THREE.Vector3(targetPos.x - 0.25, targetPos.y + 0.15, targetPos.z); 
           }
       } else { // Side rim
           const side = (r2 > 0.5 ? 1 : -1);
           // If blocked, side rim might be impossible too if straight behind
           if (isBlockedByBackboard) {
               end = new THREE.Vector3(undefinedZoneX - 0.05, targetPos.y + 0.1, targetPos.z + (side * 0.4));
           } else {
               end = new THREE.Vector3(targetPos.x, targetPos.y, targetPos.z + (0.23 * side));
           }
       }
       // Jitter
       end.x += (r2 - 0.5) * 0.05;
       end.z += (r3 - 0.5) * 0.05;
    }

    // 1. Calculate Main Flight Path (Physics)
    // Randomize launch angle slightly: 45 to 55 degrees
    const angle = 45 + (r1 * 10); 
    const flightPath = calculateProjectilePath(start, end, angle);
    
    // 2. Add Bounce Path
    // Need approx incoming velocity vector at impact.
    // We can infer it from the last two points of the flight path.
    // Note: flightPath points are positions. v = (p2 - p1) / dt.
    // Our calculateProjectilePath uses a fixed total time and steps.
    // We can just use the vector direction and magnitude proportional to step distance.
    // Since we don't have the exact dt here easily without recalculating, 
    // let's approximate: The velocity is high.
    
    let trajectoryPoints = [...flightPath];
    
    const len = flightPath.length;
    if (len >= 2) {
        const last = flightPath[len-1];
        const secondLast = flightPath[len-2];
        
        // Displacement vector for last step
        const displacement = new THREE.Vector3().subVectors(last, secondLast);
        
        // This displacement represents movement over one time step. 
        // In verify: we simply pass this displacement as "velocity per tick" 
        // to bounce calculator if we treat dt=1 there, but we treat dt=0.03.
        // So let's scale it to be a velocity in m/s approximately.
        // Real time step in calcProj was (totalTime / 30).
        // Let's just use a scaling factor that looks good for the bounce energy.
        // Displacement is approx 0.2m to 0.5m per step.
        // Velocity should be ~5-8 m/s.
        
        const incomingV = displacement.multiplyScalar(30); // Rough scale to m/s
        
        const bouncePath = calculateBouncePath(end, incomingV, isGoal, isBankShot, isBlockedByBackboard);
        trajectoryPoints = [...flightPath, ...bouncePath];
    }
    
    shots.push({
      id: i.toString(),
      start,
      end,
      isGoal,
      trajectory: trajectoryPoints
    });
  }
  
  return shots;
};
