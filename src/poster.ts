export async function poster(
  title: string,
  lines: string[],
  vertical: boolean,
  style: string,
) {
  await document.fonts.ready;
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d")!,
    w = (c.width = vertical ? 1080 : 1920),
    h = (c.height = vertical ? 1920 : 1080);
  const clean = style === "Clean",
    accent = style === "Arena" ? "#b7ff39" : "#ff671e";
  ctx.fillStyle = clean ? "#fff8eb" : "#101114";
  ctx.fillRect(0, 0, w, h);
  if (!clean) {
    ctx.strokeStyle = accent + "33";
    ctx.lineWidth = 8;
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.arc(w, 0, 200 + i * 65, 0, 7);
      ctx.stroke();
    }
  }
  function write(
    s: string,
    y: number,
    size: number,
    color = clean ? "black" : "white",
  ) {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.font = "italic 800 " + size + 'px "Barlow Condensed"';
    ctx.fillText(s.toUpperCase(), w / 2, h * y, w * 0.88);
  }
  write("BaskHub", 0.1, 88, accent);
  write(title, 0.18, 54);
  write(lines[0], 0.32, 110);
  write(lines[1], 0.51, 190, accent);
  lines
    .slice(2)
    .forEach((s, i) =>
      write(
        s,
        0.59 + (i * 0.37) / Math.max(1, lines.length - 2),
        Math.min(62, (h * 0.33) / (lines.length - 2)),
      ),
    );
  return c.toDataURL();
}
