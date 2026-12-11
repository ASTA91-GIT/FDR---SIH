import React, { useEffect, useRef } from 'react';

interface Hero3DRevealProps {
  isDark: boolean;
  heroRef: React.RefObject<HTMLElement>;
}

type Vec3 = [number, number, number];
type Pt2 = { x: number; y: number; z: number };

function rotate3D([x, y, z]: Vec3, ax: number, ay: number, az = 0): Vec3 {
  const cy = Math.cos(ax);
  const sy = Math.sin(ax);
  const y1 = y * cy - z * sy;
  const z1 = y * sy + z * cy;

  const cx = Math.cos(ay);
  const sx = Math.sin(ay);
  const x2 = x * cx + z1 * sx;
  const z2 = -x * sx + z1 * cx;

  if (az === 0) return [x2, y1, z2];
  const cz = Math.cos(az);
  const sz = Math.sin(az);
  return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2];
}

function project3D([x, y, z]: Vec3, cx: number, cy: number, scale: number, camDist = 5.6): Pt2 {
  const factor = camDist / Math.max(camDist - z, 1.0);
  return {
    x: cx + x * scale * factor,
    y: cy + y * scale * factor,
    z,
  };
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  d0: Pt2,
  d1: Pt2,
  d2: Pt2,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number
) {
  const denom = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  if (Math.abs(denom) < 1e-4) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d2.x, d2.y);
  ctx.closePath();
  ctx.clip();

  const a = (d0.x * (v1 - v2) + d1.x * (v2 - v0) + d2.x * (v0 - v1)) / denom;
  const b = (d0.y * (v1 - v2) + d1.y * (v2 - v0) + d2.y * (v0 - v1)) / denom;
  const c = (d0.x * (u2 - u1) + d1.x * (u0 - u2) + d2.x * (u1 - u0)) / denom;
  const d = (d0.y * (u2 - u1) + d1.y * (u0 - u2) + d2.y * (u1 - u0)) / denom;
  const e =
    (d0.x * (u1 * v2 - u2 * v1) + d1.x * (u2 * v0 - u0 * v2) + d2.x * (u0 * v1 - u1 * v0)) /
    denom;
  const f =
    (d0.y * (u1 * v2 - u2 * v1) + d1.y * (u2 * v0 - u0 * v2) + d2.y * (u0 * v1 - u1 * v0)) /
    denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/** Curved 3D Bond Ribbon Texture (arches across the custody vault cylinder) */
function createCurvedBondRibbonTexture(dark: boolean): HTMLCanvasElement {
  const tex = document.createElement('canvas');
  tex.width = 720;
  tex.height = 170;
  const c = tex.getContext('2d')!;

  const grad = c.createLinearGradient(0, 0, tex.width, 0);
  grad.addColorStop(0, dark ? '#260058' : '#330072');
  grad.addColorStop(0.5, dark ? '#3E147C' : '#4F0077');
  grad.addColorStop(1, dark ? '#260058' : '#330072');
  c.fillStyle = grad;
  c.fillRect(0, 0, tex.width, tex.height);

  // Security guilloché filigree along ribbon
  c.strokeStyle = 'rgba(243, 179, 62, 0.22)';
  c.lineWidth = 1.2;
  for (let y = 18; y < tex.height - 14; y += 18) {
    c.beginPath();
    for (let x = 0; x <= tex.width; x += 10) {
      const wy = y + Math.sin(x * 0.045 + y) * 5;
      if (x === 0) c.moveTo(x, wy);
      else c.lineTo(x, wy);
    }
    c.stroke();
  }

  // Gold top & bottom security trim bands
  c.fillStyle = '#F3B33E';
  c.fillRect(0, 0, tex.width, 6);
  c.fillRect(0, tex.height - 6, tex.width, 6);

  // Embossed bond typography along ribbon
  c.fillStyle = '#F3B33E';
  c.font = '700 12px "Source Code Pro", monospace';
  c.fillText('CUSTODY BOND / SBI/FDR/2026/084921', 26, 44);

  c.fillStyle = '#FFFFFF';
  c.font = '700 28px "Source Code Pro", monospace';
  c.fillText('₹ 35,00,000.00  |  AICTE LIEN', 26, 94);

  c.fillStyle = '#EBDCFF';
  c.font = '600 13px "Source Code Pro", monospace';
  c.fillText('LOCK-IN: 12/08/2026  →  MATURITY: 12/08/2028  |  7.15% P.A.', 26, 134);

  return tex;
}

