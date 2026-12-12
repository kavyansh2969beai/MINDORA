import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float, RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'

function createLaptopScreenTexture(isDark) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const ctx = canvas.getContext('2d')

  const bg = isDark ? '#142131' : '#fffdf9'
  const panel = isDark ? '#1c2f44' : '#f4efe6'
  const ink = isDark ? '#f3eee4' : '#132238'
  const muted = isDark ? '#98adbf' : '#5a6a79'
  const accent = isDark ? '#e47d48' : '#c45c26'
  const sea = isDark ? '#6cc5ce' : '#2b6d78'

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 320)

  // Top bar
  ctx.fillStyle = isDark ? '#0e1824' : '#132238'
  ctx.fillRect(0, 0, 512, 42)
  ctx.fillStyle = '#fffdf9'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText('mindora.', 22, 26)

  ctx.fillStyle = sea
  ctx.beginPath()
  ctx.arc(466, 21, 5, 0, Math.PI * 2)
  ctx.fill()

  // Sidebar
  ctx.fillStyle = panel
  ctx.fillRect(16, 56, 118, 246)
  const navY = [78, 108, 138, 168, 198]
  navY.forEach((y, idx) => {
    ctx.fillStyle = idx === 0 ? accent : muted
    ctx.globalAlpha = idx === 0 ? 1 : 0.35
    ctx.fillRect(30, y, idx === 0 ? 86 : 72, 11)
  })
  ctx.globalAlpha = 1

  // Workspace cards
  ctx.fillStyle = panel
  ctx.fillRect(150, 56, 166, 110)
  ctx.fillRect(328, 56, 166, 110)

  ctx.fillStyle = accent
  ctx.fillRect(166, 74, 42, 6)
  ctx.fillStyle = ink
  ctx.font = 'bold 14px sans-serif'
  ctx.fillText('Study Notes', 166, 102)
  ctx.fillStyle = muted
  ctx.globalAlpha = 0.45
  ctx.fillRect(166, 118, 126, 7)
  ctx.fillRect(166, 134, 96, 7)
  ctx.globalAlpha = 1

  ctx.fillStyle = sea
  ctx.fillRect(344, 74, 42, 6)
  ctx.fillStyle = ink
  ctx.fillText('Resource Hub', 344, 102)
  ctx.fillStyle = muted
  ctx.globalAlpha = 0.45
  ctx.fillRect(344, 118, 124, 7)
  ctx.fillRect(344, 134, 88, 7)
  ctx.globalAlpha = 1

  // Bottom progress bar strip
  ctx.fillStyle = panel
  ctx.fillRect(150, 180, 344, 122)
  ctx.fillStyle = ink
  ctx.font = 'bold 13px sans-serif'
  ctx.fillText('Semester Momentum · Scholar XP', 168, 208)

  ctx.fillStyle = isDark ? '#273c52' : '#e2d7c7'
  ctx.fillRect(168, 226, 304, 10)
  ctx.fillStyle = accent
  ctx.fillRect(168, 226, 214, 10)

  ctx.fillStyle = isDark ? '#273c52' : '#e2d7c7'
  ctx.fillRect(168, 254, 304, 10)
  ctx.fillStyle = sea
  ctx.fillRect(168, 254, 168, 10)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createNotebookPageTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 320
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#fffdf9'
  ctx.fillRect(0, 0, 256, 320)

  // Ruled lines
  ctx.strokeStyle = '#dfd4c3'
  ctx.lineWidth = 1.5
  for (let y = 44; y < 300; y += 22) {
    ctx.beginPath()
    ctx.moveTo(20, y)
    ctx.lineTo(236, y)
    ctx.stroke()
  }

  // Margin line
  ctx.strokeStyle = '#e49a73'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(42, 18)
  ctx.lineTo(42, 304)
  ctx.stroke()

  // Ink note strokes
  ctx.fillStyle = '#223654'
  ctx.fillRect(54, 34, 96, 6)
  ctx.fillStyle = '#5a6a79'
  ctx.fillRect(54, 58, 154, 4)
  ctx.fillRect(54, 80, 132, 4)
  ctx.fillRect(54, 102, 146, 4)
  ctx.fillStyle = '#2b6d78'
  ctx.fillRect(54, 146, 118, 5)
  ctx.fillStyle = '#5a6a79'
  ctx.fillRect(54, 168, 152, 4)
  ctx.fillRect(54, 190, 110, 4)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createPdfCardTexture(accentHex, label) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 320
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#fffdf9'
  ctx.fillRect(0, 0, 256, 320)

  ctx.fillStyle = accentHex
  ctx.fillRect(24, 24, 72, 26)
  ctx.fillStyle = '#fffdf9'
  ctx.font = 'bold 14px sans-serif'
  ctx.fillText(label, 42, 42)

  ctx.fillStyle = '#132238'
  ctx.fillRect(24, 72, 174, 10)
  ctx.fillStyle = '#7b8a97'
  ctx.fillRect(24, 98, 200, 7)
  ctx.fillRect(24, 116, 182, 7)
  ctx.fillRect(24, 134, 190, 7)

  ctx.fillStyle = '#f4efe6'
  ctx.fillRect(24, 162, 208, 86)
  ctx.strokeStyle = accentHex
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(46, 224)
  ctx.lineTo(96, 194)
  ctx.lineTo(148, 212)
  ctx.lineTo(206, 178)
  ctx.stroke()

  ctx.fillStyle = '#7b8a97'
  ctx.fillRect(24, 268, 142, 7)
  ctx.fillRect(24, 286, 108, 7)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function LaptopModel({ isDark, isActive, onSelect, onHover }) {
  const groupRef = useRef(null)
  const screenTexture = useMemo(() => createLaptopScreenTexture(isDark), [isDark])

  useEffect(() => {
    return () => screenTexture.dispose()
  }, [screenTexture])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const targetScale = isActive ? 1.06 : 1
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      Math.min(1, delta * 6),
    )
    groupRef.current.rotation.y =
      -0.28 + Math.sin(state.clock.elapsedTime * 0.55) * 0.05
  })

  const bodyColor = isDark ? '#25394f' : '#1b2e46'
  const keyColor = isDark ? '#152334' : '#101d2e'

  return (
    <Float speed={1.25} rotationIntensity={0.07} floatIntensity={0.18}>
      <group
        ref={groupRef}
        position={[0.08, -0.18, 0.12]}
        rotation={[0.14, -0.28, 0]}
        onClick={(e) => {
          e.stopPropagation()
          onSelect('laptop')
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          onHover('laptop')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          onHover(null)
        }}
      >
        {/* Base */}
        <RoundedBox args={[1.68, 0.07, 1.12]} radius={0.03} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.55} />
        </RoundedBox>

        {/* Keyboard recessed deck */}
        <mesh position={[0, 0.038, -0.06]}>
          <boxGeometry args={[1.42, 0.01, 0.62]} />
          <meshStandardMaterial color={keyColor} roughness={0.65} />
        </mesh>

        {/* Trackpad */}
        <mesh position={[0, 0.038, 0.36]}>
          <boxGeometry args={[0.46, 0.008, 0.28]} />
          <meshStandardMaterial color={isDark ? '#2e4661' : '#263f5d'} roughness={0.4} metalness={0.35} />
        </mesh>

        {/* Hinged Display Lid */}
        <group position={[0, 0.04, -0.54]} rotation={[-0.24, 0, 0]}>
          <RoundedBox
            position={[0, 0.52, 0]}
            args={[1.68, 1.04, 0.05]}
            radius={0.025}
            smoothness={3}
            castShadow
          >
            <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.55} />
          </RoundedBox>

          {/* Screen Face */}
          <mesh position={[0, 0.52, 0.027]}>
            <planeGeometry args={[1.56, 0.94]} />
            <meshBasicMaterial map={screenTexture} />
          </mesh>
        </group>
      </group>
    </Float>
  )
}

