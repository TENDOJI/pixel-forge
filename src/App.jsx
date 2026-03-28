import { useState, useRef, useCallback, useEffect } from "react";
import {
  readFile, loadImg, pixelate, removeBg, removeWM,
  edgeSpreadRemove, drawPreview, buildOverlay,
} from "./utils";

// ── Tiny UI components ──
const Slider = ({ label, value, onChange, min, max, step = 1, suffix = "" }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#887ea0", marginBottom: 5 }}>
      <span>{label}</span><span style={{ color: "#c4b8e0", fontFamily: "monospace" }}>{value}{suffix}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(Number(e.target.value))}
      style={{ width: "100%", height: 6, appearance: "none", WebkitAppearance: "none", background: "rgba(168,130,255,0.2)", borderRadius: 3, outline: "none" }} />
  </div>
);

const Toggle = ({ on, setOn, label, tag }) => (
  <div onClick={() => setOn(!on)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "8px 0" }}>
    <div style={{ width: 40, height: 22, borderRadius: 11, padding: 2, background: on ? "#a882ff" : "rgba(255,255,255,0.1)", transition: "0.2s", display: "flex", alignItems: "center", flexShrink: 0 }}>
      <div style={{ width: 18, height: 18, borderRadius: 9, background: "#fff", transform: on ? "translateX(18px)" : "translateX(0)", transition: "0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }} />
    </div>
    <span style={{ fontSize: 14, fontWeight: 600, color: on ? "#e0d8f0" : "#665a7a" }}>{label}</span>
    {tag && <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 10, background: "rgba(255,180,50,0.15)", color: "#ffb432", fontWeight: 600 }}>{tag}</span>}
  </div>
);

const SectionCard = ({ children, style }) => (
  <div style={{
    padding: "14px 16px", borderRadius: 12,
    background: "rgba(255,255,255,0.02)",
    border: "1px solid rgba(168,130,255,0.08)",
    marginBottom: 12,
    ...style,
  }}>{children}</div>
);

// ── Default settings ──
const DEFAULTS = {
  enPx: true, pxSize: 4, outScale: 1,
  enBg: true, bgCol: "#ffffff", bgTol: 50,
  enWm: false, wmStr: 30, wmLight: true,
  enEs: false, esCol: "#ffffff", esTol: 45,
  eraserOn: false, eraserSize: 12,
};

