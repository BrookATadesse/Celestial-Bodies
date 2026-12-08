// data.js — all the text for the five objects.
// Each "part" key matches a 3D piece built in script.js.

const WIKI = 'https://en.wikipedia.org/wiki/';

export const OBJECTS = [
  {
    key: 'blackhole',
    name: 'Black Hole',
    wiki: WIKI + 'Black_hole',
    tagline: 'Gravity so strong that not even light escapes',
    intro: 'When a giant star collapses, its core can crush down until nothing can climb back out. ' +
           'We can\'t see the hole itself, only the glowing gas around it and the way it bends light.',
    stats: [['Mass', '≈ 10 Suns'], ['Size', '≈ 60 km across']],
    cameraDistance: 22,
    cameraHeight: 0.12,   // how high above the disk the camera starts (0 = level)
    parts: {
      horizon: { name: 'Event Horizon', text: 'The point of no return. Anything that crosses this edge, even light, can never come back out.', links: [['Event horizon', WIKI + 'Event_horizon']] },
      photonRing: { name: 'Photon Ring', text: 'Light that circled the black hole before escaping toward you. It forms a thin, bright ring around the shadow.', links: [['Photon sphere', WIKI + 'Photon_sphere']] },
      disk: { name: 'Accretion Disk', text: 'Gas spiraling inward, heated to millions of degrees by friction. It glows brightly before falling in.', links: [['Accretion disk', WIKI + 'Accretion_disk']] },
      lensing: { name: 'Bent Light', text: 'Gravity bends light from the back of the disk up and over the black hole, so you see a glowing arch around it.', links: [['Gravitational lens', WIKI + 'Gravitational_lens']] },
    },
  },
  {
    key: 'quasar',
    name: 'Quasar',
    wiki: WIKI + 'Quasar',
    tagline: 'A supermassive black hole outshining its whole galaxy',
    intro: 'A quasar is a black hole billions of times the mass of the Sun, swallowing so much gas that it ' +
           'outshines every star in its galaxy. It also blasts out two jets at nearly the speed of light.',
    stats: [['Mass', '≈ 1 billion Suns'], ['Jet speed', '> 99% of light']],
    cameraDistance: 60,
    cameraHeight: 0.45,   // how high above the disk the camera starts (0 = level)
    parts: {
      core: { name: 'Supermassive Black Hole', text: 'The engine at the center. Most big galaxies have one, but only a feeding one becomes a quasar.', links: [['Supermassive black hole', WIKI + 'Supermassive_black_hole']] },
      disk: { name: 'Accretion Disk', text: 'A huge, blazing disk of gas, larger than our Solar System and glowing mostly in ultraviolet light.', links: [['Accretion disk', WIKI + 'Accretion_disk']] },
      jets: { name: 'Jets', text: 'Magnetic fields launch beams of plasma out of both poles at nearly light speed. They can stretch farther than the galaxy itself.', links: [['Astrophysical jet', WIKI + 'Astrophysical_jet']] },
      torus: { name: 'Dusty Torus', text: 'A thick donut of dust around the center. Seen from the side, it hides the bright core from view.', links: [['Active galactic nucleus', WIKI + 'Active_galactic_nucleus']] },
    },
  },
  {
    key: 'neutron',
    name: 'Neutron Star',
    wiki: WIKI + 'Neutron_star',
    tagline: 'A city-sized ball of neutrons left after a supernova',
    intro: 'If a dying star\'s core isn\'t quite heavy enough to become a black hole, it becomes a neutron star: ' +
           'more mass than the Sun packed into a ball about 20 km wide. (Colors here are illustrative.)',
    stats: [['Mass', '≈ 1.4 Suns'], ['Teaspoon weighs', '≈ 1 billion tonnes']],
    cameraDistance: 18,
    cameraHeight: 0.3,   // how high above the disk the camera starts (0 = level)
    parts: {
      surface: { name: 'Crust', text: 'A solid crust of iron, about a kilometer thick. Gravity is so strong that its tallest "mountains" are only millimeters high.', links: [['Neutron star', WIKI + 'Neutron_star']] },
      poles: { name: 'Hot Poles', text: 'The areas around the magnetic poles are the hottest parts of the surface and glow brightest.', links: [['Neutron star', WIKI + 'Neutron_star']] },
      field: { name: 'Magnetic Field', text: 'Trillions of times stronger than Earth\'s. The loops follow the same shape as a bar magnet\'s field.', links: [['Magnetic dipole', WIKI + 'Magnetic_dipole'], ['Magnetar', WIKI + 'Magnetar']] },
    },
  },
  {
    key: 'pulsar',
    name: 'Pulsar',
    wiki: WIKI + 'Pulsar',
    tagline: 'A spinning neutron star that flashes like a lighthouse',
    intro: 'A pulsar is a neutron star whose magnetic poles are tilted away from its spin axis. Beams shoot out ' +
           'of the poles and sweep around as it spins. If a beam crosses Earth, we see a pulse. (Spin slowed down.)',
    stats: [['Spin', 'up to 716 times / s'], ['Known pulsars', 'over 3,000']],
    cameraDistance: 30,
    cameraHeight: 0.3,   // how high above the disk the camera starts (0 = level)
    parts: {
      star: { name: 'Neutron Star', text: 'The spinning star at the center, only about 20 km wide.', links: [['Neutron star', WIKI + 'Neutron_star']] },
      beams: { name: 'Radio Beams', text: 'Tight beams of radio waves from the magnetic poles. Because they are tilted, they sweep around like a lighthouse.', links: [['Pulsar', WIKI + 'Pulsar'], ['Lighthouse', WIKI + 'Lighthouse']] },
      field: { name: 'Magnetic Field', text: 'The spinning magnetic field acts like a giant generator. It powers the beams and slowly slows the pulsar down.', links: [['Magnetic dipole', WIKI + 'Magnetic_dipole']] },
      nebula: { name: 'Wind Nebula', text: 'Particles blown off the pulsar light up a glowing cloud around it, like the famous Crab Nebula.', links: [['Pulsar wind nebula', WIKI + 'Pulsar_wind_nebula'], ['Crab Pulsar', WIKI + 'Crab_Pulsar']] },
    },
  },
  {
    key: 'whitedwarf',
    name: 'White Dwarf',
    wiki: WIKI + 'White_dwarf',
    tagline: 'The glowing leftover core of a Sun-like star',
    intro: 'Stars like our Sun don\'t explode. They puff their outer layers into a glowing cloud and leave behind ' +
           'a hot core about the size of Earth, which slowly cools for billions of years. (Not to scale.)',
    stats: [['Mass', '≈ 0.6 Suns'], ['Size', '≈ Earth']],
    cameraDistance: 45,
    cameraHeight: 0.25,   // how high above the disk the camera starts (0 = level)
    parts: {
      star: { name: 'White Dwarf', text: 'The exposed core of the old star: very hot, very dense, and no longer making energy.', links: [['White dwarf', WIKI + 'White_dwarf'], ['Chandrasekhar limit', WIKI + 'Chandrasekhar_limit']] },
      nebula: { name: 'Planetary Nebula', text: 'The star\'s old outer layers drifting away. Teal light comes from oxygen and red light from hydrogen.', links: [['Planetary nebula', WIKI + 'Planetary_nebula']] },
    },
  },
];
