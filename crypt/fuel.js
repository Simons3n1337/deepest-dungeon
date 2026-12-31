// One pile in the brazier's local coordinates, turned differently in each bowl.
// R is the crust, G is banked heat, B the exposed heart of the embers. Bake the
// three masks together so a hairline fissure still contributes at a distance.
import { Mesh, VertexData, RawTexture, Texture, Constants } from '@babylonjs/core'

const size = 512

function random(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return a + (b - a) * seed / 4294967296
  }
}

function paint(scene) {
  const rand = random(834), ctx = new OffscreenCanvas(size, size).getContext('2d')
  function ink(r, g = 0, b = 0) { return 'rgb(' + [r, g, b].map(Math.round).join(',') + ')' }

  // Use the same tapered stroke for both edges of a crack, its charred
  // sides and the bright spots where the coals show through.
  function stroke(path, w, color, widths) {
    const edge = (i, sign) => {
      const [x, y] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]
      const dx = b[0] - a[0], dy = b[1] - a[1]
      const scale = widths?.[i] ?? (i === 0 || i === path.length - 1 ? .04 : 1)
      const d = scale * sign * w * .5 / Math.hypot(dx, dy)
      ctx.lineTo(x - d * dy, y + d * dx)
    }
    ctx.beginPath()
    for (let i = 0; i < path.length; i++) edge(i, 1)
    for (let i = path.length - 1; i >= 0; i--) edge(i, -1)
    ctx.fillStyle = color
    ctx.fill()
  }
  function crack(path, w, heat) {
    const weights = path.map((_, j) => j === path.length - 1 ? 0 : rand(.50, 1.3))
    stroke(path, w * 2.35, ink(13, 9), weights)
    if (heat < .1) return
    const hot = weights.map(k => k * rand(.10, 1.20))
    stroke(path, w * 1.48, ink(14, 167 * heat, 10 * heat), weights)
    stroke(path, w * .91, ink(12, 248 * heat, 174 * heat), hot)
    if (heat > .65) stroke(path.slice(0, 4), w * .60, ink(8, 255, 255), hot)
  }

  // Four unrolled strips. Row 34 on each strip follows the groove in the bark.
  for (let row = 0; row < 4; row++) {
    ctx.save()
    ctx.translate(0, row * 128)
    ctx.beginPath(); ctx.rect(0, 0, 320, 128); ctx.clip()
    ctx.fillStyle = ink(24, 22); ctx.fillRect(0, 0, 320, 128)
    const bend = x => Math.sin(x * .025 + row) * 2.1 + Math.sin(x * .062) * .8
    for (let j = 0; j < 410; j++) {
      const x = rand(-55, 312), y = rand(0, 128), l = rand(9, 115)
      const w = j < 65 ? rand(4, 17) : rand(.7, 3.8)
      const p = [0, .18, .6, 1].map(t => [x + l * t, y + bend(x + l * t) + rand(-1, 1)])
      stroke(p, w, ink(rand(20, j < 65 ? 86 : 64), rand(0, 46)))
      if (j % 6 === 0) stroke(p.slice(0, 3), 1.55, ink(rand(76, 150)))
    }
    // Long checks and the shorter, staggered cuts across the char.
    for (const [band, y] of [15, 34, 51, 64, 78, 101, 116].entries()) {
      const major = band === 1
      const x0 = major ? rand(7, 70) : rand(-70, 174)
      const path = Array.from({ length:major ? 18 : 12 }, (_, j) => {
        const x = x0 + j * rand(14, 15)
        return [x, y + (major ? 0 : bend(x)) + rand(-1.6, 1.6)]
      })
      for (let j = 1; j < path.length; j += Math.floor(rand(2, 7))) {
        const [x, y0] = path[j], s = rand(-1, 1) * 18, d = rand(7, 24) * (rand() < .36 ? -1 : 1)
        const branch = [[x, y0], [x + s * .33, y0 + d * .43], [x + s * .55 - 3, y0 + d * .48], [x + s, y0 + d]]
        crack(branch, rand(1.05, 2.7), rand(-.18, 1))
        if (rand() < .35) crack([branch[1], [x + s + 10, y0 + d * .6], [x + s + 19, y0 + d * .54]], 1.8, rand())
      }
      crack(path, major ? 3.5 : rand(1.1, 2.6), major ? 1 : rand(-.5, .87))
    }
    ctx.restore()
  }

  // Two end-grain patches per log. The pith lies close to the split side.
  for (let j = 0; j < 8; j++) {
    ctx.save()
    ctx.translate(368 + 96 * (j % 2), 232 + 80 * Math.floor(j / 2))
    ctx.beginPath(); ctx.rect(-48, -40, 96, 80); ctx.clip()
    ctx.fillStyle = ink(35, 35); ctx.fillRect(-48, -40, 96, 80)
    for (let r = 5; r < 90; r += rand(3, 8)) {
      const path = Array.from({ length:28 }, (_, i) => {
        const a = i * .19 - 2.6
        return [-21 + r * Math.cos(a) + rand(-1.5, 1.5), 12 + r * Math.sin(a) * .89 + rand(-.8, .8)]
      })
      stroke(path, rand(2, 4), ink(rand(50, 97), rand(10, 45)))
      stroke(path, 1, ink(20, 8))
    }
    for (const a of [-1.4, -.33, 1.12, 2.6]) {
      const angle = a + rand(-.3, .3)
      crack([48, 31, 20, 7].map(d => [-14 + Math.cos(angle) * d + rand(-2, 2), 5 + Math.sin(angle) * d + rand(-2, 2)]), rand(1.2, 3.8), rand(.05, .81))
    }
    ctx.restore()
  }

  // Flakes of cool ash on a hot bed. Larger, paler drifts collect at the rim.
  ctx.save()
  ctx.beginPath(); ctx.rect(320, 0, 192, 192); ctx.clip()
  ctx.fillStyle = ink(12, 220, 86); ctx.fillRect(320, 0, 192, 192)
  for (let j = 0; j < 1010; j++) {
    const x = rand(320, 512), y = rand(0, 192)
    const rim = Math.min(1, Math.hypot(x - 416, y - 96) / 85), w = rand(2, 12)
    const a = rand(-3, 3), dx = w * Math.cos(a), dy = w * Math.sin(a)
    const path = [[x - dx, y - dy], [x - dx * .4 + 1, y - dy * .5], [x, y + 1], [x + dx, y + dy]]
    const pale = Math.cos(.09 * x + .05 * y) + Math.sin(.19 * y)
    stroke(path, w * 1.48, ink(20, rand(12, 80)))
    stroke(path, w * .83, ink(rand(36, 84) + Math.max(0, pale) * 67 * rim, rand(4, 42)))
    if (j % 3 === 0) stroke(path, w * .33, ink(rand(75, 184)))
  }
  // Grey ash collects in pockets rather than covering every coal.
  for (const [x, z, r] of [[.132, .24, .062], [-.125, .272, .038], [-.295, -.14, .043], [.282, -.135, .069], [.04, -.313, .049]]) {
    const u = 416 + 218 * x, v = 96 + 218 * z
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, d = 218 * r * Math.sqrt(i / 45)
      const x0 = u + Math.cos(a) * d, y0 = v + Math.sin(a) * d
      const w = rand(1.0, 5.7)
      const flake = [[x0 - w, y0], [x0 + .2 * w, y0 - w * .45], [x0 + w * 1.25, y0 + w * .17]]
      stroke(flake, w * 1.55, ink(rand(52, 104)))
      stroke(flake, w * .79, ink(rand(103, 201)))
    }
  }
  ctx.restore()
  const b = ctx.getImageData(0, 0, size, size).data
  const tex = new RawTexture(new Uint8Array(b.buffer), size, size, Constants.TEXTUREFORMAT_RGBA,
    scene, true, false, Texture.TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE)
  tex.name = 'split wood and ash'
  tex.anisotropicFilteringLevel = 4
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE
  return tex
}

