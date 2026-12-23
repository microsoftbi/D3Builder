// 程序化贴图：由 JSON 中的纹理描述（preset）生成 CanvasTexture
import * as THREE from 'three';

const PX = 160; // 面板贴图：每米像素

function canvasTex(w, h, draw, { repeat = null, wrap = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

/* ---------------- 各预设 ---------------- */

function stone() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#5c5c5c';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 520; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const r = 6 + Math.random() * 34;
      const v = Math.random();
      const c = v > 0.5
        ? `rgba(${150 + Math.random() * 70 | 0},${150 + Math.random() * 70 | 0},${150 + Math.random() * 70 | 0},${0.10 + Math.random() * 0.28})`
        : `rgba(${30 + Math.random() * 30 | 0},${30 + Math.random() * 30 | 0},${30 + Math.random() * 30 | 0},${0.12 + Math.random() * 0.30})`;
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.4 + Math.random() * 0.6), Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }, { wrap: true });
}

function slabTop(desc) {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = desc.base || '#7c7568';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,235,0.045)' : 'rgba(20,18,12,0.055)';
      g.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
  }, { wrap: true, repeat: desc.repeat || [6, 8] });
}

function grassTop(desc) {
  const base = desc.base || '#6f9e55';
  return canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    // 深浅草色斑块
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const r = 8 + Math.random() * 26;
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255, 255, 210, 0.045)' : 'rgba(20, 50, 16, 0.075)';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.6, Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // 草叶细点
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      g.fillStyle = Math.random() > 0.5 ? 'rgba(210, 235, 170, 0.07)' : 'rgba(24, 52, 20, 0.09)';
      g.fillRect(x, y, 1.5 + Math.random() * 1.5, 2 + Math.random() * 3);
    }
  }, { wrap: true, repeat: desc.repeat || [6, 8] });
}

function roofTop(desc) {
  const strips = desc.strips || 8;
  const baseA = desc.baseA || '#edeae2';
  const baseB = desc.baseB || '#f1efe8';
  const line = desc.line || '#cbc7bd';
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#efede6';
    g.fillRect(0, 0, w, h);
    const mX = w * 0.035, mY = h * 0.028;
    for (let i = 0; i < strips; i++) {
      const x0 = mX + (w - 2 * mX) * i / strips;
      const x1 = mX + (w - 2 * mX) * (i + 1) / strips;
      g.fillStyle = i % 2 ? baseA : baseB;
      g.fillRect(x0, mY, x1 - x0, h - 2 * mY);
    }
    g.strokeStyle = line;
    g.lineWidth = 2.5;
    for (let i = 0; i <= strips; i++) {
      const x = mX + (w - 2 * mX) * i / strips;
      g.beginPath(); g.moveTo(x, mY); g.lineTo(x, h - mY); g.stroke();
    }
    g.beginPath(); g.moveTo(mX, mY); g.lineTo(w - mX, mY); g.stroke();
    g.beginPath(); g.moveTo(mX, h - mY); g.lineTo(w - mX, h - mY); g.stroke();
  });
}

function sideWall(desc) {
  const n = desc.seams || 10;
  const bg = desc.bg || '#d5d7da';
  const line = desc.line || '#9b9ea3';
  return canvasTex(1024, 400, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = 3;
    for (let i = 1; i < n; i++) {
      const x = w * i / n;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    }
    g.strokeStyle = '#a9acb1';
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
  });
}

function grid(desc) {
  const cols = desc.cols || 2, rows = desc.rows || 2;
  const bg = desc.bg || '#f1f1ef';
  const line = desc.line || '#3a3b3e';
  const lw = desc.lw || 5;
  return canvasTex(cols * 128, rows * 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = lw;
    for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(w * i / cols, 0); g.lineTo(w * i / cols, h); g.stroke(); }
    for (let j = 1; j < rows; j++) { g.beginPath(); g.moveTo(0, h * j / rows); g.lineTo(w, h * j / rows); g.stroke(); }
    g.strokeStyle = 'rgba(90,92,96,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const pad = 9;
        g.strokeRect(w * i / cols + pad, h * j / rows + pad, w / cols - 2 * pad, h / rows - 2 * pad);
      }
    }
    g.strokeStyle = line; g.lineWidth = lw * 1.5;
    g.strokeRect(lw * 0.75, lw * 0.75, w - lw * 1.5, h - lw * 1.5);
  });
}

