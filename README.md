# LUMEN · 光在暗处折射

A dark cinematic optical glass and chromatic dispersion interactive web installation, deployed on GitHub Pages at [https://majia-sheng.github.io/](https://majia-sheng.github.io/).

## Visual & Shader Architecture
- **Near-Black Cinematic Space**: Obsidian abyssal stage (`#030408`) with atmospheric caustic backdrop, subtle film grain, and vignette.
- **Custom GLSL Optical Shaders**:
  - **Luminous Core (光核)**: 3D procedural value-noise vertex morphing + Fresnel iridescent caustics.
  - **Refractive Dispersive Glass Shell (玻璃折射与色散)**: Wavelength-split RGB refraction (`IOR 1.46 / 1.52 / 1.58`) and thin-film spectral iridescence across a sculpted glass torus-knot and outer lens.
  - **Spatial Depth**: 3 orbiting precision glass rings, 18 floating faceted crystal shards, and 1,900+ multi-depth optical bokeh particles.
- **Floating Frosted Glass Cards**: `backdrop-filter` frosted panels with 1px prismatic borders, 3D tilt, and live cursor-tracking specular highlights.

## Interactions
- **Slow Damped Mouse / Touch Follow**: Continuous frame-rate-independent exponential damping steers camera parallax, optical shell tilt, prism depth separation, and glass card specular sheen on both desktop mouse and mobile single-finger touch.
- **Continuous Scroll-Driven Motion**: Smooth spline-interpolated 4-chapter camera and shader choreography (`01 OPTICAL CORE` → `02 DISPERSION` → `03 SPATIAL DEPTH` → `04 STILLNESS`) with zero abrupt jumps.
- **Zero External Dependencies**: Pure static HTML/CSS/JS + vendored Three.js (`vendor/`), no external CDNs or web fonts, `prefers-reduced-motion` aware, with a graceful CSS optical fallback if WebGL is unavailable.
