import sharp from "sharp";
const svg = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="108" fill="#08090b"/><rect x="104" y="104" width="304" height="304" rx="88" fill="#6366f1"/><path d="M222 184 Q210 177 210 192 L210 320 Q210 335 223 328 L329 265 Q343 256 329 247 Z" fill="white"/></svg>`,
);
await Promise.all(
  [
    [192, "icon-192.png"],
    [512, "icon-512.png"],
    [512, "icon-maskable.png"],
    [180, "apple-touch-icon.png"],
  ].map(([size, name]) =>
    sharp(svg)
      .resize(size)
      .png()
      .toFile("public/" + name),
  ),
);
console.log("PWA icons generated.");
