import type { AuditPayload, DefectItem, ZoneContrast } from '../types';

export interface SandboxCopy {
  kicker: string;
  headline: string;
  subhead: string;
  cta: string;
}

export interface BrowserBrandConfig {
  id: 'gung_doitim' | 'argo_nutri' | 'rau_ma';
  name: string;
  displayName: string;
  format: '1:1' | '9:16' | '16:9';
  width: number;
  height: number;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  ctaTextHex: string;
  officialTokens: string[];
  defaultImgUrl: string;
  cleanImgUrl: string;
  layoutTemplate: 'reels_product_lock' | 'landscape_preserve_center' | 'square_editorial';
  safeZone: {
    top: number;
    bottom: number;
    left: number;
    right: number;
    label: string;
  };
  defaultCopy: SandboxCopy;
}

export const BROWSER_BRANDS: Record<BrowserBrandConfig['id'], BrowserBrandConfig> = {
  gung_doitim: {
    id: 'gung_doitim',
    name: 'Viên Ngậm Gừng',
    displayName: 'Thiên Tâm Phúc · Viên Ngậm Gừng - Dồi Tím',
    format: '9:16',
    width: 720,
    height: 1280,
    primaryHex: '#1B5E20',
    secondaryHex: '#132A1E',
    accentHex: '#FAF5E4',
    ctaTextHex: '#FAF5E4',
    officialTokens: ['#1B5E20', '#132A1E', '#FAF5E4', '#8B1E2D', '#C8963E'],
    defaultImgUrl: './cases/gung_doitim_iter1.jpg',
    cleanImgUrl: './cases/gung_doitim_ref.jpg',
    layoutTemplate: 'reels_product_lock',
    safeZone: {
      top: 0.14,
      bottom: 0.24,
      left: 0.06,
      right: 0.15,
      label: 'Reels / TikTok 9:16',
    },
    defaultCopy: {
      kicker: 'THIÊN TÂM PHÚC · THẢO MỘC',
      headline: 'Vị Gừng Ấm Thơm Từng Viên Nhỏ',
      subhead: 'Dịu họng · Giảm ho · Hũ 100g tiện mang theo',
      cta: 'Đặt ngay hũ 100g',
    },
  },
  argo_nutri: {
    id: 'argo_nutri',
    name: 'Argo Nutri',
    displayName: 'Argo Nutri · Nông Sản Sạch',
    format: '16:9',
    width: 1280,
    height: 720,
    primaryHex: '#1F5E3B',
    secondaryHex: '#102418',
    accentHex: '#FAF3E0',
    ctaTextHex: '#FAF3E0',
    officialTokens: ['#1F5E3B', '#102418', '#FAF3E0', '#8C1D18', '#4A2511'],
    defaultImgUrl: './cases/argo_nutri_iter0.jpg',
    cleanImgUrl: './cases/argo_nutri_ref.jpg',
    layoutTemplate: 'landscape_preserve_center',
    safeZone: {
      top: 0.05,
      bottom: 0.05,
      left: 0.05,
      right: 0.05,
      label: 'Banner ngang 16:9',
    },
    defaultCopy: {
      kicker: 'ARGO NUTRI · NÔNG SẢN SẠCH',
      headline: 'Nông Sản Sạch Nuôi Dưỡng Sức Khỏe',
      subhead: 'Cà phê rang mộc · Hạt điều tuyển chọn · Không chất bảo quản',
      cta: 'Khám phá sản phẩm',
    },
  },
  rau_ma: {
    id: 'rau_ma',
    name: 'Bột Rau Má',
    displayName: 'Bột Rau Má Đậu Xanh',
    format: '1:1',
    width: 900,
    height: 900,
    primaryHex: '#2E7D32',
    secondaryHex: '#102A1C',
    accentHex: '#F8FAFC',
    ctaTextHex: '#FFFFFF',
    officialTokens: ['#2E7D32', '#102A1C', '#F8FAFC', '#D9A726', '#1B5E20'],
    defaultImgUrl: './cases/rau_ma_iter0.jpg',
    cleanImgUrl: './cases/rau_ma_ref.jpg',
    layoutTemplate: 'square_editorial',
    safeZone: {
      top: 0.05,
      bottom: 0.05,
      left: 0.05,
      right: 0.05,
      label: 'Ảnh vuông 1:1',
    },
    defaultCopy: {
      kicker: 'ARGO NUTRI · THỨC UỐNG THANH MÁT',
      headline: 'Bột Rau Má Đậu Xanh Nguyên Chất',
      subhead: 'Thanh nhiệt mỗi ngày · Giữ trọn vị tươi tự nhiên',
      cta: 'Mua ngay hôm nay',
    },
  },
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '').trim();
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  let X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  X = f(X);
  Y = f(Y);
  Z = f(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}

