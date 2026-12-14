import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { CharacterAnimationClip } from "../../types/heist";

let sharedDracoLoader: DRACOLoader | null = null;
function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath("/draco/");
    sharedDracoLoader.preload();
  }
  return sharedDracoLoader;
}

interface CharacterGlbViewerProps {
  modelSrc: string;
  clipName: CharacterAnimationClip;
  paused: boolean;
  label: string;
  onReady?: () => void;
  onError: () => void;
}

interface LoadedRig {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

function CharacterRigMesh({
  rig,
  clipName,
  paused,
}: {
  rig: LoadedRig;
  clipName: CharacterAnimationClip;
  paused: boolean;
}) {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const { camera, invalidate } = useThree();

  useEffect(() => {
    camera.lookAt(0, 0.92, 0);
  }, [camera]);

  // Configure AnimationMixer and clean up GPU resources on unmount
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(rig.scene);
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(rig.scene);
      mixerRef.current = null;
      activeActionRef.current = null;
      rig.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          m.dispose();
        }
      });
    };
  }, [rig]);

  // Select and crossfade requested animation clip (walk, idle, breathing, academic_*)
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || rig.animations.length === 0) return;

    const targetClip =
      rig.animations.find((c) => c.name.toLowerCase() === clipName.toLowerCase()) ??
      rig.animations.find((c) => c.name.toLowerCase().includes(clipName.split("_")[0])) ??
      rig.animations[0];

    if (!targetClip) return;

    const nextAction = mixer.clipAction(targetClip);
    nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (activeActionRef.current && activeActionRef.current !== nextAction) {
      nextAction.crossFadeFrom(activeActionRef.current, 0.35, true);
    }
    activeActionRef.current = nextAction;
    invalidate();
  }, [rig, clipName, invalidate]);

  useFrame((_, delta) => {
    if (paused || !mixerRef.current) return;
    mixerRef.current.update(Math.min(delta, 0.05));
  });

  return <primitive object={rig.scene} />;
}

/**
 * Lazy-loaded Three.js / React Three Fiber GLB character viewer.
 * Tuned for Intel i5 + RTX 4050: shared Draco decoder, capped DPR [1, 1.5],
 * demand rendering until decoded, offscreen suspension, and full GPU disposal on unmount.
 */
export default function CharacterGlbViewer({
  modelSrc,
  clipName,
  paused,
  label,
  onReady,
  onError,
}: CharacterGlbViewerProps) {
  const [rig, setRig] = useState<LoadedRig | null>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onErrorRef.current = onError;

  const cameraConfig = useMemo(
    () => ({ position: [0, 1.05, 3.05] as [number, number, number], fov: 36 }),
    [],
  );

  // Load & Draco-decode GLB cleanly before running continuous 3D Canvas frames
  useEffect(() => {
    let cancelled = false;
    setRig(null);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(getSharedDracoLoader());

    loader.load(
      modelSrc,
      (gltf) => {
        if (cancelled) return;
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const center = box.getCenter(new THREE.Vector3());
        gltf.scene.position.set(-center.x, -box.min.y, -center.z);
        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        setRig({ scene: gltf.scene, animations: gltf.animations });
        onReadyRef.current?.();
      },
      undefined,
      () => {
        if (!cancelled) onErrorRef.current();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [modelSrc]);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    const canvas = gl.domElement;
    const handleLost = (event: Event) => {
      event.preventDefault();
      onErrorRef.current();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={!rig || paused ? "demand" : "always"}
      camera={cameraConfig}
      gl={{
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      }}
      aria-label={label}
      onCreated={handleCreated}
    >
      <ambientLight intensity={0.45} color="#f5f5f5" />
      <directionalLight position={[2.2, 2.8, 2.4]} intensity={1.8} color="#fff2f0" />
      <directionalLight position={[-1.8, 2.2, -2.0]} intensity={2.4} color="#e50914" />
      <pointLight position={[-2.2, 1.1, 1.2]} intensity={0.9} color="#800000" />
      {rig && <CharacterRigMesh rig={rig} clipName={clipName} paused={paused} />}
    </Canvas>
  );
}
