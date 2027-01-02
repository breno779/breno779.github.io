// Bandeiras desenhadas em canvas (sem escudos de federação).
export function desenhaBandeira(c, qual, w, h) {
  if (qual === 'brasil') {
    c.fillStyle = '#009b3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fedf00'; c.beginPath(); c.moveTo(w * .085, h / 2); c.lineTo(w / 2, h * .12); c.lineTo(w * .915, h / 2); c.lineTo(w / 2, h * .88); c.fill();
    c.fillStyle = '#002776'; c.beginPath(); c.arc(w / 2, h / 2, h * .25, 0, 7); c.fill();
    c.save(); c.clip(); c.strokeStyle = '#fff'; c.lineWidth = h * .045; c.beginPath(); c.arc(w * .4, h * 1.02, h * .52, 0, 7); c.stroke(); c.restore();
    c.fillStyle = '#fff'; for (const [x, y] of [[-.1, .1], [0, .14], [.1, .09], [.04, .04], [-.04, .06], [.14, .02], [.02, -.13]]) c.fillRect(w / 2 + x * h, h / 2 + y * h, h * .018, h * .018);
  } else {
    c.fillStyle = '#74acdf'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, h / 3, w, h / 3);
    c.fillStyle = '#f6b40e'; for (let i = 0; i < 16; i++) { c.save(); c.translate(w / 2, h / 2); c.rotate(i * Math.PI / 8); c.fillRect(-h * .008, 0, h * .016, h * .13); c.restore(); }
    c.beginPath(); c.arc(w / 2, h / 2, h * .065, 0, 7); c.fill();
  }
}
export function bandeira(qual, w = 96, h = 64) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhaBandeira(cv.getContext('2d'), qual, w, h); return cv; }
