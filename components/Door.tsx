import React from 'react';
import * as THREE from 'three';

interface DoorProps {
    position: THREE.Vector3;
    size: THREE.Vector3;
    isOpen: boolean;
}

export const Door: React.FC<DoorProps> = ({ position, size, isOpen }) => {
    // If open, we could animate it sliding down or fading, but for now let's just not render it or render it transparent/moved.
    // Actually, the logic in GameScene will handle the collision, this is just visual.
    // Let's make it slide down if open.

    const visualPosition = isOpen
        ? new THREE.Vector3(position.x, position.y - size.y + 0.1, position.z)
        : position;

    return (
        <mesh position={visualPosition} castShadow receiveShadow>
            <boxGeometry args={[size.x, size.y, size.z]} />
            <meshStandardMaterial color="#7e22ce" roughness={0.2} metalness={0.8} />
        </mesh>
    );
};
