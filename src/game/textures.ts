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

  // Dark weathered bitumen base
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = ((i * 197) % 512);
    const v = 30 + ((i * 31) % 24);
    ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Horizontal bitumen roll seams ("doorgeschroefd")
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = '#1b1e24';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = '#333942';
    ctx.fillRect(0, y + 4, 512, 2);

    // Mechanical screw fastener dots along seams
    for (let x = 16; x < 512; x += 32) {
      ctx.fillStyle = '#525b68';
      ctx.beginPath();
      ctx.arc(x, y + 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Light frost patches (december morning rime like PDF photos)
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
 * Lucellestraat warm sandy-ochre brick facade texture with mortar courses (matches photo)
 */
export function createAmsterdamBrickTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#d4cab5'; // light beige-grey mortar
  ctx.fillRect(0, 0, 512, 512);

  const brickW = 64;
  const brickH = 22;
  const gap = 3;
  const palette = ['#c3a678', '#b7996b', '#cbb082', '#ae9063', '#bfa173'];

  for (let row = 0; row < 512 / brickH; row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < 512 / brickW + 1; col++) {
      const idx = Math.abs((row * 7 + col * 13) % palette.length);
      ctx.fillStyle = palette[idx];
      ctx.fillRect(
        col * brickW + offset + gap * 0.5,
        row * brickH + gap * 0.5,
        brickW - gap,
        brickH - gap
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 2.5);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Dark charcoal-brown souterrain pier brick texture (ground level base strip)
 */
export function createSouterrainBrickTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#524943';
  ctx.fillRect(0, 0, 256, 256);
  const palette = ['#38302b', '#413731', '#2f2824', '#493e37'];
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
 * Grey concrete 30x30 sidewalk paving slabs (stoeptegels)
 */
export function createPavingTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#8b8f94';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 64;
  for (let row = 0; row < 512 / tile; row++) {
    for (let col = 0; col < 512 / tile; col++) {
      const shade = 152 + ((row * 11 + col * 17) % 16);
      ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 3})`;
      ctx.fillRect(col * tile + 2, row * tile + 2, tile - 4, tile - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Red-brown Amsterdam klinker roadway texture with subtle stone variation
 */
export function createRoadKlinkerTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#473632';
  ctx.fillRect(0, 0, 512, 512);

  const w = 32;
  const h = 16;
  const palette = ['#6e463e', '#633e37', '#784c44', '#5b3932', '#6a433b'];
  for (let row = 0; row < 512 / h; row++) {
    const offset = row % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col < 512 / w + 1; col++) {
      ctx.fillStyle = palette[Math.abs((row * 13 + col * 7) % palette.length)];
      ctx.fillRect(col * w + offset + 1, row * h + 1, w - 2, h - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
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
  sky.addColorStop(0, '#163b75');
  sky.addColorStop(0.32, '#4c7fbd');
  sky.addColorStop(0.49, '#d9ccb6');
  sky.addColorStop(0.53, '#f3c98f');
  sky.addColorStop(0.62, '#b9744e');
  sky.addColorStop(1, '#4d3630');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft painterly cloud banks, mostly around the warm horizon.
  for (let i = 0; i < 18; i++) {
    const cx = (i * 197 + 80) % 1024;
    const cy = 130 + ((i * 61) % 140);
    const rx = 70 + ((i * 37) % 120);
    const ry = 18 + ((i * 13) % 26);
    const cloud = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cloud.addColorStop(0, 'rgba(255, 243, 224, 0.32)');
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

  // Auto-scale title font so long labels never clip at the edges
  let titleSize = 62;
  ctx.font = `bold ${titleSize}px sans-serif`;
  while (titleSize > 28 && ctx.measureText(title).width > maxTextWidth) {
    titleSize -= 2;
    ctx.font = `bold ${titleSize}px sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 512, 148, maxTextWidth);

  // Auto-scale subtitle font cleanly inside frame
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
