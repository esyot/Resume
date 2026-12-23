/* Procedural body motion for an unrigged scan.
   The mesh has no skeleton, so the vertex shader bends it by body region,
   using landmarks measured on this model (fractions of its height):
   legs below ~0.40 (they split at ~0.36), shoulders ~0.80, neck ~0.85.
   In the mesh's own space Y is up, +X is forward and Z is left/right. */

const GLSL = /* glsl */ `
uniform float uMinY, uH, uCx, uCz;
uniform float uStride, uKnee, uTwist, uLean, uSway, uHeadYaw, uHeadPitch, uBreath;

vec2 bodyRot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

vec3 bodyDeform(vec3 p, inout vec3 n) {
  float h = (p.y - uMinY) / uH;
  float side = (p.z - uCz) / uH;
  float hipY = uMinY + 0.40 * uH;
  vec2 hip = vec2(uCx, hipY);

  // legs: opposite swings around the hip (forward/back plane), with a soft blend into the pelvis
  float legW = (1.0 - smoothstep(0.33, 0.42, h)) * smoothstep(0.0, 0.012, abs(side));
  float swing = uStride * sign(side);
  // the leg swinging back bends its knee a little
  float kneeY = uMinY + 0.21 * uH;
  float shin = 1.0 - smoothstep(0.17, 0.25, h);
  float kneeA = min(0.0, swing) * uKnee * shin * legW; // knee flexion moves the foot backward
  vec2 knee = vec2(uCx, kneeY);
  p.xy = knee + bodyRot(p.xy - knee, kneeA); n.xy = bodyRot(n.xy, kneeA);
  float la = swing * legW;
  p.xy = hip + bodyRot(p.xy - hip, la); n.xy = bodyRot(n.xy, la);

  // head: yaw + nod around the neck (rest pose, so the torso carries it afterwards)
  float hd = smoothstep(0.83, 0.88, h);
  vec2 neckXZ = vec2(uCx - 0.03 * uH, uCz);
  p.xz = neckXZ + bodyRot(p.xz - neckXZ, uHeadYaw * hd); n.xz = bodyRot(n.xz, uHeadYaw * hd);
  vec2 neck = vec2(uCx - 0.03 * uH, uMinY + 0.85 * uH);
  p.xy = neck + bodyRot(p.xy - neck, uHeadPitch * hd); n.xy = bodyRot(n.xy, uHeadPitch * hd);

  // breathing: the chest expands a touch
  float chest = smoothstep(0.55, 0.68, h) * (1.0 - smoothstep(0.76, 0.84, h));
  p.x = uCx + (p.x - uCx) * (1.0 + uBreath * chest);
  p.z = uCz + (p.z - uCz) * (1.0 + uBreath * 0.45 * chest);

  // upper body: twist, lean and side sway, all pivoting at the hips
  float up = smoothstep(0.40, 0.80, h);
  vec2 cxz = vec2(uCx, uCz);
  p.xz = cxz + bodyRot(p.xz - cxz, uTwist * up); n.xz = bodyRot(n.xz, uTwist * up);
  p.xy = hip + bodyRot(p.xy - hip, uLean * up); n.xy = bodyRot(n.xy, uLean * up);
  vec2 hipZ = vec2(uCz, hipY);
  p.zy = hipZ + bodyRot(p.zy - hipZ, uSway * up); n.zy = bodyRot(n.zy, uSway * up);
  return p;
}
`;

export function rigBody(mesh) {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const u = {
    uMinY: { value: bb.min.y },
    uH: { value: bb.max.y - bb.min.y },
    uCx: { value: (bb.min.x + bb.max.x) / 2 },
    uCz: { value: (bb.min.z + bb.max.z) / 2 },
    uStride: { value: 0 },
    uKnee: { value: 1.4 },
    uTwist: { value: 0 },
    uLean: { value: 0 },
    uSway: { value: 0 },
    uHeadYaw: { value: 0 },
    uHeadPitch: { value: 0 },
    uBreath: { value: 0 },
  };
  const m = mesh.material;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + GLSL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ vec3 _p = position; vec3 _n = objectNormal; bodyDeform(_p, _n); objectNormal = _n; }")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec3 _n = vec3(0.0, 1.0, 0.0); transformed = bodyDeform(position, _n); }");
  };
  m.customProgramCacheKey = () => "body-deform";
  m.needsUpdate = true;
  mesh.frustumCulled = false; // deformation can leave the static bounds
  return u;
}

/* Drives the uniforms: walk cycle from scroll speed, idle breathing, head follows the cursor. */
export function createBodyDriver(u, { reduced }) {
  let lastScroll = scrollY;
  let speed = 0;
  let dir = 1;
  let phase = 0;
  let yaw = 0;
  let pitch = 0;

  return {
    /** returns how far to lower the body so the feet stay planted */
    update(t, dt, pointer) {
      const sv = (scrollY - lastScroll) / Math.max(dt, 1e-3); // px per second
      lastScroll = scrollY;
      if (reduced) return 0;

      const target = Math.min(1, Math.abs(sv) / 1300);
      speed += (target - speed) * (1 - Math.exp(-dt * (target > speed ? 7 : 2.2)));
      if (Math.abs(sv) > 20) dir += (Math.sign(sv) - dir) * (1 - Math.exp(-dt * 5));
      phase += dt * (5.5 + 4 * speed) * Math.min(1, speed * 3);

      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const stride = s * 0.34 * speed;

      u.uStride.value = stride;
      u.uTwist.value = -s * 0.18 * speed + Math.sin(t * 0.45) * 0.025;
      // positive lean tips backward in mesh space, so lean "into" the scroll with a negative value
      u.uLean.value = -dir * 0.07 * speed + Math.sin(t * 1.6) * 0.005;
      u.uSway.value = c * 0.05 * speed + Math.sin(t * 0.5) * 0.018;
      u.uBreath.value = (Math.sin(t * 1.6) * 0.5 + 0.5) * 0.02;

      // head looks toward the cursor (local +Z is screen-left when facing the camera)
      yaw += (-pointer.x * 0.55 - yaw) * (1 - Math.exp(-dt * 4));
      pitch += (-pointer.y * 0.18 - pitch) * (1 - Math.exp(-dt * 4));
      u.uHeadYaw.value = yaw + s * 0.06 * speed;
      u.uHeadPitch.value = pitch;

      // legs swing from the hip (40% of height): drop the body so the feet stay near the floor
      return 0.4 * (1 - Math.cos(stride)) + Math.abs(c) * 0.004 * speed;
    },
  };
}
