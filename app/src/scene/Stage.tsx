import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { HUB_LAYOUT } from '../config/layout';
import type { Images } from '../content/assets';
import { buildOverview } from '../overview/buildOverview';
import { OverviewDirector, type Pointer } from '../overview/OverviewDirector';
import type { OverviewScroll } from '../scroll/OverviewScroll';
import { emitFrame, frame, setDiscrete } from '../state/frame';
import { PALETTE } from '../styles/palette';

type Props = {
  images: Images;
  scroll: OverviewScroll;
  pointScale: number;
  dprCap: number;
  reducedMotion: boolean;
  pointer: React.MutableRefObject<Pointer>;
};

// R3F owns the canvas, sizing and the single frame loop. The scene graph is plain Three.js,
// built once; the OverviewDirector applies the scroll position to it every frame.
function World(props: Omit<Props, 'dprCap'>) {
  const { gl, size, viewport } = useThree();
  const built = useMemo(() => {
    const overview = buildOverview(props.images, props.pointScale);
    return { overview, director: new OverviewDirector(overview, props.reducedMotion) };
  }, [props.images, props.pointScale, props.reducedMotion]);
  const time = useRef(0);
  const start = useRef(-1);

  useEffect(() => {
    const scene = built.overview.scene;
    scene.traverse((o) => {
      const m = (o as THREE.Points).material as THREE.ShaderMaterial | undefined;
      if (m?.uniforms?.uPR) m.uniforms.uPR.value = viewport.dpr;
    });
  }, [built, viewport.dpr]);
  // Preload every section on load: compile all shaders and upload all geometry and textures now,
  // by drawing the whole scene once (everything visible, nothing culled) into a 1×1 target.
  // Otherwise each section does that work the first time it becomes visible, mid-transition.
  useEffect(() => {
    const { scene, camera } = built.overview;
    const saved: [THREE.Object3D, boolean, boolean][] = [];
    scene.traverse((o) => {
      saved.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    const rt = new THREE.WebGLRenderTarget(1, 1);
    const prev = gl.getRenderTarget();
    gl.compile(scene, camera);
    gl.setRenderTarget(rt);
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    rt.dispose();
    for (const [o, v, c] of saved) { o.visible = v; o.frustumCulled = c; }
  }, [built, gl]);
  useEffect(() => () => {
    built.overview.gravity.dispose();
    built.overview.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.ShaderMaterial | undefined;
      if (m) { m.uniforms?.uMap?.value?.dispose?.(); m.dispose(); }
    });
  }, [built]);

  useEffect(() => {
    // refit sections and the galaxy (debounced so dragging a window edge stays smooth)
    built.director.setSize(size.width, size.height);
    const id = window.setTimeout(() => built.director.setSize(size.width, size.height), HUB_LAYOUT.resizeDebounceMs);
    return () => window.clearTimeout(id);
  }, [built, size.width, size.height]);

  useFrame((state, dt) => {
    const step = Math.min(dt, 0.1);
    if (start.current < 0) start.current = state.clock.elapsedTime;
    if (!props.reducedMotion) time.current += step;
    const P = props.scroll.tick(performance.now());
    built.director.update(P, time.current, props.reducedMotion ? 0 : step, state.clock.elapsedTime - start.current, props.pointer.current, !props.reducedMotion);
    gl.setClearColor(PALETTE.bg, 1);
    gl.render(built.overview.scene, built.overview.camera);
    setDiscrete({ stop: Math.round(frame.e), portrait: frame.portrait });
    emitFrame();
  }, 1);

  return null;
}

export function Stage({ dprCap, ...rest }: Props) {
  return (
    <Canvas
      dpr={[1, dprCap]}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      flat
      style={{ position: 'fixed', inset: 0 }}
      aria-hidden="true"
    >
      <World {...rest} />
    </Canvas>
  );
}
