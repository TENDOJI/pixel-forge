import { useState, useRef, useCallback, useEffect } from "react";
import { readFile, loadImg, processToCanvas } from "./utils";

// ── Tiny UI components ──
const Slider = ({ label, value, onChange, min, max, step = 1, suffix = "" }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#887ea0", marginBottom: 5 }}>
      <span>{label}</span><span style={{ color: "#c4b8e0", fontFamily: "monospace" }}>{value}{suffix}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(Number(e.target.value))}
      style={{ width: "100%", height: 6, appearance: "none", WebkitAppearance: "none", background: "rgba(168,130,255,0.2)", borderRadius: 3, outline: "none", cursor: "pointer" }} />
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

const ToolButton = ({ active, icon, label, onClick }) => (
  <button onClick={onClick} style={{
    flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
    padding: "8px 4px", borderRadius: 10, fontSize: 11, fontWeight: 600, cursor: "pointer",
    background: active ? "rgba(168,130,255,0.15)" : "rgba(255,255,255,0.04)",
    border: active ? "1.5px solid rgba(168,130,255,0.5)" : "1.5px solid rgba(255,255,255,0.1)",
    color: active ? "#ebdfff" : "#887ea0",
    transition: "all 0.2s", fontFamily: "inherit"
  }}>
    <span style={{ fontSize: 18 }}>{icon}</span> {label}
  </button>
);

const DEFAULTS = {
  enPx: true, pxSize: 4, outScale: 1,
  enQuantize: false, qLevels: 4,
  enBg: false, bgColors: ["#ffffff"], bgTol: 50,
  enEs: false, esTol: 45,
  enDefringe: false, defringeColors: ["#ffffff"], defringeTol: 50, defringeThin: 1,
  enWm: false, wmStr: 30, wmLight: true,
  eraserSize: 12,
  enLineArt: false, lineDarkness: 80,
  enOutline: false, outlineCol: "#000000",
};

// Math utils
const getNormRect = (r) => {
  if (!r) return null;
  return {
    x: r.w < 0 ? r.x + r.w : r.x,
    y: r.h < 0 ? r.y + r.h : r.y,
    w: Math.abs(r.w),
    h: Math.abs(r.h)
  };
};

