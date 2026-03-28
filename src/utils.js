// ── File / Image Utils ──
export function readFile(f) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });
}

export function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("load fail"));
    i.src = src;
  });
}

// ── Pixelate ──
export function pixelate(cv, ctx, block) {
  if (block <= 1) return;
  const sw = Math.max(1, Math.floor(cv.width / block));
  const sh = Math.max(1, Math.floor(cv.height / block));
  
  const sm = document.createElement("canvas");
  sm.width = sw;
  sm.height = sh;
  const sc = sm.getContext("2d");
  sc.imageSmoothingEnabled = false;
  sc.drawImage(cv, 0, 0, sw, sh);
  
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(sm, 0, 0, cv.width, cv.height);
}

// ── Posterize (Color limiting) ──
export function posterize(id, levels) {
  const d = id.data;
  const factor = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = Math.round(Math.round(d[i] / factor) * factor);
    d[i + 1] = Math.round(Math.round(d[i + 1] / factor) * factor);
    d[i + 2] = Math.round(Math.round(d[i + 2] / factor) * factor);
  }
}

// ── Strict Background Removal ──
export function removeBgStrict(id, tr, tg, tb, tol) {
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const dist = Math.sqrt((d[i] - tr) ** 2 + (d[i + 1] - tg) ** 2 + (d[i + 2] - tb) ** 2);
    if (dist <= tol) {
      d[i + 3] = 0;
    }
  }
}

// ── Edge Color Removal (Defringe specific outlines) ──
export function removeEdgeColor(id, r, g, b, tol, thickness) {
  const { width: w, height: h, data: d } = id;
  for (let iter = 0; iter < thickness; iter++) {
    // Take exactly a snapshot of the current alpha mask to avoid mid-iteration erosion chaining
    const alpha = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (alpha[y * w + x] > 0) {
          // It is on the edge if it touches a transparent pixel
          let isEdge = false;
          if (x === 0 || alpha[y * w + (x - 1)] === 0) isEdge = true;
          else if (x === w - 1 || alpha[y * w + (x + 1)] === 0) isEdge = true;
          else if (y === 0 || alpha[(y - 1) * w + x] === 0) isEdge = true;
          else if (y === h - 1 || alpha[(y + 1) * w + x] === 0) isEdge = true;

          if (isEdge) {
            const dist = Math.sqrt((d[idx] - r) ** 2 + (d[idx + 1] - g) ** 2 + (d[idx + 2] - b) ** 2);
            if (dist <= tol) {
              d[idx + 3] = 0;
            }
          }
        }
      }
    }
  }
}

// ── Remove Watermark ──
export function removeWM(id, str, lo, rect, imgW) {
  const d = id.data;
  const w = imgW;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    if (rect) {
      const px = (i / 4) % w;
      const py = Math.floor((i / 4) / w);
      if (px < rect.x || px > rect.x + rect.w || py < rect.y || py > rect.y + rect.h) {
        continue;
      }
    }
    const br = (d[i] + d[i + 1] + d[i + 2]) / 3;
    const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    if (br > 200 - str && sat < 40 + str) {
      d[i + 3] = 0;
    } else if (lo && br > 180 - str && sat < 50 + str) {
      d[i + 3] = 0;
    } else if (!lo && br < 55 + str && sat < 40 + str) {
      d[i + 3] = 0;
    }
  }
}

// ── Magic Wand Color Removal (BFS from seed) ──
export function magicWandRemove(imageData, startX, startY, tr, tg, tb, tol) {
  const { width: w, height: h, data: d } = imageData;
  const startXInt = Math.floor(startX);
  const startYInt = Math.floor(startY);
  if (startXInt < 0 || startXInt >= w || startYInt < 0 || startYInt >= h) return;
  const startIdx = (startYInt * w + startXInt) * 4;
  if (d[startIdx + 3] === 0) return; 
  const matches = (idx) => {
    if (d[idx + 3] === 0) return false;
    const dist = Math.sqrt((d[idx] - tr) ** 2 + (d[idx + 1] - tg) ** 2 + (d[idx + 2] - tb) ** 2);
    return dist <= tol;
  };
  if (!matches(startIdx)) return;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qhead = 0, qtail = 0;
  const startPi = startYInt * w + startXInt;
  queue[qtail++] = startPi;
  visited[startPi] = 1;
  d[startIdx + 3] = 0;
  while (qhead < qtail) {
    const pi = queue[qhead++];
    const x = pi % w;
    const y = Math.floor(pi / w);
    if (x > 0 && !visited[pi - 1]) {
      visited[pi - 1] = 1; const ni = (pi - 1) * 4;
      if (matches(ni)) { d[ni + 3] = 0; queue[qtail++] = pi - 1; }
    }
    if (x < w - 1 && !visited[pi + 1]) {
      visited[pi + 1] = 1; const ni = (pi + 1) * 4;
      if (matches(ni)) { d[ni + 3] = 0; queue[qtail++] = pi + 1; }
    }
    if (y > 0 && !visited[pi - w]) {
      visited[pi - w] = 1; const ni = (pi - w) * 4;
      if (matches(ni)) { d[ni + 3] = 0; queue[qtail++] = pi - w; }
    }
    if (y < h - 1 && !visited[pi + w]) {
      visited[pi + w] = 1; const ni = (pi + w) * 4;
      if (matches(ni)) { d[ni + 3] = 0; queue[qtail++] = pi + w; }
    }
  }
}