/** Draw a 3D extruded mechanical prism/cylinder with faceted side wall lighting */
function drawExtrudedPolygon3D(
  ctx: CanvasRenderingContext2D,
  pts2DLocal: Array<[number, number]>,
  zFront: number,
  zBack: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  cx: number,
  cy: number,
  scale: number,
  frontFill: string,
  sideBaseRGB: [number, number, number],
  strokeCol: string,
  drawFrontFace = true
) {
  const front3D = pts2DLocal.map(([x, y]) => rotate3D([x, y, zFront], rotX, rotY, rotZ));
  const back3D = pts2DLocal.map(([x, y]) => rotate3D([x, y, zBack], rotX, rotY, rotZ));
  const frontP = front3D.map((v) => project3D(v, cx, cy, scale));
  const backP = back3D.map((v) => project3D(v, cx, cy, scale));

  // Build side quads and depth-sort
  const quads = pts2DLocal.map((_, i) => {
    const next = (i + 1) % pts2DLocal.length;
    const avgZ = (front3D[i][2] + front3D[next][2] + back3D[next][2] + back3D[i][2]) * 0.25;
    const dx = front3D[next][0] - front3D[i][0];
    const dy = front3D[next][1] - front3D[i][1];
    const len = Math.hypot(dx, dy) || 1;
    const light = Math.max(0.25, Math.min(1, 0.55 + (-dy / len) * 0.35 + (dx / len) * 0.25));
    return { i, next, avgZ, light };
  }).sort((a, b) => a.avgZ - b.avgZ);

  quads.forEach(({ i, next, light }) => {
    const r = Math.round(sideBaseRGB[0] * light);
    const g = Math.round(sideBaseRGB[1] * light);
    const b = Math.round(sideBaseRGB[2] * light);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(frontP[i].x, frontP[i].y);
    ctx.lineTo(frontP[next].x, frontP[next].y);
    ctx.lineTo(backP[next].x, backP[next].y);
    ctx.lineTo(backP[i].x, backP[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  if (drawFrontFace) {
    ctx.fillStyle = frontFill;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    frontP.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return frontP;
}

export const Hero3DReveal: React.FC<Hero3DRevealProps> = ({ isDark, heroRef }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const heroEl = heroRef.current;
    const canvas = canvasRef.current;
    if (!heroEl || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sceneCanvas = document.createElement('canvas');
    const sceneCtx = sceneCanvas.getContext('2d');
    if (!sceneCtx) return;

    const ribbonTex = createCurvedBondRibbonTexture(isDark);

    let width = Math.max(heroEl.clientWidth, 320);
    let height = Math.max(heroEl.clientHeight, 320);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(heroEl.clientWidth, 320);
      height = Math.max(heroEl.clientHeight, 320);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      sceneCanvas.width = Math.floor(width * dpr);
      sceneCanvas.height = Math.floor(height * dpr);
    };
    resize();

    let targetX = width * 0.72;
    let targetY = height * 0.48;
    let mainX = targetX;
    let mainY = targetY;
    let t1X = targetX;
    let t1Y = targetY;
    let t2X = targetX;
    let t2Y = targetY;
    let t3X = targetX;
    let t3Y = targetY;
    let targetRadius = 0;
    let currentRadius = 0;
    let isInside = false;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = heroEl.getBoundingClientRect();
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;
      if (inside) {
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        if (!isInside && currentRadius < 2) {
          mainX = t1X = t2X = t3X = px;
          mainY = t1Y = t2Y = t3Y = py;
        }
        targetX = px;
        targetY = py;
        isInside = true;
        targetRadius = 248;
      } else if (isInside) {
        isInside = false;
        targetRadius = 0;
      }
    };

    const onMouseMove = (e: MouseEvent) => updatePointer(e.clientX, e.clientY);
    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);

    window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    window.addEventListener('resize', resize);

    let rafId = 0;
    const startTime = performance.now();

    // Precompute 24-tooth fluted vault tumbler polygon & 16-point scalloped wax/brass seal
    const tumblerPts: Array<[number, number]> = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      const flute = i % 2 === 0 ? 1.0 : 0.94;
      return [Math.cos(a) * 1.16 * flute, Math.sin(a) * 1.16 * flute];
    });

    const housingPts: Array<[number, number]> = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      return [Math.cos(a) * 1.42, Math.sin(a) * 1.42];
    });

    const sealPts: Array<[number, number]> = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.34 : 0.295;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });

    const drawTreasuryVaultArtifact = (elapsed: number, nx: number, ny: number) => {
      sceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sceneCtx.clearRect(0, 0, width, height);

      // 1. Blueprint surface inside aperture
      const bgGrad = sceneCtx.createRadialGradient(
        mainX,
        mainY,
        24,
        mainX,
        mainY,
        Math.max(width * 0.55, 420)
      );
      if (isDark) {
        bgGrad.addColorStop(0, 'rgba(51, 0, 114, 0.96)');
        bgGrad.addColorStop(0.55, 'rgba(27, 22, 38, 0.96)');
        bgGrad.addColorStop(1, 'rgba(18, 14, 26, 0.98)');
      } else {
        bgGrad.addColorStop(0, 'rgba(235, 220, 255, 0.96)');
        bgGrad.addColorStop(0.55, 'rgba(247, 237, 255, 0.96)');
        bgGrad.addColorStop(1, 'rgba(248, 247, 250, 0.98)');
      }
      sceneCtx.fillStyle = bgGrad;
      sceneCtx.fillRect(0, 0, width, height);

      // Architectural grid
      sceneCtx.strokeStyle = isDark ? 'rgba(189, 153, 255, 0.14)' : 'rgba(140, 13, 206, 0.12)';
      sceneCtx.lineWidth = 1;
      sceneCtx.beginPath();
      for (let gx = 0; gx <= width; gx += 32) {
        sceneCtx.moveTo(gx, 0);
        sceneCtx.lineTo(gx, height);
      }
      for (let gy = 0; gy <= height; gy += 32) {
        sceneCtx.moveTo(0, gy);
        sceneCtx.lineTo(width, gy);
      }
      sceneCtx.stroke();

      const cx = width >= 1024 ? width * 0.68 + nx * 85 : width * 0.5 + nx * 40;
      const cy = height * 0.5 + ny * 32;
      const scale = Math.min(width, height) * 0.34;

      const rotX = -0.18 + ny * 0.36 + Math.sin(elapsed * 0.7) * 0.04;
      const rotY = -0.26 + nx * 0.48 + Math.cos(elapsed * 0.55) * 0.05;
      const rotZ = nx * -0.05;

      // 2. LAYER A (Z = -0.45 to -0.26): Heavy Octagonal Steel Custody Housing with 8 corner bolts
      drawExtrudedPolygon3D(
        sceneCtx,
        housingPts,
        -0.26,
        -0.46,
        rotX,
        rotY,
        rotZ,
        cx,
        cy,
        scale,
        isDark ? '#161220' : '#ECE7F2',
        isDark ? [56, 44, 82] : [180, 168, 195],
        isDark ? '#3E3452' : '#8C0DCE'
      );

      // 8 corner security bolts on octagonal housing
      housingPts.forEach(([bx, by]) => {
        const pBolt = project3D(
          rotate3D([bx * 0.86, by * 0.86, -0.24], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        sceneCtx.fillStyle = '#F3B33E';
        sceneCtx.beginPath();
        sceneCtx.arc(pBolt.x, pBolt.y, 4, 0, Math.PI * 2);
        sceneCtx.fill();
      });

      // 3. LAYER B (Z = -0.24 to 0.02): Fluted 3D Mechanical Vault Tumbler Barrel & Maturity Chronometer Dial
      drawExtrudedPolygon3D(
        sceneCtx,
        tumblerPts,
        0.02,
        -0.24,
        rotX,
        rotY,
        rotZ,
        cx,
        cy,
        scale,
        isDark ? '#1B1626' : '#FFFFFF',
        [75, 22, 138],
        '#8C0DCE'
      );

      // Precision 10-Year Maturity Chronometer Graduation Ticks on Tumbler Face (Z = 0.03)
      const dialSpin = elapsed * 0.12;
      for (let t = 0; t < 48; t++) {
        const ang = (t / 48) * Math.PI * 2 + dialSpin;
        const isMajor = t % 4 === 0;
        const rInner = isMajor ? 0.84 : 0.92;
        const rOuter = 1.02;
        const pIn = project3D(
          rotate3D([Math.cos(ang) * rInner, Math.sin(ang) * rInner, 0.03], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        const pOut = project3D(
          rotate3D([Math.cos(ang) * rOuter, Math.sin(ang) * rOuter, 0.03], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        sceneCtx.strokeStyle = isMajor ? '#F3B33E' : isDark ? 'rgba(189,153,255,0.45)' : 'rgba(51,0,114,0.35)';
        sceneCtx.lineWidth = isMajor ? 2.2 : 1;
        sceneCtx.beginPath();
        sceneCtx.moveTo(pIn.x, pIn.y);
        sceneCtx.lineTo(pOut.x, pOut.y);
        sceneCtx.stroke();
      }

      // Active Maturity Lock-In Arc (progress sweep along chronometer)
      sceneCtx.strokeStyle = '#EC5F0A';
      sceneCtx.lineWidth = 4.5;
      sceneCtx.beginPath();
      const arcSteps = 44;
      for (let i = 0; i <= arcSteps; i++) {
        const a = -Math.PI * 0.78 + (i / arcSteps) * (Math.PI * 1.42);
        const pt = project3D(
          rotate3D([Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.04], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        if (i === 0) sceneCtx.moveTo(pt.x, pt.y);
        else sceneCtx.lineTo(pt.x, pt.y);
      }
      sceneCtx.stroke();

      // Verified Tenure Segment in Emerald
      sceneCtx.strokeStyle = '#27845B';
      sceneCtx.lineWidth = 4.5;
      sceneCtx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const a = -Math.PI * 0.78 + (i / 20) * (Math.PI * 0.62);
        const pt = project3D(
          rotate3D([Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.045], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        if (i === 0) sceneCtx.moveTo(pt.x, pt.y);
        else sceneCtx.lineTo(pt.x, pt.y);
      }
      sceneCtx.stroke();

      // Chronometer Center Hub & Keyhole Spindle (Z = 0.05 to 0.12)
      const hubPts: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return [Math.cos(a) * 0.44, Math.sin(a) * 0.44];
      });
      drawExtrudedPolygon3D(
        sceneCtx,
        hubPts,
        0.1,
        0.02,
        rotX,
        rotY,
        rotZ,
        cx,
        cy,
        scale,
        '#330072',
        [140, 13, 206],
        '#F3B33E'
      );

      const hubCenter = project3D(rotate3D([0, -0.14, 0.12], rotX, rotY, rotZ), cx, cy, scale);
      sceneCtx.fillStyle = '#F3B33E';
      sceneCtx.font = '700 10px "Source Code Pro", monospace';
      sceneCtx.textAlign = 'center';
      sceneCtx.fillText('10Y LOCK', hubCenter.x, hubCenter.y);

      // 4. LAYER C (Z = curved arch wrapping across front, Z = +0.16 to +0.52):
      //    3D Curved Cylindrical Security Bond Ribbon (truly curved in 3D space!)
      const cols = 14;
      const rows = 3;
      const archRadius = 1.48;
      const spanAngle = 1.65; // radians wrapping around front cylinder
      const ribHalfH = 0.25;
      const ribYOffset = 0.24;
      const grid: Pt2[][] = [];

      for (let r = 0; r <= rows; r++) {
        const rowPts: Pt2[] = [];
        const vy = ribYOffset - ribHalfH + (r / rows) * (ribHalfH * 2);
        for (let c = 0; c <= cols; c++) {
          const theta = -spanAngle * 0.5 + (c / cols) * spanAngle;
          const vx = Math.sin(theta) * archRadius;
          const vz = Math.cos(theta) * archRadius - 1.06; // bends forward toward viewer (+Z)
          const rotated = rotate3D([vx, vy, vz], rotX, rotY, rotZ);
          rowPts.push(project3D(rotated, cx, cy, scale));
        }
        grid.push(rowPts);
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p00 = grid[r][c];
          const p10 = grid[r][c + 1];
          const p01 = grid[r + 1][c];
          const p11 = grid[r + 1][c + 1];
          const u0 = (c / cols) * ribbonTex.width;
          const u1 = ((c + 1) / cols) * ribbonTex.width;
          const v0 = (r / rows) * ribbonTex.height;
          const v1 = ((r + 1) / rows) * ribbonTex.height;
          drawTexturedTriangle(sceneCtx, ribbonTex, p00, p10, p11, u0, v0, u1, v0, u1, v1);
          drawTexturedTriangle(sceneCtx, ribbonTex, p00, p11, p01, u0, v0, u1, v1, u0, v1);
        }
      }

      // 5. LAYER D (Z = +0.46 to +0.55): Raised 3D Brass/Wax AICTE Custody Seal pinned to lower-right ribbon
      const sealLocalOffset: Vec3 = [0.84, 0.24, 0.32];
      const sealShifted = sealPts.map(([sx, sy]) => [
        sx + sealLocalOffset[0],
        sy + sealLocalOffset[1],
      ] as [number, number]);

      drawExtrudedPolygon3D(
        sceneCtx,
        sealShifted,
        0.44,
        0.34,
        rotX,
        rotY,
        rotZ,
        cx,
        cy,
        scale,
        '#EC5F0A',
        [243, 179, 62],
        '#F3B33E'
      );

      const sealTextPos = project3D(
        rotate3D([sealLocalOffset[0], sealLocalOffset[1], 0.45], rotX, rotY, rotZ),
        cx,
        cy,
        scale
      );
      sceneCtx.fillStyle = '#FFFFFF';
      sceneCtx.font = '700 9px "Source Code Pro", monospace';
      sceneCtx.textAlign = 'center';
      sceneCtx.fillText('VERIFIED', sealTextPos.x, sealTextPos.y + 3);

      // 6. LAYER E (Z = +0.52): 3 Precision Optical OCR Scrutiny Calipers locking onto the Vault
      const calipers = [
        { ang: -2.25, label: 'PADDLE OCR' },
        { ang: -0.9, label: 'TESSERACT' },
        { ang: 1.57, label: 'EASYOCR' },
      ];
      calipers.forEach((cal) => {
        const pOuter = project3D(
          rotate3D([Math.cos(cal.ang) * 1.48, Math.sin(cal.ang) * 1.48, 0.42], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );
        const pInner = project3D(
          rotate3D([Math.cos(cal.ang) * 1.06, Math.sin(cal.ang) * 1.06, 0.22], rotX, rotY, rotZ),
          cx,
          cy,
          scale
        );

        sceneCtx.strokeStyle = isDark ? '#BD99FF' : '#8C0DCE';
        sceneCtx.lineWidth = 1.5;
        sceneCtx.setLineDash([4, 3]);
        sceneCtx.beginPath();
        sceneCtx.moveTo(pOuter.x, pOuter.y);
        sceneCtx.lineTo(pInner.x, pInner.y);
        sceneCtx.stroke();
        sceneCtx.setLineDash([]);

        sceneCtx.fillStyle = '#27845B';
        sceneCtx.beginPath();
        sceneCtx.arc(pInner.x, pInner.y, 3.5, 0, Math.PI * 2);
        sceneCtx.fill();

        sceneCtx.fillStyle = isDark ? '#1B1626' : '#FFFFFF';
        sceneCtx.strokeStyle = '#8C0DCE';
        sceneCtx.lineWidth = 1.2;
        sceneCtx.fillRect(pOuter.x - 42, pOuter.y - 11, 84, 20);
        sceneCtx.strokeRect(pOuter.x - 42, pOuter.y - 11, 84, 20);

        sceneCtx.fillStyle = isDark ? '#F2EEF7' : '#330072';
        sceneCtx.font = '600 9px "Source Code Pro", monospace';
        sceneCtx.textAlign = 'center';
        sceneCtx.fillText(cal.label, pOuter.x, pOuter.y + 3);
      });

      if (width >= 1024) {
        sceneCtx.fillStyle = isDark ? '#F3B33E' : '#330072';
        sceneCtx.font = '600 11px "Source Code Pro", monospace';
        sceneCtx.textAlign = 'right';
        sceneCtx.fillText(
          'CUSTODY TUMBLER // CURVED DEPOSIT BOND / 3-ENGINE LOCK',
          width - 28,
          height - 22
        );
      }
    };

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;

      mainX += (targetX - mainX) * 0.24;
      mainY += (targetY - mainY) * 0.24;
      t1X += (mainX - t1X) * 0.14;
      t1Y += (mainY - t1Y) * 0.14;
      t2X += (t1X - t2X) * 0.1;
      t2Y += (t1Y - t2Y) * 0.1;
      t3X += (t2X - t3X) * 0.08;
      t3Y += (t2Y - t3Y) * 0.08;
      currentRadius += (targetRadius - currentRadius) * (isInside ? 0.16 : 0.22);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (currentRadius >= 1.2) {
        const nx = (mainX / width - 0.5) * 2;
        const ny = (mainY / height - 0.5) * 2;

        drawTreasuryVaultArtifact(elapsed, nx, ny);

        ctx.save();
        ctx.beginPath();

        const blobs = [
          { x: mainX, y: mainY, r: currentRadius },
          { x: t1X, y: t1Y, r: currentRadius * 0.74 },
          { x: t2X, y: t2Y, r: currentRadius * 0.54 },
          { x: t3X, y: t3Y, r: currentRadius * 0.36 },
        ];
        blobs.forEach((b) => {
          ctx.moveTo(b.x + b.r, b.y);
          ctx.arc(b.x, b.y, Math.max(b.r, 1), 0, Math.PI * 2);
        });
        ctx.clip();

        ctx.drawImage(sceneCanvas, 0, 0, width, height);
        ctx.restore();

        ctx.strokeStyle = isDark ? 'rgba(243, 179, 62, 0.55)' : 'rgba(140, 13, 206, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mainX, mainY, Math.max(currentRadius, 1), 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove, { capture: true });
      window.removeEventListener('pointermove', onPointerMove, { capture: true });
      window.removeEventListener('resize', resize);
    };
  }, [isDark, heroRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[15] block"
    />
  );
};
