const VERSION_SPECS = [
  { version: 1, size: 21, totalData: 19, ecCount: 7, align: [] },
  { version: 2, size: 25, totalData: 34, ecCount: 10, align: [6, 18] },
  { version: 3, size: 29, totalData: 55, ecCount: 15, align: [6, 22] },
  { version: 4, size: 33, totalData: 80, ecCount: 20, align: [6, 26] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

const buildGeneratorPoly = (ecCount) => {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
};

const computeEcCodewords = (data, ecCount) => {
  const gen = buildGeneratorPoly(ecCount);
  const work = [...data, ...new Array(ecCount).fill(0)];
  for (let i = 0; i < data.length; i += 1) {
    const coef = work[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        work[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return work.slice(data.length);
};

const encodeFormatBits = (maskPattern) => {
  // Error correction level L = 01 (binary)
  const data = (0b01 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >> bit) & 1) {
      rem ^= 0x537 << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
};

const placeFinder = (modules, reserved, startRow, startCol, size) => {
  for (let r = -1; r <= 7; r += 1) {
    for (let c = -1; c <= 7; c += 1) {
      const rr = startRow + r;
      const cc = startCol + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const inOuter = r >= 0 && r <= 6 && (c === 0 || c === 6);
      const inOuterH = c >= 0 && c <= 6 && (r === 0 || r === 6);
      const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      modules[rr][cc] = inOuter || inOuterH || inInner ? 1 : 0;
      reserved[rr][cc] = true;
    }
  }
};

const placeAlignment = (modules, reserved, centerRow, centerCol) => {
  for (let r = -2; r <= 2; r += 1) {
    for (let c = -2; c <= 2; c += 1) {
      const rr = centerRow + r;
      const cc = centerCol + c;
      const isEdge = Math.abs(r) === 2 || Math.abs(c) === 2;
      const isCenter = r === 0 && c === 0;
      modules[rr][cc] = isEdge || isCenter ? 1 : 0;
      reserved[rr][cc] = true;
    }
  }
};

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const scoreMatrix = (matrix) => {
  const n = matrix.length;
  let penalty = 0;

  for (let r = 0; r < n; r += 1) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < n; c += 1) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  return penalty;
};

export const generateQrMatrix = (text) => {
  const encoder = new TextEncoder();
  const rawBytes = Array.from(encoder.encode(String(text || "")));
  const spec =
    VERSION_SPECS.find((item) => rawBytes.length + 2 <= item.totalData) ||
    VERSION_SPECS[VERSION_SPECS.length - 1];
  const bytes = rawBytes.slice(0, spec.totalData - 2);

  const bits = [];
  const pushBits = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) {
      bits.push((value >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  bytes.forEach((b) => pushBits(b, 8));

  const maxBits = spec.totalData * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) {
      byte = (byte << 1) | bits[i + b];
    }
    dataCodewords.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < spec.totalData) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  const ecCodewords = computeEcCodewords(dataCodewords, spec.ecCount);
  const allCodewords = [...dataCodewords, ...ecCodewords];
  const streamBits = [];
  allCodewords.forEach((cw) => {
    for (let i = 7; i >= 0; i -= 1) {
      streamBits.push((cw >> i) & 1);
    }
  });

  const { size, align } = spec;
  const base = Array.from({ length: size }, () => new Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

  placeFinder(base, reserved, 0, 0, size);
  placeFinder(base, reserved, 0, size - 7, size);
  placeFinder(base, reserved, size - 7, 0, size);

  for (let i = 8; i < size - 8; i += 1) {
    const val = i % 2 === 0 ? 1 : 0;
    base[6][i] = val;
    reserved[6][i] = true;
    base[i][6] = val;
    reserved[i][6] = true;
  }

  for (const r of align) {
    for (const c of align) {
      if (reserved[r][c]) continue;
      placeAlignment(base, reserved, r, c);
    }
  }

  // Reserve format info cells and set dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }
  base[4 * spec.version + 9][8] = 1;
  reserved[4 * spec.version + 9][8] = true;

  // Zig-zag placement of data + EC bits
  let bitCursor = 0;
  let goingUp = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = goingUp ? size - 1 - step : step;
      for (const offsetCol of [col, col - 1]) {
        if (!reserved[row][offsetCol]) {
          base[row][offsetCol] = bitCursor < streamBits.length ? streamBits[bitCursor] : 0;
          bitCursor += 1;
        }
      }
    }
    goingUp = !goingUp;
  }

  let bestMatrix = null;
  let bestPenalty = Infinity;

  for (let maskIdx = 0; maskIdx < MASK_FNS.length; maskIdx += 1) {
    const maskFn = MASK_FNS[maskIdx];
    const candidate = base.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : maskFn(r, c) ? val ^ 1 : val))
    );

    const formatBits = encodeFormatBits(maskIdx);
    for (let i = 0; i < 15; i += 1) {
      const bit = (formatBits >> i) & 1;
      if (i < 6) candidate[i][8] = bit;
      else if (i < 8) candidate[i + 1][8] = bit;
      else candidate[size - 15 + i][8] = bit;

      if (i < 8) candidate[8][size - 1 - i] = bit;
      else if (i < 9) candidate[8][7] = bit;
      else candidate[8][14 - i] = bit;
    }

    const penalty = scoreMatrix(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
};

export const buildQrSvgMarkup = (text, pixelSize = 92) => {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const quiet = 2;
  const viewSize = n + quiet * 2;
  const rects = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r][c] === 1) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#111" />`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="#fff" />${rects.join("")}</svg>`;
};
