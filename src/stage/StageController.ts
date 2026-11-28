import { Group as TweenGroup, Easing, Tween } from '@tweenjs/tween.js'
import { Group, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'

export interface CardPerson {
  code: string
  name: string
  department: string
}

const CARD_W = 120
const CARD_H = 150
const GAP_X = 20
const GAP_Y = 30
const ROWS = 7
const CAMERA_Z = 3000
const FOV = 40
const REVEAL_Z = 1000
const MAX_SPIN_SPEED = 9 // radians / second
const IDLE_SPIN_SPEED = 0.15

type Pose = { position: Vector3; rotation: Vector3 }

/**
 * Owns the Three.js CSS3D scene: a field of HTML "cards" that can be laid out
 * as a flat grid or a sphere, spun, and have winner cards flown to the front.
 * Purely visual — it never decides who wins.
 */
export class StageController {
  private scene = new Scene()
  private camera: PerspectiveCamera
  private renderer = new CSS3DRenderer()
  private ball = new Group()
  private tweens = new TweenGroup()
  private cards: CSS3DObject[] = []
  private gridPoses: Pose[] = []
  private spherePoses: Pose[] = []
  private winnerCards: { obj: CSS3DObject; slot: number }[] = []
  private people: CardPerson[] = []
  private spinSpeed = 0
  private targetSpinSpeed = 0
  private shuffleTimer: number | undefined
  private frame = 0
  private lastTime = performance.now()
  private resizeObserver: ResizeObserver
  private container: HTMLElement
  private columns: number

  constructor(container: HTMLElement, columns: number) {
    this.container = container
    this.columns = columns
    const { clientWidth: w, clientHeight: h } = container
    this.camera = new PerspectiveCamera(FOV, w / Math.max(1, h), 1, 10000)
    this.camera.position.z = CAMERA_Z
    this.renderer.setSize(w, h)
    container.appendChild(this.renderer.domElement)
    this.scene.add(this.ball)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.loop = this.loop.bind(this)
    this.frame = requestAnimationFrame(this.loop)
  }

  /** (Re)builds all cards. Repeats people when there are fewer than the grid holds. */
  setPeople(people: CardPerson[]) {
    this.stopShuffle()
    this.tweens.removeAll()
    for (const c of this.cards) {
      c.removeFromParent()
      c.element.remove()
    }
    this.cards = []
    this.winnerCards = []
    this.people = people

    const count = Math.max(this.columns * ROWS, 60)
    const source = people.length ? people : [{ code: '', name: '?', department: '' }]
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div')
      el.className = 'stage-card'
      el.innerHTML = '<div class="c-code"></div><div class="c-name"></div><div class="c-dept"></div>'
      this.fill(el, source[i % source.length])
      const obj = new CSS3DObject(el)
      obj.position.set(Math.random() * 4000 - 2000, Math.random() * 4000 - 2000, Math.random() * 4000 - 2000)
      this.ball.add(obj)
      this.cards.push(obj)
    }
    this.gridPoses = this.computeGrid(count)
    this.spherePoses = this.computeSphere(count)
  }

  setColumns(columns: number) {
    this.columns = columns
  }

  /** Flat grid facing the camera. */
  toGrid(duration = 1600) {
    this.targetSpinSpeed = 0
    this.spinSpeed = 0
    // unwind to the nearest full turn so it doesn't spin back through many rotations
    const y = this.ball.rotation.y % (Math.PI * 2)
    this.ball.rotation.y = y > Math.PI ? y - Math.PI * 2 : y
    this.tweenTo(this.ball.rotation, { x: 0, y: 0, z: 0 }, duration)
    return this.moveCards(this.gridPoses, duration)
  }

  /** Sphere, slowly rotating. */
  async toSphere(duration = 1600) {
    await this.moveCards(this.spherePoses, duration)
    this.targetSpinSpeed = IDLE_SPIN_SPEED
  }

  startSpin() {
    this.targetSpinSpeed = MAX_SPIN_SPEED
    this.startShuffle()
  }

  /** Slows the ball down; resolves once it's slow enough to reveal over. */
  stopSpin(): Promise<void> {
    this.stopShuffle()
    this.targetSpinSpeed = IDLE_SPIN_SPEED
    return new Promise((r) => setTimeout(r, 700))
  }

  /** Flies one card per winner to the front, showing the winner's details. */
  reveal(winners: CardPerson[]): Promise<void> {
    const n = winners.length
    if (!n) return Promise.resolve()
    const slots = this.pickFrontCards(n)
    const layout = this.revealLayout(n)
    const done: Promise<void>[] = []
    slots.forEach((slot, i) => {
      const obj = this.cards[slot]
      this.scene.attach(obj) // keep world transform, leave the spinning ball
      this.fill(obj.element, winners[i])
      obj.element.classList.add('is-winner')
      this.winnerCards.push({ obj, slot })
      const { x, y, scale } = layout[i]
      const delay = Math.min(i * 60, 1200)
      done.push(this.tweenTo(obj.position, { x, y, z: REVEAL_Z }, 1200, delay))
      this.tweenTo(obj.rotation, { x: 0, y: 0, z: 0 }, 1000, delay)
      this.tweenTo(obj.scale, { x: scale, y: scale, z: scale }, 1200, delay)
    })
    return Promise.all(done).then(() => undefined)
  }

  /** Sends revealed winner cards back into the sphere. */
  async clearWinners(duration = 1000) {
    const back = this.winnerCards
    this.winnerCards = []
    await Promise.all(
      back.map(({ obj, slot }) => {
        obj.element.classList.remove('is-winner')
        this.tweenTo(obj.scale, { x: 1, y: 1, z: 1 }, duration)
        return this.tweenTo(obj.position, { x: obj.position.x, y: obj.position.y - 2500, z: -500 }, duration).then(() => {
          this.ball.attach(obj)
          const p = this.spherePoses[slot]
          obj.position.copy(p.position)
          obj.rotation.set(p.rotation.x, p.rotation.y, p.rotation.z)
        })
      }),
    )
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.stopShuffle()
    this.tweens.removeAll()
    this.resizeObserver.disconnect()
    this.renderer.domElement.remove()
  }

  // ---------------------------------------------------------------- internals

  private fill(el: HTMLElement, p: CardPerson) {
    ;(el.children[0] as HTMLElement).textContent = p.code
    ;(el.children[1] as HTMLElement).textContent = p.name
    ;(el.children[2] as HTMLElement).textContent = p.department
  }

  private loop(now: number) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000)
    this.lastTime = now
    // ease spin speed toward its target for smooth spin-up / slow-down
    this.spinSpeed += (this.targetSpinSpeed - this.spinSpeed) * Math.min(1, dt * 2.5)
    this.ball.rotation.y += this.spinSpeed * dt
    this.tweens.update(now)
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.loop)
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container
    if (!w || !h) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  private tweenTo(target: object, to: Record<string, number>, duration: number, delay = 0): Promise<void> {
    return new Promise((resolve) => {
      new Tween(target, this.tweens)
        .to(to, duration)
        .delay(delay)
        .easing(Easing.Exponential.InOut)
        .onComplete(() => resolve())
        .start()
    })
  }

  private moveCards(poses: Pose[], duration: number) {
    return Promise.all(
      this.cards.map((c, i) => {
        const d = duration * (0.6 + Math.random() * 0.4)
        this.tweenTo(c.rotation, { x: poses[i].rotation.x, y: poses[i].rotation.y, z: poses[i].rotation.z }, d)
        return this.tweenTo(c.position, { x: poses[i].position.x, y: poses[i].position.y, z: poses[i].position.z }, d)
      }),
    ).then(() => undefined)
  }

  private computeGrid(count: number): Pose[] {
    const cols = this.columns
    const rows = Math.ceil(count / cols)
    const w = cols * (CARD_W + GAP_X)
    const h = rows * (CARD_H + GAP_Y)
    return Array.from({ length: count }, (_, i) => ({
      position: new Vector3(
        (i % cols) * (CARD_W + GAP_X) - w / 2 + CARD_W / 2,
        -Math.floor(i / cols) * (CARD_H + GAP_Y) + h / 2 - CARD_H / 2 - 60,
        0,
      ),
      rotation: new Vector3(0, 0, 0),
    }))
  }

  private computeSphere(count: number): Pose[] {
    const radius = 750
    const helper = new Object3D()
    const out: Pose[] = []
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(-1 + (2 * i + 1) / count)
      const theta = Math.sqrt(count * Math.PI) * phi
      helper.position.setFromSphericalCoords(radius, phi, theta)
      helper.lookAt(helper.position.clone().multiplyScalar(2))
      out.push({ position: helper.position.clone(), rotation: new Vector3(helper.rotation.x, helper.rotation.y, helper.rotation.z) })
    }
    return out
  }

  /** Prefers cards currently facing the camera so they fly forward, not through the ball. */
  private pickFrontCards(n: number): number[] {
    const world = new Vector3()
    return this.cards
      .map((c, i) => {
        c.getWorldPosition(world)
        return { i, z: world.z + Math.random() * 300 }
      })
      .sort((a, b) => b.z - a.z)
      .slice(0, n)
      .map((e) => e.i)
  }

  private revealLayout(n: number) {
    const dist = CAMERA_Z - REVEAL_Z
    const visH = 2 * dist * Math.tan(((FOV / 2) * Math.PI) / 180)
    const visW = visH * this.camera.aspect
    const availW = visW * 0.86
    const availH = visH * 0.62 // leave room for the title and controls
    // choose the column count that gives the biggest cards
    let best = { cols: 1, rows: n, scale: 0 }
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols)
      const scale = Math.min(availW / (cols * (CARD_W + GAP_X)), availH / (rows * (CARD_H + GAP_Y)), 3.2)
      if (scale > best.scale) best = { cols, rows, scale }
    }
    const { cols, rows, scale } = best
    const cellW = (CARD_W + GAP_X) * scale
    const cellH = (CARD_H + GAP_Y) * scale
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols)
      const inRow = row === rows - 1 ? n - row * cols : cols // center a short last row
      const col = i % cols
      return {
        x: (col - (inRow - 1) / 2) * cellW,
        y: ((rows - 1) / 2 - row) * cellH - visH * 0.02,
        scale,
      }
    })
  }

  /** Cosmetic: flickers random names on cards while spinning. */
  private startShuffle() {
    this.stopShuffle()
    if (this.people.length < 2) return
    this.shuffleTimer = window.setInterval(() => {
      for (let k = 0; k < 8; k++) {
        const card = this.cards[Math.floor(Math.random() * this.cards.length)]
        if (card.parent !== this.ball) continue
        this.fill(card.element, this.people[Math.floor(Math.random() * this.people.length)])
      }
    }, 90)
  }

  private stopShuffle() {
    if (this.shuffleTimer !== undefined) clearInterval(this.shuffleTimer)
    this.shuffleTimer = undefined
  }
}
