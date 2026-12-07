"use client";
// STL preview for looking at a shape: orbit, zoom, bounding box in model units (mm for current problems).
// It does not judge geometry; that is the grader's job.
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

type Dims = { tris: number; size: number[]; min: number[] };
type State = { status: "loading" } | { status: "error" } | ({ status: "ready"; webgl: boolean } & Dims);

export default function StlViewer({ url, label, height = 360 }: { url: string; label?: string; height?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const reset = useRef<() => void>(() => {});
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setState({ status: "loading" });
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const probe = document.createElement("canvas");
      if (probe.getContext("webgl2") || probe.getContext("webgl")) renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      renderer = null; // No WebGL (disabled GPU, headless browser): still report the dimensions.
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 0.1, 1e6);
    camera.up.set(0, 0, 1); // Z-up, as in OpenSCAD and most CAD
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    scene.add(key);
    let controls: OrbitControls | null = null;
    let needsRender = true;
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(el.clientWidth, el.clientHeight);
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      controls.addEventListener("change", () => (needsRender = true));
    }
    let frame = 0;

    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then((buf) => {
        if (disposed) return;
        const geom = new STLLoader().parse(buf);
        geom.computeBoundingBox();
        const bb = geom.boundingBox!;
        const size = bb.getSize(new THREE.Vector3());
        const center = bb.getCenter(new THREE.Vector3());
        const dims = { tris: geom.attributes.position.count / 3, size: size.toArray(), min: bb.min.toArray() };
        if (!renderer || !controls) return setState({ status: "ready", webgl: false, ...dims });
        const dark = document.documentElement.classList.contains("dark");
        scene.add(
          new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: dark ? 0x9aa4b0 : 0xb7c0cb, roughness: 0.7, metalness: 0.05, flatShading: true })),
          new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), new THREE.LineBasicMaterial({ color: dark ? 0xe5e5e5 : 0x262626, transparent: true, opacity: 0.35 })),
          new THREE.Box3Helper(bb, dark ? 0x525252 : 0xa3a3a3),
        );
        const r = size.length();
        const c = controls;
        reset.current = () => {
          camera.position.set(center.x + r * 0.95, center.y - r * 1.35, center.z + r * 0.75);
          key.position.copy(camera.position);
          c.target.copy(center);
          c.update();
          needsRender = true;
        };
        reset.current();
        setState({ status: "ready", webgl: true, ...dims });
      })
      .catch(() => !disposed && setState({ status: "error" }));

    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (renderer && controls && (controls.update() || needsRender)) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };
    if (renderer) loop();
    const ro = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer?.setSize(el.clientWidth, el.clientHeight);
      needsRender = true;
    });
    ro.observe(el);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls?.dispose();
      if (renderer) {
        renderer.dispose();
        el.removeChild(renderer.domElement);
      }
    };
  }, [url]);

  const n = (x: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(x);
  return (
    <figure className="min-w-0">
      <div className="relative overflow-hidden rounded-md border bg-muted/30" style={{ height }}>
        <div ref={host} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        {state.status !== "ready" || !state.webgl ? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground" aria-live="polite">
            {state.status === "loading"
              ? "Loading model…"
              : state.status === "error"
                ? "Could not read this STL. Open Raw to inspect the file."
                : "3D preview needs WebGL, which this browser has disabled. Dimensions are below."}
          </div>
        ) : null}
        {state.status === "ready" && state.webgl ? (
        <button
          type="button"
          onClick={() => reset.current()}
          aria-label="Reset view"
          title="Reset view"
          className="absolute top-2 right-2 grid size-7 place-items-center rounded-md border bg-background/80 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
        </button>
        ) : null}
      </div>
      <figcaption className="mt-1.5 flex flex-wrap justify-between gap-x-4 font-mono text-xs text-muted-foreground tabular-nums">
        <span className="text-foreground">{label}</span>
        {state.status === "ready" ? (
          <span>
            {n(state.size[0])} × {n(state.size[1])} × {n(state.size[2])} · origin ({state.min.map(n).join(", ")}) · {n(state.tris)} triangles
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
