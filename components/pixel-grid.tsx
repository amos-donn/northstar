"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/ui-utils";

const CELL = 28;
const RADIUS = 2.4;
const DECAY = 0.88;

/**
 * A restrained pixel grid that lights up under the pointer and decays like a
 * phosphor trail. It sits behind the hero content, ignores pointer events, and
 * stops its animation loop as soon as every cell has faded out.
 */
export function PixelGrid({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heat = { cells: new Float32Array(0), cols: 0, rows: 0 };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let last = 0;
    let px = -1;
    let py = -1;
    let inside = false;

    const draw = (): boolean => {
      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= heat.cols; c += 1) {
        const x = Math.round(c * CELL) + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, heat.rows * CELL);
      }
      for (let r = 0; r <= heat.rows; r += 1) {
        const y = Math.round(r * CELL) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(heat.cols * CELL, y);
      }
      ctx.stroke();

      let alive = false;
      for (let r = 0; r < heat.rows; r += 1) {
        for (let c = 0; c < heat.cols; c += 1) {
          const value = heat.cells[r * heat.cols + c];
          if (value < 0.01) continue;
          alive = true;
          const x = c * CELL;
          const y = r * CELL;
          ctx.fillStyle = `rgba(255,90,31,${0.22 * value})`;
          ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
          ctx.strokeStyle = `rgba(255,116,50,${0.85 * value})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        }
      }
      return alive;
    };

    const tick = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      if (
        Math.round(rect.width) !== Math.round(width) ||
        Math.round(rect.height) !== Math.round(height)
      ) {
        resize();
      }
      const delta = Math.min(48, time - last || 16);
      last = time;
      const factor = Math.pow(DECAY, delta / 16);
      for (let i = 0; i < heat.cells.length; i += 1) {
        if (heat.cells[i] > 0) heat.cells[i] *= factor;
      }
      frame = draw() ? requestAnimationFrame(tick) : 0;
    };

    const activate = () => {
      if (reduced || frame !== 0) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const light = () => {
      if (!inside) return;
      const cx = Math.floor(px / CELL);
      const cy = Math.floor(py / CELL);
      const reach = Math.ceil(RADIUS);
      for (let y = cy - reach; y <= cy + reach; y += 1) {
        for (let x = cx - reach; x <= cx + reach; x += 1) {
          if (x < 0 || y < 0 || x >= heat.cols || y >= heat.rows) continue;
          const distance = Math.hypot(x - cx, y - cy);
          if (distance > RADIUS) continue;
          const value = Math.pow(1 - distance / RADIUS, 1.6);
          const index = y * heat.cols + x;
          if (value > heat.cells[index]) heat.cells[index] = value;
        }
      }
      activate();
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      heat.cols = Math.ceil(width / CELL);
      heat.rows = Math.ceil(height / CELL);
      heat.cells = new Float32Array(heat.cols * heat.rows);
      draw();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return;
      const rect = canvas.getBoundingClientRect();
      px = event.clientX - rect.left;
      py = event.clientY - rect.top;
      inside = px >= 0 && py >= 0 && px <= rect.width && py <= rect.height;
      light();
    };

    const onPointerLeave = () => {
      inside = false;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener("resize", resize);
    resize();

    if (!reduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("blur", onPointerLeave);
    }

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerLeave);
      if (frame) cancelAnimationFrame(frame);
    };

  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
      style={{
        maskImage:
          "radial-gradient(ellipse 78% 72% at 50% 42%, #000 22%, transparent 82%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 78% 72% at 50% 42%, #000 22%, transparent 82%)",
      }}
    />
  );
}
