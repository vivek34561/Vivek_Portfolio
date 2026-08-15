const fs = require('fs');

let html = fs.readFileSync('stitch_screen.html', 'utf8');

// Add style.css
html = html.replace('<title>Studio | Portfolio</title>', '<title>Studio | Portfolio</title>\n<link rel="stylesheet" href="/style.css" />');

// Insert Loader
html = html.replace('</head>', `</head>\n<!-- Preloader Overlay -->\n<div id="loader" class="loader">\n  <div class="loader-content">\n    <div class="loader-spinner"></div>\n    <div class="loader-title">PRELOADING ANIMATION</div>\n    <div class="loader-bar-bg">\n      <div id="loader-bar" class="loader-bar"></div>\n    </div>\n    <div id="loader-text" class="loader-text">0%</div>\n  </div>\n</div>\n`);

// Update Nav to Fixed
html = html.replace('<nav class="sticky', '<nav class="fixed');

// Wrap Hero Section
html = html.replace(
  '<!-- Hero Section -->\n<section class="relative min-h-screen flex items-center pt-20 pb-section-gap overflow-hidden bg-[#1a1816]">',
  '<!-- HERO SCROLL WRAPPER -->\n<div id="hero-scroll-wrapper" class="relative w-full" style="height: 800vh; z-index: 10;">\n  <!-- Hero Section -->\n  <section class="sticky top-0 h-screen w-full flex items-center pt-20 overflow-hidden bg-[#1a1816]">'
);

// Replace Hero Background Image with Canvas
html = html.replace(
  '<div class="absolute inset-0 z-0">\n<img alt="Hero background portrait" class="w-full h-full object-cover object-top opacity-60 mix-blend-luminosity" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDw8RQ0_FnECNpa1GLwIeN1gmO6vvcMfALVoBZzJVX5Bgy296z95XVNwPCQ_J12219n2JmKYKgf91wSZaejSvcfz_V5RRSNSdRiDYvvCIeTxLUD81yNFPBl6ZL9Iqh4-sVwY0vUL3zHQBun_EtmKrXxbpsvCHgSf1i47Aqkad-xzqrei1Ur19m6NqT0Nq68ReGWEyFxj56iw5VpFrL6HrqvKJ1G8bddgvLgBhB6Y3COur4g3otMyUYipKNEFW2xJo2I"/>',
  '<div class="absolute inset-0 z-0 pointer-events-none">\n  <canvas id="animation-canvas" class="absolute inset-0 w-full h-full pointer-events-none"></canvas>'
);

// Ensure the hero content doesn't capture pointer events where it blocks scrolling
html = html.replace(
  '<div class="relative z-10 w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop grid grid-cols-1 md:grid-cols-12 gap-gutter mt-20 md:mt-0">',
  '<div class="relative z-10 w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop grid grid-cols-1 md:grid-cols-12 gap-gutter mt-20 md:mt-0 pointer-events-none">\n<!-- Pointer events auto applied to content so buttons still work -->\n'
);

html = html.replace(
  '<div class="md:col-span-10 md:col-start-2 text-center">',
  '<div class="md:col-span-10 md:col-start-2 text-center pointer-events-auto">'
);

// Close Hero Wrapper
html = html.replace(
  '</section>\n<!-- Work Section -->',
  '  </section>\n</div>\n<!-- Work Section -->'
);

// Add main.js script
html = html.replace(
  '</body>',
  '  <script type="module" src="/main.js"></script>\n</body>'
);

fs.writeFileSync('index.html', html);
console.log('Successfully updated index.html');
