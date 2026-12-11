import { useContext, useEffect, useRef, useState, useCallback } from 'react';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';
import { DataContext } from '../../context/DataContext.jsx';

export default function BoundingBoxOverlay({
  viewportIdx,
  renderingEngine,
  elementRef,
  currentImageIndex,
  viewportReady,
}) {
  const {
    isHost,
    revealed,
    currentCase,
    mySubmission,
    currentResponses,
    boxDrawMode,
    setBoxDrawMode,
    addBox,
  } = useContext(HotSeatContext);
  const { renderingEngine: ctxRenderingEngine } = useContext(DataContext).data;

  const engine = renderingEngine || ctxRenderingEngine;
  const containerRef = useRef(null);
  const [dragRect, setDragRect] = useState(null);
  const dragStartRef = useRef(null);
  const [, setRenderTick] = useState(0);

  // Re-project boxes whenever camera pans/zooms or window resizes
  useEffect(() => {
    const el = elementRef?.current;
    if (!el || !viewportReady) return;
    const bump = () => setRenderTick((t) => t + 1);
    el.addEventListener('CORNERSTONE_CAMERA_MODIFIED', bump);
    window.addEventListener('resize', bump);
    return () => {
      el.removeEventListener('CORNERSTONE_CAMERA_MODIFIED', bump);
      window.removeEventListener('resize', bump);
    };
  }, [elementRef, viewportReady]);

  const getViewport = useCallback(() => {
    try {
      return engine?.getViewport?.(`${viewportIdx}-vp`) || null;
    } catch {
      return null;
    }
  }, [engine, viewportIdx]);

  const projectBoxToPixels = useCallback(
    (box) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return null;

      const vp = getViewport();
      if (vp && box.worldMin && box.worldMax && vp.worldToCanvas) {
        try {
          const p1 = vp.worldToCanvas(box.worldMin);
          const p2 = vp.worldToCanvas(box.worldMax);
          if (
            p1 &&
            p2 &&
            Number.isFinite(p1[0]) &&
            Number.isFinite(p1[1]) &&
            Number.isFinite(p2[0]) &&
            Number.isFinite(p2[1])
          ) {
            const left = Math.min(p1[0], p2[0]);
            const top = Math.min(p1[1], p2[1]);
            const width = Math.abs(p2[0] - p1[0]);
            const height = Math.abs(p2[1] - p1[1]);
            if (width >= 2 && height >= 2) {
              return { left, top, width, height };
            }
          }
        } catch {
          // fall back to normalized coordinates
        }
      }

      if (box.normBox) {
        const left = Math.min(box.normBox.x1, box.normBox.x2) * rect.width;
        const top = Math.min(box.normBox.y1, box.normBox.y2) * rect.height;
        const width = Math.abs(box.normBox.x2 - box.normBox.x1) * rect.width;
        const height = Math.abs(box.normBox.y2 - box.normBox.y1) * rect.height;
        return { left, top, width, height };
      }

      return null;
    },
    [getViewport]
  );

  const handlePointerDown = (e) => {
    if (!boxDrawMode || viewportIdx !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    dragStartRef.current = { x, y };
    setDragRect({ left: x, top: y, width: 0, height: 0 });
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragStartRef.current) return;
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    const sx = dragStartRef.current.x;
    const sy = dragStartRef.current.y;
    setDragRect({
      left: Math.min(sx, x),
      top: Math.min(sy, y),
      width: Math.abs(x - sx),
      height: Math.abs(y - sy),
    });
  };

  const handlePointerUp = (e) => {
    if (!dragStartRef.current) return;
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    dragStartRef.current = null;

    if (!rect || !dragRect || dragRect.width < 10 || dragRect.height < 10) {
      setDragRect(null);
      return;
    }

    const x1 = dragRect.left;
    const y1 = dragRect.top;
    const x2 = dragRect.left + dragRect.width;
    const y2 = dragRect.top + dragRect.height;

    const vp = getViewport();
    let worldMin = null;
    let worldMax = null;
    let imageId = null;

    if (vp) {
      try {
        imageId = vp.getCurrentImageId?.() || null;
        if (vp.canvasToWorld) {
          worldMin = vp.canvasToWorld([x1, y1]);
          worldMax = vp.canvasToWorld([x2, y2]);
        }
      } catch {
        // fallback to normBox
      }
    }

    const newBox = {
      id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      viewportIdx,
      sliceIndex: currentImageIndex,
      imageId,
      worldMin,
      worldMax,
      normBox: {
        x1: x1 / rect.width,
        y1: y1 / rect.height,
        x2: x2 / rect.width,
        y2: y2 / rect.height,
      },
    };

    addBox(newBox);
    setDragRect(null);
    setBoxDrawMode(null);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  if (viewportIdx !== 0) return null;

  // Collect boxes to display on current slice
  const visibleBoxes = [];

  // 1. My own boxes (if not host, or if host drew resident-style boxes)
  (mySubmission?.boxes || []).forEach((b, i) => {
    if (b.sliceIndex === currentImageIndex) {
      visibleBoxes.push({
        ...b,
        kind: 'mine',
        label: `My Box ${i + 1}`,
        color: '#38bdf8',
      });
    }
  });

  // 2. Attending answer boxes: visible to host always (subtle when hidden) and to everyone when revealed
  const answerBoxes = currentCase?.answerBoxes || [];
  answerBoxes.forEach((b, i) => {
    if (b.sliceIndex === currentImageIndex && (revealed || isHost)) {
      visibleBoxes.push({
        ...b,
        kind: 'answer',
        label: revealed ? `Answer Key${answerBoxes.length > 1 ? ` ${i + 1}` : ''}` : `Key (Hidden)`,
        color: '#22c55e',
        dimmed: !revealed && isHost,
      });
    }
  });

  // 3. All resident boxes when revealed
  if (revealed) {
    Object.values(currentResponses || {}).forEach((resp) => {
      (resp.boxes || []).forEach((b) => {
        if (b.sliceIndex === currentImageIndex) {
          const initials = (resp.userName || 'R')
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          visibleBoxes.push({
            ...b,
            kind: 'resident',
            label: resp.pgy ? `${initials} (${resp.pgy})` : initials,
            color: '#f59e0b',
          });
        }
      });
    });
  }

  // Check if answer key exists on another slice when revealed
  const offSliceAnswer =
    revealed && answerBoxes.length > 0 && !answerBoxes.some((b) => b.sliceIndex === currentImageIndex)
      ? answerBoxes[0]
      : null;

  const jumpToSlice = (sliceIdx) => {
    const vp = getViewport();
    if (vp && typeof sliceIdx === 'number') {
      vp.setImageIdIndex(sliceIdx);
      vp.render();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 z-20 ${boxDrawMode ? 'cursor-crosshair pointer-events-auto touch-none' : 'pointer-events-none'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragStartRef.current = null;
        setDragRect(null);
      }}
    >
      {/* Active drawing hint */}
      {boxDrawMode && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-slate-950/90 border border-sky-400/50 text-sky-200 text-xs font-medium shadow-lg flex items-center gap-2 pointer-events-auto">
          <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
          {boxDrawMode === 'answer'
            ? 'Drag on the image to set the Answer Key box'
            : 'Drag on the image to mark the finding'}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setBoxDrawMode(null);
            }}
            className="ml-1 text-slate-400 hover:text-white underline text-[11px]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Off-slice jump chip when revealed */}
      {offSliceAnswer && (
        <button
          type="button"
          onClick={() => jumpToSlice(offSliceAnswer.sliceIndex)}
          className="pointer-events-auto absolute top-14 right-4 px-3 py-1.5 rounded-full bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg transition-colors"
        >
          Jump to Answer Box (Slice {offSliceAnswer.sliceIndex + 1})
        </button>
      )}

      {/* Rendered Boxes */}
      {visibleBoxes.map((b) => {
        const px = projectBoxToPixels(b);
        if (!px) return null;
        const isAnswer = b.kind === 'answer';
        return (
          <div
            key={`${b.kind}-${b.id}`}
            style={{
              position: 'absolute',
              left: px.left,
              top: px.top,
              width: px.width,
              height: px.height,
              border: `2px ${b.dimmed ? 'dashed' : 'solid'} ${b.color}`,
              backgroundColor: isAnswer
                ? 'rgba(34, 197, 94, 0.14)'
                : b.kind === 'mine'
                  ? 'rgba(56, 189, 248, 0.12)'
                  : 'rgba(245, 158, 11, 0.10)',
              opacity: b.dimmed ? 0.55 : 1,
              borderRadius: 4,
              boxShadow: isAnswer ? '0 0 12px rgba(34, 197, 94, 0.35)' : undefined,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: -20,
                left: 0,
                backgroundColor: b.color,
                color: '#020617',
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 4,
                whiteSpace: 'nowrap',
              }}
            >
              {b.label}
            </span>
          </div>
        );
      })}

      {/* Live Drag Preview */}
      {dragRect && dragRect.width > 2 && dragRect.height > 2 && (
        <div
          style={{
            position: 'absolute',
            left: dragRect.left,
            top: dragRect.top,
            width: dragRect.width,
            height: dragRect.height,
            border: `2px dashed ${boxDrawMode === 'answer' ? '#22c55e' : '#38bdf8'}`,
            backgroundColor:
              boxDrawMode === 'answer' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(56, 189, 248, 0.15)',
            borderRadius: 4,
          }}
        />
      )}
    </div>
  );
}
