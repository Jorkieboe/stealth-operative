import { useRef, forwardRef, useImperativeHandle } from 'react'
import { PositionalAudio } from '@react-three/drei'

// 1. Wrap in forwardRef so parents can access it
export const ActionSound = forwardRef(({ name, }, ref) => {
  const audioRef = useRef()

  // 2. Expose a function called "trigger" to the parent
  useImperativeHandle(ref, () => ({
    trigger: () => {
      if (audioRef.current) {
        // If it's a sound effect (like a gunshot), stop it first 
        // so it can replay instantly if triggered quickly
        if (audioRef.current.isPlaying) {
          audioRef.current.stop()
        }
        audioRef.current.play()
      }
    }
  }))

  return (
    <mesh visible={false}>
      {/* We use visible={false} because this is just a sound container */}
      <PositionalAudio
        ref={audioRef}
        url={`/sounds/${name}.mp3`}
        distance={5}
        loop={false} // Important: Actions usually don't loop
      />
    </mesh>
  )
})