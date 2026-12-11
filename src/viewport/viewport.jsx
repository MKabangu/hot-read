import React, { useRef, useContext, useEffect, useState } from 'react';
import { DataContext, DataDispatchContext } from '../context/DataContext.jsx';
import { UserContext } from "../context/UserContext"
import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';

import { ImageLoaderQueue } from '../lib/ImageLoaderQueue.ts';
import { toast } from "sonner";
import BoundingBoxOverlay from '../components/HotSeat/BoundingBoxOverlay.jsx';
import DisappearingInkOverlay from '../components/HotSeat/DisappearingInkOverlay.jsx';


export default function Viewport(props) {
  const searchParams = new URLSearchParams(location.search);
  const elementRef = useRef(null);

  const { vd, toolSelected, sharingUser, interactionChannel } = useContext(DataContext).data;
  const { userData } = useContext(UserContext).data;
  const { viewport_idx, rendering_engine } = props;
  const [viewportReady, setViewportReady] = useState(false);
  const viewport_data = vd?.[viewport_idx];
  const cleanupFnRef = useRef(null);


  const queueRef = useRef(null);
  const lastTapTimeRef = useRef(0);
  const voiRef = useRef(null);
  const invertRef = useRef(false);
  const voiCorrectionActiveRef = useRef(false);
  const prevImageIndexRef = useRef(0);
  const loadedSetRef = useRef(new Set());
  const progressThrottleRef = useRef(null);

  const { dispatch } = useContext(DataDispatchContext);

  // New state from remote for Progress Bar
  const [loadedImages, setLoadedImages] = useState(new Set());
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [allImagesLoaded, setAllImagesLoaded] = useState(false);

  useEffect(() => {
    if (!viewportReady) return;

    const {
      PanTool,
      WindowLevelTool,
      StackScrollTool,
      ZoomTool,
      ProbeTool,
      ToolGroupManager,
      Enums: csToolsEnums,
    } = cornerstoneTools;

    const { MouseBindings } = csToolsEnums;
    const toolGroupId = `${viewport_idx}-tl`;

    const toolGroup = ToolGroupManager.getToolGroup(toolGroupId);
    // Safety check if toolGroup somehow doesn't exist yet
    if (!toolGroup) return;

    switch (toolSelected) {
      case "pan":
        toolGroup.setToolPassive(WindowLevelTool.toolName);
        toolGroup.setToolPassive(ZoomTool.toolName);
        toolGroup.setToolPassive(StackScrollTool.toolName);
        toolGroup.setToolPassive(ProbeTool.toolName);
        toolGroup.setToolActive(PanTool.toolName, { bindings: [{ mouseButton: MouseBindings.Primary }], });
        break;
      case "zoom":
        toolGroup.setToolPassive(WindowLevelTool.toolName);
        toolGroup.setToolPassive(PanTool.toolName);
        toolGroup.setToolPassive(StackScrollTool.toolName);
        toolGroup.setToolPassive(ProbeTool.toolName);
        toolGroup.setToolActive(ZoomTool.toolName, { bindings: [{ mouseButton: MouseBindings.Primary }], });
        break;
      case "window":
        toolGroup.setToolPassive(ZoomTool.toolName);
        toolGroup.setToolPassive(PanTool.toolName);
        toolGroup.setToolPassive(StackScrollTool.toolName);
        toolGroup.setToolPassive(ProbeTool.toolName);
        toolGroup.setToolActive(WindowLevelTool.toolName, { bindings: [{ mouseButton: MouseBindings.Primary }], });
        break;
      case "scroll":
        toolGroup.setToolPassive(WindowLevelTool.toolName);
        toolGroup.setToolPassive(ZoomTool.toolName);
        toolGroup.setToolPassive(PanTool.toolName);
        toolGroup.setToolPassive(ProbeTool.toolName);
        toolGroup.setToolActive(StackScrollTool.toolName, { bindings: [{ mouseButton: MouseBindings.Primary }], });
        break;
      case "pen":
        toolGroup.setToolPassive(WindowLevelTool.toolName);
        toolGroup.setToolPassive(ZoomTool.toolName);
        toolGroup.setToolPassive(PanTool.toolName);
        toolGroup.setToolPassive(StackScrollTool.toolName);
        toolGroup.setToolPassive(ProbeTool.toolName);
        break;
    }

  }, [toolSelected, viewportReady, viewport_idx]);

  const addCornerstoneTools = () => {
    const userAgent = typeof window.navigator === 'undefined' ? '' : navigator.userAgent;
    const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

    const {
      PanTool,
      WindowLevelTool,
      StackScrollTool,
      ZoomTool,
      ProbeTool,
      ToolGroupManager,
      Enums: csToolsEnums,
    } = cornerstoneTools;

    const { MouseBindings } = csToolsEnums;
    const toolGroupId = `${viewport_idx}-tl`;

    // Only create if it doesn't exist
    let toolGroup = ToolGroupManager.getToolGroup(toolGroupId);
    if (!toolGroup) {
      ToolGroupManager.createToolGroup(toolGroupId);
      toolGroup = ToolGroupManager.getToolGroup(toolGroupId);

      toolGroup.addTool(WindowLevelTool.toolName);
      toolGroup.addTool(PanTool.toolName);
      toolGroup.addTool(ZoomTool.toolName);
      toolGroup.addTool(StackScrollTool.toolName, { loop: false });
      toolGroup.addTool(ProbeTool.toolName);

      if (mobile) {
        toolGroup.setToolActive(ZoomTool.toolName, { bindings: [{ numTouchPoints: 2 }], });
        toolGroup.setToolActive(PanTool.toolName, { bindings: [{ numTouchPoints: 2 }], });
        toolGroup.setToolActive(StackScrollTool.toolName, { bindings: [{ mouseButton: MouseBindings.Primary }], });
        toolGroup.setToolActive(WindowLevelTool.toolName, { bindings: [{ numTouchPoints: 3 }], });
      } else {
        // StackScrollMouseWheelTool intentionally NOT added — we handle
        // wheel events ourselves to gate scrolling to cached-only images
        // and prevent Cornerstone's on-demand loader from triggering.
        toolGroup.setToolActive(WindowLevelTool.toolName);
        toolGroup.setToolActive(PanTool.toolName, { bindings: [{ mouseButton: MouseBindings.Auxiliary }], });
        toolGroup.setToolActive(ZoomTool.toolName, { bindings: [{ mouseButton: MouseBindings.Secondary }], });
        toolGroup.setToolActive(StackScrollTool.toolName);
      }
    }

    // Always ensure the viewport is added to the toolGroup (handle re-mounts/Strict Mode)
    // This fixes the issue where tools are not attached if the group already exists
    toolGroup.addViewport(`${viewport_idx}-vp`, 'myRenderingEngine');
  };


  const loadImagesAndDisplay = async () => {
    const viewportId = `${viewport_idx}-vp`;
    const viewportInput = {
      viewportId,
      type: cornerstone.Enums.ViewportType.STACK,
      element: elementRef.current,
      defaultOptions: {},
    };

    if (!rendering_engine.getViewport(viewportId)) {
      rendering_engine.enableElement(viewportInput);
    }
    dispatch({ type: 'viewport_ready', payload: { viewportId: viewport_idx } });

    const viewport = rendering_engine.getViewport(viewportId);
    const { s = [], ww = 400, wc = 40 } = viewport_data;
    if (!Array.isArray(s) || s.length === 0) return;

    let initialIndex = 0;
    // Match absolute instance number from URL
    if (viewport_data.ci !== undefined && s.length > 0) {
      const targetNumber = parseInt(viewport_data.ci, 10);
      if (!isNaN(targetNumber)) {
        const getNumber = (str) => {
          const match = str.match(/(\d+)(?!.*\d)/); // Last sequence of digits
          return match ? parseInt(match[0], 10) : null;
        };

        // Look for the image that has this specific number
        const foundIndex = s.findIndex(url => getNumber(url) === targetNumber);

        if (foundIndex !== -1) {
          initialIndex = foundIndex;
        }
      }
    }

    loadedSetRef.current = new Set([initialIndex]);
    prevImageIndexRef.current = initialIndex;
    setCurrentImageIndex(initialIndex);
    setLoadedImages(new Set([initialIndex]));
    setAllImagesLoaded(false);

    try {
      await cornerstone.imageLoader.loadAndCacheImage(s[initialIndex], { priority: 100 });
      setLoadedImages(new Set([initialIndex]));

      // Initial Stack: Use ALL image IDs to allow navigation/scrolling immediately
      // Cornerstone handles lazy-loading pixels as needed.
      await viewport.setStack(s, initialIndex);
      viewport.resetCamera?.();

      voiRef.current = cornerstone.utilities.windowLevel.toLowHighRange(ww, wc);
      viewport.setProperties({
        voiRange: voiRef.current,
        isComputedVOI: false,
      });
      invertRef.current = viewport.getProperties().invert ?? false;
      viewport.render();

      addCornerstoneTools();
      setViewportReady(true);

      // Start the intelligent queue
      startQueue(s, viewportId, initialIndex);

      // ─── Monkeypatch: gate ALL navigation to loaded images ───
      // StackScrollTool, programmatic calls, everything goes through
      // setImageIdIndex — by patching it we catch every code path.
      let _gating = false;               // re-entrancy guard
      const _origSetImageIdIndex = viewport.setImageIdIndex.bind(viewport);

      viewport.setImageIdIndex = async (index) => {
        if (_gating) return _origSetImageIdIndex(index);
        _gating = true;

        let target = index;
        if (!loadedSetRef.current.has(index)) {
          // Find nearest loaded image in scroll direction
          const prev = prevImageIndexRef.current;
          const dir = index >= prev ? 1 : -1;
          let nearest = -1;
          for (let i = prev + dir; i >= 0 && i < s.length; i += dir) {
            if (loadedSetRef.current.has(i)) { nearest = i; break; }
          }
          if (nearest === -1) nearest = prev;
          target = nearest;

        }

        try {
          const result = await _origSetImageIdIndex(target);

          // Apply saved VOI AFTER the new image is ready
          if (voiRef.current) {
            viewport.setProperties({
              voiRange: voiRef.current,
              invert: invertRef.current,
              isComputedVOI: false,
            });
            viewport.render();
          }

          prevImageIndexRef.current = target;
          setCurrentImageIndex(target);
          if (queueRef.current) queueRef.current.updateFocus(target);

          return result;
        } finally {
          _gating = false;
        }
      };

      // ─── Wheel handler ───
      // Still intercept wheel in capture phase to block voiSynced mode
      // and to control direction; the monkeypatch handles gating & VOI.
      const handleWheel = (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();

        if (el?.dataset.voiSynced) return;

        const delta = event.deltaY > 0 ? 1 : -1;
        const currentId = viewport.getCurrentImageId();
        const current = s.indexOf(currentId);

        // Navigate to next loaded image in scroll direction
        for (let i = current + delta; i >= 0 && i < s.length; i += delta) {
          if (loadedSetRef.current.has(i)) {
            viewport.setImageIdIndex(i); // goes through our gate
            break;
          }
        }
      };

      // ─── User windowing capture ───
      const captureUserVoi = () => {
        const props = viewport.getProperties();
        if (props.voiRange) {
          voiRef.current = props.voiRange;
          invertRef.current = props.invert ?? false;
        }
      };

      const el = elementRef.current;
      el?.addEventListener('wheel', handleWheel, { capture: true, passive: false });
      el?.addEventListener('mouseup', captureUserVoi);
      el?.addEventListener('touchend', captureUserVoi);

      return () => {
        // Restore original setImageIdIndex
        viewport.setImageIdIndex = _origSetImageIdIndex;

        el?.removeEventListener('wheel', handleWheel, true);
        el?.removeEventListener('mouseup', captureUserVoi);
        el?.removeEventListener('touchend', captureUserVoi);

        if (progressThrottleRef.current) {
          clearTimeout(progressThrottleRef.current);
          progressThrottleRef.current = null;
        }

        if (queueRef.current) {
          queueRef.current.destroy();
        }
      };
    } catch (e) {
      console.error("Error loading first image", e);
    }
  };

  const startQueue = (allImageIds, viewportId, initialIndex = 0) => {
    // Detect device type
    const userAgent = typeof window.navigator === 'undefined' ? '' : navigator.userAgent;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);



    const queue = new ImageLoaderQueue(
      allImageIds,
      3,
      (loadedIndex) => {
        loadedSetRef.current.add(loadedIndex);

        if (loadedSetRef.current.size === allImageIds.length) {
          setAllImagesLoaded(true);
          setLoadedImages(new Set(loadedSetRef.current));
          if (progressThrottleRef.current) {
            clearTimeout(progressThrottleRef.current);
            progressThrottleRef.current = null;
          }
        } else if (!progressThrottleRef.current) {
          progressThrottleRef.current = setTimeout(() => {
            setLoadedImages(new Set(loadedSetRef.current));
            progressThrottleRef.current = null;
          }, 250);
        }
      },
      () => { },
      isMobile
    );

    queueRef.current = queue;
    queue.markAsLoaded(initialIndex); // Mark initial image as already loaded



    queue.updateFocus(initialIndex);
    queue.start();
  };



  // Double-tap AND long-hold disappearing ink detection (when sharing is active)
  useEffect(() => {
    if (!elementRef.current || !viewportReady || !sharingUser) return;

    const DOUBLE_TAP_DELAY = 300; // milliseconds
    const LONG_HOLD_MS = 350;
    let lastToastTime = 0;
    let holdTimer = null;
    let holdInkStrokeId = null;
    let holdSliceImageId = null;
    let touchStartPos = null;
    let lastHoldSend = 0;
    let pendingPts = [];

    const emitInkPoint = (clientX, clientY, force = false) => {
      if (!rendering_engine || !holdInkStrokeId) return;
      const vp = rendering_engine.getViewport(`${viewport_idx}-vp`);
      const el = elementRef.current;
      if (!vp || !el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const canvasX = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const canvasY = Math.max(0, Math.min(clientY - rect.top, rect.height));
      let world = null;
      if (vp.canvasToWorld) {
        try {
          const w = vp.canvasToWorld([canvasX, canvasY]);
          if (w && Number.isFinite(w[0])) world = [w[0], w[1], w[2]];
        } catch {
          // fallback to norm
        }
      }
      const pt = { world, norm: [canvasX / rect.width, canvasY / rect.height] };

      window.dispatchEvent(
        new CustomEvent('hotread-ink-stroke', {
          detail: {
            strokeId: holdInkStrokeId,
            color: '#22d3ee',
            viewport: `${viewport_idx}-vp`,
            sliceImageId: holdSliceImageId,
            points: [pt],
          },
        })
      );

      pendingPts.push(pt);
      const now = performance.now();
      if (interactionChannel && (force || now - lastHoldSend >= 40)) {
        lastHoldSend = now;
        const batch = pendingPts.splice(0);
        interactionChannel.send({
          type: 'broadcast',
          event: 'ink-stroke',
          payload: {
            strokeId: holdInkStrokeId,
            color: '#fbbf24',
            viewport: `${viewport_idx}-vp`,
            sliceImageId: holdSliceImageId,
            points: batch,
          },
        });
      }
    };

    const clearHoldInk = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (holdInkStrokeId && pendingPts.length > 0 && interactionChannel) {
        const batch = pendingPts.splice(0);
        interactionChannel.send({
          type: 'broadcast',
          event: 'ink-stroke',
          payload: {
            strokeId: holdInkStrokeId,
            color: '#fbbf24',
            viewport: `${viewport_idx}-vp`,
            sliceImageId: holdSliceImageId,
            points: batch,
          },
        });
      }
      holdInkStrokeId = null;
      holdSliceImageId = null;
      pendingPts = [];
      touchStartPos = null;
    };

    const handleTouchStart = (event) => {
      if (event.touches.length === 1 && sharingUser === userData?.id) {
        const t = event.touches[0];
        touchStartPos = { x: t.clientX, y: t.clientY };
        holdTimer = setTimeout(() => {
          const vp = rendering_engine?.getViewport?.(`${viewport_idx}-vp`);
          holdSliceImageId = vp?.getCurrentImageId?.() || null;
          holdInkStrokeId = `ink-hold-${userData?.id || 'm'}-${Date.now()}`;
          emitInkPoint(t.clientX, t.clientY, true);
          toast.info('Disappearing ink active', { id: 'ink-pen-hold', duration: 1000, position: 'bottom-center' });
        }, LONG_HOLD_MS);
      } else {
        clearHoldInk();
      }
    };

    const handleTouchMove = (event) => {
      if (!touchStartPos || event.touches.length !== 1) {
        clearHoldInk();
        return;
      }
      const t = event.touches[0];
      if (holdInkStrokeId) {
        event.preventDefault();
        emitInkPoint(t.clientX, t.clientY, false);
      } else {
        const dist = Math.hypot(t.clientX - touchStartPos.x, t.clientY - touchStartPos.y);
        if (dist > 10 && holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
      }
    };

    const handleDoubleTap = (event) => {
      const currentTime = new Date().getTime();
      const tapInterval = currentTime - lastTapTimeRef.current;
      const isMultiTouch = event.type === 'touchstart' && event.touches.length > 1;

      if (tapInterval < DOUBLE_TAP_DELAY && tapInterval > 0 && !isMultiTouch && sharingUser === userData?.id) {
        const newTool = toolSelected === 'pen' ? 'scroll' : 'pen';
        dispatch({ type: 'select_tool', payload: newTool });

        if (currentTime - lastToastTime > 500) {
          lastToastTime = currentTime;
          if (newTool === 'pen') {
            toast.success('Disappearing ink pen selected', {
              id: 'pen-tool-toggle',
              duration: 1500,
              position: 'bottom-center'
            });
          } else {
            toast.info('Scroll tool selected', {
              id: 'pen-tool-toggle',
              duration: 1500,
              position: 'bottom-center'
            });
          }
        }
      }

      lastTapTimeRef.current = currentTime;
    };

    const el = elementRef.current;
    el.addEventListener('touchstart', handleDoubleTap);
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', clearHoldInk);
    el.addEventListener('touchcancel', clearHoldInk);
    el.addEventListener('click', handleDoubleTap);

    return () => {
      clearHoldInk();
      el.removeEventListener('touchstart', handleDoubleTap);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', clearHoldInk);
      el.removeEventListener('touchcancel', clearHoldInk);
      el.removeEventListener('click', handleDoubleTap);
    };
  }, [viewportReady, dispatch, toolSelected, sharingUser, interactionChannel, rendering_engine, viewport_idx, userData?.id]);


  // Ref to track previous data to prevent unnecessary reloads
  const prevDataRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    // Only load if data exists
    if (viewport_data) {
      const prev = prevDataRef.current;
      // Compare stack by first URL string (not reference) — reducer spreads create new array refs
      const prevFirstUrl = prev?.s?.[0];
      const newFirstUrl = viewport_data?.s?.[0];
      const isStackSame = prev && prevFirstUrl === newFirstUrl;
      const isWindowSame = prev && prev.ww === viewport_data.ww && prev.wc === viewport_data.wc;
      const isCiChanged = prev && prev.ci !== viewport_data.ci;

      // Guard: If nothing relevant changed, do nothing
      if (prev && isStackSame && isWindowSame && !isCiChanged && viewportReady) {
        prevDataRef.current = viewport_data;
        return;
      }

      // Smart Update: If stack is same, apply slice and/or windowing changes without a full reload
      if (isStackSame && viewportReady) {
        const viewportId = `${viewport_idx}-vp`;
        const viewport = rendering_engine.getViewport(viewportId);

        if (viewport) {
          // 1. Handle Windowing Changes
          if (!isWindowSame) {
            const { ww, wc } = viewport_data;
            const newRange = cornerstone.utilities.windowLevel.toLowHighRange(ww, wc);
            viewport.setProperties({
              voiRange: newRange,
              isComputedVOI: false,
            });
            voiRef.current = newRange;
          }

          // 2. Handle Slice (CI) Changes
          if (isCiChanged) {
            const targetNumber = parseInt(viewport_data.ci, 10);
            if (!isNaN(targetNumber)) {
              const getNumber = (str) => {
                const match = str.match(/(\d+)(?!.*\d)/);
                return match ? parseInt(match[0], 10) : null;
              };
              const foundIndex = viewport_data.s.findIndex(url => getNumber(url) === targetNumber);
              const currentIndex = viewport.getCurrentImageIdIndex();

              if (foundIndex !== -1 && foundIndex !== currentIndex) {
                viewport.setImageIdIndex(foundIndex);
              }
            }
          }

          // 3. Final render if anything changed
          if (!isWindowSame || isCiChanged) {
            viewport.render();
          }
        }

        prevDataRef.current = viewport_data;
        return;
      }

      // Full Reload
      cleanupFnRef.current?.();
      cleanupFnRef.current = null;
      setViewportReady(false);
      loadImagesAndDisplay().then((c) => {
        if (cancelled) {
          c?.();
        } else {
          cleanupFnRef.current = c;
        }
      });
      prevDataRef.current = viewport_data;
    }
    return () => {
      cancelled = true;
      cleanupFnRef.current?.();
      cleanupFnRef.current = null;
    };
  }, [viewport_data, rendering_engine, viewport_idx, dispatch]);
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* Segmented Progress Bar (from Remote Staging) */}
      {viewport_data && !allImagesLoaded && viewport_data.s.length > 1 && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '3px',
          display: 'flex',
          gap: '1px',
          zIndex: 10, // Lower z-index to appear underneath dialogs
          pointerEvents: 'none',
          opacity: allImagesLoaded ? 0 : 1,
          transition: 'opacity 0.5s ease-out'
        }}>
          {(() => {
            // Calculate optimal segment count to prevent clutter on small screens
            const MAX_SEGMENTS = 100;
            const totalImages = viewport_data.s.length;
            const segmentCount = Math.min(totalImages, MAX_SEGMENTS);
            const imagesPerSegment = Math.ceil(totalImages / segmentCount);

            return Array.from({ length: segmentCount }).map((_, segmentIdx) => {
              const startIdx = segmentIdx * imagesPerSegment;
              const endIdx = Math.min(startIdx + imagesPerSegment, totalImages);

              // Check if current image is in this segment
              const isCurrent = currentImageIndex >= startIdx && currentImageIndex < endIdx;

              // Check if any image in this segment is loaded
              let hasLoaded = false;
              for (let i = startIdx; i < endIdx; i++) {
                if (loadedImages.has(i)) {
                  hasLoaded = true;
                  break;
                }
              }

              // Two states: Current (red) or Loaded (green) or Unloaded (gray)
              const backgroundColor = isCurrent
                ? '#F87171'  // Current segment - red
                : hasLoaded
                  ? '#4CAF50'  // At least one loaded - green
                  : 'rgba(255, 255, 255, 0.2)';  // None loaded - transparent white

              return (
                <div
                  key={segmentIdx}
                  style={{
                    flex: 1,
                    height: '100%',
                    backgroundColor,
                    transition: 'background-color 0.3s ease'
                  }}
                />
              );
            });
          })()}
        </div>
      )}

      <div ref={elementRef} id={viewport_idx} style={{ width: '100%', height: '100%' }} />

      {/* Disappearing Ink Pen Overlay */}
      {searchParams.get("preview") !== "true" && (
        <DisappearingInkOverlay
          viewportIdx={viewport_idx}
          renderingEngine={rendering_engine}
          elementRef={elementRef}
          viewportReady={viewportReady}
        />
      )}

      {/* Interactive Bounding Box Overlay */}
      {searchParams.get("preview") !== "true" && (
        <BoundingBoxOverlay
          viewportIdx={viewport_idx}
          renderingEngine={rendering_engine}
          elementRef={elementRef}
          currentImageIndex={currentImageIndex}
          viewportReady={viewportReady}
        />
      )}

      {/* Slice Indicator */}
      {viewport_data && Array.isArray(viewport_data.s) && viewport_data.s.length > 1 && searchParams.get("preview") !== "true" && (() => {
        try { return window.self === window.top; } catch (e) { return false; }
      })() && (
          <div style={{
            position: 'absolute',
            bottom: 64,
            left: 14,
            zIndex: 30,
            background: 'rgba(2, 6, 23, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: 'rgba(255, 255, 255, 0.9)',
            padding: '4px 10px',
            borderRadius: 9999,
            fontSize: 12,
            fontWeight: 500,
            backdropFilter: 'blur(6px)',
            fontFamily: 'Inter, system-ui, sans-serif',
            pointerEvents: 'none',
            letterSpacing: '0.01em',
          }}>
            Slice <span style={{ color: 'white', fontWeight: 600 }}>{currentImageIndex + 1}</span> / {viewport_data.s.length}
          </div>
        )}
    </div>
  );
}