function OpenNotebookModel({ isActive, onSelect, onHover }) {
  const groupRef = useRef(null)
  const pageTexture = useMemo(() => createNotebookPageTexture(), [])

  useEffect(() => {
    return () => pageTexture.dispose()
  }, [pageTexture])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const targetScale = isActive ? 1.09 : 1
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      Math.min(1, delta * 6),
    )
    groupRef.current.position.y =
      0.86 + Math.sin(state.clock.elapsedTime * 0.9 + 1.2) * 0.07
  })

  return (
    <Float speed={1.65} rotationIntensity={0.14} floatIntensity={0.28}>
      <group
        ref={groupRef}
        position={[-1.48, 0.86, 0.25]}
        rotation={[0.38, 0.42, -0.14]}
        onClick={(e) => {
          e.stopPropagation()
          onSelect('notebook')
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          onHover('notebook')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          onHover(null)
        }}
      >
        {/* Left cover & page */}
        <group position={[-0.36, 0, 0]} rotation={[0, 0, 0.14]}>
          <RoundedBox args={[0.72, 0.04, 0.96]} radius={0.015} smoothness={2} castShadow>
            <meshStandardMaterial color="#c45c26" roughness={0.55} />
          </RoundedBox>
          <mesh position={[0.01, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.66, 0.88]} />
            <meshStandardMaterial map={pageTexture} roughness={0.85} />
          </mesh>
        </group>

        {/* Right cover & page */}
        <group position={[0.36, 0, 0]} rotation={[0, 0, -0.14]}>
          <RoundedBox args={[0.72, 0.04, 0.96]} radius={0.015} smoothness={2} castShadow>
            <meshStandardMaterial color="#c45c26" roughness={0.55} />
          </RoundedBox>
          <mesh position={[-0.01, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.66, 0.88]} />
            <meshStandardMaterial map={pageTexture} roughness={0.85} />
          </mesh>
        </group>

        {/* Center spine + bookmark ribbon */}
        <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.96, 12]} />
          <meshStandardMaterial color="#9e4519" roughness={0.5} />
        </mesh>
        <mesh position={[0.04, 0.02, 0.54]} rotation={[0.25, 0, 0.08]}>
          <boxGeometry args={[0.04, 0.008, 0.34]} />
          <meshStandardMaterial color="#2b6d78" roughness={0.6} />
        </mesh>
      </group>
    </Float>
  )
}

