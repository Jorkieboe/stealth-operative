import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, PointerLockControls, Stars, Ring } from '@react-three/drei';
import * as THREE from 'three';
import { CONSTANTS, GameStatus, GuardData, RockData, Obstacle } from '../types';
import { Player } from './Player';
import { Guard } from './Guard';
import { useAudio } from '../hooks/useAudio';

interface GameSceneProps {
  onGameOver: (won: boolean) => void;
  isPaused: boolean;
}



// Taller Obstacles for FPS immersion
const OBSTACLES: Obstacle[] = [
  // Outer Perimeter Walls
  { position: new THREE.Vector3(-35, 4, 0), size: new THREE.Vector3(2, 10, 72) },
  { position: new THREE.Vector3(35, 4, 0), size: new THREE.Vector3(2, 10, 72) },
  { position: new THREE.Vector3(0, 4, -35), size: new THREE.Vector3(72, 10, 2) },
  { position: new THREE.Vector3(0, 4, 35), size: new THREE.Vector3(72, 10, 2) },

  // Inner Structures
  { position: new THREE.Vector3(0, 4, 0), size: new THREE.Vector3(10, 10, 10) }, // Central Hub
  
  // Corridors and Cover
  { position: new THREE.Vector3(-20, 4, -20), size: new THREE.Vector3(8, 10, 2) },
  { position: new THREE.Vector3(20, 4, -20), size: new THREE.Vector3(8, 10, 2) },
  { position: new THREE.Vector3(-20, 4, 20), size: new THREE.Vector3(2, 10, 8) },
  { position: new THREE.Vector3(20, 4, 20), size: new THREE.Vector3(2, 10, 8) },

  // Long Dividers
  { position: new THREE.Vector3(-15, 4, 0), size: new THREE.Vector3(2, 10, 12) },
  { position: new THREE.Vector3(15, 4, 0), size: new THREE.Vector3(2, 10, 12) },

  // Scatter (Lower cover)
  { position: new THREE.Vector3(0, 1.5, -22), size: new THREE.Vector3(2, 3, 6) },
  { position: new THREE.Vector3(0, 1.5, 22), size: new THREE.Vector3(2, 3, 6) },
];

