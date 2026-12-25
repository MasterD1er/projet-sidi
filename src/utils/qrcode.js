/**
 * SIDI-CAM — Générateur QR Code ISO/IEC 18004 (Byte Mode, Versions 1 à 10, ECC M/L)
 * Module universel UMD (compatible Node.js CommonJS + Navigateur, zéro dépendance externe).
 * Charte Master Design SARL : modules #042e38 sur fond #ffffff (contraste 14.8:1, zéro noir).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SIDICAM_QR = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ==================== GF(256) & REED-SOLOMON ==================== */
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGaloisField() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecCount - 1; j++) {
        res[j] = res[j + 1];
      }
      res[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  /* ==================== TABLES ISO/IEC 18004 (V1..V12) ==================== */
  // Format: [dataCodewords, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW]
  const VERSION_SPECS = {
    H: [
      null,
      [9, 17, 1, 9, 0, 0],
      [16, 28, 1, 16, 0, 0],
      [26, 22, 2, 13, 0, 0],
      [36, 16, 4, 9, 0, 0],
      [46, 22, 2, 11, 2, 12],
      [60, 28, 4, 15, 0, 0],
      [66, 26, 4, 13, 1, 14],
      [86, 26, 4, 14, 2, 15],
      [100, 24, 4, 12, 4, 13],
      [122, 28, 6, 15, 2, 16],
      [140, 24, 3, 12, 8, 13],
      [158, 28, 7, 14, 4, 15],
    ],
    M: [
      null,
      [16, 10, 1, 16, 0, 0],
      [28, 16, 1, 28, 0, 0],
      [44, 26, 1, 44, 0, 0],
      [64, 18, 2, 32, 0, 0],
      [86, 24, 2, 43, 0, 0],
      [108, 16, 4, 27, 0, 0],
      [124, 18, 4, 31, 0, 0],
      [154, 22, 2, 38, 2, 39],
      [182, 22, 3, 36, 2, 37],
      [216, 26, 4, 43, 1, 44],
      [254, 30, 1, 50, 4, 51],
      [290, 22, 6, 36, 2, 37],
    ],
    L: [
      null,
      [19, 7, 1, 19, 0, 0],
      [34, 10, 1, 34, 0, 0],
      [55, 15, 1, 55, 0, 0],
      [80, 20, 1, 80, 0, 0],
      [108, 26, 1, 108, 0, 0],
      [136, 18, 2, 68, 0, 0],
      [156, 20, 2, 78, 0, 0],
      [194, 24, 2, 97, 0, 0],
      [232, 30, 2, 116, 0, 0],
      [274, 18, 2, 68, 2, 69],
      [324, 20, 4, 81, 0, 0],
      [370, 24, 2, 92, 2, 93],
    ],
  };

  const ALIGNMENT_CENTERS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
  ];

  // ISO ECC format indicator bits: L=01, M=00, Q=11, H=10
  const ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };
  const BRAND_LOGO_URL = 'public/logo-master-design-3d.jpg';

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(String(str || '')));
    }
    const s = unescape(encodeURIComponent(String(str || '')));
    const out = [];
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function pickVersionAndLevel(byteLen, preferredLevel) {
    const level = preferredLevel === 'L' ? 'L' : preferredLevel === 'M' ? 'M' : 'H';
    const tryOrder = level === 'H' ? ['H', 'M', 'L'] : level === 'M' ? ['M', 'L'] : ['L'];
    for (let t = 0; t < tryOrder.length; t++) {
      const lv = tryOrder[t];
      const table = VERSION_SPECS[lv];
      for (let v = 1; v < table.length; v++) {
        const countBits = v <= 9 ? 8 : 16;
        const neededBits = 4 + countBits + byteLen * 8;
        const capacityBits = table[v][0] * 8;
        if (neededBits <= capacityBits) {
          return { version: v, level: lv, spec: table[v] };
        }
      }
    }
    throw new Error('QR payload exceeds supported length (max 367 UTF-8 bytes).');
  }

  function encodeDataCodewords(bytes, version, totalDataCW) {
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Mode indicator: Byte (0100)
    pushBits(0b0100, 4);
    // Character count indicator
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    // Data bytes
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const totalBits = totalDataCW * 8;
    // Terminator (up to 4 zero bits)
    const termLen = Math.min(4, totalBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    // Byte alignment padding
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }

    // Pad codewords alternating 0xEC and 0x11
    let padToggle = 0;
    while (codewords.length < totalDataCW) {
      codewords.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }
    return codewords;
  }

  function interleaveBlocks(dataCW, spec) {
    const [, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW] = spec;
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let i = 0; i < g1Blocks; i++) {
      const blk = dataCW.slice(offset, offset + g1DataCW);
      offset += g1DataCW;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const blk = dataCW.slice(offset, offset + g2DataCW);
      offset += g2DataCW;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }

    const result = [];
    const maxDataLen = Math.max(g1DataCW, g2DataCW);
    for (let col = 0; col < maxDataLen; col++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (col < dataBlocks[b].length) result.push(dataBlocks[b][col]);
      }
    }
    for (let col = 0; col < ecPerBlock; col++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        result.push(ecBlocks[b][col]);
      }
    }
    return result;
  }

  /* ==================== MATRIX CONSTRUCTION ==================== */
  function createEmptyMatrix(size) {
    const modules = [];
    const isFunc = [];
    for (let r = 0; r < size; r++) {
      modules.push(new Uint8Array(size));
      isFunc.push(new Uint8Array(size));
    }
    return { size, modules, isFunc };
  }

  function setFunc(mat, r, c, dark) {
    if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) return;
    mat.modules[r][c] = dark ? 1 : 0;
    mat.isFunc[r][c] = 1;
  }

  function drawFinderPattern(mat, topR, topC) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = topC + dc;
        if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) continue;
        const isBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(mat, r, c, !isBorder && (isOuter || isInner));
      }
    }
  }

  function drawAlignmentPattern(mat, centerR, centerC) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunc(mat, centerR + dr, centerC + dc, dist === 2 || dist === 0);
      }
    }
  }

  function drawFunctionPatterns(mat, version) {
    const size = mat.size;

    // 3 Finder patterns + separators
    drawFinderPattern(mat, 0, 0);
    drawFinderPattern(mat, 0, size - 7);
    drawFinderPattern(mat, size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      if (!mat.isFunc[6][i]) setFunc(mat, 6, i, dark);
      if (!mat.isFunc[i][6]) setFunc(mat, i, 6, dark);
    }

    // Alignment patterns
    const centers = ALIGNMENT_CENTERS[version] || [];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const r = centers[i];
        const c = centers[j];
        // Skip overlaps with the 3 finder patterns
        const onTopLeft = i === 0 && j === 0;
        const onTopRight = i === 0 && j === centers.length - 1;
        const onBottomLeft = i === centers.length - 1 && j === 0;
        if (onTopLeft || onTopRight || onBottomLeft) continue;
        drawAlignmentPattern(mat, r, c);
      }
    }

    // Reserve format information areas (values written after mask choice)
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(mat, 8, i, false);
        setFunc(mat, i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(mat, 8, size - 1 - i, false);
    }
    for (let i = 0; i < 7; i++) {
      setFunc(mat, size - 1 - i, 8, false);
    }
    // Dark module (always dark)
    setFunc(mat, 4 * version + 9, 8, true);

    // Version information (versions 7+)
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      }
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((bits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(mat, a, b, dark);
        setFunc(mat, b, a, dark);
      }
    }
  }

  function placeCodewords(mat, codewords) {
    const size = mat.size;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // Skip vertical timing column
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (mat.isFunc[r][c]) continue;
          let dark = 0;
          if (bitIdx < totalBits) {
            const cw = codewords[bitIdx >>> 3];
            dark = (cw >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mat.modules[r][c] = dark;
        }
      }
      upward = !upward;
    }
  }

  function computeFormatBits(level, mask) {
    const data = (ECC_FORMAT_BITS[level] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function writeFormatBits(modules, size, level, mask) {
    const bits = computeFormatBits(level, mask);
    // Bit 0 is LSB, bit 14 is MSB
    // First copy (around top-left finder)
    for (let i = 0; i <= 5; i++) modules[i][8] = (bits >>> i) & 1;
    modules[7][8] = (bits >>> 6) & 1;
    modules[8][8] = (bits >>> 7) & 1;
    modules[8][7] = (bits >>> 8) & 1;
    for (let i = 9; i < 15; i++) modules[8][14 - i] = (bits >>> i) & 1;

    // Second copy (top-right and bottom-left strips)
    for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = (bits >>> i) & 1;
    for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = (bits >>> i) & 1;
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function evaluatePenalty(modules, size) {
    let penalty = 0;

    // Rule 1: runs of 5+ same-colored modules in rows and columns
    for (let r = 0; r < size; r++) {
      let runColor = modules[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = modules[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }

    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Rule 3: finder-like 1:1:3:1:1 patterns with 4 light modules on either side
    const pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let m1 = true;
        let m2 = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r][c + k] !== pat1[k]) m1 = false;
          if (modules[r][c + k] !== pat2[k]) m2 = false;
        }
        if (m1 || m2) penalty += 40;
      }
    }
    for (let c = 0; c < size; c++) {
      for (let r = 0; r <= size - 11; r++) {
        let m1 = true;
        let m2 = true;
        for (let k = 0; k < 11; k++) {
          if (modules[r + k][c] !== pat1[k]) m1 = false;
          if (modules[r + k][c] !== pat2[k]) m2 = false;
        }
        if (m1 || m2) penalty += 40;
      }
    }

    // Rule 4: balance of dark vs light modules
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) darkCount++;
      }
    }
    const pct = (darkCount * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    penalty += k * 10;

    return penalty;
  }

  /**
   * Génère la matrice QR Code ISO/IEC 18004 complète pour une chaîne UTF-8.
   */
  function generateQrMatrix(text, preferredLevel) {
    const bytes = toUtf8Bytes(text);
    const { version, level, spec } = pickVersionAndLevel(bytes.length, preferredLevel || 'H');
    const dataCW = encodeDataCodewords(bytes, version, spec[0]);
    const finalCW = interleaveBlocks(dataCW, spec);
    const size = 17 + 4 * version;

    const base = createEmptyMatrix(size);
    drawFunctionPatterns(base, version);
    placeCodewords(base, finalCW);

    let bestMask = 0;
    let bestPenalty = Infinity;
    let bestModules = null;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = base.modules.map((row) => new Uint8Array(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!base.isFunc[r][c] && maskBit(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      writeFormatBits(candidate, size, level, mask);
      const pen = evaluatePenalty(candidate, size);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = mask;
        bestModules = candidate;
      }
    }

    return {
      version,
      level,
      mask: bestMask,
      size,
      modules: bestModules,
    };
  }

  /**
   * Construit l'URL publique du Vérificateur Mairie pour un code QR et une commande optionnelle.
   */
  function buildVerifyUrl(qrCodeId, baseOrigin, orderId) {
    let origin = baseOrigin || '';
    if (!origin && typeof window !== 'undefined' && window.location && window.location.origin) {
      origin = window.location.origin;
    }
    const cleanOrigin = origin.replace(/\/+$/, '');
    const params = [];
    if (qrCodeId) params.push(`qr=${encodeURIComponent(String(qrCodeId).trim())}`);
    if (orderId) params.push(`order=${encodeURIComponent(String(orderId).trim())}`);
    const query = params.length ? `?${params.join('&')}` : '';
    return `${cleanOrigin}/verify.html${query}`;
  }

  /**
   * Construit l'URL publique de vérification d'un reçu de paiement officiel (/verif?rec=...).
   */
  function buildReceiptVerifyUrl(receiptRef, baseOrigin) {
    let origin = baseOrigin || '';
    if (!origin && typeof window !== 'undefined' && window.location && window.location.origin) {
      origin = window.location.origin;
    }
    const cleanOrigin = origin.replace(/\/+$/, '');
    const rec = String(receiptRef || '').trim();
    return rec ? `${cleanOrigin}/verif?rec=${encodeURIComponent(rec)}` : `${cleanOrigin}/verif`;
  }

  /**
   * Construit l'URL publique de vérification d'un dossier de Permis d'implanter / de bâtir.
   */
  function buildPermisVerifyUrl(token, baseOrigin) {
    let origin = baseOrigin || '';
    if (!origin && typeof window !== 'undefined' && window.location && window.location.origin) {
      origin = window.location.origin;
    }
    const cleanOrigin = origin.replace(/\/+$/, '');
    const tok = String(token || '').trim();
    return tok
      ? `${cleanOrigin}/verify-permis.html?token=${encodeURIComponent(tok)}`
      : `${cleanOrigin}/verify-permis.html`;
  }

  /**
   * Génère un SVG scannable avec quiet zone (4 modules), niveau ECC H (~30 %),
   * couleur charte #042e38 sur #ffffff et logo Master Design centré avec pastille blanche.
   */
  let svgClipCounter = 0;
  function renderQrSvgString(text, options) {
    const opts = options || {};
    const dim = Number(opts.size) || 140;
    const quiet = opts.quietZone != null ? Number(opts.quietZone) : 4;
    const darkColor = opts.darkColor || '#042e38';
    const lightColor = opts.lightColor || '#ffffff';
    const showLogo = opts.showLogo !== false;
    const logoUrl = opts.logoUrl || BRAND_LOGO_URL;
    const ariaLabel = String(opts.ariaLabel || 'QR Code Vérificateur Mairie SIDI-CAM').replace(/"/g, '&quot;');

    const qr = generateQrMatrix(text, opts.level || 'H');
    const viewSize = qr.size + quiet * 2;
    const paths = [];
    for (let r = 0; r < qr.size; r++) {
      let c = 0;
      while (c < qr.size) {
        if (!qr.modules[r][c]) {
          c++;
          continue;
        }
        const startC = c;
        while (c < qr.size && qr.modules[r][c]) c++;
        const runW = c - startC;
        paths.push(`M${startC + quiet},${r + quiet}h${runW}v1h-${runW}z`);
      }
    }

    let logoOverlay = '';
    if (showLogo && logoUrl) {
      const clipId = `sidiQrLogoClip_${++svgClipCounter}`;
      const center = viewSize / 2;
      const logoRadius = viewSize * 0.105; // ~21 % diameter
      const padRadius = logoRadius + viewSize * 0.025; // crisp white halo (~5 px equiv)
      const imgSize = logoRadius * 2.26; // slight zoom to match circular badge framing
      logoOverlay =
        `<defs><clipPath id="${clipId}"><circle cx="${center}" cy="${center}" r="${logoRadius.toFixed(2)}"/></clipPath></defs>` +
        `<circle cx="${center}" cy="${center}" r="${padRadius.toFixed(2)}" fill="${lightColor}"/>` +
        `<image href="${logoUrl}" x="${(center - imgSize / 2).toFixed(2)}" y="${(center - imgSize / 2).toFixed(2)}" width="${imgSize.toFixed(2)}" height="${imgSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${dim}" height="${dim}" role="img" aria-label="${ariaLabel}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="${lightColor}"/><path d="${paths.join('')}" fill="${darkColor}"/>${logoOverlay}</svg>`;
  }

  /**
   * Dessine le QR Code haute résolution sur <canvas> avec le logo Master Design centré.
   */
  function renderQrCanvas(text, options) {
    const opts = options || {};
    const sizePx = Number(opts.size) || 512;
    const quiet = opts.quietZone != null ? Number(opts.quietZone) : 4;
    const darkColor = opts.darkColor || '#042e38';
    const lightColor = opts.lightColor || '#ffffff';
    const logoUrl = opts.logoUrl || BRAND_LOGO_URL;
    const showLogo = opts.showLogo !== false;

    const qr = generateQrMatrix(text, opts.level || 'H');
    const totalModules = qr.size + quiet * 2;
    const canvas = document.createElement('canvas');
    canvas.width = sizePx;
    canvas.height = sizePx;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, sizePx, sizePx);

    const cell = sizePx / totalModules;
    ctx.fillStyle = darkColor;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (!qr.modules[r][c]) continue;
        const x = Math.floor((c + quiet) * cell);
        const y = Math.floor((r + quiet) * cell);
        const w = Math.ceil((c + quiet + 1) * cell) - x;
        const h = Math.ceil((r + quiet + 1) * cell) - y;
        ctx.fillRect(x, y, w, h);
      }
    }

    if (!showLogo || !logoUrl) {
      return Promise.resolve(canvas);
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const cx = sizePx / 2;
        const cy = sizePx / 2;
        const logoDiameter = sizePx * 0.21;
        const logoRadius = logoDiameter / 2;
        const haloRadius = logoRadius + Math.max(5, Math.round(sizePx * 0.02));

        // White contrast halo
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
        ctx.fillStyle = lightColor;
        ctx.fill();
        ctx.restore();

        // Circular clipped Master Design logo
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, logoRadius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const drawSize = logoDiameter * 1.13;
        ctx.drawImage(img, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
        ctx.restore();

        resolve(canvas);
      };
      img.onerror = () => resolve(canvas);
      img.src = logoUrl;
    });
  }

  /**
   * Exporte et télécharge le QR Code en PNG haute définition avec logo central fusionné.
   */
  async function downloadQrPng(text, filename, options) {
    const canvas = await renderQrCanvas(text, options);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename || 'sidi-cam-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return dataUrl;
  }

  return {
    BRAND_LOGO_URL,
    generateQrMatrix,
    buildVerifyUrl,
    buildReceiptVerifyUrl,
    buildPermisVerifyUrl,
    renderQrSvgString,
    renderQrCanvas,
    downloadQrPng,
    _computeFormatBits: computeFormatBits,
  };
});
