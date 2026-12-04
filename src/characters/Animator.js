import { clamp, damp } from '../core/rng.js';

// Procedural animation layered on a HumanoidRig every frame:
// gait (walk/run from speed), breathing, look-at, lean/peek, crouch, reach,
// and creature twitches. Set the public fields; call update(dt).
export class Animator {
  constructor(rig, { creature = false } = {}) {
    this.rig = rig;
    this.creature = creature;
    this.speed = 0;        // m/s, drives the gait
    this.lookYaw = 0;      // radians, + = left
    this.lookPitch = 0;    // radians, + = up
    this.lean = 0;         // 0..1 sideways lean (peeking round corners)
    this.leanSide = 1;     // +1 lean left, -1 lean right
    this.crouch = 0;       // 0..1
    this.reach = 0;        // 0..1 arms forward
    this.sway = 0;         // idle sway amount
    this.phase = 0;
    this.t = Math.random() * 100;
    this.smooth = { speed: 0, yaw: 0, pitch: 0, lean: 0, crouch: 0, reach: 0 };
    this.twitch = 0;
    this.twitchTimer = 1;
    this.twitchTarget = 0;
  }

  update(dt) {
    const B = this.rig.bones, P = this.rig.P, S = this.smooth;
    this.rig.resetPose();
    this.t += dt;
    S.speed = damp(S.speed, this.speed, 5, dt);
    S.yaw = damp(S.yaw, clamp(this.lookYaw, -1.3, 1.3), 6, dt);
    S.pitch = damp(S.pitch, clamp(this.lookPitch, -0.7, 0.7), 6, dt);
    S.lean = damp(S.lean, this.lean, 3, dt);
    S.crouch = damp(S.crouch, this.crouch, 5, dt);
    S.reach = damp(S.reach, this.reach, 4, dt);

    const legLen = P.leg[0] + P.leg[1];
    this.phase += (dt * S.speed) / (legLen * 1.7) * Math.PI * 2;
    const k = clamp(S.speed / (legLen * 1.5), 0, 1.7);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const swing = (this.creature ? 0.55 : 0.45) * k;

    // Legs.
    B.thighL.rotation.x = -s * swing;
    B.thighR.rotation.x = s * swing;
    B.shinL.rotation.x = Math.max(0, c) * 0.95 * k + 0.04;
    B.shinR.rotation.x = Math.max(0, -c) * 0.95 * k + 0.04;
    B.footL.rotation.x = -(B.thighL.rotation.x + B.shinL.rotation.x) * 0.7;
    B.footR.rotation.x = -(B.thighR.rotation.x + B.shinR.rotation.x) * 0.7;

    // Pelvis bob and twist, counter-rotating chest.
    const rest = this.rig.rest.hips;
    B.hips.position.y = rest.y - 0.02 * k + Math.abs(c) * 0.035 * k * legLen;
    B.hips.rotation.y = s * 0.08 * k;
    B.chest.rotation.y = -s * 0.11 * k;
    B.spine.rotation.x = 0.04 + 0.07 * k;

    // Arms.
    const armSwing = this.creature ? 0.12 : 0.38;
    B.armL.rotation.x = s * armSwing * k;
    B.armR.rotation.x = -s * armSwing * k;
    B.foreL.rotation.x = -0.12 - 0.3 * k * Math.max(0, -s);
    B.foreR.rotation.x = -0.12 - 0.3 * k * Math.max(0, s);
    B.armL.rotation.z = 0.05;
    B.armR.rotation.z = -0.05;

    // Breathing and idle sway.
    const br = Math.sin(this.t * 1.5);
    B.chest.rotation.x += br * 0.018;
    B.clavL.rotation.z = br * 0.02;
    B.clavR.rotation.z = -br * 0.02;
    B.spine.rotation.z = Math.sin(this.t * 0.6) * 0.02 * (1 + this.sway);

    if (this.creature) {
      // Hunched, head pushed forward, arms dragging.
      B.spine.rotation.x += 0.22;
      B.chest.rotation.x += 0.18;
      B.neck.rotation.x += 0.35;
      B.head.rotation.x -= 0.55;
      B.armL.rotation.x += 0.25 - k * 0.15;
      B.armR.rotation.x += 0.25 - k * 0.15;
      this.twitchTimer -= dt;
      if (this.twitchTimer <= 0) {
        this.twitchTimer = 0.6 + Math.random() * 2.5;
        this.twitchTarget = (Math.random() - 0.5) * 1.2;
      }
      this.twitch = damp(this.twitch, this.twitchTarget, 22, dt);
      B.head.rotation.z += this.twitch;
      B.handL.rotation.x = Math.sin(this.t * 7) * 0.05;
    }

    // Look-at split between neck and head.
    B.neck.rotation.y += S.yaw * 0.4;
    B.head.rotation.y += S.yaw * 0.6;
    B.neck.rotation.x -= S.pitch * 0.35;
    B.head.rotation.x -= S.pitch * 0.65;

    // Lean / peek: body tilts, head counter-tilts, arms keep hanging.
    if (S.lean > 0.001) {
      const L = S.lean * this.leanSide;
      B.spine.rotation.z += L * 0.35;
      B.chest.rotation.z += L * 0.5;
      B.neck.rotation.z += L * 0.25;
      B.head.rotation.z -= L * 0.55;
      B.clavL.rotation.z -= L * 0.6;
      B.clavR.rotation.z -= L * 0.6;
      B.armL.rotation.z -= L * 0.3;
      B.armR.rotation.z -= L * 0.3;
      B.hips.position.x -= L * 0.1;
    }

    // Crouch.
    if (S.crouch > 0.001) {
      const C = S.crouch;
      B.hips.position.y -= C * legLen * 0.32;
      for (const k2 of ['L', 'R']) {
        B['thigh' + k2].rotation.x -= C * 1.1;
        B['shin' + k2].rotation.x += C * 1.9;
        B['foot' + k2].rotation.x -= C * 0.8;
      }
      B.spine.rotation.x += C * 0.35;
    }

    // Reach forward (grabs, pointing).
    if (S.reach > 0.001) {
      B.armL.rotation.x -= S.reach * 1.35;
      B.armR.rotation.x -= S.reach * 1.35;
      B.foreL.rotation.x += S.reach * 0.1;
      B.foreR.rotation.x += S.reach * 0.1;
    }
  }
}
