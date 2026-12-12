// Genera images/icon.png (128x128): una llama sobre un cuadrado redondeado.
// Uso: node scripts/generar-icono.js
// No usa librerías: dibuja los píxeles y escribe el PNG a mano.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const TAMANO = 128;
const MUESTRAS = 4; // 4x4 muestras por píxel para suavizar los bordes

const FONDO = [31, 36, 48];
const mezclar = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// ¿El punto (x, y), en 0..1, cae dentro de una llama? `escala` la encoge hacia su base.
function dentroDeLlama(x, y, escala = 1) {
	const baseY = 0.8;
	const cx = 0.5;
	const radio = 0.27 * escala;
	const centroY = baseY - radio;
	const puntaY = baseY - 0.7 * escala;

	// Cuerpo redondo de la parte baja
	if ((x - cx) ** 2 + (y - centroY) ** 2 <= radio ** 2) {
		return true;
	}
	// Punta: se afina hacia arriba y se curva un poco a la derecha
	if (y >= puntaY && y < centroY) {
		const t = (y - puntaY) / (centroY - puntaY);
		const mitad = radio * Math.pow(t, 1.5);
		const centro = cx + 0.07 * escala * (1 - t);
		return Math.abs(x - centro) <= mitad;
	}
	return false;
}

function dentroDelFondo(x, y) {
	const margen = 0.04;
	const radio = 0.2;
	const px = Math.min(Math.max(x, margen + radio), 1 - margen - radio);
	const py = Math.min(Math.max(y, margen + radio), 1 - margen - radio);
	return (x - px) ** 2 + (y - py) ** 2 <= radio ** 2;
}

function colorEn(x, y) {
	if (!dentroDelFondo(x, y)) {
		return null;
	}
	if (dentroDeLlama(x, y, 0.5)) {
		return mezclar([255, 213, 79], [255, 244, 180], Math.min(Math.max((0.8 - y) / 0.4, 0), 1));
	}
	if (dentroDeLlama(x, y, 1)) {
		return mezclar([255, 87, 34], [255, 160, 0], Math.min(Math.max((0.8 - y) / 0.7, 0), 1));
	}
	return FONDO;
}

const pixeles = Buffer.alloc(TAMANO * TAMANO * 4);
for (let py = 0; py < TAMANO; py++) {
	for (let px = 0; px < TAMANO; px++) {
		let r = 0;
		let g = 0;
		let b = 0;
		let cubierto = 0;
		for (let sy = 0; sy < MUESTRAS; sy++) {
			for (let sx = 0; sx < MUESTRAS; sx++) {
				const color = colorEn((px + (sx + 0.5) / MUESTRAS) / TAMANO, (py + (sy + 0.5) / MUESTRAS) / TAMANO);
				if (color) {
					r += color[0];
					g += color[1];
					b += color[2];
					cubierto++;
				}
			}
		}
		const i = (py * TAMANO + px) * 4;
		if (cubierto > 0) {
			pixeles[i] = Math.round(r / cubierto);
			pixeles[i + 1] = Math.round(g / cubierto);
			pixeles[i + 2] = Math.round(b / cubierto);
		}
		pixeles[i + 3] = Math.round((255 * cubierto) / (MUESTRAS * MUESTRAS));
	}
}

// --- Escritura del PNG ---
const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) {
		c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	}
	return c >>> 0;
});

function crc32(buffer) {
	let c = 0xffffffff;
	for (const byte of buffer) {
		c = TABLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
	}
	return (c ^ 0xffffffff) >>> 0;
}

function bloque(tipo, datos) {
	const longitud = Buffer.alloc(4);
	longitud.writeUInt32BE(datos.length);
	const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(cuerpo));
	return Buffer.concat([longitud, cuerpo, crc]);
}

const cabecera = Buffer.alloc(13);
cabecera.writeUInt32BE(TAMANO, 0);
cabecera.writeUInt32BE(TAMANO, 4);
cabecera[8] = 8; // bits por canal
cabecera[9] = 6; // RGBA

// Cada fila empieza con un byte de filtro (0 = sin filtro)
const filas = Buffer.alloc((TAMANO * 4 + 1) * TAMANO);
for (let y = 0; y < TAMANO; y++) {
	filas[y * (TAMANO * 4 + 1)] = 0;
	pixeles.copy(filas, y * (TAMANO * 4 + 1) + 1, y * TAMANO * 4, (y + 1) * TAMANO * 4);
}

const png = Buffer.concat([
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
	bloque('IHDR', cabecera),
	bloque('IDAT', zlib.deflateSync(filas, { level: 9 })),
	bloque('IEND', Buffer.alloc(0)),
]);

const destino = path.join(__dirname, '..', 'images', 'icon.png');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, png);
console.log(`Ícono escrito en ${destino} (${png.length} bytes)`);