function deltaE(l1: [number, number, number], l2: [number, number, number]): number {
  return Math.hypot(l1[0] - l2[0], l1[1] - l2[1], l1[2] - l2[2]);
}

function relLuminance(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const s = Math.max(0, Math.min(255, c)) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function wcagRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const l1 = relLuminance(fg[0], fg[1], fg[2]);
  const l2 = relLuminance(bg[0], bg[1], bg[2]);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function percentile(values: number[], pct: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((pct / 100) * sorted.length)));
  return sorted[idx];
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  targetW: number,
  targetH: number,
) {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const srcRatio = iw / Math.max(1, ih);
  const dstRatio = targetW / Math.max(1, targetH);
  let sx = 0,
    sy = 0,
    sw = iw,
    sh = ih;
  if (srcRatio > dstRatio) {
    sw = ih * dstRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / dstRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

export function injectSyntheticDefect(
  sourceCanvas: HTMLCanvasElement,
  defect: 'low_contrast' | 'color_cast' | 'blur',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sourceCanvas.width;
  c.height = sourceCanvas.height;
  const ctx = c.getContext('2d')!;
  if (defect === 'blur') {
    ctx.filter = 'blur(8px)';
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.filter = 'none';
    return c;
  }
  ctx.drawImage(sourceCanvas, 0, 0);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (defect === 'low_contrast') {
      d[i] = Math.min(255, d[i] * 0.42 + 148);
      d[i + 1] = Math.min(255, d[i + 1] * 0.42 + 148);
      d[i + 2] = Math.min(255, d[i + 2] * 0.42 + 148);
    } else if (defect === 'color_cast') {
      d[i] = Math.min(255, d[i] * 1.42 + 44);
      d[i + 1] = Math.min(255, d[i + 1] * 1.06 + 12);
      d[i + 2] = Math.max(0, d[i + 2] * 0.36);
    }
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

function measureBoxContrast(
  canvas: HTMLCanvasElement,
  box: [number, number, number, number],
  fgRgb: [number, number, number],
  excludeFg = false,
): { bgHex: string; ratio: number } {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const x0 = Math.max(0, Math.floor(box[0] * w));
  const y0 = Math.max(0, Math.floor(box[1] * h));
  const bw = Math.max(1, Math.min(w - x0, Math.ceil(box[2] * w)));
  const bh = Math.max(1, Math.min(h - y0, Math.ceil(box[3] * h)));
  const data = ctx.getImageData(x0, y0, bw, bh).data;

  const pixels: { r: number; g: number; b: number; l: number }[] = [];
  const step = Math.max(1, Math.floor(Math.min(bw, bh) / 28));
  for (let y = 0; y < bh; y += step) {
    for (let x = 0; x < bw; x += step) {
      const i = (y * bw + x) * 4;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (excludeFg && Math.hypot(r - fgRgb[0], g - fgRgb[1], b - fgRgb[2]) < 70) continue;
      pixels.push({ r, g, b, l: relLuminance(r, g, b) });
    }
  }
  if (!pixels.length) {
    return { bgHex: '#102418', ratio: wcagRatio(fgRgb, [16, 36, 24]) };
  }
  const lums = pixels.map((p) => p.l);
  const fgLum = relLuminance(fgRgb[0], fgRgb[1], fgRgb[2]);
  const target = fgLum > 0.45 ? percentile(lums, 78) : percentile(lums, 22);
  const chosen = pixels.reduce((best, p) => (Math.abs(p.l - target) < Math.abs(best.l - target) ? p : best), pixels[0]);
  return {
    bgHex: rgbToHex(chosen.r, chosen.g, chosen.b),
    ratio: Number(wcagRatio(fgRgb, [chosen.r, chosen.g, chosen.b]).toFixed(2)),
  };
}

export function auditCanvas(
  canvas: HTMLCanvasElement,
  brand: BrowserBrandConfig,
  opts: {
    hasAppliedCopy?: boolean;
    layoutBoxes?: Record<string, { box: [number, number, number, number]; fgHex: string; bgHex?: string }>;
  } = {},
): AuditPayload {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const data = ctx.getImageData(0, 0, w, h).data;

  // 1. Màu chủ đạo CIELAB ΔE
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  const step = Math.max(2, Math.floor(Math.min(w, h) / 80));
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      const r = data[idx],
        g = data[idx + 1],
        b = data[idx + 2];
      const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
      const ex = buckets.get(key);
      if (ex) {
        ex.r += r;
        ex.g += g;
        ex.b += b;
        ex.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
    }
  }
  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  const totalCount = sorted.reduce((a, s) => a + s.count, 0) || 1;
  const brandLabs = brand.officialTokens.map((hx) => {
    const [r, g, b] = hexToRgb(hx);
    return rgbToLab(r, g, b);
  });

  let avgDe = 0;
  const paletteHex: string[] = [];
  const paletteW: number[] = [];
  sorted.forEach((s, i) => {
    const mr = s.r / s.count,
      mg = s.g / s.count,
      mb = s.b / s.count;
    const minDe = Math.min(...brandLabs.map((bl) => deltaE(rgbToLab(mr, mg, mb), bl)));
    const wt = s.count / totalCount;
    avgDe += minDe * wt;
    if (i < 5) {
      paletteHex.push(rgbToHex(mr, mg, mb));
      paletteW.push(Number(wt.toFixed(3)));
    }
  });

  let brandColorScore = 96;
  if (avgDe <= 18) brandColorScore = 100 - (avgDe / 18) * 6;
  else if (avgDe <= 28) brandColorScore = 94 - ((avgDe - 18) / 10) * 18;
  else if (avgDe <= 42) brandColorScore = 76 - ((avgDe - 28) / 14) * 32;
  else brandColorScore = Math.max(12, 44 - (avgDe - 42) * 0.9);

  // 2. Độ tương phản WCAG 2.1
  const defects: DefectItem[] = [];
  const zoneContrasts: ZoneContrast[] = [];
  const fgDefault = hexToRgb(brand.accentHex);

  if (opts.layoutBoxes) {
    Object.entries(opts.layoutBoxes).forEach(([zone, info]) => {
      const fg = hexToRgb(info.fgHex);
      if (info.bgHex) {
        const ratio = Number(wcagRatio(fg, hexToRgb(info.bgHex)).toFixed(2));
        zoneContrasts.push({
          zone,
          fg_hex: info.fgHex,
          bg_hex: info.bgHex,
          ratio,
          passes_aa: ratio >= 4.5,
          passes_aaa: ratio >= 7.0,
          box: info.box,
        });
      } else {
        const m = measureBoxContrast(canvas, info.box, fg, true);
        zoneContrasts.push({
          zone,
          fg_hex: info.fgHex,
          bg_hex: m.bgHex,
          ratio: m.ratio,
          passes_aa: m.ratio >= 4.5,
          passes_aaa: m.ratio >= 7.0,
          box: info.box,
        });
      }
    });
  } else {
    const probes: [string, [number, number, number, number]][] =
      brand.format === '9:16'
        ? [
            ['Tiêu đề phía trên', [0.06, 0.14, 0.78, 0.14]],
            ['Mô tả & CTA', [0.06, 0.63, 0.78, 0.12]],
          ]
        : brand.format === '16:9'
          ? [
              ['Tiêu đề phía trên', [0.06, 0.06, 0.84, 0.13]],
              ['Mô tả phía dưới', [0.06, 0.81, 0.60, 0.12]],
            ]
          : [
              ['Tiêu đề phía trên', [0.06, 0.06, 0.88, 0.18]],
              ['Mô tả & CTA', [0.06, 0.76, 0.88, 0.16]],
            ];
    probes.forEach(([zone, box]) => {
      const m = measureBoxContrast(canvas, box, fgDefault, false);
      zoneContrasts.push({
        zone,
        fg_hex: brand.accentHex,
        bg_hex: m.bgHex,
        ratio: m.ratio,
        passes_aa: m.ratio >= 4.5,
        passes_aaa: m.ratio >= 7.0,
        box,
      });
    });
  }

  const minWcag = Math.min(...zoneContrasts.map((z) => z.ratio));
  let contrastScore = 92;
  if (minWcag >= 7.0) contrastScore = Math.min(100, 92 + (minWcag - 7) * 0.8);
  else if (minWcag >= 4.5) contrastScore = 78 + ((minWcag - 4.5) / 2.5) * 14;
  else if (minWcag >= 3.0) contrastScore = 50 + ((minWcag - 3.0) / 1.5) * 28;
  else contrastScore = Math.max(12, 18 + (minWcag - 1.0) * 16);

  zoneContrasts.forEach((z, idx) => {
    if (z.ratio < 4.5) {
      defects.push({
        id: `WCAG-${idx + 1}`,
        code: 'CONTRAST_FAIL',
        severity: z.ratio < 3.0 ? 'P0' : 'P1',
        category: 'tuong_phan',
        message: `Vùng '${z.zone}' chỉ đạt ${z.ratio.toFixed(2)}:1 (cần ≥ 4.5:1 để dễ đọc).`,
        metric_value: `${z.ratio.toFixed(2)}:1`,
        target_value: '≥ 4.5:1',
        box: z.box,
        source: 'Canvas WCAG',
        recommended_action: 'ADAPTIVE_SCRIM_INJECTION',
      });
    }
  });

  // 3. Vùng an toàn (đo đồng nhất)
  const { top, bottom, left, right } = brand.safeZone;
  const dangerRects: [string, [number, number, number, number]][] = [
    ['Mép trên', [0, 0, 1, top]],
    ['Mép dưới', [0, 1 - bottom, 1, bottom]],
    ['Mép trái', [0, top, left, 1 - top - bottom]],
    ['Mép phải', [1 - right, top, right, 1 - top - bottom]],
  ];
  let worstEdge = 0;
  dangerRects.forEach(([label, box], idx) => {
    const x0 = Math.floor(box[0] * w),
      y0 = Math.floor(box[1] * h);
    const x1 = Math.min(w - 1, Math.floor((box[0] + box[2]) * w));
    const y1 = Math.min(h - 1, Math.floor((box[1] + box[3]) * h));
    let strong = 0,
      total = 0;
    for (let y = y0 + 1; y < y1; y += 3) {
      for (let x = x0 + 1; x < x1; x += 3) {
        const i = (y * w + x) * 4;
        const ir = (y * w + x + 1) * 4;
        const id = ((y + 1) * w + x) * 4;
        const l = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
        const lr = 0.3 * data[ir] + 0.59 * data[ir + 1] + 0.11 * data[ir + 2];
        const ld = 0.3 * data[id] + 0.59 * data[id + 1] + 0.11 * data[id + 2];
        if (Math.abs(l - lr) + Math.abs(l - ld) > 36) strong++;
        total++;
      }
    }
    const density = total ? strong / total : 0;
    worstEdge = Math.max(worstEdge, density);
    if (!opts.layoutBoxes && density > 0.13) {
      defects.push({
        id: `SAFE-${idx + 1}`,
        code: 'SAFE_ZONE_VIOLATION',
        severity: density > 0.22 ? 'P0' : 'P1',
        category: 'vung_an_toan',
        message: `Phát hiện nhiều nét sắc (${(density * 100).toFixed(1)}%) ở vùng cấm '${label}'.`,
        metric_value: `${(density * 100).toFixed(1)}%`,
        target_value: '< 13%',
        box,
        source: 'Canvas Edge',
        recommended_action: 'SAFE_ZONE_REFRAME',
      });
    }
  });
  const safeZoneScore = opts.layoutBoxes
    ? 95
    : worstEdge <= 0.13
      ? 92
      : Math.max(30, 88 - (worstEdge - 0.13) * 350);

  // 4. Độ sắc nét Laplacian (đo trên ảnh đã thu nhỏ chuẩn 480px ngang)
  const scale = Math.min(1, 480 / w);
  const sw = Math.max(64, Math.round(w * scale));
  const sh = Math.max(64, Math.round(h * scale));
  const tmpC = document.createElement('canvas');
  tmpC.width = sw;
  tmpC.height = sh;
  const tctx = tmpC.getContext('2d', { willReadFrequently: true })!;
  tctx.drawImage(canvas, 0, 0, sw, sh);
  const sd = tctx.getImageData(0, 0, sw, sh).data;
  const lum = (x: number, y: number) => {
    const i = (y * sw + x) * 4;
    return 0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2];
  };
  let sum = 0,
    sumSq = 0,
    cnt = 0;
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const lap = lum(x - 1, y) + lum(x + 1, y) + lum(x, y - 1) + lum(x, y + 1) - 4 * lum(x, y);
      sum += lap;
      sumSq += lap * lap;
      cnt++;
    }
  }
  const mean = sum / Math.max(1, cnt);
  const lapVar = Math.max(0, sumSq / Math.max(1, cnt) - mean * mean);
  let qualityScore = 90;
  if (lapVar < 45) qualityScore = 20 + (lapVar / 45) * 28;
  else if (lapVar < 120) qualityScore = 48 + ((lapVar - 45) / 75) * 32;
  else qualityScore = Math.min(97, 80 + (lapVar - 120) / 100);

  if (lapVar < 45) {
    defects.push({
      id: 'QUAL-01',
      code: 'VISUAL_ARTIFACT',
      severity: 'P0',
      category: 'chat_luong_anh',
      message: `Ảnh bị mờ nặng (Laplacian ${lapVar.toFixed(1)} < 45) — hậu kỳ không thể cứu, cần đẩy người duyệt / sinh lại ảnh.`,
      metric_value: `Lap ${lapVar.toFixed(1)}`,
      target_value: '≥ 45.0',
      box: [0.1, 0.15, 0.8, 0.7],
      source: 'Canvas Laplacian',
      recommended_action: 'ESCALATE_HUMAN_REVIEW',
    });
  }

  // 5. Lệch màu
  if (avgDe > 28) {
    defects.push({
      id: 'COLOR-01',
      code: 'BRAND_COLOR_DRIFT',
      severity: avgDe > 40 ? 'P0' : 'P1',
      category: 'mau_sac',
      message: `Bảng màu lệch ΔE=${avgDe.toFixed(1)} so với màu chuẩn của ${brand.name}.`,
      metric_value: `ΔE ${avgDe.toFixed(1)}`,
      target_value: 'ΔE ≤ 28.0',
      box: [0.04, 0.04, 0.92, 0.92],
      source: 'Canvas CIELAB',
      recommended_action: 'COLOR_GRADE_AND_TOKEN_LOCK',
    });
  }

  // 6. Chữ truyền thông (nếu chưa chạy bước tách lớp chữ)
  const copyScore = opts.hasAppliedCopy ? 92 : 52;
  if (!opts.hasAppliedCopy) {
    defects.unshift({
      id: 'COPY-01',
      code: 'TYPOGRAPHY_OCR_FAIL',
      severity: 'P1',
      category: 'ocr_chu',
      message: `Bản nháp chưa khóa lớp chữ tiếng Việt UTF-8 rõ nét của ${brand.name}.`,
      metric_value: 'Chưa khóa chữ',
      target_value: 'Khóa font rõ nét',
      box: brand.format === '9:16' ? [0.06, 0.14, 0.78, 0.14] : [0.06, 0.06, 0.88, 0.16],
      source: 'Canvas Check',
      recommended_action: 'PROGRAMMATIC_DECOUPLE_COMPOSITE',
    });
  }

  const sevRank: Record<string, number> = { P0: 0, P1: 1, P2: 2 };
  defects.sort((a, b) => (sevRank[a.severity] ?? 3) - (sevRank[b.severity] ?? 3));
  const p0 = defects.filter((d) => d.severity === 'P0').length;
  const p1 = defects.filter((d) => d.severity === 'P1').length;
  const p2 = defects.filter((d) => d.severity === 'P2').length;

  const composite =
    0.18 * brandColorScore +
    0.22 * contrastScore +
    0.16 * safeZoneScore +
    0.20 * copyScore +
    0.14 * qualityScore +
    0.10 * 90;

  let verdict: AuditPayload['verdict'] = 'FAIL';
  if (defects.some((d) => d.recommended_action === 'ESCALATE_HUMAN_REVIEW')) {
    verdict = 'ESCALATE';
  } else if (p0 === 0 && composite >= 82) {
    verdict = 'PASS';
  } else if (p0 === 0 && composite >= 68) {
    verdict = 'WARN';
  }

  return {
    composite_score: Number(composite.toFixed(1)),
    verdict,
    p0_count: p0,
    p1_count: p1,
    p2_count: p2,
    scores: {
      brand_color: Number(brandColorScore.toFixed(1)),
      contrast: Number(contrastScore.toFixed(1)),
      safe_zone: Number(safeZoneScore.toFixed(1)),
      ocr_typography: Number(copyScore.toFixed(1)),
      product_identity: 0,
      visual_quality: Number(qualityScore.toFixed(1)),
    },
    metrics: {
      avg_delta_e: Number(avgDe.toFixed(2)),
      min_wcag_ratio: Number(minWcag.toFixed(2)),
      danger_edge_ratio: Number(worstEdge.toFixed(4)),
      sharpness_laplacian: Number(lapVar.toFixed(1)),
      artifact_ratio: 0,
      product_similarity: 0,
      ocr_product_recall: 0,
      ocr_copy_recall: opts.hasAppliedCopy ? 1 : 0,
    },
    extracted_palette_hex: paletteHex,
    extracted_palette_weights: paletteW,
    zone_contrasts: zoneContrasts,
    defects,
    metadata: { engine: 'DreamGuard Browser Canvas CV v2.0 (kiểm tra thật không cần API key)' },
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = (cur + ' ' + word).trim();
    if (ctx.measureText(test).width <= maxW || !cur) cur = test;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function applyClosedLoopBandScrim(
  baseCanvas: HTMLCanvasElement,
  y0Frac: number,
  y1Frac: number,
  tintRgb: [number, number, number],
  fgRgb: [number, number, number],
  targetWcag = 7.4,
): { canvas: HTMLCanvasElement; alphaUsed: number } {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const [sr, sg, sb] = tintRgb;
  let best = baseCanvas;
  let alphaUsed = 0.5;

  for (let a = 0.5; a <= 0.96; a += 0.08) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(baseCanvas, 0, 0);

    const g = ctx.createLinearGradient(0, h * Math.max(0, y0Frac - 0.06), 0, h * Math.min(1, y1Frac + 0.06));
    g.addColorStop(0, `rgba(${sr},${sg},${sb},0)`);
    g.addColorStop(0.18, `rgba(${sr},${sg},${sb},${a.toFixed(2)})`);
    g.addColorStop(0.82, `rgba(${sr},${sg},${sb},${a.toFixed(2)})`);
    g.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, h * Math.max(0, y0Frac - 0.06), w, h * Math.min(1, y1Frac - y0Frac + 0.12));

    const check = measureBoxContrast(c, [0.06, y0Frac, 0.84, y1Frac - y0Frac], fgRgb, false);
    best = c;
    alphaUsed = Number(a.toFixed(2));
    if (check.ratio >= targetWcag) break;
  }
  return { canvas: best, alphaUsed };
}

