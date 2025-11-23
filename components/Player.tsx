import React, { forwardRef, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CONSTANTS, Obstacle } from '../types';
import { ActionSound, ActionSoundHandle } from './soundBox';

interface PlayerProps {
  obstacles: Obstacle[];
  initialPosition?: THREE.Vector3;
}

export const Player = forwardRef<THREE.Group, PlayerProps>(({ obstacles, initialPosition }, ref) => {
  const keys = useRef<{ [key: string]: boolean }>({});
  const isCrouchingRef = useRef(false);
  const { camera } = useThree();
  const meshRef = useRef<THREE.Mesh>(null);
  const stabSound = useRef<ActionSoundHandle>(null);
  const isInitialized = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keys.current[key] = true;

      // Toggle crouch on press (ignore auto-repeat)
      if ((key === 'c' || key === 'control') && !e.repeat) {
        isCrouchingRef.current = !isCrouchingRef.current;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Set initial position once
  useEffect(() => {
    if (!isInitialized.current && ref && typeof ref !== 'function' && ref.current && initialPosition) {
      ref.current.position.copy(initialPosition);
      isInitialized.current = true;
    }
  }, [initialPosition, ref]);

  useFrame((state, delta) => {
    if (!ref || typeof ref === 'function') return;
    const group = ref.current;
    if (!group) return;

    // Check Crouch State (Toggle)
    const isCrouching = isCrouchingRef.current;
    const speed = isCrouching ? CONSTANTS.PLAYER_SPEED_CROUCH : CONSTANTS.PLAYER_SPEED_WALK;
    const targetHeight = isCrouching ? 0.9 : 1.6; // Camera height

    // FPS Movement: Relative to Camera Look Direction
    const moveDir = new THREE.Vector3();

    // Get forward vector from camera, flatten to XZ plane
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    forward.y = 0;
    forward.normalize();

    // Get right vector from camera
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    right.y = 0;
    right.normalize();

    if (keys.current['w'] || keys.current['arrowup']) moveDir.add(forward);
    if (keys.current['s'] || keys.current['arrowdown']) moveDir.sub(forward);
    if (keys.current['a'] || keys.current['arrowleft']) moveDir.sub(right);
    if (keys.current['d'] || keys.current['arrowright']) moveDir.add(right);

    if (moveDir.length() > 0) {
      moveDir.normalize().multiplyScalar(speed * delta);

      // Calculate next position
      const nextPos = group.position.clone().add(moveDir);

      // Boundary check (Within walls of 100x100 map)
      nextPos.x = THREE.MathUtils.clamp(nextPos.x, -48, 48);
      nextPos.z = THREE.MathUtils.clamp(nextPos.z, -48, 48);

      // Collision Check against Obstacles
      const playerRadius = 0.5;
      let collided = false;

      for (const obs of obstacles) {
        const halfX = obs.size.x / 2 + playerRadius;
        const halfZ = obs.size.z / 2 + playerRadius;

        if (
          nextPos.x > obs.position.x - halfX &&
          nextPos.x < obs.position.x + halfX &&
          nextPos.z > obs.position.z - halfZ &&
          nextPos.z < obs.position.z + halfZ
        ) {
          collided = true;
          break;
        }
      }

      if (!collided) {
        group.position.copy(nextPos);
      }
    }

    // Camera Smoothing (Crouch transition)
    // We handle camera Y separately from Group Y (which stays on floor)
    const currentCamY = camera.position.y - group.position.y;
    const nextCamY = THREE.MathUtils.lerp(currentCamY, targetHeight, delta * 8);

    camera.position.copy(group.position).add(new THREE.Vector3(0, nextCamY, 0));

    // Visual Body Squashing (Optional, but good for shadow correctness)
    if (meshRef.current) {
      const targetScaleY = isCrouching ? 0.5 : 1;
      meshRef.current.scale.y = THREE.MathUtils.lerp(meshRef.current.scale.y, targetScaleY, delta * 8);
      meshRef.current.position.y = isCrouching ? 0.45 : 0.9;
    }
  });

  return (
    <group ref={ref}>
      {/* Debug Body - Invisible in First Person usually, but useful for shadow casting */}
      <mesh ref={meshRef} castShadow receiveShadow position={[0, 0.9, 0]}>
        <capsuleGeometry args={[0.4, 1.8, 4, 8]} />
        <meshStandardMaterial color="#0ea5e9" />
        <ActionSound name="stab" ref={stabSound} />
      </mesh>
    </group>
  );
});