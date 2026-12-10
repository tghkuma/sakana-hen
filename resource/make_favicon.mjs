/**
 * favicon 生成スクリプト
 *
 * タイトルののれんの紋 (丸に魚) を、ゲーム中のフォント (FONT_SUSHI の bold → Yu Mincho Demibold) の
 * アウトラインで描き、src/public/ に favicon.svg / favicon.ico / apple-touch-icon.png を出力する。
 * 文字はパスに変換するので、表示する端末のフォントに依存しない。
 *
 * 実行 (Windows, リポジトリ直下で):
 *   npm install --no-save opentype.js@1.3.4
 *   node resource/make_favicon.mjs
 *
 * - フォントは C:/Windows/Fonts/yumindb.ttf を使う (環境変数 FAVICON_FONT で変更可)。
 * - 画像化には依存パッケージの sharp (vite-plugin-image-optimizer 経由) を使う。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'
import sharp from 'sharp'

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(projectDir, 'src/public')
const fontFile = process.env.FAVICON_FONT || 'C:/Windows/Fonts/yumindb.ttf'

const font = opentype.parse(fs.readFileSync(fontFile).buffer)

/** viewBox のサイズ */
const S = 64
const C = S / 2
/** のれんの藍 (sakana.ts の COLOR.noren) */
const NAVY = '#22386b'
/** 紋の丸の半径 */
const R = 25
/** 紋の丸の線の太さ */
const STROKE = 3.5
/** 魚の文字サイズ */
const FONT_SIZE = 33

// 魚を丸の中央 (バウンディングボックス基準) に置く
const bb = font.getPath('魚', 0, 0, FONT_SIZE).getBoundingBox()
const dx = C - (bb.x1 + bb.x2) / 2
const dy = C - (bb.y1 + bb.y2) / 2
const glyph = font.getPath('魚', dx, dy, FONT_SIZE).toPathData(2)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
<rect width="${S}" height="${S}" rx="12" fill="${NAVY}"/>
<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#fff" stroke-width="${STROKE}"/>
<path fill="#fff" d="${glyph}"/>
</svg>
`
fs.writeFileSync(path.join(outDir, 'favicon.svg'), svg)

/** SVG を指定サイズの PNG にする */
const toPng = (src, size) =>
  sharp(Buffer.from(src), { density: 72 * (size / S) * 4 })
    .resize(size, size)
    .png()
    .toBuffer()

// apple-touch-icon は iOS が角丸を付けるので四角で塗りつぶす
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), await toPng(svg.replace(' rx="12"', ''), 180))

// favicon.ico (PNG 埋め込み形式, 16/32/48)
const sizes = [16, 32, 48]
const pngs = await Promise.all(sizes.map((s) => toPng(svg, s)))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach((s, i) => {
  const e = 6 + 16 * i
  header.writeUInt8(s, e) // width
  header.writeUInt8(s, e + 1) // height
  header.writeUInt8(0, e + 2) // colors
  header.writeUInt8(0, e + 3) // reserved
  header.writeUInt16LE(1, e + 4) // planes
  header.writeUInt16LE(32, e + 6) // bpp
  header.writeUInt32LE(pngs[i].length, e + 8)
  header.writeUInt32LE(offset, e + 12)
  offset += pngs[i].length
})
fs.writeFileSync(path.join(outDir, 'favicon.ico'), Buffer.concat([header, ...pngs]))

console.log('favicon を出力しました:', outDir)
