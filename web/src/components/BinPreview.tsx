import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { BinInput } from "../types/bin";

interface BinPreviewProps {
  bin: BinInput;
  color: string;
}

/** Edge color: darker for light filaments, lighter for dark ones. */
function edgeColor(hex: string): THREE.Color {
  const c = new THREE.Color(hex);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  return lum > 0.55 ? c.clone().multiplyScalar(0.55) : c.clone().lerp(new THREE.Color("#ffffff"), 0.35);
}

/**
 * 3D view of the generated bin. Drag to turn it. The mesh is the same one
 * that goes into the 3MF.
 */
export function BinPreview({ bin, color }: BinPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    group: THREE.Group;
    render: () => void;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Scene setup, once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError("3D preview needs WebGL, which this browser has turned off.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(-1, -1.6, 2.2);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(1.5, 1, 0.5);
    scene.add(fill);

    const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
    camera.up.set(0, 0, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = false;

    const group = new THREE.Group();
    scene.add(group);

    const render = () => renderer.render(scene, camera);
    controls.addEventListener("change", render);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    sceneRef.current = { renderer, scene, camera, controls, group, render };
    resize();

    return () => {
      ro.disconnect();
      controls.dispose();
      group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, []);

  // Rebuild the mesh when the bin changes
  const key = JSON.stringify(bin);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { buildBinManifold, manifoldToTriangles } = await import("../services/binGenerator");
        const m = await buildBinManifold(bin);
        const positions = manifoldToTriangles(m);
        m.delete();
        const s = sceneRef.current;
        if (cancelled || !s) return;

        s.group.traverse((o) => {
          if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
        s.group.clear();

        const geom = new THREE.BufferGeometry();
        geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geom.computeVertexNormals();
        const mesh = new THREE.Mesh(
          geom,
          new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, flatShading: true }),
        );
        mesh.name = "bin";
        s.group.add(mesh);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geom, 25),
          new THREE.LineBasicMaterial({ color: edgeColor(color) }),
        );
        edges.name = "edges";
        s.group.add(edges);

        // Frame it: look from the front-left, a little above
        geom.computeBoundingSphere();
        const sphere = geom.boundingSphere!;
        const dist = sphere.radius / Math.sin((s.camera.fov * Math.PI) / 360) * 0.9;
        s.controls.target.copy(sphere.center);
        const dir = new THREE.Vector3(-0.55, -1, 0.75).normalize();
        s.camera.position.copy(sphere.center).addScaledVector(dir, dist);
        s.controls.update();
        s.render();
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Recolor without rebuilding
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    const mesh = s.group.getObjectByName("bin") as THREE.Mesh | undefined;
    const edges = s.group.getObjectByName("edges") as THREE.LineSegments | undefined;
    if (mesh) (mesh.material as THREE.MeshStandardMaterial).color.set(color);
    if (edges) (edges.material as THREE.LineBasicMaterial).color.copy(edgeColor(color));
    s.render();
  }, [color]);

  return (
    <div className="bin-preview">
      <div ref={hostRef} className="bin-canvas" aria-label="3D bin preview. Drag to turn it." role="img" />
      {error ? <p className="preview-error">{error}</p> : null}
      {loading && !error ? <p className="bin-loading">Building bin…</p> : null}
    </div>
  );
}
