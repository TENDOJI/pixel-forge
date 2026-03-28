// ── File / Image Utils ──
export function readFile(f) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
}
export function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("load fail")); i.src = src; });
}

// ── Pixelate ──
export function pixelate(cv, ctx, px) {
  const sw = Math.max(1, Math.floor(cv.width / px)), sh = Math.max(1, Math.floor(cv.height / px));
  const sm = document.createElement("canvas"); sm.width = sw; sm.height = sh;
  const sc = sm.getContext("2d"); sc.imageSmoothingEnabled = false; sc.drawImage(cv, 0, 0, sw, sh);
  ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(sm, 0, 0, cv.width, cv.height);
}

// ── Remove Background by color ──
export function removeBg(id, tr, tg, tb, tol) {
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.sqrt((d[i] - tr) ** 2 + (d[i + 1] - tg) ** 2 + (d[i + 2] - tb) ** 2);
    if (dist < tol) d[i + 3] = 0;
    else if (dist < tol + 30) d[i + 3] = Math.min(d[i + 3], Math.round(((dist - tol) / 30) * d[i + 3]));
  }
}

// ── Remove watermark ──
export function removeWM(id, str, lo) {
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const br = (d[i] + d[i + 1] + d[i + 2]) / 3;
    const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    if (br > 200 - str && sat < 40 + str) d[i + 3] = 0;
    else if (lo && br > 180 - str && sat < 50 + str) d[i + 3] = Math.round(d[i + 3] * 0.5);
    else if (!lo && br < 55 + str && sat < 40 + str) d[i + 3] = 0;
  }
}

// ── Edge-Spread Color Removal (flood from edges inward) ──
// Uses BFS from all edge pixels. If a pixel matches the target color within tolerance,
// it is made transparent and its neighbors are added to the queue (spreading inward).
export function edgeSpreadRemove(imageData, tr, tg, tb, tol) {
  const { width: w, height: h, data: d } = imageData;
  const visited = new Uint8Array(w * h);
  const queue = [];

  const matches = (idx) => {
    if (d[idx + 3] === 0) return false; // already transparent
    const dist = Math.sqrt((d[idx] - tr) ** 2 + (d[idx + 1] - tg) ** 2 + (d[idx + 2] - tb) ** 2);
    return dist < tol;
  };

  const softMatch = (idx) => {
    if (d[idx + 3] === 0) return false;
    const dist = Math.sqrt((d[idx] - tr) ** 2 + (d[idx + 1] - tg) ** 2 + (d[idx + 2] - tb) ** 2);
    return dist < tol + 25;
  };

  // Seed: all edge pixels
  for (let x = 0; x < w; x++) {
    queue.push(x); visited[x] = 1;                           // top row
    const bi = (h - 1) * w + x; queue.push(bi); visited[bi] = 1; // bottom row
  }
  for (let y = 1; y < h - 1; y++) {
    const li = y * w; queue.push(li); visited[li] = 1;               // left col
    const ri = y * w + (w - 1); queue.push(ri); visited[ri] = 1;     // right col
  }

  let head = 0;
  while (head < queue.length) {
    const pi = queue[head++];
    const idx = pi * 4;
    if (matches(idx)) {
      d[idx + 3] = 0; // fully remove
      // Add 4-connected neighbors
      const x = pi % w, y = (pi / w) | 0;
      const neighbors = [];
      if (x > 0) neighbors.push(pi - 1);
      if (x < w - 1) neighbors.push(pi + 1);
      if (y > 0) neighbors.push(pi - w);
      if (y < h - 1) neighbors.push(pi + w);
      for (const ni of neighbors) {
        if (!visited[ni]) { visited[ni] = 1; queue.push(ni); }
      }
    } else if (softMatch(idx)) {
      // Partially transparent for edge feathering
      const dist = Math.sqrt((d[idx] - tr) ** 2 + (d[idx + 1] - tg) ** 2 + (d[idx + 2] - tb) ** 2);
      const alpha = Math.round(((dist - tol) / 25) * d[idx + 3]);
      d[idx + 3] = Math.min(d[idx + 3], Math.max(0, alpha));
    }
  }
}