function metalTop() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#6f7276';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(210,214,218,0.35)';
    for (let y = 8; y < 256; y += 14) {
      for (let x = 8 + ((y / 14) % 2) * 7; x < 256; x += 14) {
        g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
      }
    }
    g.strokeStyle = '#3c3e42'; g.lineWidth = 10; g.strokeRect(0, 0, 256, 256);
  });
}

function topSeam() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f1f0ee'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b9b9b6'; g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(w / 4, 8); g.lineTo(w / 4, h - 8); g.stroke();
    g.beginPath(); g.moveTo(w * 0.62, 8); g.lineTo(w * 0.62, h - 8); g.stroke();
  });
}

function boilerFacade(desc) {
  const bg = desc.bg || '#e6e8ea';
  const line = desc.line || '#9aa0a6';
  const glass = desc.glass || '#3f4d5c';
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 竖向板缝
    g.strokeStyle = line;
    g.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    }
    // 每层一道窗带（层数由 rows 指定）
    const rows = Math.max(1, Math.round(desc.rows || 2));
    const cellH = h / rows;
    for (let j = 0; j < rows; j++) {
      const bandH = cellH * 0.34;
      const y0 = j * cellH + (cellH - bandH) / 2;
      g.fillStyle = glass;
      g.fillRect(0, y0, w, bandH);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(0, y0, w, bandH * 0.35);
      // 窗框分格
      g.strokeStyle = '#dfe3e6';
      g.lineWidth = 5;
      for (let x = 0; x <= w; x += 64) {
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + bandH); g.stroke();
      }
      g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0); g.stroke();
      g.beginPath(); g.moveTo(0, y0 + bandH); g.lineTo(w, y0 + bandH); g.stroke();
      // 楼层分缝
      if (j > 0) {
        g.strokeStyle = line;
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, j * cellH); g.lineTo(w, j * cellH); g.stroke();
      }
    }
    g.strokeStyle = line;
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
  }, { wrap: true, repeat: desc.repeat || [1, 1] });
}

function officeFacade(desc) {
  const cols = Math.max(1, Math.round(desc.cols || 4));
  const rows = Math.max(1, Math.round(desc.rows || 2));
  const bg = desc.bg || '#f4f5f6';
  const accent = desc.accent || '#d9c9a8';
  const glass = desc.glass || '#3f536b';
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const colW = w / cols, rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const padX = colW * 0.17;
        const padY = rowH * 0.16;
        const px = c * colW + padX;
        const py = r * rowH + rowH * 0.06;
        const pw = colW - padX * 2;
        const ph = rowH * 0.9;
        // 米黄面砖墙裙（下部）
        const brickY = py + ph * 0.62;
        const brickH = ph * 0.38;
        g.fillStyle = accent;
        g.fillRect(px, brickY, pw, brickH);
        g.strokeStyle = 'rgba(120,100,70,0.32)';
        g.lineWidth = 1;
        const bh = Math.max(4, brickH / 5);
        for (let y = brickY + bh; y < brickY + brickH; y += bh) {
          g.beginPath(); g.moveTo(px, y); g.lineTo(px + pw, y); g.stroke();
        }
        // 竖向大窗（上部）
        const winH = ph * 0.62;
        g.fillStyle = glass;
        g.fillRect(px, py, pw, winH);
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(px, py, pw, winH * 0.22);
        g.strokeStyle = '#cfd6dd';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(px + pw / 2, py); g.lineTo(px + pw / 2, py + winH); g.stroke();
        g.beginPath(); g.moveTo(px, py + winH / 2); g.lineTo(px + pw, py + winH / 2); g.stroke();
        g.strokeRect(px, py, pw, winH);
      }
    }
    g.strokeStyle = 'rgba(160,165,170,0.5)';
    g.lineWidth = 2;
    for (let r = 1; r < rows; r++) {
      g.beginPath(); g.moveTo(0, r * rowH); g.lineTo(w, r * rowH); g.stroke();
    }
  }, { wrap: true, repeat: desc.repeat || [1, 1] });
}