function DocumentCardsModel({ isActive, onSelect, onHover }) {
  const groupRef = useRef(null)
  const pdfTexture = useMemo(() => createPdfCardTexture('#c45c26', 'PDF'), [])
  const deckTexture = useMemo(() => createPdfCardTexture('#2b6d78', 'NOTES'), [])

  useEffect(() => {
    return () => {
      pdfTexture.dispose()
      deckTexture.dispose()
    }
  }, [pdfTexture, deckTexture])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const targetScale = isActive ? 1.09 : 1
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      Math.min(1, delta * 6),
    )
    groupRef.current.rotation.z =
      0.12 + Math.sin(state.clock.elapsedTime * 0.75 + 2.4) * 0.04
  })

  return (
    <Float speed={1.5} rotationIntensity={0.12} floatIntensity={0.32}>
      <group
        ref={groupRef}
        position={[1.56, 0.76, -0.05]}
        rotation={[0.08, -0.35, 0.12]}
        onClick={(e) => {
          e.stopPropagation()
          onSelect('documents')
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          onHover('documents')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          onHover(null)
        }}
      >
        {/* Back document card */}
        <group position={[0.18, -0.1, -0.14]} rotation={[0, 0.14, -0.14]}>
          <RoundedBox args={[0.72, 0.92, 0.03]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color="#e8dfd1" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.68, 0.88]} />
            <meshStandardMaterial map={deckTexture} roughness={0.8} />
          </mesh>
        </group>

        {/* Front PDF card */}
        <group position={[-0.08, 0.06, 0.08]}>
          <RoundedBox args={[0.76, 0.96, 0.032]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color="#fffdf9" roughness={0.55} />
          </RoundedBox>
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[0.72, 0.92]} />
            <meshStandardMaterial map={pdfTexture} roughness={0.8} />
          </mesh>
        </group>
      </group>
    </Float>
  )
}

function BooksAndStationeryModel({ isDark, isActive, onSelect, onHover }) {
  const groupRef = useRef(null)

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const targetScale = isActive ? 1.09 : 1
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      Math.min(1, delta * 6),
    )
    groupRef.current.rotation.y =
      0.35 + Math.cos(state.clock.elapsedTime * 0.6) * 0.05
  })

  return (
    <Float speed={1.4} rotationIntensity={0.1} floatIntensity={0.22}>
      <group
        ref={groupRef}
        position={[-1.42, -0.78, 0.36]}
        rotation={[0.16, 0.35, 0.05]}
        onClick={(e) => {
          e.stopPropagation()
          onSelect('books')
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          onHover('books')
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          onHover(null)
        }}
      >
        {/* Bottom Book */}
        <group position={[0, 0, 0]}>
          <RoundedBox args={[0.92, 0.16, 0.68]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color="#2b6d78" roughness={0.48} />
          </RoundedBox>
          <mesh position={[0.04, 0, 0]}>
            <boxGeometry args={[0.86, 0.12, 0.63]} />
            <meshStandardMaterial color="#f4efe6" roughness={0.8} />
          </mesh>
        </group>

        {/* Top Angled Book */}
        <group position={[0.04, 0.16, -0.02]} rotation={[0, -0.22, 0]}>
          <RoundedBox args={[0.82, 0.14, 0.6]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color={isDark ? '#324d6b' : '#132238'} roughness={0.45} />
          </RoundedBox>
          <mesh position={[0.03, 0, 0]}>
            <boxGeometry args={[0.76, 0.1, 0.55]} />
            <meshStandardMaterial color="#fffdf9" roughness={0.8} />
          </mesh>
          <mesh position={[-0.38, 0, 0]}>
            <boxGeometry args={[0.04, 0.142, 0.12]} />
            <meshStandardMaterial color="#e47d48" roughness={0.4} metalness={0.25} />
          </mesh>
        </group>

        {/* Minimalist Fountain/Stylus Pen */}
        <group position={[0.62, 0.14, 0.28]} rotation={[0.4, 0.2, -0.65]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.028, 0.028, 0.88, 14]} />
            <meshStandardMaterial color="#132238" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.031, 0.031, 0.06, 14]} />
            <meshStandardMaterial color="#e47d48" roughness={0.35} metalness={0.45} />
          </mesh>
          <mesh position={[0, -0.49, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.028, 0.11, 14]} />
            <meshStandardMaterial color="#d8a35d" roughness={0.25} metalness={0.8} />
          </mesh>
        </group>
      </group>
    </Float>
  )
}

