import { autoCrests } from '../shared/mascots.js'

async function loadImage(src) {
  const image = new Image()
  image.src = src
  try {
    await image.decode()
    return image
  } catch {
    return null
  }
}

export async function drawPoster(t, info) {
  const { winner, fixture, runner, details, result, league, awards } = info
  const crests = autoCrests(t.teams)
  const images = new Map()
  const sides = runner ? [winner, runner] : [winner]
  const [stadium] = await Promise.all([
    loadImage('/ground.webp'),
    ...sides.map(async (team) => {
      const name = crests.get(team.id) || team.logo || 'eagle'
      images.set(team.id, await loadImage(name.startsWith('data:') ? name : '/teams/' + name + '.webp'))
    }),
    ...['700 150px Oswald', '700 40px Inter', '600 32px Inter'].map((font) =>
      document.fonts.load(font).catch(() => {}),
    ),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  const gold = '#ffda86',
    ice = '#d7eaff',
    white = '#f9fcff',
    cyan = '#6ceaff'
  function gradient(x, y, x2, y2, ...stops) {
    const g = c.createLinearGradient(x, y, x2, y2)
    stops.forEach((v, n) => g.addColorStop(n / (stops.length - 1), v))
    return g
  }
  function box(x, y, w, h, r, fill, outline) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
    if (outline) {
      c.lineWidth = 2
      c.strokeStyle = outline
      c.stroke()
    }
  }
  function text(s, x, y, size, width, fill = white, font = 'Inter', tracking = 0) {
    c.save()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = fill
    c.letterSpacing = tracking + 'px'
    do {
      c.font = '700 ' + size + 'px ' + font + ', sans-serif'
      size--
    } while (c.measureText(s).width > width && size > 18)
    c.fillText(s, x, y, width)
    c.restore()
  }
  function crest(team, x, y, size) {
    const img = images.get(team.id)
    if (!img) return text(team.code, x, y, size / 3, size, gold, 'Oswald')
    const r = size / Math.max(img.width, img.height)
    c.drawImage(img, x - (img.width * r) / 2, y - (img.height * r) / 2, img.width * r, img.height * r)
  }
  box(0, 0, 1080, 1350, 0, gradient(0, 0, 0, 1350, '#061329', '#092548', '#07182e', '#030b1e'))
  if (stadium) c.drawImage(stadium, 0, 161, 1080, 405)
  box(
    0,
    152,
    1080,
    445,
    0,
    gradient(0, 157, 0, 590, '#071731', '#07142828', '#07142820', '#092548', '#081f3e'),
  )
  const halo = c.createRadialGradient(540, 350, 60, 540, 350, 510)
  halo.addColorStop(0, winner.color + 'ad')
  halo.addColorStop(0.55, winner.color + '38')
  halo.addColorStop(1, '#05133000')
  box(0, 0, 1080, 880, 0, halo)
  for (let j = 0; j < 68; j++) {
    const x = 38 + ((j * 211) % 996),
      y = 155 + ((j * 173) % 357)
    if (Math.abs(x - 540) < 185) continue
    c.save()
    c.translate(x, y)
    c.rotate(j * 1.7)
    box(
      -3,
      -9,
      5 + (j % 4),
      10 + (j % 10),
      1,
      [gold, cyan, '#fff4b7', winner.color][j % 4] + (j % 2 ? 'cc' : '85'),
    )
    c.restore()
  }
  const foil = gradient(0, 0, 1080, 0, '#b97920', '#ffe6ae', '#ebae43', '#fff2b9', '#bc7b25')
  box(26, 26, 1028, 1298, 34, '#00000000', '#f6d28060')
  box(365, 25, 350, 5, 2, foil)
  text('VPL   /   ' + (league ? 'LEAGUE' : 'GRAND FINAL'), 540, 73, 25, 930, cyan, 'Inter', 5)
  text(t.title, 540, 136, 52, 935, white, 'Oswald')
  // Mirrored laurels framing the champions' crest.
  for (const side of [1, -1]) {
    c.save()
    c.translate(540, 336)
    c.scale(side, 1)
    c.beginPath()
    c.moveTo(42, 149)
    c.quadraticCurveTo(218, 111, 189, -72)
    c.lineWidth = 4
    c.strokeStyle = gold
    c.stroke()
    for (let j = 0; j < 10; j++) {
      const u = (j + 0.5) / 10
      const x = 42 * (1 - u) ** 2 + 436 * u * (1 - u) + 189 * u * u
      const y = 149 * (1 - u) ** 2 + 222 * u * (1 - u) - 72 * u * u
      c.save()
      c.translate(x, y)
      c.rotate(-0.27 - u * 1.46)
      for (const f of [1, -1]) {
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(16, 0, 37, 24 * f)
        c.quadraticCurveTo(11, 20 * f, 0, 0)
        c.fillStyle = j % 2 ? '#dfab59' : '#ffe29d'
        c.fill()
      }
      c.restore()
    }
    c.restore()
  }
  c.save()
  c.shadowBlur = 35
  c.shadowColor = '#000a'
  crest(winner, 540, 337, 294)
  c.restore()
  c.save()
  c.translate(540, 578)
  c.transform(1, 0, -0.12, 1, 0, 0)
  const metallic = gradient(0, -75, 0, 75, '#fff5d3', '#ffd778', '#ce8421', '#ffdb75')
  text('CHAMPIONS', 0, 6, 149, 938, '#563410', 'Oswald', 2)
  text('CHAMPIONS', 0, 0, 149, 938, metallic, 'Oswald', 2)
  c.restore()
  text(winner.name, 540, 712, 76, 948, white, 'Oswald')
  text(result[0].toUpperCase() + result.slice(1), 540, 785, 34, 935, cyan)
  box(58, 833, 964, 204, 26, gradient(0, 833, 0, 1037, '#284970b5', '#0c2445a0'), '#9ec7ff50')
  box(539, 862, 2, 110, 1, '#b5daff47')
  details.forEach(({ team, stat, extra }, j) => {
    const x = 298 + j * 484
    if (team && !league) crest(team, x - 139, 918, 104)
    text(
      league ? stat : team.code + '  ' + stat,
      x + (league ? 0 : 51),
      890,
      47,
      league ? 414 : 315,
      team === winner ? gold : white,
      'Oswald',
    )
    text(extra, x + (league ? 0 : 51), 951, 25, 310, ice, 'Inter', 2)
  })
  text(league ? 'LEAGUE STANDINGS' : 'Runners-up   /   ' + runner.name, 540, 1003, 26, 885, ice)
  awards.forEach(({ title, names, team, value, colour }, i) => {
    const x = 218 + i * 322
    box(x - 142, 1070, 284, 3, 1, colour)
    text(title, x, 1108, 24, 300, colour, 'Inter', 2)
    if (names.length === 2)
      names.forEach((name, k) => text(name, x, 1151 + 37 * k, 29, 298, white, 'Oswald'))
    else text(names[0] || 'No award', x, 1167, 37, 296, white, 'Oswald')
    text((team ? team + '  /  ' : '') + value, x, 1229, 22, 290, ice)
  })
  const day = new Date(fixture.when + '+05:30').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
  text(league ? 'League completed   •   ' + day : fixture.venue + '   •   ' + day, 540, 1293, 24, 925, gold)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('PNG export failed'))), 'image/png'),
  )
}
