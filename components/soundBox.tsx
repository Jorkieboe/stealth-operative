import React, { useRef, forwardRef, useImperativeHandle } from 'react'
import { PositionalAudio } from '@react-three/drei'
import * as THREE from 'three'

export interface ActionSoundHandle {
    play: () => void;
}

interface ActionSoundProps {
    name: string;
}

export const ActionSound = forwardRef<ActionSoundHandle, ActionSoundProps>(({ name }, ref) => {
    const audioRef = useRef<THREE.PositionalAudio>(null)

    useImperativeHandle(ref, () => ({
        play: () => {
            if (audioRef.current) {
                if (audioRef.current.isPlaying) {
                    audioRef.current.stop()
                }
                audioRef.current.play()
            }
        }
    }))

    return (
        <mesh visible={false}>
            <PositionalAudio
                ref={audioRef}
                url={`/sounds/${name}.mp3`}
                distance={5}
                loop={false}
            />
        </mesh>
    )
})