// ── Process Core Engine ──
export async function processToCanvas(file, settings, masks, seeds, wmRect) {
  if (!file || !file.img) return null;
  const img = file.img;
  const cv = document.createElement("canvas");
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);

  // 1. Pixelate
  if (settings.enPx && settings.pxSize > 1) {
    pixelate(cv, ctx, settings.pxSize);
  }

  // Optimize: skip if no pixel manipulation
  if (!settings.enBg && !settings.enWm && !settings.enEs && !settings.enQuantize && !settings.enDefringe) {
    // skip Extraction
  } else {
    const id = ctx.getImageData(0, 0, cv.width, cv.height);
    let hasDataMod = false;

    // 2. Posterize (Quantize limit colors)
    if (settings.enQuantize && settings.qLevels >= 2) {
      posterize(id, settings.qLevels);
      hasDataMod = true;
    }

    // 3. Remove Background colors
    if (settings.enBg && settings.bgColors && settings.bgColors.length > 0) {
      settings.bgColors.forEach(bgCol => {
        const r = parseInt(bgCol.slice(1,3), 16), g = parseInt(bgCol.slice(3,5), 16), b = parseInt(bgCol.slice(5,7), 16);
        removeBgStrict(id, r, g, b, settings.bgTol);
      });
      hasDataMod = true;
    }

    // 4. Magic Wand Island removals
    if (settings.enEs && seeds && seeds.length > 0) {
      seeds.forEach(seed => {
        const r = parseInt(seed.color.slice(1,3), 16), g = parseInt(seed.color.slice(3,5), 16), b = parseInt(seed.color.slice(5,7), 16);
        magicWandRemove(id, seed.x, seed.y, r, g, b, settings.esTol);
      });
      hasDataMod = true;
    }

    // 5. Watermark Removal
    if (settings.enWm) {
      removeWM(id, settings.wmStr, settings.wmLight, wmRect, img.width);
      hasDataMod = true;
    }

    // 6. Defringe (Remove specific colors on outer edges)
    if (settings.enDefringe && settings.defringeColors && settings.defringeColors.length > 0) {
      const s = settings.enPx ? settings.pxSize : 1;
      const thickness = settings.defringeThin * s;
      settings.defringeColors.forEach(col => {
        const r = parseInt(col.slice(1,3), 16), g = parseInt(col.slice(3,5), 16), b = parseInt(col.slice(5,7), 16);
        removeEdgeColor(id, r, g, b, settings.defringeTol, thickness);
      });
      hasDataMod = true;
    }

    if (hasDataMod) {
      ctx.putImageData(id, 0, 0);
    }
  }

  // 7. Eraser mask processing
  if (masks && masks.length > 0) {
    ctx.globalCompositeOperation = "destination-out";
    masks.forEach(s => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
  }

  // 8. Internal Black Line Thresholding (Blacken dark areas)
  if (settings.enLineArt && settings.lineDarkness > 0) {
    const eid = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = eid.data;
    const th = settings.lineDarkness;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i+3] === 0) continue;
      // Rec. 601 Luminance
      const l = d[i] * 0.299 + d[i+1] * 0.587 + d[i+2] * 0.114;
      if (l < th) {
        d[i] = 0; d[i+1] = 0; d[i+2] = 0; // Snap to pure black
      }
    }
    ctx.putImageData(eid, 0, 0);
  }

  // 9. Generate External Sprite Outline (Using Canvas shadows/Silhouette offset)
  if (settings.enOutline) {
    // Create a pure solid silhouette mask of the current canvas
    const sil = document.createElement("canvas");
    sil.width = cv.width; sil.height = cv.height;
    const sx = sil.getContext("2d");
    sx.imageSmoothingEnabled = false;
    sx.drawImage(cv, 0, 0);
    
    sx.globalCompositeOperation = "source-in";
    sx.fillStyle = settings.outlineCol || "#000000";
    sx.fillRect(0, 0, cv.width, cv.height);

    // Draw silhouette behind the main character
    ctx.globalCompositeOperation = "destination-over";
    const s = settings.enPx ? settings.pxSize : 1;
    // 8-neighbor shift ensures thick squarish outline avoiding broken corners on blocky pixels
    const offsets = [
      [s,0], [-s,0], [0,s], [0,-s],
      [s,s], [-s,-s], [s,-s], [-s,s]
    ];
    offsets.forEach(([dx, dy]) => ctx.drawImage(sil, dx, dy));
    ctx.globalCompositeOperation = "source-over";
  }

  // 10. Handle final output scaling
  let outScale = settings.enPx ? settings.outScale : 1;
  if (outScale !== 1) {
    const oc = document.createElement("canvas");
    oc.width = Math.max(1, Math.round(cv.width * outScale));
    oc.height = Math.max(1, Math.round(cv.height * outScale));
    const ox = oc.getContext("2d");
    ox.imageSmoothingEnabled = false;
    ox.drawImage(cv, 0, 0, oc.width, oc.height);
    return oc;
  }
  return cv;
}
