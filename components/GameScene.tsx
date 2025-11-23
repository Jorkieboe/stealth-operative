import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, PointerLockControls, Stars, Ring } from '@react-three/drei';
import * as THREE from 'three';
import { CONSTANTS, GameStatus, GuardData, RockData, Obstacle, KeyData, DoorData } from '../types';
import { Player } from './Player';
import { Guard } from './Guard';
import { Key } from './Key';
import { Door } from './Door';
import { useAudio } from '../hooks/useAudio';
import { Pathfinder } from '../utils/pathfinding';

interface GameSceneProps {
  onGameOver: (won: boolean) => void;
  isPaused: boolean;
  onKeyPickup: () => void;
}

// Refined Map Layout based on Image
// 100x100 Grid (-50 to 50)
// Wall Height: 10
const OBSTACLES: Obstacle[] = [
  // Outer Walls
  { position: new THREE.Vector3(0, 5, -50), size: new THREE.Vector3(100, 10, 2) }, // North
  { position: new THREE.Vector3(0, 5, 50), size: new THREE.Vector3(100, 10, 2) }, // South
  { position: new THREE.Vector3(-50, 5, 0), size: new THREE.Vector3(2, 10, 100) }, // West
  { position: new THREE.Vector3(50, 5, 0), size: new THREE.Vector3(2, 10, 100) }, // East

  // --- LEFT SIDE (X < 0) ---
  // Top Left L-Shape Vertical
  { position: new THREE.Vector3(-35, 5, -35), size: new THREE.Vector3(8, 10, 28) },
  // Top Left L-Shape Horizontal
  { position: new THREE.Vector3(-25, 5, -25), size: new THREE.Vector3(20, 10, 8) },

  // Mid-Left Horizontal Bar
  { position: new THREE.Vector3(-40, 5, -5), size: new THREE.Vector3(18, 10, 6) },

  // Maze Wall 1 (Vertical)
  { position: new THREE.Vector3(-35, 5, 15), size: new THREE.Vector3(6, 10, 25) },
  // Maze Wall 2 (Horizontal)
  { position: new THREE.Vector3(-20, 5, 15), size: new THREE.Vector3(24, 10, 6) },
  // Maze Wall 3 (Horizontal)
  { position: new THREE.Vector3(-25, 5, 25), size: new THREE.Vector3(14, 10, 6) },

  // Bottom Long Bar
  { position: new THREE.Vector3(-33, 5, 40), size: new THREE.Vector3(40, 10, 6) },

  // --- RIGHT SIDE (X > 0) ---
  // Top Block
  { position: new THREE.Vector3(20, 5, -35), size: new THREE.Vector3(12, 10, 18) },
  // Top Right Block
  { position: new THREE.Vector3(40, 5, -25), size: new THREE.Vector3(18, 10, 18) },

  // Middle Large Block
  { position: new THREE.Vector3(25, 5, 0), size: new THREE.Vector3(38, 10, 12) },

  // Small Circle/Block
  { position: new THREE.Vector3(20, 5, 15), size: new THREE.Vector3(8, 10, 8) },

  // Vertical Block
  { position: new THREE.Vector3(20, 5, 30), size: new THREE.Vector3(12, 10, 22) },

  // Horizontal Block
  { position: new THREE.Vector3(40, 5, 25), size: new THREE.Vector3(22, 10, 12) },

  // Bottom Right Corner
  { position: new THREE.Vector3(42, 5, 42), size: new THREE.Vector3(14, 10, 14) },

  // --- CENTER DIVIDER ---
  { position: new THREE.Vector3(-2, 5, -25), size: new THREE.Vector3(4, 10, 50) }, // Top part
  { position: new THREE.Vector3(-2, 5, 25), size: new THREE.Vector3(4, 10, 50) }, // Bottom part
];

