/** Keep the authored eye opening fixed while the iris moves over the sclera. */
export function bindCheeseGaze(material, gaze) {
  material.onBeforeCompile = shader => {
    shader.uniforms.cheeseGaze = gaze;
    shader.fragmentShader = `
      uniform vec2 cheeseGaze;

      // The eye atlas uses dark red-channel values for the iris and pupil.
      // The sclera and the surrounding gold skin both have bright reds.
      float cheeseIrisCoverage(vec4 color) {
        return 1.0 - smoothstep(.40, .76, color.r);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 eyeTexel = texture2D(map, vMapUv);
        if (dot(cheeseGaze, cheeseGaze) > .000001) {
          // In the original atlas, only the sclera has a bright blue channel.
          // Combine that with the original iris to keep the skin boundary fixed.
          float eyeOpening = max(cheeseIrisCoverage(eyeTexel), smoothstep(.25, .70, eyeTexel.b));
          vec2 irisUv = vMapUv - cheeseGaze * vec2(.066, -.108);
          vec4 irisTexel = texture2D(map, irisUv);
          vec4 scleraTexel = texture2D(map, vec2(.20, .72));
          vec4 movingEye = mix(scleraTexel, irisTexel, cheeseIrisCoverage(irisTexel));
          eyeTexel = mix(eyeTexel, movingEye, eyeOpening);
        }
        diffuseColor *= eyeTexel;
      #endif
    `);
  };
  material.customProgramCacheKey = () => 'cheese-source-iris-gaze-v2';
  material.needsUpdate = true;
}
