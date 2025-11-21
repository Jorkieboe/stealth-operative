import React, { useMemo, useEffect, useRef } from 'react';
import { Text, SpotLight, useAnimations, useFBX } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MathUtils } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import { GuardData, CONSTANTS } from '../types';
import { ActionSound } from './soundBox';


// TUNING CONSTANTS
// Adjust these to match your game scale
const MAX_WALK_SPEED = 2.0; // Speed at which Walk weight is 1.0
const MAX_RUN_SPEED = 5.0;  // Speed at which Run weight is 1.0

interface GuardProps {
  data: GuardData;
}

export const Guard: React.FC<GuardProps> = ({ data }: GuardProps) => {
  const { position, rotation, state, detection } = data;
  const isDead = state === 'DEAD';
  const isInvestigating = state === 'INVESTIGATE';
  const dieSound = useRef<ActionSound>(null);
  

  const currentFov = isInvestigating ? CONSTANTS.GUARD_FOV_NARROW : CONSTANTS.GUARD_FOV;

  // 1. Load Models
  const idleFbx = useFBX('/models/Idle.fbx');
  const walkingFbx = useFBX('/models/Walking.fbx');
  const runningFbx = useFBX('/models/Running.fbx');
  const dyingFbx = useFBX('/models/Dying.fbx');

  // 2. Prepare the Cloned Scene
  const scene = useMemo(() => {
    return SkeletonUtils.clone(idleFbx);
  }, [idleFbx]);

  // 3. Prepare Animations 
  const animations = useMemo(() => {
    const idleClip = idleFbx.animations[0].clone();
    const walkingClip = walkingFbx.animations[0].clone();
    const runningClip = runningFbx.animations[0].clone(); 
    const dyingClip = dyingFbx.animations[0].clone();
    
    idleClip.name = 'Idle';
    walkingClip.name = 'Walking';
    runningClip.name = 'Running';
    dyingClip.name = 'Dying';

    return [idleClip, walkingClip, runningClip, dyingClip];
  }, [idleFbx, walkingFbx, runningFbx, dyingFbx]);

  // 4. Setup Refs
  const modelRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null); // To track actual position
  const prevPos = useRef(new THREE.Vector3(position[0], position[1], position[2]));
  
  // We use a ref for speed smoothing so it doesn't jitter
  const currentSpeedRef = useRef(0);

  const { actions } = useAnimations(animations, modelRef);

  // 5. INITIALIZATION: Play ALL animations at start
  useEffect(() => {
    if (!actions['Idle'] || !actions['Walking'] || !actions['Running'] || !actions['Dying']) return;

    // Start everything, but set weights effectively to Idle
    actions['Idle'].reset().play().setEffectiveWeight(1);
    actions['Walking'].reset().play().setEffectiveWeight(0);
    actions['Running'].reset().play().setEffectiveWeight(0);

    return () => {
      actions['Idle']?.stop();
      actions['Walking']?.stop();
      actions['Running']?.stop();
    };
  }, [actions]);


  // 6. Handle Death Animation Trigger
  useEffect(() => {
    if (isDead && actions['Dying']) {
        // Stop others
        actions['Idle']?.fadeOut(0.5);
        actions['Walking']?.fadeOut(0.5);
        actions['Running']?.fadeOut(0.5);

        // Play Dying once
        const die = actions['Dying'];
        die.reset().setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
        die.play();

        dieSound.current?.trigger();
    }
  }, [isDead, actions]);

  // 7. THE BLEND LOGIC LOOP
  useFrame((state, delta) => {
    if (isDead || !groupRef.current) return;

    const idle = actions['Idle'];
    const walk = actions['Walking'];
    const run = actions['Running'];

    if (!idle || !walk || !run) return;

    // A. Calculate Speed
    // We compare current world position to the position in the previous frame
    const currentPos = groupRef.current.position;
    const dist = currentPos.distanceTo(prevPos.current);
    
    // Instant speed (distance / time)
    // Guard against division by zero or huge deltas
    const instantSpeed = delta > 0 ? dist / delta : 0;

    // Smooth the speed (Lerp) to prevent twitching
    currentSpeedRef.current = MathUtils.lerp(currentSpeedRef.current, instantSpeed, 0.1);
    const speed = currentSpeedRef.current;

    // Save pos for next frame
    prevPos.current.copy(currentPos);


    // B. Calculate Weights based on Speed
    let idleWeight = 0;
    let walkWeight = 0;
    let runWeight = 0;

    if (speed < 0.1) {
        // Stopped
        idleWeight = 1;
        walkWeight = 0;
        runWeight = 0;
    } else {
        // Moving
        idleWeight = 0;

        // Calculate blend between Walk and Run
        // 0.0 = Full Walk, 1.0 = Full Run
        const blendFactor = MathUtils.clamp((speed - MAX_WALK_SPEED) / (MAX_RUN_SPEED - MAX_WALK_SPEED), 0, 1);
        
        walkWeight = 1 - blendFactor;
        runWeight = blendFactor;
    }

    // C. Apply Weights
    idle.setEffectiveWeight(MathUtils.lerp(idle.getEffectiveWeight(), idleWeight, 0.1));
    walk.setEffectiveWeight(MathUtils.lerp(walk.getEffectiveWeight(), walkWeight, 0.1));
    run.setEffectiveWeight(MathUtils.lerp(run.getEffectiveWeight(), runWeight, 0.1));

    // D. Phase Matching (Syncing Feet)
    // If we are blending between Walk and Run, sync the Run cycle to the Walk cycle
    if (walkWeight > 0 && runWeight > 0) {
        const walkDuration = walk.getClip().duration;
        const runDuration = run.getClip().duration;

        // Get percentage of walk cycle complete (0.0 to 1.0)
        const ratio = (walk.time % walkDuration) / walkDuration;

        // Force run time to match that percentage
        run.time = ratio * runDuration;
    }
  });

  // --- Visual Logic (Colors, etc) ---
  let lightColor = "#facc15";
  if (isInvestigating) lightColor = "#fbbf24";
  if (detection > 0) {
     const base = new THREE.Color(lightColor);
     const red = new THREE.Color("#ef4444");
     base.lerp(red, detection);
     lightColor = "#" + base.getHexString();
  }

  const pickSound = () => {
    const sounds = [
      "death-1",
      "death-2",
    ];
    const randomSound = sounds[Math.floor(Math.random() * sounds.length)];
    return randomSound;
  };

  return (
    <group ref={groupRef} position={position} rotation={[0, rotation, 0]}>
      {/* Body */}
      <group>
        <primitive 
            ref={modelRef}
            object={scene} 
            scale={0.01} 
        />
        <ActionSound name={pickSound()} ref={dieSound} />
      </group>

      {/* Vision Cone */}
      {!isDead && (
        <group position={[0, 1.6, 0]}>
          <SpotLight 
            position={[0, 0, 0.2]} 
            target-position={[0, 0, 5]}
            angle={currentFov / 2} 
            penumbra={0.2} 
            distance={CONSTANTS.GUARD_VIEW_DIST} 
            color={lightColor} 
            intensity={2}
            castShadow
            opacity={0.5}
          />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, CONSTANTS.GUARD_VIEW_DIST / 2]}>
            <cylinderGeometry args={[0.1, CONSTANTS.GUARD_VIEW_DIST * Math.tan(currentFov/2), CONSTANTS.GUARD_VIEW_DIST, 32, 1, true]} />
            <meshBasicMaterial 
              color={lightColor} 
              transparent 
              opacity={0.1 + (detection * 0.2)} 
              side={THREE.DoubleSide} 
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {/* Status Indicators */}
      {!isDead && (
        <group position={[0, 2.8, 0]}>
          <group rotation={[0, -rotation, 0]}> 
             {(isInvestigating || detection > 0) && (
                <mesh scale={[0.5 + detection, 0.5 + detection, 0.5]}> 
                  <sphereGeometry args={[0.25, 16, 16]} />
                  <meshBasicMaterial color={detection > 0.5 ? "#ef4444" : "#fbbf24"} />
                </mesh>
             )}
             {isInvestigating && detection === 0 && (
                <Text position={[0, 0.8, 0]} fontSize={1} color="#fbbf24">?</Text>
             )}
          </group>
        </group>
      )}
    </group>
  );
};