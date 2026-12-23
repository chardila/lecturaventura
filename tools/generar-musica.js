// Melodía suave para los cuentos (arpegios tipo caja de música), original y siempre igual.
// Uso: node tools/generar-musica.js  ->  audio/musica/cuento.wav (bucle de 17,6 s)
var fs = require("fs");
var path = require("path");

var R = 24000, STEP = 0.55, PEAK = 2400;
var CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
var ORDER = [0, 1, 2, 3, 2, 1, 2, 1];
var OUT = "audio/musica/cuento.wav";

function melody() {
  var total = Math.floor(R * STEP * ORDER.length * CHORDS.length), buf = new Float64Array(total);
  CHORDS.forEach(function (chord, ci) {
    ORDER.forEach(function (idx, k) {
      var f = 440 * Math.pow(2, (chord[idx] + 12 - 69) / 12);
      var start = Math.floor((ci * ORDER.length + k) * STEP * R);
      for (var i = 0; i < R * 1.6; i++) {
        var t = i / R;
        // El final da la vuelta al principio: así el bucle no tiene corte.
        buf[(start + i) % total] += Math.sin(2 * Math.PI * f * t) * Math.exp(-3 * t) * Math.min(1, t * 200);
      }
    });
  });
  var peak = buf.reduce(function (p, x) { return Math.max(p, Math.abs(x)); }, 0);
  return Int16Array.from(buf, function (x) { return Math.trunc(x / peak * PEAK); });
}

function wav(samples) {
  var data = Buffer.alloc(samples.length * 2), head = Buffer.alloc(44);
  samples.forEach(function (s, i) { data.writeInt16LE(s, i * 2); });
  head.write("RIFF", 0); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(R, 24); head.writeUInt32LE(R * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write("data", 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

module.exports = { melody: melody, wav: wav, OUT: OUT };

if (require.main === module) {
  var out = path.join(__dirname, "..", OUT);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, wav(melody()));
  console.log("Escrito " + OUT);
}
