// DOM Elements
const canvas = document.getElementById('animation-canvas');
const ctx = canvas.getContext('2d');
const loader = document.getElementById('loader');
const loaderBar = document.getElementById('loader-bar');
const loaderText = document.getElementById('loader-text');
const scrollTrack = document.getElementById('hero-scroll-wrapper');

// Animation State
let frameUrls = [];
let totalFrames = 0;
const bitmappedFrames = []; // GPU-decoded ImageBitmap objects for 0ms blit latency
let loadedCount = 0;
let currentFrameIndex = 0;
let targetFrameIndex = 0;
let smoothedScrollY = 0;
let lastRenderedFrame = -1;
let isFirstFrameRendered = false;

// Initialize Frame Animation App
async function init() {
  try {
    const response = await fetch('/frames.json');
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    
    const fileList = await response.json();
    frameUrls = fileList.map((file) => `/frames/${file}`);
    totalFrames = frameUrls.length;

    if (totalFrames === 0) {
      console.error('No frames found in manifest');
      return;
    }

    // Set canvas resolution
    resizeCanvas();

    // Preload & GPU-decode images
    preloadAllFrames();
  } catch (err) {
    console.error('Failed to load frames manifest:', err);
  }
}

// Preload & decode images to GPU ImageBitmap for zero-lag rendering
async function preloadAllFrames() {
  const batchSize = 15;

  for (let i = 0; i < totalFrames; i += batchSize) {
    const chunk = frameUrls.slice(i, i + batchSize);

    await Promise.all(
      chunk.map((url, chunkIdx) => {
        const globalIdx = i + chunkIdx;
        return new Promise((resolve) => {
          const img = new Image();
          img.src = url;
          img.onload = async () => {
            try {
              // Pre-decode PNG into GPU texture memory
              const bitmap = await createImageBitmap(img);
              bitmappedFrames[globalIdx] = bitmap;
            } catch (e) {
              bitmappedFrames[globalIdx] = img;
            }
            loadedCount++;
            onFrameLoaded(globalIdx);
            resolve();
          };
          img.onerror = () => {
            console.warn(`Failed to load image at ${url}`);
            loadedCount++;
            onFrameLoaded(globalIdx);
            resolve();
          };
        });
      })
    );
  }

  onPreloadComplete();
}

function onFrameLoaded(index) {
  const percent = Math.min(100, Math.round((loadedCount / totalFrames) * 100));
  loaderBar.style.width = `${percent}%`;
  loaderText.textContent = `${percent}%`;

  // Draw the very first frame as soon as index 0 is decoded to GPU
  if (index === 0 && !isFirstFrameRendered) {
    isFirstFrameRendered = true;
    renderFrame(0);
  }
}

function onPreloadComplete() {
  setTimeout(() => {
    loader.classList.add('loaded');

    // Ensure frame 0 is rendered
    renderFrame(0);

    // Start 60fps physics render loop
    startRenderLoop();
  }, 150);
}

// Canvas Sizing with Retina / High DPI support
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;

  // Reset last rendered frame cache to force redraw on resize
  lastRenderedFrame = -1;
  renderFrame(currentFrameIndex);
}

// Render frame with aspect-ratio containment and integer cache check
function renderFrame(index) {
  const roundedIndex = Math.min(totalFrames - 1, Math.max(0, Math.round(index)));
  
  // Skip duplicate renders if frame index hasn't changed
  if (roundedIndex === lastRenderedFrame && isFirstFrameRendered) return;

  const frameImg = bitmappedFrames[roundedIndex];
  if (!frameImg) return;
  
  lastRenderedFrame = roundedIndex;

  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Aspect-ratio contain scaling
  const imgWidth = frameImg.width;
  const imgHeight = frameImg.height;
  const imgRatio = imgWidth / imgHeight;
  const canvasRatio = canvasWidth / canvasHeight;

  let drawWidth, drawHeight;

  if (canvasRatio > imgRatio) {
    drawHeight = canvasHeight;
    drawWidth = canvasHeight * imgRatio;
  } else {
    drawWidth = canvasWidth;
    drawHeight = canvasWidth / imgRatio;
  }

  const drawX = Math.round((canvasWidth - drawWidth) / 2);
  const drawY = Math.round((canvasHeight - drawHeight) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(frameImg, drawX, drawY, Math.round(drawWidth), Math.round(drawHeight));
}

// 60FPS Physics & Lerping Loop
function startRenderLoop() {
  smoothedScrollY = window.scrollY || 0;

  function tick() {
    const rawScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;

    // Smooth raw scroll input using momentum lerp
    smoothedScrollY += (rawScrollY - smoothedScrollY) * 0.05;

    const heroWrapper = document.getElementById('hero-scroll-wrapper');
    if (heroWrapper) {
      const wrapperTop = heroWrapper.offsetTop;
      const wrapperHeight = heroWrapper.offsetHeight;
      const maxWrapperScroll = wrapperHeight - window.innerHeight;
      
      let relativeScroll = smoothedScrollY - wrapperTop;
      const scrollFraction = Math.max(0, Math.min(1, relativeScroll / maxWrapperScroll));
      targetFrameIndex = scrollFraction * (totalFrames - 1);
    } else {
      const docHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );
      const maxScroll = docHeight - window.innerHeight;

      if (maxScroll > 0) {
        const scrollFraction = Math.max(0, Math.min(1, smoothedScrollY / maxScroll));
        targetFrameIndex = scrollFraction * (totalFrames - 1);
      }
    }

    // Smooth frame lerping
    const delta = targetFrameIndex - currentFrameIndex;

    if (Math.abs(delta) > 0.0001) {
      currentFrameIndex += delta * 0.06;
      renderFrame(currentFrameIndex);
    } else if (currentFrameIndex !== targetFrameIndex) {
      currentFrameIndex = targetFrameIndex;
      renderFrame(currentFrameIndex);
    }

    requestAnimationFrame(tick);
  }

  tick();
}

