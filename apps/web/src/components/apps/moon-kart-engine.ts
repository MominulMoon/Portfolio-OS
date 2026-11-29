export type KartItem = 'mushroom' | 'shell' | 'banana' | null

export interface RivalKart {
  name: string
  color: string
  z: number
  x: number
  speed: number
  spinTimer: number
}

export interface TrackObject {
  id: number
  type: 'box' | 'coin' | 'banana'
  z: number
  x: number
  collected: boolean
}

export interface ShellProjectile {
  z: number
  x: number
  speed: number
  ttl: number
}

export interface RaceHud {
  speedKmh: number
  lap: number
  totalLaps: number
  position: number
  coins: number
  item: KartItem
  elapsedMs: number
  finished: boolean
  boostActive: boolean
  notice: string
}

export interface KartInput {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
}

export const LAP_LENGTH = 3600
export const TOTAL_LAPS = 3

export interface GameState {
  playerZ: number
  playerX: number
  speed: number
  lap: number
  coins: number
  item: KartItem
  boostTimer: number
  spinTimer: number
  elapsedMs: number
  finished: boolean
  notice: string
  noticeTimer: number
  rivals: RivalKart[]
  objects: TrackObject[]
  shells: ShellProjectile[]
}

export function createInitialGameState(): GameState {
  const objects: TrackObject[] = []
  let id = 1
  for (let z = 320; z < LAP_LENGTH; z += 360) {
    objects.push({ id: id++, type: 'box', z, x: -0.55, collected: false })
    objects.push({ id: id++, type: 'box', z, x: 0, collected: false })
    objects.push({ id: id++, type: 'box', z, x: 0.55, collected: false })
  }
  for (let z = 180; z < LAP_LENGTH; z += 240) {
    const lane = ((z / 240) % 3 - 1) * 0.45
    objects.push({ id: id++, type: 'coin', z, x: lane, collected: false })
  }

  return {
    playerZ: 0,
    playerX: 0,
    speed: 0,
    lap: 1,
    coins: 0,
    item: null,
    boostTimer: 0,
    spinTimer: 0,
    elapsedMs: 0,
    finished: false,
    notice: 'GO!',
    noticeTimer: 1.2,
    rivals: [
      { name: 'Tux', color: '#38bdf8', z: 120, x: -0.42, speed: 510, spinTimer: 0 },
      { name: 'Octocat', color: '#a855f7', z: 210, x: 0.4, speed: 535, spinTimer: 0 },
      { name: 'Ferris', color: '#f97316', z: 310, x: -0.1, speed: 555, spinTimer: 0 },
    ],
    objects,
    shells: [],
  }
}

