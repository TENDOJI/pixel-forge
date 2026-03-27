import { useState, useRef, useCallback, useEffect } from "react";
import {
  readFile, loadImg, pixelate, removeBg, removeWM,
  edgeSpreadRemove, drawPreview, buildOverlay,
} from "./utils";

// ── Tiny UI components ──
const Pill = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    padding: "7px 18px", borderRadius: 20, fontSize: 13, fontWeight: 600,
    border: active ? "1.5px solid #a882ff" : "1.5px solid rgba(255,255,255,0.1)",
    background: active ? "rgba(168,130,255,0.18)" : "rgba(255,255,255,0.04)",
    color: active ? "#d4c8f0" : "#665a7a", cursor: "pointer", fontFamily: "inherit",
  }}>{children}</button>
);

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

// ── Main App ──
export default function App() {
  const [files, setFiles] = useState([]);
  const [selIdx, setSelIdx] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [progText, setProgText] = useState("");
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState("preview");

  // Pixelate
  const [enPx, setEnPx] = useState(true);
  const [pxSize, setPxSize] = useState(4);
  const [outScale, setOutScale] = useState(1);

  // Background removal
  const [enBg, setEnBg] = useState(true);
  const [bgCol, setBgCol] = useState("#ffffff");
  const [bgTol, setBgTol] = useState(50);
  const [picking, setPicking] = useState(false);
  const [showOv, setShowOv] = useState(false);

  // Watermark
  const [enWm, setEnWm] = useState(false);
  const [wmStr, setWmStr] = useState(30);
  const [wmLight, setWmLight] = useState(true);

  // Edge-spread removal (new)
  const [enEs, setEnEs] = useState(false);
  const [esCol, setEsCol] = useState("#ffffff");
  const [esTol, setEsTol] = useState(45);
  const [esPicking, setEsPicking] = useState(false);

  // Eraser tool (new)
  const [eraserOn, setEraserOn] = useState(false);
  const [eraserSize, setEraserSize] = useState(12);
  const eraserPainting = useRef(false);
  // Store eraser strokes per file index: { [idx]: [{x,y,r},...] }
  const [eraserMasks, setEraserMasks] = useState({});

  const cvRef = useRef(null);
  const inputRef = useRef(null);

  const show = (m, d = 2200) => { setToast(m); setTimeout(() => setToast(null), d); };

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

  // ── Preview draw ──
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv || !files.length || tab !== "preview") return;
    const f = files[selIdx]; if (!f) return;

    const drawWithEraser = (cvs) => {
      // Draw eraser strokes (make transparent)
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
        drawPreview(cv, img);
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
      img.onload = () => { drawPreview(cv, img); drawWithEraser(cv); };
      img.src = src;
    }
  }, [files, selIdx, tab, showOv, bgCol, bgTol, enBg, enWm, wmStr, wmLight, enEs, esCol, esTol, eraserMasks]);

  // ── Color pick (for bg removal OR edge-spread) ──
  const pickColor = useCallback((e) => {
    if (!picking && !esPicking) return;
    if (eraserOn) return;
    const cv = cvRef.current; if (!cv) return;
    e.preventDefault(); e.stopPropagation();
    const rect = cv.getBoundingClientRect();
    let cx, cy;
    if (e.changedTouches?.length) { cx = e.changedTouches[0].clientX; cy = e.changedTouches[0].clientY; }
    else { cx = e.clientX; cy = e.clientY; }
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
    let cx, cy;
    if (e.touches?.length) { cx = e.touches[0].clientX; cy = e.touches[0].clientY; }
    else { cx = e.clientX; cy = e.clientY; }
    // Map to original image coordinates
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

  // ── Save panel ──
  const [saveImages, setSaveImages] = useState(null);
  const dlOne = () => {
    const f = files[selIdx]; if (!f?.out) { show("请先处理图片"); return; }
    setSaveImages([{ name: f.name, dataUrl: f.out }]);
  };
  const dlAll = () => {
    const done = files.filter(f => f.out);
    if (!done.length) { show("没有已处理的图片"); return; }
    setSaveImages(done.map(f => ({ name: f.name, dataUrl: f.out })));
  };

  const resetOut = () => setFiles(p => p.map(f => ({ ...f, out: null })));
  const pCount = files.filter(f => f.out).length;
  const curFile = files[selIdx];
  const anyPicking = picking || esPicking;

  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(160deg, #1a1525, #0f0d17, #1a1328)",
      color: "#e0d8f0", fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      display: "flex", flexDirection: "column",
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-thumb { background: rgba(168,130,255,0.25); border-radius: 2px; }
        input[type="range"] { -webkit-appearance: none; appearance: none; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 50%; background: #a882ff; cursor: pointer; margin-top: -8px; }
        input[type="range"]::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: rgba(168,130,255,0.2); }
        @keyframes fadeIn { from{opacity:0;transform:translateX(-50%) translateY(-8px)}to{opacity:1;transform:translateX(-50%) translateY(0)} }
        @keyframes pulse { 0%,100%{box-shadow:0 0 0 0 rgba(168,130,255,0.4)} 50%{box-shadow:0 0 0 8px rgba(168,130,255,0)} }
      `}</style>

      {toast && (
        <div style={{
          position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 999,
          padding: "8px 20px", borderRadius: 20, background: "rgba(40,32,60,0.95)",
          border: "1px solid rgba(168,130,255,0.3)", color: "#c4b8e0",
          fontSize: 13, fontWeight: 600, backdropFilter: "blur(8px)", animation: "fadeIn 0.2s", pointerEvents: "none",
        }}>{toast}</div>
      )}

      {/* Save panel overlay */}
      {saveImages && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 900,
          background: "rgba(10,8,18,0.95)", backdropFilter: "blur(8px)",
          display: "flex", flexDirection: "column", overflow: "hidden",
        }}>
          <div style={{ padding: "14px 16px", borderBottom: "1px solid rgba(168,130,255,0.15)", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <button onClick={() => setSaveImages(null)} style={{ padding: "6px 14px", borderRadius: 8, border: "1.5px solid rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.1)", color: "#c4b8e0", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>← 返回</button>
            <div style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#e0d8f0" }}>保存图片</div>
              <div style={{ fontSize: 11, color: "#887ea0" }}>{saveImages.length} 张</div>
            </div>
            <div style={{ width: 65 }} />
          </div>
          <div style={{ padding: "10px 16px", flexShrink: 0, background: "rgba(130,255,200,0.06)", borderBottom: "1px solid rgba(130,255,200,0.1)" }}>
            <div style={{ fontSize: 13, color: "#82ffc8", fontWeight: 600, textAlign: "center" }}>📱 长按图片 → 选择「添加到照片」或「存储图像」</div>
          </div>
          <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch", padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
            {saveImages.map((si, i) => (
              <div key={i} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 11, color: "#887ea0", marginBottom: 6 }}>{si.name.replace(/\.[^.]+$/, "")}_px.png</div>
                <img src={si.dataUrl} alt={si.name} style={{ maxWidth: "100%", maxHeight: 400, imageRendering: "pixelated", borderRadius: 8, background: "repeating-conic-gradient(rgba(255,255,255,0.06) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px", border: "1px solid rgba(168,130,255,0.2)" }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(168,130,255,0.1)", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <span style={{ fontSize: 22 }}>🧱</span>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 17, fontWeight: 800, background: "linear-gradient(135deg,#c4b8e0,#a882ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Pixel Forge</h1>
          <p style={{ fontSize: 10, color: "#665a7a" }}>像素化 · 抠图 · 去水印 · 蔓延去色 · 橡皮擦</p>
        </div>
        {files.length > 0 && <span style={{ fontSize: 11, color: "#665a7a" }}>{files.length}张 · {pCount}处理</span>}
      </div>

      {/* Upload */}
      <div style={{ padding: "10px 16px 6px", flexShrink: 0 }}>
        <button onClick={() => inputRef.current?.click()} style={{
          width: "100%", padding: 12, borderRadius: 10,
          border: "1.5px dashed rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.06)",
          color: "#a882ff", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
        }}>+ 添加图片</button>
        <input ref={inputRef} type="file" multiple accept="image/*" style={{ display: "none" }}
          onChange={e => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ""; }} />
      </div>

      {/* File chips */}
      {files.length > 0 && (
        <div style={{ padding: "4px 16px 8px", display: "flex", gap: 6, overflowX: "auto", flexShrink: 0, WebkitOverflowScrolling: "touch" }}>
          {files.map((f, i) => (
            <div key={i} onClick={() => { setSelIdx(i); setShowOv(false); }} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "4px 8px 4px 4px",
              borderRadius: 8, cursor: "pointer", flexShrink: 0,
              background: i === selIdx ? "rgba(168,130,255,0.18)" : "rgba(255,255,255,0.04)",
              border: i === selIdx ? "1.5px solid rgba(168,130,255,0.4)" : "1.5px solid rgba(255,255,255,0.06)",
            }}>
              <img src={f.thumb} alt="" style={{ width: 30, height: 30, borderRadius: 4, imageRendering: "pixelated" }} />
              <div style={{ maxWidth: 70 }}>
                <div style={{ fontSize: 10, color: "#d0c8e0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                <div style={{ fontSize: 9, color: f.out ? "#82ffc8" : "#665a7a" }}>{f.out ? "✓" : `${f.w}×${f.h}`}</div>
              </div>
              <span onClick={e => { e.stopPropagation(); rmFile(i); }} style={{ color: "#665a7a", fontSize: 14, cursor: "pointer", lineHeight: 1 }}>×</span>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      {files.length > 0 && (
        <div style={{ display: "flex", gap: 8, padding: "0 16px 10px", flexShrink: 0 }}>
          <Pill active={tab === "preview"} onClick={() => setTab("preview")}>预览</Pill>
          <Pill active={tab === "settings"} onClick={() => setTab("settings")}>设置</Pill>
        </div>
      )}

      {/* Content */}
      <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch" }}>
        {!files.length ? (
          <div onClick={() => inputRef.current?.click()} style={{ padding: "60px 30px", textAlign: "center", cursor: "pointer" }}>
            <div style={{ fontSize: 50, opacity: 0.3, marginBottom: 12 }}>🎨</div>
            <div style={{ fontSize: 15, color: "#665a7a", fontWeight: 600, marginBottom: 6 }}>点击添加图片开始</div>
            <div style={{ fontSize: 12, color: "#4a4260" }}>PNG / JPG / WebP，支持批量</div>
          </div>
        ) : tab === "preview" ? (
          <div style={{ padding: "0 16px 20px" }}>
            {/* Canvas area */}
            <div style={{
              background: "rgba(0,0,0,0.25)", borderRadius: 12, padding: 8,
              display: "flex", justifyContent: "center", alignItems: "center", minHeight: 180, position: "relative",
            }}>
              {anyPicking && (
                <div style={{ position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 5, padding: "5px 14px", borderRadius: 14, background: "rgba(168,130,255,0.9)", color: "#fff", fontSize: 12, fontWeight: 600 }}>
                  {esPicking ? "点击图片选取蔓延色" : "点击图片选取背景色"}
                </div>
              )}
              {showOv && (
                <div style={{
                  position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 5,
                  padding: "5px 12px", borderRadius: 14, background: "rgba(255,80,100,0.85)",
                  color: "#fff", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, maxWidth: "90%",
                }}>
                  <span>红色=将移除</span>
                  <span style={{ opacity: 0.7 }}>|</span>
                  <span>容差:{bgTol}</span>
                  <span onClick={() => setShowOv(false)} style={{ cursor: "pointer", fontSize: 15, marginLeft: 4, lineHeight: 1 }}>✕</span>
                </div>
              )}
              {eraserOn && !anyPicking && !showOv && (
                <div style={{
                  position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 5,
                  padding: "5px 14px", borderRadius: 14, background: "rgba(255,100,130,0.85)",
                  color: "#fff", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 8,
                }}>
                  <span>🧽 橡皮擦模式</span>
                  <span style={{ fontSize: 10, opacity: 0.8 }}>画笔:{eraserSize}px</span>
                  <span onClick={() => setEraserOn(false)} style={{ cursor: "pointer", fontSize: 15, lineHeight: 1 }}>✕</span>
                </div>
              )}
              <canvas ref={cvRef}
                style={{
                  maxWidth: "100%", maxHeight: 340, imageRendering: "pixelated", borderRadius: 8, display: "block",
                  cursor: eraserOn ? "crosshair" : anyPicking ? "crosshair" : "default",
                  boxShadow: eraserOn ? "0 0 0 2px rgba(255,100,130,0.6)" : anyPicking ? "0 0 0 2px #a882ff" : showOv ? "0 0 0 2px rgba(255,80,100,0.5)" : "none",
                  touchAction: eraserOn ? "none" : "auto",
                }}
                onClick={!eraserOn ? pickColor : undefined}
                onTouchEnd={!eraserOn ? pickColor : undefined}
                onWheel={onWheel}
                onMouseDown={eraserOn ? eraserDown : undefined}
                onMouseMove={eraserOn ? eraserMove : undefined}
                onMouseUp={eraserOn ? eraserUp : undefined}
                onMouseLeave={eraserOn ? eraserUp : undefined}
                onTouchStart={eraserOn ? eraserDown : undefined}
                onTouchMove={eraserOn ? eraserMove : undefined}
                onTouchEnd2={eraserOn ? eraserUp : undefined}
              />
            </div>

            {/* Active features tags */}
            <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
              {enPx && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "rgba(168,130,255,0.12)", color: "#a882ff" }}>像素化 {pxSize}px</span>}
              {enBg && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "rgba(130,200,255,0.12)", color: "#82c8ff" }}>去背景 <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: bgCol, verticalAlign: "middle", border: "1px solid rgba(255,255,255,0.2)" }} /> 容差{bgTol}</span>}
              {enWm && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "rgba(255,180,50,0.15)", color: "#ffb432" }}>去水印 强度{wmStr}</span>}
              {enEs && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "rgba(50,200,130,0.15)", color: "#50c882" }}>蔓延去色 <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: esCol, verticalAlign: "middle", border: "1px solid rgba(255,255,255,0.2)" }} /> 容差{esTol}</span>}
              {eraserMasks[selIdx]?.length > 0 && <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 10, background: "rgba(255,100,130,0.12)", color: "#ff6480" }}>🧽 已擦除</span>}
            </div>

            {/* Eraser / Edge-spread quick controls in preview */}
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              <button onClick={() => { setEraserOn(!eraserOn); setPicking(false); setEsPicking(false); setShowOv(false); }} style={{
                padding: "7px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                border: eraserOn ? "1.5px solid rgba(255,100,130,0.5)" : "1.5px solid rgba(255,255,255,0.1)",
                background: eraserOn ? "rgba(255,100,130,0.15)" : "rgba(255,255,255,0.04)",
                color: eraserOn ? "#ff6480" : "#887ea0",
              }}>🧽 {eraserOn ? "关闭橡皮擦" : "橡皮擦"}</button>
              {eraserOn && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="range" min={3} max={60} value={eraserSize} onChange={e => setEraserSize(Number(e.target.value))}
                    style={{ width: 80, height: 6, appearance: "none", WebkitAppearance: "none", background: "rgba(255,100,130,0.3)", borderRadius: 3, outline: "none" }} />
                  <span style={{ fontSize: 11, color: "#ff6480", fontFamily: "monospace" }}>{eraserSize}px</span>
                </div>
              )}
              {eraserMasks[selIdx]?.length > 0 && (
                <button onClick={() => setEraserMasks(p => ({ ...p, [selIdx]: [] }))} style={{
                  padding: "7px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  border: "1.5px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#887ea0",
                }}>撤销擦除</button>
              )}
            </div>

            {/* Overlay controls */}
            {showOv && (
              <div style={{ marginTop: 8, padding: "10px 14px", borderRadius: 10, background: "rgba(255,80,100,0.08)", border: "1px solid rgba(255,80,100,0.2)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#ff8888" }}>背景色</span>
                  <div style={{ width: 24, height: 24, borderRadius: 6, background: bgCol, border: "1px solid rgba(255,255,255,0.2)" }} />
                  <span style={{ fontSize: 11, color: "#887ea0", fontFamily: "monospace" }}>{bgCol}</span>
                  <button onClick={() => { setPicking(true); setEsPicking(false); }} style={{
                    marginLeft: "auto", padding: "5px 10px", borderRadius: 6, fontSize: 11,
                    border: "1px solid rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.1)",
                    color: "#c4b8e0", cursor: "pointer", fontFamily: "inherit",
                  }}>重新取色</button>
                </div>
                <Slider label="容差" value={bgTol} onChange={setBgTol} min={5} max={150} />
                <div style={{ fontSize: 10, color: "#887ea0" }}>电脑端滚轮微调 · 手机端拖滑条</div>
              </div>
            )}

            {/* Process / download buttons */}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={runPreview} disabled={processing} style={{
                flex: 1, padding: "12px 0", borderRadius: 10, border: "1.5px solid rgba(168,130,255,0.3)",
                background: "rgba(168,130,255,0.1)", color: "#c4b8e0", fontSize: 13, fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit", opacity: processing ? 0.5 : 1,
              }}>▶ 预览当前</button>
              <button onClick={runAll} disabled={processing} style={{
                flex: 1, padding: "12px 0", borderRadius: 10, border: "none",
                background: processing ? "rgba(168,130,255,0.3)" : "linear-gradient(135deg,#a882ff,#8860e6)",
                color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              }}>{processing && progText ? progText : `⚡ 全部 (${files.length})`}</button>
            </div>

            {pCount > 0 && (
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {curFile?.out && (
                  <button onClick={dlOne} style={{
                    flex: 1, padding: "11px 0", borderRadius: 10,
                    border: "1.5px solid rgba(130,255,200,0.3)", background: "rgba(130,255,200,0.08)",
                    color: "#82ffc8", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  }}>💾 保存当前</button>
                )}
                <button onClick={dlAll} style={{
                  flex: 1, padding: "11px 0", borderRadius: 10,
                  border: "1.5px solid rgba(130,255,200,0.3)", background: "rgba(130,255,200,0.1)",
                  color: "#82ffc8", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                }}>💾 保存全部 ({pCount})</button>
              </div>
            )}
          </div>
        ) : (
          /* ═══ Settings Tab ═══ */
          <div style={{ padding: "0 16px 24px" }}>
            {/* Pixelate */}
            <div style={{ marginBottom: 20 }}>
              <Toggle on={enPx} setOn={v => { setEnPx(v); resetOut(); }} label="像素化" />
              {enPx && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <Slider label="像素块大小" value={pxSize} onChange={v => { setPxSize(v); resetOut(); }} min={2} max={32} suffix="px" />
                <Slider label="输出缩放" value={outScale} onChange={v => { setOutScale(v); resetOut(); }} min={0.25} max={2} step={0.25} suffix="x" />
                <div style={{ fontSize: 11, color: "#665a7a", lineHeight: 1.5 }}>缩小后最近邻插值放大，消除抗锯齿</div>
              </div>}
            </div>

            {/* Background removal */}
            <div style={{ marginBottom: 20 }}>
              <Toggle on={enBg} setOn={v => { setEnBg(v); resetOut(); }} label="去背景" />
              {enBg && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#887ea0" }}>背景色</span>
                  <input type="color" value={bgCol} onChange={e => { setBgCol(e.target.value); resetOut(); }}
                    style={{ width: 36, height: 36, border: "2px solid rgba(168,130,255,0.3)", borderRadius: 8, cursor: "pointer", padding: 0, background: "none" }} />
                  <button onClick={() => { setPicking(true); setEsPicking(false); setTab("preview"); show("在预览图上点击取色"); }}
                    style={{ padding: "8px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1.5px solid rgba(168,130,255,0.3)", background: "rgba(168,130,255,0.1)", color: "#c4b8e0", cursor: "pointer", fontFamily: "inherit" }}>🎯 取色</button>
                  <div style={{ width: 24, height: 24, borderRadius: 6, background: bgCol, border: "1px solid rgba(255,255,255,0.15)" }} />
                </div>
                <Slider label="容差" value={bgTol} onChange={v => { setBgTol(v); resetOut(); }} min={5} max={150} />
                <button onClick={() => { setShowOv(true); setTab("preview"); }}
                  style={{ width: "100%", padding: "10px 0", borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1.5px solid rgba(255,80,100,0.3)", background: "rgba(255,80,100,0.08)", color: "#ff8888", cursor: "pointer", fontFamily: "inherit", marginTop: 4 }}>
                  👁 预览去除范围
                </button>
              </div>}
            </div>

            {/* Watermark */}
            <div style={{ marginBottom: 20 }}>
              <Toggle on={enWm} setOn={v => { setEnWm(v); resetOut(); }} label="去水印" tag={enWm ? "移除亮色/低饱和像素" : null} />
              {enWm && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(255,180,50,0.1)", border: "1px solid rgba(255,180,50,0.2)", marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: "#ffb432", lineHeight: 1.5 }}>
                    ⚠️ 去水印会移除图中亮色/低饱和度像素（包括白色区域）。
                  </div>
                </div>
                <Slider label="强度" value={wmStr} onChange={v => { setWmStr(v); resetOut(); }} min={5} max={80} />
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#887ea0", cursor: "pointer" }}>
                  <input type="checkbox" checked={wmLight} onChange={e => { setWmLight(e.target.checked); resetOut(); }} style={{ accentColor: "#a882ff", width: 18, height: 18 }} />
                  仅浅色水印
                </label>
              </div>}
            </div>

            {/* Edge-spread color removal (NEW) */}
            <div style={{ marginBottom: 20 }}>
              <Toggle on={enEs} setOn={v => { setEnEs(v); resetOut(); }} label="吸色蔓延去色" tag={enEs ? "从边缘内蔓延" : null} />
              {enEs && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(50,200,130,0.08)", border: "1px solid rgba(50,200,130,0.2)", marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: "#50c882", lineHeight: 1.5 }}>
                    💡 在图片上点选目标颜色，算法从图片边缘开始向内蔓延，移除所有匹配颜色的连通区域。适合去除复杂背景。
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#887ea0" }}>蔓延色</span>
                  <input type="color" value={esCol} onChange={e => { setEsCol(e.target.value); resetOut(); }}
                    style={{ width: 36, height: 36, border: "2px solid rgba(50,200,130,0.3)", borderRadius: 8, cursor: "pointer", padding: 0, background: "none" }} />
                  <button onClick={() => { setEsPicking(true); setPicking(false); setTab("preview"); show("在预览图上点击取蔓延色"); }}
                    style={{ padding: "8px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1.5px solid rgba(50,200,130,0.3)", background: "rgba(50,200,130,0.08)", color: "#50c882", cursor: "pointer", fontFamily: "inherit" }}>🎯 吸色</button>
                  <div style={{ width: 24, height: 24, borderRadius: 6, background: esCol, border: "1px solid rgba(255,255,255,0.15)" }} />
                </div>
                <Slider label="蔓延容差" value={esTol} onChange={v => { setEsTol(v); resetOut(); }} min={5} max={150} />
                <button onClick={() => { setShowOv(true); setTab("preview"); }}
                  style={{ width: "100%", padding: "10px 0", borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1.5px solid rgba(50,200,130,0.3)", background: "rgba(50,200,130,0.08)", color: "#50c882", cursor: "pointer", fontFamily: "inherit", marginTop: 4 }}>
                  👁 预览蔓延范围
                </button>
              </div>}
            </div>

            {/* Eraser (NEW) */}
            <div style={{ marginBottom: 20 }}>
              <Toggle on={eraserOn} setOn={v => { setEraserOn(v); if (v) { setTab("preview"); setPicking(false); setEsPicking(false); setShowOv(false); } }} label="🧽 橡皮擦" tag={eraserOn ? "画笔擦除" : null} />
              {eraserOn && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ padding: "8px 10px", borderRadius: 8, background: "rgba(255,100,130,0.08)", border: "1px solid rgba(255,100,130,0.2)", marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: "#ff6480", lineHeight: 1.5 }}>
                    在预览画布上按住拖动来擦除不需要的部分，擦除部分会变为透明。
                  </div>
                </div>
                <Slider label="画笔大小" value={eraserSize} onChange={setEraserSize} min={3} max={60} suffix="px" />
                {eraserMasks[selIdx]?.length > 0 && (
                  <button onClick={() => setEraserMasks(p => ({ ...p, [selIdx]: [] }))}
                    style={{ width: "100%", padding: "10px 0", borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1.5px solid rgba(255,100,130,0.3)", background: "rgba(255,100,130,0.08)", color: "#ff6480", cursor: "pointer", fontFamily: "inherit" }}>
                    撤销全部擦除
                  </button>
                )}
              </div>}
            </div>

            {/* Tips */}
            <div style={{ padding: 12, borderRadius: 10, background: "rgba(168,130,255,0.06)", border: "1px solid rgba(168,130,255,0.1)" }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#a882ff", marginBottom: 4 }}>💡 工作流程</div>
              <div style={{ fontSize: 11, color: "#887ea0", lineHeight: 1.7 }}>
                1. 开启需要的功能，调整参数<br />
                2. 「取色」选背景色 / 「吸色」选蔓延色<br />
                3. 「预览去除范围」查看红色标注<br />
                4. 用「橡皮擦」手动清除残留<br />
                5. 「预览当前」确认 → 「全部处理」→ 保存
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