// ── Main App ──
export default function App() {
  const [files, setFiles] = useState([]);
  const [selIdx, setSelIdx] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [progText, setProgText] = useState("");
  const [toast, setToast] = useState(null);

  // Pixelate
  const [enPx, setEnPx] = useState(DEFAULTS.enPx);
  const [pxSize, setPxSize] = useState(DEFAULTS.pxSize);
  const [outScale, setOutScale] = useState(DEFAULTS.outScale);

  // Background removal
  const [enBg, setEnBg] = useState(DEFAULTS.enBg);
  const [bgCol, setBgCol] = useState(DEFAULTS.bgCol);
  const [bgTol, setBgTol] = useState(DEFAULTS.bgTol);
  const [picking, setPicking] = useState(false);
  const [showOv, setShowOv] = useState(false);

  // Watermark
  const [enWm, setEnWm] = useState(DEFAULTS.enWm);
  const [wmStr, setWmStr] = useState(DEFAULTS.wmStr);
  const [wmLight, setWmLight] = useState(DEFAULTS.wmLight);

  // Edge-spread removal
  const [enEs, setEnEs] = useState(DEFAULTS.enEs);
  const [esCol, setEsCol] = useState(DEFAULTS.esCol);
  const [esTol, setEsTol] = useState(DEFAULTS.esTol);
  const [esPicking, setEsPicking] = useState(false);

  // Eraser tool
  const [eraserOn, setEraserOn] = useState(false);
  const [eraserSize, setEraserSize] = useState(DEFAULTS.eraserSize);
  const eraserPainting = useRef(false);
  const [eraserMasks, setEraserMasks] = useState({});

  const cvRef = useRef(null);
  const previewContainerRef = useRef(null);
  const inputRef = useRef(null);

  const show = (m, d = 2200) => { setToast(m); setTimeout(() => setToast(null), d); };

  // ── Reset All ──
  const resetAll = useCallback(() => {
    setEnPx(DEFAULTS.enPx); setPxSize(DEFAULTS.pxSize); setOutScale(DEFAULTS.outScale);
    setEnBg(DEFAULTS.enBg); setBgCol(DEFAULTS.bgCol); setBgTol(DEFAULTS.bgTol);
    setEnWm(DEFAULTS.enWm); setWmStr(DEFAULTS.wmStr); setWmLight(DEFAULTS.wmLight);
    setEnEs(DEFAULTS.enEs); setEsCol(DEFAULTS.esCol); setEsTol(DEFAULTS.esTol);
    setEraserOn(false); setEraserSize(DEFAULTS.eraserSize);
    setPicking(false); setEsPicking(false); setShowOv(false);
    setEraserMasks({});
    setFiles(p => p.map(f => ({ ...f, out: null })));
    show("已重置所有设置");
  }, []);

  // ── Add files ──
  const addFiles = useCallback(async (fl) => {
    const imgs = Array.from(fl).filter(f => f.type?.startsWith("image/"));
    if (!imgs.length) { show("没有图片文件"); return; }
    const added = [];
    for (const f of imgs) {
      try {
        const du = await readFile(f);
        const img = await loadImg(du);
        const tc = document.createElement("canvas"); tc.width = 64; tc.height = 64;
        const tx = tc.getContext("2d"); tx.fillStyle = "#1a1525"; tx.fillRect(0, 0, 64, 64);
        const s = Math.min(64 / img.width, 64 / img.height);
        tx.drawImage(img, (64 - img.width * s) / 2, (64 - img.height * s) / 2, img.width * s, img.height * s);
        added.push({ name: f.name, du, thumb: tc.toDataURL(), w: img.width, h: img.height, out: null });
      } catch (e) { console.error(e); }
    }
    if (added.length) { setFiles(p => [...p, ...added]); show(`+${added.length} 张`); }
  }, []);

  const rmFile = idx => {
    setFiles(p => p.filter((_, i) => i !== idx));
    setSelIdx(p => Math.max(0, Math.min(p, files.length - 2)));
    setEraserMasks(p => { const n = { ...p }; delete n[idx]; return n; });
  };

  const resetOut = () => setFiles(p => p.map(f => ({ ...f, out: null })));

  // ── Preview draw ──
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv || !files.length) return;
    const f = files[selIdx]; if (!f) return;

    // Get container dimensions for desktop-sized preview
    const container = previewContainerRef.current;
    const maxW = container ? container.clientWidth - 32 : 600;
    const maxH = container ? container.clientHeight - 120 : 500;

    const drawWithEraser = (cvs) => {
      const strokes = eraserMasks[selIdx];
      if (strokes?.length) {
        const ctx2 = cvs.getContext("2d");
        const scaleX = cvs.width / f.w;
        const scaleY = cvs.height / f.h;
        ctx2.globalCompositeOperation = "destination-out";
        strokes.forEach(s => {
          ctx2.beginPath();
          ctx2.arc(s.x * scaleX, s.y * scaleY, s.r * Math.min(scaleX, scaleY), 0, Math.PI * 2);
          ctx2.fill();
        });
        ctx2.globalCompositeOperation = "source-over";
      }
    };

    if (showOv) {
      const img = new Image();
      img.onload = () => {
        drawPreview(cv, img, maxW, maxH);
        const r = parseInt(bgCol.slice(1, 3), 16), g = parseInt(bgCol.slice(3, 5), 16), b = parseInt(bgCol.slice(5, 7), 16);
        const er = parseInt(esCol.slice(1, 3), 16), eg = parseInt(esCol.slice(3, 5), 16), eb = parseInt(esCol.slice(5, 7), 16);
        buildOverlay(cv, f.du, enBg, r, g, b, bgTol, enWm, wmStr, wmLight, enEs, er, eg, eb, esTol).then(ov => {
          const ctx = cv.getContext("2d");
          ctx.drawImage(ov, 0, 0);
        });
      };
      img.src = f.du;
    } else {
      const src = f.out || f.du;
      const img = new Image();
      img.onload = () => { drawPreview(cv, img, maxW, maxH); drawWithEraser(cv); };
      img.src = src;
    }
  }, [files, selIdx, showOv, bgCol, bgTol, enBg, enWm, wmStr, wmLight, enEs, esCol, esTol, eraserMasks]);

  // ── Color pick (for bg removal OR edge-spread) ──
  const pickColor = useCallback((e) => {
    if (!picking && !esPicking) return;
    if (eraserOn) return;
    const cv = cvRef.current; if (!cv) return;
    e.preventDefault(); e.stopPropagation();
    const rect = cv.getBoundingClientRect();
    const cx = e.clientX, cy = e.clientY;
    const x = Math.floor((cx - rect.left) * (cv.width / rect.width));
    const y = Math.floor((cy - rect.top) * (cv.height / rect.height));
    if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) return;
    const f = files[selIdx]; if (!f) return;
    const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height;
    const tc = tmp.getContext("2d"); tc.imageSmoothingEnabled = false;
    const img = new Image();
    img.onload = () => {
      tc.drawImage(img, 0, 0, cv.width, cv.height);
      const p = tc.getImageData(x, y, 1, 1).data;
      const hex = "#" + [p[0], p[1], p[2]].map(c => c.toString(16).padStart(2, "0")).join("");
      if (esPicking) {
        setEsCol(hex); setEsPicking(false); setShowOv(true); show(`蔓延取色 ${hex}`);
      } else {
        setBgCol(hex); setPicking(false); setShowOv(true); show(`取色 ${hex}`);
      }
    };
    img.src = f.du;
  }, [picking, esPicking, files, selIdx, eraserOn]);

  // ── Eraser drawing ──
  const getEraserPos = useCallback((e) => {
    const cv = cvRef.current; if (!cv) return null;
    const rect = cv.getBoundingClientRect();
    const f = files[selIdx]; if (!f) return null;
    const cx = e.clientX, cy = e.clientY;
    const x = (cx - rect.left) / rect.width * f.w;
    const y = (cy - rect.top) / rect.height * f.h;
    return { x, y };
  }, [files, selIdx]);

  const eraserDown = useCallback((e) => {
    if (!eraserOn) return;
    e.preventDefault();
    eraserPainting.current = true;
    const pos = getEraserPos(e);
    if (pos) {
      setEraserMasks(p => {
        const strokes = p[selIdx] || [];
        return { ...p, [selIdx]: [...strokes, { x: pos.x, y: pos.y, r: eraserSize }] };
      });
    }
  }, [eraserOn, selIdx, eraserSize, getEraserPos]);

  const eraserMove = useCallback((e) => {
    if (!eraserOn || !eraserPainting.current) return;
    e.preventDefault();
    const pos = getEraserPos(e);
    if (pos) {
      setEraserMasks(p => {
        const strokes = p[selIdx] || [];
        return { ...p, [selIdx]: [...strokes, { x: pos.x, y: pos.y, r: eraserSize }] };
      });
    }
  }, [eraserOn, selIdx, eraserSize, getEraserPos]);

  const eraserUp = useCallback(() => { eraserPainting.current = false; }, []);

  // ── Wheel adjust tolerance ──
  const onWheel = useCallback((e) => {
    if (!showOv) return;
    e.preventDefault();
    setBgTol(p => Math.max(5, Math.min(150, p + (e.deltaY > 0 ? -3 : 3))));
  }, [showOv]);

  // ── Process single image ──
  const processOne = useCallback(async (file, fileIdx) => {
    const img = await loadImg(file.du);
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
    if (enPx && pxSize > 1) pixelate(cv, ctx, pxSize * (1 / outScale));
    const id = ctx.getImageData(0, 0, cv.width, cv.height);
    if (enBg) {
      const r = parseInt(bgCol.slice(1, 3), 16), g = parseInt(bgCol.slice(3, 5), 16), b = parseInt(bgCol.slice(5, 7), 16);
      removeBg(id, r, g, b, bgTol);
    }
    if (enWm) removeWM(id, wmStr, wmLight);
    if (enEs) {
      const er = parseInt(esCol.slice(1, 3), 16), eg = parseInt(esCol.slice(3, 5), 16), eb = parseInt(esCol.slice(5, 7), 16);
      edgeSpreadRemove(id, er, eg, eb, esTol);
    }
    ctx.putImageData(id, 0, 0);

    // Apply eraser strokes
    const strokes = eraserMasks[fileIdx];
    if (strokes?.length) {
      ctx.globalCompositeOperation = "destination-out";
      strokes.forEach(s => {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
    }

    const oc = document.createElement("canvas");
    if (enPx && outScale !== 1) {
      const ep = pxSize * (1 / outScale);
      const sw = Math.max(1, Math.floor(img.width / ep)), sh = Math.max(1, Math.floor(img.height / ep));
      oc.width = sw * pxSize; oc.height = sh * pxSize;
      const ox = oc.getContext("2d"); ox.imageSmoothingEnabled = false; ox.drawImage(cv, 0, 0, oc.width, oc.height);
    } else { oc.width = cv.width; oc.height = cv.height; oc.getContext("2d").drawImage(cv, 0, 0); }
    return oc.toDataURL("image/png");
  }, [enPx, pxSize, outScale, enBg, bgCol, bgTol, enWm, wmStr, wmLight, enEs, esCol, esTol, eraserMasks]);

  const runPreview = async () => {
    if (!files.length) return;
    setProcessing(true); setShowOv(false);
    try {
      const r = await processOne(files[selIdx], selIdx);
      setFiles(p => p.map((f, i) => i === selIdx ? { ...f, out: r } : f));
      show("预览完成");
    } catch (e) { show("失败: " + e.message); }
    setProcessing(false);
  };

  const runAll = async () => {
    setProcessing(true); setShowOv(false);
    for (let i = 0; i < files.length; i++) {
      setProgText(`${i + 1}/${files.length}`);
      try { const r = await processOne(files[i], i); setFiles(p => p.map((f, j) => j === i ? { ...f, out: r } : f)); } catch (e) { }
    }
    setProgText(""); setProcessing(false); show("全部完成");
  };

  // ── Download functions (desktop: anchor download) ──
  const downloadFile = (dataUrl, name) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = name.replace(/\.[^.]+$/, "") + "_px.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const dlOne = () => {
    const f = files[selIdx]; if (!f?.out) { show("请先处理图片"); return; }
    downloadFile(f.out, f.name);
    show("已下载");
  };

  const dlAll = () => {
    const done = files.filter(f => f.out);
    if (!done.length) { show("没有已处理的图片"); return; }
    done.forEach(f => downloadFile(f.out, f.name));
    show(`已下载 ${done.length} 张`);
  };

  const pCount = files.filter(f => f.out).length;
  const curFile = files[selIdx];
  const anyPicking = picking || esPicking;

  return (
    <div style={{
      height: "100vh", height: "100dvh",
      background: "linear-gradient(160deg, #1a1525, #0f0d17, #1a1328)",
      color: "#e0d8f0", fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      display: "flex", flexDirection: "column", overflow: "hidden",
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 5px; } ::-webkit-scrollbar-thumb { background: rgba(168,130,255,0.25); border-radius: 3px; }
        ::-webkit-scrollbar-track { background: transparent; }
        input[type="range"] { -webkit-appearance: none; appearance: none; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #a882ff; cursor: pointer; margin-top: -5px; box-shadow: 0 0 8px rgba(168,130,255,0.5); }
        input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: rgba(168,130,255,0.2); }
        @keyframes fadeIn { from{opacity:0;transform:translateX(-50%) translateY(-8px)}to{opacity:1;transform:translateX(-50%) translateY(0)} }
        @keyframes pulse { 0%,100%{box-shadow:0 0 0 0 rgba(168,130,255,0.4)} 50%{box-shadow:0 0 0 8px rgba(168,130,255,0)} }
        @keyframes glow { 0%,100%{opacity:0.5} 50%{opacity:1} }
      `}</style>

      {toast && (
        <div style={{
          position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", zIndex: 999,
          padding: "10px 24px", borderRadius: 24, background: "rgba(40,32,60,0.95)",
          border: "1px solid rgba(168,130,255,0.3)", color: "#c4b8e0",
          fontSize: 13, fontWeight: 600, backdropFilter: "blur(12px)", animation: "fadeIn 0.2s", pointerEvents: "none",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        }}>{toast}</div>
      )}

      {/* ═══ Header ═══ */}
      <div style={{
        padding: "10px 24px", borderBottom: "1px solid rgba(168,130,255,0.1)",
        display: "flex", alignItems: "center", gap: 12, flexShrink: 0,
        background: "rgba(26,21,37,0.8)", backdropFilter: "blur(12px)",
      }}>
        <span style={{ fontSize: 24 }}>🧱</span>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 18, fontWeight: 800, background: "linear-gradient(135deg,#c4b8e0,#a882ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "-0.3px" }}>Pixel Forge</h1>
          <p style={{ fontSize: 11, color: "#665a7a", letterSpacing: "0.5px" }}>像素化 · 抠图 · 去水印 · 蔓延去色 · 橡皮擦</p>
        </div>
        {files.length > 0 && <span style={{ fontSize: 12, color: "#887ea0", background: "rgba(168,130,255,0.08)", padding: "4px 12px", borderRadius: 12 }}>{files.length} 张 · {pCount} 已处理</span>}
      </div>

      {/* ═══ Main: Split Panel ═══ */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>

        {/* ─── Left Panel: Settings ─── */}
        <div style={{
          width: 360, minWidth: 360, flexShrink: 0,
          borderRight: "1px solid rgba(168,130,255,0.1)",
          display: "flex", flexDirection: "column",
          background: "rgba(15,13,23,0.6)",
        }}>
          {/* Upload button */}
          <div style={{ padding: "12px 16px", flexShrink: 0 }}>
            <button id="btn-add-files" onClick={() => inputRef.current?.click()} style={{
              width: "100%", padding: 11, borderRadius: 10,
              border: "1.5px dashed rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.06)",
              color: "#a882ff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
              transition: "all 0.2s",
            }}
            onMouseEnter={e => { e.target.style.background = "rgba(168,130,255,0.12)"; e.target.style.borderColor = "rgba(168,130,255,0.5)"; }}
            onMouseLeave={e => { e.target.style.background = "rgba(168,130,255,0.06)"; e.target.style.borderColor = "rgba(168,130,255,0.3)"; }}
            >+ 添加图片</button>
            <input ref={inputRef} type="file" multiple accept="image/*" style={{ display: "none" }}
              onChange={e => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ""; }} />
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div style={{ padding: "0 16px 10px", flexShrink: 0 }}>
              <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                {files.map((f, i) => (
                  <div key={i} onClick={() => { setSelIdx(i); setShowOv(false); }} style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "5px 10px 5px 5px",
                    borderRadius: 8, cursor: "pointer", flexShrink: 0, transition: "all 0.15s",
                    background: i === selIdx ? "rgba(168,130,255,0.18)" : "rgba(255,255,255,0.03)",
                    border: i === selIdx ? "1.5px solid rgba(168,130,255,0.4)" : "1.5px solid rgba(255,255,255,0.05)",
                  }}>
                    <img src={f.thumb} alt="" style={{ width: 28, height: 28, borderRadius: 4, imageRendering: "pixelated" }} />
                    <div style={{ maxWidth: 60 }}>
                      <div style={{ fontSize: 10, color: "#d0c8e0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                      <div style={{ fontSize: 9, color: f.out ? "#82ffc8" : "#665a7a" }}>{f.out ? "✓ 已处理" : `${f.w}×${f.h}`}</div>
                    </div>
                    <span onClick={e => { e.stopPropagation(); rmFile(i); }} style={{ color: "#665a7a", fontSize: 13, cursor: "pointer", lineHeight: 1, marginLeft: 2, opacity: 0.6 }}
                      onMouseEnter={e => e.target.style.opacity = 1} onMouseLeave={e => e.target.style.opacity = 0.6}>×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings scroll area */}
          <div style={{ flex: 1, overflow: "auto", padding: "4px 16px 20px" }}>
            {/* Section: Pixelate */}
            <SectionCard>
              <Toggle on={enPx} setOn={v => { setEnPx(v); resetOut(); }} label="像素化" />
              {enPx && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <Slider label="像素块大小" value={pxSize} onChange={v => { setPxSize(v); resetOut(); }} min={2} max={32} suffix="px" />
                <Slider label="输出缩放" value={outScale} onChange={v => { setOutScale(v); resetOut(); }} min={0.25} max={2} step={0.25} suffix="x" />
                <div style={{ fontSize: 10, color: "#665a7a", lineHeight: 1.5 }}>缩小后最近邻插值放大，消除抗锯齿</div>
              </div>}
            </SectionCard>

            {/* Section: Background removal */}
            <SectionCard>
              <Toggle on={enBg} setOn={v => { setEnBg(v); resetOut(); }} label="去背景" />
              {enBg && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#887ea0" }}>背景色</span>
                  <input type="color" value={bgCol} onChange={e => { setBgCol(e.target.value); resetOut(); }}
                    style={{ width: 32, height: 32, border: "2px solid rgba(168,130,255,0.3)", borderRadius: 6, cursor: "pointer", padding: 0, background: "none" }} />
                  <button id="btn-pick-bg-color" onClick={() => { setPicking(true); setEsPicking(false); show("在预览区点击图片取色"); }}
                    style={{ padding: "6px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.1)", color: "#c4b8e0", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>🎯 取色</button>
                  <div style={{ width: 20, height: 20, borderRadius: 4, background: bgCol, border: "1px solid rgba(255,255,255,0.15)" }} />
                </div>
                <Slider label="容差" value={bgTol} onChange={v => { setBgTol(v); resetOut(); }} min={5} max={150} />
                <button id="btn-preview-bg-removal" onClick={() => setShowOv(true)}
                  style={{ width: "100%", padding: "8px 0", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(255,80,100,0.3)", background: "rgba(255,80,100,0.06)", color: "#ff8888", cursor: "pointer", fontFamily: "inherit", marginTop: 2, transition: "all 0.2s" }}>
                  👁 预览去除范围
                </button>
              </div>}
            </SectionCard>

            {/* Section: Watermark */}
            <SectionCard>
              <Toggle on={enWm} setOn={v => { setEnWm(v); resetOut(); }} label="去水印" tag={enWm ? "移除亮色/低饱和像素" : null} />
              {enWm && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(255,180,50,0.08)", border: "1px solid rgba(255,180,50,0.2)", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: "#ffb432", lineHeight: 1.5 }}>
                    ⚠️ 去水印会移除图中亮色/低饱和度像素（包括白色区域）。
                  </div>
                </div>
                <Slider label="强度" value={wmStr} onChange={v => { setWmStr(v); resetOut(); }} min={5} max={80} />
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#887ea0", cursor: "pointer" }}>
                  <input type="checkbox" checked={wmLight} onChange={e => { setWmLight(e.target.checked); resetOut(); }} style={{ accentColor: "#a882ff", width: 16, height: 16 }} />
                  仅浅色水印
                </label>
              </div>}
            </SectionCard>

            {/* Section: Edge-spread */}
            <SectionCard>
              <Toggle on={enEs} setOn={v => { setEnEs(v); resetOut(); }} label="吸色蔓延去色" tag={enEs ? "从边缘内蔓延" : null} />
              {enEs && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(50,200,130,0.06)", border: "1px solid rgba(50,200,130,0.15)", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: "#50c882", lineHeight: 1.5 }}>
                    💡 在预览区点选目标颜色，算法从图片边缘开始向内蔓延，移除所有匹配颜色的连通区域。
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#887ea0" }}>蔓延色</span>
                  <input type="color" value={esCol} onChange={e => { setEsCol(e.target.value); resetOut(); }}
                    style={{ width: 32, height: 32, border: "2px solid rgba(50,200,130,0.3)", borderRadius: 6, cursor: "pointer", padding: 0, background: "none" }} />
                  <button id="btn-pick-es-color" onClick={() => { setEsPicking(true); setPicking(false); show("在预览区点击图片取蔓延色"); }}
                    style={{ padding: "6px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(50,200,130,0.3)", background: "rgba(50,200,130,0.06)", color: "#50c882", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>🎯 吸色</button>
                  <div style={{ width: 20, height: 20, borderRadius: 4, background: esCol, border: "1px solid rgba(255,255,255,0.15)" }} />
                </div>
                <Slider label="蔓延容差" value={esTol} onChange={v => { setEsTol(v); resetOut(); }} min={5} max={150} />
                <button id="btn-preview-es-removal" onClick={() => setShowOv(true)}
                  style={{ width: "100%", padding: "8px 0", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(50,200,130,0.3)", background: "rgba(50,200,130,0.06)", color: "#50c882", cursor: "pointer", fontFamily: "inherit", marginTop: 2, transition: "all 0.2s" }}>
                  👁 预览蔓延范围
                </button>
              </div>}
            </SectionCard>

            {/* Section: Eraser */}
            <SectionCard>
              <Toggle on={eraserOn} setOn={v => { setEraserOn(v); if (v) { setPicking(false); setEsPicking(false); setShowOv(false); } }} label="🧽 橡皮擦" tag={eraserOn ? "画笔擦除" : null} />
              {eraserOn && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(255,100,130,0.06)", border: "1px solid rgba(255,100,130,0.15)", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: "#ff6480", lineHeight: 1.5 }}>
                    在预览画布上按住拖动来擦除不需要的部分，擦除部分会变为透明。
                  </div>
                </div>
                <Slider label="画笔大小" value={eraserSize} onChange={setEraserSize} min={3} max={60} suffix="px" />
                {eraserMasks[selIdx]?.length > 0 && (
                  <button id="btn-undo-eraser" onClick={() => setEraserMasks(p => ({ ...p, [selIdx]: [] }))}
                    style={{ width: "100%", padding: "8px 0", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(255,100,130,0.3)", background: "rgba(255,100,130,0.06)", color: "#ff6480", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s" }}>
                    撤销全部擦除
                  </button>
                )}
              </div>}
            </SectionCard>

            {/* Reset button */}
            <button id="btn-reset-all" onClick={resetAll} style={{
              width: "100%", padding: "10px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
              border: "1.5px solid rgba(255,100,80,0.25)", background: "rgba(255,100,80,0.06)",
              color: "#ff8866", cursor: "pointer", fontFamily: "inherit", marginTop: 4, transition: "all 0.2s",
            }}
            onMouseEnter={e => { e.target.style.background = "rgba(255,100,80,0.15)"; e.target.style.borderColor = "rgba(255,100,80,0.4)"; }}
            onMouseLeave={e => { e.target.style.background = "rgba(255,100,80,0.06)"; e.target.style.borderColor = "rgba(255,100,80,0.25)"; }}
            >🔄 重置所有设置</button>

            {/* Workflow tips */}
            <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(168,130,255,0.04)", border: "1px solid rgba(168,130,255,0.08)", marginTop: 12 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: "#a882ff", marginBottom: 4 }}>💡 工作流程</div>
              <div style={{ fontSize: 10, color: "#887ea0", lineHeight: 1.8 }}>
                1. 开启需要的功能，调整参数<br />
                2.「取色」选背景色 /「吸色」选蔓延色<br />
                3.「预览去除范围」查看红色标注<br />
                4. 用「橡皮擦」手动清除残留<br />
                5.「处理当前」确认 →「全部处理」→ 保存
              </div>
            </div>
          </div>
        </div>

        {/* ─── Right Panel: Preview ─── */}
        <div ref={previewContainerRef} style={{
          flex: 1, display: "flex", flexDirection: "column", overflow: "hidden",
          background: "linear-gradient(180deg, rgba(26,21,37,0.3), transparent)",
        }}>
          {!files.length ? (
            /* Empty state */
            <div onClick={() => inputRef.current?.click()} style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "all 0.3s",
            }}
            onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}
            >
              <div style={{ fontSize: 72, opacity: 0.15, marginBottom: 20 }}>🎨</div>
              <div style={{ fontSize: 18, color: "#665a7a", fontWeight: 700, marginBottom: 8 }}>拖放图片到此处</div>
              <div style={{ fontSize: 13, color: "#4a4260" }}>或点击左侧「添加图片」按钮</div>
              <div style={{ fontSize: 12, color: "#3d374f", marginTop: 6 }}>支持 PNG / JPG / WebP，可批量</div>
            </div>
          ) : (
            <>
              {/* Canvas area */}
              <div style={{
                flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
                padding: 16, position: "relative", minHeight: 0,
                background: "rgba(0,0,0,0.15)", borderRadius: 0,
              }}
              onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}
              >
                {/* Status overlays */}
                {anyPicking && (
                  <div style={{
                    position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 5,
                    padding: "8px 20px", borderRadius: 16, background: "rgba(168,130,255,0.92)", color: "#fff",
                    fontSize: 13, fontWeight: 600, backdropFilter: "blur(4px)",
                    boxShadow: "0 4px 20px rgba(168,130,255,0.3)", animation: "glow 2s infinite",
                  }}>
                    {esPicking ? "🎯 点击图片选取蔓延色" : "🎯 点击图片选取背景色"}
                  </div>
                )}
                {showOv && (
                  <div style={{
                    position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 5,
                    padding: "8px 18px", borderRadius: 16, background: "rgba(255,80,100,0.88)",
                    color: "#fff", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 8,
                    backdropFilter: "blur(4px)", boxShadow: "0 4px 20px rgba(255,80,100,0.25)",
                  }}>
                    <span>红色 = 将移除</span>
                    <span style={{ opacity: 0.5 }}>|</span>
                    <span>容差: {bgTol}</span>
                    <span style={{ opacity: 0.5 }}>|</span>
                    <span style={{ fontSize: 11, opacity: 0.8 }}>滚轮微调</span>
                    <span onClick={() => setShowOv(false)} style={{ cursor: "pointer", fontSize: 16, marginLeft: 4, lineHeight: 1, opacity: 0.8 }}
                      onMouseEnter={e => e.target.style.opacity = 1} onMouseLeave={e => e.target.style.opacity = 0.8}>✕</span>
                  </div>
                )}
                {eraserOn && !anyPicking && !showOv && (
                  <div style={{
                    position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 5,
                    padding: "8px 18px", borderRadius: 16, background: "rgba(255,100,130,0.88)",
                    color: "#fff", fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 10,
                    backdropFilter: "blur(4px)", boxShadow: "0 4px 20px rgba(255,100,130,0.25)",
                  }}>
                    <span>🧽 橡皮擦模式</span>
                    <span style={{ fontSize: 11, opacity: 0.8 }}>画笔: {eraserSize}px</span>
                    <span onClick={() => setEraserOn(false)} style={{ cursor: "pointer", fontSize: 16, lineHeight: 1, opacity: 0.8 }}
                      onMouseEnter={e => e.target.style.opacity = 1} onMouseLeave={e => e.target.style.opacity = 0.8}>✕</span>
                  </div>
                )}
                <canvas ref={cvRef}
                  style={{
                    maxWidth: "100%", maxHeight: "100%", imageRendering: "pixelated", borderRadius: 8, display: "block",
                    cursor: eraserOn ? "crosshair" : anyPicking ? "crosshair" : "default",
                    boxShadow: eraserOn ? "0 0 0 2px rgba(255,100,130,0.6), 0 8px 32px rgba(0,0,0,0.3)" : anyPicking ? "0 0 0 2px #a882ff, 0 8px 32px rgba(0,0,0,0.3)" : showOv ? "0 0 0 2px rgba(255,80,100,0.5), 0 8px 32px rgba(0,0,0,0.3)" : "0 8px 32px rgba(0,0,0,0.3)",
                    transition: "box-shadow 0.3s",
                  }}
                  onClick={!eraserOn ? pickColor : undefined}
                  onWheel={onWheel}
                  onMouseDown={eraserOn ? eraserDown : undefined}
                  onMouseMove={eraserOn ? eraserMove : undefined}
                  onMouseUp={eraserOn ? eraserUp : undefined}
                  onMouseLeave={eraserOn ? eraserUp : undefined}
                />
              </div>

              {/* Bottom bar: status + action buttons */}
              <div style={{
                padding: "10px 20px", flexShrink: 0,
                borderTop: "1px solid rgba(168,130,255,0.08)",
                display: "flex", alignItems: "center", gap: 10,
                background: "rgba(15,13,23,0.5)", backdropFilter: "blur(8px)",
              }}>
                {/* Active features tags */}
                <div style={{ flex: 1, display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
                  {enPx && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 8, background: "rgba(168,130,255,0.1)", color: "#a882ff" }}>像素化 {pxSize}px</span>}
                  {enBg && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 8, background: "rgba(130,200,255,0.1)", color: "#82c8ff" }}>去背景 <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: bgCol, verticalAlign: "middle", border: "1px solid rgba(255,255,255,0.2)" }} /> 容差{bgTol}</span>}
                  {enWm && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 8, background: "rgba(255,180,50,0.1)", color: "#ffb432" }}>去水印</span>}
                  {enEs && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 8, background: "rgba(50,200,130,0.1)", color: "#50c882" }}>蔓延去色 <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: esCol, verticalAlign: "middle", border: "1px solid rgba(255,255,255,0.2)" }} /></span>}
                  {eraserMasks[selIdx]?.length > 0 && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 8, background: "rgba(255,100,130,0.1)", color: "#ff6480" }}>🧽 已擦除</span>}
                  {curFile && <span style={{ fontSize: 10, color: "#665a7a", marginLeft: 4 }}>{curFile.name} ({curFile.w}×{curFile.h})</span>}
                </div>

                {/* Action buttons */}
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button id="btn-process-current" onClick={runPreview} disabled={processing} style={{
                    padding: "8px 18px", borderRadius: 8, border: "1.5px solid rgba(168,130,255,0.3)",
                    background: "rgba(168,130,255,0.08)", color: "#c4b8e0", fontSize: 12, fontWeight: 600,
                    cursor: "pointer", fontFamily: "inherit", opacity: processing ? 0.5 : 1, transition: "all 0.2s",
                  }}
                  onMouseEnter={e => { if (!processing) e.target.style.background = "rgba(168,130,255,0.18)"; }}
                  onMouseLeave={e => { e.target.style.background = "rgba(168,130,255,0.08)"; }}
                  >▶ 处理当前</button>
                  <button id="btn-process-all" onClick={runAll} disabled={processing} style={{
                    padding: "8px 18px", borderRadius: 8, border: "none",
                    background: processing ? "rgba(168,130,255,0.3)" : "linear-gradient(135deg,#a882ff,#8860e6)",
                    color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
                    boxShadow: processing ? "none" : "0 4px 16px rgba(168,130,255,0.3)",
                  }}>{processing && progText ? progText : `⚡ 全部 (${files.length})`}</button>
                  {curFile?.out && (
                    <button id="btn-save-current" onClick={dlOne} style={{
                      padding: "8px 18px", borderRadius: 8,
                      border: "1.5px solid rgba(130,255,200,0.3)", background: "rgba(130,255,200,0.06)",
                      color: "#82ffc8", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
                    }}
                    onMouseEnter={e => { e.target.style.background = "rgba(130,255,200,0.15)"; }}
                    onMouseLeave={e => { e.target.style.background = "rgba(130,255,200,0.06)"; }}
                    >💾 保存</button>
                  )}
                  {pCount > 1 && (
                    <button id="btn-save-all" onClick={dlAll} style={{
                      padding: "8px 18px", borderRadius: 8,
                      border: "1.5px solid rgba(130,255,200,0.3)", background: "rgba(130,255,200,0.08)",
                      color: "#82ffc8", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
                    }}
                    onMouseEnter={e => { e.target.style.background = "rgba(130,255,200,0.15)"; }}
                    onMouseLeave={e => { e.target.style.background = "rgba(130,255,200,0.08)"; }}
                    >💾 全部 ({pCount})</button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
