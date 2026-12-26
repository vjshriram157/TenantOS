export const DEFAULT_COLOR = '#8B5CF6';

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const isHexColor = (value) => HEX_COLOR.test(value ?? '');

// WCAG relative luminance: 0 is black, 1 is white.
function luminance(hex) {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
  const [r, g, b] = [0, 2, 4].map((start) => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// White text on the brand colour, unless the colour is too light to read it on.
export function textColorOn(hex) {
  const contrastWithWhite = 1.05 / (luminance(hex) + 0.05);
  return contrastWithWhite >= 3 ? '#FFFFFF' : '#09090B';
}

// index.css derives every other brand shade from --tenant-primary.
export function applyBrandColor(color) {
  const hex = isHexColor(color) ? color : DEFAULT_COLOR;
  const { style } = document.documentElement;
  style.setProperty('--tenant-primary', hex);
  style.setProperty('--tenant-on-primary', textColorOn(hex));
}
