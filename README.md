# Gravity Well

**An interactive 3D field guide to the universe's most extreme objects.**

Gravity Well is an interactive, real-time 3D simulation of the universe's most extreme objects: black holes, quasars, neutron stars, pulsars, and white dwarfs. Light bends realistically around each one while disks swirl, jets fire, and pulsar beams sweep. Clicking any labeled part highlights it and explains the real science behind it.

**Keywords:** 3D · Animation · Simulation · Science · Education

---

## Features

- **Five objects:** Black Hole, Quasar, Neutron Star, Pulsar, and White Dwarf. Switch between them with the tabs or keys `1`–`5`.
- **Real light bending.** Every pixel traces a light ray through curved spacetime, so you see the black hole's shadow, the photon ring, and the far side of the disk bent over the top. Around a neutron star you can see more than half its surface.
- **Relativistic Doppler beaming.** The side of the disk moving toward you is brighter and bluer. Turn the **Doppler** toggle off to compare.
- **Anatomy mode.** Floating 3D labels follow each part as the camera moves. Click one to highlight it in the scene, read what it is, and follow links to the matching Wikipedia articles.
- **Pulsar signal meter.** Shows the radio pulses a telescope at your viewpoint would receive. Turn on the optional click sound to hear each pulse. If you move the camera out of the beam's path, the pulses stop.
- **Realistic rendering.** Light is collected in HDR, then goes through a multi-level bloom, filmic (ACES) tone mapping, lens chromatic aberration, vignette, and film grain. Colours come from blackbody temperatures. Neutron stars show limb darkening and gravitational redshift.
- **Animation:** a rotating accretion disk, jet "knots" moving outward, a spinning pulsar with sweeping beams, and a drifting nebula.
- **Controls:** drag to orbit, scroll or pinch to zoom, adjust the time speed, auto-orbit, and quality.
- **No libraries and no build step.** It's plain HTML, CSS, and JavaScript with a WebGL 2 shader.

## Parts you can explore

| Object | Parts |
|---|---|
| Black Hole | Event horizon, photon sphere, accretion disk, ISCO, gravitational lensing, Doppler beaming, singularity |
| Quasar | Supermassive black hole, accretion disk, relativistic jets, dusty torus, lensing |
| Neutron Star | Crust, atmosphere, hot polar caps, magnetic field, light bending, neutron core |
| Pulsar | Radio beams, spin vs. magnetic axis, light cylinder, pulsar wind nebula, polar jets, magnetic field, neutron star |
| White Dwarf | Surface, carbon–oxygen core, planetary nebula, (almost no) lensing |

## Run it locally

Open `index.html` in a browser. To serve it locally instead:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Publish with GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.

Deep links work too, for example `.../#quasar` or `.../#pulsar`.

## Project structure

```
index.html        page layout and UI
css/style.css     styling
js/shader.js      GPU shaders: ray-marcher (light bending, disk, jets, beams, nebulae), bloom, and final composite
js/objects.js     the five objects: settings, stats, anatomy text, and Wikipedia links
js/main.js        WebGL setup, render passes, camera, controls, 3D labels, and the pulse meter
```

To add a new object, add an entry to `js/objects.js`. If it needs new visuals, add a `uMode` branch in `js/shader.js`.

## How the physics works

Distances use units of the **Schwarzschild radius** (rs = 1). Each light ray is stepped forward using the photon equation of motion around a non-spinning mass:

```
acceleration = -1.5 · h² · r̂ / r⁴      (h = the ray's angular momentum)
```

This single rule produces the photon sphere at 1.5 rs, a shadow about 2.6 rs wide, and the lensed image of the disk. The disk's colour comes from a blackbody temperature profile (T ∝ r^-¾). The Doppler factor D = 1 / (γ(1 − β·n)) and the gravitational redshift √(1 − rs/r) are also applied.

Simplifications: the black holes don't spin (Schwarzschild, not Kerr), colours are artistic in places, and sizes aren't to scale between objects. The neutron star and pulsar spins are slowed down so you can follow them.

## License

MIT. See `LICENSE`.