export function firewood(scene, mat) {
  const pos = [], uv = [], color = [], indices = []
  const vertex = (x, y, z, u, v, bank, heat) => {
    pos.push(x, y, z)
    uv.push(u / size, v / size)
    // Red keeps visibility open. Zero alpha keeps the wood fixed in the wind.
    color.push(1, bank, heat, 0)
    return pos.length / 3 - 1
  }
  function strip(a, b, n) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % a.length
      indices.push(a[i], b[i], b[j], a[i], b[j], a[j])
    }
  }

  // The outer edge seats inside the iron at r=.375, h=.96. The centre
  // supports the logs. All the coals share this height function.
  const rand = random(7438)
  const bed = r => 1.044 - .076 * (r / .382) ** 2
  const ash = (x, y, z, bank, heat) => vertex(x, y, z, 416 + x * 218, 96 + z * 218, bank, heat)
  const middle = ash(0, bed(0), 0, .68, 1)
  let prev
  for (const r of [.119, .247, .322, .382]) {
    const ring = Array.from({ length:18 }, (_, j) => {
      const a = j * Math.PI / 9
      return ash(r * Math.cos(a), bed(r) + rand(-.006, .006), r * Math.sin(a), .69 - 1.6 * r, 1.03 - r * 1.17)
    })
    if (prev) strip(ring, prev, 18)
    else for (let j = 0; j < 18; j++) indices.push(middle, ring[(j + 1) % 18], ring[j])
    prev = ring
  }

  // Short, burnt-off fragments wedged among the billets.
  const fragment = random(9583)
  function lump(a, r, w, h) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = bed(r), hot = fragment(.49, 1.17)
    const rim = [], base = [], cap = ash(x + w * .16, y + h * .89, z, 0, hot * .6)
    // Widen the roots and project each one onto the slope of the bed.
    // The ash sifts down the sloping facets of a half-buried fragment.
    for (let i = 0; i < 5; i++) {
      const b = a + i * Math.PI * .4, dx = Math.cos(b) * w * fragment(.57, 1.17), dz = Math.sin(b) * w * fragment(.44, .93)
      base.push(ash(x + dx, bed(Math.hypot(x + dx, z + dz)) - .012, z + dz, 1, hot))
      rim.push(ash(x + dx * .57, y + h * fragment(.34, .83), z + dz * .54, .07, hot * .65))
    }
    strip(base, rim, 5)
    for (let i = 0; i < 5; i++) indices.push(rim[(i + 1) % 5], rim[i], cap)
  }
  for (let j = 0; j < 36; j++) {
    const r = j < 24 ? fragment(.281, .331) : fragment(.02, .203)
    const w = fragment(.026, Math.min(.378 - r, .063))
    lump(j * 2.4, r, w, w * fragment(.52, 1.15))
  }
  lump(1.09, .255, .047, .049)
  lump(1.28, .287, .047, .041)
  lump(2.06, .278, .047, .044)

  // A wedge split off a round log. Each pair is across/up, followed by
  // the paint row. A V cut in the bark exposes the hot seam at 34.
  const profile = [
    [0, -.88, 6], [.60, -.73, 15], [.93, -.34, 25], [1.02, -.09, 31],
    [.75, .015, 34], [1.01, .12, 37], [.83, .56, 48], [.46, .86, 58],
    [.03, .97, 66], [-.34, .9, 75], [-.58, .33, 91], [-.89, -.39, 109], [-.57, -.62, 116]
  ]
  function log(row, start, end, radius, roll) {
    const rand = random(93 + row * 491)
    const [x0, y0, z0] = start, dx = end[0] - x0, dy = end[1] - y0, dz = end[2] - z0
    const l = Math.hypot(dx, dz), n = profile.length
    const cap = (u, v, i) => [368 + i * 96 + u * 34, 232 + row * 80 - v * 33]
    let last
    for (const t of [0, .083, .30, .48, .61, .8, .93, 1]) {
      const side = t === 0 ? 0 : t === 1 ? 1 : -1
      const angle = roll + .22 * Math.sin(5 * t + row)
      const c = Math.cos(angle), s = Math.sin(angle)
      const span = .70 + .30 * Math.sin(t * Math.PI) - .12 * Math.cos(9 * t + row * 2.4)
      const ring = [], ends = []
      for (let i = 0; i < n; i++) {
        const [u, v, p] = profile[i]
        // The split tapers and the char is eaten away unevenly. Stagger
        // the exposed fibres at each end instead of slicing on a plane.
        const q = t + (side < 0 ? rand(-.012, .012) : rand(-.034, .034) + v * (side ? .022 : -.023))
        const notch = i === 4 ? .235 * Math.abs(2 * t - 1) : 0
        const f = span * rand(.925, 1.07) + notch
        const across = (u * c - v * s) * f, up = (u * s + v * c) * f
        const reach = radius * (across + .12 * Math.sin(q * 5))
        const x = x0 + dx * q - reach * dz / l, y = y0 + dy * q + radius * up, z = z0 + dz * q + reach * dx / l
        const bank = Math.max(0, -up + .06) * (.79 + .20 * Math.sin(q * 9 + row))
        const heat = .43 + .28 * Math.cos(q * 9 + row * 2) + .32 * Math.max(0, -up)
        ring.push(vertex(x, y, z, 7 + t * 306, row * 128 + p, bank, heat))
        if (side >= 0) ends.push(vertex(x, y, z, ...cap(u, v, side), bank * .83, heat))
      }
      if (side >= 0) {
        const centre = vertex(x0 + dx * t, y0 + dy * t, z0 + dz * t, ...cap(0, 0, side), .085, .84)
        if (side)ends.reverse()
        for (let i = 0; i < n; i++) indices.push(centre, ends[i], ends[(i + 1) % n])
      }
      // Split the UV seam on the hidden underside.
      const k = ring[0]
      ring.push(vertex(...pos.slice(3 * k, 3 * k + 3), 7 + t * 306, row * 128 + 122, color[k * 4 + 1], color[k * 4 + 2]))
      if (last)strip(last, ring, n)
      last = ring
    }
  }
  log(0, [-.295, 1.081, .089], [.075, 1.051, .235], .091, -.15)
  log(1, [.222, 1.092, .186], [.168, 1.043, -.204], .083, -.44)
  log(2, [-.274, 1.046, -.095], [-.111, 1.067, .033], .066, .2)
  log(3, [-.199, 1.05, -.216], [.115, 1.044, -.264], .069, -.46)

  const v = new VertexData(), m = new Mesh('brazier_fuel', scene)
  v.positions = pos; v.uvs = uv; v.colors = color; v.indices = indices
  v.normals = []
  VertexData.ComputeNormals(pos, indices, v.normals, { useRightHandedSystem:true })
  v.applyToMesh(m)
  m.material = mat('split wood', ['PLANT', 'CLEAN', 'TEX', 'FIREWOOD'], { tAlb:paint(scene) })
  return m
}