function AcademicAccentCluster({ isDark }) {
  const ringRef = useRef(null)
  const prismRef = useRef(null)

  useFrame((state, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.14
    }
    if (prismRef.current) {
      prismRef.current.rotation.y += delta * 0.35
      prismRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.7) * 0.25
    }
  })

  return (
    <Float speed={1.3} rotationIntensity={0.15} floatIntensity={0.26}>
      <group position={[1.45, -0.78, 0.32]}>
        <mesh ref={ringRef} rotation={[Math.PI / 3.2, 0.2, 0]}>
          <torusGeometry args={[0.42, 0.015, 14, 56]} />
          <meshStandardMaterial
            color={isDark ? '#6cc5ce' : '#2b6d78'}
            roughness={0.35}
            metalness={0.45}
          />
        </mesh>

        <mesh ref={prismRef}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial
            color={isDark ? '#e47d48' : '#c45c26'}
            roughness={0.3}
            metalness={0.25}
          />
        </mesh>
      </group>
    </Float>
  )
}

function StudyWorkspaceRig({
  isDark,
  activeId,
  hoveredId,
  onSelect,
  onHover,
}) {
  const rigRef = useRef(null)
  const focusId = hoveredId || activeId

  useFrame((state, delta) => {
    if (!rigRef.current) return
    const targetY = state.pointer.x * 0.22
    const targetX = -state.pointer.y * 0.14

    rigRef.current.rotation.y = THREE.MathUtils.lerp(
      rigRef.current.rotation.y,
      targetY,
      Math.min(1, delta * 3.2),
    )
    rigRef.current.rotation.x = THREE.MathUtils.lerp(
      rigRef.current.rotation.x,
      targetX,
      Math.min(1, delta * 3.2),
    )
  })

  return (
    <group ref={rigRef}>
      <LaptopModel
        isDark={isDark}
        isActive={focusId === 'laptop'}
        onSelect={onSelect}
        onHover={onHover}
      />

      <OpenNotebookModel
        isActive={focusId === 'notebook'}
        onSelect={onSelect}
        onHover={onHover}
      />

      <DocumentCardsModel
        isActive={focusId === 'documents'}
        onSelect={onSelect}
        onHover={onHover}
      />

      <BooksAndStationeryModel
        isDark={isDark}
        isActive={focusId === 'books'}
        onSelect={onSelect}
        onHover={onHover}
      />

      <AcademicAccentCluster isDark={isDark} />

      <Sparkles
        count={24}
        scale={[4.8, 3.4, 2.4]}
        size={2}
        speed={0.22}
        opacity={isDark ? 0.48 : 0.36}
        color={isDark ? '#e47d48' : '#c45c26'}
      />
    </group>
  )
}

function HeroKnowledgeCanvas({
  isDark,
  inView,
  activeId,
  hoveredId,
  onSelect,
  onHover,
}) {
  return (
    <Canvas
      shadows
      camera={{ position: [0, 0.28, 5.25], fov: 40 }}
      dpr={[1, 1.75]}
      frameloop={inView ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <ambientLight intensity={isDark ? 0.72 : 0.88} />
      <directionalLight
        position={[4.5, 6, 5]}
        intensity={1.2}
        castShadow
        shadow-mapSize={[512, 512]}
      />
      <directionalLight
        position={[-4, -2, 3]}
        intensity={0.42}
        color={isDark ? '#6cc5ce' : '#2b6d78'}
      />

      <StudyWorkspaceRig
        isDark={isDark}
        activeId={activeId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      />

      <ContactShadows
        position={[0, -1.42, 0]}
        opacity={isDark ? 0.4 : 0.22}
        scale={7.5}
        blur={2.4}
        far={3.5}
      />
    </Canvas>
  )
}

export default HeroKnowledgeCanvas
