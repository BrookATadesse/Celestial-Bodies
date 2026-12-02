/*
 * Gravity Well — the objects you can explore.
 * Distances in the simulation are in Schwarzschild radii (rs) of the
 * central object. Each "part" has an anchor (where its 3D label points),
 * an id the shader uses to highlight it, and Wikipedia links.
 *
 * Anchor helper `c` gives you:
 *   c.up(k), c.right(k)   -> k units along the camera's up / right axes
 *   c.near(r)             -> point on the disk plane at radius r, facing the camera
 *   c.approach(r)         -> point on the disk at radius r moving TOWARD the camera
 *   c.side(r)             -> point on the disk plane at radius r, to the camera's right
 *   c.mag(k), c.magEq(k)  -> along / perpendicular to the star's magnetic axis
 */

const WIKI = t => 'https://en.wikipedia.org/wiki/' + t;

window.GW_OBJECTS = [
  {
    key: 'black-hole',
    name: 'Black Hole',
    wiki: WIKI('Black_hole'),
    tagline: 'A stellar-mass black hole feeding on a disk of gas',
    intro:
      'When a giant star collapses, its core can crush down so far that nothing — not even light — can climb back out. ' +
      'What you see here is not the hole itself but its effect on light: a black shadow ringed by a disk of gas heated ' +
      'to millions of degrees, its far side bent up and over the top by gravity.',
    stats: [
      ['Mass', '≈ 10 Suns'],
      ['Event horizon', '≈ 60 km across'],
      ['Disk inner edge', '≈ 90 km from centre'],
      ['Disk temperature', '≈ 10 million °C'],
    ],
    u: { mode: 0, lens: 1, surfR: 1, disk: [3, 14], diskGain: 3.2, diskTemp: 5200, stepK: 0.035, far: 70 },
    look: { exposure: 1.25, bloom: 0.09, threshold: 0.8, accent: '#ffb35c' },
    cam: { dist: 30, el: 0.10, min: 9, max: 65, fov: 0.75 },
    parts: [
      { id: 1, name: 'Event Horizon', anchor: c => c.up(0.9), off: [-150, -40],
        links: [['Event horizon', WIKI('Event_horizon')]],
        text: 'The point of no return. Inside this boundary, escaping would require moving faster than light. It is not a solid surface — an astronaut would cross it without feeling anything special — but nothing that crosses ever comes back out.' },
      { id: 2, name: 'Photon Sphere', anchor: c => c.add(c.up(1.85), c.right(-1.85)), off: [-170, -70],
        links: [['Photon sphere', WIKI('Photon_sphere')]],
        text: 'At 1.5× the horizon radius, gravity is strong enough to bend light into a circle. Light can orbit here, but the orbit is unstable. The thin, bright ring hugging the shadow is light that circled the hole before escaping toward you. Highlighted in blue.' },
      { id: 3, name: 'Accretion Disk', anchor: c => c.near(10), off: [120, 60],
        links: [['Accretion disk', WIKI('Accretion_disk')]],
        text: 'Gas pulled from a companion star spirals inward. Friction heats it to millions of degrees, so it glows fiercely — mostly in X-rays. The inner parts orbit at half the speed of light. Colours here are shown as your eye might perceive the visible light.' },
      { id: 4, name: 'ISCO (inner edge)', anchor: c => c.side(3), off: [150, -60],
        links: [['Innermost stable circular orbit', WIKI('Innermost_stable_circular_orbit')]],
        text: 'The Innermost Stable Circular Orbit sits at 3× the horizon radius. Closer than this, no stable orbit exists: gas stops circling and plunges straight into the hole. This is why the disk has a sharp inner edge.' },
      { id: 11, name: 'Gravitational Lensing', anchor: c => c.up(6.5), off: [110, -50],
        links: [['Gravitational lens', WIKI('Gravitational_lens')]],
        text: 'The glowing arch above (and below) the shadow is the BACK of the disk. Its light is bent over the top of the hole and toward you. Highlighting this part paints a straight grid on the sky so you can see how strongly space warps it.' },
      { id: 13, name: 'Doppler Beaming', anchor: c => c.approach(8), off: [-60, 80],
        links: [['Relativistic beaming', WIKI('Relativistic_beaming')], ['Gravitational redshift', WIKI('Gravitational_redshift')]],
        text: 'One side of the disk spins toward you at a large fraction of light speed, so its light is boosted and blue-shifted; the other side is dimmed and red-shifted. Toggle "Doppler" in the controls to switch this effect off and compare.' },
      { id: 14, name: 'Singularity', anchor: c => c.up(0), off: [-170, 40],
        links: [['Gravitational singularity', WIKI('Gravitational_singularity')]],
        text: 'General relativity predicts that the collapsed mass ends in a point of infinite density at the centre. Most physicists think this means the theory breaks down there, and a theory of quantum gravity is needed. It is hidden forever behind the horizon.' },
    ],
  },
  {
    key: 'quasar',
    name: 'Quasar',
    wiki: WIKI('Quasar'),
    tagline: 'A supermassive black hole at the heart of a young galaxy',
    intro:
      'A quasar is a supermassive black hole — billions of times the mass of the Sun — swallowing so much gas that its disk ' +
      'outshines every star in its galaxy combined. Magnetic fields fling some of the material out in two jets at nearly the ' +
      'speed of light, stretching farther than the galaxy itself.',
    stats: [
      ['Mass', '≈ 1 billion Suns'],
      ['Event horizon', '≈ 40 AU across'],
      ['Brightness', 'up to 1,000× a galaxy'],
      ['Jet speed', '> 99% of light'],
    ],
    u: { mode: 1, lens: 1, surfR: 1, disk: [3, 22], diskGain: 4.0, diskTemp: 16000, stepK: 0.05, far: 300 },
    look: { exposure: 1.1, bloom: 0.11, threshold: 0.7, accent: '#9fb4ff' },
    cam: { dist: 110, el: 0.30, min: 30, max: 220, fov: 0.75 },
    parts: [
      { id: 1, name: 'Supermassive Black Hole', anchor: c => c.up(0), off: [-190, -30],
        links: [['Supermassive black hole', WIKI('Supermassive_black_hole')]],
        text: 'The engine. Its horizon is about as wide as the orbit of Uranus, yet it is still tiny compared with the disk and jets it powers. Most large galaxies — including the Milky Way — have one, but only a feeding one becomes a quasar.' },
      { id: 3, name: 'Accretion Disk', anchor: c => c.near(16), off: [140, 40],
        links: [['Accretion disk', WIKI('Accretion_disk')]],
        text: 'Larger than our Solar System and blazing mostly in ultraviolet light. Turning matter into light here is roughly 10–40× more efficient than nuclear fusion in stars.' },
      { id: 5, name: 'Relativistic Jets', anchor: c => [0, 45, 0], off: [110, -40],
        links: [['Astrophysical jet', WIKI('Astrophysical_jet')], ['Relativistic beaming', WIKI('Relativistic_beaming')]],
        text: 'Twisted magnetic fields launch beams of plasma along the spin axis at over 99% of light speed. The jet pointed toward you looks much brighter than the other — the same Doppler beaming seen in the disk. Glowing "knots" are shock waves travelling outward.' },
      { id: 6, name: 'Dusty Torus', anchor: c => c.add(c.near(46), [0, 7, 0]), off: [130, 30],
        links: [['Active galactic nucleus', WIKI('Active_galactic_nucleus')]],
        text: 'A thick donut of gas and dust surrounds the nucleus. Seen edge-on, it hides the bright centre — that\'s why the same kind of object can look like a quasar, a Seyfert galaxy or a radio galaxy depending on our viewing angle.' },
      { id: 11, name: 'Gravitational Lensing', anchor: c => c.up(5), off: [-180, -60],
        links: [['Gravitational lens', WIKI('Gravitational_lens')]],
        text: 'Up close the black hole bends light exactly like a stellar one; the effect just happens on a scale larger than our Solar System. The highlight paints a straight grid on the sky to show the warping.' },
    ],
  },
  {
    key: 'neutron-star',
    name: 'Neutron Star',
    wiki: WIKI('Neutron_star'),
    tagline: 'A cooling, isolated neutron star — a city-sized atomic nucleus',
    intro:
      'When a massive star dies but its core is not quite heavy enough to become a black hole, it collapses into a ball of ' +
      'neutrons about 20 km wide. This one is quiet: no beams aimed our way, just a million-degree surface slowly cooling, ' +
      'warmer at its magnetic poles, with gravity strong enough to bend its own light. (Rotation slowed down.)',
    stats: [
      ['Mass', '≈ 1.4 Suns'],
      ['Diameter', '≈ 20–24 km'],
      ['Surface temp.', '≈ 1 million °C'],
      ['1 teaspoon weighs', '≈ 1 billion tonnes'],
    ],
    u: { mode: 2, lens: 1, surfR: 3, disk: [0, 0], diskGain: 0, diskTemp: 0, stepK: 0.025, far: 60,
         tilt: 0.35, spinRate: 0.08, beams: 0, pwn: 0, field: 0.7 },
    look: { exposure: 1.0, bloom: 0.10, threshold: 0.8, accent: '#ffb347' },
    palette: { surf: [1.0, 0.42, 0.10], cap: [1.0, 0.80, 0.40], rim: [1.0, 0.35, 0.15],
               field: [1.0, 0.25, 0.55] },
    cam: { dist: 24, el: 0.22, min: 8, max: 55, fov: 0.75 },
    parts: [
      { id: 7, name: 'Crust & Surface', anchor: c => c.add(c.up(2.2), c.right(2.2)), off: [130, -50],
        links: [['Neutron star', WIKI('Neutron_star')], ['Degenerate matter', WIKI('Degenerate_matter')]],
        text: 'A solid crust of iron nuclei and electrons, about a kilometre thick. Gravity is so strong that the tallest "mountains" are thought to be only millimetres high. Real neutron stars glow blue-white in X-rays; the molten-gold colour here is illustrative, to tell it apart from the pulsar.' },
      { id: 17, name: 'Atmosphere', anchor: c => c.add(c.up(-2.3), c.right(-2.1)), off: [-130, 40],
        links: [['Stellar atmosphere', WIKI('Stellar_atmosphere')], ['Limb darkening', WIKI('Limb_darkening')]],
        text: 'A layer of hot plasma only a few centimetres thick — squashed flat by gravity billions of times stronger than Earth\'s. It shapes the X-ray light we receive and makes the edge of the star look darker (limb darkening).' },
      { id: 12, name: 'Hot Polar Caps', anchor: c => c.mag(3.1), off: [-160, -40],
        links: [['Neutron star', WIKI('Neutron_star')]],
        text: 'Heat flows more easily along magnetic field lines, so the regions around the magnetic poles are hotter and glow brighter in X-rays. As the star turns, these caps rotate in and out of view.' },
      { id: 9, name: 'Magnetic Field', anchor: c => c.magEq(8.5), off: [30, -90],
        links: [['Magnetic dipole', WIKI('Magnetic_dipole')], ['Magnetar', WIKI('Magnetar')]],
        text: 'Typically a trillion times stronger than Earth\'s; for magnetars, a thousand times stronger still — enough to distort atoms. The loops shown follow the classic dipole shape of a bar magnet.' },
      { id: 11, name: 'Light Bending', anchor: c => c.up(-4.4), off: [130, 50],
        links: [['Gravitational lens', WIKI('Gravitational_lens')]],
        text: 'Gravity here is strong enough to bend light around the star, so you can see more than half its surface at once — part of the back side is visible around the edges. The highlight paints a straight grid on the sky to show the warping.' },
      { id: 14, name: 'Neutron Core', anchor: c => c.up(0), off: [-170, 10],
        links: [['QCD matter', WIKI('QCD_matter')]],
        text: 'Inside, matter is squeezed denser than an atomic nucleus. The core is likely a superfluid of neutrons — and possibly exotic matter such as free quarks. What exactly lies there is still an open question.' },
    ],
  },
  {
    key: 'pulsar',
    name: 'Pulsar',
    wiki: WIKI('Pulsar'),
    tagline: 'A spinning neutron star sweeping beams across space like a lighthouse',
    intro:
      'A pulsar is a neutron star whose magnetic axis is tilted away from its spin axis. Beams of radio waves blast out from ' +
      'the magnetic poles and sweep around with each turn. If a beam crosses Earth, we detect a pulse — as regular as an ' +
      'atomic clock. Watch the signal meter: it shows what a radio telescope at your viewpoint would receive.',
    stats: [
      ['Mass', '≈ 1.4 Suns'],
      ['Spin', '≈ 1 to 716 times / s'],
      ['Example', 'Crab Pulsar: 30× / s'],
      ['Known pulsars', 'over 3,000'],
    ],
    u: { mode: 2, lens: 1, surfR: 3, disk: [0, 0], diskGain: 0, diskTemp: 0, stepK: 0.03, far: 70,
         tilt: 1.15, spinRate: 0.45, beams: 1, pwn: 1, field: 1.0 },
    look: { exposure: 1.05, bloom: 0.13, threshold: 0.7, accent: '#d58bff' },
    palette: { surf: [0.35, 0.55, 1.0], cap: [0.70, 0.95, 1.0], rim: [0.55, 0.40, 1.0],
               field: [0.70, 0.25, 1.0], beam: [0.70, 0.92, 1.0], neb: [1.0, 0.30, 0.85], neb2: [0.30, 0.35, 1.0] },
    cam: { dist: 46, el: 0.42, min: 10, max: 80, fov: 0.75 },
    pulse: true,
    parts: [
      { id: 8, name: 'Radio Beams', anchor: c => c.mag(14), off: [120, -40],
        links: [['Pulsar', WIKI('Pulsar')], ['Lighthouse', WIKI('Lighthouse')]],
        text: 'Particles accelerated along the magnetic field near the poles emit tight beams of radio waves. Because the magnetic axis is tilted, the beams sweep a cone around the sky with every rotation — the lighthouse effect. Earth only sees a pulsar if a beam happens to cross it.' },
      { id: 18, name: 'Spin vs. Magnetic Axis', anchor: c => [0, 9, 0], off: [130, -30],
        links: [['Magnetic dipole', WIKI('Magnetic_dipole')]],
        text: 'The white line is the spin axis; the cyan line is the magnetic axis. The angle between them is what turns a steady beam into a sweeping one. If the two lined up perfectly, the beams would point in one direction and never pulse.' },
      { id: 15, name: 'Light Cylinder', anchor: c => c.side(22), off: [60, -70],
        links: [['Pulsar', WIKI('Pulsar')]],
        text: 'An imaginary cylinder around the spin axis where anything rotating along with the star would have to move at the speed of light. Field lines that reach beyond it can\'t keep up: they open up and let particles stream away as the pulsar wind.' },
      { id: 16, name: 'Pulsar Wind Nebula', anchor: c => c.side(-17), off: [40, -80],
        links: [['Pulsar wind nebula', WIKI('Pulsar_wind_nebula')], ['Synchrotron radiation', WIKI('Synchrotron_radiation')]],
        text: 'The pulsar wind of electrons and magnetic field slams into the surrounding gas and lights up a nebula, glowing by synchrotron radiation. Young pulsars like the Crab show a bright ring in the equator with "wisps" rippling outward — animated here.' },
      { id: 19, name: 'Polar Jets', anchor: c => [0, -9, 0], off: [150, 10],
        links: [['Astrophysical jet', WIKI('Astrophysical_jet')], ['Crab Pulsar', WIKI('Crab_Pulsar')]],
        text: 'Along the spin axis the wind is channelled into narrow jets. The Crab Pulsar\'s jet has been filmed by the Hubble and Chandra telescopes wiggling like a garden hose.' },
      { id: 9, name: 'Magnetic Field', anchor: c => c.magEq(8.5), off: [150, 40],
        links: [['Magnetic dipole', WIKI('Magnetic_dipole')], ['Stellar magnetic field', WIKI('Stellar_magnetic_field')]],
        text: 'The field acts like a giant electric generator: spinning a magnet this strong produces enormous voltages that rip particles off the surface and power the beams. The energy comes from the rotation, so pulsars slowly spin down.' },
      { id: 7, name: 'Neutron Star', anchor: c => c.add(c.up(-2.2), c.right(2.2)), off: [130, 20],
        links: [['Neutron star', WIKI('Neutron_star')], ['Millisecond pulsar', WIKI('Millisecond_pulsar')]],
        text: 'Underneath it all is an ordinary neutron star about 20 km wide. Some old pulsars are "spun up" by gas from a companion star until they rotate hundreds of times per second — millisecond pulsars, the most precise natural clocks known.' },
    ],
  },
  {
    key: 'white-dwarf',
    name: 'White Dwarf',
    wiki: WIKI('White_dwarf'),
    tagline: 'The glowing core left behind by a Sun-like star',
    intro:
      'Stars like our Sun don\'t explode. They puff off their outer layers into a glowing planetary nebula, leaving the hot, ' +
      'exposed core: a white dwarf about the size of Earth but with roughly half the Sun\'s mass. It no longer makes energy ' +
      'and slowly cools over billions of years. Not to scale — the nebula is really tens of thousands of times wider.',
    stats: [
      ['Mass', '≈ 0.6 Suns'],
      ['Diameter', '≈ Earth (≈ 12,000 km)'],
      ['Surface temp.', 'up to 100,000 °C'],
      ['1 teaspoon weighs', '≈ 5 tonnes'],
    ],
    u: { mode: 3, lens: 0.002, surfR: 3, disk: [0, 0], diskGain: 0, diskTemp: 0, stepK: 0.05, far: 80 },
    look: { exposure: 1.15, bloom: 0.12, threshold: 0.7, accent: '#5ee0c8' },
    cam: { dist: 105, el: 0.30, min: 12, max: 170, fov: 0.75 },
    parts: [
      { id: 7, name: 'Surface', anchor: c => c.add(c.up(2.2), c.right(2.2)), off: [120, -50],
        links: [['White dwarf', WIKI('White_dwarf')], ['Stellar atmosphere', WIKI('Stellar_atmosphere')]],
        text: 'A very thin atmosphere of hydrogen or helium over the core. Young white dwarfs are blue-white hot; over billions of years they fade to red and, eventually, a theoretical cold "black dwarf".' },
      { id: 14, name: 'Carbon–Oxygen Core', anchor: c => c.up(0), off: [-180, 30],
        links: [['Electron degeneracy pressure', WIKI('Electron_degeneracy_pressure')], ['Chandrasekhar limit', WIKI('Chandrasekhar_limit')]],
        text: 'The ash of helium fusion. Gravity is held back by electron degeneracy pressure — electrons resisting being squeezed into the same state. Above about 1.4 Suns (the Chandrasekhar limit) this fails, and the star can collapse or explode as a supernova.' },
      { id: 10, name: 'Planetary Nebula', anchor: c => c.add(c.right(-20), c.up(14)), off: [-40, -50],
        links: [['Planetary nebula', WIKI('Planetary_nebula')]],
        text: 'The star\'s former outer layers, expanding into space and lit up by the hot core\'s ultraviolet light. Teal comes from oxygen, red from hydrogen. It fades within tens of thousands of years — a blink in cosmic time.' },
      { id: 11, name: 'Gravitational Lensing', anchor: c => c.up(-5), off: [120, 50],
        links: [['Gravitational lens', WIKI('Gravitational_lens')]],
        text: 'Compare with the black hole: a white dwarf is far less compact, so its light bending is almost zero. The highlight grid on the sky stays straight.' },
    ],
  },
];
