import sharp from "sharp";
const n = 980,
  data = Buffer.alloc(n * n * 4);
for (let i = 0; i < n * n; i++) {
  let x = ((i % n) - n / 2) / (n / 2 - 3),
    y = (Math.floor(i / n) - n / 2) / (n / 2 - 3);
  if (x * x + y * y > 1) continue;
  let z = Math.sqrt(1 - x * x - y * y),
    a = 0.84 * x - 0.543 * y,
    b = 0.543 * x + 0.84 * y,
    u = 0.94 * a + 0.341 * z,
    v = 0.98 * b - 0.2 * (0.94 * z - 0.341 * a);
  let d = Math.min(
    Math.abs(u),
    Math.abs(v),
    Math.abs(Math.abs(u) - 0.64 + 0.59 * v * v),
  );
  let grain = Math.random() - 0.5,
    h = Math.sin(x * 410 + grain) * Math.cos(y * 405 + grain);
  let light = Math.max(0, -0.54 * x - 0.66 * y + 0.52 * z),
    rim = Math.pow(1 - z, 3),
    f =
      (0.26 + 0.96 * light + rim * 0.59 + grain * 0.21 + h * 0.105) *
      (d < 0.021 ? 0.045 : d < 0.032 ? 0.68 : 1);
  let c = [243 * f + 10, 85 * f ** 1.65 + 9, 15 * f ** 3 + 8, 255];
  c.forEach((v, j) => (data[i * 4 + j] = Math.min(255, Math.max(0, v))));
}
await sharp(data, { raw: { width: n, height: n, channels: 4 } })
  .png({ palette: true })
  .toFile("public/ball.png");
