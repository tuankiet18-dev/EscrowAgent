'use client';
import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

/** Hình tĩnh dùng khi chưa nạp xong, máy không có WebGL, hoặc người dùng tắt chuyển động. */
function VaultFallback() {
  return (
    <div aria-hidden className="grid h-full w-full place-items-center">
      <div className="anim-drift relative grid size-36 place-items-center rounded-3xl bg-gradient-to-br from-ink-800 to-ink-950 shadow-glow ring-1 ring-vault-400/50">
        <div className="grid size-20 place-items-center rounded-full border-4 border-vault-400/70 bg-ink-900">
          <Lock className="size-8 text-vault-400" />
        </div>
      </div>
    </div>
  );
}

/**
 * Cảnh 3D: két giữ hộ, đồng xu bay vào từ hai bên (ví mua, ví bán), camera nghiêng theo con trỏ.
 * three.js nạp bằng import() sau khi trang tương tác được, nên không nằm trong gói chính. Chỉ vẽ khi nhìn thấy.
 */
export default function Vault3D({ className = '' }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el || /jsdom/i.test(navigator.userAgent)) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      try {
        const THREE = await import('three');
        const { RoundedBoxGeometry } = await import('three/examples/jsm/geometries/RoundedBoxGeometry.js');
        if (disposed) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
        el.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
        camera.position.set(0, 0.5, 8.2);
        camera.lookAt(0, 0, 0);

        scene.add(new THREE.AmbientLight(0xbcd4ff, 0.9));
        const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 6); scene.add(key);
        const rim = new THREE.PointLight(0x34d399, 24, 14); rim.position.set(-3, 1, 3); scene.add(rim);

        const disposables: { dispose(): void }[] = [renderer];
        const track = <T extends { dispose(): void }>(o: T) => { disposables.push(o); return o; };

        const vault = new THREE.Group();
        scene.add(vault);
        const bodyGeo = track(new RoundedBoxGeometry(2.6, 2.6, 2.1, 6, 0.22));
        const body = new THREE.Mesh(bodyGeo, track(new THREE.MeshStandardMaterial({ color: 0x12304f, metalness: 0.65, roughness: 0.32 })));
        vault.add(body);
        const edges = new THREE.LineSegments(track(new THREE.EdgesGeometry(bodyGeo, 35)),
          track(new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45 })));
        vault.add(edges);

        const door = new THREE.Mesh(track(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 48)),
          track(new THREE.MeshStandardMaterial({ color: 0x0b1b2e, metalness: 0.8, roughness: 0.28 })));
        door.rotation.x = Math.PI / 2; door.position.z = 1.1; vault.add(door);
        const ringMat = track(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.4 }));
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.92, 0.06, 16, 64)), ringMat);
        ring.position.z = 1.14; vault.add(ring);
        const dial = new THREE.Group(); dial.position.z = 1.22; vault.add(dial);
        const spokeGeo = track(new THREE.BoxGeometry(0.08, 0.62, 0.06));
        const spokeMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.25 }));
        for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(spokeGeo, spokeMat); s.rotation.z = (i * Math.PI) / 3; dial.add(s); }
        const hub = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 20, 20)), spokeMat); hub.position.z = 0.04; dial.add(hub);

        // Đồng xu: 7 từ phía ví mua (trái), 7 từ phía ví bán (phải), bay cong vào cửa két rồi nhỏ dần.
        const coinGeo = track(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 28));
        const coinMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.28 }));
        const COINS = 14;
        const coins = Array.from({ length: COINS }, (_, i) => {
          const m = new THREE.Mesh(coinGeo, coinMat); scene.add(m);
          return { m, side: i % 2 ? 1 : -1, phase: i / COINS, lift: 0.8 + (i % 4) * 0.35, z: 0.2 + (i % 3) * 0.5 };
        });
        const target = new THREE.Vector3(0, 0, 1.5);
        const place = (t: number) => {
          for (const c of coins) {
            const k = (t * 0.16 + c.phase) % 1;
            const sx = c.side * 5.4, sy = -0.6 + (c.phase % 0.3);
            const cx = c.side * 2.2, cy = sy + c.lift + 1.2;
            const u = 1 - k;
            c.m.position.set(u * u * sx + 2 * u * k * cx + k * k * target.x,
              u * u * sy + 2 * u * k * cy + k * k * target.y, c.z * u + target.z * k);
            c.m.rotation.set(t * 3 + c.phase * 6, t * 2, Math.PI / 2 * (1 - k));
            c.m.scale.setScalar(k > 0.82 ? Math.max(0.001, (1 - k) / 0.18) : Math.min(1, k * 6));
          }
        };

        const size = () => {
          const w = el.clientWidth || 1, h = el.clientHeight || 1;
          renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        };
        size();
        const ro = new ResizeObserver(size); ro.observe(el);

        let px = 0, py = 0, tx = 0, ty = 0;
        const onMove = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        const draw = (t: number) => {
          px += (tx - px) * 0.06; py += (ty - py) * 0.06;
          vault.rotation.y = -0.45 + px * 0.4 + Math.sin(t * 0.4) * 0.12;
          vault.rotation.x = 0.12 + py * 0.2;
          vault.position.y = Math.sin(t * 0.9) * 0.08;
          dial.rotation.z = -t * 0.35;
          ringMat.emissiveIntensity = 0.65 + Math.sin(t * 2.2) * 0.3;
          place(t);
          renderer.render(scene, camera);
        };

        let raf = 0, visible = true;
        const clock = new THREE.Clock();
        const loop = () => { raf = 0; if (disposed || !visible || document.hidden) return; draw(clock.getElapsedTime()); raf = requestAnimationFrame(loop); };
        const kick = () => { if (!raf && !reduce) raf = requestAnimationFrame(loop); };
        const io = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; kick(); });
        io.observe(el);
        document.addEventListener('visibilitychange', kick);

        draw(1.5); // một khung đầu tiên, cũng là khung duy nhất khi tắt chuyển động
        kick();
        setReady(true);

        cleanup = () => {
          if (raf) cancelAnimationFrame(raf);
          io.disconnect(); ro.disconnect();
          window.removeEventListener('pointermove', onMove);
          document.removeEventListener('visibilitychange', kick);
          disposables.forEach(d => d.dispose());
          renderer.forceContextLoss();
          renderer.domElement.remove();
        };
      } catch {
        setReady(false); // không có WebGL: giữ hình tĩnh
      }
    };

    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const timer = idle ? idle(() => void start()) : window.setTimeout(() => void start(), 250);
    return () => {
      disposed = true;
      if (!idle) clearTimeout(timer);
      cleanup?.();
    };
  }, []);

  return (
    <div ref={host} className={`relative ${className}`} aria-hidden>
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-100'}`}><VaultFallback /></div>
    </div>
  );
}
