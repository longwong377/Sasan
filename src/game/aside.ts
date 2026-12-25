/** Whoever comes between the eye and the hero steps out of the picture: he fades in a sixth of a second and is gone, and comes back once he is well clear. Never half there. */
export class Aside {
  gone = false; k = 0;
  /** `far`: how far he stands from the eye. `along`: how much of that lies towards the hero, who is `len` away. `off`: how far beside that line he is. */
  step(on: boolean, far: number, along: number, off: number, len: number, dt: number) {
    const more = this.gone ? 1 : 0; this.gone = on && (far < 1.5 + 0.35 * more || (along > 0 && along < len - 0.5 + 0.2 * more && off < 0.50 + 0.18 * more));
    return (this.k += Math.max(-dt * 5, Math.min(dt * 6.5, (this.gone ? 1 : 0) - this.k)));
  }
}