// ── Draw checkerboard + image on preview canvas ──
export function drawPreview(cv, img, maxW, maxH) {
  const cw = maxW || cv.parentElement?.clientWidth || 600;
  const ch = maxH || 600;
  const sc = Math.min(2, (cw - 16) / img.width, ch / img.height);
  cv.width = Math.round(img.width * sc);
  cv.height = Math.round(img.height * sc);
  const ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const t = 10;
  for (let y = 0; y < cv.height; y += t)
    for (let x = 0; x < cv.width; x += t) {
      ctx.fillStyle = ((x / t | 0) + (y / t | 0)) & 1 ? "#3d3650" : "#4a4365";
      ctx.fillRect(x, y, t, t);
    }
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
}

// ── Build overlay showing removals ──
export async function buildOverlay(cv, origUrl, enBg, bgR, bgG, bgB, tol, enWm, wmStr, wmLight, enEs, esR, esG, esB, esTol) {
  const img = await loadImg(origUrl);
  const tmp = document.createElement("canvas");
  tmp.width = cv.width; tmp.height = cv.height;
  const tc = tmp.getContext("2d");
  tc.imageSmoothingEnabled = false;
  tc.drawImage(img, 0, 0, tmp.width, tmp.height);
  const id = tc.getImageData(0, 0, tmp.width, tmp.height);
  const d = id.data;
  const { width: w, height: h } = id;

  // Edge-spread pre-calc: BFS visited set
  let esVisited = null;
  let esQueue = null;
  if (enEs) {
    esVisited = new Uint8Array(w * h);
    esQueue = [];
    for (let x = 0; x < w; x++) { esQueue.push(x); esVisited[x] = 1; const bi = (h - 1) * w + x; esQueue.push(bi); esVisited[bi] = 1; }
    for (let y = 1; y < h - 1; y++) { const li = y * w; esQueue.push(li); esVisited[li] = 1; const ri = y * w + (w - 1); esQueue.push(ri); esVisited[ri] = 1; }
    let head = 0;
    while (head < esQueue.length) {
      const pi = esQueue[head++];
      const idx = pi * 4;
      const dist = Math.sqrt((d[idx] - esR) ** 2 + (d[idx + 1] - esG) ** 2 + (d[idx + 2] - esB) ** 2);
      if (dist < esTol && d[idx + 3] > 0) {
        esVisited[pi] = 2; // mark as will-remove
        const x = pi % w, y2 = (pi / w) | 0;
        if (x > 0 && !esVisited[pi - 1]) { esVisited[pi - 1] = 1; esQueue.push(pi - 1); }
        if (x < w - 1 && !esVisited[pi + 1]) { esVisited[pi + 1] = 1; esQueue.push(pi + 1); }
        if (y2 > 0 && !esVisited[pi - w]) { esVisited[pi - w] = 1; esQueue.push(pi - w); }
        if (y2 < h - 1 && !esVisited[pi + w]) { esVisited[pi + w] = 1; esQueue.push(pi + w); }
      } else if (dist < esTol + 25 && d[idx + 3] > 0) {
        esVisited[pi] = 3; // partial
      }
    }
  }

  for (let i = 0; i < d.length; i += 4) {
    let willRemove = false;
    let willPartial = false;
    const pi = i / 4;

    if (enBg) {
      const dist = Math.sqrt((d[i] - bgR) ** 2 + (d[i + 1] - bgG) ** 2 + (d[i + 2] - bgB) ** 2);
      if (dist < tol) willRemove = true;
      else if (dist < tol + 30) willPartial = true;
    }
    if (enWm && !willRemove) {
      const br = (d[i] + d[i + 1] + d[i + 2]) / 3;
      const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
      if (br > 200 - wmStr && sat < 40 + wmStr) willRemove = true;
      else if (wmLight && br > 180 - wmStr && sat < 50 + wmStr) willPartial = true;
      else if (!wmLight && br < 55 + wmStr && sat < 40 + wmStr) willRemove = true;
    }
    if (enEs && esVisited && !willRemove) {
      if (esVisited[pi] === 2) willRemove = true;
      else if (esVisited[pi] === 3) willPartial = true;
    }

    if (willRemove) { d[i] = 255; d[i + 1] = 50; d[i + 2] = 80; d[i + 3] = 130; }
    else if (willPartial) { d[i] = 255; d[i + 1] = 150; d[i + 2] = 50; d[i + 3] = 70; }
    else { d[i + 3] = 0; }
  }
  tc.putImageData(id, 0, 0);
  return tmp;
}
