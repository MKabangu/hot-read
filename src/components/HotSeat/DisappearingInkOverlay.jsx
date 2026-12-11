import { useContext, useEffect, useRef, useCallback } from 'react';
import { DataContext } from '../../context/DataContext.jsx';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';
import { UserContext } from '../../context/UserContext.jsx';

const HOLD_MS = 1600;
const FADE_MS = 1100;
const TOTAL_LIFE_MS = HOLD_MS + FADE_MS;

export default function DisappearingInkOverlay({ viewportIdx, renderingEngine, elementRef, viewportReady }) {
  const { toolSelected, sharingUser, interactionChannel } = useContext(DataContext).data;
  const { boxDrawMode, isHost } = useContext(HotSeatContext);
  const { userData } = useContext(UserContext).data;

  const canvasRef = useRef(null);
  const strokesRef = useRef(new Map()); // strokeId -> { id, color, sliceImageId, viewportIdx, points: [{ world, norm, ts }] }
  const activeStrokeRef = useRef(null);
  const pendingSendPointsRef = useRef([]);
  const lastSendTimeRef = useRef(0);
  const rafRef = useRef(null);

  const isPenActive = toolSelected === 'pen' && !boxDrawMode && viewportIdx === 0;
  const shouldBroadcast = Boolean(
    interactionChannel &&
      ((sharingUser && userData?.id && sharingUser === userData.id) || (isHost && !sharingUser))
  );

  const getViewport = useCallback(() => {
    try {
      return renderingEngine?.getViewport?.(`${viewportIdx}-vp`) || null;
    } catch {
      return null;
    }
  }, [renderingEngine, viewportIdx]);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      rafRef.current = null;
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      rafRef.current = null;
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const now = performance.now();
    const vp = getViewport();
    const currentImageId = vp?.getCurrentImageId?.() || null;

    let hasActivePoints = false;

    for (const [strokeId, stroke] of strokesRef.current.entries()) {
      // Prune expired points from the front
      const alivePoints = stroke.points.filter((p) => now - p.ts < TOTAL_LIFE_MS);
      if (alivePoints.length === 0) {
        strokesRef.current.delete(strokeId);
        continue;
      }
      stroke.points = alivePoints;
      hasActivePoints = true;

      // Only draw strokes matching the current slice (if sliceImageId is known)
      if (stroke.sliceImageId && currentImageId && stroke.sliceImageId !== currentImageId) {
        continue;
      }

      // Project points to pixel coordinates
      const pixels = [];
      for (const pt of alivePoints) {
        let px = null;
        if (vp && pt.world && vp.worldToCanvas) {
          try {
            const c = vp.worldToCanvas(pt.world);
            if (c && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
              px = { x: c[0], y: c[1], ts: pt.ts };
            }
          } catch {
            // fallback below
          }
        }
        if (!px && pt.norm) {
          px = { x: pt.norm[0] * rect.width, y: pt.norm[1] * rect.height, ts: pt.ts };
        }
        if (px) pixels.push(px);
      }

      if (pixels.length === 0) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(2, 6, 23, 0.75)';
      ctx.shadowBlur = 5;

      if (pixels.length === 1) {
        const age = now - pixels[0].ts;
        const alpha = age <= HOLD_MS ? 1 : Math.max(0, 1 - (age - HOLD_MS) / FADE_MS);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = stroke.color;
        ctx.beginPath();
        ctx.arc(pixels[0].x, pixels[0].y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let i = 1; i < pixels.length; i++) {
          const p0 = pixels[i - 1];
          const p1 = pixels[i];
          const age = now - p1.ts;
          const alpha = age <= HOLD_MS ? 1 : Math.max(0, 1 - (age - HOLD_MS) / FADE_MS);
          if (alpha <= 0.01) continue;

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (hasActivePoints || activeStrokeRef.current) {
      rafRef.current = requestAnimationFrame(drawFrame);
    } else {
      rafRef.current = null;
    }
  }, [getViewport]);

  const ensureLoop = useCallback(() => {
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(drawFrame);
    }
  }, [drawFrame]);

  // Listen for incoming remote/local ink-stroke CustomEvents
  useEffect(() => {
    const handleInkEvent = (e) => {
      const payload = e?.detail;
      if (!payload || payload.viewport !== `${viewportIdx}-vp`) return;
      const now = performance.now();
      let stroke = strokesRef.current.get(payload.strokeId);
      if (!stroke) {
        stroke = {
          id: payload.strokeId,
          color: payload.color || '#fbbf24',
          sliceImageId: payload.sliceImageId || null,
          viewportIdx,
          points: [],
        };
        strokesRef.current.set(payload.strokeId, stroke);
      }
      const incoming = Array.isArray(payload.points) ? payload.points : [];
      for (const pt of incoming) {
        stroke.points.push({ world: pt.world || null, norm: pt.norm || null, ts: now });
      }
      ensureLoop();
    };

    window.addEventListener('hotread-ink-stroke', handleInkEvent);
    return () => {
      window.removeEventListener('hotread-ink-stroke', handleInkEvent);
    };
  }, [viewportIdx, ensureLoop]);

  // Redraw whenever slice changes or camera zooms/pans while ink is visible
  useEffect(() => {
    const el = elementRef?.current;
    if (!el || !viewportReady) return;
    const onViewportChange = () => {
      if (strokesRef.current.size > 0) ensureLoop();
    };
    el.addEventListener('CORNERSTONE_CAMERA_MODIFIED', onViewportChange);
    el.addEventListener('CORNERSTONE_STACK_NEW_IMAGE', onViewportChange);
    return () => {
      el.removeEventListener('CORNERSTONE_CAMERA_MODIFIED', onViewportChange);
      el.removeEventListener('CORNERSTONE_STACK_NEW_IMAGE', onViewportChange);
    };
  }, [elementRef, viewportReady, ensureLoop]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const flushBroadcast = useCallback(
    (stroke, force = false) => {
      if (!shouldBroadcast || !interactionChannel || !stroke) return;
      if (pendingSendPointsRef.current.length === 0) return;
      const now = performance.now();
      if (!force && now - lastSendTimeRef.current < 40) return;

      lastSendTimeRef.current = now;
      const batch = pendingSendPointsRef.current.splice(0);
      interactionChannel.send({
        type: 'broadcast',
        event: 'ink-stroke',
        payload: {
          strokeId: stroke.id,
          color: stroke.color === '#22d3ee' ? '#fbbf24' : stroke.color,
          viewport: `${viewportIdx}-vp`,
          sliceImageId: stroke.sliceImageId,
          points: batch.map((p) => ({ world: p.world, norm: p.norm })),
        },
      });
    },
    [shouldBroadcast, interactionChannel, viewportIdx]
  );

  const toStrokePoint = useCallback(
    (clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const y = Math.max(0, Math.min(clientY - rect.top, rect.height));

      let world = null;
      const vp = getViewport();
      if (vp?.canvasToWorld) {
        try {
          const w = vp.canvasToWorld([x, y]);
          if (w && Number.isFinite(w[0])) world = [w[0], w[1], w[2]];
        } catch {
          // norm fallback
        }
      }

      return {
        x,
        y,
        world,
        norm: [x / rect.width, y / rect.height],
        ts: performance.now(),
      };
    },
    [getViewport]
  );

  const handlePointerDown = (e) => {
    if (!isPenActive) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const pt = toStrokePoint(e.clientX, e.clientY);
    if (!pt) return;

    const vp = getViewport();
    const sliceImageId = vp?.getCurrentImageId?.() || null;
    const strokeId = `ink-${userData?.id || 'local'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const stroke = {
      id: strokeId,
      color: '#22d3ee',
      sliceImageId,
      viewportIdx,
      points: [pt],
      lastPx: { x: pt.x, y: pt.y },
    };

    strokesRef.current.set(strokeId, stroke);
    activeStrokeRef.current = stroke;
    pendingSendPointsRef.current = [pt];
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ensureLoop();
  };

  const handlePointerMove = (e) => {
    const stroke = activeStrokeRef.current;
    if (!stroke) return;
    e.preventDefault();
    e.stopPropagation();

    const pt = toStrokePoint(e.clientX, e.clientY);
    if (!pt) return;

    if (stroke.lastPx) {
      const dist = Math.hypot(pt.x - stroke.lastPx.x, pt.y - stroke.lastPx.y);
      if (dist < 2) return;
    }

    stroke.lastPx = { x: pt.x, y: pt.y };
    stroke.points.push(pt);
    pendingSendPointsRef.current.push(pt);
    flushBroadcast(stroke, false);
    ensureLoop();
  };

  const endStroke = (e) => {
    const stroke = activeStrokeRef.current;
    if (!stroke) return;
    flushBroadcast(stroke, true);
    activeStrokeRef.current = null;
    try {
      e?.currentTarget?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 w-full h-full ${
        isPenActive ? 'pointer-events-auto touch-none cursor-crosshair' : 'pointer-events-none'
      }`}
      style={{ zIndex: isPenActive ? 25 : 18 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
    />
  );
}