function officeBlockFacade(desc) {
  const cols = Math.max(1, Math.round(desc.cols || 8));
  const rows = Math.max(1, Math.round(desc.rows || 1));
  const bg = desc.bg || '#e7d8a4';
  const accent = desc.accent || '#b94a32';
  const glass = desc.glass || '#3f4e5c';
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 横向墙板分缝
    g.strokeStyle = 'rgba(120, 104, 60, 0.22)';
    g.lineWidth = 1.5;
    const seamGap = Math.max(10, h / 26);
    for (let y = seamGap; y < h; y += seamGap) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    const colW = w / cols, rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * colW + colW * 0.09;
        const pw = colW * 0.82;
        const ph = rowH * 0.56;
        const py = r * rowH + (rowH - ph) / 2;
        if ((c + r) % 3 === 1) {
          // 红色装饰板
          g.fillStyle = accent;
          g.fillRect(px, py, pw, ph);
          g.fillStyle = 'rgba(255,255,255,0.06)';
          g.fillRect(px, py, pw, ph * 0.16);
          g.strokeStyle = '#3b3f44';
          g.lineWidth = 4;
          g.strokeRect(px, py, pw, ph);
        } else {
          // 玻璃窗（深色窗框 + 分格）
          g.fillStyle = glass;
          g.fillRect(px, py, pw, ph);
          g.fillStyle = 'rgba(255,255,255,0.08)';
          g.fillRect(px, py, pw, ph * 0.28);
          g.strokeStyle = '#313840';
          g.lineWidth = 4;
          g.strokeRect(px, py, pw, ph);
          g.lineWidth = 3;
          g.beginPath(); g.moveTo(px + pw / 2, py); g.lineTo(px + pw / 2, py + ph); g.stroke();
          g.beginPath(); g.moveTo(px, py + ph * 0.3); g.lineTo(px + pw, py + ph * 0.3); g.stroke();
        }
      }
    }
    // 顶部深色压边
    g.fillStyle = 'rgba(58, 62, 66, 0.85)';
    g.fillRect(0, 0, w, Math.max(4, h * 0.025));
  }, { wrap: true, repeat: desc.repeat || [1, 1] });
}

function roadTop(desc) {
  const bg = desc.bg || '#5c6168';
  const line = desc.line || '#e8e6dc';
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 沥青颗粒
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
    }
    // 两侧边线（沿长度 X 方向）
    g.fillStyle = line;
    g.globalAlpha = 0.85;
    g.fillRect(0, h * 0.085, w, h * 0.022);
    g.fillRect(0, h * 0.893, w, h * 0.022);
    // 中心虚线
    const dash = w / 16;
    for (let x = 0; x < w; x += dash * 2) g.fillRect(x, h * 0.489, dash, h * 0.024);
    g.globalAlpha = 1;
  }, { wrap: true, repeat: desc.repeat || [1, 1] });
}

function blinds(desc) {
  const variant = desc.variant || 0;
  return canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#e3e9ef'; c.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 11) {
      c.fillStyle = 'rgba(150,164,180,0.55)';
      c.fillRect(4, y, w - 8, 3);
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.fillRect(4, y + 3, w - 8, 3);
    }
    c.fillStyle = 'rgba(120,136,155,0.16)';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(0, h); c.closePath(); c.fill();
    if (variant % 2) {
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.beginPath(); c.moveTo(0, h * 0.55); c.lineTo(w, h * 0.2); c.lineTo(w, h * 0.45); c.lineTo(0, h * 0.8); c.closePath(); c.fill();
    }
  });
}