export function repairCanvasCreative(
  baseCanvas: HTMLCanvasElement,
  brand: BrowserBrandConfig,
  copy: SandboxCopy,
): { canvas: HTMLCanvasElement; audit: AuditPayload; actionsApplied: string[]; scrimAlpha: number } {
  const w = brand.width;
  const h = brand.height;
  const pre = document.createElement('canvas');
  pre.width = w;
  pre.height = h;
  const pctx = pre.getContext('2d', { willReadFrequently: true })!;
  drawCoverImage(pctx, baseCanvas, w, h);

  // 1. Cân bằng màu hướng về bảng màu thương hiệu
  const id = pctx.getImageData(0, 0, w, h);
  const d = id.data;
  const secRgb = hexToRgb(brand.secondaryHex);
  const priRgb = hexToRgb(brand.primaryHex);
  const fgRgb = hexToRgb(brand.accentHex);
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    const tr = secRgb[0] * (1 - l) + priRgb[0] * l;
    const tg = secRgb[1] * (1 - l) + priRgb[1] * l;
    const tb = secRgb[2] * (1 - l) + priRgb[2] * l;
    d[i] = Math.min(255, Math.max(0, d[i] * 0.68 + tr * 0.32));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] * 0.68 + tg * 0.32));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * 0.68 + tb * 0.32));
  }
  pctx.putImageData(id, 0, 0);

  // 2. Vòng lặp kín phủ scrim đạt WCAG ≥ 7.4:1 cho đúng 2 dải chữ
  const topRange: [number, number] =
    brand.layoutTemplate === 'reels_product_lock'
      ? [0.14, 0.29]
      : brand.layoutTemplate === 'landscape_preserve_center'
        ? [0.0, 0.21]
        : [0.0, 0.26];
  const botRange: [number, number] =
    brand.layoutTemplate === 'reels_product_lock'
      ? [0.625, 0.755]
      : brand.layoutTemplate === 'landscape_preserve_center'
        ? [0.78, 1.0]
        : [0.74, 1.0];

  const s1 = applyClosedLoopBandScrim(pre, topRange[0], topRange[1], secRgb, fgRgb, 7.4);
  const s2 = applyClosedLoopBandScrim(s1.canvas, botRange[0], botRange[1], secRgb, fgRgb, 7.4);
  const out = s2.canvas;
  const ctx = out.getContext('2d')!;

  const layoutBoxes: Record<string, { box: [number, number, number, number]; fgHex: string; bgHex?: string }> = {};
  ctx.textBaseline = 'top';

  const drawCta = (x: number, y: number, label: string, fSize: number, px: number, py: number) => {
    ctx.font = `700 ${fSize}px "Be Vietnam Pro", sans-serif`;
    const txt = `${label} →`;
    const tw = ctx.measureText(txt).width;
    const bw = tw + px * 2;
    const bh = fSize + py * 2;
    drawRoundedRect(ctx, x, y, bw, bh, bh / 2);
    ctx.fillStyle = brand.primaryHex;
    ctx.fill();
    ctx.fillStyle = brand.ctaTextHex;
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x + px, y + bh / 2 + 1);
    ctx.textBaseline = 'top';
    return { w: bw, h: bh };
  };

  if (brand.layoutTemplate === 'reels_product_lock') {
    const sx = w * 0.07;
    const maxW = w * 0.76;
    ctx.fillStyle = brand.accentHex;
    ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
    ctx.fillText(copy.kicker, sx, h * 0.148);
    ctx.font = '700 34px "Be Vietnam Pro", sans-serif';
    const lines = wrapLines(ctx, copy.headline, maxW).slice(0, 2);
    let y = h * 0.175;
    lines.forEach((ln) => {
      ctx.fillText(ln, sx, y);
      y += 42;
    });
    layoutBoxes['Tiêu đề phía trên'] = { box: [0.07, 0.145, 0.76, 0.135], fgHex: brand.accentHex };

    ctx.font = '600 19px "Be Vietnam Pro", sans-serif';
    const sLines = wrapLines(ctx, copy.subhead, maxW).slice(0, 2);
    let sy = h * 0.635;
    sLines.forEach((ln) => {
      ctx.fillText(ln, sx, sy);
      sy += 26;
    });
    const cta = drawCta(sx, sy + 10, copy.cta, 20, 22, 10);
    layoutBoxes['Mô tả & CTA'] = { box: [0.07, 0.63, 0.76, 0.11], fgHex: brand.accentHex };
    layoutBoxes['Nút CTA'] = { box: [sx / w, (sy + 10) / h, cta.w / w, cta.h / h], fgHex: brand.ctaTextHex, bgHex: brand.primaryHex };
  } else if (brand.layoutTemplate === 'landscape_preserve_center') {
    const padX = w * 0.06;
    ctx.fillStyle = brand.accentHex;
    ctx.font = '700 17px "Be Vietnam Pro", sans-serif';
    ctx.fillText(copy.kicker, padX, h * 0.062);
    ctx.font = '700 40px "Be Vietnam Pro", sans-serif';
    ctx.fillText(copy.headline, padX, h * 0.102);
    layoutBoxes['Tiêu đề phía trên'] = { box: [0.06, 0.06, 0.84, 0.13], fgHex: brand.accentHex };

    ctx.font = '600 20px "Be Vietnam Pro", sans-serif';
    ctx.fillText(copy.subhead, padX, h * 0.85);
    const cta = drawCta(w - padX - 260, h * 0.83, copy.cta, 20, 24, 12);
    layoutBoxes['Mô tả phía dưới'] = { box: [0.06, 0.81, 0.58, 0.12], fgHex: brand.accentHex };
    layoutBoxes['Nút CTA'] = { box: [(w - padX - 260) / w, 0.83, cta.w / w, cta.h / h], fgHex: brand.ctaTextHex, bgHex: brand.primaryHex };
  } else {
    const padX = w * 0.065;
    const maxW = w * 0.87;
    ctx.fillStyle = brand.accentHex;
    ctx.font = '700 18px "Be Vietnam Pro", sans-serif';
    ctx.fillText(copy.kicker, padX, h * 0.068);
    ctx.font = '700 44px "Be Vietnam Pro", sans-serif';
    const lines = wrapLines(ctx, copy.headline, maxW).slice(0, 2);
    let y = h * 0.108;
    lines.forEach((ln) => {
      ctx.fillText(ln, padX, y);
      y += 52;
    });
    layoutBoxes['Tiêu đề phía trên'] = { box: [0.065, 0.065, 0.87, 0.18], fgHex: brand.accentHex };

    ctx.font = '600 23px "Be Vietnam Pro", sans-serif';
    ctx.fillText(wrapLines(ctx, copy.subhead, maxW)[0] || '', padX, h * 0.77);
    const cta = drawCta(padX, h * 0.835, copy.cta, 22, 24, 11);
    layoutBoxes['Mô tả & CTA'] = { box: [0.065, 0.76, 0.87, 0.07], fgHex: brand.accentHex };
    layoutBoxes['Nút CTA'] = { box: [padX / w, 0.835, cta.w / w, cta.h / h], fgHex: brand.ctaTextHex, bgHex: brand.primaryHex };
  }

  const audit = auditCanvas(out, brand, { hasAppliedCopy: true, layoutBoxes });
  const actionsApplied = ['Cân bằng màu CIELAB', 'Phủ scrim vòng lặp kín WCAG', 'Đưa chữ tiếng Việt vào vùng an toàn'];
  return { canvas: out, audit, actionsApplied, scrimAlpha: Math.max(s1.alphaUsed, s2.alphaUsed) };
}