export function getCurveAt(z: number): number {
  const mod = ((z % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH
  if (mod > 500 && mod < 1150) return 0.9
  if (mod > 1400 && mod < 2050) return -1.1
  if (mod > 2350 && mod < 2900) return 0.85
  if (mod > 3050 && mod < 3400) return -0.65
  return 0
}

export function useKartItem(state: GameState) {
  if (!state.item || state.finished) return
  if (state.item === 'mushroom') {
    state.boostTimer = 1.9
    state.notice = 'TURBO BOOST!'
    state.noticeTimer = 1.2
  } else if (state.item === 'shell') {
    state.shells.push({
      z: state.playerZ + 40,
      x: state.playerX,
      speed: 1180,
      ttl: 2.5,
    })
    state.notice = 'GREEN SHELL FIRED!'
    state.noticeTimer = 1.0
  } else if (state.item === 'banana') {
    state.objects.push({
      id: Date.now(),
      type: 'banana',
      z: (state.playerZ - 45 + LAP_LENGTH) % LAP_LENGTH,
      x: state.playerX,
      collected: false,
    })
    state.notice = 'BANANA DROPPED!'
    state.noticeTimer = 1.0
  }
  state.item = null
}

export function stepGame(state: GameState, input: KartInput, dt: number): RaceHud {
  if (!state.finished) {
    state.elapsedMs += dt * 1000
  }
  if (state.noticeTimer > 0) {
    state.noticeTimer = Math.max(0, state.noticeTimer - dt)
    if (state.noticeTimer === 0) state.notice = ''
  }

  const offRoad = Math.abs(state.playerX) > 1.05
  const maxSpeed = (state.boostTimer > 0 ? 860 : 620) + Math.min(state.coins, 10) * 8
  const targetMax = offRoad && state.boostTimer <= 0 ? 310 : maxSpeed

  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt)
    state.speed = Math.min(targetMax, state.speed + 900 * dt)
  } else if (state.spinTimer > 0) {
    state.spinTimer = Math.max(0, state.spinTimer - dt)
    state.speed = Math.max(120, state.speed - 520 * dt)
  } else if (input.up && !state.finished) {
    state.speed = Math.min(targetMax, state.speed + 380 * dt)
  } else if (input.down) {
    state.speed = Math.max(0, state.speed - 520 * dt)
  } else {
    state.speed = Math.max(0, state.speed - 220 * dt)
  }

  const curve = getCurveAt(state.playerZ)
  const steerPower = (state.speed / 620) * 1.65
  if (input.left) state.playerX -= steerPower * dt
  if (input.right) state.playerX += steerPower * dt
  state.playerX -= curve * (state.speed / 620) * 0.55 * dt
  state.playerX = Math.max(-1.65, Math.min(1.65, state.playerX))

  const prevLapIndex = Math.floor(state.playerZ / LAP_LENGTH)
  state.playerZ += state.speed * dt
  const nextLapIndex = Math.floor(state.playerZ / LAP_LENGTH)

  if (nextLapIndex > prevLapIndex && !state.finished) {
    if (state.lap >= TOTAL_LAPS) {
      state.finished = true
      state.notice = 'FINISH!'
      state.noticeTimer = 5
    } else {
      state.lap += 1
      state.notice = state.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${state.lap}`
      state.noticeTimer = 1.5
      for (const obj of state.objects) {
        if (obj.type !== 'banana') obj.collected = false
      }
    }
  }

  // Update AI rivals
  for (const rival of state.rivals) {
    if (rival.spinTimer > 0) {
      rival.spinTimer = Math.max(0, rival.spinTimer - dt)
      rival.z += rival.speed * 0.35 * dt
    } else {
      const rubberBand = rival.z < state.playerZ - 260 ? 1.12 : rival.z > state.playerZ + 380 ? 0.9 : 1
      rival.z += rival.speed * rubberBand * dt
      rival.x += Math.sin(rival.z * 0.004) * 0.35 * dt
      rival.x = Math.max(-0.75, Math.min(0.75, rival.x))
    }

    const dz = Math.abs(rival.z - state.playerZ)
    if (dz < 36 && Math.abs(rival.x - state.playerX) < 0.28) {
      state.playerX += state.playerX >= rival.x ? 0.14 : -0.14
      state.speed *= 0.92
    }
  }

  // Update shells
  for (const shell of state.shells) {
    shell.z += shell.speed * dt
    shell.ttl -= dt
    for (const rival of state.rivals) {
      if (Math.abs(rival.z - shell.z) < 48 && Math.abs(rival.x - shell.x) < 0.36) {
        rival.spinTimer = 1.6
        shell.ttl = 0
        state.notice = `HIT ${rival.name.toUpperCase()}!`
        state.noticeTimer = 1.2
      }
    }
  }
  state.shells = state.shells.filter((s) => s.ttl > 0)

  // Check object pickups
  const trackZ = state.playerZ % LAP_LENGTH
  for (const obj of state.objects) {
    if (obj.collected) continue
    if (Math.abs(obj.z - trackZ) < 34 && Math.abs(obj.x - state.playerX) < 0.28) {
      obj.collected = true
      if (obj.type === 'coin') {
        state.coins += 1
      } else if (obj.type === 'banana') {
        state.spinTimer = 1.0
        state.notice = 'SLIPPED ON BANANA!'
        state.noticeTimer = 1.2
      } else if (obj.type === 'box' && !state.item) {
        const pool: KartItem[] = ['mushroom', 'shell', 'banana']
        state.item = pool[Math.floor(Math.random() * pool.length)]
        state.notice = `GOT ${state.item?.toUpperCase()}!`
        state.noticeTimer = 1.0
      }
    }
  }

  const aheadCount = state.rivals.filter((r) => r.z > state.playerZ).length

  return {
    speedKmh: Math.round(state.speed * 0.32),
    lap: state.lap,
    totalLaps: TOTAL_LAPS,
    position: aheadCount + 1,
    coins: state.coins,
    item: state.item,
    elapsedMs: state.elapsedMs,
    finished: state.finished,
    boostActive: state.boostTimer > 0,
    notice: state.notice,
  }
}

export function renderMoonKart(ctx: CanvasRenderingContext2D, state: GameState, w: number, h: number) {
  const horizon = Math.floor(h * 0.44)

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#0f172a')
  sky.addColorStop(0.55, '#4c1d95')
  sky.addColorStop(1, '#f97316')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, horizon)

  // Distant mountains
  ctx.fillStyle = '#1e1b4b'
  ctx.beginPath()
  ctx.moveTo(0, horizon)
  for (let x = 0; x <= w; x += 60) {
    const peak = Math.sin(x * 0.014 - state.playerX * 1.4) * 26 + 24
    ctx.lineTo(x, horizon - peak)
  }
  ctx.lineTo(w, horizon)
  ctx.closePath()
  ctx.fill()

  // Pseudo-3D road scanlines
  const curve = getCurveAt(state.playerZ)
  for (let y = horizon; y < h; y += 2) {
    const p = (y - horizon) / (h - horizon)
    const zDist = 140 / (p + 0.03)
    const worldZ = state.playerZ + zDist
    const stripe = Math.floor(worldZ / 36) % 2 === 0
    const isStartLine = worldZ % LAP_LENGTH < 36

    const roadW = w * (0.09 + p * 0.78)
    const curveOffset = curve * Math.pow(1 - p, 2) * w * 0.32
    const centerX = w / 2 - state.playerX * p * w * 0.36 + curveOffset

    // Grass
    ctx.fillStyle = stripe ? '#15803d' : '#166534'
    ctx.fillRect(0, y, w, 2)

    // Rumble strips
    const rumbleW = roadW * 0.09
    ctx.fillStyle = stripe ? '#ef4444' : '#f8fafc'
    ctx.fillRect(centerX - roadW / 2 - rumbleW, y, roadW + rumbleW * 2, 2)

    // Asphalt
    ctx.fillStyle = isStartLine ? '#ffffff' : stripe ? '#334155' : '#273244'
    ctx.fillRect(centerX - roadW / 2, y, roadW, 2)

    // Center dashed lane line
    if (stripe && !isStartLine) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fillRect(centerX - roadW * 0.012, y, roadW * 0.024, 2)
    }
  }

  // Helper to project world (x, z) -> screen
  function project(worldX: number, relZ: number) {
    if (relZ <= 12 || relZ > 1100) return null
    const p = Math.min(1, Math.max(0.01, 140 / relZ - 0.03))
    const y = horizon + p * (h - horizon)
    const roadW = w * (0.09 + p * 0.78)
    const curveOffset = curve * Math.pow(1 - p, 2) * w * 0.32
    const centerX = w / 2 - state.playerX * p * w * 0.36 + curveOffset
    const x = centerX + worldX * (roadW * 0.46)
    const scale = 0.25 + p * 1.15
    return { x, y, scale }
  }

  // Draw objects (item boxes, coins, bananas)
  const trackZ = state.playerZ % LAP_LENGTH
  for (const obj of state.objects) {
    if (obj.collected) continue
    let relZ = obj.z - trackZ
    if (relZ < 0) relZ += LAP_LENGTH
    const pt = project(obj.x, relZ)
    if (!pt) continue

    const s = 22 * pt.scale
    if (obj.type === 'box') {
      ctx.fillStyle = '#facc15'
      ctx.fillRect(pt.x - s / 2, pt.y - s, s, s)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.strokeRect(pt.x - s / 2, pt.y - s, s, s)
      ctx.fillStyle = '#111827'
      ctx.font = `bold ${Math.max(10, Math.round(s * 0.65))}px sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('?', pt.x, pt.y - s * 0.25)
    } else if (obj.type === 'coin') {
      ctx.fillStyle = '#fbbf24'
      ctx.beginPath()
      ctx.arc(pt.x, pt.y - s * 0.5, s * 0.35, 0, Math.PI * 2)
      ctx.fill()
    } else if (obj.type === 'banana') {
      ctx.fillStyle = '#fde047'
      ctx.beginPath()
      ctx.arc(pt.x, pt.y - s * 0.35, s * 0.36, 0.2, Math.PI - 0.2)
      ctx.fill()
    }
  }

  // Draw shells
  for (const shell of state.shells) {
    const pt = project(shell.x, shell.z - state.playerZ)
    if (!pt) continue
    const r = 12 * pt.scale
    ctx.fillStyle = '#22c55e'
    ctx.beginPath()
    ctx.arc(pt.x, pt.y - r, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
  }

  // Draw rival karts sorted far -> near
  const visibleRivals = state.rivals
    .map((r) => ({ r, relZ: r.z - state.playerZ }))
    .filter((entry) => entry.relZ > 12 && entry.relZ < 1100)
    .sort((a, b) => b.relZ - a.relZ)

  for (const { r, relZ } of visibleRivals) {
    const pt = project(r.x, relZ)
    if (!pt) continue
    const kw = 46 * pt.scale
    const kh = 28 * pt.scale
    ctx.save()
    ctx.translate(pt.x, pt.y - kh * 0.5)
    if (r.spinTimer > 0) ctx.rotate(r.spinTimer * 12)
    ctx.fillStyle = r.color
    ctx.fillRect(-kw / 2, -kh / 2, kw, kh)
    ctx.fillStyle = '#111827'
    ctx.fillRect(-kw / 2 - 4 * pt.scale, 2 * pt.scale, 7 * pt.scale, kh * 0.45)
    ctx.fillRect(kw / 2 - 3 * pt.scale, 2 * pt.scale, 7 * pt.scale, kh * 0.45)
    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${Math.max(9, Math.round(11 * pt.scale))}px sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText(r.name, 0, -kh * 0.7)
    ctx.restore()
  }

  // Draw player kart
  const px = w / 2
  const py = h - 46
  ctx.save()
  ctx.translate(px, py)
  if (state.spinTimer > 0) ctx.rotate(state.spinTimer * 14)

  // Boost flames
  if (state.boostTimer > 0) {
    ctx.fillStyle = '#fb923c'
    ctx.beginPath()
    ctx.moveTo(-16, 18)
    ctx.lineTo(0, 40 + Math.random() * 14)
    ctx.lineTo(16, 18)
    ctx.fill()
  }

  // Wheels
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(-34, 0, 12, 22)
  ctx.fillRect(22, 0, 12, 22)

  // Kart chassis
  ctx.fillStyle = '#e95420'
  ctx.beginPath()
  ctx.roundRect(-26, -16, 52, 34, 8)
  ctx.fill()

  // Driver helmet ("M")
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(0, -14, 13, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#111827'
  ctx.font = 'bold 13px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('M', 0, -9)
  ctx.restore()
}
