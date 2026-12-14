// sRGB 通道取值 0～1，OKLCH 的明度取值 0～1，色相以度为单位。
export function hexToRgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
}

export function rgbToHex(rgb) {
  return '#' + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function linear(v) {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function encode(v) {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

export function rgbToOklch(rgb) {
  const [r, g, b] = rgb.map(linear);
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z;
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
  const bAxis = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
  const c = Math.hypot(a, bAxis);
  if (c < 1e-7) return { l, c: 0, h: 0 };
  return { l, c, h: (Math.atan2(bAxis, a) * 180 / Math.PI + 360) % 360 };
}

function linearRgb({ l, c, h }) {
  const a = c * Math.cos(h * Math.PI / 180);
  const b = c * Math.sin(h * Math.PI / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z
  ];
}

function inGamut(rgb) {
  return rgb.every(v => v >= -1e-7 && v <= 1 + 1e-7);
}

export function oklchToRgb(color) {
  let rgb = linearRgb(color);
  if (!inGamut(rgb)) {
    // 保留明度和色相，二分寻找 sRGB 内最大的彩度。
    let low = 0;
    let high = color.c;
    for (let i = 0; i < 18; i++) {
      const c = (low + high) / 2;
      if (inGamut(linearRgb({ ...color, c }))) low = c;
      else high = c;
    }
    rgb = linearRgb({ ...color, c: low });
  }
  return rgb.map(v => encode(Math.min(1, Math.max(0, v))));
}

export function contrastRatio(first, second) {
  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