function controlBox() {
  return canvasTex(256, 420, (c, w, h) => {
    c.fillStyle = '#c8cacc'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#6c7075'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = '#8b8f94'; c.lineWidth = 3; c.strokeRect(22, 22, w - 44, h - 44);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#3f4246'; c.beginPath(); c.arc(56 + i * 48, 58, 11, 0, 7); c.fill();
      c.fillStyle = '#8f9499'; c.beginPath(); c.arc(56 + i * 48, 58, 5, 0, 7); c.fill();
    }
    c.fillStyle = '#33363a'; c.fillRect(46, 96, 164, 86);
    c.fillStyle = '#7d8b84'; c.fillRect(56, 106, 144, 66);
    c.fillStyle = '#3c4a44'; c.fillRect(66, 122, 70, 10); c.fillRect(66, 142, 100, 8);
    [[70, 228], [128, 228], [186, 228]].forEach(([bx, by], k) => {
      c.fillStyle = k === 0 ? '#7b2b2b' : '#555a60'; c.beginPath(); c.arc(bx, by, 13, 0, 7); c.fill();
      c.fillStyle = '#a9aeb3'; c.beginPath(); c.arc(bx - 3, by - 3, 5, 0, 7); c.fill();
    });
    c.strokeStyle = '#7c8086'; c.lineWidth = 4;
    for (let y = 280; y < 390; y += 16) { c.beginPath(); c.moveTo(46, y); c.lineTo(w - 46, y); c.stroke(); }
  });
}

