import React, { useEffect, useRef, useState } from "react";
import API_BASE_URL from "../../services/api";
import "./Shoe360Viewer.css";

const PX_PER_FRAME = 8;

const Shoe360Viewer = ({ productId, poster, hasGlb = false, frames = [] }) => {
  const [interacted, setInteracted] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [useFallback, setUseFallback] = useState(!hasGlb || !productId);
  const modelViewerRef = useRef(null);

  // Fallback drag-only turntable state (used only if GLB is unavailable/fails)
  const [index, setIndex] = useState(0);
  const dragState = useRef(null);
  const frameCount = frames.length;

  useEffect(() => {
    setUseFallback(!hasGlb || !productId);
    setModelLoaded(false);
    setLoadProgress(0);
    setInteracted(false);
    setIndex(0);
  }, [productId, hasGlb]);

  useEffect(() => {
    if (!useFallback || !frameCount) return;
    frames.forEach((src) => { const img = new Image(); img.src = src; });
  }, [useFallback, frames, frameCount]);

  useEffect(() => {
    const el = modelViewerRef.current;
    if (!el || useFallback) return;

    const onProgress = (e) => {
      const pct = Math.round((e.detail?.totalProgress || 0) * 100);
      setLoadProgress(pct);
    };
    const onLoad = () => {
      setModelLoaded(true);
      setLoadProgress(100);
    };
    const onError = () => {
      if (frameCount > 0) setUseFallback(true);
    };
    const onInteract = () => setInteracted(true);

    el.addEventListener("progress", onProgress);
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    el.addEventListener("pointerdown", onInteract);

    return () => {
      el.removeEventListener("progress", onProgress);
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
      el.removeEventListener("pointerdown", onInteract);
    };
  }, [useFallback, productId, frameCount]);

  // Fallback drag handlers (no slider)
  const handlePointerDown = (e) => {
    dragState.current = { startX: e.clientX, startIndex: index };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!interacted) setInteracted(true);
  };

  const handlePointerMove = (e) => {
    if (!dragState.current || !frameCount) return;
    const dx = e.clientX - dragState.current.startX;
    const delta = Math.round(dx / PX_PER_FRAME);
    let next = (dragState.current.startIndex - delta) % frameCount;
    if (next < 0) next += frameCount;
    setIndex(next);
  };

  const handlePointerUp = () => { dragState.current = null; };

  if (useFallback) {
    if (!frameCount) return null;
    return (
      <div
        className="shoe360-viewer"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <img src={frames[index]} alt="360° product view" className="shoe360-image" draggable={false} />

        {!interacted && (
          <div className="shoe360-hint">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 8l4 4-4 4M7 8l-4 4 4 4M3 12h18" />
            </svg>
            DRAG TO SPIN
          </div>
        )}
      </div>
    );
  }

  const glbSrc = `${API_BASE_URL}/model-glb/${encodeURIComponent(productId)}`;

  return (
    <div
      className="shoe360-viewer shoe360-viewer--3d"
      onMouseMove={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <model-viewer
        ref={modelViewerRef}
        class="shoe360-model"
        src={glbSrc}
        poster={poster || undefined}
        alt="Interactive 360° 3D product view"
        camera-controls
        touch-action="none"
        interaction-prompt="none"
        camera-orbit="0deg 78deg 105%"
        min-camera-orbit="auto 0deg auto"
        max-camera-orbit="auto 180deg auto"
        shadow-intensity="0.5"
        exposure="1"
        environment-image="neutral"
      />

      {!modelLoaded && (
        <div className="shoe360-loading">
          <div className="shoe360-spinner" />
          <span>
            {loadProgress > 0 && loadProgress < 100
              ? `LOADING 3D MODEL… ${loadProgress}%`
              : "LOADING 3D MODEL…"}
          </span>
        </div>
      )}

      {modelLoaded && !interacted && (
        <div className="shoe360-hint">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v20M2 12h20M17 7l5 5-5 5M7 7l-5 5 5 5" />
          </svg>
          DRAG ANYWHERE TO ROTATE 360°
        </div>
      )}
    </div>
  );
};

export default Shoe360Viewer;
