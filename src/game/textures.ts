import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Kaal doorgeschroefd bitumen with light December frost patches (matching TTC 2022 & 2026 PDF photos)
 */
export function createBitumenRoofTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    const v = 30 + ((i * 31) % 24);
    ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = '#1b1e24';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = '#333942';
    ctx.fillRect(0, y + 4, 512, 2);

    for (let x = 16; x < 512; x += 32) {
      ctx.fillStyle = '#525b68';
      ctx.beginPath();
      ctx.arc(x, y + 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 28; i++) {
    const fx = ((i * 137) % 440) + 36;
    const fy = ((i * 223) % 440) + 36;
    const rad = 18 + ((i * 19) % 34);
    const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, rad);
    grad.addColorStop(0, 'rgba(220, 232, 245, 0.28)');
    grad.addColorStop(1, 'rgba(220, 232, 245, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx, fy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2.5);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Lucellestraat warm yellow-ochre Amsterdam brick facade texture + masonry bump map
 */
export function createAmsterdamBrickTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#cfc4ae'; // authentic recessed lime mortar
  ctx.fillRect(0, 0, 512, 512);

  const brickH = 20;
  const gap = 3;
  const palette = ['#cbb07e', '#bfa16f', '#d5ba89', '#b59766', '#c5a875', '#d1b583'];

  const totalRows = Math.ceil(512 / brickH);
  for (let row = 0; row < totalRows; row++) {
    // Flemish/kruisverband alternating stretcher & header courses
    const isHeaderRow = row % 3 === 1;
    const brickW = isHeaderRow ? 42 : 64;
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    for (let col = -1; col < Math.ceil(512 / brickW) + 1; col++) {
      const idx = Math.abs((row * 7 + col * 13) % palette.length);
      const bx = col * brickW + offset + gap * 0.5;
      const by = row * brickH + gap * 0.5;
      const bw = brickW - gap;
      const bh = brickH - gap;

      ctx.fillStyle = palette[idx];
      ctx.fillRect(bx, by, bw, bh);

      // Subtle brick top highlight & weathered lower edge
      ctx.fillStyle = 'rgba(255, 248, 232, 0.14)';
      ctx.fillRect(bx, by, bw, 2);
      ctx.fillStyle = 'rgba(78, 58, 34, 0.12)';
      ctx.fillRect(bx, by + bh - 2, bw, 2);
    }
  }

  // Subtle kiln-dust & rainwater patina streaks
  for (let i = 0; i < 1800; i++) {
    const gx = (i * 97) % 512;
    const gy = (i * 151) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 50, 32, 0.08)' : 'rgba(255, 247, 230, 0.07)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 2.5);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBrickBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#404040'; // mortar recessed
  ctx.fillRect(0, 0, 512, 512);

  const brickH = 20;
  const gap = 3;
  const totalRows = Math.ceil(512 / brickH);
  for (let row = 0; row < totalRows; row++) {
    const isHeaderRow = row % 3 === 1;
    const brickW = isHeaderRow ? 42 : 64;
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    for (let col = -1; col < Math.ceil(512 / brickW) + 1; col++) {
      const shade = 205 + ((row * 11 + col * 17) % 35);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(
        col * brickW + offset + gap * 0.5,
        row * brickH + gap * 0.5,
        brickW - gap,
        brickH - gap
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 2.5);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Dark glazed brown-charcoal souterrain pier brick texture (ground level base strip)
 */
export function createSouterrainBrickTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#4d443e';
  ctx.fillRect(0, 0, 256, 256);
  const palette = ['#352c27', '#3f342e', '#2b2420', '#483b34'];
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      ctx.fillStyle = palette[Math.abs((row * 5 + col * 9) % palette.length)];
      ctx.fillRect(col * 32 + offset + 1, row * 16 + 1, 30, 14);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Grey concrete 30x30 sidewalk paving slabs (stoeptegels) with realistic wear & bevels
 */
export function createPavingTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#75797f'; // sandy joint shadow
  ctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let row = 0; row < 512 / tile; row++) {
    for (let col = 0; col < 512 / tile; col++) {
      const shade = 148 + ((row * 11 + col * 17) % 18);
      const warm = ((row * 5 + col * 3) % 7) - 3;
      const x = col * tile + 2;
      const y = row * tile + 2;
      const s = tile - 4;
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + warm - 1}, ${shade - 3})`;
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x, y, s, 2);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const gx = (i * 83) % 512;
    const gy = (i * 173) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(40, 44, 48, 0.08)' : 'rgba(230, 232, 235, 0.06)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPavingBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, 512, 512);
  const tile = 64;
  for (let row = 0; row < 512 / tile; row++) {
    for (let col = 0; col < 512 / tile; col++) {
      const v = 205 + ((row * 7 + col * 13) % 24);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(col * tile + 2, row * tile + 2, tile - 4, tile - 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Red-brown Amsterdam klinker roadway texture with tire wear tracks and stone variation
 */
export function createRoadKlinkerTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#40302c';
  ctx.fillRect(0, 0, 512, 512);

  const w = 32;
  const h = 16;
  const palette = ['#6f473e', '#623d36', '#7a4f46', '#593730', '#69423a', '#734a40'];
  for (let row = 0; row < 512 / h; row++) {
    const offset = row % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col < 512 / w + 1; col++) {
      ctx.fillStyle = palette[Math.abs((row * 13 + col * 7) % palette.length)];
      ctx.fillRect(col * w + offset + 1, row * h + 1, w - 2, h - 2);
    }
  }

  // Subtle dark rubber tire wear tracks along driving lane
  const trackGrad = ctx.createLinearGradient(0, 0, 0, 512);
  trackGrad.addColorStop(0, 'rgba(20, 16, 16, 0.14)');
  trackGrad.addColorStop(0.28, 'rgba(20, 16, 16, 0.24)');
  trackGrad.addColorStop(0.5, 'rgba(20, 16, 16, 0.05)');
  trackGrad.addColorStop(0.72, 'rgba(20, 16, 16, 0.24)');
  trackGrad.addColorStop(1, 'rgba(20, 16, 16, 0.12)');
  ctx.fillStyle = trackGrad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoadBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, 512, 512);
  const w = 32;
  const h = 16;
  for (let row = 0; row < 512 / h; row++) {
    const offset = row % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col < 512 / w + 1; col++) {
      const v = 190 + ((row * 9 + col * 5) % 40);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(col * w + offset + 1, row * h + 1, w - 2, h - 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Lived-in Amsterdam apartment window glass with subtle vitrage curtain folds & sky reflection
 */
export function createWindowGlassTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  // Shaded linen folds. Reflections now come from the scene's sky.
  for (let x = 0; x < canvas.width; x++) {
    const fold = Math.sin(x * Math.PI / 10 + Math.sin(x * 0.16));
    const value = Math.round(146 + fold * 36 + Math.sin(x * 0.49) * 10);
    ctx.fillStyle = `rgb(${value}, ${value - 5}, ${value - 12})`;
    ctx.fillRect(x, 0, 1, canvas.height);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, 'rgba(20, 17, 15, 0.65)');
  shade.addColorStop(0.35, 'rgba(30, 28, 22, 0)');
  shade.addColorStop(1, 'rgba(30, 26, 22, 0.31)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Organic foliage & hedge leaf texture for realistic trees & privet hedges
 */
export function createFoliageTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#3f6212';
  ctx.fillRect(0, 0, 256, 256);

  const leafShades = ['#365314', '#4d7c0f', '#65a30d', '#2f4912', '#5b8a18'];
  for (let i = 0; i < 650; i++) {
    const lx = (i * 67) % 256;
    const ly = (i * 113) % 256;
    const rx = 5 + (i % 6);
    const ry = 3 + ((i * 3) % 4);
    ctx.fillStyle = leafShades[i % leafShades.length];
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, (i * 0.6) % Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Elm / Linden tree bark texture
 */
export function createBarkTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.fillStyle = '#4f3f33';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 180; i++) {
    const x = (i * 19) % 128;
    const y = (i * 37) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#3b2e24' : '#615043';
    ctx.fillRect(x, y, 3, 28 + (i % 24));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * White painted street lettering on red-brown klinkers ("LUCELLESTRAAT", visible in Street View)
 */
export function createRoadMarkingTexture(text: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  ctx.fillText(text, 256, 64, 480);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic dark navy-blue enamel Amsterdam street nameplate
 */
export function createAmsterdamStreetSignTexture(street: string, district: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = '#0f2957';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(street, 256, 68, 450);
  ctx.font = '600 22px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(district, 256, 118, 450);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial contact shadow decal texture
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 15, 0.55)');
  grad.addColorStop(0.55, 'rgba(8, 10, 15, 0.22)');
  grad.addColorStop(1, 'rgba(8, 10, 15, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm, cinematic Amsterdam sky for the 3D scene background.
 */
export function createCinematicSkyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#133468');
  sky.addColorStop(0.28, '#3f76b8');
  sky.addColorStop(0.45, '#a8c6e0');
  sky.addColorStop(0.505, '#f2dcc0');
  sky.addColorStop(0.54, '#eab97e');
  sky.addColorStop(0.64, '#a66d4a');
  sky.addColorStop(1, '#3d2c28');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle horizon atmospheric scatter glow
  const horizonGlow = ctx.createRadialGradient(512, 260, 12, 512, 260, 380);
  horizonGlow.addColorStop(0, 'rgba(255, 240, 206, 0.36)');
  horizonGlow.addColorStop(0.45, 'rgba(255, 210, 148, 0.14)');
  horizonGlow.addColorStop(1, 'rgba(255, 210, 148, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 120, 1024, 220);

  // Soft wispy high-altitude clouds and warm lower cumulus puffs
  for (let i = 0; i < 28; i++) {
    const cx = (i * 197 + 80) % 1024;
    const isHigh = i % 3 === 0;
    const cy = isHigh ? 90 + ((i * 43) % 75) : 165 + ((i * 59) % 85);
    const rx = isHigh ? 95 + ((i * 31) % 130) : 64 + ((i * 37) % 110);
    const ry = isHigh ? 10 + ((i * 7) % 14) : 18 + ((i * 13) % 24);
    const cloud = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cloud.addColorStop(0, isHigh ? 'rgba(255, 250, 242, 0.24)' : 'rgba(255, 243, 224, 0.36)');
    cloud.addColorStop(0.55, 'rgba(255, 229, 202, 0.14)');
    cloud.addColorStop(1, 'rgba(255, 229, 202, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = cloud;
    ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

/**
 * Additive radial glow for the low sun sprite.
 */
export function createSunGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, 'rgba(255, 247, 224, 1)');
  glow.addColorStop(0.06, 'rgba(255, 236, 184, 0.92)');
  glow.addColorStop(0.22, 'rgba(255, 190, 112, 0.4)');
  glow.addColorStop(0.55, 'rgba(255, 160, 90, 0.11)');
  glow.addColorStop(1, 'rgba(255, 140, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp sign texture for the Lucellestraat 1-35 facade & ALV table banner
 */
export function createSignTexture(title: string, subtitle: string, bg = '#1e3a8a'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 348);

  const maxTextWidth = 910;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let titleSize = 62;
  ctx.font = `bold ${titleSize}px sans-serif`;
  while (titleSize > 28 && ctx.measureText(title).width > maxTextWidth) {
    titleSize -= 2;
    ctx.font = `bold ${titleSize}px sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 512, 148, maxTextWidth);

  let subSize = 40;
  ctx.font = `600 ${subSize}px monospace`;
  while (subSize > 20 && ctx.measureText(subtitle).width > maxTextWidth) {
    subSize -= 2;
    ctx.font = `600 ${subSize}px monospace`;
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(subtitle, 512, 248, maxTextWidth);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
