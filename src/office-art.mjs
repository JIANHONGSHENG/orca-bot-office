const uniforms = [
  ['#6351ba', '#a48bfd', '#e1d4ff'],
  ['#257b68', '#66cba2', '#c2f7d3'],
  ['#ba5d44', '#f4976d', '#ffd6ad'],
  ['#386da4', '#79aff2', '#cee6ff'],
  ['#a33d71', '#ea81b3', '#ffd1e2']
]

const faces = [
  ['#f9cc9f', '#e59a77', '#3d2636'],
  ['#e1a671', '#b87555', '#332541'],
  ['#ffc4b7', '#d98f8d', '#3c335d'],
  ['#ab6f4f', '#8c503c', '#30243b'],
  ['#f4c89e', '#dd9778', '#693d4c']
]

const statusIcons = { working: '•••', waiting: '!', idle: '✓', paused: 'Ⅱ', unknown: '?' }

export function officeArt(bot) {
  const scene = document.createElement('div')
  scene.className = 'office-scene'
  scene.setAttribute('aria-hidden', 'true')

  const station = document.createElement('div')
  station.className = 'station'
  const canvas = document.createElement('canvas')
  canvas.width = 100
  canvas.height = 58
  station.append(canvas)

  const context = canvas.getContext('2d')
  if (context) {
    const hash = [...bot.id].reduce((value, char) =>
      (Math.imul(value, 31) + char.codePointAt(0)) >>> 0, 0)
    drawStation(context, bot.state, hash)
  }

  const bubble = document.createElement('span')
  bubble.className = 'status-film'
  bubble.textContent = statusIcons[bot.state]
  station.append(bubble)
  scene.append(station)
  return scene
}

function drawStation(context, state, hash) {
  const [uniformShadow, uniform, uniformLight] = uniforms[hash % uniforms.length]
  const [skin, skinShadow, hair] = faces[(hash >>> 4) % faces.length]
  const dark = '#302e49'
  const busy = state === 'working'
  const waiting = state === 'waiting'
  const variant = (hash >>> 7) % 3

  function blocks(color, ...rectangles) {
    context.fillStyle = color
    for (const bounds of rectangles) context.fillRect(...bounds)
  }

  // Chair and the person behind the desk.
  blocks('#777699', [20, 22, 20, 17], [17, 25, 26, 14])
  blocks('#9b9cbc', [20, 24, 4, 15])
  blocks(dark, [23, 23, 25, 15], [27, 21, 17, 2])
  blocks(uniformShadow, [24, 25, 23, 13], [22, 32, 24, 6])
  blocks(uniform, [26, 24, 18, 11], [24, 27, 5, 9], [44, 28, 3, 8])
  blocks(uniformLight, [26, 26, 2, 7], [30, 25, 2, 2])

  blocks(hair, [26, 8, 16, 4], [24, 11, 20, 10], [27, 10, 14, 14])
  blocks(skinShadow, [26, 14, 16, 8], [25, 16, 18, 3], [31, 22, 7, 3])
  blocks(skin, [27, 14, 14, 7], [29, 19, 11, 4], [24, 16, 3, 2], [41, 16, 3, 2])
  blocks(hair, [26, 12, 15, 3], [27, 14, 3, 2], [38, 13, 4, 3])
  if (variant === 0) blocks(hair, [30, 7, 10, 2], [31, 13, 7, 3])
  if (variant === 1) blocks(hair, [22, 13, 4, 10], [41, 13, 4, 10])
  if (variant === 2) {
    blocks(uniformShadow, [23, 14, 3, 5], [42, 14, 3, 5], [25, 10, 1, 4], [42, 10, 1, 4])
    blocks(uniform, [27, 9, 14, 1])
  }
  if (state === 'idle' || state === 'paused') {
    blocks(dark, [29, 17, 3, 1], [36, 17, 3, 1])
  } else {
    blocks(dark, [30, 16, 2, 3], [37, 16, 2, 3])
  }
  blocks('#db7c7f', [28, 19, 2, 1], [39, 19, 2, 1])
  blocks(skinShadow, [33, 21, 3, 1])

  // Monitor, with the display reflecting the Orca state.
  blocks(dark, [56, 13, 26, 20], [54, 15, 30, 16], [66, 32, 6, 5], [62, 36, 14, 2])
  blocks('#5a577a', [56, 14, 26, 2], [55, 16, 2, 13], [57, 30, 24, 2])
  blocks(busy ? '#173d49' : waiting ? '#654350' : '#434560', [58, 16, 22, 13])
  if (busy) {
    blocks('#72e4ad', [60, 18, 13, 1], [62, 22, 15, 1], [60, 26, 8, 1])
    blocks('#74b8f3', [62, 20, 8, 1], [62, 24, 10, 1])
    blocks('#f9cf81', [71, 20, 3, 1], [69, 26, 2, 1])
  } else if (waiting) {
    blocks('#ffdb96', [68, 18, 2, 5], [68, 24, 2, 2])
    blocks('#d28883', [62, 26, 4, 1], [73, 26, 4, 1])
  } else {
    blocks('#666985', [60, 18, 15, 1], [60, 19, 9, 1])
    blocks('#9da0bd', [67, 24, 4, 1])
  }

  // Desktop, mug, keyboard, hands and the front edge of the desk.
  blocks(dark, [11, 37, 79, 8], [13, 45, 76, 8], [17, 53, 4, 2], [81, 53, 4, 2])
  blocks('#f4d4a1', [13, 38, 75, 5])
  blocks('#ffe2b5', [13, 38, 75, 1])
  blocks('#c18b6c', [14, 44, 74, 8])
  blocks('#e3b78b', [14, 44, 74, 4])
  blocks('#b17f68', [19, 50, 30, 1], [61, 49, 21, 1])
  blocks('#67607d', [51, 38, 19, 3])
  blocks('#cbc9dd', [52, 38, 17, 1])
  blocks(skinShadow, [29, 35, 8, 3])
  blocks(skin, busy ? [42, 36, 10, 3] : [39, 34, 8, 3])
  blocks(uniform, [38, 33, 5, 4])
  blocks(uniformShadow, [16, 32, 6, 6], [22, 33, 2, 3])
  blocks(uniformLight, [16, 32, 6, 2], [17, 34, 1, 2])
  blocks('#5c8166', [84, 32, 1, 5], [82, 31, 2, 2], [85, 30, 2, 2])
  blocks('#d88673', [82, 35, 6, 3])
}