export default function App() {
  const [files, setFiles] = useState([]);
  const [selIdx, setSelIdx] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [progText, setProgText] = useState("");
  const [toast, setToast] = useState(null);

  // Tools & Viewport state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [canvasMode, setCanvasMode] = useState('pan');

  // Settings
  const [enPx, setEnPx] = useState(DEFAULTS.enPx);
  const [pxSize, setPxSize] = useState(DEFAULTS.pxSize);
  const [outScale, setOutScale] = useState(DEFAULTS.outScale);
  
  const [enQuantize, setEnQuantize] = useState(DEFAULTS.enQuantize);
  const [qLevels, setQLevels] = useState(DEFAULTS.qLevels);
  
  const [enBg, setEnBg] = useState(DEFAULTS.enBg);
  const [bgColors, setBgColors] = useState(DEFAULTS.bgColors);
  const [bgTol, setBgTol] = useState(DEFAULTS.bgTol);
  
  const [enDefringe, setEnDefringe] = useState(DEFAULTS.enDefringe);
  const [defringeColors, setDefringeColors] = useState(DEFAULTS.defringeColors);
  const [defringeTol, setDefringeTol] = useState(DEFAULTS.defringeTol);
  const [defringeThin, setDefringeThin] = useState(DEFAULTS.defringeThin);
  
  const [enEs, setEnEs] = useState(DEFAULTS.enEs);
  const [esTol, setEsTol] = useState(DEFAULTS.esTol);

  const [enWm, setEnWm] = useState(DEFAULTS.enWm);
  const [wmStr, setWmStr] = useState(DEFAULTS.wmStr);
  const [wmLight, setWmLight] = useState(DEFAULTS.wmLight);
  
  const [eraserSize, setEraserSize] = useState(DEFAULTS.eraserSize);

  // Line Art & Outline
  const [enLineArt, setEnLineArt] = useState(DEFAULTS.enLineArt);
  const [lineDarkness, setLineDarkness] = useState(DEFAULTS.lineDarkness);
  const [enOutline, setEnOutline] = useState(DEFAULTS.enOutline);
  const [outlineCol, setOutlineCol] = useState(DEFAULTS.outlineCol);

  // Geometry / Mask Storage
  const [eraserMasks, setEraserMasks] = useState({});
  const [esSeeds, setEsSeeds] = useState({});
  const [wmRects, setWmRects] = useState({});
  const [draftWmRect, setDraftWmRect] = useState(null);

  // History System
  const [history, setHistory] = useState([]);
  const [hIndex, setHIndex] = useState(-1);
  const getSnapRef = useRef();

  // Refs
  const cvRef = useRef(null);
  const previewContainerRef = useRef(null);
  const inputRef = useRef(null);
  const requestRef = useRef();
  const isSpaceDown = useRef(false);
  const dragState = useRef({ type: null, startX: 0, startY: 0, initialPan: { x: 0, y: 0 } });

  const show = (m, d = 2200) => { setToast(m); setTimeout(() => setToast(null), d); };

  // Spacebar pan listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Space' && previewContainerRef.current) {
        if (!isSpaceDown.current) {
          isSpaceDown.current = true;
          previewContainerRef.current.style.cursor = 'grab';
        }
      }
    };
    const handleKeyUp = (e) => {
      if (e.code === 'Space' && previewContainerRef.current) {
        isSpaceDown.current = false;
        previewContainerRef.current.style.cursor = '';
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => { window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp); };
  }, []);

  // --- History Logic ---
  getSnapRef.current = () => ({
    enPx, pxSize, outScale, enQuantize, qLevels, enBg, bgColors, bgTol, 
    enDefringe, defringeColors, defringeTol, defringeThin, enWm, wmStr, wmLight, enEs, esTol, 
    eraserSize, enLineArt, lineDarkness, enOutline, outlineCol,
    eraserMasks, esSeeds, wmRects
  });

  const applySnap = (snap) => {
    setEnPx(snap.enPx); setPxSize(snap.pxSize); setOutScale(snap.outScale); setEnQuantize(snap.enQuantize); setQLevels(snap.qLevels);
    setEnBg(snap.enBg); setBgColors(snap.bgColors); setBgTol(snap.bgTol);
    setEnDefringe(snap.enDefringe); setDefringeColors(snap.defringeColors); setDefringeTol(snap.defringeTol); setDefringeThin(snap.defringeThin);
    setEnWm(snap.enWm); setWmStr(snap.wmStr); setWmLight(snap.wmLight); setEnEs(snap.enEs); setEsTol(snap.esTol);
    setEraserSize(snap.eraserSize); setEnLineArt(snap.enLineArt); setLineDarkness(snap.lineDarkness); setEnOutline(snap.enOutline); setOutlineCol(snap.outlineCol);
    setEraserMasks(snap.eraserMasks); setEsSeeds(snap.esSeeds); setWmRects(snap.wmRects);
  };

  const commitHistory = useCallback(() => {
    setTimeout(() => {
       const snap = getSnapRef.current();
       setHistory(prev => {
         const past = prev.slice(0, hIndex + 1);
         if (past.length > 0 && JSON.stringify(past[past.length-1]) === JSON.stringify(snap)) return prev;
         return [...past, JSON.parse(JSON.stringify(snap))];
       });
       setHIndex(p => p + 1);
    }, 60);
  }, [hIndex]);

  useEffect(() => { commitHistory(); }, []); // Init

  const undo = useCallback(() => {
    if (hIndex > 0) { applySnap(history[hIndex - 1]); setHIndex(hIndex - 1); show("↶ 撤回 (Undo)", 1000); }
  }, [hIndex, history]);

  const redo = useCallback(() => {
    if (hIndex < history.length - 1) { applySnap(history[hIndex + 1]); setHIndex(hIndex + 1); show("↷ 重做 (Redo)", 1000); }
  }, [hIndex, history]);

  useEffect(() => {
    const handleKey = (e) => {
      const isZ = e.key.toLowerCase() === 'z';
      const isY = e.key.toLowerCase() === 'y';
      if ((e.ctrlKey || e.metaKey) && isZ) {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if ((e.ctrlKey || e.metaKey) && isY) {
        e.preventDefault(); redo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [undo, redo]);
  // ---

  const resetAll = useCallback(() => {
    setEnPx(DEFAULTS.enPx); setPxSize(DEFAULTS.pxSize); setOutScale(DEFAULTS.outScale);
    setEnQuantize(DEFAULTS.enQuantize); setQLevels(DEFAULTS.qLevels);
    setEnBg(DEFAULTS.enBg); setBgColors(DEFAULTS.bgColors); setBgTol(DEFAULTS.bgTol);
    setEnDefringe(DEFAULTS.enDefringe); setDefringeColors(DEFAULTS.defringeColors); setDefringeTol(DEFAULTS.defringeTol); setDefringeThin(DEFAULTS.defringeThin);
    setEnWm(DEFAULTS.enWm); setWmStr(DEFAULTS.wmStr); setWmLight(DEFAULTS.wmLight);
    setEnEs(DEFAULTS.enEs); setEsTol(DEFAULTS.esTol);
    setEraserSize(DEFAULTS.eraserSize);
    setEnLineArt(DEFAULTS.enLineArt); setLineDarkness(DEFAULTS.lineDarkness);
    setEnOutline(DEFAULTS.enOutline); setOutlineCol(DEFAULTS.outlineCol);
    setCanvasMode('pan');
    setEraserMasks({}); setEsSeeds({}); setWmRects({}); setDraftWmRect(null);
    show("已重置所有设置");
    setTimeout(commitHistory, 100);
  }, [commitHistory]);

  const centerImageFor = useCallback((f) => {
    const container = previewContainerRef.current;
    if (!container || !f) return;
    const outS = enPx ? outScale : 1;
    const w = f.w * outS;
    const h = f.h * outS;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const fitZoom = Math.min((cw * 0.9) / w, (ch * 0.9) / h) || 1;
    setZoom(fitZoom);
    setPan({ x: (cw - w * fitZoom) / 2, y: (ch - h * fitZoom) / 2 });
  }, [enPx, outScale]);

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
        added.push({ name: f.name, du, img, thumb: tc.toDataURL(), w: img.width, h: img.height, outHasRun: false });
      } catch (e) { console.error(e); }
    }
    if (added.length) {
      setFiles(p => {
        if (p.length === 0) setTimeout(() => centerImageFor(added[0]), 50);
        return [...p, ...added];
      });
      show(`+${added.length} 张`);
    }
  }, [centerImageFor]);

  const rmFile = idx => {
    setFiles(p => p.filter((_, i) => i !== idx));
    setSelIdx(p => Math.max(0, Math.min(p, files.length - 2)));
    setEraserMasks(p => { const n = { ...p }; delete n[idx]; return n; });
    setEsSeeds(p => { const n = { ...p }; delete n[idx]; return n; });
    setWmRects(p => { const n = { ...p }; delete n[idx]; return n; });
  };

  const handleSelect = (idx) => {
    setSelIdx(idx);
    centerImageFor(files[idx]);
  };

  // ── Live Preview engine ──
  const updatePreview = useCallback(() => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(async () => {
      const f = files[selIdx];
      if (!f || !f.img) return;

      const settings = {
        enPx, pxSize, outScale,
        enQuantize, qLevels,
        enBg, bgColors, bgTol,
        enDefringe, defringeColors, defringeTol, defringeThin,
        enWm, wmStr, wmLight,
        enEs, esTol,
        enLineArt, lineDarkness,
        enOutline, outlineCol
      };
      
      const masks = eraserMasks[selIdx] || [];
      const seeds = esSeeds[selIdx] || [];
      const rect = wmRects[selIdx];

      const resCanvas = await processToCanvas(f, settings, masks, seeds, rect);
      if (!resCanvas) return;

      const visibleCv = cvRef.current;
      if (visibleCv) {
        visibleCv.width = resCanvas.width;
        visibleCv.height = resCanvas.height;
        const ctx = visibleCv.getContext("2d");
        ctx.clearRect(0, 0, visibleCv.width, visibleCv.height);
        ctx.drawImage(resCanvas, 0, 0);
      }
    });
  }, [selIdx, files, enPx, pxSize, outScale, enQuantize, qLevels, enBg, bgColors, bgTol, enDefringe, defringeColors, defringeTol, defringeThin, enWm, wmStr, wmLight, enEs, esTol, eraserMasks, esSeeds, wmRects, enLineArt, lineDarkness, enOutline, outlineCol]);

  useEffect(() => {
    updatePreview();
  }, [updatePreview]);

  // Viewport mapping Math
  const getCanvasPos = (cx, cy) => {
    const outS = enPx ? outScale : 1;
    const canvasX = (cx - pan.x) / zoom;
    const canvasY = (cy - pan.y) / zoom;
    return { x: canvasX / outS, y: canvasY / outS };
  };

  const getColorAt = (cx, cy) => {
    const f = files[selIdx];
    if (!f || !f.img) return "#ffffff";
    const c = document.createElement("canvas"); c.width = 1; c.height = 1;
    const ctx = c.getContext("2d");
    ctx.drawImage(f.img, -cx, -cy);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    return "#" + [data[0], data[1], data[2]].map(v => v.toString(16).padStart(2, "0")).join("");
  };

  // ── Mouse & Wheel Interaction ──
  const onWheel = useCallback((e) => {
    e.preventDefault();
    const container = previewContainerRef.current;
    if (!container) return;

    const scaleAdjust = e.deltaY > 0 ? 0.85 : 1.15;
    let newZoom = zoom * scaleAdjust;
    newZoom = Math.max(0.05, Math.min(newZoom, 50));

    const rect = container.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const newPanX = cursorX - (cursorX - pan.x) * (newZoom / zoom);
    const newPanY = cursorY - (cursorY - pan.y) * (newZoom / zoom);

    setZoom(newZoom);
    setPan({ x: newPanX, y: newPanY });
  }, [zoom, pan]);

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    const container = previewContainerRef.current;
    if (!container) return;

    const effectiveMode = (isSpaceDown.current || e.button === 1) ? 'pan' : canvasMode;

    const rect = container.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    dragState.current.type = effectiveMode;
    dragState.current.startX = cx;
    dragState.current.startY = cy;

    if (effectiveMode === 'pan') {
      container.setPointerCapture(e.pointerId);
      dragState.current.initialPan = { ...pan };
    } else if (effectiveMode === 'eraser') {
      container.setPointerCapture(e.pointerId);
      const cp = getCanvasPos(cx, cy);
      setEraserMasks(p => ({ ...p, [selIdx]: [...(p[selIdx] || []), { x: cp.x, y: cp.y, r: eraserSize }] }));
    } else if (effectiveMode === 'watermark') {
      container.setPointerCapture(e.pointerId);
      const cp = getCanvasPos(cx, cy);
      setDraftWmRect({ x: cp.x, y: cp.y, w: 0, h: 0 });
    } else if (effectiveMode === 'pick_bg') {
      const cp = getCanvasPos(cx, cy);
      const hwColor = getColorAt(cp.x, cp.y);
      setBgColors(p => { if (!p.includes(hwColor)) return [...p, hwColor]; return p; });
      show("已追加背景色，可继续吸取或切换工具", 1500);
    } else if (effectiveMode === 'pick_defringe') {
      const cp = getCanvasPos(cx, cy);
      const hwColor = getColorAt(cp.x, cp.y);
      setDefringeColors(p => { if (!p.includes(hwColor)) return [...p, hwColor]; return p; });
      show("已追加边界颜色，可继续吸取", 1500);
    } else if (effectiveMode === 'pick_es') {
      const cp = getCanvasPos(cx, cy);
      const hwColor = getColorAt(cp.x, cp.y);
      setEsSeeds(p => {
        const currentSeeds = p[selIdx] || [];
        if (!currentSeeds.find(s => Math.abs(s.x - cp.x) < 2 && Math.abs(s.y - cp.y) < 2)) {
          return { ...p, [selIdx]: [...currentSeeds, { x: cp.x, y: cp.y, color: hwColor }] };
        }
        return p;
      });
      show("已记录新消除坐标", 1500);
    }
  };

  const onPointerMove = (e) => {
    const container = previewContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const { type, startX, startY, initialPan } = dragState.current;

    if (type === 'pan' && e.buttons > 0) {
      setPan({
        x: initialPan.x + (cx - startX),
        y: initialPan.y + (cy - startY)
      });
    } else if (type === 'eraser' && (e.buttons & 1)) {
      const cp = getCanvasPos(cx, cy);
      setEraserMasks(p => ({ ...p, [selIdx]: [...(p[selIdx] || []), { x: cp.x, y: cp.y, r: eraserSize }] }));
    } else if (type === 'watermark' && (e.buttons & 1)) {
      const cp = getCanvasPos(cx, cy);
      setDraftWmRect(prev => ({ ...prev, w: cp.x - prev.x, h: cp.y - prev.y }));
    }
  };

  const onPointerUp = (e) => {
    const container = previewContainerRef.current;
    if (container) container.releasePointerCapture(e.pointerId);

    const { type } = dragState.current;
    if (type === 'watermark') {
      setWmRects(p => {
        let updatedRect = { ...p[selIdx] };
        if (draftWmRect) updatedRect = getNormRect(draftWmRect);
        return { ...p, [selIdx]: updatedRect };
      });
      setDraftWmRect(null);
      setCanvasMode('pan');
      show("去水印范围已设");
    }
    dragState.current.type = null;
    commitHistory();
  };

  const currentScale = enPx ? outScale : 1;
  const cursorStyle =
    canvasMode === 'pan' ? 'grab' :
      canvasMode === 'eraser' ? 'crosshair' :
        canvasMode === 'watermark' ? 'crosshair' :
          (canvasMode === 'pick_bg' || canvasMode === 'pick_es' || canvasMode === 'pick_defringe') ? 'pointer' : 'default';

  // ── Download Handling ──
  const downloadFile = (dataUrl, name) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = name.replace(/\.[^.]+$/, "") + "_px.png";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 100);
  };

  const dlOne = () => {
    const visibleCv = cvRef.current;
    const f = files[selIdx];
    if (!visibleCv || !f) return;
    downloadFile(visibleCv.toDataURL("image/png"), f.name);
    show("已下载");
    setFiles(p => p.map((fi, i) => i === selIdx ? { ...fi, outHasRun: true } : fi));
  };

  const dlAll = async () => {
    setProcessing(true);
    for (let i = 0; i < files.length; i++) {
      setProgText(`${i + 1}/${files.length}`);
      const f = files[i];
      const settings = { 
        enPx, pxSize, outScale, enQuantize, qLevels, 
        enBg, bgColors, bgTol, 
        enDefringe, defringeColors, defringeTol, defringeThin,
        enWm, wmStr, wmLight, enEs, esTol, 
        enLineArt, lineDarkness, enOutline, outlineCol 
      };
      const masks = eraserMasks[i] || [];
      const seeds = esSeeds[i] || [];
      const rect = wmRects[i];
      const resCanvas = await processToCanvas(f, settings, masks, seeds, rect);
      downloadFile(resCanvas.toDataURL("image/png"), f.name);
    }
    setFiles(p => p.map(f => ({ ...f, outHasRun: true })));
    setProgText(""); setProcessing(false);
    show(`已下载 ${files.length} 张`);
  };

  const curFile = files[selIdx];
  const curSeeds = esSeeds[selIdx] || [];

  return (
    <div style={{
      height: "100vh", height: "100dvh",
      background: "linear-gradient(160deg, #1a1525, #0f0d17, #1a1328)",
      color: "#e0d8f0", fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      display: "flex", flexDirection: "column", overflow: "hidden",
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 5px; height: 5px; } 
        ::-webkit-scrollbar-thumb { background: rgba(168,130,255,0.25); border-radius: 3px; }
        ::-webkit-scrollbar-track { background: transparent; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #a882ff; cursor: pointer; margin-top: -5px; box-shadow: 0 0 8px rgba(168,130,255,0.5); }
        @keyframes fadeIn { from{opacity:0;transform:translateX(-50%) translateY(-8px)}to{opacity:1;transform:translateX(-50%) translateY(0)} }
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
          <p style={{ fontSize: 11, color: "#665a7a", letterSpacing: "0.5px" }}>桌面端体验 · 锐利限色 · 线条边缘强化</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={undo} disabled={hIndex <= 0} style={{ padding: "4px 10px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: hIndex > 0 ? "#ebdfff" : "#665a7a", cursor: hIndex > 0 ? "pointer" : "not-allowed", fontSize: 11, fontWeight: 600 }}>↶ 撤销</button>
          <button onClick={redo} disabled={hIndex >= history.length - 1} style={{ padding: "4px 10px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: hIndex < history.length - 1 ? "#ebdfff" : "#665a7a", cursor: hIndex < history.length - 1 ? "pointer" : "not-allowed", fontSize: 11, fontWeight: 600 }}>↷ 重做</button>
        </div>
        {files.length > 0 && <span style={{ fontSize: 12, color: "#887ea0", background: "rgba(168,130,255,0.08)", padding: "4px 12px", borderRadius: 12 }}>{files.length} 张图片</span>}
      </div>

      {/* ═══ Main Split ═══ */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>

        {/* ─── Left Panel: Tools & Settings ─── */}
        <div onPointerUp={commitHistory} onKeyUp={commitHistory} style={{
          width: 360, minWidth: 360, flexShrink: 0,
          borderRight: "1px solid rgba(168,130,255,0.1)",
          display: "flex", flexDirection: "column",
          background: "rgba(15,13,23,0.6)",
        }}>
          {/* Files List */}
          <div style={{ padding: "12px 16px", flexShrink: 0 }}>
            <button onClick={() => inputRef.current?.click()} style={{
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

          {files.length > 0 && (
            <div style={{ padding: "0 16px 10px", flexShrink: 0 }}>
              <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                {files.map((f, i) => (
                  <div key={i} onClick={() => handleSelect(i)} style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "5px 10px 5px 5px",
                    borderRadius: 8, cursor: "pointer", flexShrink: 0, transition: "all 0.15s",
                    background: i === selIdx ? "rgba(168,130,255,0.18)" : "rgba(255,255,255,0.03)",
                    border: i === selIdx ? "1.5px solid rgba(168,130,255,0.4)" : "1.5px solid rgba(255,255,255,0.05)",
                  }}>
                    <img src={f.thumb} alt="" style={{ width: 28, height: 28, borderRadius: 4, imageRendering: "pixelated" }} />
                    <div style={{ maxWidth: 60 }}>
                      <div style={{ fontSize: 10, color: "#d0c8e0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                      <div style={{ fontSize: 9, color: f.outHasRun ? "#82ffc8" : "#665a7a" }}>{f.outHasRun ? "✓" : `${f.w}×${f.h}`}</div>
                    </div>
                    <span onClick={e => { e.stopPropagation(); rmFile(i); }} style={{ color: "#665a7a", fontSize: 13, cursor: "pointer", lineHeight: 1, marginLeft: 2, opacity: 0.6 }}
                      onMouseEnter={e => e.target.style.opacity = 1} onMouseLeave={e => e.target.style.opacity = 0.6}>×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ flex: 1, overflow: "auto", padding: "4px 16px 20px" }}>
            
            {/* Quick Tools Row */}
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <ToolButton active={canvasMode === 'pan'} icon="🖐" label="平移视图" onClick={() => setCanvasMode('pan')} />
              <ToolButton active={canvasMode === 'watermark'} icon="📐" label="框选去印" onClick={() => setCanvasMode(canvasMode === 'watermark' ? 'pan' : 'watermark')} />
              <ToolButton active={canvasMode === 'eraser'} icon="🧽" label="画板橡皮" onClick={() => setCanvasMode(canvasMode === 'eraser' ? 'pan' : 'eraser')} />
            </div>

            {/* Eraser Settings */}
            {canvasMode === 'eraser' && (
              <div style={{ padding: "12px", borderRadius: 10, background: "rgba(255,100,130,0.08)", border: "1px solid rgba(255,100,130,0.2)", marginBottom: 12 }}>
                <Slider label="橡皮擦大小" value={eraserSize} onChange={setEraserSize} min={3} max={60} suffix="px" />
                {eraserMasks[selIdx]?.length > 0 && (
                  <button onClick={() => setEraserMasks(p => ({ ...p, [selIdx]: [] }))}
                    style={{ width: "100%", padding: "6px 0", borderRadius: 6, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(255,100,130,0.3)", background: "rgba(255,100,130,0.1)", color: "#ff6480", cursor: "pointer" }}>
                    撤销此图所有擦除
                  </button>
                )}
              </div>
            )}

            <SectionCard>
              <Toggle on={enPx} setOn={setEnPx} label="像素化" />
              {enPx && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <Slider label="像素块大小" value={pxSize} onChange={setPxSize} min={2} max={32} suffix="px" />
                <Slider label="输出缩放" value={outScale} onChange={setOutScale} min={0.25} max={4} step={0.25} suffix="x" />
              </div>}
            </SectionCard>

            <SectionCard>
              <Toggle on={enEs} setOn={setEnEs} label="魔棒孤岛去色" />
              {enEs && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <button onClick={() => { setCanvasMode(m => m === 'pick_es' ? 'pan' : 'pick_es'); }}
                    style={{ flex: 1, padding: "8px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(50,200,130,0.3)", background: canvasMode === 'pick_es' ? "rgba(50,200,130,0.4)" : "rgba(50,200,130,0.08)", color: "#50c882", cursor: "pointer", fontFamily: "inherit" }}>
                    {canvasMode === 'pick_es' ? "⏹ 结束选点" : "🎯 单击追加魔棒点"}
                  </button>
                </div>

                {curSeeds.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                    {curSeeds.map((seed, idx) => (
                      <div key={idx} style={{ position: "relative", width: 28, height: 28 }}>
                        <div style={{ width: "100%", height: "100%", borderRadius: 6, background: seed.color, border: "1.5px solid rgba(255,255,255,0.2)" }} title={`坐标: ${Math.round(seed.x)},${Math.round(seed.y)}`} />
                        <div onClick={(e) => { e.stopPropagation(); setEsSeeds(p => ({ ...p, [selIdx]: p[selIdx].filter((_, i) => i !== idx) })); }}
                            style={{ position: "absolute", top: -6, right: -6, width: 14, height: 14, borderRadius: 7, background: "#ff4757", color: "#fff", fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontWeight: "bold" }}>×</div>
                      </div>
                    ))}
                    <button onClick={() => setEsSeeds(p => ({...p, [selIdx]: []}))} style={{ fontSize: 11, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#887ea0", cursor: "pointer" }}>清空</button>
                  </div>
                )}
                <Slider label="多锚点共享容差" value={esTol} onChange={setEsTol} min={1} max={150} />
              </div>}
            </SectionCard>

            <SectionCard>
              <Toggle on={enBg} setOn={setEnBg} label="容差去色 (防渐淡)" tag="可多选" />
              {enBg && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ display: "flex", gap: 10, marginBottom: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button onClick={() => { setCanvasMode(m => m === 'pick_bg' ? 'pan' : 'pick_bg'); }}
                    style={{ padding: "6px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(168,130,255,0.3)", background: canvasMode === 'pick_bg' ? "rgba(168,130,255,0.4)" : "rgba(168,130,255,0.1)", color: "#c4b8e0", cursor: "pointer", fontFamily: "inherit" }}>
                    {canvasMode === 'pick_bg' ? "⏹ 结束吸取" : "🎯 追加背景色"}
                  </button>
                </div>

                {bgColors.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                    {bgColors.map((col, idx) => (
                      <div key={idx} style={{ position: "relative", width: 28, height: 28 }}>
                        <div style={{ width: "100%", height: "100%", borderRadius: 6, background: col, border: "1.5px solid rgba(255,255,255,0.2)" }} />
                        <div onClick={(e) => { e.stopPropagation(); setBgColors(p => p.filter((_, i) => i !== idx)); }}
                            style={{ position: "absolute", top: -6, right: -6, width: 14, height: 14, borderRadius: 7, background: "#ff4757", color: "#fff", fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontWeight: "bold" }}>×</div>
                      </div>
                    ))}
                  </div>
                )}
                <Slider label="多色共享容差" value={bgTol} onChange={setBgTol} min={1} max={150} />
              </div>}
            </SectionCard>

            <SectionCard>
              <Toggle on={enQuantize} setOn={setEnQuantize} label="色阶量化 (限制输出颜色数)" />
              {enQuantize && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <Slider label="色阶深度 / Level" value={qLevels} onChange={setQLevels} min={2} max={16} />
              </div>}
            </SectionCard>

            <SectionCard style={{ background: "rgba(20, 16, 30, 0.7)", borderColor: "rgba(100,200,255,0.1)" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#80cfff", marginBottom: 8, display: "flex", gap: 8, alignItems: "center" }}>
                <span>✨</span> 线稿与边框强化
              </div>
              
              <Toggle on={enLineArt} setOn={setEnLineArt} label="内部黑线提纯 (吸附深色)" tag="强化骨架" />
              {enLineArt && <div style={{ paddingLeft: 4, marginTop: 4, marginBottom: 12 }}>
                <div style={{ fontSize: 10, color: "#887ea0", marginBottom: 10, lineHeight: 1.5 }}>深色线条将被强制涂黑，原本模糊的骨架线稿会变得粗大锐利。</div>
                <Slider label="黑色阈值亮度" value={lineDarkness} onChange={setLineDarkness} min={10} max={180} />
              </div>}

              <div style={{ height: 1, background: "rgba(255,255,255,0.05)", margin: "10px 0" }} />

              <Toggle on={enOutline} setOn={setEnOutline} label="外部实体描边 (Sprite Stroke)" />
              {enOutline && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ fontSize: 10, color: "#887ea0", marginBottom: 10, lineHeight: 1.5 }}>系统会自动在完全去背的人物轮廓外部，包上一层坚硬纯色的像素级边框。</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, color: "#887ea0" }}>描边颜色</span>
                  <input type="color" value={outlineCol} onChange={e => setOutlineCol(e.target.value)}
                    style={{ width: 32, height: 32, border: "2px solid rgba(168,130,255,0.3)", borderRadius: 6, cursor: "pointer", padding: 0, background: "none" }} />
                </div>
              </div>}
            </SectionCard>

            <SectionCard>
              <Toggle on={enDefringe} setOn={setEnDefringe} label="消除边界特定色描边 (Defringe)" tag="除边环" />
              {enDefringe && <div style={{ paddingLeft: 4, marginTop: 4 }}>
                <div style={{ fontSize: 10, color: "#887ea0", marginBottom: 10, lineHeight: 1.5 }}>专门用于清除主体最外沿遗留的一圈白色或其他颜色的顽固防伪细线描边。不会伤害主体内部的同类颜色。</div>
                <div style={{ display: "flex", gap: 10, marginBottom: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button onClick={() => { setCanvasMode(m => m === 'pick_defringe' ? 'pan' : 'pick_defringe'); }}
                    style={{ padding: "6px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, border: "1.5px solid rgba(255,100,150,0.3)", background: canvasMode === 'pick_defringe' ? "rgba(255,100,150,0.4)" : "rgba(255,100,150,0.1)", color: "#ffb4c8", cursor: "pointer", fontFamily: "inherit" }}>
                    {canvasMode === 'pick_defringe' ? "⏹ 结束吸取" : "🎯 选取杂色描边色"}
                  </button>
                </div>

                {defringeColors.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                    {defringeColors.map((col, idx) => (
                      <div key={idx} style={{ position: "relative", width: 28, height: 28 }}>
                        <div style={{ width: "100%", height: "100%", borderRadius: 6, background: col, border: "1.5px solid rgba(255,255,255,0.2)" }} />
                        <div onClick={(e) => { e.stopPropagation(); setDefringeColors(p => p.filter((_, i) => i !== idx)); }}
                            style={{ position: "absolute", top: -6, right: -6, width: 14, height: 14, borderRadius: 7, background: "#ff4757", color: "#fff", fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontWeight: "bold" }}>×</div>
                      </div>
                    ))}
                  </div>
                )}
                <Slider label="特定颜色宽容度" value={defringeTol} onChange={setDefringeTol} min={1} max={150} />
                <Slider label="腐蚀像素厚度/层数" value={defringeThin} onChange={setDefringeThin} min={1} max={5} />
              </div>}
            </SectionCard>

            <button onClick={resetAll} style={{
              width: "100%", padding: "10px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
              border: "1.5px solid rgba(255,100,80,0.25)", background: "rgba(255,100,80,0.06)",
              color: "#ff8866", cursor: "pointer", fontFamily: "inherit", marginTop: 4, transition: "all 0.2s",
            }}
            >🔄 初始化参数并恢复原图</button>
          </div>
        </div>

        {/* ─── Right Panel: Preview Space ─── */}
        <div 
          ref={previewContainerRef}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerUp}
          style={{
            flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative",
            background: "linear-gradient(180deg, rgba(26,21,37,0.3), transparent)",
            touchAction: "none", cursor: cursorStyle, userSelect: "none"
        }}>
          {!files.length ? (
            <div onClick={() => inputRef.current?.click()} style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer",
            }} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); }}>
              <div style={{ fontSize: 72, opacity: 0.15, marginBottom: 20 }}>🎨</div>
              <div style={{ fontSize: 18, color: "#665a7a", fontWeight: 700, marginBottom: 8 }}>拖放图片到此处</div>
              <div style={{ fontSize: 13, color: "#4a4260" }}>支持极高速画板实时预览机制与多重去色叠加</div>
            </div>
          ) : (
            <>
              {/* Infinite Canvas Environment */}
              <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
                
                {/* Floating active mode hint */}
                {(canvasMode !== 'pan' || isSpaceDown.current) && (
                  <div style={{
                    position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 10,
                    padding: "8px 24px", borderRadius: 20, color: "#fff", fontSize: 13, fontWeight: 600,
                    background: isSpaceDown.current ? "rgba(100,100,100,0.8)" : canvasMode === 'eraser' ? "rgba(255,100,130,0.9)" : canvasMode === 'watermark' ? "rgba(255,180,50,0.9)" : "rgba(168,130,255,0.9)",
                    backdropFilter: "blur(6px)", boxShadow: "0 8px 32px rgba(0,0,0,0.4)"
                  }}>
                    {isSpaceDown.current ? "✋ 空格平移模式" : 
                      canvasMode === 'eraser' ? `🧽 画板橡皮擦 [${eraserSize}px]` :
                      canvasMode === 'watermark' ? "📐 拖拽框选只消去这块的水印" :
                      canvasMode === 'pick_bg' ? "🎯 可无缝多次点击追加背景色" : 
                      canvasMode === 'pick_defringe' ? "🎯 选取图像外围需要削去的杂色描边" : "🎯 单击追加魔棒消除点"}
                  </div>
                )}

                {/* Transform Wrapper */}
                <div style={{
                  position: "absolute", left: 0, top: 0,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "0 0",
                  willChange: "transform"
                }}>
                  {/* Canvas Background Grid via CSS */}
                  <canvas ref={cvRef} style={{
                    display: "block", imageRendering: "pixelated",
                    background: "repeating-conic-gradient(rgba(255,255,255,0.05) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px",
                    boxShadow: "0 4px 64px rgba(0,0,0,0.6)",
                  }} />

                  {/* Watermark Selection Visualizer */}
                  {wmRects[selIdx] && (
                    <div style={{
                      position: "absolute",
                      left: wmRects[selIdx].x * currentScale, top: wmRects[selIdx].y * currentScale,
                      width: wmRects[selIdx].w * currentScale, height: wmRects[selIdx].h * currentScale,
                      border: "2px dashed rgba(255,180,50,0.9)", background: "rgba(255,180,50,0.1)", pointerEvents: "none"
                    }} />
                  )}

                  {draftWmRect && (
                    <div style={{
                      position: "absolute",
                      left: getNormRect(draftWmRect).x * currentScale, top: getNormRect(draftWmRect).y * currentScale,
                      width: getNormRect(draftWmRect).w * currentScale, height: getNormRect(draftWmRect).h * currentScale,
                      border: "2px solid rgba(255,200,100,0.9)", background: "rgba(255,200,100,0.25)", pointerEvents: "none"
                    }} />
                  )}
                  
                  {/* Magic Wand Visualizers (Crosshairs for seeds) */}
                  {curSeeds.map((pt, i) => (
                    <div key={i} style={{
                      position: "absolute",
                      left: pt.x * currentScale - 6, top: pt.y * currentScale - 6,
                      width: 12, height: 12, borderRadius: 6,
                      border: "2px solid #50c882", background: "rgba(50,200,130,0.3)", pointerEvents: "none"
                    }} />
                  ))}
                </div>
              </div>

              {/* Bottom Action Footer */}
              <div style={{
                padding: "10px 20px", flexShrink: 0, borderTop: "1px solid rgba(168,130,255,0.08)",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                background: "rgba(15,13,23,0.5)", backdropFilter: "blur(8px)",
              }}>
                <div style={{ fontSize: 11, color: "#665a7a", display: "flex", gap: 12, alignItems: "center" }}>
                  <span>缩放: {Math.round(zoom * 100)}%</span>
                  {curFile && <span style={{ padding: "3px 8px", background: "rgba(255,255,255,0.05)", borderRadius: 6, color: "#a882ff" }}>{curFile.name} / 源尺寸 {curFile.w}×{curFile.h}</span>}
                </div>

                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button onClick={dlOne} disabled={processing} style={{
                    padding: "8px 24px", borderRadius: 8, border: "1.5px solid rgba(130,255,200,0.4)", background: "rgba(130,255,200,0.1)",
                    color: "#82ffc8", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
                  }}
                  >💾 导出当前</button>
                  {files.length > 1 && (
                    <button onClick={dlAll} disabled={processing} style={{
                      padding: "8px 24px", borderRadius: 8, border: "none", background: processing ? "rgba(168,130,255,0.3)" : "linear-gradient(135deg,#a882ff,#8860e6)",
                      color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
                      boxShadow: processing ? "none" : "0 4px 16px rgba(168,130,255,0.3)"
                    }}
                    >{processing && progText ? progText : `⚡ 批量导出 (${files.length})`}</button>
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
