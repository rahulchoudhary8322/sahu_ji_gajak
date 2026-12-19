import React, { useEffect, useRef, useState, useCallback } from 'react';
import '../styles/ScrollAnimation.css';

const DESKTOP_FRAMES = 120;
const MOBILE_FRAMES = 121;
const CONCURRENT_DOWNLOAD_LIMIT = 8;

const checkIsMobile = () => {
  if (typeof window === 'undefined') return false;
  // Mobile phones (< 768px width, or short phone landscape < 500px height).
  // Tablets (>= 768px width in portrait or landscape) and Desktops use the 120-frame animation.
  return window.innerWidth < 768 || (window.innerHeight < 500 && window.innerWidth < 950);
};

export default function ScrollAnimation({ heroConfig = null }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const scrollPromptRef = useRef(null);
  const progressBarFillRef = useRef(null);

  // Separate caches for desktop/tablet (120 frames, 1280x720) and mobile (121 frames, 720x1280)
  const desktopImagesRef = useRef(new Array(DESKTOP_FRAMES));
  const mobileImagesRef = useRef(new Array(MOBILE_FRAMES));
  const desktopStartedRef = useRef(new Array(DESKTOP_FRAMES).fill(false));
  const mobileStartedRef = useRef(new Array(MOBILE_FRAMES).fill(false));
  const onFrameLoadedCallbackRef = useRef({ mobile: null, desktop: null });

  const [isMobile, setIsMobile] = useState(checkIsMobile);
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  const targetFrameRef = useRef(0);
  const currentFrameRef = useRef(0);
  const scrollProgressRef = useRef(0);
  const animFrameIdRef = useRef(null);
  const lastRenderedIndexRef = useRef(-1);
  const hasRenderedInitialRef = useRef(false);

  const [loadProgress, setLoadProgress] = useState(0);
  const [allLoaded, setAllLoaded] = useState(false);

  // Helper to format frame filename, supporting optional admin frame overrides cleanly
  const getFrameSrc = useCallback((index, forMobile) => {
    const customMap = forMobile
      ? heroConfig?.mobile?.custom_frames
      : heroConfig?.desktop?.custom_frames;
    const customSrc = customMap?.[String(index + 1)];
    if (customSrc) {
      return customSrc;
    }
    const frameNum = String(index + 1).padStart(3, '0');
    if (forMobile) {
      return `/mobile-frames/frames/ezgif-frame-${frameNum}.jpg`;
    }
    return `/hero-frames/ezgif-frame-${frameNum}.jpg`;
  }, [heroConfig]);

  // Render a specific frame on the canvas
  const renderFrame = useCallback((frameIndex) => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvasWidth = canvas.clientWidth || window.innerWidth;
    const canvasHeight = canvas.clientHeight || window.innerHeight;

    const actualWidth = Math.round(canvasWidth * dpr);
    const actualHeight = Math.round(canvasHeight * dpr);

    if (canvas.width !== actualWidth || canvas.height !== actualHeight) {
      canvas.width = actualWidth;
      canvas.height = actualHeight;
    }

    const mobileMode = checkIsMobile();
    const activeImages = (mobileMode ? mobileImagesRef : desktopImagesRef).current;
    const total = mobileMode ? MOBILE_FRAMES : DESKTOP_FRAMES;
    const clampedIndex = Math.min(total - 1, Math.max(0, frameIndex));

    // Retrieve target image or nearest loaded fallback to avoid black/blank frames
    let img = activeImages[clampedIndex];
    if (!img || !img.complete || img.naturalWidth === 0) {
      for (let i = clampedIndex - 1; i >= 0; i--) {
        if (activeImages[i]?.complete && activeImages[i].naturalWidth > 0) {
          img = activeImages[i];
          break;
        }
      }
      if (!img) {
        for (let i = clampedIndex + 1; i < total; i++) {
          if (activeImages[i]?.complete && activeImages[i].naturalWidth > 0) {
            img = activeImages[i];
            break;
          }
        }
      }
    }

    if (!img || !img.complete || img.naturalWidth === 0) {
      return false;
    }

    if (mobileMode) {
      // =========================================================================
      // 1. MOBILE PHONE: NATIVE 720x1280 PORTRAIT FRAMES
      // =========================================================================
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const frameW = img.naturalWidth || 720;
      const frameH = img.naturalHeight || 1280;
      const scale = Math.max(actualWidth / frameW, actualHeight / frameH);
      const drawW = frameW * scale;
      const drawH = frameH * scale;
      const drawX = (actualWidth - drawW) / 2;
      const drawY = (actualHeight - drawH) / 2;

      ctx.drawImage(
        img,
        Math.round(drawX),
        Math.round(drawY),
        Math.round(drawW),
        Math.round(drawH)
      );

      lastRenderedIndexRef.current = clampedIndex;
      hasRenderedInitialRef.current = true;
      return true;
    }

    // =========================================================================
    // 2. LAPTOP / DESKTOP & TABLET: 120-FRAME 1280x720 (16:9) ANIMATION
    //    Full-width responsive rendering with high-quality smoothing and
    //    zero unwanted side gaps.
    // =========================================================================
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const frameW = img.naturalWidth || 1280;
    const frameH = img.naturalHeight || 720;
    const canvasAspect = actualWidth / Math.max(1, actualHeight);

    if (canvasAspect >= 1.25) {
      // Landscape Desktop, Laptop, Large Screen & Landscape Tablet:
      // Full-bleed cover scaling removes left/right/top/bottom gaps while preserving aspect ratio.
      // When wider than 16:9, bias vertical crop slightly toward top (behind fixed navbar)
      // so all 8 product tins along the bottom remain clearly visible.
      const scale = Math.max(actualWidth / frameW, actualHeight / frameH);
      const drawW = frameW * scale;
      const drawH = frameH * scale;
      const drawX = (actualWidth - drawW) / 2;
      const drawY = drawH > actualHeight
        ? (actualHeight - drawH) * 0.68
        : (actualHeight - drawH) / 2;

      ctx.drawImage(
        img,
        Math.round(drawX),
        Math.round(drawY),
        Math.round(drawW),
        Math.round(drawH)
      );
    } else {
      // Portrait / Tall Tablet (< 1.25 aspect ratio):
      // Fill full viewport with blurred ambient frame backdrop (no black bars),
      // then render the sharp 16:9 composition at 100% width without cropping elephants or tins.
      const bgScale = Math.max(actualWidth / frameW, actualHeight / frameH);
      const bgW = frameW * bgScale;
      const bgH = frameH * bgScale;
      const bgX = (actualWidth - bgW) / 2;
      const bgY = (actualHeight - bgH) / 2;

      ctx.save();
      ctx.filter = 'blur(24px) brightness(0.42)';
      ctx.drawImage(img, Math.round(bgX), Math.round(bgY), Math.round(bgW), Math.round(bgH));
      ctx.restore();

      const overlayGrad = ctx.createLinearGradient(0, 0, 0, actualHeight);
      overlayGrad.addColorStop(0, 'rgba(18, 2, 2, 0.55)');
      overlayGrad.addColorStop(0.5, 'rgba(18, 2, 2, 0.15)');
      overlayGrad.addColorStop(1, 'rgba(18, 2, 2, 0.65)');
      ctx.fillStyle = overlayGrad;
      ctx.fillRect(0, 0, actualWidth, actualHeight);

      const fgScale = actualWidth / frameW;
      const fgW = actualWidth;
      const fgH = frameH * fgScale;
      const fgY = (actualHeight - fgH) / 2;

      ctx.drawImage(img, 0, Math.round(fgY), Math.round(fgW), Math.round(fgH));
    }

    lastRenderedIndexRef.current = clampedIndex;
    hasRenderedInitialRef.current = true;
    return true;
  }, []);

  // Intelligent preloading sequence with priority window around active scroll position
  useEffect(() => {
    let isCancelled = false;
    let loadedCount = 0;
    let lastReportedPercent = 0;
    const activeIsMobile = isMobile;
    const modeKey = activeIsMobile ? 'mobile' : 'desktop';
    const totalFrames = activeIsMobile ? MOBILE_FRAMES : DESKTOP_FRAMES;
    const activeImages = (activeIsMobile ? mobileImagesRef : desktopImagesRef).current;
    const startedFlags = (activeIsMobile ? mobileStartedRef : desktopStartedRef).current;
    const completedFlags = new Array(totalFrames).fill(false);

    lastRenderedIndexRef.current = -1;
    hasRenderedInitialRef.current = false;

    // Reset startedFlags cleanly based on genuinely loaded frames so StrictMode remounts never leak uncounted frames
    let alreadyCached = 0;
    for (let i = 0; i < totalFrames; i++) {
      const isDone = Boolean(activeImages[i]?.complete && activeImages[i].naturalWidth > 0);
      startedFlags[i] = isDone;
      completedFlags[i] = isDone;
      if (isDone) {
        alreadyCached++;
      }
    }
    loadedCount = alreadyCached;

    if (alreadyCached >= totalFrames) {
      setLoadProgress(100);
      setAllLoaded(true);
      renderFrame(Math.round(currentFrameRef.current));
      return () => {
        isCancelled = true;
      };
    }

    setLoadProgress(Math.round((loadedCount / totalFrames) * 100));
    setAllLoaded(false);

    let activeWorkers = 0;
    let seqCursor = 1;

    const recordFrameLoaded = (indexToLoad, img) => {
      if (isCancelled || completedFlags[indexToLoad]) return;
      completedFlags[indexToLoad] = true;
      activeImages[indexToLoad] = img;
      loadedCount++;

      const percent = Math.min(100, Math.round((loadedCount / totalFrames) * 100));
      if (percent >= lastReportedPercent + 3 || loadedCount >= totalFrames) {
        lastReportedPercent = percent;
        setLoadProgress(percent);
      }

      if (!hasRenderedInitialRef.current || Math.round(currentFrameRef.current) === indexToLoad) {
        renderFrame(Math.round(currentFrameRef.current));
      }

      if (loadedCount >= totalFrames) {
        setLoadProgress(100);
        setAllLoaded(true);
      }
    };

    onFrameLoadedCallbackRef.current[modeKey] = recordFrameLoaded;

    const pickNextIndex = () => {
      // 1. Prioritize frames in a sliding window ahead/behind current scroll target
      const target = Math.min(totalFrames - 1, Math.max(0, targetFrameRef.current));
      for (let offset = 0; offset <= 14; offset++) {
        const ahead = target + offset;
        if (ahead < totalFrames && !startedFlags[ahead]) return ahead;
        if (offset > 0 && offset <= 4) {
          const behind = target - offset;
          if (behind >= 0 && !startedFlags[behind]) return behind;
        }
      }

      // 2. Otherwise pick next unstarted sequential frame
      while (seqCursor < totalFrames && startedFlags[seqCursor]) {
        seqCursor++;
      }
      if (seqCursor < totalFrames) {
        return seqCursor++;
      }
      return -1;
    };

    const loadNext = () => {
      if (isCancelled) return;

      while (activeWorkers < CONCURRENT_DOWNLOAD_LIMIT) {
        const indexToLoad = pickNextIndex();
        if (indexToLoad === -1) break;

        startedFlags[indexToLoad] = true;
        activeWorkers++;

        const img = new Image();
        const finishWorker = () => {
          activeImages[indexToLoad] = img;
          if (isCancelled) return;
          activeWorkers--;
          recordFrameLoaded(indexToLoad, img);
          if (loadedCount < totalFrames) {
            loadNext();
          }
        };

        img.onload = finishWorker;
        img.onerror = () => {
          console.warn(`Frame ${indexToLoad + 1} (${activeIsMobile ? 'mobile' : 'desktop'}) failed to load, continuing`);
          finishWorker();
        };
        img.src = getFrameSrc(indexToLoad, activeIsMobile);

        if (img.complete && img.naturalWidth > 0) {
          finishWorker();
        }
      }
    };

    // Immediately load Frame 001 first for instant initial render on load/refresh
    if (!startedFlags[0]) {
      startedFlags[0] = true;
      activeWorkers++;
      const firstImg = new Image();
      if ('fetchPriority' in firstImg) {
        firstImg.fetchPriority = 'high';
      }
      const finishFirst = () => {
        activeImages[0] = firstImg;
        if (isCancelled) return;
        activeWorkers--;
        recordFrameLoaded(0, firstImg);
        renderFrame(Math.round(currentFrameRef.current));
        loadNext();
      };
      firstImg.onload = finishFirst;
      firstImg.onerror = () => {
        console.error(`Failed to load initial frame 001 (${activeIsMobile ? 'mobile' : 'desktop'})`);
        finishFirst();
      };
      firstImg.src = getFrameSrc(0, activeIsMobile);
      if (firstImg.complete && firstImg.naturalWidth > 0) {
        finishFirst();
      }
    } else {
      renderFrame(Math.round(currentFrameRef.current));
      loadNext();
    }

    return () => {
      isCancelled = true;
      onFrameLoadedCallbackRef.current[modeKey] = null;
    };
  }, [isMobile, getFrameSrc, renderFrame]);

  // Priority loader for frames near active scroll position during rapid scrolling
  const prioritizeFrame = useCallback((index, forMobile) => {
    const total = forMobile ? MOBILE_FRAMES : DESKTOP_FRAMES;
    if (index < 0 || index >= total) return;
    const startedFlags = (forMobile ? mobileStartedRef : desktopStartedRef).current;
    if (startedFlags[index]) return;

    const activeImages = (forMobile ? mobileImagesRef : desktopImagesRef).current;
    const modeKey = forMobile ? 'mobile' : 'desktop';
    startedFlags[index] = true;

    const img = new Image();
    const onPriorityDone = () => {
      activeImages[index] = img;
      const cb = onFrameLoadedCallbackRef.current[modeKey];
      if (cb) {
        cb(index, img);
      } else if (Math.round(currentFrameRef.current) === index && isMobileRef.current === forMobile) {
        renderFrame(index);
      }
    };
    img.onload = onPriorityDone;
    img.onerror = onPriorityDone;
    img.src = getFrameSrc(index, forMobile);
  }, [getFrameSrc, renderFrame]);

  // Handle scroll position & compute target frame without triggering React re-renders
  useEffect(() => {
    const handleScroll = () => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const totalScrollable = rect.height - window.innerHeight;
      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      const progress = Math.min(1, Math.max(0, scrolled / totalScrollable));
      scrollProgressRef.current = progress;

      const mobileNow = isMobileRef.current;
      const total = mobileNow ? MOBILE_FRAMES : DESKTOP_FRAMES;
      const targetIndex = Math.min(total - 1, Math.max(0, Math.round(progress * (total - 1))));

      targetFrameRef.current = targetIndex;

      if (progressBarFillRef.current) {
        progressBarFillRef.current.style.width = `${Math.round(progress * 100)}%`;
      }
      if (scrollPromptRef.current) {
        scrollPromptRef.current.classList.toggle('faded', progress > 0.08);
      }

      // Eagerly prioritize frames surrounding current scroll target
      for (let offset = -3; offset <= 8; offset++) {
        prioritizeFrame(targetIndex + offset, mobileNow);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMobile, prioritizeFrame]);

  // Animation render loop with smooth interpolation
  useEffect(() => {
    let running = true;

    const tick = () => {
      if (!running) return;

      const target = targetFrameRef.current;
      const current = currentFrameRef.current;
      const diff = target - current;
      const total = isMobileRef.current ? MOBILE_FRAMES : DESKTOP_FRAMES;

      if (Math.abs(diff) > 0.04) {
        currentFrameRef.current += diff * 0.25;
        const roundedIndex = Math.min(total - 1, Math.max(0, Math.round(currentFrameRef.current)));
        if (roundedIndex !== lastRenderedIndexRef.current) {
          renderFrame(roundedIndex);
        }
      } else if (current !== target) {
        currentFrameRef.current = target;
        if (target !== lastRenderedIndexRef.current) {
          renderFrame(target);
        }
      } else if (!hasRenderedInitialRef.current) {
        renderFrame(0);
      }

      animFrameIdRef.current = requestAnimationFrame(tick);
    };

    animFrameIdRef.current = requestAnimationFrame(tick);

    return () => {
      running = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [renderFrame]);

  // Window resize handler (handles device rotation and mobile/tablet/desktop switches)
  useEffect(() => {
    const handleResize = () => {
      const mobileNow = checkIsMobile();
      const total = mobileNow ? MOBILE_FRAMES : DESKTOP_FRAMES;
      if (mobileNow !== isMobileRef.current) {
        isMobileRef.current = mobileNow;
        const syncedIndex = Math.min(total - 1, Math.max(0, Math.round(scrollProgressRef.current * (total - 1))));
        targetFrameRef.current = syncedIndex;
        currentFrameRef.current = syncedIndex;
        lastRenderedIndexRef.current = -1;
        setIsMobile(mobileNow);
      }
      const index = Math.min(total - 1, Math.max(0, Math.round(currentFrameRef.current)));
      renderFrame(index);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderFrame]);

  if (heroConfig?.enabled === false) {
    return null;
  }

  const promptLabel = (isMobile
    ? heroConfig?.mobile?.scroll_prompt_text
    : heroConfig?.desktop?.scroll_prompt_text) || 'Scroll Down to Enter the Royal Darbar';

  return (
    <section className="hero-scroll-container" ref={containerRef} id="home">
      <div className="canvas-sticky-viewport">
        {/* Main Canvas rendering sequential video frames */}
        <canvas ref={canvasRef} className="hero-animation-canvas" />

        {/* Subtle Ambient Palace Vignette */}
        <div className="royal-vignette-overlay" aria-hidden="true" />

        {/* Preloading HUD / Progress Bar */}
        {!allLoaded && (
          <div className="royal-loader-hud" role="status" aria-label="Loading royal darbar sequence">
            <div className="loader-inner-badge">
              <div className="loader-crown-icon">
                <svg viewBox="0 0 40 24" fill="none">
                  <path d="M4 20 L8 8 L15 14 L20 4 L25 14 L32 8 L36 20 Z" fill="#F5C65B" stroke="#FFE49E" strokeWidth="1" />
                  <circle cx="20" cy="3" r="2" fill="#FFE49E" />
                  <circle cx="8" cy="7" r="1.5" fill="#E53935" />
                  <circle cx="32" cy="7" r="1.5" fill="#E53935" />
                </svg>
              </div>
              <div className="loader-label">Preparing Imperial Darbar</div>
              <div className="loader-bar-track">
                <div className="loader-bar-fill" style={{ width: `${loadProgress}%` }} />
              </div>
              <div className="loader-stats">{loadProgress}% Sequence Ready</div>
            </div>
          </div>
        )}

        {/* Initial Scroll Prompt (Visible on first arrival) */}
        <div className="scroll-prompt-wrapper" ref={scrollPromptRef}>
          <div className="scroll-prompt-pill">
            <span className="scroll-sparkle">✦</span>
            <span className="scroll-prompt-text">{promptLabel}</span>
            <span className="scroll-sparkle">✦</span>
          </div>
          <div className="scroll-chevron-bounce">
            <svg viewBox="0 0 24 24" fill="none" className="chevron-svg">
              <path d="M7 10L12 15L17 10" stroke="#F5C65B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        {/* Scroll Progress Indicator Bar at Bottom Viewport */}
        <div className="scroll-progress-line-track">
          <div
            className="scroll-progress-line-fill"
            ref={progressBarFillRef}
            style={{ width: '0%' }}
          />
        </div>
      </div>
    </section>
  );
}
