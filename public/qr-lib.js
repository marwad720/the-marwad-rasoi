/**
 * Lightweight, zero-dependency ISO/IEC 18004 QR Code Generator (Byte mode, EC Level M, Versions 1-10)
 * Exposes window.QRCodeGen = { renderToCanvas(canvas, text, options), toDataURL(text, options) }
 */
(function (global) {
  'use strict';

  // GF(256) tables with primitive polynomial 0x11d (285)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsCompute(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];
      res[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Version specs for Error Correction Level M (index 1..10)
  // [totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksGroup2, dataPerBlockG2, alignmentCenters]
  const VERSION_SPECS_M = [
    null,
    [26, 10, 1, 16, 0, 0, []],
    [44, 16, 1, 28, 0, 0, [6, 18]],
    [70, 26, 1, 44, 0, 0, [6, 22]],
    [100, 18, 2, 32, 0, 0, [6, 26]],
    [134, 24, 2, 43, 0, 0, [6, 30]],
    [172, 16, 4, 27, 0, 0, [6, 34]],
    [196, 18, 4, 31, 0, 0, [6, 22, 38]],
    [242, 22, 2, 38, 2, 39, [6, 24, 42]],
    [292, 22, 3, 36, 2, 37, [6, 26, 46]],
    [346, 26, 4, 43, 1, 44, [6, 28, 50]]
  ];

  // Version info bits for versions 7..10
  const VERSION_INFO_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  // Precomputed 15-bit format strings for EC Level M (00) and mask 0..7
  const FORMAT_BITS_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const spec = VERSION_SPECS_M[v];
      const dataCap = spec[2] * spec[3] + spec[4] * spec[5];
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= dataCap * 8) return v;
    }
    throw new Error('Text too long for QR Code (max ~210 bytes)');
  }

  function encodeData(bytes, version) {
    const spec = VERSION_SPECS_M[version];
    const totalDataCodewords = spec[2] * spec[3] + spec[4] * spec[5];
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }

    // Mode: Byte (0100)
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    // Terminator
    const maxBits = totalDataCodewords * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    // Convert to bytes
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      codewords.push(val);
    }

    // Pad bytes 0xEC, 0x11
    let padToggle = 0;
    while (codewords.length < totalDataCodewords) {
      codewords.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }

    // Split into blocks and compute RS EC
    const ecLen = spec[1];
    const g1Count = spec[2], g1Len = spec[3];
    const g2Count = spec[4], g2Len = spec[5];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let i = 0; i < g1Count; i++) {
      const blk = codewords.slice(offset, offset + g1Len);
      offset += g1Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsCompute(blk, ecLen));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = codewords.slice(offset, offset + g2Len);
      offset += g2Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsCompute(blk, ecLen));
    }

    // Interleave data codewords
    const finalBytes = [];
    const maxDataLen = Math.max(g1Len, g2Len);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalBytes.push(blk[i]);
      }
    }
    // Interleave EC codewords
    for (let i = 0; i < ecLen; i++) {
      for (const blk of ecBlocks) {
        finalBytes.push(blk[i]);
      }
    }
    return finalBytes;
  }

  function buildMatrix(text) {
    const bytes = toUtf8Bytes(text);
    const version = chooseVersion(bytes.length);
    const size = version * 4 + 17;
    const codewords = encodeData(bytes, version);

    // 0 = empty, 1 = light, 2 = dark
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 2 : 1;
      isFunc[r][c] = 1;
    }

    // Finder patterns + separators
    function drawFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark =
            inOuter &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
              (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, dark);
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const centers = VERSION_SPECS_M[version][6];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const r0 = centers[i], c0 = centers[j];
        if (isFunc[r0][c0]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r0 + dr, c0 + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module
    setFunc(size - 8, 8, true);

    // Reserve format info areas
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }

    // Version info for versions >= 7
    if (version >= 7) {
      const vBits = VERSION_INFO_BITS[version];
      for (let i = 0; i < 18; i++) {
        const dark = ((vBits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // Place data bits
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            modules[r][c] = dark ? 2 : 1;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate masks 0..7 and pick lowest penalty
    function maskCond(mask, r, c) {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
      return false;
    }

    function applyFormat(grid, mask) {
      const bits = FORMAT_BITS_M[mask];
      for (let i = 0; i <= 5; i++) grid[8][i] = ((bits >>> (14 - i)) & 1) ? 2 : 1;
      grid[8][7] = ((bits >>> 8) & 1) ? 2 : 1;
      grid[8][8] = ((bits >>> 7) & 1) ? 2 : 1;
      grid[7][8] = ((bits >>> 6) & 1) ? 2 : 1;
      for (let i = 0; i <= 5; i++) grid[5 - i][8] = ((bits >>> (5 - i)) & 1) ? 2 : 1;

      for (let i = 0; i <= 7; i++) grid[8][size - 1 - i] = ((bits >>> i) & 1) ? 2 : 1;
      for (let i = 0; i <= 6; i++) grid[size - 7 + i][8] = ((bits >>> (14 - i)) & 1) ? 2 : 1;
    }

    function penaltyScore(grid) {
      let score = 0;
      // Rule 1: consecutive runs
      for (let r = 0; r < size; r++) {
        let runColor = grid[r][0], runLen = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      for (let c = 0; c < size; c++) {
        let runColor = grid[0][c], runLen = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else {
            runColor = grid[r][c];
            runLen = 1;
          }
        }
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            score += 3;
          }
        }
      }
      return score;
    }

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const grid = modules.map((row) => new Uint8Array(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskCond(m, r, c)) {
            grid[r][c] = grid[r][c] === 2 ? 1 : 2;
          }
        }
      }
      applyFormat(grid, m);
      const sc = penaltyScore(grid);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = grid;
      }
    }

    return { size, grid: bestGrid };
  }

  function renderToCanvas(canvas, text, options = {}) {
    const { size = 260, margin = 4, darkColor = '#111827', lightColor = '#ffffff' } = options;
    const qr = buildMatrix(text);
    const totalModules = qr.size + margin * 2;
    const scale = Math.max(2, Math.floor(size / totalModules));
    const canvasSize = totalModules * scale;
    canvas.width = canvasSize;
    canvas.height = canvasSize;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    ctx.fillStyle = darkColor;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.grid[r][c] === 2) {
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
    }
    return canvas;
  }

  function toDataURL(text, options = {}) {
    const canvas = document.createElement('canvas');
    renderToCanvas(canvas, text, options);
    return canvas.toDataURL('image/png');
  }

  global.QRCodeGen = { buildMatrix, renderToCanvas, toDataURL };
})(typeof window !== 'undefined' ? window : globalThis);