const Level = ({ onGameOver, isPaused }: GameSceneProps) => {
  const playerRef = useRef<THREE.Group>(null);
  const lastPlayerPos = useRef<THREE.Vector3>(new THREE.Vector3());
  const { camera } = useThree();
  
  const [playerNoiseLevel, setPlayerNoiseLevel] = useState(0);
  const [audioStarted, setAudioStarted] = useState(false);

  // Background music
  const backgroundMusic = useAudio('/sounds/ambient.mp3', { 
    volume: 0.3, 
    loop: true 
  });

  // Start audio on first user interaction (pointer lock)
  useEffect(() => {
    const handlePointerLock = () => {
      if (!audioStarted) {
        backgroundMusic.play();
        setAudioStarted(true);
      }
    };

    document.addEventListener('pointerlockchange', handlePointerLock);
    return () => document.removeEventListener('pointerlockchange', handlePointerLock);
  }, [audioStarted, backgroundMusic]);

  // Game State
  const [guards, setGuards] = useState<GuardData[]>([
    { 
      id: 1, 
      position: new THREE.Vector3(-28, 1, -28), 
      rotation: 0, 
      waypoints: [new THREE.Vector3(-28, 1, -28), new THREE.Vector3(28, 1, -28)], 
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    { 
      id: 2, 
      position: new THREE.Vector3(28, 1, 28), 
      rotation: Math.PI, 
      waypoints: [new THREE.Vector3(28, 1, 28), new THREE.Vector3(-28, 1, 28), new THREE.Vector3(0, 1, 20)], 
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    { 
      id: 3, 
      position: new THREE.Vector3(-25, 1, 20), 
      rotation: 0, 
      waypoints: [new THREE.Vector3(-25, 1, 20), new THREE.Vector3(-25, 1, -10)], 
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    { 
      id: 4, 
      position: new THREE.Vector3(25, 1, -10), 
      rotation: Math.PI, 
      waypoints: [new THREE.Vector3(25, 1, -10), new THREE.Vector3(25, 1, 20)], 
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    { 
      id: 5, 
      position: new THREE.Vector3(0, 1, -12), 
      rotation: Math.PI / 2, 
      waypoints: [new THREE.Vector3(0, 1, -12), new THREE.Vector3(12, 1, 0), new THREE.Vector3(0, 1, 12), new THREE.Vector3(-12, 1, 0)], 
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    }
  ]);

  const [rocks, setRocks] = useState<RockData[]>([]);
  const [lastActionTime, setLastActionTime] = useState(0);

  // Sound effects
  const stabSound = useAudio('/sounds/stab.mp3', { volume: 0.5 });

  // Win Condition
  useEffect(() => {
    if (guards.every(g => g.state === 'DEAD')) {
      onGameOver(true);
    }
  }, [guards, onGameOver]);


  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      
      const now = Date.now();
      if (now - lastActionTime < 500) return; 

      const playerPos = playerRef.current?.position;
      if (!playerPos) return;

      // F - KILL
      if (e.key.toLowerCase() === 'f') {
        setLastActionTime(now);
        setGuards(prevGuards => {
          const newGuards = [...prevGuards];
          newGuards.forEach(guard => {
            if (guard.state === 'DEAD') return;
            
            const dist = playerPos.distanceTo(guard.position);
            if (dist < CONSTANTS.KILL_DIST) {
              const guardDir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), guard.rotation);
              const toPlayer = playerPos.clone().sub(guard.position).normalize();
              const dot = guardDir.dot(toPlayer); 

              // Allow kill from side/back
              if (dot < 0.5) { 
                 guard.state = 'DEAD';
                 guard.detection = 0;
                 stabSound.play();
              }
            }
          });
          return newGuards;
        });
      }

      // G - THROW ROCK
      if (e.key.toLowerCase() === 'g') {
        setLastActionTime(now);
        
        // Throw in direction of camera
        const throwDir = new THREE.Vector3();
        camera.getWorldDirection(throwDir);
        throwDir.normalize();

        const velocity = throwDir.multiplyScalar(CONSTANTS.ROCK_THROW_FORCE);
        
        const newRock: RockData = {
          id: now,
          position: playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)), // Throw from eye level
          velocity: velocity,
          active: true,
          landed: false,
          landedTime: 0
        };
        
        setRocks(prev => [...prev, newRock]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPaused, camera, lastActionTime]);

  // MAIN GAME LOOP
  useFrame((state, delta) => {
    if (isPaused) return;
    
    // --- CALCULATE PLAYER NOISE ---
    let currentNoiseRadius = 0;
    if (playerRef.current) {
        const currentPos = playerRef.current.position;
        const distMoved = currentPos.distanceTo(lastPlayerPos.current);
        const speed = distMoved / delta;
        
        lastPlayerPos.current.copy(currentPos);

        // Thresholds for noise
        if (speed > CONSTANTS.PLAYER_SPEED_CROUCH + 1) {
            currentNoiseRadius = CONSTANTS.NOISE_DIST_WALK;
        } else if (speed > 0.1) {
            currentNoiseRadius = CONSTANTS.NOISE_DIST_CROUCH;
        }
    }
    
    // Update visual noise meter state occasionally or smooth damp it? 
    // For React state inside useFrame, we should be careful. 
    // We'll use a ref for logic, and only update state for UI if changed significantly, 
    // but since UI isn't reading this state, we just use it for logic.
    // Actually, let's update a ref for the visual Ring in the scene if we want it.
    // For now, just use it for logic.

    // --- UPDATE ROCKS ---
    if (rocks.length > 0) {
      setRocks(prevRocks => {
        return prevRocks.map(rock => {
          if (!rock.active) return rock;
          if (rock.landed) {
            if (state.clock.elapsedTime - rock.landedTime > 3) {
                return { ...rock, active: false };
            }
            return rock;
          }
          
          // Apply gravity
          rock.velocity.y -= 9.8 * delta;

          const newPos = rock.position.clone().add(rock.velocity.clone().multiplyScalar(delta));
          
          // Check floor collision
          if (newPos.y <= 0.2) {
            return { ...rock, position: newPos, landed: true, landedTime: state.clock.elapsedTime };
          }
          
          // Check obstacle collision
          for (const obs of OBSTACLES) {
            const min = obs.position.clone().sub(obs.size.clone().multiplyScalar(0.5));
            const max = obs.position.clone().add(obs.size.clone().multiplyScalar(0.5));
            const box = new THREE.Box3(min, max);
            if (box.containsPoint(newPos)) {
                 return { ...rock, position: newPos, landed: true, landedTime: state.clock.elapsedTime };
            }
          }

          return { ...rock, position: newPos }; 
        }).filter(r => r.active);
      });
    }

    // --- UPDATE GUARDS ---
    if (playerRef.current) {
        const playerPos = playerRef.current.position;
        
        setGuards(prevGuards => {
        return prevGuards.map(guard => {
            if (guard.state === 'DEAD') return guard;

            let nextPos = guard.position.clone();
            let nextRot = guard.rotation;
            let nextState = guard.state;
            let nextWait = guard.waitTimer;
            let nextTarget = guard.investigationTarget;
            let nextDetection = guard.detection;

            // 1. SENSORS
            const eyePos = guard.position.clone().add(new THREE.Vector3(0, 1.6, 0)); // Higher eyes
            const playerTargetPos = playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)); // Check torso

            const guardForward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), guard.rotation);
            
            const toPlayer = playerTargetPos.clone().sub(eyePos);
            const distToPlayer = toPlayer.length();
            
            let playerVisible = false;
            
            // VISUAL CHECK
            if (distToPlayer < CONSTANTS.GUARD_VIEW_DIST) {
                const angle = guardForward.angleTo(toPlayer.clone().normalize());
                const currentFov = guard.state === 'INVESTIGATE' ? CONSTANTS.GUARD_FOV_NARROW : CONSTANTS.GUARD_FOV;
                
                if (angle < currentFov / 2) {
                    let blocked = false;
                    const rayDirection = toPlayer.clone().normalize();
                    const ray = new THREE.Ray(eyePos, rayDirection);
                    
                    for (const obs of OBSTACLES) {
                        const min = obs.position.clone().sub(obs.size.clone().multiplyScalar(0.5));
                        const max = obs.position.clone().add(obs.size.clone().multiplyScalar(0.5));
                        const box = new THREE.Box3(min, max);
                        
                        const intersection = new THREE.Vector3();
                        if (ray.intersectBox(box, intersection)) {
                            if (intersection.distanceTo(eyePos) < distToPlayer - 0.5) {
                                blocked = true;
                                break;
                            }
                        }
                    }

                    if (!blocked) playerVisible = true;
                }
            }

            if (playerVisible) {
                nextDetection += delta * CONSTANTS.DETECTION_SPEED;
                if (nextDetection >= 1) {
                    nextDetection = 1;
                    onGameOver(false);
                }
            } else {
                nextDetection -= delta * CONSTANTS.DETECTION_DECAY;
                if (nextDetection < 0) nextDetection = 0;
            }

            // SOUND CHECK (Footsteps)
            if (currentNoiseRadius > 0 && distToPlayer < currentNoiseRadius) {
                // Guard hears player!
                // Adds a small amount of detection (suspicion)
                nextDetection = Math.min(nextDetection + delta * 0.2, 0.8);
                
                // If not already chasing, investigate noise source
                if (nextState === 'PATROL' || (nextState === 'INVESTIGATE' && !playerVisible)) {
                    nextState = 'INVESTIGATE';
                    nextTarget = playerPos.clone();
                    nextWait = 0;
                }
            }

         
            // HEARING (Rocks)
            const landedRocks = rocks.filter(r => r.landed && (state.clock.elapsedTime - r.landedTime < 0.1));
            for (const rock of landedRocks) {
                console.log(guard.detection)
                if (rock.position.distanceTo(guard.position) < CONSTANTS.GUARD_HEAR_DIST && guard.detection < 0.75) {
                    console.log(guard)
                    nextState = 'INVESTIGATE';
                    nextTarget = rock.position.clone();
                    nextWait = 0;
                }
            }

            // 2. MOVEMENT LOGIC
            // Apply Gravity (Simple)
            let onGround = false;
            if (nextPos.y > 0) {
                nextPos.y -= 9.8 * delta;
                if (nextPos.y < 0) {
                    nextPos.y = 0;
                    onGround = true;
                }
            } else {
                nextPos.y = 0;
                onGround = true;
            }

            if (nextDetection < 0.75) {
                if (nextState === 'PATROL') {
                    const target = guard.waypoints[guard.currentWaypointIndex];
                    // Ignore Y for distance check and direction
                    const flatTarget = new THREE.Vector3(target.x, 0, target.z);
                    const flatPos = new THREE.Vector3(guard.position.x, 0, guard.position.z);
                    
                    const dir = flatTarget.clone().sub(flatPos);
                    const dist = dir.length();

                    if (dist < 0.2) {
                        if (nextWait < 2) {
                            nextWait += delta;
                        } else {
                            nextWait = 0;
                            guard.currentWaypointIndex = (guard.currentWaypointIndex + 1) % guard.waypoints.length;
                        }
                    } else {
                        dir.normalize();
                        // Move only in XZ
                        const move = dir.multiplyScalar(CONSTANTS.GUARD_SPEED * delta);
                        nextPos.x += move.x;
                        nextPos.z += move.z;
                        
                        const targetRot = Math.atan2(dir.x, dir.z);
                        let diff = targetRot - nextRot;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        nextRot += diff * 5 * delta;
                    }
                } else if (nextState === 'INVESTIGATE' && nextTarget) {
                    const flatTarget = new THREE.Vector3(nextTarget.x, 0, nextTarget.z);
                    const flatPos = new THREE.Vector3(guard.position.x, 0, guard.position.z);
                    
                    const dir = flatTarget.clone().sub(flatPos);
                    const dist = dir.length();
                    
                    if (dist < 1.5) {
                        if (nextWait < 4) {
                            nextWait += delta;
                            nextRot += Math.sin(state.clock.elapsedTime * 3) * delta * 2; 
                        } else {
                            nextState = 'PATROL';
                            nextWait = 0;
                        }
                    } else {
                        dir.normalize();
                        const move = dir.multiplyScalar(CONSTANTS.GUARD_CHASE_SPEED * delta);
                        nextPos.x += move.x;
                        nextPos.z += move.z;
                        
                        const targetRot = Math.atan2(dir.x, dir.z);
                        let diff = targetRot - nextRot;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        nextRot += diff * 8 * delta; 
                    }
                }
            } else {
                const dir = playerPos.clone().sub(guard.position).normalize();
                const targetRot = Math.atan2(dir.x, dir.z);
                let diff = targetRot - nextRot;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                nextRot += diff * 15 * delta;
            }

            return {
                ...guard,
                position: nextPos,
                rotation: nextRot,
                state: nextState,
                waitTimer: nextWait,
                investigationTarget: nextTarget,
                detection: nextDetection
            };
        });
        });
    
        // Update UI State for noise (used for visualization prop passing if needed, but handled via mesh in Player usually)
        // Here we just draw a ring at player feet
        setPlayerNoiseLevel(currentNoiseRadius);
    }
  });

  return (
    <>
      {/* FPS Controls */}
      {!isPaused && <PointerLockControls />}
      
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      
      <ambientLight intensity={0.1} />
      {/* Moon light */}
      <directionalLight position={[10, 30, 10]} intensity={0.2} castShadow shadow-mapSize={[2048, 2048]} />
      
      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} />
      </mesh>
      <gridHelper args={[100, 100, 0x1e293b, 0x0f172a]} position={[0, 0.01, 0]} />

      {/* Obstacles */}
      {OBSTACLES.map((obs, i) => (
        <mesh key={i} position={obs.position} castShadow receiveShadow>
          <boxGeometry args={[obs.size.x, obs.size.y, obs.size.z]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      ))}

      <Player ref={playerRef} obstacles={OBSTACLES} />
      
      {/* Noise Visualization Ring */}
      {playerRef.current && playerNoiseLevel > 0 && (
        <mesh 
            position={[playerRef.current.position.x, 0.1, playerRef.current.position.z]} 
            rotation={[-Math.PI/2, 0, 0]}
        >
            <ringGeometry args={[playerNoiseLevel - 0.2, playerNoiseLevel, 32]} />
            <meshBasicMaterial color="white" opacity={0.1} transparent />
        </mesh>
      )}

      {/* Guards */}
      <Suspense fallback={null}>
          {guards.map(g => (
            <Guard key={g.id} data={g} />
          ))}
      </Suspense>

      {rocks.map(r => r.active && (
        <mesh key={r.id} position={r.position} castShadow>
          <icosahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      ))}
    </>
  );
};

export const GameScene: React.FC<GameSceneProps> = (props: GameSceneProps) => {
  return (
    <div className="w-full h-full">
      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 2, 30]} fov={75} />
        <Level {...props} />
      </Canvas>
    </div>
  );
};