const Level = ({ onGameOver, isPaused, onKeyPickup }: GameSceneProps) => {
  const playerRef = useRef<THREE.Group>(null);
  const lastPlayerPos = useRef<THREE.Vector3>(new THREE.Vector3());
  const { camera } = useThree();

  const [playerNoiseLevel, setPlayerNoiseLevel] = useState(0);
  const [audioStarted, setAudioStarted] = useState(false);

  // Key & Door State
  const [keyData, setKeyData] = useState<KeyData>({
    position: new THREE.Vector3(-35, 1, -45), // Top Left Corner (Yellow Dot)
    collected: false
  });

  const [doorData, setDoorData] = useState<DoorData>({
    position: new THREE.Vector3(-2, 5, 0), // Center Gap (Purple)
    size: new THREE.Vector3(4, 10, 6),
    isOpen: false
  });

  // Initialize Pathfinder
  const pathfinder = useMemo(() => {
    // Include door in obstacles if closed
    const allObstacles = [...OBSTACLES];
    if (!doorData.isOpen) {
      allObstacles.push({ position: doorData.position, size: doorData.size });
    }
    return new Pathfinder(100, 100, allObstacles);
  }, [doorData.isOpen]);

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

  // Game State - GUARDS
  const [guards, setGuards] = useState<GuardData[]>([
    // Top Left Guard
    {
      id: 1,
      position: new THREE.Vector3(-45, 1, -15),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(-45, 1, -15),
        new THREE.Vector3(-15, 1, -15)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Middle Left Guard
    {
      id: 2,
      position: new THREE.Vector3(-45, 1, 5),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(-45, 1, 5),
        new THREE.Vector3(-25, 1, 5)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Inner Maze Guard
    {
      id: 3,
      position: new THREE.Vector3(-15, 1, 20),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(-15, 1, 20),
        new THREE.Vector3(-15, 1, 35)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Top Right Guard
    {
      id: 4,
      position: new THREE.Vector3(45, 1, -45),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(45, 1, -45),
        new THREE.Vector3(10, 1, -20),
        new THREE.Vector3(10, 1, -10)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Middle Right Guard
    {
      id: 5,
      position: new THREE.Vector3(10, 1, 10),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(10, 1, 10),
        new THREE.Vector3(45, 1, 15)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Bottom Right Guard
    {
      id: 6,
      position: new THREE.Vector3(10, 1, 45),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(10, 1, 45),
        new THREE.Vector3(30, 1, 35),
        new THREE.Vector3(45, 1, 35)
      ],
      currentWaypointIndex: 0, state: 'PATROL', waitTimer: 0, detection: 0
    },
    // Bottom Right Corner Guard
    {
      id: 7,
      position: new THREE.Vector3(35, 1, 45),
      rotation: 0,
      waypoints: [
        new THREE.Vector3(35, 1, 45),
        new THREE.Vector3(45, 1, 30)
      ],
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

      // --- KEY COLLECTION ---
      if (!keyData.collected) {
        if (currentPos.distanceTo(keyData.position) < 2) {
          setKeyData(prev => ({ ...prev, collected: true }));
          onKeyPickup();
        }
      }

      // --- DOOR INTERACTION ---
      if (!doorData.isOpen && keyData.collected) {
        // Check if close to door
        const distToDoor = currentPos.distanceTo(doorData.position);
        if (distToDoor < 5) {
          setDoorData(prev => ({ ...prev, isOpen: true }));
        }
      }
    }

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
          // Include Door in obstacles if closed
          const allObstacles = [...OBSTACLES];
          if (!doorData.isOpen) {
            allObstacles.push({ position: doorData.position, size: doorData.size });
          }

          for (const obs of allObstacles) {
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

              // Include Door in visibility check
              const allObstacles = [...OBSTACLES];
              if (!doorData.isOpen) {
                allObstacles.push({ position: doorData.position, size: doorData.size });
              }

              for (const obs of allObstacles) {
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
            const distToRock = rock.position.distanceTo(guard.position);
            let hearDist = CONSTANTS.GUARD_HEAR_DIST;

            // Check for walls (Sound Occlusion)
            const directionToRock = rock.position.clone().sub(guard.position).normalize();
            const ray = new THREE.Ray(guard.position.clone().add(new THREE.Vector3(0, 1.5, 0)), directionToRock);

            const allObstacles = [...OBSTACLES];
            if (!doorData.isOpen) {
              allObstacles.push({ position: doorData.position, size: doorData.size });
            }

            let occluded = false;
            for (const obs of allObstacles) {
              const min = obs.position.clone().sub(obs.size.clone().multiplyScalar(0.5));
              const max = obs.position.clone().add(obs.size.clone().multiplyScalar(0.5));
              const box = new THREE.Box3(min, max);

              const intersection = new THREE.Vector3();
              if (ray.intersectBox(box, intersection)) {
                if (intersection.distanceTo(guard.position) < distToRock) {
                  occluded = true;
                  break;
                }
              }
            }

            if (occluded) {
              hearDist = CONSTANTS.GUARD_HEAR_DIST * 0.3; // Significantly reduced hearing through walls
            }

            if (distToRock < hearDist && guard.detection < 0.75) {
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

          // PATHFINDING LOGIC
          let targetPos: THREE.Vector3 | null = null;
          let speed = CONSTANTS.GUARD_SPEED;

          if (nextDetection < 0.75) {
            if (nextState === 'PATROL') {
              targetPos = guard.waypoints[guard.currentWaypointIndex];
              speed = CONSTANTS.GUARD_SPEED;
            } else if (nextState === 'INVESTIGATE' && nextTarget) {
              targetPos = nextTarget;
              speed = CONSTANTS.GUARD_CHASE_SPEED;
            }
          } else {
            // Chase Player directly if detected
            targetPos = playerPos.clone();
            speed = CONSTANTS.GUARD_CHASE_SPEED;
          }

          if (targetPos) {
            // Calculate Path if needed
            // We only recalculate if:
            // 1. No path exists
            // 2. Target has changed significantly (for dynamic targets like player)
            // 3. We reached the end of current path but haven't reached target (rare)

            const distToTarget = new THREE.Vector3(targetPos.x, 0, targetPos.z).distanceTo(new THREE.Vector3(guard.position.x, 0, guard.position.z));

            // If very close to final target, just move there directly
            if (distToTarget < 1) {
              guard.path = undefined;
            } else if (!guard.path || guard.path.length === 0) {
              guard.path = pathfinder.findPath(guard.position, targetPos);
            } else if (nextState === 'INVESTIGATE' || nextDetection >= 0.75) {
              // Re-path periodically for moving targets (every 1s roughly, or just check distance to last path node)
              const lastNode = guard.path[guard.path.length - 1];
              if (lastNode.distanceTo(targetPos) > 2) {
                guard.path = pathfinder.findPath(guard.position, targetPos);
              }
            }

            // Follow Path
            let moveTarget = targetPos;

            if (guard.path && guard.path.length > 0) {
              moveTarget = guard.path[0];
              // If close to next node, remove it
              const flatNode = new THREE.Vector3(moveTarget.x, 0, moveTarget.z);
              const flatPos = new THREE.Vector3(guard.position.x, 0, guard.position.z);
              if (flatPos.distanceTo(flatNode) < 0.5) {
                guard.path.shift(); // Remove first node
                if (guard.path.length > 0) {
                  moveTarget = guard.path[0];
                }
              }
            }

            // Move towards moveTarget
            const flatTarget = new THREE.Vector3(moveTarget.x, 0, moveTarget.z);
            const flatPos = new THREE.Vector3(guard.position.x, 0, guard.position.z);

            const dir = flatTarget.clone().sub(flatPos);
            const dist = dir.length();

            if (dist > 0.1) {
              dir.normalize();
              const move = dir.multiplyScalar(speed * delta);

              // Collision Check (still good to have as backup)
              const potentialPos = nextPos.clone();
              potentialPos.x += move.x;
              potentialPos.z += move.z;

              // Keep collision check for safety
              let guardCollided = false;
              const guardRadius = 0.5;
              const allObstacles = [...OBSTACLES];
              if (!doorData.isOpen) allObstacles.push({ position: doorData.position, size: doorData.size });

              for (const obs of allObstacles) {
                const halfX = obs.size.x / 2 + guardRadius;
                const halfZ = obs.size.z / 2 + guardRadius;
                if (
                  potentialPos.x > obs.position.x - halfX &&
                  potentialPos.x < obs.position.x + halfX &&
                  potentialPos.z > obs.position.z - halfZ &&
                  potentialPos.z < obs.position.z + halfZ
                ) {
                  guardCollided = true;
                  break;
                }
              }

              if (!guardCollided) {
                nextPos.x += move.x;
                nextPos.z += move.z;
              }

              const targetRot = Math.atan2(dir.x, dir.z);
              let diff = targetRot - nextRot;
              while (diff < -Math.PI) diff += Math.PI * 2;
              while (diff > Math.PI) diff -= Math.PI * 2;
              nextRot += diff * 10 * delta;
            } else {
              // Reached waypoint/target
              if (nextState === 'PATROL' && !guard.path?.length) {
                if (nextWait < 2) {
                  nextWait += delta;
                } else {
                  nextWait = 0;
                  guard.currentWaypointIndex = (guard.currentWaypointIndex + 1) % guard.waypoints.length;
                }
              } else if (nextState === 'INVESTIGATE' && !guard.path?.length) {
                if (nextWait < 4) {
                  nextWait += delta;
                  nextRot += Math.sin(state.clock.elapsedTime * 3) * delta * 2;
                } else {
                  nextState = 'PATROL';
                  nextWait = 0;
                }
              }
            }
          }

          return {
            ...guard,
            position: nextPos,
            rotation: nextRot,
            state: nextState,
            waitTimer: nextWait,
            investigationTarget: nextTarget,
            detection: nextDetection,
            path: guard.path
          };
        });
      });

      // Update UI State for noise (used for visualization prop passing if needed, but handled via mesh in Player usually)
      // Here we just draw a ring at player feet
      setPlayerNoiseLevel(currentNoiseRadius);
    }
  });

  // Combine static obstacles and door for Player collision
  const activeObstacles = useMemo(() => {
    const obs = [...OBSTACLES];
    if (!doorData.isOpen) {
      obs.push({ position: doorData.position, size: doorData.size });
    }
    return obs;
  }, [doorData.isOpen]);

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

      {/* Door */}
      <Door position={doorData.position} size={doorData.size} isOpen={doorData.isOpen} />

      {/* Key */}
      {!keyData.collected && <Key position={keyData.position} />}

      {/* Player - Start at Green Dot (-45, 1, 45) */}
      <Player ref={playerRef} obstacles={activeObstacles} initialPosition={new THREE.Vector3(-45, 1, 45)} />

      {/* Noise Visualization Ring */}
      {playerRef.current && playerNoiseLevel > 0 && (
        <mesh
          position={[playerRef.current.position.x, 0.1, playerRef.current.position.z]}
          rotation={[-Math.PI / 2, 0, 0]}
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