// Event Listeners
window.addEventListener('resize', resizeCanvas);

window.addEventListener('keydown', (e) => {
  const scrollStep = window.innerHeight * 0.5;
  if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
    window.scrollBy({ top: scrollStep, behavior: 'smooth' });
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    window.scrollBy({ top: -scrollStep, behavior: 'smooth' });
  }
});

// Kick off app
init();

// Scroll Reveal Observer
const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  });
}, {
  root: null,
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px'
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.reveal-up').forEach(el => revealObserver.observe(el));
});

// Sparkle Effect on Hover for interactive elements
const sparkleColors = ['#FF9E9E', '#A1C4FD', '#F6E683', '#D0A2F7', '#FFB7B2'];
let lastSparkleTime = 0;

function spawnSparkle(e) {
  const now = Date.now();
  if (now - lastSparkleTime < 40) return; // limit spawn rate
  lastSparkleTime = now;

  const sparkle = document.createElement('div');
  sparkle.className = 'sparkle';
  
  // Random position offset from cursor
  const offsetX = (Math.random() - 0.5) * 30;
  const offsetY = (Math.random() - 0.5) * 30;
  
  sparkle.style.left = `${e.clientX + offsetX}px`;
  sparkle.style.top = `${e.clientY + offsetY}px`;
  
  // Random color
  sparkle.style.color = sparkleColors[Math.floor(Math.random() * sparkleColors.length)];
  
  // Random size
  const size = 8 + Math.random() * 12;
  sparkle.style.width = `${size}px`;
  sparkle.style.height = `${size}px`;

  // Random duration
  sparkle.style.animationDuration = `${600 + Math.random() * 400}ms`;

  document.body.appendChild(sparkle);

  setTimeout(() => {
    sparkle.remove();
  }, 1000);
}

// Attach sparkle effect to the entire document so it trails the cursor everywhere
document.addEventListener('mousemove', spawnSparkle);

// Active Navigation Indicator Logic
const sections = document.querySelectorAll('section[id]');
const navItems = document.querySelectorAll('.nav-item');
const navIndicator = document.getElementById('nav-indicator');

function updateNavIndicator(activeItem) {
  if (!navIndicator || !activeItem) return;
  
  navIndicator.style.width = `${activeItem.offsetWidth}px`;
  navIndicator.style.transform = `translateX(${activeItem.offsetLeft}px)`;
  navIndicator.style.opacity = '1';
  
  navItems.forEach(item => {
    if (item === activeItem) {
      item.classList.add('text-primary');
      item.classList.remove('text-on-surface');
    } else {
      item.classList.remove('text-primary');
      item.classList.add('text-on-surface');
    }
  });
}

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.getAttribute('id');
      const activeLink = document.querySelector(`.nav-item[href="#${id}"]`);
      if (activeLink) {
        updateNavIndicator(activeLink);
      }
    }
  });
}, {
  rootMargin: '-20% 0px -60% 0px',
  threshold: 0
});

sections.forEach(section => {
  sectionObserver.observe(section);
});

window.addEventListener('resize', () => {
  const activeItem = document.querySelector('.nav-item.text-primary');
  if (activeItem) updateNavIndicator(activeItem);
});