function unitFront(desc) {
  const W = desc.width, H = desc.height;
  const w = Math.round(W * PX), h = Math.round(H * PX);
  const logoColorA = desc.logoOnLight || '#7c1c2a';
  const logoColorB = desc.logoOnDark || '#b32b38';
  return canvasTex(w, h, (g) => {
    const X = (m) => m * PX;
    const Y = (m) => h - m * PX;
    const rect = (x, y, ww, hh, fill, stroke, lw = 4) => {
      g.fillStyle = fill;
      g.fillRect(X(x), Y(y + hh), X(ww), X(hh));
      if (stroke) {
        g.strokeStyle = stroke; g.lineWidth = lw;
        g.strokeRect(X(x) + lw / 2, Y(y + hh) + lw / 2, X(ww) - lw, X(hh) - lw);
      }
    };
    g.fillStyle = '#f2f1ef'; g.fillRect(0, 0, w, h);

    const hBase = 0.55;
    const hLatch = H > 4.6 ? 0.58 : 0.55;
    const hTop = H > 4.6 ? 0.82 : 0.70;
    const hB = (H - hBase - 2 * hLatch - hTop) / 3;

    const yBase = 0;
    const yLatch0 = hBase;
    const yB0 = yLatch0 + hLatch;
    const yLatch1 = yB0 + 3 * hB;
    const yTop0 = yLatch1 + hLatch;

    const wLeft = 0.62;
    const gap = 0.10;
    const wB = (W - wLeft - gap) / 2;

    rect(0, yBase, W, hBase, '#2c2d30', '#202124', 5);

    const nL = 6;
    for (let i = 0; i < nL; i++) {
      const y0 = hBase + (H - hBase) * i / nL;
      const y1 = hBase + (H - hBase) * (i + 1) / nL;
      rect(0, y0, wLeft, y1 - y0, i === 0 ? '#e9e9e7' : '#f3f2f0', '#34353a', 5);
      g.fillStyle = '#4b4e54';
      g.beginPath(); g.arc(X(wLeft - 0.13), Y((y0 + y1) / 2 + 0.06), 3.2, 0, 7); g.fill();
      g.beginPath(); g.arc(X(wLeft - 0.13), Y((y0 + y1) / 2 - 0.06), 3.2, 0, 7); g.fill();
    }

    const hook = (cx, cy, r = 0.085) => {
      g.strokeStyle = '#4f535a'; g.lineWidth = 4;
      g.beginPath();
      g.arc(X(cx), Y(cy), r * PX, Math.PI * 0.15, Math.PI * 0.85, true);
      g.stroke();
      g.fillStyle = '#4f535a';
      g.beginPath(); g.arc(X(cx - r * 0.92), Y(cy + r * 0.2), 3.4, 0, 7); g.fill();
    };

    for (let c = 0; c < 2; c++) {
      const x0 = wLeft + gap + c * wB;
      rect(x0, yLatch0, wB, hLatch, '#f4f3f1', '#3a3b3f', 5);
      const nH = 3;
      for (let k = 0; k < nH; k++) {
        const cx = x0 + wB * (k + 0.5) / nH + 0.06;
        hook(cx, yLatch0 + hLatch * 0.62);
      }
    }

    const logo = (cx, cy, size, col) => {
      g.save();
      g.translate(X(cx), Y(cy));
      g.transform(1, 0, -0.18, 1, 0, 0);
      g.fillStyle = col;
      g.font = `italic 900 ${size * PX}px Georgia, "Times New Roman", "Songti SC", serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('B', 0, 0);
      g.restore();
    };
    const rowBg = ['#f4f3f1', '#2c2d30', '#f4f3f1'];
    const rowEdge = ['#33343a', '#1c1d20', '#33343a'];
    const rowLogo = [logoColorA, logoColorB, logoColorA];
    for (let r = 0; r < 3; r++) {
      const y0 = yB0 + r * hB;
      for (let c = 0; c < 2; c++) {
        const x0 = wLeft + gap + c * wB;
        rect(x0, y0, wB, hB, rowBg[r], rowEdge[r], 5);
        g.fillStyle = r === 1 ? '#8d9095' : '#4b4e54';
        g.beginPath(); g.arc(X(x0 + 0.09), Y(y0 + hB * 0.72), 3.2, 0, 7); g.fill();
        g.beginPath(); g.arc(X(x0 + 0.09), Y(y0 + hB * 0.28), 3.2, 0, 7); g.fill();
        logo(x0 + wB * 0.56, y0 + hB * 0.6, hB * 0.62, rowLogo[r]);
        g.fillStyle = rowLogo[r];
        g.fillRect(X(x0 + wB * 0.36), Y(y0 + hB * 0.2), X(0.16), 3);
        g.fillRect(X(x0 + wB * 0.36), Y(y0 + hB * 0.135), X(0.10), 3);
      }
    }
    g.fillStyle = '#55585d';
    for (let r = 0; r < 3; r++) {
      const yc = yB0 + r * hB + hB * 0.5;
      g.beginPath(); g.arc(X(wLeft + gap + wB), Y(yc + 0.09), 2.8, 0, 7); g.fill();
      g.beginPath(); g.arc(X(wLeft + gap + wB), Y(yc - 0.09), 2.8, 0, 7); g.fill();
    }

    {
      const y0 = yLatch1;
      const n = 3;
      const wP = (W - wLeft - gap) / n;
      for (let k = 0; k < n; k++) {
        const x0 = wLeft + gap + k * wP;
        rect(x0, y0, wP, hLatch, '#f4f3f1', '#3a3b3f', 5);
        hook(x0 + wP * 0.52, y0 + hLatch * 0.6, 0.075);
      }
    }

    rect(0, yTop0, W, H - yTop0, '#f3f2f0', '#3a3b3f', 5);
    g.strokeStyle = 'rgba(80,82,86,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(X(wLeft), Y(yTop0)); g.lineTo(X(wLeft), Y(H)); g.stroke();

    g.strokeStyle = '#26272b'; g.lineWidth = 9;
    g.strokeRect(4, 4, w - 8, h - 8);
  });
}

const PRESETS = {
  stone,
  slabTop,
  grassTop,
  roofTop,
  sideWall,
  grid,
  boilerFacade,
  officeFacade,
  officeBlockFacade,
  roadTop,
  metalTop,
  topSeam,
  blinds,
  controlBox,
  unitFront,
};

export function makeTexture(desc) {
  const fn = PRESETS[desc.preset];
  if (!fn) throw new Error(`未知纹理预设: ${desc.preset}`);
  return fn(desc);
}

// 贴图缓存：参数相同的纹理只生成一次，参数化重建模型时直接复用
const _cache = new Map();
export function getTexture(desc) {
  const key = JSON.stringify(desc);
  if (!_cache.has(key)) _cache.set(key, makeTexture(desc));
  return _cache.get(key);
}

export function makeGradientTexture(stops) {
  return canvasTex(16, 512, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 512);
    stops.forEach(([p, c]) => grd.addColorStop(p, c));
    g.fillStyle = grd; g.fillRect(0, 0, 16, 512);
  });
}
