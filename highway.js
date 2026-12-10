/* The highway: the driving game behind three taps on the badge.

   It used to be written into index.html, where it was half the weight of the
   page, downloaded and compiled by every visitor and found by very few of
   them. It is a module of its own now, fetched the first time someone opens
   it (see "the highway, fetched when it is found" in index.html).

   The page and the game share three things. They are restated here rather
   than imported, because the page's script is inline and cannot be imported
   from: the two font stacks, and the badge, which is where focus goes back to
   when the game closes. */
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';   // as in index.html
const DISPLAY = "'Space Grotesk', " + MONO;                              // as in index.html
const idCv = document.getElementById('idCv');
/* ---- the highway: cars ----
   Each car is described by the numbers a spec sheet actually gives you (mass,
   power, where it peaks, how fast it will go) and the gearing and drag are
   derived from those. Picking ratios and a drag area by hand meant every car
   needed its own tuning pass, and any of them could quietly end up doing 400
   on the straight; deriving them means the headline figures are the input and
   the rest follows. */
const RC_AIR = 0.5 * 1.225;               // half air density, for 0.5*rho*Cd*A*v^2
const RC_G = 9.81;

/* drive is how much of the car's weight sits on the driven wheels once it
   squats under power: it is what stops the front drive hatch launching like
   the four wheel drive cars, same tyres, a little over half the grip to put it
   down with. shift is how long the drive is interrupted, so the two cars with
   a manual gearbox lose real time on every change.

   The last three are what separate them once they are moving. aero is
   downforce in newtons per (m/s)^2, so it grows with the square of speed and
   presses the car into the road: the supercars gain over a hundred kilos of it
   by 250, which is why they still turn up there, and the Land Cruiser's is
   negative because a tall box gets light. agile is how quickly steering builds,
   damp is how quickly the car settles again. Together they are the difference
   between a car that changes lane with a flick and one that has to be leaned
   on and then caught. */
const RC_CARS = [
  { id: 'is350c', name: 'Lexus IS 350C', tag: 'convertible coupe',
    kw: 228, peak: 6400, redline: 6800, mass: 1735, vmax: 250, ng: 6, mu: 1.00,
    drive: 0.66, shift: 0.22,
    aero: 0.00, agile: 0.95, damp: 1.5,
    cyl: 6, turbo: false, crackle: 0.15,
    paint: '#cfd3d8', trim: '#6d737b', shape: 'coupe' },
  { id: 'huracan', name: 'Lamborghini Huracan', tag: 'V10, rear view only',
    kw: 470, peak: 8000, redline: 8500, mass: 1422, vmax: 325, ng: 7, mu: 1.25,
    drive: 1.00, shift: 0.10,
    aero: 0.22, agile: 1.35, damp: 2.5,
    cyl: 10, turbo: false, crackle: 0.8,
    paint: '#7ad48f', trim: '#1d6b33', shape: 'wedge' },
  { id: 'typer', name: 'Honda Civic Type R', tag: 'front drive, turbo',
    kw: 242, peak: 6500, redline: 7000, mass: 1429, vmax: 275, ng: 6, mu: 1.08,
    drive: 0.62, shift: 0.45,
    aero: 0.10, agile: 1.20, damp: 2.1,
    cyl: 4, turbo: true, crackle: 0.78, spool: 2.2, bov: 'valve', flame: 0.85,
    paint: '#e2574c', trim: '#7d241d', shape: 'hatch' },
  { id: 'r34', name: 'Nissan Skyline GT-R R34', tag: 'straight six, all wheel drive',
    kw: 246, peak: 6800, redline: 7600, mass: 1560, vmax: 265, ng: 6, mu: 1.18,
    drive: 0.95, shift: 0.45,
    aero: 0.08, agile: 1.10, damp: 1.9,
    cyl: 6, turbo: true, crackle: 0.72, spool: 1.5, bov: 'flutter', flame: 0.85,
    paint: '#5aa9e6', trim: '#1f5d8c', shape: 'coupe' },
  { id: 'supra', name: 'Toyota Supra RZ', tag: '2JZ, sequential twin turbo',
    kw: 239, peak: 5200, redline: 6800, mass: 1570, vmax: 285, ng: 6, mu: 1.04,
    drive: 0.72, shift: 0.40,
    aero: 0.06, agile: 1.05, damp: 1.8,
    cyl: 6, turbo: true, crackle: 0.55, spool: 1.0, bov: 'valve',
    paint: '#e8772e', trim: '#7a3a12', shape: 'coupe' },
  /* peak sits below the S54's 7,900: one torque curve fits every car here,
     and at 7,900 it gave the M3 too little in the middle to make its 5.1
     seconds. At 7,000 it does, at the cost of about 10% too much power at the top. */
  { id: 'm3', name: 'BMW M3 E46', tag: 'straight six to 8,000 rpm',
    kw: 252, peak: 7000, redline: 8000, mass: 1570, vmax: 250, ng: 6, mu: 1.08,
    drive: 0.70, shift: 0.25,
    aero: 0.05, agile: 1.15, damp: 2.0,
    cyl: 6, turbo: false, crackle: 0.3,
    paint: '#e8c63a', trim: '#7a6214', shape: 'coupe' },
  { id: 'carrera', name: 'Porsche 911 Carrera S', tag: 'flat six, rear engine',
    kw: 331, peak: 6500, redline: 7500, mass: 1515, vmax: 308, ng: 8, mu: 1.25,
    drive: 0.82, shift: 0.10,
    aero: 0.16, agile: 1.30, damp: 2.3,
    cyl: 6, turbo: true, crackle: 0.45, spool: 2.6, bov: 'valve', bovLevel: 0.45,
    paint: '#f0e6d2', trim: '#8a7a5c', shape: 'porsche' },
  { id: 'stang', name: 'Ford Mustang GT', tag: 'five litre V8, rear drive',
    kw: 331, peak: 7000, redline: 7500, mass: 1745, vmax: 250, ng: 6, mu: 1.02,
    drive: 0.76, shift: 0.30,
    aero: 0.04, agile: 0.92, damp: 1.4,
    cyl: 8, turbo: false, crackle: 0.75,
    paint: '#1f4fd0', trim: '#e9ecf0', shape: 'coupe' },
  { id: 'rs6', name: 'Audi RS6 Avant', tag: 'twin turbo V8, and it is an estate',
    kw: 441, peak: 6000, redline: 6800, mass: 2075, vmax: 305, ng: 8, mu: 1.14,
    drive: 0.98, shift: 0.10,
    aero: 0.10, agile: 1.00, damp: 2.1,
    cyl: 8, turbo: true, crackle: 0.45, spool: 2.4, bov: 'valve', bovLevel: 0.5,
    paint: '#3e4348', trim: '#1b1e22', shape: 'suv' },
  { id: 'cruiser', name: 'Toyota Land Cruiser', tag: 'heavy, and it shows',
    kw: 305, peak: 5600, redline: 6000, mass: 2600, vmax: 210, ng: 8, mu: 0.92,
    drive: 0.95, shift: 0.30,
    aero: -0.03, agile: 0.70, damp: 1.1,
    cyl: 8, turbo: false, crackle: 0.05,
    paint: '#e8e4dc', trim: '#5d5a52', shape: 'suv' },
  { id: 'lfa', name: 'Lexus LFA', tag: 'V10 to 9,000, its voice tuned by Yamaha',
    kw: 412, peak: 7800, redline: 9000, mass: 1480, vmax: 325, ng: 6, mu: 1.24,
    drive: 0.84, shift: 0.15,
    aero: 0.18, agile: 1.30, damp: 2.4,
    cyl: 10, turbo: false, crackle: 0.5,
    paint: '#e8662a', trim: '#2a2d32', shape: 'wedge' },
  { id: 'mclaren', name: 'McLaren 720S', tag: 'twin turbo flat-plane V8, carbon tub',
    kw: 530, peak: 7500, redline: 8100, mass: 1419, vmax: 341, ng: 7, mu: 1.30,
    drive: 0.90, shift: 0.08,
    aero: 0.30, agile: 1.40, damp: 2.6,
    cyl: 8, turbo: true, crackle: 0.55, spool: 2.6, bov: 'valve', bovLevel: 0.5,
    paint: '#f07a1e', trim: '#1a1c20', shape: 'wedge' },
  { id: 'f458', name: 'Ferrari 458 Italia', tag: 'flat-plane V8 to 9,000 rpm',
    kw: 419, peak: 8000, redline: 9000, mass: 1485, vmax: 325, ng: 7, mu: 1.24,
    drive: 0.82, shift: 0.09,
    aero: 0.18, agile: 1.32, damp: 2.4,
    cyl: 8, turbo: false, crackle: 0.65,
    paint: '#c8102e', trim: '#4a0a14', shape: 'wedge' },
  { id: 'amggtr', name: 'Mercedes-AMG GT R', tag: 'hot vee V8, and it pops',
    kw: 430, peak: 6250, redline: 7200, mass: 1630, vmax: 318, ng: 7, mu: 1.18,
    drive: 0.80, shift: 0.12,
    aero: 0.14, agile: 1.12, damp: 2.2,
    cyl: 8, turbo: true, crackle: 0.95, spool: 2.0, bov: 'flutter', flame: 0.9,
    paint: '#4f6b3a', trim: '#1c2418', shape: 'coupe' }
];
/* How each engine idles and how fast its revs can move, and what sort of
   gearbox sits behind it. A dual clutch drops the revs in a blink and cuts the
   fuel for a few hundredths on the way up (the blat); a single-clutch
   automated manual is slower and does the same; a torque-converter automatic
   slurs the change with the throttle half open; a manual falls at whatever the
   flywheel allows. revUp is how fast a blip can lift the crank, revDn how fast
   it falls with the clutch out. upAt is where the automatic box changes up. */
const RC_BOX = { dct: { dn: 25000, cut: 0.05, thr: 0 }, amt: { dn: 12000, cut: 0.06, thr: 0 },
  tc: { dn: 4500, cut: 0, thr: 0.6 }, man: { dn: 0, cut: 0, thr: 0.18 } };
for (const [id, v] of Object.entries({
  is350c: { idle: 680, revUp: 5000, revDn: 4000, gbox: 'tc', upAt: 0.97 },
  huracan: { idle: 980, revUp: 12000, revDn: 9000, gbox: 'dct', upAt: 0.985 },
  typer: { idle: 750, revUp: 7000, revDn: 5000, gbox: 'man', upAt: 0.985 },
  r34: { idle: 900, revUp: 8000, revDn: 6000, gbox: 'man', upAt: 0.985 },
  supra: { idle: 680, revUp: 6000, revDn: 4500, gbox: 'tc', upAt: 0.98 },
  m3: { idle: 880, revUp: 9000, revDn: 6000, gbox: 'man', upAt: 0.985 },
  carrera: { idle: 760, revUp: 10000, revDn: 8000, gbox: 'dct', upAt: 0.985 },
  stang: { idle: 650, revUp: 6000, revDn: 4500, gbox: 'man', upAt: 0.98 },
  rs6: { idle: 650, revUp: 5000, revDn: 4000, gbox: 'tc', upAt: 0.97 },
  cruiser: { idle: 620, revUp: 3500, revDn: 2500, gbox: 'tc', upAt: 0.95 },
  lfa: { idle: 1000, revUp: 14000, revDn: 9000, gbox: 'amt', upAt: 0.99 },
  mclaren: { idle: 900, revUp: 11000, revDn: 9000, gbox: 'dct', upAt: 0.985 },
  f458: { idle: 1000, revUp: 13000, revDn: 10000, gbox: 'dct', upAt: 0.99 },
  amggtr: { idle: 780, revUp: 9000, revDn: 7000, gbox: 'dct', upAt: 0.985 },
})) Object.assign(RC_CARS.find(c => c.id === id), v);


const RC_RW = 0.34;                        // rolling radius, metres
const rcRpmOf = (v, ratio) => v / RC_RW * ratio * 60 / (2 * Math.PI);
const rcSpeedOf = (rpm, ratio) => rpm * 2 * Math.PI / 60 * RC_RW / ratio;

/* Torque as a fraction of its peak. Flat enough through the middle to pull in
   the wrong gear, down at both ends so the gear you pick still matters. */
function rcShape(rpm, car) {
  const t = (rpm - car.peak) / car.peak;
  const f = 1 - (t < 0 ? 0.55 : 1.15) * t * t;
  return Math.max(0.32, Math.min(1, f));
}

function rcDerive(car) {
  const wPeak = car.peak * 2 * Math.PI / 60;
  car.tq = car.kw * 1000 / wPeak;          // peak torque, Nm
  // Top gear is set so the redline lands just past the quoted top speed: an
  // engine still pulling hard at vmax means the speed is drag limited, which
  // is what these cars actually are.
  const vTop = car.vmax / 3.6 * 1.04;
  const rTop = RC_RW * car.redline * 2 * Math.PI / 60 / vTop;
  // A wider spread for the cars with more gears, so first stays usable
  const spread = car.ng >= 8 ? 6.6 : car.ng === 7 ? 5.6 : 4.5;
  car.gears = [];
  for (let i = 0; i < car.ng; i++)
    car.gears.push(rTop * Math.pow(spread, 1 - i / (car.ng - 1)));
  // Drag is whatever it takes to stop it there: wheel force at vmax in top
  // gear, less rolling resistance, has to be the air.
  const rpmAt = rcRpmOf(car.vmax / 3.6, rTop);
  const fWheel = car.tq * rcShape(rpmAt, car) * rTop / RC_RW * 0.92;
  const roll = 0.012 * car.mass * RC_G;
  const v = car.vmax / 3.6;
  car.cda = Math.max(0.28, (fWheel - roll) / (RC_AIR * v * v));
  car.roll = roll;
  /* How much of the torque belongs to the turbo. Every figure a turbo car is
     quoted at is a figure on full boost, so full boost has to come out at
     exactly one: off boost it keeps the engine it would have had without one,
     which is most of what people mean when they call a car laggy. bmax is how
     much over standard pressure a bigger turbo will run.

     flame is how much fuel the map leaves in the exhaust. Zero is a standard
     car that bangs once in a while; the Type R and the R34 come with a tune
     on them. */
  /* A fifth of it, measured: at a third the standing starts came out most of
     a second slower than the cars really are, because the time a real turbo
     takes to come in is already inside the figure they are quoted at. */
  if (car.bst === undefined) car.bst = car.turbo ? 0.20 : 0;
  if (car.bmax === undefined) car.bmax = 1;
  if (car.flame === undefined) car.flame = 0;
  return car;
}
RC_CARS.forEach(rcDerive);

/* Cars have between six and eight gears, so an index that made sense for one
   car can be past the end of another's box. An undefined ratio turns the force
   into NaN, and from there the speed, the position and the whole run: one bad
   frame and the car is nowhere, silently. Every read of a ratio goes through
   here instead. */
function rcRatio(car, gear) {
  return car.gears[rcClamp(gear | 0, 0, car.gears.length - 1)];
}

// force at the wheels, newtons, before traction is considered
function rcWheelForce(car, gear, v, throttle) {
  const ratio = rcRatio(car, gear);
  const rpm = Math.max(900, Math.min(car.redline, rcRpmOf(v, ratio)));
  // On the limiter the fuel is cut, not merely trimmed: at 0.12 an engine held
  // far past the redline still pulled hard enough to reach 180 in first, and
  // choosing the right gear stopped mattering.
  const cut = rcRpmOf(v, ratio) > car.redline ? 0 : 1;
  // and what the manifold is doing, which on a turbo car is most of the story
  const blown = car.bst ? 1 - car.bst + car.bst * rcClamp(RC.boost, 0, car.bmax) : 1;
  return car.tq * rcShape(rpm, car) * ratio / RC_RW * 0.92 * throttle * cut * blown;
}

/* Which gear an automatic would be in: the highest one that still has the
   revs to pull, shifting up near the redline and back down as they fall. */
/* It used to decide afresh every frame from the pedal alone, and its upshift
   point fell the moment you lifted: tap the throttle and it changed up on the
   lift, then kicked down on the next press, so a few taps were a few shifts,
   each one cutting the engine. Now it behaves like a gearbox with a brain: it
   holds a gear for a moment after changing, never changes up just because you
   lifted (only if the revs are running away), and kicks down only when the
   pedal has been held, not tapped. */
function rcAutoGear(car, gear, v, throttle) {
  gear = rcClamp(gear | 0, 0, car.gears.length - 1);
  const rpm = rcRpmOf(v, rcRatio(car, gear));
  const held = (RC.onFor || 0) > 0.3;
  if (gear < car.gears.length - 1 && (throttle ? rpm > car.redline * (car.upAt || 0.985) : rpm > car.redline * 0.985)) return gear + 1;
  if ((RC.gearHold || 0) > 0) return gear;
  if (gear > 0 && rcRpmOf(v, rcRatio(car, gear - 1)) < car.redline * 0.80) {
    if (throttle && held && rpm < car.peak * 0.70) return gear - 1;      // kickdown, for a real request
    if (!throttle && rpm < car.peak * 0.40) return gear - 1;             // rolling down through the box
  }
  return gear;
}

/* ---- the highway: the road ----
   A pseudo three dimensional renderer: the world is a line of segments with a
   curvature and a lane count, and every point is projected through a pinhole
   camera sitting behind the car. Nothing is stored ahead of time, the road is
   a function of distance, so it runs forever without growing.

   Positions across the road are metres from the left edge rather than from the
   middle. Real motorways gain and lose lanes on the right, and with the middle
   as the origin every lane moved sideways whenever the count changed. */
const RC_SEG = 5;            // metres of road per segment
const RC_DRAW = 150;         // segments drawn ahead
const RC_LANE = 3.6;         // lane width, metres
const RC_CAMH = 2.00;        // camera height, metres
/* Ten metres back, which is further than it sounds: any closer and four lanes
   of a real motorway are three screen widths across and the car fills a third
   of the view, so you cannot see the gap you are aiming for. High enough, too,
   to see over the roof of whatever is in front. */
const RC_CAMB = 8.5;          // metres from the camera to your back bumper: close enough that the car has a shape
/* How the car is seen to point. Half the heading it drives was drawn, and the
   camera swung round after it, so on a lane change the body stayed square to
   the screen and slid across the road like a crab: it did not look like it
   turned at all. Now nearly all of the heading is drawn, the nose leads into
   the turn with the steering (the yaw a real car takes before it has moved
   sideways), and the camera follows only part of it, so the body is seen
   angled for as long as it is turning. */
const RC_YAW_SHOW = 0.9, RC_CAM_YAW = 0.35;
function rcHeadShown() {
  // A lead, not the turn itself: kept below the 3 to 4 degrees a lane change
  // actually takes, or the nose points further than the car is going.
  const lead = rcClamp(RC.steer || 0, -1, 1) * 0.04 * rcClamp(RC.v / 20, 0, 1);
  return rcClamp(RC.yaw * RC_YAW_SHOW + (RC.state === 'run' ? lead : 0), -0.45, 0.45);
}
const RC_WHEELBASE = 2.8;

const rcHash = n => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rcLerp = (a, b, t) => a + (b - a) * t;
const rcSmooth = t => t * t * (3 - 2 * t);
const rcClamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* Curvature in 1/m: three slow sine waves, so bends arrive at uneven spacing
   and the road never repeats over any distance anyone will drive. The tightest
   of them is about a 550m radius, which is roughly a motorway sliproad and is
   deliberate: the grip limit works out at close to 300 km/h, so the quick cars
   have to lift for a bend without the slower ones ever being held back. */
function rcCurve(z) {
  return 0.00095 * Math.sin(z * 0.00191)
       + 0.00060 * Math.sin(z * 0.00069 + 1.9)
       + 0.00035 * Math.sin(z * 0.00028 + 0.6);
}

/* Lane count, as a fraction rather than a whole number: a lane is added or
   dropped over a 170m taper, which is what gives the edge of the road its
   diagonal and leaves somewhere for the cones to stand. */
const RC_BLOCK = 950;
const rcLaneCount = b => 4 + Math.floor(rcHash(b) * 3);
function rcLanes(z) {
  const b = Math.floor(z / RC_BLOCK);
  const t = rcClamp((z - b * RC_BLOCK) / 170, 0, 1);
  return rcLerp(rcLaneCount(b - 1), rcLaneCount(b), rcSmooth(t));
}
const rcWidth = z => rcLanes(z) * RC_LANE;
// where a lane sits, measured from the left edge
const rcLaneX = i => (i + 0.5) * RC_LANE;

/* ---- the highway: traffic ----
   Each car runs the Intelligent Driver Model: it picks an acceleration from
   the gap to the car in front and how fast that car is going, which is what
   produces following distances that open and close, and the concertina of
   brake lights when someone slows at the front of a queue. Lane changes are
   the same model asked a second question: would I get along better over there,
   and is the gap big enough that nobody has to brake for me. */
const RC_SHAPES = {
  coupe:   { w: 1.82, h: 1.40, len: 4.7, roofW: .62, roofH: .42, glass: .30, light: 'strip' },
  wedge:   { w: 1.94, h: 1.17, len: 4.5, roofW: .52, roofH: .34, glass: .26, light: 'vee' },
  hatch:   { w: 1.80, h: 1.46, len: 4.4, roofW: .70, roofH: .46, glass: .34, light: 'triple' },
  porsche: { w: 1.85, h: 1.30, len: 4.5, roofW: .58, roofH: .40, glass: .30, light: 'bar' },
  suv:     { w: 1.98, h: 1.95, len: 5.0, roofW: .80, roofH: .52, glass: .34, light: 'tall' },
  sedan:   { w: 1.80, h: 1.47, len: 4.6, roofW: .66, roofH: .44, glass: .32, light: 'strip' },
  police:  { w: 1.82, h: 1.52, len: 4.8, roofW: .66, roofH: .44, glass: .32, light: 'strip' },
  van:     { w: 1.95, h: 2.10, len: 5.3, roofW: .86, roofH: .60, glass: .30, light: 'tall' },
  pickup:  { w: 1.95, h: 1.88, len: 5.6, roofW: .74, roofH: .48, glass: .30, light: 'tall' },
  truck:   { w: 2.48, h: 3.55, len: 8.2, roofW: .94, roofH: .74, glass: .18, light: 'low' },
  semi:    { w: 2.55, h: 4.00, len: 16.4, roofW: .94, roofH: .74, glass: .18, light: 'low' },
  bus:     { w: 2.55, h: 3.20, len: 12.0, roofW: .96, roofH: .82, glass: .46, light: 'low' },
  bike:    { w: 0.80, h: 1.50, len: 2.1, roofW: .4, roofH: .4, glass: 0, light: 'low' },
  tuner:   { w: 1.88, h: 1.30, len: 4.5, roofW: .58, roofH: .40, glass: .30, light: 'bar' }
};
const rcHeavy = shape => shape === 'truck' || shape === 'semi' || shape === 'bus';

/* The everyday traffic. Nobody on this road picks a speed out of the air:
   there is a limit, and each driver sits at some fraction of it, from the one
   who will not pass it to the one who is doing twenty over. Lorries and buses
   are held to their own limiter whatever the signs say, which is why they are
   the slow lane. The band this puts everyone in is roughly 80 to 140, so a
   car doing 200 goes past them at a proper closing speed rather than reeling
   them in over half a kilometre. */
const RC_LIMIT = 115;          // posted, km/h
const RC_TRAFFIC = [
  { shape: 'sedan', w: 34, cap: 150 },
  { shape: 'hatch', w: 24, cap: 132 },
  { shape: 'suv', w: 18, cap: 140 },
  { shape: 'van', w: 10, cap: 112 },
  { shape: 'pickup', w: 8, cap: 122 },
  { shape: 'truck', w: 3, cap: 95 },
  { shape: 'semi', w: 3, cap: 90 },
  { shape: 'bus', w: 2, cap: 100 },
  { shape: 'bike', w: 4, cap: 175 },
  { shape: 'tuner', w: 1.6, cap: 200 }
];
/* The odd modified car: somebody's weekend project, wing and all, driving
   like they have somewhere to be. Loud colours, and what they have done to it
   is what the garage would do to yours. */
const RC_TUNERS = ['supra', 'r34', 'typer', 'm3', 'stang', 'rs6', 'is350c', 'amggtr', 'carrera'];
const RC_TUNER_PAINT = ['#f4c430', '#e8572a', '#2fb5a8', '#7a3fd0', '#d81e5b', '#9fe02e', '#1e90ff', '#111317', '#f2f2f2'];
const RC_BIKE_PAINT = ['#c8102e', '#111317', '#f5f5f5', '#1d4ed8', '#f59e0b', '#16a34a'];
const RC_PAINT = ['#b9bec6', '#8f959e', '#6f757e', '#e7e9ec', '#4e5560',
                  '#7c8ba0', '#9aa39b', '#c2b8a8', '#5f6b78'];

const RC_A = 1.4;            // comfortable acceleration, m/s^2
const RC_B = 2.2;            // comfortable braking
const RC_S0 = 6;             // standstill gap, metres
const RC_T = 1.3;            // headway, seconds

// `tight` is for a patrol car sitting on somebody: the same model, with the
// gap it insists on cut to what a driver doing that would accept
function rcIdm(v, v0, gap, dv, tight) {
  const k = tight || 1;
  const s = RC_S0 * k + Math.max(0, v * RC_T * k + v * dv / (2 * Math.sqrt(RC_A * RC_B)));
  const free = 1 - Math.pow(v / v0, 4);
  return RC_A * (free - (gap > 0 ? (s / gap) * (s / gap) : 9));
}

// nearest car ahead of z in a lane, and nearest behind, ignoring `self`
function rcNeighbours(cars, z, lane, self) {
  let ahead = null, behind = null;
  for (const o of cars) {
    if (o === self || Math.abs(o.lane - lane) > 0.55) continue;
    const dz = o.z - z;
    if (dz >= 0) { if (!ahead || dz < ahead.z - z) ahead = o; }
    else if (!behind || dz > behind.z - z) behind = o;
  }
  return [ahead, behind];
}

/* ---- roadworks ----
   Cones used to appear as six of them dropped in the middle of a live lane
   every so often, which read as litter rather than as anything a road would
   do. A closure is a thing with a shape: a board, a taper across the lane it
   is taking, then a line of cones along the edge of the closed lane, and
   traffic that gets out of it in good time rather than at the last moment. */
const RC_WORKS = 1600;                     // one stretch of road per block, at most
function rcWorks(b) {
  if (b < 0 || rcHash(b * 3 + 991) > 0.45) return null;
  const from = b * RC_WORKS + 420 + rcHash(b + 17) * 620;
  const lanes = Math.floor(rcLanes(from));
  return {
    b, from, to: from + 200 + rcHash(b + 31) * 280,
    lane: rcHash(b + 53) < 0.5 ? lanes - 1 : 0   // they close the inside or the outside
  };
}
// the closure that applies at z, taper included, or null out on the open road
function rcWorksAt(z) {
  const b = Math.floor(z / RC_WORKS);
  for (const k of [b - 1, b]) {
    const wz = rcWorks(k);
    if (wz && z > wz.from - 120 && z < wz.to) return wz;
  }
  return null;
}

/* ---- the highway: the drive ---- */
const raceEl = document.getElementById('race');
const raceCv = document.getElementById('raceCv');
const rcC = raceCv.getContext('2d');
const rcDistEl = document.getElementById('rcDist');
const rcBestEl = document.getElementById('rcBest');
const rcMsgEl = document.getElementById('rcMsg');
const rcModeBtn = document.getElementById('rcMode');
const rcCarsEl = document.getElementById('rcCars');

let rcBest = 0, rcBestScore = 0;
const rcBestKey = () => 'raceBest_' + RC.level;
const rcScoreKey = () => 'raceScore_' + RC.level;
function rcLoadBest() {
  rcBest = 0; rcBestScore = 0;
  // the old single figure, from before there were difficulties, counts as busy
  try { rcBest = +(localStorage.getItem(rcBestKey()) || (RC.level === 'busy' ? localStorage.getItem('raceBest') : 0) || 0) || 0; } catch {}
  try { rcBestScore = +(localStorage.getItem(rcScoreKey()) || 0) || 0; } catch {}
}
const rcNum = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* ---- the garage ----
   Points buy the car whatever it is short of. A stage is a multiplier on a
   stock figure rather than a new set of numbers, so the cars keep their
   character: a Type R with three stages of engine in it is still a front wheel
   drive hatchback, it is just a quick one.

   The gearing and the drag are taken from the standard car and left alone,
   which is why a stage three engine raises the top speed rather than running
   into the limiter in top: it is the same body pushing the same air with more
   behind it.

   Nothing is spent on the road. Points only reach the bank when a run ends:
   pull off of your own accord, with R or by closing it, and you keep the lot;
   put it in the barrier and you keep half; anything that wipes the score while
   you are out there, a cone or a patrol car with you, pays nothing at all. */
// cars with a folding roof: drawn with it down unless it has been put up
const RC_FOLDING = new Set(['is350c']);
const RC_FLAME_MAP = new Set(['r34', 'supra', 'typer', 'huracan', 'amggtr', 'stang']);
const RC_MODS = [
  { id: 'power', name: 'Engine', note: 'ecu, manifold, cams', cost: [2500, 7000, 16000],
    /* Top gear goes out with it. Every car's top is geared so the redline lands
       just past its standard top speed, so power on its own only got it to the
       limiter sooner: three stages of engine and the same box was thirteen
       more km/h. It is also what anyone would actually do. */
    fit(c, s) {
      c.tq *= 1 + 0.09 * s; c.kw *= 1 + 0.09 * s;
      c.gears[c.gears.length - 1] /= 1 + 0.05 * s;
    } },
  { id: 'turbo', name: 'Turbo', note: 'more pressure, and it arrives sooner', cost: [3500, 9000, 20000],
    only: c => c.turbo,
    fit(c, s) {
      c.bmax = 1 + 0.11 * s;
      c.spool = (c.spool || 1.5) * (1 + 0.17 * s);
      c.bst = Math.min(0.5, c.bst + 0.03 * s);
    } },
  { id: 'tyres', name: 'Tyres', note: 'grip, in the bends and under the brakes', cost: [2000, 5000, 12000],
    fit(c, s) { c.mu *= 1 + 0.055 * s; } },
  { id: 'box', name: 'Gearbox', note: 'shorter shifts, less time off the throttle', cost: [2200, 5500],
    fit(c, s) { c.shift *= Math.pow(0.7, s); } },
  { id: 'weight', name: 'Weight', note: 'seats, glass and sound deadening, gone', cost: [2000, 5000, 11000],
    fit(c, s) { c.mass = Math.round(c.mass * (1 - 0.035 * s)); } },
  { id: 'aero', name: 'Aero', note: 'downforce, at the cost of a little drag', cost: [2200, 5500, 13000],
    fit(c, s) { c.aero += 0.07 * s; c.cda *= 1 + 0.022 * s; } },
  { id: 'exhaust', name: 'Exhaust', note: 'it bangs on the overrun, and it spits flame', cost: [1500, 4000],
    fit(c, s) { c.crackle = Math.min(1, c.crackle + 0.24 * s); c.flame = Math.min(1.4, c.flame + 0.45 * s); } },
  /* The last word in exhaust, and only on the cars the scene does it to: a map
     that dumps fuel into hot pipes on every lift and every upshift, so a lift
     at the top of the revs is a second of machine-gun bangs and a flame a
     foot long with a blue heart. Needs the full exhaust first. */
  { id: 'flamemap', name: 'Flame map', note: 'anti-lag bangs on the lift, fire on every upshift', cost: [9000],
    only: c => RC_FLAME_MAP.has(c.id), needs: 'exhaust',
    fit(c, s) { c.flameMap = s; c.crackle = 1; c.flame = Math.min(2.2, c.flame + 0.8 * s); } },
  { id: 'glow', name: 'Underglow', note: 'after dark only, and worth nothing at all', cost: [2500],
    fit(c, s) { c.glow = s; } }
];
// what a body shop will do it in, which is not what the traffic comes in
const RC_COLOURS = ['#d8dde3', '#1f242b', '#c8241d', '#1f6fd0', '#f2c027', '#2f9e63', '#8a2be0', '#ff7a18'];
const RC_COLOUR_COST = 600;
/* And what the tubes come in, which is a different list: underglow is a neon
   colour whether or not the car is. Matching the paint is the first option
   rather than the only one it was. */
const RC_NEON = ['#19e6ff', '#ff2bd6', '#39ff6a', '#3b6bff', '#ff2f2f', '#ff9a1f', '#b13bff', '#f4f7ff'];

let rcBank = 0, rcMods = {};
try { rcBank = Math.max(0, +(localStorage.getItem('raceBank') || 0) || 0); } catch {}
try { rcMods = JSON.parse(localStorage.getItem('raceMods') || '{}'); } catch {}
if (!rcMods || typeof rcMods !== 'object') rcMods = {};
function rcSaveShop() {
  try {
    localStorage.setItem('raceBank', String(Math.round(rcBank)));
    localStorage.setItem('raceMods', JSON.stringify(rcMods));
  } catch {}
}
const rcModsOf = id => rcMods[id] || (rcMods[id] = {});
const rcStageOf = (id, k) => rcClamp(rcModsOf(id)[k.id] | 0, 0, k.cost.length);

/* The car as it now stands. Memoised on what is fitted, because this runs from
   the car chooser, the thumbnails and every reset, and rebuilding eight of them
   to redraw a row of buttons is work for nothing. */
const rcTuneCache = new Map();
function rcTuned(stock) {
  const m = rcModsOf(stock.id);
  const sig = stock.id + ':' + RC_MODS.map(k => rcStageOf(stock.id, k)).join('')
    + ':' + (m.paint || '') + ':' + (m.glowC || '') + ':' + (m.roofDown === false ? 'up' : '');
  let t = rcTuneCache.get(sig);
  if (t) return t;
  t = Object.assign({}, stock, { gears: stock.gears.slice(), sig, stage: {}, glow: 0 });
  for (const k of RC_MODS) {
    const s = !k.only || k.only(stock) ? rcStageOf(stock.id, k) : 0;
    t.stage[k.id] = s;
    if (s) k.fit(t, s);
  }
  t.roll = 0.012 * t.mass * RC_G;                  // a lighter car rolls easier too
  if (m.paint) { t.paint = m.paint; t.trim = rcMix(m.paint, 0, 0.52); }
  t.glowCol = m.glowC || t.paint;
  t.roofDown = m.roofDown !== false && RC_FOLDING.has(stock.id);   // roof down unless put up
  rcTuneCache.set(sig, t);
  return t;
}

/* What is in it, for the card on the screen, and nothing at all for a car
   straight out of the showroom: a line saying a standard car is standard is a
   line, and the card is tight on a short window as it is. */
function rcTuneLine(car) {
  const bits = RC_MODS.filter(k => car.stage && car.stage[k.id])
    .map(k => k.name.toLowerCase() + (k.cost.length > 1 ? ' ' + car.stage[k.id] : ''));
  return bits.length ? 'fitted: ' + bits.join(', ') : '';
}

function rcApplyCar(stock) { RC.stock = stock; RC.car = rcTuned(stock); }

function rcCredit(share) {
  const got = Math.max(0, Math.round(RC.score * share));
  RC.score = 0; RC.mult = 1; RC.multAt = -9;
  if (got > 0) { rcBank += got; rcSaveShop(); rcShopSync(); rcBankSync(); }
  return got;
}
// coming off the motorway because you chose to, rather than because of a lorry
function rcPullOff() {
  if (RC.state === 'run' || RC.state === 'pause') lbRunEnd();
  return RC.state === 'run' && RC.score > 0 ? rcCredit(1) : 0;
}

const rcShopEl = document.getElementById('rcShop');
const rcTabCars = document.getElementById('rcTabCars');
const rcTabShop = document.getElementById('rcTabShop');
const rcBankEl = document.getElementById('rcBankN');
const rcShopCarEl = document.getElementById('rcShopCar');
const rcModsEl = document.getElementById('rcMods');
const rcPaintEl = document.getElementById('rcPaint');
const rcNeonEl = document.getElementById('rcNeon');

// three tabs under the road: the cars, the garage, and the top five
const rcTabTop = document.getElementById('rcTabTop');
function rcTab(t) {
  rcShopEl.hidden = t !== 'shop';
  rcCarsEl.hidden = t !== 'cars';
  document.getElementById('lb').hidden = t !== 'top';
  rcTabCars.setAttribute('aria-selected', String(t === 'cars'));
  rcTabShop.setAttribute('aria-selected', String(t === 'shop'));
  rcTabTop.setAttribute('aria-selected', String(t === 'top'));
  if (t === 'shop') rcShopSync();
  if (t === 'top') lbRender();          // fresh from the database each time it is looked at
}
function rcShopShow(on) { rcTab(on ? 'shop' : 'cars'); }

// the bank is on the tab strip, so it is worth keeping right whichever tab is up
function rcBankSync() { if (rcBankEl) rcBankEl.textContent = rcNum(rcBank); }

function rcShopSync() {
  rcBankSync();
  if (!rcShopEl || rcShopEl.hidden) return;
  const stock = RC.stock, t = RC.car, m = rcModsOf(stock.id);
  rcShopCarEl.textContent = stock.name + ' \u00b7 ' + Math.round(t.kw * 1.341) + ' hp \u00b7 '
    + t.mass + ' kg \u00b7 ' + t.mu.toFixed(2) + 'g \u00b7 ' + (t.shift * 1000).toFixed(0) + ' ms a shift';

  rcModsEl.innerHTML = RC_MODS.filter(k => !k.only || k.only(stock)).map(k => {
    const s = rcStageOf(stock.id, k), max = k.cost.length;
    const pre = k.needs && RC_MODS.find(q => q.id === k.needs);
    const locked = pre && rcStageOf(stock.id, pre) < pre.cost.length;
    const done = s >= max, price = done ? 0 : k.cost[s];
    const label = done ? 'fitted' : locked ? 'full ' + pre.name.toLowerCase() + ' first'
      : rcBank >= price ? 'buy ' + rcNum(price) : rcNum(price) + ' pts';
    return '<span class="rmod"><b>' + k.name
      + ' <i>' + '\u25cf'.repeat(s) + '\u25cb'.repeat(max - s) + '</i></b>'
      + '<em>' + k.note + '</em>'
      + '<button type="button" data-mod="' + k.id + '"'
      + (done || locked || rcBank < price ? ' disabled' : '') + '>' + label + '</button></span>';
  }).join('')
    // a folding roof, on the car that has one: free, and it stays as you left it
    + (RC_FOLDING.has(stock.id) ? '<span class="rmod"><b>Roof</b><em>a folding hard top</em>'
      + '<button type="button" data-roof="1">' + (m.roofDown !== false ? 'put it up' : 'put it down') + '</button></span>' : '');

  // the colour it came in is always there and always free to go back to
  const owned = m.owned || [];
  const has = p => p === stock.paint || owned.indexOf(p) >= 0;
  const now = m.paint || stock.paint;
  rcPaintEl.innerHTML = '<b>Paint</b>'
    + [stock.paint].concat(RC_COLOURS.filter(p => p !== stock.paint)).map(p =>
      '<button type="button" class="sw' + (p === now ? ' on' : '') + '" data-paint="' + p + '"'
      + ' style="background:' + p + '"' + (has(p) || rcBank >= RC_COLOUR_COST ? '' : ' disabled')
      + ' aria-label="' + (has(p) ? 'paint it this' : 'buy this colour, ' + rcNum(RC_COLOUR_COST) + ' points')
      + '"></button>').join('')
    + '<span>' + rcNum(RC_COLOUR_COST) + ' a colour, and then it is yours</span>';

  /* The tubes are their own colour. Matching the paint is the first swatch
     rather than the only thing they can do, and once the kit is in, changing
     it is a matter of pulling a plug. */
  rcNeonEl.hidden = !t.stage.glow;
  if (t.stage.glow) {
    const nowG = m.glowC || stock.paint;
    rcNeonEl.innerHTML = '<b>Underglow</b>'
      + [stock.paint].concat(RC_NEON).map(p =>
        '<button type="button" class="sw' + (p === nowG ? ' on' : '') + '" data-neon="' + p + '"'
        + ' style="background:' + p + '" aria-label="glow this colour"></button>').join('')
      + '<span>free to change once the kit is in</span>';
  }
}

// after anything is bought: the car, its thumbnail and the panel all move on
function rcFitted(stock) {
  rcApplyCar(stock);
  const cv = rcCarsEl.querySelector('button[data-car="' + stock.id + '"] canvas');
  if (cv) rcThumb(cv, RC.car);
  rcReset(true);
  rcShopSync();
}

rcTabCars.addEventListener('click', () => rcShopShow(false));
rcTabShop.addEventListener('click', () => rcShopShow(true));
rcTabTop.addEventListener('click', () => rcTab('top'));
document.getElementById('rcShopX').addEventListener('click', () => { rcShopShow(false); rcTabCars.focus(); });
rcNeonEl.addEventListener('click', e => {
  const b = e.target instanceof Element && e.target.closest('button[data-neon]');
  if (!b) return;
  rcModsOf(RC.stock.id).glowC = b.dataset.neon;
  rcSaveShop(); rcFitted(RC.stock);
});
rcModsEl.addEventListener('click', e => {
  const r = e.target instanceof Element && e.target.closest('button[data-roof]');
  if (r) {
    const m = rcModsOf(RC.stock.id);
    m.roofDown = m.roofDown === false;   // first press puts the roof up
    rcSaveShop(); rcFitted(RC.stock);
    return;
  }
  const b = e.target instanceof Element && e.target.closest('button[data-mod]');
  if (!b) return;
  const k = RC_MODS.find(q => q.id === b.dataset.mod);
  if (!k) return;
  const stock = RC.stock, s = rcStageOf(stock.id, k);
  const pre = k.needs && RC_MODS.find(q => q.id === k.needs);
  if (pre && rcStageOf(stock.id, pre) < pre.cost.length) return;
  if (s >= k.cost.length || rcBank < k.cost[s]) return;
  rcBank -= k.cost[s];
  rcModsOf(stock.id)[k.id] = s + 1;
  rcSaveShop(); rcFitted(stock);
});
rcPaintEl.addEventListener('click', e => {
  const b = e.target instanceof Element && e.target.closest('button[data-paint]');
  if (!b) return;
  const stock = RC.stock, m = rcModsOf(stock.id), p = b.dataset.paint;
  const owned = m.owned || (m.owned = []);
  if (p !== stock.paint && owned.indexOf(p) < 0) {
    if (rcBank < RC_COLOUR_COST) return;
    rcBank -= RC_COLOUR_COST; owned.push(p);
  }
  m.paint = p;
  rcSaveShop(); rcFitted(stock);
});


/* Difficulty, as the two things that actually make a motorway hard: how much
   of it is occupied, and how well the people on it are driving. Quiet is an
   empty road at night, rush hour is a road where somebody changes lane into a
   gap that is not there every few seconds. `gap` scales every distance the
   traffic insists on before it pulls across, `wander` is how often a car moves
   for no reason, `spook` is phantom braking, the brake lights that ripple back
   through a queue for nothing at all. */
const RC_LEVELS = {
  quiet: { name: 'Quiet road', cars: 10, gap: 1.3, wander: 0.02, spook: 0, stroppy: 0.08, cone: 0.7 },
  busy:  { name: 'Busy', cars: 18, gap: 1.0, wander: 0.05, spook: 0.012, stroppy: 0.16, cone: 1 },
  rush:  { name: 'Rush hour', cars: 30, gap: 0.76, wander: 0.13, spook: 0.045, stroppy: 0.28, cone: 1.5 }
};

const RC = {
  on: false, state: 'ready', stock: RC_CARS[0], car: rcTuned(RC_CARS[0]), mode: 'auto',
  z: 0, x: 0, v: 0, yaw: 0, gear: 0, shiftFor: 0, steer: 0, camX: 0, spin: 0, boost: 0, blip: 0,
  cars: [], cones: [], t: 0, top: 0, hits: 0, shake: 0, msg: '',
  keys: Object.create(null), raf: 0, last: 0, spawnZ: 0, coneZ: 0, flash: 0,
  score: 0, mult: 1, multAt: -9, slowFor: 0, draft: 0, pops: [],
  heat: 0, cop: null, lurk: null, heli: null, chaseFor: 0, awayFor: 0, nearFor: 0,
  lamp: 0, flashT: 9, lampAt: null, msgUntil: 0, level: 'busy', laidOut: {},
  flame: 0, flameK: 1, flameT0: 0, lastThrottle: 0
};
try { RC.level = localStorage.getItem('raceLevel') || 'busy'; } catch {}
if (!RC_LEVELS[RC.level]) RC.level = 'busy';
const rcLevel = () => RC_LEVELS[RC.level];

const rcKm = m => (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';

/* A rolling start, in the second lane from the right at a lawful speed, the
   way you would actually join a motorway. Starting from rest in a live lane
   meant the first thing that happened to a new driver was being rear ended by
   traffic doing 120, which is accurate and no fun at all. */
rcLoadBest();

function rcReset(keepCar) {
  // whatever was on the board when you chose to stop is yours
  const banked = rcPullOff();
  const lanes = rcLanes(0);
  RC.state = 'ready';
  RC.z = 0; RC.v = 100 / 3.6; RC.yaw = 0; RC.gear = 0; RC.shiftFor = 0; RC.steer = 0; RC.lat = 0;
  RC.spin = 0; RC.boost = 0; RC.blip = 0; RC.onBoost = 0; RC.bovAt = -9; RC.thr = 0; RC.erpm = null; RC.gearHold = 0;
  RC.score = 0; RC.mult = 1; RC.multAt = -9; RC.slowFor = 0; RC.draft = 0; RC.pops = [];
  RC.heat = 0; RC.cop = null; RC.lurk = null; RC.heli = null; RC.chaseFor = 0; RC.awayFor = 0; RC.nearFor = 0;
  RC.runPeak = 0; RC.pbBefore = rcBestScore; RC.runLevel = RC.level;
  RC.x = rcLaneX(Math.floor(lanes) - 2); RC.camX = RC.x; RC.camYaw = 0;
  RC.cars = []; RC.cones = []; RC.laidOut = {}; RC.t = 0; RC.top = 0; RC.hits = 0; RC.shake = 0;
  RC.spawnZ = 0; RC.coneZ = 0; RC.flash = 0;
  RC.lamp = 0; RC.flashT = 9; RC.lampAt = null; RC.keys.flash = 0; RC.msgUntil = 0;
  RC.flame = 0; RC.flameK = 1; RC.flameT0 = 0; RC.tyreT = RC_TYRE_START; RC.lastThrottle = 0; RC.antilag = 0; RC.alNext = 0;
  RC.msg = (banked ? 'banked ' + rcNum(banked) + '. ' : '')
    + (rcTouchUI ? 'tap drive to start' : 'press enter, or any arrow, to start');
  if (!keepCar) rcApplyCar(RC_CARS[0]);
  // the gear it would be in at that speed, so manual does not open on the limiter
  RC.gear = RC.car.gears.length - 1;
  for (let g = 0; g < RC.car.gears.length; g++) {
    if (rcRpmOf(RC.v, rcRatio(RC.car, g)) < RC.car.redline * 0.85) { RC.gear = g; break; }
  }
  rcSeedTraffic();
  rcHudText();
}

// a road that is already busy when you join it, rather than one that fills in
// around you over the first ten seconds
function rcSeedTraffic() {
  for (let z = 90; z < 900; z += 40 + Math.random() * 90) rcSpawn(z);
  RC.spawnZ = 900;
}

function rcPickModel() {
  const total = RC_TRAFFIC.reduce((s, m) => s + m.w, 0);
  let r = Math.random() * total;
  for (const m of RC_TRAFFIC) { r -= m.w; if (r <= 0) return m; }
  return RC_TRAFFIC[0];
}

/* Lorries keep right and the left lane runs fastest, as it does on a road
   where everyone drives on the right. It also means overtaking has somewhere
   to happen: without the gradient every lane moved at the same speed and the
   traffic never interacted with itself. */
function rcSpawn(z) {
  const lanes = Math.floor(rcLanes(z));
  const m = rcPickModel();
  const heavy = rcHeavy(m.shape);
  let lane = heavy
    ? lanes - 1 - (Math.random() < 0.25 ? 1 : 0)
    : Math.floor(Math.random() * lanes);
  lane = rcClamp(lane, 0, lanes - 1);
  const fast = 1 - lane / Math.max(1, lanes - 1);       // 1 in the left lane
  // what this driver reckons the limit is worth, and what the vehicle allows
  const pace = rcLerp(0.70, 1.12, rcClamp(fast * 0.78 + Math.random() * 0.34 - 0.06, 0, 1));
  // bikes and the modified cars push on: they sit well over whatever the rest are doing
  const keen = m.shape === 'bike' ? 1.22 : m.shape === 'tuner' ? 1.30 : 1;
  const v0 = Math.min(RC_LIMIT * pace * keen, m.cap) / 3.6;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const t = {
    z, lane, target: lane, v: v0 * (0.92 + Math.random() * 0.08), v0,
    shape: m.shape, paint: pick(m.shape === 'bike' ? RC_BIKE_PAINT : m.shape === 'tuner' ? RC_TUNER_PAINT : RC_PAINT),
    brake: 0, wait: Math.random() * 3,
    mood: rcMood(m.shape), flashes: 0, check: 0
  };
  if (m.shape === 'tuner') {
    t.tuner = pick(RC_TUNERS);
    t.stage = { aero: 1 + Math.floor(Math.random() * 3), weight: Math.floor(Math.random() * 4) };
  }
  if (m.shape === 'bike') { t.weave = Math.random() * 6.3; t.weaveRate = 1.2 + Math.random() * 1.6; t.rider = pick(['#15171b', '#2a2f37', '#5b1f1f', '#1f2f5b']); }
  RC.cars.push(t);
}

/* What the car in front does about being flashed. Most people move over if
   there is room, a good few carry on as though nothing happened, and a few
   take it badly. Lorries are mostly the middle case: a driver who would move
   over usually cannot, at least not quickly. */
function rcMood(shape) {
  const r = Math.random(), stroppy = rcLevel().stroppy;
  if (rcHeavy(shape)) return r < 0.3 ? 'polite' : 'deaf';
  if (shape === 'bike') return 'polite';
  if (shape === 'tuner') return r < 0.25 ? 'polite' : 'stroppy';
  return r < 0.52 ? 'polite' : r < 1 - stroppy ? 'deaf' : 'stroppy';
}

function rcTrafficStep(dt) {
  const D = rcLevel();
  const ahead = RC.z + 780, behind = RC.z - 120;
  // the player is an obstacle to them as much as they are to the player
  const me = { z: RC.z, lane: RC.x / RC_LANE - 0.5, v: RC.v, player: true };
  const all = RC.cars.concat(me);

  for (const c of RC.cars) {
    if (c.parked) continue;                         // on the shoulder, waiting
    const lanes = rcLanes(c.z);
    let [lead] = rcNeighbours(all, c.z, c.lane, c);
    /* A patrol car on a chase follows you whichever lane it is in, unless
       something is between the two of you. It used to follow only what was in
       its own lane, so a car pulling out of the hard shoulder after you was in
       no lane of yours while it crossed, never braked for you, and was past you
       by the time it settled: stop, and it drove straight through and away. */
    const chasing = c.cop && c === RC.cop;
    if (chasing && me.z > c.z && (!lead || me.z < lead.z)) lead = me;
    const onYou = chasing && lead === me;
    /* Sitting on your bumper rather than in it. Two and a half metres more than
       a car following traffic leaves, because from closer than that a car that
       cannot stop dead is already touching you. */
    const gap = lead ? lead.z - c.z - RC_SHAPES[c.shape].len - (onYou ? 2.5 : 0) : 1e4;
    /* The following model plans its arrival at the speed of the car ahead using
       a comfortable 2.2 m/s^2 of braking, so from a hundred metres back it
       starts easing off and takes the best part of a minute to close. A patrol
       car on a chase closes hard while it is a long way back, so there its
       closing speed counts for about a third as much in that plan; within
       twenty metres it counts in full, so it settles onto your bumper rather
       than arriving on it. */
    const far = onYou ? rcClamp((gap - 20) / 40, 0, 1) : 0;
    let a = rcIdm(c.v, c.v0, gap, lead ? (c.v - lead.v) * (1 - 0.65 * far) : 0, c.cop && lead && lead.player ? 0.18 : 1);
    /* And it never runs into you. The following model only answers the gap, so
       when you stamp on the brakes in front of it, it reacted too late and hit
       you. If it is closing on you, it brakes at least as hard as stopping
       within the gap it has left takes. */
    if (onYou) {
      const closing = c.v - lead.v;
      const need = closing > 0 ? (closing * closing) / (2 * Math.max(0.5, gap)) : 0;
      // only once it matters: a long way back the figure is tiny, and taking
      // it every time kept a faster patrol car from ever gaining on you
      if (need > 3) a = Math.min(a, -need);
    }

    // lane changes: only while settled in a lane, and never into a gap that
    // would make the car behind brake hard
    c.wait -= dt;
    if (c.cop) {
      /* They go where you are, and they take your lane as soon as they are
         settled, but only from clearly behind you. Moving across from beside
         you, or from a car's length back, put a patrol car into the side or the
         back of a car that had just stopped. */
      if (Math.abs(c.lane - c.target) < 0.04 && RC.z - c.z > 12)
        c.target = rcClamp(Math.round(RC.x / RC_LANE - 0.5), 0, Math.round(lanes - 1));
    } else if (Math.abs(c.lane - c.target) < 0.02 && c.wait <= 0) {
      c.lane = c.target;
      const edge = lanes - 1;
      const shut = rcWorksAt(c.z + 60);
      if (shut && Math.round(c.lane) === shut.lane) {
        // out of the lane that is closing, towards the middle of the road
        c.target = rcClamp(shut.lane + (shut.lane === 0 ? 1 : -1), 0, Math.round(edge));
        c.wait = 2;
      } else if (c.lane > edge - 0.1) {             // the lane is running out
        c.target = Math.max(0, Math.round(edge) - (c.lane > edge ? 1 : 0));
        c.wait = 1.5;
      } else if (a < 0.25) {                        // held up: look for a way past
        for (const d of [-1, 1]) {
          const t = c.lane + d;
          if (t < 0 || t > edge - 0.1) continue;
          if (shut && Math.round(t) === shut.lane) continue;
          const [l2, b2] = rcNeighbours(all, c.z, t, c);
          const gA = l2 ? l2.z - c.z : 1e4, gB = b2 ? c.z - b2.z : 1e4;
          const squeeze = c.shape === 'bike' ? 0.45 : c.shape === 'tuner' ? 0.7 : 1;   // they take gaps nobody else would
          if (gA < (45 + c.v * 0.9) * D.gap * squeeze
              || gB < (22 + (b2 ? Math.max(0, b2.v - c.v) * 2.4 : 0)) * D.gap * squeeze) continue;
          const a2 = rcIdm(c.v, c.v0, gA - RC_SHAPES[c.shape].len, l2 ? c.v - l2.v : 0);
          if (a2 > a + 0.28) { c.target = t; c.wait = 3 + Math.random() * 4; break; }
        }
      } else if (Math.random() < dt * D.wander * (c.shape === 'bike' ? 7 : c.shape === 'tuner' ? 3 : 1)) {
        // somebody moving for no reason anyone else can see
        const to = Math.round(c.lane) + (Math.random() < 0.5 ? -1 : 1);
        if (to >= 0 && to <= lanes - 1.1) { c.target = to; c.wait = c.shape === 'bike' ? 0.6 + Math.random() * 1.2 : 2 + Math.random() * 3; }
      } else if (c.lane > 0 && Math.random() < dt * 0.10) {
        // and back over once past, rather than sitting in the fast lane
        const [l2, b2] = rcNeighbours(all, c.z, c.lane + 1, c);
        if (c.lane + 1 <= edge - 0.1 &&
            (!l2 || l2.z - c.z > 70) && (!b2 || c.z - b2.z > 40)) {
          c.target = c.lane + 1; c.wait = 5 + Math.random() * 5;
        }
      }
    }
    if (c.lane !== c.target) {
      const step = (c.cop ? 1.9 : c.shape === 'bike' ? 2.4 : c.shape === 'tuner' ? 1.6 : 1.1) * dt;        // about a second a lane
      c.lane += rcClamp(c.target - c.lane, -step, step);
    }

    /* Phantom braking, and the reply to a flash: both are a car deciding to
       slow down hard for reasons of its own, and both are what makes the
       traffic behind concertina. */
    if (!c.cop && c.check <= 0 && Math.random() < dt * D.spook) c.check = 0.4 + Math.random() * 0.4;
    if (c.check > 0) { c.check -= dt; a = -5.5; }
    // a patrol car on a shout drives harder than the traffic it is cutting through
    if (c.cop && a > 0) a *= RC_COP_PUNCH;
    // a patrol car on you can out-brake the car it is following, or a stab of
    // the brakes in front of it at speed becomes it driving into you
    a = rcClamp(a, onYou ? -14 : -6, c.cop ? RC_A * RC_COP_PUNCH : RC_A);
    c.brake = a < -0.6 || c.check > 0 ? 1 : Math.max(0, c.brake - dt * 3);
    /* Traffic never quite stops, which keeps a queue moving. A patrol car that
       has you does stop: with the same floor it could not halt behind a car
       that had pulled up, and crept into it instead. */
    c.v = Math.max(onYou ? 0 : 3, c.v + a * dt);
    c.z += c.v * dt;
    if (c.weave !== undefined) c.weave += dt * c.weaveRate;   // a bike never quite holds a line
  }

  RC.cars = RC.cars.filter(c => c.cop
    ? (c.z > RC.z - 900 && c.z < RC.z + 900)      // far enough out to count as lost
    : (c.z > behind && c.z < ahead + 260));

  // keep the road populated, and busier the further you get
  const want = D.cars + Math.min(D.cars, RC.z / 2600);
  while (RC.spawnZ < ahead) {
    RC.spawnZ += (24 + Math.random() * 110) * (18 / D.cars);
    if (RC.cars.length < want) rcSpawn(RC.spawnZ);
  }

  /* Cones: along the taper where a lane is being dropped, which is the edge
     of the road anyway, and around a closure, which is laid out once when its
     block comes into range rather than a few at a time. */
  while (RC.coneZ < ahead) {
    RC.coneZ += 40;
    const z = RC.coneZ;
    if (rcLanes(z + 6) - rcLanes(z - 6) < -0.02)
      for (let k = 0; k < 3; k++)
        RC.cones.push({ z: z + k * 13, x: rcWidth(z + k * 13) + 0.35 });
  }
  for (let b = Math.floor(RC.z / RC_WORKS); b <= Math.floor(ahead / RC_WORKS); b++) {
    if (RC.laidOut[b]) continue;
    RC.laidOut[b] = 1;
    const wz = rcWorks(b);
    if (!wz || Math.random() > D.cone * 0.8) continue;
    /* A closure is cones on the boundary the traffic must not cross: for the
       outside lane that is its inner white line, for lane one it is the line
       between one and two. The taper walks from the edge of the road across
       to that boundary, which is the diagonal you see coming. */
    const edgeX = wz.lane === 0 ? 0 : rcWidth(wz.from);
    const bound = wz.lane === 0 ? RC_LANE : wz.lane * RC_LANE;
    RC.cones.push({ z: wz.from - 116, x: edgeX + (wz.lane === 0 ? 0.6 : -0.6), board: true });
    for (let k = 0; k <= 9; k++)                     // the taper across the lane
      RC.cones.push({ z: wz.from - 95 + k * 10, x: rcLerp(edgeX, bound, k / 9) });
    for (let z = wz.from; z < wz.to; z += 14)        // and along the closure itself
      RC.cones.push({ z, x: bound });
  }
  RC.cones = RC.cones.filter(c => c.z > behind);
}

/* ---- the car you are driving ----

   RC_DRIFT is what full lock asks for: how fast the car crosses the road, in
   metres a second, for a car with one g of grip. It is a drift rate rather
   than a steering angle, so the heading it needs falls with speed the way a
   real steering wheel's useful travel does. Just under two metres a second
   puts a lane change at a couple of seconds and a couple of degrees of
   heading, which is what one is.

   RC_SETTLE turns a car's damp figure into how quickly the heading takes up
   and lets go, in reciprocal seconds. The offset is there so the heavy cars
   still settle inside a second: at bare damp the Land Cruiser took most of a
   second to straighten and felt broken rather than heavy. */
const RC_DRIFT = 1.9;
const RC_SETTLE = (damp) => 0.9 + 0.7 * damp;
const RC_HMAX = 0.42;        // heading ceiling, for the crawl out of a crash
const RC_BANK = 0.5;         // how much of a bend the road and the car take up

/* How much of a car's rated grip the conditions leave it, as a multiplier.
   Everything that changes grip goes through here, so traction, braking,
   cornering and the tyre squeal all agree about what the road is like: a wet
   surface, tyres that are cold or overheated. It is 1 until something says
   otherwise. The rated figure the car picker quotes is deliberately not this:
   that is the car, and this is the car on the road it is on now. */
const RC_GRIP = [];                     // factors, each a () => number, multiplied together
function rcGripNow() {
  let k = 1;
  for (const f of RC_GRIP) k *= f();
  return k;
}

/* Tyres have a temperature. Road tyres work from about 40 degrees up, so an
   ordinary drive keeps them in their window and never notices: what costs grip
   is overheating them. They warm a little from rolling, a lot from braking and
   from cornering hard, and the air cools them faster the faster you go, so
   they settle where the driving puts them over about half a minute. Brake
   hard and often, or lean on them through the bends, and past about 95
   degrees the surface goes greasy and they slide until they have cooled.
   A run starts with them warm from the drive out, not stone cold. */
const RC_TYRE_AIR = 25, RC_TYRE_START = 45;
function rcTyreStep(dt, braking) {
  const T = RC.tyreT == null ? RC_TYRE_START : RC.tyreT;
  const pace = RC.v / 30;                         // per 30 m/s, about 110 km/h
  const lat = RC.lat || 0;
  const heat = (0.4 + 4 * lat * lat + 6 * (braking ? 1 : 0)) * pace;
  const cool = (T - RC_TYRE_AIR) * (0.015 + RC.v * 0.0006);
  RC.tyreT = rcClamp(T + (heat - cool) * dt, RC_TYRE_AIR, 160);
}
function rcTyreGrip() {
  const T = RC.tyreT == null ? RC_TYRE_START : RC.tyreT;
  if (T < 40) return 0.9 + 0.1 * rcSmooth(rcClamp((T - RC_TYRE_AIR) / 15, 0, 1));
  if (T <= 95) return 1;
  return Math.max(0.8, 1 - 0.006 * (T - 95));    // a fifth of the grip gone at most
}
RC_GRIP.push(rcTyreGrip);

function rcDrive(dt) {
  const car = RC.car;
  const mu = car.mu * rcGripNow();      // the grip on offer right now
  RC.gear = rcClamp(RC.gear | 0, 0, car.gears.length - 1);
  const throttle = RC.keys.up ? 1 : (rcTouchUI && RC.state === 'run' ? 1 : 0);
  const braking = RC.keys.down ? 1 : 0;

  // gears
  if (RC.shiftFor > 0) RC.shiftFor -= dt;
  RC.gearHold = Math.max(0, (RC.gearHold || 0) - dt);
  if (RC.mode === 'auto' && RC.shiftFor <= 0) {
    const g = rcAutoGear(car, RC.gear, RC.v, throttle);
    if (g !== RC.gear) {
      // an upshift under power is what lights the exhaust; rolling down
      // through the box on the overrun does not
      if (g > RC.gear && throttle) rcShiftPop(car);
      if (g < RC.gear) RC.blip = 0.20;      // the revs matched on the way down
      RC.gear = g; RC.shiftFor = car.shift; RC.gearHold = 1.0;
    }
  }
  /* And the odd bang on a lift, but only after the car has been worked, high
     in the revs, and not every time: it was firing on every lift before,
     which is a car with something wrong with it. */
  RC.onFor = throttle ? (RC.onFor || 0) + dt : RC.onFor;
  if (RC.lastThrottle && !throttle) {
    const rpm = rcRpmOf(RC.v, rcRatio(car, RC.gear));
    const worked = RC.onFor > 0.35 && rpm > car.redline * (0.60 - car.flame * 0.14);
    if (worked && Math.random() < Math.min(0.96, car.crackle * 0.9 + car.flame * 0.7))
      rcFire(car.crackle * 0.7 + car.flame * 0.45);
    // anti-lag: a second of bangs after a lift from high in the revs
    if (car.flameMap && rpm > car.redline * 0.55) { RC.antilag = RC.t + 1.1; RC.alNext = RC.t; }
    RC.onFor = 0;
  }
  // on the game clock, not this step's dt: this runs several times a frame
  if (RC.antilag > RC.t) {
    if (throttle) RC.antilag = 0;
    else if (RC.t >= RC.alNext) { rcFire(0.9 + Math.random() * 0.6); RC.alNext = RC.t + 0.07 + Math.random() * 0.12; }
  }
  RC.lastThrottle = throttle;
  RC.blip = Math.max(0, RC.blip - dt);
  /* The pedal travels rather than teleporting: about a tenth of a second down
     and a little less up. The sound reads it, so a tap is a swell and a fall
     rather than a switch thrown on and off. */
  RC.thr = (RC.thr || 0) + rcClamp(throttle - (RC.thr || 0), -dt / 0.08, dt / 0.11);
  /* And the engine has a flywheel. Its speed follows the wheels through the
     clutch, but across a gear change it has to fall (or, on a downshift, be
     blipped up) at the rate a real crank can: snapping it to the new gear's
     revs in thirty milliseconds was the chirp on every change. */
  {
    const want = rcRpmOf(RC.v, rcRatio(car, RC.gear));
    if (RC.erpm == null) RC.erpm = want;
    if (RC.shiftFor > 0) {
      // how fast the crank can move depends on the engine and on the box
      const bx = RC_BOX[car.gbox] || RC_BOX.man, up = car.revUp || 8000;
      const rate = (want > RC.erpm ? (RC.blip > 0 ? up : 0.4 * up) : bx.dn || car.revDn || 6000) * dt;
      RC.erpm += rcClamp(want - RC.erpm, -rate, rate);
    } else RC.erpm += (want - RC.erpm) * Math.min(1, dt * 40);
    RC.erpm = Math.max(RC.erpm, car.idle || 850);
  }
  rcTurbo(car, dt, throttle, rcRpmOf(RC.v, rcRatio(car, RC.gear)));

  /* Downforce, and everything that leans on it. One number, used three times:
     what the tyres can put down, what they can stop with, and how hard the car
     can be turned. It is why the Huracan is still stable at 280 and the Land
     Cruiser, whose figure is negative, is not. */
  const load = car.mass * RC_G + car.aero * RC.v * RC.v;
  const cutting = RC.shiftFor > 0;
  let F = cutting ? 0 : rcWheelForce(car, RC.gear, RC.v, RC.thr);
  F = Math.min(F, mu * car.drive * load);
  /* Slipstream. Anything ahead of you in the same line is dragging a hole in
     the air behind it, and a lorry is dragging a very big one: tuck in and the
     car runs faster than it has any right to, which is why everyone on a
     traffic server does it. It builds as you close up and is gone by about
     sixty metres back. */
  RC.draft = 0;
  for (const c of RC.cars) {
    const dz = c.z - RC.z;
    if (dz < 3 || dz > 62) continue;
    const sh = RC_SHAPES[c.shape];
    if (Math.abs(rcLaneX(c.lane) - RC.x) > (sh.w + RC_HERO[car.id].w) / 2 * 0.95) continue;
    const size = rcClamp(sh.w * sh.h / (1.80 * 1.46), 0.7, 2.4);
    RC.draft = Math.max(RC.draft, rcClamp(1 - (dz - 3) / 56, 0, 1) * 0.26 * size);
  }
  const drag = RC_AIR * car.cda * (1 - RC.draft) * RC.v * RC.v;
  const width = rcWidth(RC.z);
  const off = RC.x < 0.25 || RC.x > width - 0.25;      // a wheel on the shoulder
  const roll = car.roll * (off ? 7 : 1);
  const brakeF = braking * 0.95 * mu * load;
  RC.v = Math.max(0, RC.v + (F - drag - roll - brakeF) / car.mass * dt);
  RC.top = Math.max(RC.top, RC.v);

  /* Steering as a bicycle model rather than sliding the car sideways: the
     wheels set a yaw rate, and the road turning underneath sets another. What
     the driver is actually doing on a bend is cancelling the second with the
     first, which is why a fast bend needs holding rather than a flick. */
  const want = (RC.keys.right ? 1 : 0) - (RC.keys.left ? 1 : 0) + rcDragSteer;
  const rate = dt * 5.5 * car.agile;
  RC.steer += rcClamp(want - RC.steer, -rate, rate);
  const v = Math.max(4, RC.v);
  const grip = mu * (load / car.mass);                     // lateral m/s^2 on offer
  const dMax = Math.min(0.55, grip * RC_WHEELBASE / (v * v));
  /* What the stick asks for is a line, not a wheel angle. It used to ask for
     the most the tyres could take, with the settling the only thing holding
     the car back from it, which left a held input worth over a g at 115 and
     thirteen degrees of heading. That crosses a lane in nine tenths of a
     second and reaches the barrier in under two. Nobody steers a motorway
     like that.

     Full lock now asks for a drift across the road, and the wheels turn by
     however much it takes to hold that line against whatever the road is
     doing underneath. Grip still sets how much drift is on offer, so the
     Huracan and the Land Cruiser are still different cars, and the tyre limit
     is still the ceiling the wheel angle is clamped to.

     Half of what the bend is doing is taken up for you, because a motorway
     bend is banked and the car is set up to track; the other half is still
     the driver's, which is why a fast bend has to be held. */
  const hMax = Math.min(RC_HMAX, RC_DRIFT * (grip / RC_G) / v);
  const psi = rcClamp(RC.steer, -1, 1) * hMax * (off ? 0.55 : 1);
  const curve = rcCurve(RC.z);
  const delta = rcClamp((psi - RC.yaw) * RC_SETTLE(car.damp) / v * RC_WHEELBASE
    + curve * RC_WHEELBASE * RC_BANK, -dMax, dMax);
  RC.yaw += (v / RC_WHEELBASE * delta - RC.v * curve) * dt;
  // cornering load in g, eased, for the body to lean on
  RC.lat = (RC.lat || 0) + (RC.v * v / RC_WHEELBASE * delta / 9.81 - (RC.lat || 0)) * Math.min(1, dt * 5);
  // how near the tyres are to letting go, sideways and under the brakes, for the squeal
  RC.slip = Math.abs(RC.lat) / Math.max(0.1, mu * load / car.mass / RC_G);
  RC.brk = braking && RC.v > 6 ? braking : 0;
  rcTyreStep(dt, braking);
  RC.x += RC.v * RC.yaw * dt;
  RC.z += RC.v * dt;

  if (off) RC.shake = Math.min(1, RC.shake + dt * 2.4);
  else RC.shake = Math.max(0, RC.shake - dt * 3);

  // the barrier: a shoulder to catch a mistake, and a wall past it
  if (RC.x < -1.3 || RC.x > width + 1.3) return rcCrash('into the barrier');

  // traffic
  const mine = RC_HERO[car.id];
  for (const c of RC.cars) {
    const s = RC_SHAPES[c.shape];
    if (Math.abs(c.z - RC.z) > (s.len + mine.len) / 2) continue;
    if (Math.abs(rcLaneX(c.lane) - RC.x) < (s.w + mine.w) / 2 * 0.88)
      return rcCrash(c.parked ? 'into a parked patrol car'
        : c.cop ? 'into the back of a patrol car'
        : c.shape === 'bus' ? 'into the back of a bus' : rcHeavy(c.shape) ? 'into the back of a lorry'
        : c.shape === 'bike' ? 'into a motorbike' : 'into traffic');
  }
  rcScore(dt);
  rcCopStep(dt);
  rcHeliStep(dt);

  // cones scatter, they do not end a run
  for (const k of RC.cones) {
    if (k.hit || Math.abs(k.z - RC.z) > 3) continue;
    if (Math.abs(k.x - RC.x) < mine.w / 2 + 0.3) {
      k.hit = true; RC.hits++; RC.v *= 0.86; RC.flash = 0.5;
      // anything that counts as damage costs you the run, as on the servers
      if (RC.score > 0) rcSay('a cone, and the ' + rcNum(RC.score) + ' you had');
      else rcSay('cone');
      RC.score = 0; RC.mult = 1;
    }
  }
}

/* Flashing the car in front. Three things can come back: they pull over, they
   ignore you, or they stand on the brakes to make a point. Which one it is was
   settled when that car was spawned rather than rolled here, so the same car
   answers the same way twice and leaning on the button does not reroll the
   dice. What repeated flashing does do is talk some of the deaf ones into
   being stroppy, which is also what happens on a real motorway. */
/* ---- the police ----
   Drive at a hundred and fifty for long enough and somebody notices. Heat is
   how much attention you are drawing: it climbs with the speed over that and
   falls off when you are behaving. Past a point a car joins, either out of the
   traffic behind you or off the hard shoulder in front, and then it is a
   question of whether you can get far enough ahead for long enough.

   The other way to meet one is a speed trap: a patrol car parked on the hard
   shoulder ahead, lights off. Go past it under the limit and it stays where it
   is. Go past it over the limit and it spots you: the bar lights, the siren
   starts, and it pulls off the shoulder behind you and gives chase. It used to
   be a car pulling out slowly into the road in front of you and then steering
   into whatever lane you were in, which at your speed and its could not be
   avoided, only driven into.

   A patrol car is a traffic car with a flag on it, so it queues, changes lane
   and brakes for lorries like everything else out there. The only difference
   is what it wants: the lane you are in, and your speed plus a bit. */
const RC_COP_AT = 150;        // km/h they take an interest in
const RC_COP_GONE = 420;      // metres of clear air that counts as lost
const RC_COP_HAD = 18;        // and how close they have to sit to have you
const RC_COP_PUNCH = 3.2;     // how much harder than traffic a patrol car accelerates
const RC_COP_EDGE = 7;        // m/s over your speed they will chase at
const RC_COP_TOP = 88;        // m/s, a ceiling above anything in the garage
const RC_COP_HEADWAY = 0.45;  // seconds behind you that still counts as on your tail

function rcCopStep(dt) {
  const kph = RC.v * 3.6;
  RC.heat = rcClamp(RC.heat + dt * (kph > RC_COP_AT ? (kph - RC_COP_AT) / 500 : -0.18), 0, 2.2);

  const cop = RC.cop;
  if (!cop) {
    // one comes along sooner the hotter you are running
    if (RC.heat > 1 && Math.random() < dt * (0.05 + RC.heat * 0.06)) {
      if (Math.random() < 0.45) rcCopLurk(); else rcCopJoin();
    } else if (Math.random() < dt * 0.018) rcCopLurk();   // and now and then, one waiting anyway
    return;
  }
  if (RC.cars.indexOf(cop) < 0) { RC.cop = null; return; }   // dropped off the back of the road

  const dist = Math.abs(cop.z - RC.z);
  /* Your speed and a bit, up to about 290. Once they are on you they sit
     there rather than driving into the back of you: they want you stopped,
     not wrapped round a lorry, and a patrol car that rams is a different
     game. */
  /* Faster the further back it is, so a car that has fallen behind makes the
     ground up rather than trailing you at a fixed gap: up to 25 m/s over your
     speed a long way back, settling to RC_COP_EDGE once it is on you. The
     ceiling is above the top speed of anything in the garage, so a straight
     road is not an escape; traffic, lane changes and tunnels are. */
  cop.v0 = Math.min(RC_COP_TOP, Math.max(RC.v + RC_COP_EDGE + Math.min(25, dist * 0.06), 36));
  RC.chaseFor += dt;

  // with the helicopter on you the car can always be told where you are
  if (dist > RC_COP_GONE && !rcHeliOn()) {
    RC.awayFor += dt;
    if (RC.awayFor > 4) {
      const pts = Math.round((700 + RC.chaseFor * 110) * (1 + RC.mult * 0.04));
      RC.score += pts;
      RC.mult = Math.min(50, RC.mult + 5);
      RC.multAt = RC.t;
      RC.pops.push({ at: RC.t, z: RC.z, lane: RC.x / RC_LANE - 0.5, pts, close: true });
      rcSay('lost them, ' + rcNum(pts));
      rcCopDrop();
    }
  } else RC.awayFor = 0;

  /* Having you is sitting on your tail: within RC_COP_HAD, plus the distance
     you cover in RC_COP_HEADWAY seconds. A fixed 18 m was shorter than the gap
     a patrol car's own following leaves at motorway speed, so above about 150
     it could sit behind you all day and never be close enough to count. */
  if (dist < RC_COP_HAD + RC.v * RC_COP_HEADWAY) {
    RC.nearFor += dt;
    if (RC.nearFor > 5) { RC.score = 0; RC.mult = 1; rcCrash('pulled over'); rcCopDrop(); }
  } else RC.nearFor = Math.max(0, RC.nearFor - dt * 0.6);
}

// out of the traffic behind you, already rolling
function rcCopJoin() {
  const lanes = Math.floor(rcLanes(RC.z));
  const lane = rcClamp(Math.round(RC.x / RC_LANE - 0.5), 0, lanes - 1);
  const cop = {
    z: RC.z - (120 + Math.random() * 90),
    lane, target: lane, v: RC.v * 0.95, v0: RC.v + RC_COP_EDGE,
    shape: 'police', paint: '#eef1f4', brake: 0, wait: 9e9,
    mood: 'deaf', flashes: 0, check: 0, cop: true, behind: true
  };
  RC.cars.push(cop);
  RC.cop = cop; RC.chaseFor = 0; RC.awayFor = 0; RC.nearFor = 0;
  rcSay('police, behind you');
}

/* A speed trap: a patrol car parked on the hard shoulder that you have just
   gone past. It used to wait three to five hundred metres ahead, in plain
   view, which put a police car in front of you. It is behind you now, just out
   of sight of the camera, and the first you know of it is its lights coming up
   behind you, which is how a speed trap works. Go past it under the limit and
   it lets you go: nothing happens and you never knew it was there. */
function rcCopLurk() {
  if (RC.v * 3.6 <= RC_COP_AT) return;
  const z = RC.z - (RC_CAMB + 4 + Math.random() * 6);
  if (rcWorksAt(z) || rcInTunnel(z)) return;     // no shoulder to sit on there
  const lane = (rcWidth(z) + 1.0) / RC_LANE - 0.5;
  const cop = {
    z, lane, target: lane, v: 0, v0: 0,
    shape: 'police', paint: '#eef1f4', brake: 0, wait: 9e9,
    mood: 'deaf', flashes: 0, check: 0, cop: true, parked: true, behind: false
  };
  RC.cars.push(cop);
  rcCopSpot(cop);
}

// it saw you: lights, siren, and off the shoulder into the inside lane
function rcCopSpot(cop) {
  RC.lurk = null;
  cop.parked = false;
  cop.v = 6;
  cop.target = Math.max(0, Math.round(rcLanes(cop.z)) - 1);
  cop.behind = true;
  if (RC.cop) { rcCopDrop(); }                    // one chase at a time
  RC.cop = cop; RC.chaseFor = 0; RC.awayFor = 0; RC.nearFor = 0;
  RC.heat = Math.max(RC.heat, 1);
  rcSay('speed trap, they have seen you');
}

/* ---- air support ----
   Partway into a chase there is a chance of a helicopter. It turns up in
   front, low over the road and coming the other way, banks round as it
   reaches you and then sits up ahead pacing you, light on you, for fifteen
   seconds or so before it peels off over your head. While it is up there the
   car on the ground can always be told where you are, so getting clear does
   not count: you have to hold your lead until it goes. */
/* Metres in front it holds station, and how high. Further out and lower than
   a real one would sit, because the camera looks along the road: at 85 metres
   and 32 up it was above the top of the frame and all you saw was its light. */
const RC_HELI_AHEAD = 170, RC_HELI_ALT = 15;
function rcHeliOn() { return !!RC.heli && RC.heli.phase === 'trail'; }

function rcHeliStep(dt) {
  const hel = RC.heli;
  if (!hel) {
    let clear = true;                             // no tunnel between you and where it comes from
    for (let d = 0; d <= 900; d += 60) if (rcInTunnel(RC.z + d) > 0) { clear = false; break; }
    if (RC.cop && !RC.cop.parked && RC.chaseFor > 4 && clear && Math.random() < dt * 0.045) {
      RC.heli = {
        z: RC.z + 900, x: rcWidth(RC.z) / 2 + 30, alt: 45, v: -38, vx: 0,
        phase: 'in', t: 0, stay: 13 + Math.random() * 6, face: -1
      };
      rcSay('helicopter, up ahead');
    }
    return;
  }
  hel.t += dt;
  // the chase ended under it: nothing left to watch, so it goes
  if (!RC.cop && hel.phase !== 'out') { hel.phase = 'out'; hel.t = 0; }
  // a tunnel breaks the line of sight: it climbs over and does not come back
  if (hel.phase !== 'out' && (rcInTunnel(RC.z) > 0 || rcInTunnel(hel.z) > 0)) {
    hel.phase = 'out'; hel.t = 0; rcSay('lost the helicopter in the tunnel');
  }

  let ax;
  if (hel.phase === 'in') {
    // straight down the road at you, dropping as it comes
    hel.alt += (24 - hel.alt) * Math.min(1, dt * 0.5);
    // start turning while there is still room to come round in front of you
    if (hel.z - RC.z < RC_HELI_AHEAD + 360) { hel.phase = 'trail'; hel.t = 0; rcSay('air support, they can see you'); }
  }
  if (hel.phase !== 'in') {
    /* Station keeping on the gap ahead of you. The closing speed it wants is
       the most it could still shed by the time it gets there at a steady
       eleven metres a second squared, so it comes round in one sweep and
       settles in front without overshooting into the space behind you, where
       you could not see it. A spring did overshoot: the deceleration it asked
       for on arrival was more than a helicopter can pull. */
    const want = hel.phase === 'out' ? -140 : RC_HELI_AHEAD;
    const gap = hel.z - RC.z - want, rel = hel.v - RC.v;
    const vt = -Math.sign(gap) * Math.min(Math.sqrt(2 * 11 * Math.abs(gap)), 0.9 * Math.abs(gap),
      hel.phase === 'out' ? 35 : 1e9);
    hel.v += rcClamp(2.5 * (vt - rel), -14, 14) * dt;
    hel.alt += ((hel.phase === 'out' ? 95 : RC_HELI_ALT) - hel.alt) * Math.min(1, dt * 0.6);
    if (hel.phase === 'trail' && hel.t > hel.stay) { hel.phase = 'out'; hel.t = 0; rcSay('the helicopter peels off'); }
  }
  hel.z += hel.v * dt;
  // across the road: out to the side on the way in, over your lane once on you
  const tx = hel.phase === 'trail' ? RC.x + 5 : rcWidth(hel.z) / 2 + 30;
  ax = rcClamp(1.4 * (tx - hel.x) - 2.2 * hel.vx, -9, 9);
  hel.vx += ax * dt;
  hel.x += hel.vx * dt;
  hel.roll = rcClamp(hel.vx * 0.035, -0.35, 0.35);
  hel.face = hel.v > RC.v * 0.3 ? 1 : -1;          // tail to you once it is going your way
  if (hel.phase === 'out' && hel.z < RC.z - 30) RC.heli = null;
  if (hel.z > RC.z + 1400) RC.heli = null;
}

function rcCopDrop() {
  const i = RC.cars.indexOf(RC.cop);
  if (i >= 0) RC.cars.splice(i, 1);
  RC.cop = null; RC.heat = 0.35; RC.chaseFor = 0; RC.awayFor = 0; RC.nearFor = 0;
}

/* The game the traffic servers actually play. You are not racing anyone: you
   are scored on how you get through the traffic, and the multiplier is what
   turns a tally into a run. A car you were behind ending up behind you is a
   pass; going by inside the width of a lane is a close one, and worth three
   times as much towards the multiplier. The multiplier bleeds away the moment
   you stop passing things, dropping under 80 for three seconds ends the run,
   and touching anything wipes what you had going.

   The distances are the ones the real plugin uses: seven metres for a pass and
   four for a close one, measured between the cars rather than their centres. */
function rcScore(dt) {
  const mine = RC_HERO[RC.car.id];
  for (const c of RC.cars) {
    if (c.z > RC.z) { c.behind = false; continue; }
    if (c.behind) continue;
    c.behind = true;
    if (RC.v <= c.v) continue;                   // they dropped back, you did not go past
    const clear = Math.abs(rcLaneX(c.lane) - RC.x) - (RC_SHAPES[c.shape].w + mine.w) / 2;
    if (clear > 6) continue;                     // two lanes away is a coincidence, not a pass
    const close = clear < 2.2;
    RC.mult = Math.min(50, RC.mult + (close ? 3 : 1));
    RC.multAt = RC.t;
    const pts = Math.round(RC.v * 3.6 * (close ? 0.10 : 0.04) * RC.mult);
    RC.score += pts;
    RC.pops.push({ at: RC.t, z: c.z, lane: c.lane, pts, close });
    if (close) rcWhoosh(rcClamp(RC.v / 70, 0.3, 1.4));
  }
  if (RC.pops.length > 8) RC.pops.splice(0, RC.pops.length - 8);

  // the multiplier goes off the boil as soon as you stop working for it
  if (RC.t - RC.multAt > 0.8) RC.mult = Math.max(1, RC.mult - dt * 0.9);
  if (RC.score > RC.runPeak) RC.runPeak = RC.score;
  if (RC.score > rcBestScore) {
    rcBestScore = RC.score;
    try { localStorage.setItem(rcScoreKey(), String(Math.round(rcBestScore))); } catch {}
  }

  // under the minimum speed for three seconds and the run is over
  RC.slowFor = RC.v * 3.6 < 80 ? RC.slowFor + dt : 0;
  if (RC.slowFor > 3 && RC.score > 0) {
    rcSay('run over at ' + rcNum(RC.score) + ', under 80 for too long');
    RC.score = 0; RC.mult = 1; RC.slowFor = 0;
  }
}

function rcSay(msg) { RC.msg = msg; RC.msgUntil = RC.t + 2.6; rcHudText(); }

function rcFlash() {
  if (RC.state !== 'run') return;
  RC.lamp = 1; RC.flashT = 0;
  const lane = RC.x / RC_LANE - 0.5;
  let t = null;
  for (const c of RC.cars) {
    if (Math.abs(c.lane - lane) > 0.62) continue;
    const dz = c.z - RC.z;
    if (dz > 4 && dz < 95 && (!t || dz < t.z - RC.z)) t = c;
  }
  RC.lampAt = t;
  if (!t) return rcSay('flashed at nobody in particular');
  /* Every press gets an answer, but hammering the button counts about three
     times a second towards annoying them: counting every press turned every
     deaf driver into a brake check within half a second. */
  if (RC.t - (t.flashedAt || -9) > 0.35) { t.flashes++; t.flashedAt = RC.t; }
  const mood = t.mood === 'deaf' && t.flashes >= 3 && Math.random() < 0.4 ? 'stroppy' : t.mood;

  if (mood === 'stroppy') { t.check = 0.9; return rcSay('brake check'); }
  if (mood === 'deaf') return rcSay(t.flashes > 1 ? 'still nothing' : 'no reaction');

  // polite: over to the right if there is room, otherwise the other way
  const lanes = rcLanes(t.z);
  const all = RC.cars.concat({ z: RC.z, lane, v: RC.v });
  for (const d of [1, -1]) {
    const to = Math.round(t.lane) + d;
    if (to < 0 || to > lanes - 1.1) continue;
    const [lead, back] = rcNeighbours(all, t.z, to, t);
    if (lead && lead.z - t.z < 30) continue;
    if (back && t.z - back.z < 26) continue;
    t.target = to; t.wait = 4;
    return rcSay('they pull over');
  }
  return rcSay('they would, but there is nowhere to go');
}

function rcCrash(how) {
  RC.state = 'crash';
  RC.shake = 1;
  lbRunEnd();
  // half of what you were holding survives it; the rest of it does not
  const got = rcCredit(0.5);
  RC.msg = how + ' at ' + Math.round(RC.v * 3.6) + ' km/h'
    + (got ? ', banked ' + rcNum(got) : '');
  RC.msgUntil = Infinity;              // this one stays up until you drive again
  if (RC.z > rcBest) {
    rcBest = RC.z;
    try { localStorage.setItem(rcBestKey(), String(Math.round(rcBest))); } catch {}
  }
  rcHudText();
}

function rcHudText() {
  rcDistEl.textContent = rcKm(RC.z);
  rcBestEl.textContent = rcKm(rcBest);
  rcMsgEl.textContent = RC.state === 'crash'
    ? RC.msg + '. R to drive again'
    : RC.msg || (rcTouchUI ? 'drag to steer' : 'arrows to steer, up for throttle');
}

function rcStep(dt) {
  if (RC.state === 'run') {
    // a fixed substep, so a slow frame cannot tunnel the car through a lorry
    let left = dt;
    while (left > 0 && RC.state === 'run') {
      const h = Math.min(1 / 120, left);
      rcDrive(h); left -= h;
    }
    rcTrafficStep(dt);
    RC.t += dt;
    if (RC.flash > 0) RC.flash = Math.max(0, RC.flash - dt);
    // main beam for as long as it is held, off within a tenth of a second of letting go
    /* A flash is two quick pulses, not a lamp fading out. Holding the key
       holds them on, which is the other thing headlights are for. */
    if (RC.keys.flash) { RC.lamp = 1; RC.flashT = 0; }
    else if (RC.flashT < 0.46) {
      RC.flashT += dt;
      const u = RC.flashT;
      RC.lamp = u < 0.11 ? 1 : u < 0.19 ? 0.12 : u < 0.32 ? 1
        : Math.max(0, 1 - (u - 0.32) / 0.11);
    } else RC.lamp = 0;
    if (RC.flame > 0) { RC.flame = Math.max(0, RC.flame - dt); if (!RC.flame) RC.flameK = 1; }
    /* The state is checked as well as the clock: a crash happens part way
       through this same step, and without it the line saying what you hit was
       wiped by the timer a few lines later, every time. */
    if (RC.state === 'run' && RC.msg && RC.t > RC.msgUntil) { RC.msg = ''; rcHudText(); }
    if ((RC.t * 4 | 0) % 2 === 0) rcHudText();
  } else if (RC.state === 'crash') {
    RC.shake = Math.max(0, RC.shake - dt * 1.4);
    for (const c of RC.cars) c.z += c.v * dt;
  } else {
    rcTrafficStep(dt);        // the road is alive before you pull out
  }
  RC.camX += (RC.x - RC.camX) * Math.min(1, dt * 7);
  /* The camera turns with the car a beat behind it, the way a chase camera on
     a boom does, so a turn shows as the nose swinging into it. It used to
     catch up in about a sixth of a second, which is quicker than the car
     turns, so the car always pointed straight up the screen and slid across
     the road like a crab. Now it takes about half a second. */
  RC.camYaw += (RC.yaw * RC_CAM_YAW - RC.camYaw) * Math.min(1, dt * 2.2);
  rcGhostStep(dt);
  rcAudioUpdate();
}

/* ---- sound ----
   Synthesised rather than sampled: a page that is one file has no business
   carrying half a megabyte of engine recordings, and an engine is a periodic
   noise source anyway. The note is the firing frequency, rpm over sixty times
   half the cylinder count, which is why the V10 sings an octave above the four
   pot at the same revs and why they all rise and fall with the gear you are in.

   On top of that: induction noise that opens with the throttle, a turbo whine
   for the cars that have one, the fuel cut stuttering on the limiter, and
   unburnt fuel going off in the exhaust on an upshift. Nothing starts until
   the game is opened, which is a click, so no browser has to block it. */
/* The engine itself, rather than a tone at its pitch. Two saw waves at the
   firing frequency were the right note and the wrong instrument: they sound
   like a synthesiser, because an engine is not a waveform, it is a train of
   separate explosions going down a pipe.

   So that is what this builds, one sample at a time. The crank turns; as each
   cylinder reaches its firing angle it sends a pressure pulse into the pipe for
   its bank. No two pulses are quite the same size, and each cylinder is a
   touch stronger or weaker than its neighbours, which puts energy below the
   firing note, at the rate of the crank, and is most of the difference
   between an engine and a buzzer. Each pipe is a delay line whose reflection
   comes back inverted off the open end, which is what gives an exhaust its
   hollow resonance, and a long pipe sounds deep where a short one screams.

   The layouts are the real ones: the V10 fires every 72 degrees, the flat six
   and the V6 every 120 across alternate banks, and the Land Cruiser's V8 has a
   crossplane crank, so each bank's pipe gets its pulses unevenly spaced. That
   uneven spacing is the V8 burble; nothing was added to fake it. */
const RC_WORKLET = `
class RcEngine extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 14000, automationRate: 'k-rate' },
      { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 2, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.cfg = null; this.phase = 0; this.idx = 0; this.seed = 22222;
    this.bufs = [new Float32Array(8192), new Float32Array(8192)];
    this.lp = [0, 0]; this.w = 0;
    this.px = 0; this.py = 0; this.t1 = 0; this.t2 = 0; this.rpm = 900;
    // up to eight pulses in flight: [age, width, amplitude, bank, noise]
    this.P = []; for (let i = 0; i < 8; i++) this.P.push([1, 1, 0, 0, 0]);
    this.lastThr = 0; this.loaded = 0; this.liftT = 9; this.budget = 0;
    // intake resonators (biquad band-pass state) and the valvetrain's phase
    this.rz = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; this.vt = 0; this.vopen = 0;
    // the engine orders: the crank's turn (over two revolutions), each order's phase, its level now and its level wanted
    this.th = 0; this.ok = []; this.oph = []; this.oa = new Float32Array(160); this.ot = new Float32Array(160);
    this.env = 1; this.envT = 1; this.sl = 0; this.sl2 = 0; this.ohp = 0; this.ohx = 0;
    this.iz = [0, 0, 0, 0]; this.ienv = 0; this.cutPh = 0;
    if (!RcEngine.SIN) { RcEngine.SIN = new Float32Array(4097); for (let i = 0; i <= 4096; i++) RcEngine.SIN[i] = Math.sin(i / 4096 * Math.PI * 2); }
    this.port.onmessage = e => { this.cfg = e.data; this.idx = 0; this.phase = 0; this.orders(); };
  }
  /* Which orders this engine has, worked out once. An order is a multiple of
     the crank's speed. A four-stroke fires cyl/2 times a revolution, so that
     order and its multiples are the note; whole orders in between come from
     imbalance, and half orders, which repeat only every second revolution,
     come from cylinders or banks that do not fire evenly: the off-beat of a
     crossplane V8, the warble of an odd-fire V10. */
  orders() {
    const g = this.cfg.sig; this.ok = []; this.oph = [];
    if (!g) return;
    const F = this.cfg.fire.length / 2;
    const seen = new Set();
    const add = k => { const key = Math.round(k * 2); if (seen.has(key) || k <= 0) return; seen.add(key); this.ok.push(k); this.oph.push(this.rnd()); };
    for (let h = 1; h <= (g.harms || 18); h++) add(F * h);
    for (let k = 0.5; k <= F * (g.span || 4); k += 0.5) add(k);
    this.oa.fill(0); this.oj = new Float32Array(this.ok.length);
  }
  rnd() {
    let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x; return ((x >>> 0) / 4294967296);
  }
  fire(ev, thr, cut, rpm) {
    const c = this.cfg;
    /* The limiter, which every engine does differently: a hard cut that
       stops and restarts the fuel in a rhythm you can count (the brap of a
       Honda or a V8 on the stop), or a soft one that drops a share of the
       firings and holds the revs smooth. */
    if (cut > 1.5) { this.envT = 0.08; return; }
    if (cut > 0.5) {
      const lim = c.sig && c.sig.limiter;
      let skip;
      if (lim && lim[0] === 'hard') skip = this.cutPh % 1 < 0.5;
      else if (lim && lim[0] === 'soft') skip = this.rnd() < 0.45;
      else skip = this.rnd() < 0.75;
      /* A missed firing silences the note as well as the pulse: before, only
         the pulse went, and the steady orders carried on over the gap, so the
         limiter was a one-decibel flicker instead of a brap. */
      if (skip) { this.envT = c.sig && c.sig.cutFloor != null ? c.sig.cutFloor : lim && lim[0] === 'hard' ? 0.12 : 0.28; return; }
    }
    let amp = (0.26 + 0.74 * thr) * ev[2] * (1 + (this.rnd() - 0.5) * 0.3);
    let width = c.pw / 1000, nz = c.noise * (0.4 + 0.6 * thr);
    const interval = (720 / c.fire.length) / (rpm * 6);
    /* The overrun. It used to be a chance on every firing whenever the
       throttle was shut, which at six thousand in a V10 is five hundred
       chances a second: a constant crackle. Now a lift after real work earns a
       handful at most, spread over the first second, and then it is quiet. */
    const perSec = rpm / 120 * c.fire.length;           // firings a second, to spread them
    const fl = c.flame || 0;
    if (thr < 0.05 && this.budget > 0 && this.liftT < 1.1 + fl * 0.7 && rpm > c.redline * 0.42
        && this.rnd() < (3 + fl * 3.5) / perSec) {
      this.budget--;
      // a bang of its own size, not a fatter firing: the same on a V10 as a four
      amp = 2.9 + fl * 1.7; width = 0.0035 + this.rnd() * 0.002; nz = 1.4;
    } else width = Math.min(width, interval * 0.8);
    // each firing nudges the strength of the note: how even the engine is, and the lope of a big cam at idle
    const g = c.sig;
    if (g) {
      const lope = (g.lope || 0) * Math.max(0, 1 - (rpm - 700) / 2200);
      this.envT = Math.max(0.15, 1 + ((g.rough || 0) + lope) * (this.rnd() * 2 - 1) + (ev[2] - 1) * (g.uneven || 0));
    }
    for (const p of this.P) if (p[0] >= p[1]) {
      p[0] = 0; p[1] = width; p[2] = amp; p[3] = ev[1]; p[4] = nz; return;
    }
  }
  /* Each order's level for this block: its place in the recipe (the firing
     order and its harmonics, the whole orders, the half orders), shaped by the
     resonances of this engine's exhaust and intake, brighter with the throttle
     open, and none of it above what the ear can use. */
  levels(rpm, thr) {
    const g = this.cfg.sig, F = this.cfg.fire.length / 2, f0 = rpm / 60, sr = sampleRate;
    let sum = 0;
    /* How fast the harmonics fall away, and whether that eases as the revs
       climb: a high-revving engine gets brighter towards the top, not duller. */
    const dec = (g.decay || 1) - (g.hot || 0) * (rpm / this.cfg.redline - 0.5);
    const rl = Math.min(1, rpm / this.cfg.redline), jit = g.jit == null ? 0.04 : g.jit;
    for (let i = 0; i < this.ok.length; i++) {
      const k = this.ok[i], f = k * f0;
      let w;
      if (f > Math.min(11000, sr * 0.45)) { this.ot[i] = 0; continue; }
      const h = k / F, hb = k / (F / 2);
      if (Math.abs(h - Math.round(h)) < 1e-6) {
        w = Math.pow(h, -dec) * (Math.round(h) % 2 === 0 ? (g.even == null ? 1 : g.even) : 1);
      } else if (g.bank && Math.abs(hb - Math.round(hb)) < 1e-6 && Math.round(hb) % 2 === 1) {
        /* The bank order: one bank's pulses on their own, at half the firing
           rate. Every vee and flat engine has some of it, because the two
           pipes are never quite the same; it is what separates a V10 from a
           straight five. */
        w = g.bank * Math.pow(hb / 2, -dec);
      } else if (Math.abs(k - Math.round(k)) < 1e-6) w = (g.whole || 0) * Math.pow(k / F, -0.5);
      else w = (g.half || 0) * Math.pow(k / F + 0.25, -0.6);
      // the orders below and between the firing note thin out under load and at high revs
      if (Math.abs(h - Math.round(h)) > 1e-6) w *= 1 - (g.fade == null ? 0.4 : g.fade) * thr * rl;
      // and nothing holds perfectly still: each order wanders a little, slowly
      this.oj[i] = 0.92 * this.oj[i] + 0.08 * (this.rnd() * 2 - 1);
      w *= Math.max(0, 1 + jit * this.oj[i] * 4);
      // off the throttle, the uneven orders come up: the burble on a lift
      if (Math.abs(h - Math.round(h)) > 1e-6) w *= 1 + (g.burble || 0) * (1 - thr);
      // the resonances, as bumps on a log-frequency scale over a floor
      let r = g.floor == null ? 0.25 : g.floor;
      for (const [hz, bw, gain] of g.formants || []) { const o = Math.log2(f / hz) / bw; r += gain * Math.exp(-0.5 * o * o); }
      // a shut throttle takes the top off
      const bright = Math.exp(-Math.max(0, h - 1) * (g.closed || 0.35) * (1 - thr));
      // and nothing much below about forty hertz reaches anyone
      const lo = f < 40 ? f / 40 : 1;
      w *= r * bright * lo;
      this.ot[i] = w; sum += w * w;
    }
    // the same loudness from every recipe, rising with revs and with load
    const norm = sum > 0 ? 1 / Math.sqrt(sum) : 0;
    const ov = g.overrun == null ? 0.28 : g.overrun;
    const load = (ov + (1 - ov) * thr) * (0.45 + 0.55 * Math.min(1, rpm / this.cfg.redline));
    for (let i = 0; i < this.ok.length; i++) this.ot[i] *= norm * load * (g.level == null ? 0.3 : g.level);
  }
  process(inputs, outputs, params) {
    const out = outputs[0][0];
    const c = this.cfg;
    if (!c) { out.fill(0); return true; }
    let target = params.rpm[0]; const thr = params.throttle[0], cut = params.cut[0];
    const n = out.length, sr = sampleRate, ev = c.fire;
    const dA = Math.min(8000, Math.round(c.pipeA * sr / 1000));
    const dB = Math.min(8000, Math.round(c.pipeB * sr / 1000));
    /* The exhaust valve: shut and quiet low down, open above its rpm, which is
       a louder pipe with more of the top end let through. Eased, so it opens
       like a flap rather than a switch. */
    const vRpm = c.valve || 0;
    this.vopen += ((vRpm && target > vRpm && thr > 0.3 ? 1 : vRpm ? 0 : 1) - this.vopen) * Math.min(1, n / sr * 6);
    const vg = vRpm ? 0.62 + 0.38 * this.vopen : 1;
    const toneHz = c.tone * (0.5 + 0.5 * thr) * (vRpm ? 0.7 + 0.45 * this.vopen : 1);
    const a1 = 1 - Math.exp(-2 * Math.PI * toneHz / sr);
    /* The intake. What sets some engines apart is not the pipes but the
       airbox: a resonance that follows the firing frequency and lifts its
       harmonics, which is the scream, and a fixed chamber resonance, which is
       the vowel in it. Each is a band-pass, retuned once a block. */
    const res = c.intake ? c.intake.res : null, coef = [];
    if (res) {
      const fireHz = target / 120 * ev.length;
      for (let r = 0; r < res.length; r++) {
        const f = Math.min(sr * 0.45, res[r][2] || fireHz * res[r][0]), q = res[r][1];
        const w0 = 2 * Math.PI * f / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al;
        coef.push([al / a0, -al / a0, -2 * Math.cos(w0) / a0, (1 - al) / a0, res[r][3] || 1]);
      }
    }
    const ig = c.intake ? c.intake.gain * (0.35 + 0.65 * thr) : 0;
    const vtHz = c.whine ? target / 60 * c.whine[0] : 0, vtG = c.whine ? c.whine[1] * (0.4 + 0.6 * thr) * Math.min(1, target / 7000) : 0;
    /* A real idle is never quite still: the revs hunt by ten or twenty rpm,
       slowly. It fades out as the revs leave idle. */
    const idle = c.idle || 850;
    this.wn = 0.98 * (this.wn || 0) + 3 * (this.rnd() * 2 - 1);
    const target0 = target;
    target = target0 + this.wn * Math.max(0, 1 - (target0 - idle) / (idle * 0.6)) * (1 - thr);
    // the per-sample constants were tuned at 44.1 kHz; most devices run at 48
    const srk = 44100 / sr, sk = q => 1 - Math.pow(1 - q, srk);
    const damp = sk(c.damp), glide = sk(0.0008), ienvK = sk(0.01);
    const r0 = this.rpm;
    // how long the throttle has been open, and whether it has just been shut
    if (thr > 0.5) { this.loaded += n / sr; this.liftT = 9; }
    else if (this.lastThr > 0.5) {
      this.liftT = 0;
      const fl = c.flame || 0;
      this.budget = this.loaded > 0.3 && target > c.redline * (0.55 - fl * 0.12)
        && this.rnd() < Math.min(1, 0.32 + c.crackle * 0.7 + fl * 0.6)
        ? 1 + Math.floor(this.rnd() * (4 * c.crackle + 4 * fl) + fl * 2) : 0;
      this.loaded = 0;
    } else this.liftT += n / sr;
    this.lastThr = thr;
    const g = c.sig, nO = this.ok.length;
    if (g && nO) this.levels(target, thr);
    const S = RcEngine.SIN, envK = 1 - Math.exp(-1 / (sr * 0.004));
    const lim = g && g.limiter, hardCut = cut > 0.5 && cut < 1.5 && lim && lim[0] === 'hard';
    /* The intake: noise through the airbox's own resonance, pulsed by the
       firings, which is what roars when the throttle opens. Individual
       throttle bodies howl at a multiple of the firing rate; a big airbox
       has a fixed chamber note. */
    const ind = g && g.induct, ic = [];
    if (ind) {
      const f = Math.min(sr * 0.45, ind[0] ? target / 120 * ev.length * ind[0] : ind[1]);
      const w0 = 2 * Math.PI * f / sr, al = Math.sin(w0) / (2 * ind[2]), a0 = 1 + al;
      ic.push(al / a0, -al / a0, -2 * Math.cos(w0) / a0, (1 - al) / a0, ind[3] * (0.25 + 0.75 * thr));
    }
    const rasp = g ? g.rasp || 0 : 0, rd = 1 + rasp * 3, rb = 0.2, rt = Math.tanh(rd * rb);
    const grit = g ? (g.grit == null ? 0.5 : g.grit) : 1;
    // a turbo's turbine, or a big silencer, takes the edge off everything after it
    const muf = g && g.muffle ? 1 - Math.exp(-2 * Math.PI * g.muffle * (0.55 + 0.45 * thr) / sr) : 0;
    for (let i = 0; i < n; i++) {
      let rpm = r0 + (target - r0) * (i / n);      // no steps between blocks
      if (hardCut) {
        // the revs bounce on a hard cut: falling while the fuel is off, rising while it is on
        this.cutPh += lim[1] / sr;
        const ph = this.cutPh % 1;
        rpm *= 1 - 0.035 * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
      }
      this.phase += rpm * 6 / sr;
      while (this.idx < ev.length && this.phase >= ev[this.idx][0]) this.fire(ev[this.idx++], thr, cut, rpm);
      if (this.phase >= 720) {
        this.phase -= 720; this.idx = 0;
        while (this.idx < ev.length && this.phase >= ev[this.idx][0]) this.fire(ev[this.idx++], thr, cut, rpm);
      }
      let xa = 0, xb = 0;
      for (const p of this.P) {
        if (p[0] >= p[1]) continue;
        const k = p[0] / p[1];
        const v = p[2] * (Math.sin(Math.PI * k) + p[4] * (this.rnd() * 2 - 1) * Math.sin(Math.PI * Math.min(1, k * 3)) * (1 - k));
        if (p[3]) xb += v; else xa += v;
        p[0] += 1 / sr;
      }
      // the orders: one sine each, read from a table, at its own multiple of the crank
      let tonal = 0;
      if (nO) {
        this.th += rpm / 60 / sr; if (this.th >= 2) this.th -= 2;
        for (let o = 0; o < nO; o++) {
          const a = this.oa[o] + (this.ot[o] - this.oa[o]) * glide; this.oa[o] = a;
          if (a < 1e-5) continue;
          let ph = this.ok[o] * this.th + this.oph[o]; ph -= Math.floor(ph);
          tonal += a * S[(ph * 4096) | 0];
        }
        this.env += (this.envT - this.env) * envK;
        tonal *= this.env;
      }
      // the two pipes, each an inverted reflection off its open end
      const w = this.w, bA = this.bufs[0], bB = this.bufs[1];
      this.lp[0] += (bA[(w - dA) & 8191] - this.lp[0]) * damp;
      this.lp[1] += (bB[(w - dB) & 8191] - this.lp[1]) * damp;
      const ya = xa - c.fb * this.lp[0], yb = xb - c.fb * this.lp[1];
      bA[w] = ya; bB[w] = yb; this.w = (w + 1) & 8191;
      // DC out, then the silencer: two gentle poles that open with the throttle
      const x = ya + yb;
      this.py = x - this.px + 0.995 * this.py; this.px = x;
      this.t1 += (this.py - this.t1) * a1;
      this.t2 += (this.t1 - this.t2) * a1;
      let y = this.t2 * c.gain * vg * grit + tonal * vg;
      if (ic.length) {
        this.ienv += (Math.abs(xa + xb) - this.ienv) * ienvK;
        const nz = (this.rnd() * 2 - 1) * (0.3 + Math.min(1.5, this.ienv * 3));
        const z = this.iz, o = ic[0] * nz + ic[1] * z[1] - ic[2] * z[2] - ic[3] * z[3];
        z[1] = z[0]; z[0] = nz; z[3] = z[2]; z[2] = o;
        y += o * ic[4];
      }
      /* rasp: some of the note driven into something that cannot take all of
         it, lopsided, so it adds the even harmonics a real pipe does. In
         parallel with the clean note and ahead of the silencer, so the
         silencer softens what it adds; before, it squared the whole wave. */
      if (rasp) y = y * (1 - 0.5 * rasp) + (Math.tanh(rd * (y + rb)) - rt) / rd * rasp * 1.1;
      if (muf) { this.sl += (y - this.sl) * muf; this.sl2 += (this.sl - this.sl2) * muf; y = this.sl2; }
      if (res) {
        // the raw pulses through the airbox resonances
        const src = xa + xb;
        let iy = 0;
        for (let r = 0; r < coef.length; r++) {
          const [b0, b2, a1r, a2r, g] = coef[r], z = this.rz[r];
          const o = b0 * src + b2 * z[1] - a1r * z[2] - a2r * z[3];
          z[1] = z[0]; z[0] = src; z[3] = z[2]; z[2] = o;
          iy += o * g;
        }
        y += iy * ig;
      }
      if (vtG) { this.vt += vtHz / sr; if (this.vt > 1) this.vt -= 1; y += Math.sin(this.vt * 6.2832) * vtG; }
      out[i] = y / (1 + Math.abs(y));                  // a soft edge rather than a clip
    }
    this.rpm = target;
    return true;
  }
}
registerProcessor('rc-engine', RcEngine);
`;

// firing angles over two turns of the crank, which bank's pipe, how strong
function rcFiring(cyl, step, banks) {
  const out = [];
  for (let i = 0; i < cyl; i++) {
    const weak = 0.95 + rcHash(i * 7.3 + cyl) * 0.10;   // cylinders are never quite identical
    out.push([i * step, banks[i % banks.length], weak]);
  }
  return out;
}
const RC_ENGINE = {
  // 2GR V6: even fire, alternate banks, a fairly quiet exhaust
  is350c: { fire: rcFiring(6, 120, [0, 1]), pipeA: 3.4, pipeB: 3.9, fb: 0.55, damp: 0.5, tone: 2300, pw: 1.4, noise: 0.22, gain: 0.9 , sig: { decay: 0.9, even: 0.6, whole: 0.12, half: 0.22, harms: 16, span: 3, formants: [[450, 0.5, 0.7], [1900, 0.45, 1.1], [3200, 0.5, 0.5]], floor: 0.15, rough: 0.07, rasp: 0.22, grit: 0.4, muffle: 3800, closed: 0.35, level: 0.4, induct: [0, 2200, 2.2, 0.06], limiter: ['soft'], burble: 0.15 } },
  // V10: every 72 degrees, short pipes, bright and hard
  huracan: { fire: rcFiring(10, 72, [0, 1]), pipeA: 2.0, pipeB: 2.3, fb: 0.5, damp: 0.6, tone: 5200, pw: 0.7, noise: 0.25, gain: 0.8 , sig: { decay: 0.7, even: 1.1, whole: 0.25, half: 0.45, harms: 22, span: 3, formants: [[380, 0.5, 0.8], [1700, 0.6, 1.0], [3600, 0.5, 0.6]], rough: 0.12, rasp: 0.35, grit: 0.6, closed: 0.25, level: 0.4, induct: [0, 900, 1.4, 0.07], limiter: ['hard', 16], burble: 0.6 } },
  // turbo four: one pipe, and the turbine takes the edge off it
  typer: { fire: rcFiring(4, 180, [0]), pipeA: 4.2, pipeB: 4.2, fb: 0.45, damp: 0.4, tone: 1800, pw: 1.8, noise: 0.38, gain: 1.1 , sig: { decay: 1.3, even: 1.6, whole: 0.05, half: 0.02, harms: 12, span: 3, formants: [[180, 0.5, 0.5], [1100, 0.6, 1.0], [3000, 0.5, 0.5]], rough: 0.05, rasp: 0.2, grit: 0.5, muffle: 2400, closed: 0.5, level: 0.4, induct: [0, 1300, 1.0, 0.03], limiter: ['hard', 12], burble: 0.05 } },
  // RB26: straight six, smooth and even, twin turbos
  r34: { fire: rcFiring(6, 120, [0, 1]), pipeA: 3.0, pipeB: 3.1, fb: 0.5, damp: 0.5, tone: 2600, pw: 1.2, noise: 0.3, gain: 0.95 , whine: [12, 0.004], sig: { decay: 0.85, even: 0.7, whole: 0.05, half: 0.03, harms: 18, span: 3, formants: [[480, 0.5, 0.7], [2400, 0.5, 1.0], [4800, 0.4, 0.4]], rough: 0.04, rasp: 0.25, grit: 0.45, muffle: 4200, closed: 0.3, level: 0.4, induct: [0, 1600, 1.2, 0.035], limiter: ['hard', 10], burble: 0.1 } },
  // flat six: the rasp is the two banks in pipes of different lengths
  carrera: { fire: rcFiring(6, 120, [0, 1]), pipeA: 2.8, pipeB: 3.4, fb: 0.58, damp: 0.55, tone: 2600, pw: 1.1, noise: 0.28, gain: 0.9 , whine: [8, 0.007], sig: { decay: 0.9, even: 0.5, whole: 0.2, half: 0.3, harms: 18, span: 3, formants: [[300, 0.6, 0.7], [1100, 0.5, 0.7], [3000, 0.5, 0.6]], rough: 0.06, rasp: 0.2, grit: 0.5, closed: 0.3, level: 0.4, induct: [0, 700, 2.0, 0.07], limiter: ['hard', 13], burble: 0.4 } },
  // 2JZ: the six breathing through one big pipe, deep for a six
  supra: { fire: rcFiring(6, 120, [0, 1]), pipeA: 3.5, pipeB: 3.6, fb: 0.52, damp: 0.45, tone: 2200, pw: 1.4, noise: 0.32, gain: 0.95 , sig: { decay: 1.25, even: 1.2, whole: 0.1, half: 0.05, harms: 14, span: 3, formants: [[160, 0.6, 1.0], [850, 0.6, 0.6]], rough: 0.05, rasp: 0.08, grit: 0.45, muffle: 1900, closed: 0.5, level: 0.4, induct: [0, 900, 1.0, 0.04], limiter: ['hard', 10], burble: 0.1 } },
  // S54: short pipes, a hard metallic edge, and it keeps going to eight thousand
  m3: { fire: rcFiring(6, 120, [0, 1]), pipeA: 2.6, pipeB: 2.9, fb: 0.56, damp: 0.6, tone: 4200, pw: 0.9, noise: 0.26, gain: 0.9 , whine: [4.5, 0.006], sig: { decay: 0.75, even: 0.9, whole: 0.15, half: 0.1, harms: 20, span: 3, formants: [[620, 0.5, 0.6], [2100, 0.4, 1.2], [3400, 0.5, 0.5]], rough: 0.08, rasp: 0.45, grit: 0.55, closed: 0.2, level: 0.4, induct: [2, 0, 3.5, 0.11], limiter: ['soft'], burble: 0.15 } },
  // crossplane V8: 1-8-4-3-6-5-7-2, left right right left right left left right
  cruiser: { fire: rcFiring(8, 90, [0, 1, 1, 0, 1, 0, 0, 1]), pipeA: 5.6, pipeB: 6.2, fb: 0.62, damp: 0.35, tone: 1200, pw: 2.4, noise: 0.18, gain: 0.7 , sig: { decay: 1.6, even: 1.0, whole: 0.15, half: 0.4, harms: 12, span: 3, formants: [[90, 0.6, 1.0], [300, 0.6, 0.5]], rough: 0.06, grit: 0.3, muffle: 700, closed: 0.6, level: 0.4, induct: [0, 250, 1.0, 0.04], limiter: ['soft'], burble: 0.2 } },
  /* The same crossplane order in a shorter, harder pipe. The lumpy off beat
     of an American V8 is not the engine being rough, it is the two banks
     firing unevenly into their own sides of the exhaust, which is what the
     bank pattern is already doing. */
  stang: { fire: rcFiring(8, 90, [0, 1, 1, 0, 1, 0, 0, 1]), pipeA: 4.3, pipeB: 4.8, fb: 0.60, damp: 0.42, tone: 1550, pw: 2.0, noise: 0.22, gain: 0.9 , sig: { decay: 1.2, even: 1.3, whole: 0.3, half: 0.9, harms: 14, span: 3, formants: [[120, 0.5, 1.2], [480, 0.6, 0.6]], rough: 0.25, lope: 0.9, uneven: 0.6, rasp: 0.12, grit: 0.7, muffle: 2800, closed: 0.6, overrun: 0.35, level: 0.4, induct: [0, 350, 1.2, 0.08], limiter: ['hard', 9], burble: 0.8 } },
  // hot vee, turbos in the middle of it: flatter, harder, and a lot less of it
  rs6: { fire: rcFiring(8, 90, [0, 1, 1, 0, 1, 0, 0, 1]), pipeA: 3.6, pipeB: 4.0, fb: 0.48, damp: 0.52, tone: 1900, pw: 1.6, noise: 0.30, gain: 0.85 , sig: { decay: 1.35, even: 1.1, whole: 0.2, half: 0.55, harms: 14, span: 3, formants: [[150, 0.6, 1.0], [650, 0.6, 0.5]], rough: 0.1, lope: 0.1, rasp: 0.08, grit: 0.45, muffle: 1300, closed: 0.55, level: 0.4, induct: [0, 600, 1.0, 0.03], limiter: ['soft'], burble: 0.5 } },
  /* Flat-plane V8s fire bank to bank in strict alternation, which is why they
     sound like two fours wailing rather than a V8 burbling. The McLaren's
     turbos and short pipes give it a hard, raspy edge; the Ferrari is the same
     layout with no turbos in the way, shorter pipes still, and a lot more
     treble: it screams. */
  /* The LFA. An even-firing V10, so every firing 72 degrees apart and the
     note pure; very short pulses through two equal, short pipes for the
     clean, almost turbine-smooth top end; and the part that makes it the LFA,
     the intake Yamaha tuned: resonances on the second and fourth harmonics of
     the firing rate, which is the scream, and an airbox chamber around 1.1
     kHz, which is the vowel. The exhaust valve opens at 3,800, and there is a
     thread of valvetrain whine under it all. */
  /* The LFA, voiced the way Yamaha did it: the firing note itself is the
     voice, three hundred hertz at four thousand and six hundred near nine,
     and it gets brighter as it climbs, not duller. Broad resonances from the
     resin surge tank (the 600, 1500 and 3000 hertz vowels) rather than narrow
     whistles that follow the revs; a trace of one bank on its own; titanium
     internals, so it revs faster than anything else here. */
  lfa: { fire: rcFiring(10, 72, [0, 1]), pipeA: 1.55, pipeB: 1.62, fb: 0.5, damp: 0.68, tone: 7400, pw: 0.40, noise: 0.14, gain: 0.82,
    intake: { gain: 0.5, res: [[1, 2.5, 0, 0.9], [0, 2.5, 1500, 0.45], [0, 3, 3000, 0.3]] },
    valve: 3000, whine: [37, 0.003], sig: { decay: 0.6, hot: 0.6, even: 1.3, bank: 0.25, whole: 0.02, half: 0.02, harms: 20, span: 3,
      formants: [[600, 0.8, 0.8], [1500, 0.5, 0.8], [3000, 0.5, 0.6], [4500, 0.45, 0.35]],
      floor: 0.35, rough: 0.03, rasp: 0.1, grit: 0.4, closed: 0.2, overrun: 0.3, level: 0.44,
      induct: [1, 0, 3.0, 0.06], limiter: ['soft'], cutFloor: 0.25, burble: 0.05, jit: 0.06 } },
  /* The two of them sounded like each other and like nothing much: the same
     engine with a different tone knob. Now the McLaren is the gruff one: wider
     pulses, longer pipes, a lot of rasp in the noise, its intake leaning on
     the third harmonic, which is the odd, tearing one, and a low airbox
     chamber; its valves open late. The Ferrari is the scream: needle pulses
     through the shortest pipes on the road, the intake on the second and
     fourth harmonics like the LFA's but with its own vowel higher up, the
     valves open from 5,200, and a thread of cam whine on top. */
  mclaren: { fire: rcFiring(8, 90, [0, 1]), pipeA: 2.6, pipeB: 2.75, fb: 0.52, damp: 0.50, tone: 3000, pw: 1.0, noise: 0.40, gain: 0.88,
    intake: { gain: 0.55, res: [[2, 5, 0, 0.6], [3, 7, 0, 0.45], [0, 2.2, 640, 0.5]] }, valve: 4200 , sig: { decay: 0.95, even: 1.3, whole: 0.6, half: 0.04, harms: 18, span: 3, formants: [[260, 0.5, 0.6], [900, 0.5, 0.8], [2100, 0.5, 0.7]], rough: 0.1, rasp: 0.5, grit: 0.6, muffle: 2400, closed: 0.35, level: 0.4, induct: [0, 1100, 1.5, 0.05], limiter: ['hard', 14], burble: 0.3 } },
  f458: { fire: rcFiring(8, 90, [0, 1]), pipeA: 1.5, pipeB: 1.65, fb: 0.55, damp: 0.66, tone: 7800, pw: 0.45, noise: 0.18, gain: 0.82,
    intake: { gain: 0.8, res: [[2, 8, 0, 0.9], [4, 10, 0, 0.55], [0, 3.0, 1450, 0.5], [3, 9, 0, 0.22]] }, valve: 5200, whine: [8, 0.008] , sig: { decay: 0.6, even: 1.4, whole: 0.35, half: 0.03, harms: 24, span: 3, formants: [[1450, 0.5, 1.2], [2900, 0.5, 0.9], [5000, 0.4, 0.4]], floor: 0.15, rough: 0.04, rasp: 0.15, grit: 0.4, closed: 0.25, level: 0.4, induct: [2, 0, 4.0, 0.09], limiter: ['hard', 18], burble: 0.1 } },
  // crossplane, long pipes and a big resonance: the deepest thing here bar the Land Cruiser
  amggtr: { fire: rcFiring(8, 90, [0, 1, 1, 0, 1, 0, 0, 1]), pipeA: 3.9, pipeB: 4.4, fb: 0.60, damp: 0.40, tone: 1700, pw: 2.1, noise: 0.24, gain: 0.9 , sig: { decay: 1.0, even: 1.2, whole: 0.35, half: 0.8, harms: 16, span: 3, formants: [[140, 0.5, 1.1], [600, 0.5, 0.7], [1800, 0.6, 0.5]], rough: 0.18, lope: 0.45, uneven: 0.45, rasp: 0.55, grit: 0.75, muffle: 3200, closed: 0.5, overrun: 0.5, level: 0.4, induct: [0, 500, 1.2, 0.06], limiter: ['hard', 11], burble: 1.0 } }
};
/* The second pass, by measurement. The orders each engine can make come
   from its layout: an even-fire V10 or a flat-plane V8 has almost no whole
   orders below its firing note, only its bank order, and a stock crossplane
   V8 burbles but does not lope like a race cam. Loudness is spread the way
   the real cars differ, and the silencers on the V8s let more top through. */
for (const [id, v] of Object.entries({
  is350c: { half: 0.08, bank: 0.25, rasp: 0.1, level: 0.34 },
  huracan: { half: 0.05, whole: 0.04, bank: 0.3, hot: 0.3, formants: [[650, 0.6, 0.7], [1900, 0.5, 1.0], [3800, 0.5, 0.6]], floor: 0.35, rasp: 0.18, level: 0.46, cutFloor: 0.12 },
  typer: { rasp: 0.15, level: 0.34 },
  r34: { bank: 0.18, rasp: 0.15, induct: [2, 0, 3.0, 0.07], level: 0.38 },
  supra: { bank: 0.15, level: 0.38 },
  m3: { rasp: 0.2, bank: 0.15, hot: 0.3, level: 0.42 },
  carrera: { muffle: 3200, bank: 0.3, half: 0.06, whole: 0.04, level: 0.38 },
  stang: { lope: 0.25, rough: 0.08, uneven: 0.3, whole: 0.03, half: 0.6, fade: 0.15, muffle: 4500, formants: [[140, 0.5, 0.9], [520, 0.6, 0.7], [1600, 0.6, 0.5]], floor: 0.3, level: 0.46 },
  rs6: { whole: 0.03, level: 0.36, fade: 0.15 },
  cruiser: { whole: 0.02, half: 0.7, floor: 0.35, level: 0.3, fade: 0 },
  mclaren: { whole: 0.04, bank: 0.35, rasp: 0.25, level: 0.42 },
  f458: { floor: 0.35, bank: 0.2, hot: 0.4, whole: 0.04, level: 0.46 },
  amggtr: { fade: 0.15, rasp: 0.2, whole: 0.03, lope: 0.15, muffle: 4200, level: 0.46 },
})) Object.assign(RC_ENGINE[id].sig, v);
Object.assign(RC_ENGINE.stang, { tone: 2400 });
Object.assign(RC_ENGINE.r34, { whine: [23, 0.003] });
Object.assign(RC_ENGINE.huracan, { valve: 3500 });
// fixed, broad airbox resonances in place of narrow whistles that tracked the revs
Object.assign(RC_ENGINE.mclaren, { intake: { gain: 0.35, res: [[0, 2.0, 640, 0.5], [0, 2.5, 1800, 0.4]] } });
Object.assign(RC_ENGINE.f458, { intake: { gain: 0.45, res: [[2, 3.5, 0, 0.8], [4, 4, 0, 0.5], [0, 3.0, 1450, 0.5]] } });

let rcAC = null, rcSnd = null;
let rcSoundOn = true;
try { rcSoundOn = localStorage.getItem('raceSound') !== 'off'; } catch {}

function rcNoiseBuffer(ac) {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function rcAudioInit() {
  if (rcSnd || !rcSoundOn) return rcSnd;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  const ac = rcAC = new Ctor();
  const master = ac.createGain(); master.gain.value = 0;
  /* A limiter on the way out, not a compressor over everything. At minus
     eighteen and six to one it was riding the whole mix: a bang thirteen
     decibels over the engine came out about two over it, which is most of the
     reason the exhaust had gone quiet. It now sits above anything the engine
     does and only catches the peaks, which is all it is there for. */
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -3; comp.knee.value = 3; comp.ratio.value = 20;
  comp.attack.value = 0.001; comp.release.value = 0.08;
  master.connect(comp); comp.connect(ac.destination);

  /* Tunnel. Concrete forty feet away on both sides sends everything back at
     you about a fifth of a second later, twice, which is the whole sound of
     driving into one. It hangs off the master with its own level, at nothing
     until you are in there. */
  const ech = ac.createDelay(0.5); ech.delayTime.value = 0.11;
  const efb = ac.createGain(); efb.gain.value = 0.42;
  const elp = ac.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 2200;
  const eg2 = ac.createGain(); eg2.gain.value = 0;
  master.connect(ech); ech.connect(elp); elp.connect(efb); efb.connect(ech);
  elp.connect(eg2); eg2.connect(comp);

  // the engine: two saws and a square under a filter that opens with throttle
  const tone = ac.createGain(); tone.gain.value = 0.34;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 3;
  tone.connect(lp); lp.connect(master);
  const mk = (type, detune, gain) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = 60; o.detune.value = detune;
    const g = ac.createGain(); g.gain.value = gain;
    o.connect(g); g.connect(tone); o.start();
    return o;
  };
  const o1 = mk('sawtooth', 0, 0.5), o2 = mk('sawtooth', 9, 0.32), o3 = mk('square', -6, 0.22);

  // induction and wind, one noise source shared
  const noise = ac.createBufferSource();
  noise.buffer = rcNoiseBuffer(ac); noise.loop = true;
  const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 0.8;
  const ng = ac.createGain(); ng.gain.value = 0;
  noise.connect(nf); nf.connect(ng); ng.connect(master); noise.start();

  /* Tyres. Rubber at the edge of its grip does not hiss, it sings: a
     wavering note around a kilohertz, with a rasp of noise under it. Silent
     until a corner is taken at more than about three quarters of what the
     tyres will hold, or the brakes are leant on at speed, which is where a
     driver starts to hear them; it rises to a howl at the limit. */
  const sqo = ac.createOscillator(); sqo.type = 'triangle'; sqo.frequency.value = 1050;
  const sqw1 = ac.createOscillator(); sqw1.frequency.value = 5.3;
  const sqw2 = ac.createOscillator(); sqw2.frequency.value = 8.9;
  const sqd1 = ac.createGain(); sqd1.gain.value = 38; const sqd2 = ac.createGain(); sqd2.gain.value = 21;
  sqw1.connect(sqd1); sqd1.connect(sqo.frequency); sqw2.connect(sqd2); sqd2.connect(sqo.frequency);
  const sqn = ac.createBufferSource(); sqn.buffer = noise.buffer; sqn.loop = true; sqn.playbackRate.value = 1.13;
  const sqf = ac.createBiquadFilter(); sqf.type = 'bandpass'; sqf.frequency.value = 1150; sqf.Q.value = 6;
  const sqt = ac.createGain(); sqt.gain.value = 0.55;
  const sqg = ac.createGain(); sqg.gain.value = 0;
  sqo.connect(sqt); sqt.connect(sqg); sqn.connect(sqf); sqf.connect(sqg); sqg.connect(master);
  for (const o of [sqo, sqw1, sqw2, sqn]) o.start();

  /* The siren: two notes, a saw through a filter so it carries, at whatever
     level the distance says. It runs the whole time and is silent unless
     there is somebody behind you. */
  const sir = ac.createOscillator(); sir.type = 'sawtooth'; sir.frequency.value = 700;
  const sf = ac.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1100; sf.Q.value = 2.2;
  const sg = ac.createGain(); sg.gain.value = 0;
  sir.connect(sf); sf.connect(sg); sg.connect(master); sir.start();

  // the turbo, for the cars that have one, voiced by what is bolted to each engine
  const tv = rcTurboVoice(ac, master, noise.buffer);

  /* Rotor: low noise chopped by a blade-pass rate of about eighteen a second,
     which is the whole of what a helicopter overhead sounds like from a car. */
  const rot = ac.createBufferSource(); rot.buffer = noise.buffer; rot.loop = true;
  rot.playbackRate.value = 0.71;
  const rf = ac.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 220;
  const chop = ac.createGain(); chop.gain.value = 0.5;
  const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 18;
  const lg = ac.createGain(); lg.gain.value = 0.5;
  lfo.connect(lg); lg.connect(chop.gain); lfo.start();
  const rg = ac.createGain(); rg.gain.value = 0;
  rot.connect(rf); rf.connect(chop); chop.connect(rg); rg.connect(master); rot.start();

  rcSnd = { ac, master, comp, tone, lp, o1, o2, o3, ng, nf, tv, eg2, sir, sg, rg, lfo, sqo, sqf, sqg, buf: noise.buffer, lastPop: 0,
    eng: null, engId: null, spin: 0, at: ac.currentTime };

  /* The real engine loads a moment later, from a module made out of the
     string above. Until it arrives, and on any browser without worklets, the
     oscillators carry on as they were, so there is never silence. */
  if (ac.audioWorklet && window.AudioWorkletNode) {
    const url = URL.createObjectURL(new Blob([RC_WORKLET], { type: 'application/javascript' }));
    ac.audioWorklet.addModule(url).then(() => {
      const eng = new AudioWorkletNode(ac, 'rc-engine');
      /* A little headroom. Measured at the top of third, every engine here
         peaks around a tenth of full scale and a bang is eight tenths, so what
         the exhaust does now has somewhere to go instead of arriving on a
         signal the limiter is already holding down. */
      const eg = ac.createGain(); eg.gain.value = 0.5;
      eng.connect(eg); eg.connect(master);
      tone.disconnect();
      for (const o of [o1, o2, o3]) o.stop();
      rcSnd.eng = eng;
    }).catch(() => {});
  }
  return rcSnd;
}

function rcSoundStop() {
  if (!rcSnd) return;
  rcSnd.master.gain.cancelScheduledValues(rcSnd.ac.currentTime);
  rcSnd.master.gain.setTargetAtTime(0, rcSnd.ac.currentTime, 0.05);
}

/* One frame of engine. Everything is a setTargetAtTime rather than a jump,
   because stepping a frequency sixty times a second is audible as a buzz. */
function rcAudioUpdate() {
  if (!rcSnd || !rcSoundOn) return;
  const s = rcSnd, ac = s.ac, t = ac.currentTime, car = RC.car;
  const live = RC.state === 'run';
  s.master.gain.setTargetAtTime(live ? 0.5 : 0, t, 0.08);
  if (!live) return;

  const ratio = rcRatio(car, RC.gear);
  const rpmRaw = rcRpmOf(RC.v, ratio);
  const rpm = rcClamp(rpmRaw, 950, car.redline);
  const throttle = RC.keys.up || (rcTouchUI && RC.state === 'run') ? 1 : 0;
  const load = throttle ? 1 : 0.35;

  const onLimiter = rpmRaw > car.redline && throttle;
  const f = rpm / 60 * car.cyl / 2;
  if (s.eng) {
    // the engine proper: which engine it is, how fast it turns, how hard it works
    if (s.engId !== (car.sig || car.id)) {
      s.eng.port.postMessage(Object.assign({}, RC_ENGINE[car.id],
        { redline: car.redline, crackle: car.crackle, flame: car.flame || 0, idle: car.idle || 850 }));
      s.engId = car.sig || car.id;
    }
    const EP = s.eng.parameters;
    EP.get('rpm').setTargetAtTime(rcClamp(RC.erpm != null ? RC.erpm : rpmRaw, car.idle || 850, car.redline * 1.02), t, 0.03);
    /* A change of gear sounds like the box it goes through: a dual clutch or
       automated manual cuts the fuel for a few hundredths on the way up (cut
       2 is every firing gone), a torque converter keeps the throttle half open
       and slurs it, a manual is a lift. */
    const bx = RC_BOX[car.gbox] || RC_BOX.man, inShift = car.shift - RC.shiftFor;
    const shiftCut = RC.shiftFor > 0 && !(RC.blip > 0) && bx.cut && inShift < bx.cut;
    EP.get('throttle').setTargetAtTime(RC.shiftFor > 0 ? (RC.blip > 0 ? 0.7 : bx.thr) : (RC.thr || 0), t, 0.035);
    EP.get('cut').setValueAtTime(shiftCut ? 2 : onLimiter ? 1 : 0, t);
  } else {
    // the stand in: the note, and the limiter stuttering on top of it
    const chop = onLimiter ? (Math.sin(t * 150) > 0 ? 0.25 : 1) : 1;
    for (const o of [s.o1, s.o2, s.o3]) o.frequency.setTargetAtTime(f * (o === s.o3 ? 0.5 : 1), t, 0.02);
    s.tone.gain.setTargetAtTime((RC.shiftFor > 0 ? (RC.blip > 0 ? 0.34 : 0.12) : 0.34) * load * chop, t, 0.03);
    s.lp.frequency.setTargetAtTime(500 + f * (throttle ? 7 : 3.2), t, 0.05);
  }

  /* The siren, if there is one. Two tones a second apart, and the pitch of
     the pair bent by how fast they are closing on you, which is the only
     doppler in the game and the only place it is worth having. */
  if (RC.cop) {
    const gap = RC.cop.z - RC.z;
    const near = rcClamp(1 - Math.abs(gap) / 320, 0, 1);
    const shift = 1 + rcClamp((RC.cop.v - RC.v) * (gap < 0 ? 1 : -1) / 340, -0.12, 0.12);
    s.sir.frequency.setTargetAtTime((Math.floor(t * 2.2) % 2 ? 660 : 880) * shift, t, 0.02);
    s.sg.gain.setTargetAtTime(near * near * 0.045, t, 0.10);
  } else s.sg.gain.setTargetAtTime(0, t, 0.25);

  // the rotor, louder the nearer and lower it is
  if (RC.heli) {
    const d = Math.hypot(RC.heli.z - RC.z, RC.heli.alt);
    const near = rcClamp(1 - d / 600, 0, 1);
    s.rg.gain.setTargetAtTime(near * near * 0.5, t, 0.15);
  } else s.rg.gain.setTargetAtTime(0, t, 0.4);

  // and the walls of a tunnel throwing it all back at you
  s.eg2.gain.setTargetAtTime(rcInTunnel(RC.z) * 0.5, t, 0.25);

  // induction with the throttle open, wind with speed
  s.nf.frequency.setTargetAtTime(400 + f * 1.6, t, 0.06);
  s.ng.gain.setTargetAtTime((s.eng ? 0.5 : 1) * (0.02 + throttle * 0.05) + Math.min(0.05, RC.v / 2400), t, 0.08);
  // the tyres: past three quarters of their grip in a corner, or braking hard at speed
  {
    const side = rcSmooth(rcClamp(((RC.slip || 0) - 0.75) / 0.25, 0, 1));
    const stop = (RC.brk || 0) * rcClamp((RC.v - 8) / 25, 0, 1) * 0.45;
    const sq = Math.max(side, stop) * rcClamp(RC.v / 12, 0, 1);
    s.sqg.gain.setTargetAtTime(sq * 0.07, t, sq > 0.01 ? 0.05 : 0.12);
    // the note climbs a little as it is pushed harder, and with the speed it is scrubbed at
    const fq = 900 + 260 * sq + Math.min(200, RC.v * 3);
    s.sqo.frequency.setTargetAtTime(fq, t, 0.08);
    s.sqf.frequency.setTargetAtTime(fq * 1.1, t, 0.08);
  }

  /* The turbo. It was a whistle whose pitch followed the revs and whose
     volume barely moved, so it sat there all the time. Boost is a state now:
     it builds with throttle and revs at the rate that turbo spools, the
     whistle rises with the turbine rather than the crank, and when the
     throttle shuts the pressure goes out through the valve all at once. */
  const dt = Math.min(0.1, Math.max(0, t - s.at)); s.at = t;
  const on = throttle && RC.shiftFor <= 0 ? 1 : 0;
  if (car.turbo) {
    /* The whistle is the shaft, not the pressure, so it is still there for a
       moment after a lift, falling away as the turbo winds down. The rush of
       air behind it only happens while the throttle is open. */
    const spooling = Math.max(0, RC.spin - (s.spin || 0)) / Math.max(dt, 1e-3);
    s.spin = RC.spin;
    s.tv.set(t, rcTurboProfile(car), RC.spin, RC.boost, on, spooling);
  } else {
    s.spin = 0;
    s.tv.set(t, null, 0, 0, 0, 0);
  }
}

/* The turbo, as the two things it really is. The shaft is spinning at eighty
   thousand rpm with the whole exhaust still going through it: shutting the
   throttle does not stop it, it just stops feeding it, so it winds down over
   about a second. Manifold pressure is the other thing, and that does go at
   once, out through the valve.

   Which is why a lift and a gear change are not the same event. Lift off and
   the pressure is gone and the shaft is winding down, so coming back on from
   low revs there is nothing there and it has to spool again. Change gear and
   the throttle is shut for a quarter of a second: a short chuff out of the
   valve, the shaft barely slows, and it is still half up when the clutch comes
   back, which is why the next gear pulls straight away. */
function rcTurbo(car, dt, throttle, rpmRaw) {
  if (!car.turbo) { RC.spin = 0; RC.boost = 0; RC.onBoost = 0; return; }
  const shifting = RC.shiftFor > 0;
  const on = throttle && !shifting ? 1 : 0;
  // between gears with your foot still in it is not the same as lifting off
  const between = shifting && throttle;
  const want = rcClamp((rcClamp(rpmRaw / car.redline, 0, 1) - 0.28) / 0.45, 0, 1);
  const was = RC.boost;

  // the shaft: fed by the throttle, coasting on its own inertia when it is not
  if (on) RC.spin += (want - RC.spin) * Math.min(1, dt * (car.spool || 1.5));
  else RC.spin = Math.max(want * (between ? 0.55 : 0.22), RC.spin - dt * (between ? 0.35 : 1.2));

  // the pressure: what the shaft is making, half of it while the throttle is
  // shut for a gear, none of it once you are properly off it
  const target = (on ? RC.spin : between ? RC.spin * 0.5 : 0) * (car.bmax || 1);
  RC.boost = target > RC.boost ? RC.boost + (target - RC.boost) * Math.min(1, dt * 10)
                               : Math.max(target, RC.boost - dt * (between ? 4 : 9));

  /* And what comes out of the valve: a chuff between gears, the full hiss on
     a lift. Lifting halfway through a gear change counts as the lift, once the
     clutch is back and the throttle is still shut: the pressure that was being
     held for the next gear has nowhere to go either. */
  const shut = RC.onBoost && !on, out = RC.wasShift && !between && !throttle;
  if ((shut || out) && RC.t - RC.bovAt > 0.2) {
    if (shut && between && was > 0.25) { rcBlowOff(car, was * 0.7, 0.5); RC.bovAt = RC.t; }
    else if (was > 0.3) { rcBlowOff(car, was, 1); RC.bovAt = RC.t; }
  }
  RC.onBoost = on; RC.wasShift = between;
}

/* Turbochargers, by what is actually on each engine. They were one whistle and
   one hiss for every car, with a choice of two noises on a lift. What a turbo
   sounds like is mostly what kind it is:
   - a small single (the Type R) spins fastest and whistles highest, and its
     factory valve recirculates, so a lift is a soft rush rather than a hiss;
   - parallel twins (the R34's ceramic pair) never turn at exactly the same
     speed, and the two whistles beat against each other; with no valve the
     compressors stall and stutter on a lift, the flutter;
   - sequential twins (the Supra) use one turbo low down and bring the second
     in halfway up: a second, lower whistle cuts in mid-pull, and the
     aftermarket valve vents the lot with a long, loud hiss;
   - turbos in the vee of a V8 (RS6, AMG) sit under the engine's own noise and
     are heard as much as a rush as a whistle; the AMG flutters, the Audi
     recirculates politely;
   - and on the McLaren and the AMG, the wastegates chatter after a hard lift.
   Each field: the whistle's pitch from idle shaft speed to full, its level,
   the waveform (a triangle has the compressor's blade-pass edge in it), a
   second shaft (twin detune, or a sequential cut-in band), the intake rush
   [centre Hz, Q, level], what the valve does, and the wastegates. */
const RC_TURBO = {
  /* The whistle tops out where a real compressor's blade-pass note does, five
     to seven kilohertz; at ten it read as tinnitus, not a turbo. Sines, since
     a triangle's third harmonic lands above anyone's hearing. */
  typer:   { lo: 2200, hi: 6500, wh: 0.012, shape: 'sine', hiss: [3800, 1.0, 0.06],
             bov: { type: 'recirc', lvl: 0.6, len: 0.18, hz: [1700, 700] } },
  r34:     { lo: 2000, hi: 7000, wh: 0.020, twin: 0.008, shape: 'sine', hiss: [3800, 1.2, 0.070],
             bov: { type: 'flutter', lvl: 1.0, rate: 19, len: 0.5, hz: [2100, 700] } },
  supra:   { lo: 1400, hi: 5200, wh: 0.016, seq: [0.45, 0.68], shape: 'sine', hiss: [2400, 0.9, 0.090],
             bov: { type: 'valve', lvl: 1.1, len: 0.6, hz: [4600, 900] } },
  carrera: { lo: 1800, hi: 6000, wh: 0.008, twin: 0.003, shape: 'sine', hiss: [3000, 1.0, 0.03],
             bov: { type: 'recirc', lvl: 0.3, len: 0.15, hz: [1300, 500] } },
  rs6:     { lo: 1800, hi: 6000, wh: 0.009, twin: 0.004, shape: 'sine', hiss: [3200, 1.0, 0.042],
             bov: { type: 'recirc', lvl: 0.45, len: 0.2, hz: [1200, 500] } },
  mclaren: { lo: 2300, hi: 7000, wh: 0.017, twin: 0.005, shape: 'sine', hiss: [4200, 1.3, 0.070],
             bov: { type: 'recirc', lvl: 0.7, len: 0.22, hz: [2000, 800] }, gate: 0.8 },
  amggtr:  { lo: 1700, hi: 6500, wh: 0.019, twin: 0.006, shape: 'sine', hiss: [3400, 1.1, 0.065],
             bov: { type: 'flutter', lvl: 0.9, rate: 23, len: 0.4, hz: [1800, 650] }, gate: 1.0 }
};
// any other turbo car (or one tuned into having one) gets a plain single
function rcTurboProfile(car) {
  return RC_TURBO[car.id] || { lo: 2000, hi: 8000, wh: 0.012, shape: 'sine', hiss: [3500, 1.2, 0.045],
    bov: car.bov === 'flutter' ? { type: 'flutter', lvl: 0.9, rate: 20, len: 0.45, hz: [1900, 700] }
                               : { type: 'valve', lvl: 1, len: 0.45, hz: [5000, 1300] } };
}
/* The whistle and the rush, as a voice that can live in any audio context, so
   it can be rendered offline and measured as well as played. */
function rcTurboVoice(ac, out, buf) {
  const o1 = ac.createOscillator(), o2 = ac.createOscillator();
  const g1 = ac.createGain(), g2 = ac.createGain(); g1.gain.value = 0; g2.gain.value = 0;
  o1.connect(g1); o2.connect(g2); g1.connect(out); g2.connect(out); o1.start(); o2.start();
  const hs = ac.createBufferSource(); hs.buffer = buf; hs.loop = true; hs.playbackRate.value = 0.93;
  const hf = ac.createBiquadFilter(); hf.type = 'bandpass';
  const hg = ac.createGain(); hg.gain.value = 0;
  hs.connect(hf); hf.connect(hg); hg.connect(out); hs.start();
  let prof = null;
  return {
    set(t, p, spin, boost, on, spooling) {
      if (p !== prof) { prof = p; if (p) { o1.type = o2.type = p.shape || 'sine'; hf.Q.value = p.hiss[1]; } }
      if (!p) { for (const g of [g1, g2, hg]) g.gain.setTargetAtTime(0, t, 0.05); return; }
      const f = p.lo + spin * (p.hi - p.lo);
      // the shaft: louder with its speed squared, with a lift while it is spooling up
      let a = spin * spin * p.wh + Math.min(p.wh * 0.8, spooling * p.wh * 0.6), a2 = 0, f2 = f;
      if (p.twin) { a2 = a * 0.8; f2 = f * (1 + p.twin); }
      if (p.seq) {
        // the second turbo, brought in halfway up, lower and taking over
        const k = rcClamp((spin - p.seq[0]) / (p.seq[1] - p.seq[0]), 0, 1);
        a2 = a * 1.1 * k; f2 = p.lo * 0.75 + spin * (p.hi - p.lo) * 0.82; a *= 1 - 0.4 * k;
      }
      o1.frequency.setTargetAtTime(f, t, 0.06); o2.frequency.setTargetAtTime(f2, t, 0.06);
      g1.gain.setTargetAtTime(a, t, 0.05); g2.gain.setTargetAtTime(a2, t, 0.05);
      // the rush of air: its pitch follows the shaft, its weight the boost
      hf.frequency.setTargetAtTime(p.hiss[0] * (0.5 + 0.5 * spin + 0.3 * boost), t, 0.08);
      hg.gain.setTargetAtTime((0.25 * spin + 0.75 * boost) * on * p.hiss[2], t, 0.06);
    }
  };
}
/* Where the boost goes when the throttle shuts, by valve:
   valve   - vented to the air: a long bright hiss falling away;
   recirc  - fed back to the intake: a short, low, soft rush;
   flutter - no valve: the compressor stalls and surges, a stutter dying away.
   And a hard lift with wastegates fitted rattles them for a moment. */
function rcBlowOffAt(ac, out, buf, at, p, boost, size) {
  const sz = size === undefined ? 1 : size, b = p.bov, lvl = boost * b.lvl * sz;
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ac.createBiquadFilter(); f.type = 'bandpass';
  const g = ac.createGain();
  src.connect(f); f.connect(g); g.connect(out);
  const len = b.len * (0.6 + boost * 0.6) * (0.4 + sz * 0.6);
  f.frequency.setValueAtTime(b.hz[0], at);
  f.frequency.exponentialRampToValueAtTime(b.hz[1], at + len);
  g.gain.setValueAtTime(0.0001, at);
  if (b.type === 'flutter') {
    f.Q.value = 1.1;
    const rate = b.rate * (0.92 + Math.random() * 0.16);
    for (let k = 0; k / rate < len; k++) {
      const tk = at + k / rate, a = 0.62 * lvl * (1 - k / (rate * len)) * (k % 2 ? 0.8 : 1);
      g.gain.setValueAtTime(0.0001, tk);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, a), tk + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, tk + 0.8 / rate);
    }
  } else if (b.type === 'recirc') {
    f.Q.value = 0.7;
    g.gain.exponentialRampToValueAtTime(0.26 * lvl, at + 0.03);
    g.gain.setTargetAtTime(0.0001, at + 0.04, len / 3);
  } else {
    f.Q.value = 1.1;
    g.gain.exponentialRampToValueAtTime(0.30 * lvl, at + 0.012);
    g.gain.setTargetAtTime(0.0001, at + 0.05, len / 3.2);
  }
  src.start(at); src.stop(at + len + 0.3);
  if (p.gate && boost > 0.55 && sz >= 1) {
    // the wastegate flaps rattling on their seats as the exhaust pressure collapses
    const s2 = ac.createBufferSource(); s2.buffer = buf; s2.loop = true; s2.playbackRate.value = 1.1;
    const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2800; f2.Q.value = 2.5;
    const g2 = ac.createGain(); g2.gain.value = 0.0001;
    s2.connect(f2); f2.connect(g2); g2.connect(out);
    const t0 = at + 0.05, rate = 38 + Math.random() * 10, n = Math.round(0.28 * rate);
    for (let k = 0; k < n; k++) {
      const tk = t0 + k / rate * (1 + k * 0.03), a = 0.22 * p.gate * boost * (1 - k / n);
      g2.gain.setValueAtTime(0.0001, tk);
      g2.gain.exponentialRampToValueAtTime(Math.max(0.001, a), tk + 0.002);
      g2.gain.exponentialRampToValueAtTime(0.0001, tk + 0.012);
    }
    s2.start(t0); s2.stop(t0 + 0.5);
  }
}
function rcBlowOff(car, boost, size) {
  if (!rcSnd || !rcSoundOn) return;
  rcBlowOffAt(rcSnd.ac, rcSnd.master, rcSnd.buf, rcSnd.ac.currentTime, rcTurboProfile(car), boost * (car.bovLevel || 1), size);
}

/* A car going by within a lane's width, heard from inside: a band of noise
   that sweeps down as it passes and is gone in a quarter of a second. */
function rcWhoosh(level) {
  if (!rcSnd || !rcSoundOn) return;
  const s = rcSnd, ac = s.ac, at = ac.currentTime;
  const src = ac.createBufferSource(); src.buffer = s.buf; src.loop = true;
  src.playbackRate.value = 0.7 + Math.random() * 0.3;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
  const g = ac.createGain();
  src.connect(f); f.connect(g); g.connect(s.master);
  const len = 0.26;
  f.frequency.setValueAtTime(900, at);
  f.frequency.exponentialRampToValueAtTime(260, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.09 * level, at + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.start(at); src.stop(at + len + 0.05);
}

// a burst of unburnt fuel going off in the exhaust
function rcPop(strength) {
  if (!rcSnd || !rcSoundOn) return;
  const s = rcSnd, ac = s.ac, car = RC.car;
  const n = 1 + Math.floor(strength * 4);
  for (let i = 0; i < n; i++) {
    const at = ac.currentTime + i * (0.03 + Math.random() * 0.05);
    const src = ac.createBufferSource(); src.buffer = s.buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 160 + Math.random() * 260; bp.Q.value = 1.4;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(1.15 * strength, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.10 + Math.random() * 0.06);
    src.connect(bp); bp.connect(g); g.connect(s.master);
    src.start(at); src.stop(at + 0.22);
    /* The crack on its own is thin: a bang is a sharp noise over a low thump,
       and without the thump it sat under the engine note instead of over it. */
    const thump = ac.createOscillator(); thump.type = 'sine';
    thump.frequency.setValueAtTime(110, at);
    thump.frequency.exponentialRampToValueAtTime(52, at + 0.1);
    const tgain = ac.createGain();
    tgain.gain.setValueAtTime(0.0001, at);
    tgain.gain.exponentialRampToValueAtTime(0.8 * strength, at + 0.006);
    tgain.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    thump.connect(tgain); tgain.connect(s.master);
    thump.start(at); thump.stop(at + 0.2);
    /* And the snap off the end of the pipe. The bang was a thump under a
       midrange crack, both of which live where the engine already is, so it
       was felt rather than heard: the two milliseconds of top end above two
       kilohertz are what carries it over the note. */
    const snap = ac.createBufferSource(); snap.buffer = s.buf; snap.loop = true;
    snap.playbackRate.value = 0.9 + Math.random() * 0.3;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2100;
    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, at);
    sg.gain.exponentialRampToValueAtTime(0.42 * strength, at + 0.002);
    sg.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    snap.connect(hp); hp.connect(sg); sg.connect(s.master);
    snap.start(at); snap.stop(at + 0.09);
  }
}

// an upshift near the top of the revs may light the exhaust; short shifting does not
function rcShiftPop(car) {
  if (car.flameMap) { rcFire(1.4); return; }        // the map fires on every upshift
  const high = rcRpmOf(RC.v, rcRatio(car, RC.gear)) > car.redline * (0.75 - car.flame * 0.20);
  if (high && Math.random() < Math.min(0.96, 0.85 * car.crackle + car.flame * 0.6))
    rcFire(car.crackle + car.flame * 0.5);
}

/* The same event, seen and heard. A flame tune is a map that leaves fuel in
   the exhaust on purpose, so a tuned car does it on a lift a standard one
   would take quietly, the licks are a foot long rather than an inch, and it
   throws enough light to see on the road at night. flameK carries the size,
   because RC.flame is already doing double duty as how long it lasts. */
function rcFire(strength) {
  const k = 1 + (RC.car.flame || 0) * 1.5;
  RC.flame = Math.max(RC.flame, (0.07 + 0.12 * strength) * k);
  /* How long this one has to burn, kept so the drawing can tell how far
     through it is. Without it the fade was measured against a fixed 0.16s,
     and a fully tuned car's flame lasts about a second, so it held full
     strength for the first six sevenths of its life and then cut out. */
  RC.flameT0 = RC.flame;
  RC.flameK = Math.max(RC.flameK || 1, k);
  rcPop(strength * (0.85 + (RC.car.flame || 0) * 0.45));
}

function rcSetSound(on) {
  rcSoundOn = on;
  try { localStorage.setItem('raceSound', on ? 'on' : 'off'); } catch {}
  const b = document.getElementById('rcSound');
  b.textContent = on ? 'Sound on' : 'Sound off';
  b.setAttribute('aria-pressed', String(on));
  if (!on) rcSoundStop();
  else { rcAudioInit(); if (rcAC && rcAC.state === 'suspended') rcAC.resume(); }
}

/* ---- the highway: drawing ----
   Painter's algorithm from the horizon forwards: the road is a strip of quads
   between projected edge points, and everything standing on it is drawn after
   the tarmac, furthest first. The light changes as you drive: a light page
   opens at noon and a dark one at midnight, and the sun goes down or comes up
   a couple of minutes in. */
/* Whether a palette is the night one. It used to be asked as P === RC_NIGHT,
   which stops having an answer once a palette can sit partway between the
   two, so the palettes now say what they are: night is the on or off
   question (are the lamps lit, is the paint dimmed), and dark is how far
   towards night the light has gone, from 0 at noon to 1 at midnight, for
   anything that should fade rather than switch. The weather is carried the
   same way, each 0 to 1: rain is how hard it is falling, cloud how overcast
   it is, and wet how much water is on the road, which is also the grip. */
const rcIsNight = P => !!(P && P.night);

/* Paint seen in failing light. It was darkened by a fixed amount the moment
   night switched on, so with the light changing over a run every car on the
   road, yours included, went from lit to grey in a single frame at dusk. It
   darkens with how dark it is instead, and is exactly what it was at full
   day and at full night. */
const rcDusk = (hex, P, by = 0.42) => (P && P.dark ? rcMix(hex, 0, by * P.dark) : hex);
const RC_DAY = {
  night: false, dark: 0, rain: 0, cloud: 0, wet: 0,
  sky: ['#7fb0db', '#cfdce8'], glow: '#e4ecf2', haze: '#cfdce8',
  sand: ['#d9cfb6', '#d3c8ad'], dune: '#c7bda4',
  road: ['#5b6066', '#565b61'], edge: '#eef0f2', dash: '#eef0f2',
  rumble: ['#b8bcc1', '#8d9298'], pole: '#9aa0a7', lamp: '#c9ced4', shade: 0.30,
  verge: '#c6ba9b', joint: 'rgba(0,0,0,.10)', rail: ['#c3c8ce', '#8e949b'], post: '#6f757c', refl: '#e8eaec'
};
const RC_NIGHT = {
  night: true, dark: 1, rain: 0, cloud: 0, wet: 0,
  sky: ['#0a1020', '#3b2b4e'], glow: '#c4623a', haze: '#4a3340',
  sand: ['#141a20', '#11161c'], dune: '#182029',
  road: ['#23282f', '#1f242b'], edge: '#9aa3ad', dash: '#8b949e',
  rumble: ['#2e343c', '#1c2128'], pole: '#2b3139', lamp: '#ffd9a0', shade: 0.55,
  verge: '#0d1116', joint: 'rgba(0,0,0,.22)', rail: ['#3a414a', '#262b32'], post: '#20252b', refl: '#ffb347'
};

/* ---- the time of day ----
   A whole day is eight minutes of driving. Runs end in a crash every minute or
   three, so anything slower and a light page would never see the sun go
   down; anything faster and dusk is over before anyone has noticed it is
   coming. At this rate an hour is twenty seconds, the sunset takes a little
   over a minute from the first gold to full dark, and the sky changes about
   as fast as a minute hand: visibly, but never while you are looking at it.

   The clock runs on driving, not on the wall: it adds up the time of every
   run, stands still on the start and crash screens, and carries on from one
   run to the next rather than going back to noon each time you hit something.
   It starts from the page's theme when the game is first drawn, and again if
   the theme is changed. */
const RC_DAYLEN = 480;                   // seconds of driving to a full day
/* How dark it has to be before the lamps go on: about twenty to seven, with
   the sun just gone and the sky still orange along the bottom. Everything
   that asks rcIsNight switches here together, the tail lights, the street
   lamps and the dimmed paint, which is when drivers put their lights on. */
const RC_DUSK = 0.5;

let rcClk = 0, rcClkT = 0, rcClkTheme = null, rcClkAt = 0;
function rcClock() {
  const t = RC.t || 0;
  if (t > rcClkT) rcClk += t - rcClkT;  // a reset takes RC.t back to 0, which is not time going backwards
  rcClkT = t;
  return rcClk;
}
function rcHour() {
  const night = rcNight();
  if (night !== rcClkTheme) { rcClkTheme = night; rcClkAt = rcClock(); }
  return ((night ? 0 : 12) + (rcClock() - rcClkAt) * 24 / RC_DAYLEN) % 24;
}

/* The light through the day, by the hour: how dark it is and the colours that
   are not simply a blend of day and night. A sunset is not halfway between
   blue and black, it is orange under violet, so dusk and dawn carry skies of
   their own; anything a key leaves out is day and night mixed by how dark it
   is. Noon and midnight are the old day and night palettes exactly, and so is
   everything from eight to four, and from half past nine to half past three. */
const RC_LIGHT = [
  [0, 1], [3.5, 1],
  [4.75, 0.85, { sky: ['#101a36', '#3a3f6a'], glow: '#7a5a7a', haze: '#3f3a55' }],         // the blue hour
  [5.75, 0.55, { sky: ['#2d4a7c', '#b08aa0'], glow: '#f2a27a', haze: '#a07a85' }],         // dawn, pink
  [6.75, 0.22, { sky: ['#5f8fc4', '#e3c9b4'], glow: '#f6d2a6', haze: '#d8c9bb' }],
  [8, 0], [16, 0],
  [17.25, 0.08, { sky: ['#6c9dcf', '#e6d2ad'], glow: '#f4cf8e', haze: '#e0cfae' }],       // the gold
  [18.25, 0.35, { sky: ['#3f5f92', '#d8946a'], glow: '#ff8f4a', haze: '#c98f72',           // sunset
    sand: ['#9a8670', '#93806a'], verge: '#8d7c62' }],
  [19.25, 0.68, { sky: ['#1a2547', '#6a4266'], glow: '#e2683e', haze: '#71485a' }],       // dusk
  [20.5, 1], [24, 1]
];

/* Colours are blended as numbers: a hex or rgba string becomes [r, g, b, a],
   and a list of them a list of those, so one blend serves every field. */
const rcCol = s => s[0] === '#'
  ? [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1]
  : s.match(/[\d.]+/g).map(Number).concat([1]).slice(0, 4);
const rcPalIn = v => Array.isArray(v) ? v.map(rcPalIn) : typeof v === 'string' ? rcCol(v) : v;
const rcPalMix = (a, b, t) => typeof a === 'number' ? a + (b - a) * t
  : Array.isArray(a) ? a.map((x, i) => rcPalMix(x, b[i], t)) : a;
function rcPalOut(v) {
  if (!Array.isArray(v)) return v;
  if (typeof v[0] !== 'number') return v.map(rcPalOut);
  const [r, g, b] = v.map(x => rcClamp(Math.round(x), 0, 255));
  return v[3] >= 1 ? '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
    : 'rgba(' + r + ',' + g + ',' + b + ',' + +v[3].toFixed(3) + ')';
}
const RC_DAY_N = {}, RC_NIGHT_N = {};
for (const k in RC_DAY) { RC_DAY_N[k] = rcPalIn(RC_DAY[k]); RC_NIGHT_N[k] = rcPalIn(RC_NIGHT[k]); }
const RC_LIGHT_N = RC_LIGHT.map(([hr, dark, over]) => {
  const p = {};
  for (const k in RC_DAY_N) p[k] = over && over[k] ? rcPalIn(over[k]) : rcPalMix(RC_DAY_N[k], RC_NIGHT_N[k], dark);
  p.dark = dark;
  return [hr, p];
});

/* ---- the weather ----
   Rain comes and goes on the same clock as the light. The first shower is
   fifty-five seconds in, so a first drive sees one, and after that every two
   and a half minutes has an even chance of a shower of between thirty-five
   seconds and a minute and a half, light or heavy: wet about a fifth of the
   time. Worked out from the clock with rcHash, not Math.random, so it uses
   none of the random numbers the traffic is seeded from.

   Rain is what is falling, wet is what is on the road. The rain builds over
   twelve seconds, and the road starts to go wet four seconds after it starts,
   taking twenty to get there, so the rain is on the screen before the grip
   goes; it dries for most of a minute after the rain stops. Grip follows wet,
   and so does everything that shows the road is wet, so what you see is the
   grip you have. */
const RC_WXSLOT = 150;
function rcSpell(k) {                   // [start, end, how hard], or nothing
  if (k < 0) return null;
  if (k === 0) return [55, 105, 0.8];
  if (rcHash(k * 13.7 + 17) < 0.5) return null;
  const s = k * RC_WXSLOT + 10 + rcHash(k * 13.7 + 4) * 40;
  return [s, s + 35 + rcHash(k * 13.7 + 5) * 60, 0.45 + rcHash(k * 13.7 + 6) * 0.55];
}
function rcRainAt(t) {
  const q = rcSpell(Math.floor(t / RC_WXSLOT));
  if (!q || t < q[0] || t > q[1]) return 0;
  return q[2] * rcSmooth(Math.min(1, (t - q[0]) / 12, (q[1] - t) / 12));
}
function rcWetAt(t) {
  let wet = 0;
  for (const k of [0, -1]) {
    const q = rcSpell(Math.floor(t / RC_WXSLOT) + k);
    if (!q || t < q[0]) continue;
    const up = rcSmooth(rcClamp((t - q[0] - 4) / 20, 0, 1));
    const dry = t < q[1] ? 1 : rcSmooth(rcClamp(1 - (t - q[1]) / 50, 0, 1));
    wet = Math.max(wet, q[2] * up * dry);
  }
  return wet;
}
/* A wet road has three quarters of the grip of a dry one at the heaviest. At
   0.7 the two fastest cars already cannot hold the tightest bend on the road
   flat out, and overheated tyres can take a fifth off on top of this, so the
   rain stops a little short of that. Most showers are lighter than the
   heaviest and cost less. Tunnels are dry. */
RC_GRIP.push(() => 1 - 0.25 * rcWetAt(rcClock()) * (1 - rcInTunnel(RC.z)));

/* The palette this frame is drawn with. Worked out again only when the light
   has moved a game minute, a third of a second of driving, which is finer
   than any step a colour can show, or the weather has moved a sixty-fourth. */
let rcPalKey = '', rcPalWas = RC_DAY;
function rcPalette() {
  const hr = rcHour(), clk = rcClock();
  const rain = rcRainAt(clk), wet = rcWetAt(clk) * (1 - rcInTunnel(RC.z));
  const cloud = Math.max(rain, wet * 0.6);
  const key = Math.round(hr * 60) + '|' + Math.round(cloud * 64) + '|' + Math.round(wet * 64) + '|' + Math.round(rain * 64);
  if (key === rcPalKey) return rcPalWas;
  rcPalKey = key;
  let i = 0;
  while (i < RC_LIGHT_N.length - 2 && RC_LIGHT_N[i + 1][0] <= hr) i++;
  const [h0, a] = RC_LIGHT_N[i], [h1, b] = RC_LIGHT_N[i + 1];
  const f = rcClamp((hr - h0) / (h1 - h0), 0, 1);
  const dark = rcLerp(a.dark, b.dark, f);
  // the old palettes themselves wherever the light is at either end of the day and it is dry
  const dry = cloud < 0.004 && wet < 0.004;
  if (dry && dark <= 0) return (rcPalWas = RC_DAY);
  if (dry && dark >= 1) return (rcPalWas = RC_NIGHT);
  const N = {};
  for (const k in a) N[k] = rcPalMix(a[k], b[k], f);
  if (!dry) {
    /* Overcast: the sky goes to a grey that is lighter by day and nearly
       black at night, keeping a little of the orange the city puts on the
       cloud. Wet: the tarmac goes much darker, and the ground and the
       paint a little. */
    const grey = (d, n) => rcPalMix(d, n, dark);
    const to = (k, col, t) => { N[k] = Array.isArray(N[k][0]) ? N[k].map(x => rcPalMix(x, col, t)) : rcPalMix(N[k], col, t); };
    N.sky = [rcPalMix(N.sky[0], grey([132, 141, 150, 1], [16, 19, 26, 1]), 0.8 * cloud),
      rcPalMix(N.sky[1], grey([170, 177, 184, 1], [36, 33, 40, 1]), 0.8 * cloud)];
    to('glow', grey([192, 197, 202, 1], [84, 58, 52, 1]), 0.65 * cloud);
    to('haze', grey([166, 173, 180, 1], [44, 40, 47, 1]), 0.7 * cloud);
    const black = [0, 0, 0, 1];
    to('road', black, 0.34 * wet); to('rumble', black, 0.25 * wet);
    to('sand', black, 0.16 * wet); to('dune', black, 0.16 * wet); to('verge', black, 0.18 * wet);
    to('edge', black, 0.12 * wet); to('dash', black, 0.12 * wet);
    to('rail', black, 0.10 * wet); to('post', black, 0.10 * wet);
  }
  const P = {};
  for (const k in N) P[k] = rcPalOut(N[k]);
  P.dark = dark;
  P.night = dark >= RC_DUSK;
  P.rain = rain; P.cloud = cloud; P.wet = wet;
  return (rcPalWas = P);
}

/* Weather and atmosphere, drawn in two passes by rcDraw: under the traffic,
   for what lies on the road (a wet surface and what it reflects), and over
   everything but the HUD, for what is in the air (rain, spray, mist). Both
   are given rcDraw's own projection so they land where the road is. Both do
   nothing while the road is dry. */

/* Soft shapes drawn once and stretched: a puff of spray or cloud, and a streak
   of colour that runs downwards from its top, which is what a light looks
   like reflected in a wet road. Stretching one small canvas costs a fraction
   of building a gradient for every light on every frame. */
const rcWxSprites = new Map();
function rcWxSprite(kind) {
  let cv = rcWxSprites.get(kind);
  if (cv) return cv;
  cv = document.createElement('canvas');
  const c = cv.getContext('2d');
  const blob = { shade: '40,44,52', puff: '228,233,238', puffR: '255,96,72' }[kind];
  if (blob) {
    cv.width = cv.height = 64;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(' + blob + ',1)'); g.addColorStop(0.45, 'rgba(' + blob + ',.55)');
    g.addColorStop(1, 'rgba(' + blob + ',0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  } else {
    const rgb = rcCol({ tail: '#ff3a24', lamp: '#ffc070', blue: '#3b78ff', red: '#ff3b3b' }[kind] || kind).slice(0, 3).join(',');
    cv.width = 24; cv.height = 128;
    const gx = c.createLinearGradient(0, 0, 24, 0);
    gx.addColorStop(0, 'rgba(' + rgb + ',0)'); gx.addColorStop(0.5, 'rgba(' + rgb + ',1)'); gx.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = gx; c.fillRect(0, 0, 24, 128);
    c.globalCompositeOperation = 'destination-in';
    const gy = c.createLinearGradient(0, 0, 0, 128);
    gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.3, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gy; c.fillRect(0, 0, 24, 128);
  }
  rcWxSprites.set(kind, cv);
  return cv;
}

/* The wet road. Water on tarmac is a poor mirror held nearly edge on, so it
   shows the bright sky at the far end of the road and anything lit, smeared
   into long streaks running towards you: the tail lights of everything ahead,
   brake lights by day, and at night the street lamps, whose reflections land
   as far below the road as the lamps stand above it. The tyre tracks in each
   lane, where the water has been pushed aside, stay darker. A tunnel is dry,
   so the wet road stops at its mouth and starts again past its far end. */
function rcAtmosUnder(c, w, h, horizon, P, proj, atZ, camZ) {
  const wet = rcWetAt(rcClock());
  if (wet < 0.02) return;
  const tun = rcTunnelAt(camZ + RC_CAMB);
  let z0 = camZ + 1.5, z1 = camZ + RC_DRAW * RC_SEG - 10;
  if (tun) { if (camZ < tun.s) z1 = Math.min(z1, tun.s); else if (camZ < tun.e) z0 = tun.e; }
  if (z1 < z0 + 2) return;
  const night = rcIsNight(P);

  // the sky in the far road, fading out by twenty metres, nearer than which it is too faint to be worth the pixels
  const glow = rcCol(P.glow), sky = rcCol(P.sky[1]);
  const tint = 'rgba(' + glow.slice(0, 3).map((v, i) => Math.round((v + sky[i]) / 2)).join(',') + ',';
  const zs = Math.max(z0, Math.min(z1 - 1, camZ + 20)), ys = proj(0, zs - camZ, 0).y;
  const g = c.createLinearGradient(0, horizon, 0, Math.max(horizon + 1, ys));
  g.addColorStop(0, tint + (0.55 * wet).toFixed(3) + ')');
  g.addColorStop(0.45, tint + (0.22 * wet).toFixed(3) + ')');
  g.addColorStop(1, tint + '0)');
  c.fillStyle = g;
  c.beginPath();
  const right = [];
  for (let i = 0; i <= 32; i++) {
    const z = zs + (z1 - zs) * Math.pow(i / 32, 2.2), o = atZ(z);
    const l = proj(-0.4, z - camZ, o);
    c.lineTo(l.x, l.y);
    right.push(proj(rcWidth(z) + 0.4, z - camZ, o));
  }
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i].x, right[i].y);
  c.closePath(); c.fill();

  // the tyre tracks, two to a lane, over the near stretch where they can be told apart
  const zt = Math.min(z1, camZ + 160), lanes = Math.max(Math.ceil(rcLanes(z0)), Math.ceil(rcLanes(zt)));
  c.fillStyle = 'rgba(0,0,0,' + (0.10 * wet).toFixed(3) + ')';
  c.beginPath();
  for (let k = 0; k < lanes; k++) {
    for (const side of [-0.85, 0.85]) {
      const near = [], far = [];
      for (let i = 0; i <= 12; i++) {
        const z = z0 + (zt - z0) * Math.pow(i / 12, 1.6), o = atZ(z);
        const x = Math.min(rcLaneX(k) + side, rcWidth(z) - 0.3);
        near.push(proj(x - 0.28, z - camZ, o)); far.push(proj(x + 0.28, z - camZ, o));
      }
      c.moveTo(near[0].x, near[0].y);
      for (const p of near) c.lineTo(p.x, p.y);
      for (let i = far.length - 1; i >= 0; i--) c.lineTo(far[i].x, far[i].y);
      c.closePath();
    }
  }
  c.fill();

  // what is mirrored in it
  const glints = [];
  c.save();
  for (const t of RC.cars) {
    const d = t.z - camZ;
    if (d < 3 || t.z < z0 || t.z > z1) continue;
    const m = RC_SHAPES[t.shape] || RC_SHAPES.sedan;
    const lx = t.x !== undefined ? t.x : rcLaneX(t.lane);
    const p = proj(lx, d, atZ(t.z));
    if (p.y > h + 10 || p.x < -w * 0.5 || p.x > w * 1.5) continue;
    if (!night) {                               // by day, the car itself, darker and blurred
      const sh = m.h * 1.7 * p.s;
      c.globalAlpha = 0.45 * wet;
      c.drawImage(rcWxSprite(rcMix(t.cop ? '#edf0f3' : t.paint, 0, 0.3)), p.x - m.w * 0.6 * p.s, p.y - 0.25 * sh, m.w * 1.2 * p.s, sh);
    }
    const lit = (night ? 0.55 : 0) + (t.brake > 0 ? 0.55 : 0);
    if (lit > 0) {
      const lh = Math.min(1.1, m.h * 0.55), sw = Math.max(3, 0.55 * p.s), sh = (lh * 2.6 + 2 * wet) * p.s;
      for (const sx of t.shape === 'bike' ? [0] : [-1, 1]) glints.push('tail', p.x + sx * m.w * 0.36 * p.s, p.y - 0.2 * sh, sw, sh, lit * wet);
    }
    if (t.cop && !t.parked) {
      const sh = 5.5 * p.s;
      glints.push(Math.floor(RC.t * 5.5) % 2 ? 'red' : 'blue', p.x, p.y - 0.15 * sh, 1.4 * p.s, sh, 0.7 * wet);
    }
  }
  if (night) {                                  // the street lamps, where rcDraw stands them
    const base = Math.floor(camZ / RC_SEG);
    for (let n = 0; n <= RC_DRAW; n++) {
      if ((base + n) % 6) continue;
      const z = (base + n) * RC_SEG;
      if (z - camZ < 2 || z < z0) continue;
      if (z > z1) break;
      const p = proj(rcWidth(z) + 0.5, z - camZ, atZ(z));
      if (p.s < 1.6) break;
      glints.push('lamp', p.x, p.y + 3.6 * p.s, Math.max(3, 1.4 * p.s), 11.7 * p.s, 0.5 * wet);
    }
  }
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < glints.length; i += 6) {
    const sw = glints[i + 3];
    c.globalAlpha = Math.min(1, glints[i + 5]);
    c.drawImage(rcWxSprite(glints[i]), glints[i + 1] - sw / 2, glints[i + 2], sw, glints[i + 4]);
  }
  c.restore();
}

/* The rain itself, as drops in the air in front of the camera rather than
   lines on the screen: each one falls at nine and a half metres a second
   while the car drives into it, and is drawn as the streak it makes in a
   thirtieth of a second. Standing still that is a short line falling
   straight down; at speed the drops come at you out of the vanishing point
   and stretch as they pass, which is the whole sensation of driving fast in
   the rain. Respawned from rcHash rather than Math.random, so the traffic's
   random numbers are untouched. At night the drops are dim except where the
   headlights catch them. */
const RC_DROPS = 600;
const rcDrops = new Float32Array(RC_DROPS * 3);       // x across, height, distance ahead, metres from the camera
let rcDropN = 0, rcDropCam = null;
function rcDrop(i, where) {                             // 0 anywhere, 1 at the far end, 2 at the top
  const k = ++rcDropN;
  rcDrops[i * 3] = (rcHash(k * 1.31 + 0.7) - 0.5) * 30;
  rcDrops[i * 3 + 1] = where === 2 ? 9 : rcHash(k * 2.17 + 1.3) * 9;
  rcDrops[i * 3 + 2] = where === 1 ? 42 + rcHash(k * 3.7 + 2.1) * 6 : 1.5 + rcHash(k * 3.7 + 2.1) * 46;
}
for (let i = 0; i < RC_DROPS; i++) rcDrop(i, 0);

/* What is in the air: spray thrown up behind every car ahead and behind your
   own, a mist that greys out the distance, and the rain. Spray follows the
   water on the road rather than the rain, so it goes on for a while after the
   rain has stopped, and it grows with the speed of the car throwing it. At
   night it is dark except where the tail lights turn it red. */
function rcAtmosOver(c, w, h, horizon, P, proj, atZ, camZ) {
  const clk = rcClock(), out = 1 - rcInTunnel(camZ + RC_CAMB);
  const rain = rcRainAt(clk) * out, wet = rcWetAt(clk) * out;
  if (rain < 0.01) rcDropCam = null;
  if (rain < 0.01 && wet < 0.03) return;
  const night = rcIsNight(P), dark = P.dark || 0;
  const tun = rcTunnelAt(camZ + RC_CAMB);

  if (wet > 0.03) {
    const lift = t => wet * rcClamp(((t.v || 0) - 8) / 25, 0, 1);
    const throwing = RC.cars.filter(t => t.z - camZ > 3 && t.z - camZ < 90 && lift(t) > 0.02
      && !(tun && t.z > tun.s - 2 && t.z < tun.e)).sort((p, q) => q.z - p.z);
    const puff = rcWxSprite('puff'), red = rcWxSprite('puffR');
    const tone = 1 - 0.55 * dark;               // spray is lit by the daylight
    for (const t of throwing) {
      const m = RC_SHAPES[t.shape] || RC_SHAPES.sedan, big = rcHeavy(t.shape) ? 1.5 : 1;
      const sp = lift(t) * big, lx = t.x !== undefined ? t.x : rcLaneX(t.lane);
      for (const sx of t.shape === 'bike' ? [0] : [-1, 1]) for (let j = 0; j < 3; j++) {
        const back = (0.4 + j * 1.2) * big, d = t.z - back - camZ;
        if (d < 1.6) continue;
        const p = proj(lx + sx * m.w * (0.36 + 0.07 * j), d, atZ(t.z - back));
        const r = (0.4 + 0.38 * j) * big * p.s * (1 + 0.1 * Math.sin(RC.t * 13 + j * 2.1 + t.z));
        const ember = night && j === 0;
        c.globalAlpha = Math.min(0.6, 0.30 * sp * (1 - 0.25 * j) * (ember ? 0.8 : tone));
        c.drawImage(ember ? red : puff, p.x - r, p.y - (0.2 + 0.3 * j) * p.s - r * 0.6, 2 * r, 1.2 * r);
      }
    }
    // and your own, off the back wheels, between you and the camera
    const sp = RC.state === 'run' ? wet * rcClamp((RC.v - 8) / 25, 0, 1) : 0;
    if (sp > 0.02) for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) {
      const back = 0.3 + j * 1.0;
      const p = proj(RC.x + sx * 0.8 * (1 + 0.08 * j), RC_CAMB - back, atZ(RC.z - back));
      const r = (0.35 + 0.3 * j) * p.s * (1 + 0.1 * Math.sin(RC.t * 13 + j * 2.1 + sx));
      c.globalAlpha = Math.min(0.5, 0.16 * sp * (1 - 0.25 * j) * tone);
      c.drawImage(puff, p.x - r, p.y - (0.15 + 0.2 * j) * p.s - r * 0.6, 2 * r, 1.2 * r);
    }
    c.globalAlpha = 1;
  }
  if (rain < 0.01) return;

  /* The mist, thickest along the horizon, in the colour of the haze. It stops
     a third of the way down the road, where it would be too thin to see:
     painting the rest of a full screen every frame was most of what the
     rain cost. */
  const hz = 'rgba(' + rcCol(P.haze).slice(0, 3).join(',') + ',', mb = horizon + (h - horizon) * 0.35;
  const g = c.createLinearGradient(0, 0, 0, mb);
  g.addColorStop(0, hz + (0.10 * rain).toFixed(3) + ')');
  g.addColorStop(rcClamp(horizon / mb, 0.05, 0.95), hz + (0.26 * rain).toFixed(3) + ')');
  g.addColorStop(1, hz + '0)');
  c.fillStyle = g; c.fillRect(0, 0, w, mb);

  // the drops: more on a bigger screen, so the density looks the same
  const dt = Math.min(0.05, RC.dt || 1 / 60), v = RC.state === 'run' ? RC.v : 0;
  const n = Math.min(RC_DROPS, Math.round(rain * 380 * rcClamp(w * h / 375000, 0.45, 1.4)));
  const a = proj(RC.camX, 10, 0), F = a.s * 10, camH = rcCamH(), y0 = a.y - camH * a.s, vx = a.x;
  const shift = rcDropCam === null ? 0 : RC.camX - rcDropCam;
  rcDropCam = RC.camX;
  const tau = 1 / 30, fall = 9.5, hx = RC.x - RC.camX;
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];   // far, middle, near, in the headlights
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    let X = rcDrops[o] - shift;
    const Y = rcDrops[o + 1] - fall * dt, Z = rcDrops[o + 2] - v * dt;
    if (Z < 1.2) { rcDrop(i, 1); continue; }
    if (Y < 0) { rcDrop(i, 2); continue; }
    if (X < -15) X += 30; else if (X > 15) X -= 30;
    rcDrops[o] = X; rcDrops[o + 1] = Y; rcDrops[o + 2] = Z;
    const s0 = F / Z, s1 = F / (Z + v * tau);
    const x0 = vx + X * s0, ya = y0 + (camH - Y) * s0;
    let x1 = vx + X * s1, yb = y0 + (camH - Y - fall * tau) * s1;
    // the nearest ones at speed would cross half the screen; a fifth of its height says the same for less painting
    const len = Math.hypot(x1 - x0, yb - ya), most = h * 0.2;
    if (len > most) { x1 = x0 + (x1 - x0) * most / len; yb = ya + (yb - ya) * most / len; }
    if ((ya < 0 && yb < 0) || (x0 < -20 && x1 < -20) || (x0 > w + 20 && x1 > w + 20)) continue;
    let band = Z < 7 ? 2 : Z < 20 ? 1 : 0;
    if (night && Z > RC_CAMB + 1 && Z < RC_CAMB + 45 && Y < 2.4 && Math.abs(X - hx) < 1.1 + 0.2 * (Z - RC_CAMB)) band = 3;
    paths[band].moveTo(x0, ya); paths[band].lineTo(x1, yb);
  }
  const k = rcClamp(h / 450, 0.6, 1.6);
  const col = [rcLerp(226, 150, dark), rcLerp(232, 160, dark), rcLerp(240, 176, dark)].map(Math.round).join(',');
  const alpha = [0.30, 0.40, 0.52].map(x => x * (1 - 0.5 * dark));
  for (let b = 0; b < 4; b++) {
    c.strokeStyle = b === 3 ? 'rgba(255,240,214,.55)' : 'rgba(' + col + ',' + alpha[b].toFixed(3) + ')';
    c.lineWidth = [0.8, 1.1, 1.6, 1.3][b] * k;
    c.stroke(paths[b]);
  }
}

let rcW = 640, rcH = 360, rcDpr = 1;
function rcSize() {
  const box = raceCv.parentElement;
  if (rcFullOn) {
    const w = Math.max(280, box.clientWidth || innerWidth), h = Math.max(190, box.clientHeight || innerHeight);
    // a big monitor at full density is a lot of pixels to paint every frame
    rcDpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)));
    rcW = w; rcH = h;
    raceCv.width = Math.round(w * rcDpr); raceCv.height = Math.round(h * rcDpr);
    raceCv.style.width = w + 'px'; raceCv.style.height = h + 'px';
    return;
  }
  const w = Math.max(280, Math.min(900, box.clientWidth || 640));
  // 16:9 on a phone is a letterbox with no road in it, so a narrow canvas is
  // squarer and shows more of what is coming
  const ratio = w < 420 ? 0.72 : 0.5625;
  const h = Math.round(Math.min(w * ratio, Math.max(190, innerHeight * 0.52)));
  rcDpr = Math.min(devicePixelRatio || 1, 2);
  rcW = w; rcH = h;
  raceCv.width = Math.round(w * rcDpr); raceCv.height = Math.round(h * rcDpr);
  raceCv.style.width = w + 'px'; raceCv.style.height = h + 'px';
}

/* The camera rides above the roof of whatever you chose, not at a fixed
   height: in the Land Cruiser a 2m camera was level with its own roof and you
   could not see the traffic you were about to join. */
function rcCamH() {
  const f = RC_HERO[RC.car.id];
  // low and nearly level, so the car is seen standing on its wheels rather
  // than looked down on: from 2.1 m it read as a roof and a boot lid, squashed
  return Math.max(1.62, (f ? f.h : 1.4) + 0.42);
}

/* ---- what is out there ----
   Three kinds of country, a couple of kilometres of each, crossfading into one
   another so the horizon is not the same line for an entire run. Each one is
   drawn once into an offscreen strip twice the width of the canvas and then
   scrolled: a skyline of sixty buildings with lit windows is not worth
   redrawing sixty times a second to move it two pixels.

   Everything in a strip has to meet itself at the seam, because the strip is
   drawn twice, side by side, and scrolled through. The old strips all started
   and ended at the ground, so every time the seam came round the mountains
   dropped to the horizon and climbed back out of it: the glitch. A range now
   starts at the height it ends at, the dunes use wavelengths that divide into
   the strip exactly, and the buildings are scaled to land on the join. */
const RC_SCENES = ['dunes', 'mountains', 'city'];
const RC_ZONE = 2600;                         // metres of each kind

/* Which one you are in. It used to be a hash per zone, which gave three zones
   of mountains to open with: nobody drove far enough to see a city. Each zone
   now steps one or two along the list, so it is never the same twice running
   and all three come round inside a few kilometres. */
const rcSceneIx = [1];
function rcSceneOf(b) {
  b = Math.max(0, b | 0);
  while (rcSceneIx.length <= b) {
    const k = rcSceneIx.length;
    rcSceneIx.push((rcSceneIx[k - 1] + 1 + Math.floor(rcHash(k * 5 + 41) * 2)) % RC_SCENES.length);
  }
  return RC_SCENES[rcSceneIx[b]];
}

// a ridge line that closes on itself: widths scaled so the last one lands on W
function rcRidge(rnd, seed, W, hb, scale) {
  const p = [];
  let total = 0, i = seed;
  while (total < W) {
    const wide = 40 + rnd(i + 1) * 90;
    p.push({ wide, peak: hb * (0.18 + rnd(i) * 0.55) * scale, valley: hb * (0.05 + rnd(i + 2) * 0.16) * scale });
    total += wide; i += 2;
  }
  const k = W / total;
  for (const q of p) q.wide *= k;
  return p;
}

const rcStrips = new Map();
function rcStrip(kind, night, w, hb) {
  const key = kind + (night ? '-n' : '-d') + w + 'x' + hb;
  let cv = rcStrips.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = w * 2; cv.height = hb;
  const c = cv.getContext('2d');
  const W = w * 2;
  const rnd = (n) => rcHash(n * 1.7 + (kind === 'city' ? 300 : kind === 'mountains' ? 60 : 9));

  if (kind === 'mountains') {
    const ridges = [];
    for (const [seed, col, scale] of [[0, night ? '#1a2230' : '#a9aab4', 1], [50, night ? '#131a26' : '#8e909c', 0.62]]) {
      const p = rcRidge(rnd, seed, W, hb, scale);
      ridges.push(p);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, hb - p[p.length - 1].valley);     // where the range comes back round
      let x = 0;
      for (const q of p) {
        c.lineTo(x + q.wide * 0.5, hb - q.peak);
        x += q.wide;
        c.lineTo(x, hb - q.valley);
      }
      c.lineTo(W, hb); c.lineTo(0, hb); c.closePath(); c.fill();
    }
    // snow, or moonlight, on the tops of the near range
    c.globalAlpha = night ? 0.22 : 0.55;
    c.fillStyle = night ? '#9fb2cc' : '#f4f6f8';
    let x = 0;
    for (const q of ridges[0]) {
      if (q.peak > hb * 0.42) {
        c.beginPath();
        c.moveTo(x + q.wide * 0.5, hb - q.peak);
        c.lineTo(x + q.wide * 0.5 + q.peak * 0.16, hb - q.peak * 0.8);
        c.lineTo(x + q.wide * 0.5 - q.peak * 0.16, hb - q.peak * 0.8);
        c.closePath(); c.fill();
      }
      x += q.wide;
    }
    c.globalAlpha = 1;
  } else if (kind === 'city') {
    /* Two ranks of buildings, the far one hazier and shorter, so the skyline
       has some depth to it rather than being one row of teeth. Widths are
       scaled to fill the strip exactly, so the join falls between buildings.*/
    for (const [rank, col, tall, seed] of [
      [1, night ? '#101722' : '#b3bac4', 0.52, 7],
      [0, night ? '#161f2e' : '#98a2b0', 0.94, 0]]) {
      const b = [];
      let total = 0, i = seed;
      while (total < W) {
        const bw = (rank ? 22 : 16) + rnd(i) * (rank ? 40 : 46);
        b.push({ bw, bh: hb * (0.18 + rnd(i + 1) * tall), mast: rnd(i + 2) > 0.84, i });
        total += bw; i += 3;
      }
      const k = W / total;
      let x = 0;
      for (const q of b) {
        const bw = q.bw * k;
        c.fillStyle = col;
        c.fillRect(x, hb - q.bh, bw - 2.5, q.bh);
        if (q.mast) {
          c.fillRect(x + bw / 2 - 1, hb - q.bh - hb * 0.13, 2, hb * 0.13);
          if (night) {                                // the red light on top of it
            c.fillStyle = 'rgba(255,90,74,.85)';
            c.fillRect(x + bw / 2 - 1.5, hb - q.bh - hb * 0.14, 3, 3);
          }
        }
        if (night && !rank) {                         // windows, a few of them lit
          c.fillStyle = 'rgba(255,214,150,.75)';
          for (let wy = hb - q.bh + 5; wy < hb - 6; wy += 7) {
            for (let wx = x + 3; wx < x + bw - 6; wx += 6) {
              if (rcHash(wx * 3.1 + wy * 7.7) > 0.62) c.fillRect(wx, wy, 2.5, 3);
            }
          }
        } else if (night) {                           // the far rank, just a glow
          c.fillStyle = 'rgba(255,200,140,.10)';
          c.fillRect(x, hb - q.bh, bw - 2.5, q.bh);
        }
        x += bw;
      }
    }
  } else {
    /* Dunes, from two sines. The wavelengths are rounded to a whole number of
       cycles across the strip, which is what makes the far end match the near
       end instead of stepping. */
    const cyc = (f) => Math.max(1, Math.round(f * W / (2 * Math.PI))) * 2 * Math.PI / W;
    const f1 = cyc(0.0075), f2 = cyc(0.021);
    for (const [amp, lift, col] of [
      [hb * 0.22, hb * 0.30, night ? '#182029' : '#c7bda4'],
      [hb * 0.16, hb * 0.12, night ? '#141a20' : '#d3c8ad']]) {
      c.fillStyle = col;
      c.beginPath(); c.moveTo(0, hb);
      for (let x = 0; x <= W; x += 14) {
        c.lineTo(x, hb - lift - Math.sin(x * f1) * amp - Math.sin(x * f2 + 1.3) * amp * 0.4);
      }
      c.lineTo(W, hb); c.closePath(); c.fill();
    }
  }
  rcStrips.set(key, cv);
  return cv;
}

/* The day strip, with the night one laid over it as the light goes. The hills
   and the buildings go dark well before the sky does, as they do: by sunset
   they are silhouettes against it, and the windows come on one by one as the
   night strip fades up. */
function rcBackdrop(c, w, horizon, P, hb) {
  const zone = Math.floor(RC.z / RC_ZONE);
  const into = (RC.z - zone * RC_ZONE) / RC_ZONE;
  const nightA = rcSmooth(rcClamp(((P.dark || 0) - 0.08) / 0.6, 0, 1));
  const mist = 1 - 0.55 * (P.cloud || 0);   // the hills go grey and faint behind the rain
  const draw = (kind, alpha, par) => {
    if (alpha <= 0.01) return;
    const off = ((RC.z * par) % (w * 2) + w * 2) % (w * 2);
    for (const [night, a] of [[false, nightA < 0.999 ? 1 : 0], [true, nightA]]) {
      if (a <= 0.001) continue;
      const strip = rcStrip(kind, night, w, hb);
      c.globalAlpha = alpha * a * mist;
      c.drawImage(strip, -off, horizon - hb);
      c.drawImage(strip, w * 2 - off, horizon - hb);
    }
    c.globalAlpha = 1;
  };
  const par = k => k === 'city' ? 0.06 : k === 'mountains' ? 0.025 : 0.05;
  const here = rcSceneOf(zone), next = rcSceneOf(zone + 1);
  // the last eighth of a zone is spent fading into whatever comes next
  const mix = into > 0.88 ? (into - 0.88) / 0.12 : 0;
  draw(here, 1 - mix, par(here));
  if (mix > 0 && next !== here) draw(next, mix, par(next));
}

/* Sky, sun and moon, the backdrop, and the ground. After dark it is the end of
   a sunset rather than the middle of the night: a warm band along the horizon
   under a violet sky, which is both better looking and more useful, because
   the traffic ahead is silhouetted against it.

   The sun and the moon cross the sky with the clock, rising on the left and
   setting on the right, and go down behind the hills rather than fading out.
   On a phone the readout covers the top right corner, where the sun sits at
   noon, so there they cross the other way. */
function rcSky(c, w, h, horizon, P) {
  const dark = P.dark || 0, cloud = P.cloud || 0, hr = rcHour();
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, P.sky[0]); g.addColorStop(0.55, P.sky[1]); g.addColorStop(1, P.glow);
  c.fillStyle = g; c.fillRect(0, 0, w, horizon + 1);

  const stars = rcSmooth(rcClamp((dark - 0.6) / 0.35, 0, 1)) * (1 - cloud);
  if (stars > 0.01) {
    c.fillStyle = '#e6ecf6';
    for (let i = 0; i < 30; i++) {
      const x = rcHash(i * 7 + 1) * w, y = rcHash(i * 13 + 5) * horizon * 0.62;
      c.globalAlpha = (0.35 + rcHash(i * 3) * 0.5) * stars;
      c.fillRect(x, y, 1.4, 1.4);
    }
    c.globalAlpha = 1;
  }

  const across = k => w < 420 ? w * (1 - k) : w * k;
  const disc = (cx, cy, r, haloIn, col, bite) => {
    const halo = c.createRadialGradient(cx, cy, 0, cx, cy, r * 6);
    halo.addColorStop(0, haloIn); halo.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = halo; c.beginPath(); c.arc(cx, cy, r * 6, 0, 7); c.fill();
    c.fillStyle = col;
    c.beginPath(); c.arc(cx, cy, r, 0, 7);
    if (bite) {                         // what is left of the disc once the bite is out of it
      c.save(); c.clip();
      c.beginPath(); c.rect(cx - r, cy - r, 2 * r, 2 * r);
      c.arc(cx + r * 0.44, cy - r * 0.32, r * 0.92, 0, 7);
      c.fill('evenodd'); c.restore();
    } else c.fill();
  };
  // the sun: noon is where it always was, and it reddens and swells going down
  const up = -Math.cos(hr * Math.PI / 12);
  if (up > -0.1 && cloud < 0.97) {
    c.globalAlpha = 1 - cloud;
    const low = rcSmooth(rcClamp(1 - up / 0.4, 0, 1));
    const r = h * 0.058 * (1 + 0.25 * low);
    disc(across(0.74 + 0.02 * (hr - 12)), horizon * (1 - 0.66 * up), r,
      low ? rcPalOut([255, rcLerp(238, 160, low), rcLerp(190, 90, low), rcLerp(0.55, 0.7, low)]) : 'rgba(255,238,190,.55)',
      low ? rcPalOut([255, rcLerp(243, 176, low), rcLerp(207, 110, low), 1]) : '#fff3cf');
    c.globalAlpha = 1;
  }
  /* The moon, which comes up as the sun goes down. The bite is cut out of it
     rather than painted over it in the colour of the top of the sky, which is
     not the colour of the sky where the moon is and left a dark disc showing. */
  const mup = Math.cos(hr * Math.PI / 12);
  const moon = rcSmooth(rcClamp((dark - 0.3) / 0.6, 0, 1)) * (1 - 0.92 * cloud);
  if (mup > -0.1 && moon > 0.01) {
    const cx = across(0.74 + 0.02 * (hr > 12 ? hr - 24 : hr)), cy = horizon * (1 - 0.7 * mup), r = h * 0.042;
    c.globalAlpha = moon;
    disc(cx, cy, r, 'rgba(214,226,246,.26)', '#dbe4f0', true);
    c.globalAlpha = 1;
  }
  /* Rain cloud: a flat grey sky with nothing in it looks like fog, so the
     overcast has some shape, darker masses low and wide, drifting past as
     slowly as the hills. */
  if (cloud > 0.02) {
    const puff = rcWxSprite('shade');
    c.globalAlpha = 0.30 * cloud * (1 - 0.5 * dark);
    for (let i = 0; i < 9; i++) {
      const cw = w * (0.35 + rcHash(i * 5 + 2) * 0.4), ch = horizon * (0.22 + rcHash(i * 5 + 3) * 0.2);
      const x = ((rcHash(i * 5 + 1) * (w + cw) - RC.z * 0.01) % (w + cw) + w + cw) % (w + cw) - cw;
      c.drawImage(puff, x, horizon * (0.05 + rcHash(i * 5 + 4) * 0.55) - ch / 2, cw, ch);
    }
    c.globalAlpha = 1;
  }

  rcBackdrop(c, w, horizon, P, Math.round(h * 0.30));
  c.fillStyle = P.sand[0]; c.fillRect(0, horizon, w, h - horizon);
}

/* ---- tunnels ----
   One every few kilometres, a few hundred metres long. They are the one place
   on the road where the scenery is close enough to touch, which is why every
   game with a highway in it has them: the walls go past at arm's length and
   the lights strobe overhead, and a hundred looks like two hundred.

   A tunnel is a span of z, worked out from its number, so the road is the same
   every time you drive it and nothing has to be stored. */
const RC_TUN = 3100;                 // metres from one tunnel to the next
const RC_TWALL = 3.6;                // how far out the wall stands, metres
const RC_TROOF = 6.4;                // and how high the ceiling is
const RC_TLAMP = 18;                 // a light every this many metres

function rcTunnel(k) {
  if (k < 0) return null;
  const s = k * RC_TUN + 800 + rcHash(k * 9 + 5) * 1400;
  return { s, e: s + 220 + rcHash(k * 9 + 6) * 430, k };
}
// the tunnel you are in, coming up to, or have just left
function rcTunnelAt(z) {
  const k = Math.floor(z / RC_TUN);
  for (const kk of [k + 1, k, k - 1]) {
    const t = rcTunnel(kk);
    if (t && z > t.s - 800 && z < t.e + 120) return t;
  }
  return null;
}
// 0 outside, 1 well inside: what the light and the sound follow
function rcInTunnel(z) {
  const t = rcTunnelAt(z);
  if (!t || z < t.s || z > t.e) return 0;
  return rcClamp(Math.min(z - t.s, t.e - z) / 30, 0, 1);
}

/* The shell: the two walls, the ceiling, and the block of dark above it that
   takes the sky away. Drawn from the far end back, over the road and under
   the traffic, because everything in a tunnel is inside it. */
function rcTunnelShell(c, pts, base, P, w, h, camZ, at) {
  const t = rcTunnelAt(camZ + RC_CAMB);
  if (!t) return null;
  const night = rcIsNight(P);
  const far = Math.min(t.e, camZ + RC_DRAW * RC_SEG);
  if (far <= camZ + 1) return null;

  // the stretch of segments the tunnel covers, in the units the road is in
  const n0 = Math.max(0, Math.ceil((t.s - base * RC_SEG) / RC_SEG));
  const n1 = Math.min(RC_DRAW, Math.floor((far - base * RC_SEG) / RC_SEG));
  if (n1 <= n0 && camZ + RC_CAMB < t.s) { rcPortal(c, t, P, w, h, at); return t; }


  const band = (inset, outset, y0, y1, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    for (let n = n0; n <= n1; n++) {
      const p = pts[n];
      c.lineTo(p.l.x + (typeof inset === 'function' ? inset(p) : inset) * p.s, p.l.y - y0 * p.s);
    }
    for (let n = n1; n >= n0; n--) {
      const p = pts[n];
      c.lineTo(p.l.x + (typeof outset === 'function' ? outset(p) : outset) * p.s, p.l.y - y1 * p.s);
    }
    c.closePath(); c.fill();
  };
  const L = () => -RC_TWALL, R = p => p.width + RC_TWALL;
  const outside = camZ + RC_CAMB < t.s;
  if (outside) { c.save(); rcMouthPath(c, t, at); c.clip(); }

  // the roof, and enough dark above it to cover the sky out to the far end
  band(L, R, RC_TROOF, 46, night ? '#0a0d12' : '#14181e');
  band(L, R, RC_TROOF - 0.55, RC_TROOF, night ? '#161b22' : '#222831');
  // the walls: grimy below the waist, tiled above it
  for (const [x, lit] of [[L, 0.06], [R, 0]]) {
    band(x, x, 0, RC_TROOF - 0.5, night ? '#242b34' : '#3b434e');
    band(x, x, 1.5, RC_TROOF - 0.5, night ? '#39434f' : '#7d8794');
    band(x, x, RC_TROOF - 1.1, RC_TROOF - 0.5, 'rgba(255,255,255,' + (0.10 + lit).toFixed(2) + ')');
    band(x, x, 0, 0.35, night ? '#11151a' : '#1b2027');      // the kerb along the bottom
  }

  /* The joints between the sections, every five metres, on both walls. This is
     the thing you actually read the speed off inside a tunnel. */
  c.fillStyle = 'rgba(0,0,0,.30)';
  const step = RC.v * (RC.dt || 1 / 60);
  c.globalAlpha = 1 - 0.7 * rcClamp((step / RC_SEG - 0.3) / 0.15, 0, 1);
  for (let d = Math.floor(Math.min(far, camZ + 120) / RC_SEG) * RC_SEG; d > Math.max(t.s, camZ + 1.5); d -= RC_SEG) {
    const wd = rcWidth(d);
    for (const x of [-RC_TWALL, wd + RC_TWALL]) {
      const g = at(d, x);
      if (g.y > h + 60 || g.s < 1.5) continue;
      c.fillRect(g.x - Math.max(1, 0.06 * g.s) / 2, g.y - (RC_TROOF - 0.5) * g.s, Math.max(1, 0.06 * g.s), (RC_TROOF - 0.85) * g.s);
    }
  }
  c.globalAlpha = 1;
  if (outside) { c.restore(); rcPortal(c, t, P, w, h, at); }
  return t;
}

/* The opening, as a path. From outside a tunnel this is the only part of the
   inside you can see, so everything in there is clipped to it: without that,
   the block of dark that stands in for the sky over the tunnel hangs above the
   hill the tunnel goes through, which is what the sail shaped shadow was. */
function rcMouthPath(c, t, at) {
  const wd = rcWidth(t.s);
  const g0 = at(t.s, -RC_TWALL), g1 = at(t.s, wd + RC_TWALL);
  const s = g0.s, y = g0.y;
  c.beginPath();
  c.moveTo(g0.x, y + 0.5 * s);
  c.lineTo(g0.x, y - (RC_TROOF - 1.4) * s);
  c.quadraticCurveTo((g0.x + g1.x) / 2, y - (RC_TROOF + 1.5) * s, g1.x, y - (RC_TROOF - 1.4) * s);
  c.lineTo(g1.x, y + 0.5 * s);
  c.closePath();
  return { s, y, g0, g1 };
}

/* The face: a slab of concrete with that hole in it, drawn as one path with
   the hole wound the other way. */
function rcPortal(c, t, P, w, h, at) {
  const night = rcIsNight(P);
  const g0 = at(t.s, -RC_TWALL);
  if (g0.s < 0.4) return;
  const m = rcMouthPath(c, t, at);          // leaves the hole as the current path
  const s = m.s, y = m.y;
  /* A headwall, not a hoarding. It used to run seventy metres out either side
     and thirty up, which from a hundred metres back is a sheet of grey across
     the entire sky with a letterbox in it: the mountains, the sun and the road
     ahead all went behind it. The dark inside the tunnel is clipped to the
     mouth now, so the face only has to be the size a face is. */
  c.save();
  c.beginPath();
  c.moveTo(m.g0.x - 15 * s, y + 1.2 * s); c.lineTo(m.g0.x - 9.5 * s, y - 12 * s);
  c.lineTo(m.g1.x + 9.5 * s, y - 12 * s); c.lineTo(m.g1.x + 15 * s, y + 1.2 * s);
  c.closePath();
  c.moveTo(m.g0.x, y + 0.5 * s);
  c.lineTo(m.g0.x, y - (RC_TROOF - 1.4) * s);
  c.quadraticCurveTo((m.g0.x + m.g1.x) / 2, y - (RC_TROOF + 1.5) * s, m.g1.x, y - (RC_TROOF - 1.4) * s);
  c.lineTo(m.g1.x, y + 0.5 * s);
  c.closePath();
  c.fillStyle = night ? '#1b212a' : '#626974';
  c.fill('evenodd');
  // a coping along the top of it, and the lip around the opening
  c.fillStyle = night ? '#141a22' : '#4e555f';
  c.beginPath();
  c.moveTo(m.g0.x - 9.9 * s, y - 12 * s); c.lineTo(m.g1.x + 9.9 * s, y - 12 * s);
  c.lineTo(m.g1.x + 9.5 * s, y - 10.8 * s); c.lineTo(m.g0.x - 9.5 * s, y - 10.8 * s);
  c.closePath(); c.fill();
  c.lineWidth = Math.max(1, 0.3 * s);
  c.strokeStyle = night ? '#2b323c' : '#7e858f';
  rcMouthPath(c, t, at); c.stroke();
  c.restore();
}

/* What it looks like in there: the dark, the lights going over, and the hole
   of daylight at the far end. Drawn after the cars, so they are in the dark
   with you and the lights fall on them. */
function rcTunnelLight(c, t, P, w, h, camZ, at, horizon) {
  if (!t) return;
  const deep = rcInTunnel(camZ + RC_CAMB);
  const night = rcIsNight(P);
  if (deep > 0) {
    c.fillStyle = 'rgba(2,4,9,' + (deep * (night ? 0.34 : 0.54)).toFixed(3) + ')';
    c.fillRect(0, 0, w, h);
  }
  /* The lights: a bar on the ceiling every eighteen metres, and its pool.

     The glow was a fixed opacity over a radius in world metres, so the lamp
     passing overhead had a halo the height of the screen at nearly half
     opacity: four times a second the whole view went white. The radius is
     capped in pixels now and each lamp fades out over the last twenty metres,
     which is where it is overhead and out of shot anyway. */
  const end = Math.min(t.e, camZ + 240);
  for (let d = Math.floor(end / RC_TLAMP) * RC_TLAMP; d > Math.max(t.s, camZ + 1); d -= RC_TLAMP) {
    const wd = rcWidth(d), g = at(d, wd / 2);
    if (g.y > h + 40 || g.s < 1.2) continue;
    const near = rcClamp((d - camZ - 5) / 20, 0, 1);
    if (near <= 0.02) continue;
    const bw = 2.6 * g.s, by = g.y - (RC_TROOF - 0.35) * g.s;
    const gr = Math.min(6 * g.s, h * 0.16);
    const gl = c.createRadialGradient(g.x, by, 0, g.x, by, gr);
    gl.addColorStop(0, 'rgba(255,228,170,' + (0.15 * near).toFixed(3) + ')');
    gl.addColorStop(1, 'rgba(255,228,170,0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(g.x, by, gr, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,240,205,' + (0.62 * near).toFixed(3) + ')';
    c.fillRect(g.x - bw / 2, by - 0.10 * g.s, bw, Math.max(1, 0.20 * g.s));
    // what it throws on the road below
    const p = at(d, wd / 2);
    const pr = Math.min(9 * p.s, h * 0.55);
    const pool = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, pr);
    pool.addColorStop(0, 'rgba(255,225,170,' + (0.075 * near).toFixed(3) + ')');
    pool.addColorStop(1, 'rgba(255,225,170,0)');
    c.save(); c.translate(p.x, p.y); c.scale(1, 0.34); c.translate(-p.x, -p.y);
    c.fillStyle = pool; c.beginPath(); c.arc(p.x, p.y, pr, 0, 7); c.fill();
    c.restore();
  }
  // daylight at the far end, which is what you aim at
  const out = t.e - (camZ + RC_CAMB);
  if (out > 20 && out < 520 && deep > 0.2) {
    const wd = rcWidth(t.e), g = at(t.e, wd / 2);
    const r = Math.max(6, 5 * g.s);
    const gl = c.createRadialGradient(g.x, g.y - RC_TROOF * 0.5 * g.s, 0, g.x, g.y - RC_TROOF * 0.5 * g.s, r);
    const tint = night ? 'rgba(150,120,170,' : 'rgba(235,240,248,';
    gl.addColorStop(0, tint + (0.34 * deep).toFixed(2) + ')');
    gl.addColorStop(1, tint + '0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(g.x, g.y - RC_TROOF * 0.5 * g.s, r, 0, 7); c.fill();
  }
}

/* The road, as a handful of long strips rather than six quads a segment, plus
   the things along it that tell you how fast you are going.

   Speed is read from what streams past close to you, so everything here is at
   the spacing it has on a real motorway rather than the length of a segment.
   The lane lines were 20 m dashes with 20 m gaps, which pass so rarely that
   200 km/h looked like a crawl; they are 3 m dashes every 12 m now. There is a
   crash barrier with a post every 4 m, the concrete has a joint every 5 m and
   patches of an uneven length, and the ground either side is in bands too, so
   the whole lower half of the view moves rather than two white lines.

   at(z, x) projects a point on the road: z in world metres, x across it. */
const RC_DASH = 12, RC_DASHL = 3, RC_POST = 4, RC_RAIL = 2.2;

function rcRoad(c, pts, base, P, w, h, near, at, camZ) {
  const strip = (inset, outset, fill, lift0, lift1, last) => {
    const top = last === undefined ? RC_DRAW : last;
    c.fillStyle = fill;
    c.beginPath();
    for (let n = 0; n <= top; n++) {
      const p = pts[n];
      c.lineTo(p.l.x + (typeof inset === 'function' ? inset(p) : inset) * p.s, p.l.y - (lift0 || 0) * p.s);
    }
    for (let n = top; n >= 0; n--) {
      const p = pts[n];
      c.lineTo(p.l.x + (typeof outset === 'function' ? outset(p) : outset) * p.s, p.l.y - (lift1 || 0) * p.s);
    }
    c.closePath(); c.fill();
  };
  const reach = Math.min(near, RC_DRAW - 1);
  /* On a slow device at 30 frames a second, 300 km/h moves the road 2.8 m a
     frame, more than half the spacing of the posts, and they would seem to
     roll backwards like a wagon wheel. Anything that close to that point
     fades back rather than strobing. */
  const step = RC.v * (RC.dt || 1 / 60);
  const steady = gap => 1 - 0.65 * rcClamp((step / gap - 0.3) / 0.15, 0, 1);

  // the ground either side, in bands of an uneven length
  c.fillStyle = P.verge;
  for (let n = reach; n >= 0; n--) {
    if (rcHash((base + n) * 0.71 + 9) < 0.5) continue;
    const a = pts[n], b = pts[n + 1];
    if (a.l.y - b.l.y < 0.4) continue;
    c.fillRect(0, b.l.y, w, a.l.y - b.l.y + 0.6);
  }

  strip(-2.8, p => p.width + 2.8, P.rumble[1]);          // the shoulders
  strip(0, p => p.width, P.road[1]);                     // tarmac
  // patches of newer surface, each a segment or a few long
  c.fillStyle = P.road[0];
  for (let n = reach; n >= 0; n--) {
    if (rcHash((base + n) * 1.37 + 3) < 0.55) continue;
    const a = pts[n], b = pts[n + 1];
    c.beginPath();
    c.moveTo(a.l.x, a.l.y); c.lineTo(a.l.x + a.width * a.s, a.l.y);
    c.lineTo(b.l.x + b.width * b.s, b.l.y); c.lineTo(b.l.x, b.l.y);
    c.closePath(); c.fill();
  }
  // and a joint across the slab every segment, where it is close enough to see
  c.fillStyle = P.joint;
  c.globalAlpha = steady(RC_SEG);
  for (let n = reach; n >= 1; n--) {
    const a = pts[n];
    if (a.s < 10) continue;
    c.fillRect(a.l.x, a.l.y - Math.max(1, 0.05 * a.s), a.width * a.s, Math.max(1, 0.05 * a.s));
  }
  c.globalAlpha = 1;
  strip(0.06, 0.26, P.edge);                             // edge lines
  strip(p => p.width - 0.26, p => p.width - 0.06, P.edge);

  /* Lane lines. Past about 60 m a 3 m dash is under a pixel tall and would
     only flicker, so out there it is drawn as what it looks like: a faint
     continuous line. The dashes take over as they come close enough to be
     told apart. */
  const lanesAt = z => rcWidth(z) / RC_LANE;
  const FAR = 70;
  c.fillStyle = P.dash;
  for (let n = reach; n >= 0; n--) {
    const a = pts[n], b = pts[n + 1];
    if (a.az - camZ < FAR - 10) break;
    const lanes = a.width / RC_LANE;
    for (let k = 1; k < Math.ceil(lanes); k++) {
      const fade = Math.min(1, (lanes - k) * 2.2) * 0.35 * rcClamp((a.az - camZ - FAR + 10) / 10, 0, 1);
      if (fade <= 0.03) continue;
      c.globalAlpha = fade;
      c.beginPath();
      c.moveTo(a.l.x + (k * RC_LANE - 0.08) * a.s, a.l.y);
      c.lineTo(a.l.x + (k * RC_LANE + 0.08) * a.s, a.l.y);
      c.lineTo(b.l.x + (k * RC_LANE + 0.08) * b.s, b.l.y);
      c.lineTo(b.l.x + (k * RC_LANE - 0.08) * b.s, b.l.y);
      c.closePath(); c.fill();
    }
  }
  const z0 = camZ + 2;
  for (let d = Math.floor((camZ + FAR) / RC_DASH) * RC_DASH; d + RC_DASHL > z0; d -= RC_DASH) {
    const za = Math.max(d, z0), zb = d + RC_DASHL;
    const lanes = lanesAt(d);
    const dist = rcClamp((camZ + FAR - d) / 10, 0, 1);
    for (let k = 1; k < Math.ceil(lanes); k++) {
      const fade = Math.min(1, (lanes - k) * 2.2) * dist;
      if (fade <= 0.03) continue;
      const x = k * RC_LANE;
      const p = at(za, x - 0.08), q = at(za, x + 0.08), r = at(zb, x + 0.08), t = at(zb, x - 0.08);
      c.globalAlpha = fade;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.lineTo(r.x, r.y); c.lineTo(t.x, t.y);
      c.closePath(); c.fill();
    }
  }
  c.globalAlpha = 1;

  /* The crash barrier, where the game has always put the wall. The posts go
     by every 4 m, which is the thing that says 200 km/h more than anything:
     fourteen of them a second. Every fifth carries a reflector, which is all
     you see of them at night until the lights reach them. */
  const railIn = p => -RC_RAIL, railOut = p => p.width + RC_RAIL;
  const zMax = camZ + 140, lit = [];
  c.fillStyle = P.post;
  c.globalAlpha = steady(RC_POST);
  for (let d = Math.floor(zMax / RC_POST) * RC_POST; d > camZ + 1.5; d -= RC_POST) {
    const wd = rcWidth(d);
    for (const x of [-RC_RAIL - 0.05, wd + RC_RAIL + 0.05]) {
      const g = at(d, x);
      if (g.y > h + 40) continue;
      const pw = Math.max(1, 0.12 * g.s);
      c.fillRect(g.x - pw / 2, g.y - 0.72 * g.s, pw, 0.72 * g.s);
      if (Math.round(d / RC_POST) % 5 === 0) lit.push(g);
    }
  }
  c.globalAlpha = 1;
  // the rail itself, a pressed steel band with the shadow of its lower fold
  let last = 0;
  for (let n = 0; n <= RC_DRAW; n++) if (pts[n].s > 1.2) last = n;
  for (const rx of [railIn, railOut]) {
    strip(rx, rx, P.rail[0], 0.78, 0.52, last);
    strip(rx, rx, P.rail[1], 0.60, 0.52, last);
  }
  c.fillStyle = P.refl;
  for (const g of lit) {
    const rs = Math.max(1, 0.09 * g.s);
    c.fillRect(g.x - rs / 2, g.y - 0.70 * g.s, rs, rs);
  }
}

/* The body behind the back panel. It used to be one quad for the roof and one
   for a flank, both at full height and full width for the whole length of the
   car, which is a box: no windscreen, no bonnet, nothing to say which end is
   the front. Each body is now a side profile, a handful of stations from the
   back panel to the nose, each with a height, a width and what that stretch of
   the car is. Every station is projected at its own distance, so the cabin
   narrows and the bonnet drops in true perspective, and the roof, the glass
   and the bonnet are shaded as the separate surfaces they are.

   [along the length, height as a share of h, width as a share of w, surface] */
const RC_SALOON = [[0, 1, .72, 'roof'], [.16, 1, .78, 'roof'], [.46, .99, .76, 'glass'],
  [.62, .73, .97, 'bonnet'], [.93, .70, .93, 'nose'], [1, .58, .76]];
const RC_PROF = {
  sedan: RC_SALOON,
  police: RC_SALOON,
  coupe: [[0, 1, .70, 'roof'], [.13, 1, .76, 'roof'], [.40, .99, .74, 'glass'],
    [.58, .73, .97, 'bonnet'], [.92, .70, .93, 'nose'], [1, .58, .76]],
  wedge: [[0, .95, .56, 'roof'], [.10, .91, .70, 'roof'], [.26, 1, .64, 'roof'], [.44, .98, .60, 'glass'],
    [.60, .66, .96, 'bonnet'], [.92, .60, .88, 'nose'], [1, .48, .66]],
  porsche: [[0, .98, .64, 'roof'], [.14, .94, .74, 'roof'], [.32, 1, .66, 'roof'], [.50, .97, .62, 'glass'],
    [.68, .70, .94, 'bonnet'], [.92, .64, .86, 'nose'], [1, .53, .70]],
  hatch: [[0, 1, .80, 'roof'], [.14, 1, .82, 'roof'], [.48, .99, .80, 'glass'],
    [.64, .72, .97, 'bonnet'], [.93, .69, .93, 'nose'], [1, .56, .76]],
  suv: [[0, 1, .92, 'roof'], [.20, 1, .94, 'roof'], [.60, 1, .92, 'glass'],
    [.74, .80, .98, 'bonnet'], [.95, .78, .94, 'nose'], [1, .66, .80]],
  van: [[0, 1, 1, 'roof'], [.30, 1, 1, 'roof'], [.66, 1, .98, 'glass'],
    [.80, .86, .96, 'bonnet'], [.96, .84, .92, 'nose'], [1, .72, .80]],
  pickup: [[0, 1, .76, 'roof'], [.28, 1, .78, 'roof'], [.52, .99, .76, 'glass'],
    [.68, .80, .98, 'bonnet'], [.94, .78, .94, 'nose'], [1, .66, .82]],
  truck: [[0, 1, 1, 'roof'], [.98, 1, 1, 'nose'], [1, .97, .96]],
  bus: [[0, 1, 1, 'roof'], [.92, 1, .99, 'glass'], [.97, .97, .96, 'nose'], [1, .86, .90]]
};

// a station part way to the next, for pillars that do not sit on one
function rcMid(a, b, f) {
  const o = {};
  for (const k of ['x', 'y', 's', 't', 'l', 'r', 'ml', 'mr', 'bl', 'br', 'sh', 'topH'])
    o[k] = rcLerp(a[k], b[k], f);
  return o;
}

// the tones of one paint colour, made once rather than per car per frame
const rcTones = new Map();
function rcToneSet(paint, night) {
  const key = paint + (night ? 'n' : 'd');
  let t = rcTones.get(key);
  if (!t) {
    t = {
      roof: rcMix(paint, night ? 40 : 255, night ? 0.22 : 0.16),
      bonnet: rcMix(paint, night ? 40 : 255, night ? 0.14 : 0.26),
      nose: rcMix(paint, 0, night ? 0.40 : 0.14),
      flank: rcMix(paint, 0, night ? 0.46 : 0.34),
      shoulder: rcMix(paint, night ? 90 : 255, night ? 0.16 : 0.22),
      sill: rcMix(paint, 0, night ? 0.62 : 0.50),
      shut: rcMix(paint, 0, night ? 0.70 : 0.46),
      glass: night ? '#0e131b' : '#2f3c4c',
      cabin: night ? '#07090d' : '#161b22'
    };
    rcTones.set(key, t);
  }
  return t;
}

/* The car in plan. Every station's lower body was the same 97% of the width
   for the whole length, which is a crate with a roof shaped on top of it, and
   it showed the moment the camera came off the centreline: one flat grey
   parallelogram down the side. What says car from behind and a little to one
   side is the way the body pulls in towards the nose and tucks in again round
   the back corners, and the fact that the side is two surfaces rather than
   one. This is the plan view, as a share of the full width. */
function rcPlan(u) {
  return 1 - 0.09 * Math.pow(Math.max(0, 0.13 - u) / 0.13, 1.7)
           - 0.22 * Math.pow(Math.max(0, u - 0.68) / 0.32, 1.8);
}
// the widest line up the body, which on nearly everything is about here
const RC_SHOULDER = 0.42;

function rcVolume(c, prof, mw, mh, len, at, paint, P, vx) {
  const p0 = at(0);
  if (p0.s < 4) return;
  const night = rcIsNight(P);
  const T = rcToneSet(paint, night);
  const hw = mw / 2;
  const st = [];
  for (const [u, top, k, kind] of prof) {
    const q = at(u * len);
    /* The widest line is never inside the roof. Taking the plan on its own put
       it there over the last third of the nose, where these profiles carry more
       width at the top than the plan allows at the waist, and the flank then
       folded back through itself: a notched dark box hanging off the front
       corner.

       And the back of the car is not this shape's job at all: it is the
       sprite's, drawn flat and in full detail over the top of this. A profile
       is a set of proportions and a sprite is a drawing of a particular car,
       so the corner of the proportions stood outside the drawing and a slab of
       roof or glasshouse appeared alongside the wing the moment the camera
       came off the centreline. The extrusion starts inside the sprite and
       opens out to its full size over the first eighty centimetres, where
       there is a sprite in front of it to hide the difference. */
    const out = Math.min(1, u / 0.14);
    const wide = 0.87 + 0.13 * out, tall = 0.93 + 0.07 * out;
    const topH = top * mh * tall, kk = Math.max(k, 0.99 * rcPlan(u)) * wide;
    st.push({ x: q.x, y: q.y, s: q.s, kind, topH,
      sh: Math.min(RC_SHOULDER * mh, topH * 0.8),
      t: q.y - topH * q.s,
      l: q.x - hw * k * wide * q.s, r: q.x + hw * k * wide * q.s,
      ml: q.x - hw * kk * q.s, mr: q.x + hw * kk * q.s,
      bl: q.x - hw * kk * 0.90 * q.s, br: q.x + hw * kk * 0.90 * q.s });
  }
  const last = st[st.length - 1];
  if (last.y >= p0.y) return;
  const fine = p0.s > 9;

  const right = p0.x < vx;
  const side = right ? 'r' : 'l', mid = right ? 'mr' : 'ml', low = right ? 'br' : 'bl';
  c.save();
  c.lineWidth = 1; c.lineJoin = 'round';
  /* A hairline stroke in the fill's own colour, which closes the gap between
     two facets that share an edge and takes the stair steps off the outline.
     Cars are small on the screen and a one pixel jag down a roof line is the
     difference between a car and a cardboard cut out of one. */
  const ink = fill => { c.fillStyle = fill; c.strokeStyle = fill; c.fill(); c.stroke(); };
  // where a point at height hgt up the flank lands, on the side we can see
  const flankAt = (q, hgt) => {
    const y = q.y - hgt * q.s;
    if (hgt <= q.sh) return [rcLerp(q[low], q[mid], q.sh > 0 ? hgt / q.sh : 1), y];
    if (q.topH <= q.sh + 0.01) return [q[mid], y];
    return [rcLerp(q[mid], q[side], (hgt - q.sh) / (q.topH - q.sh)), y];
  };

  // what it is standing on, so it is a car on a road rather than over one
  if (fine) {
    c.globalAlpha = night ? 0.32 : 0.26;
    c.fillStyle = '#000';
    c.beginPath();
    for (const q of st) c.lineTo(q.bl - 0.09 * hw * q.s, q.y + 0.03 * q.s);
    for (let i = st.length - 1; i >= 0; i--) c.lineTo(st[i].br + 0.09 * hw * st[i].s, st[i].y + 0.03 * st[i].s);
    c.closePath(); c.fill();
    c.globalAlpha = 1;
  }

  /* The flank away from the camera, as the two surfaces it really is: sills
     leaning out and up to the widest line, and above that the doors and the
     glasshouse leaning back in. They take different light, which is the whole
     point: one quad from the ground to the roof was a flat side however
     carefully the top of it was drawn. */
  c.beginPath();
  for (const q of st) c.lineTo(q[side], q.t);
  for (let i = st.length - 1; i >= 0; i--) c.lineTo(st[i][mid], st[i].y - st[i].sh * st[i].s);
  c.closePath(); ink(T.flank);
  c.beginPath();
  for (const q of st) c.lineTo(q[mid], q.y - q.sh * q.s);
  for (let i = st.length - 1; i >= 0; i--) c.lineTo(st[i][low], st[i].y);
  c.closePath(); ink(T.sill);

  if (fine) {
    // and the light along the fold between them
    c.beginPath();
    for (const q of st) c.lineTo(q[mid], q.y - (q.sh + 0.05 * mh) * q.s);
    for (let i = st.length - 1; i >= 0; i--) c.lineTo(st[i][mid], st[i].y - st[i].sh * st[i].s);
    c.closePath(); ink(T.shoulder);

    const n = st.findIndex(q => q.kind === 'bonnet');
    // wheels, where the arches are, seen along the flank
    if (n > 0) {
      for (const u of [0.17, 0.80]) {
        const a = at((u - 0.075) * len), b = at((u + 0.075) * len);
        const wa = hw * 0.93 * rcPlan(u - 0.075), wb = hw * 0.93 * rcPlan(u + 0.075);
        const xa = right ? a.x + wa * a.s : a.x - wa * a.s;
        const xb = right ? b.x + wb * b.s : b.x - wb * b.s;
        c.fillStyle = '#101317';
        c.beginPath();
        c.moveTo(xa, a.y); c.lineTo(xa, a.y - 0.64 * a.s);
        c.lineTo(xb, b.y - 0.64 * b.s); c.lineTo(xb, b.y);
        c.closePath(); c.fill();
        // the lip of the arch over it, which is what says wheel at this size
        c.fillStyle = T.sill;
        c.beginPath();
        c.moveTo(xa, a.y - 0.64 * a.s); c.lineTo(xa, a.y - 0.78 * a.s);
        c.lineTo(xb, b.y - 0.78 * b.s); c.lineTo(xb, b.y - 0.64 * b.s);
        c.closePath(); c.fill();
      }
      /* The side windows: from the beltline, which is the height of the
         scuttle, up to just under the roof, running forward to meet the base
         of the screen. Nothing says car rather than crate like a glasshouse. */
      const belt = prof[n][1] * mh;
      const tops = [], bots = [];
      // roof down: the top of the door is the top of the body, and a run of
      // window glass along the side of it was the dark wedge on the Lexus
      const open = prof.some(q => q[3] === 'cabin');
      /* The glasshouse starts at the pillar behind the door, not at the back
         panel. Running it all the way to the rear corner hung a pane of dark
         glass in the air above the boot lid, which on a fastback is where the
         body has already stopped. */
      for (let i = 1; !open && i <= n; i++) {
        const q = st[i];
        if (q.topH <= belt + 0.05) { tops.push(flankAt(q, belt)); continue; }
        tops.push(flankAt(q, q.topH - 0.07 * mh));
        bots.unshift(flankAt(q, belt + 0.02 * mh));
      }
      if (bots.length) {
        // and it closes on the pillar, which rakes down to the beltline
        tops.unshift(flankAt(rcMid(st[0], st[1], 0.72), belt + 0.03 * mh));
        c.beginPath();
        for (const p of tops) c.lineTo(p[0], p[1]);
        for (const p of bots) c.lineTo(p[0], p[1]);
        c.closePath(); ink(T.glass);
      }
      /* The door shuts, once it is close enough for them to be a line rather
         than a smudge. Taken between two neighbouring stations rather than
         from a share of the length, so they land on the surface however the
         profile bulges between them. */
      if (p0.s > 34) {
        c.strokeStyle = T.shut; c.lineWidth = 1;
        for (const [i, f] of [[1, 0.55], [2, 0.45]]) {
          if (i + 1 > n) continue;
          const q = rcMid(st[i], st[i + 1], f);
          const a = flankAt(q, 0.07 * mh), b = flankAt(q, Math.min(belt, q.topH) - 0.02 * mh);
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        }
        c.lineWidth = 1;
      }
    }
  }

  // the top surfaces, drawn from the nose back so a fold is painted correctly
  if (!fine) {
    c.beginPath();
    for (const q of st) c.lineTo(q.l, q.t);
    for (let i = st.length - 1; i >= 0; i--) c.lineTo(st[i].r, st[i].t);
    c.closePath(); ink(T.roof);
    c.restore();
    return;
  }
  for (let i = st.length - 2; i >= 0; i--) {
    const a = st[i], b = st[i + 1];
    c.beginPath();
    c.moveTo(a.l, a.t); c.lineTo(a.r, a.t); c.lineTo(b.r, b.t); c.lineTo(b.l, b.t);
    c.closePath(); ink(T[a.kind] || T.roof);
    if (a.kind === 'glass') {                 // sky caught in the screen
      c.fillStyle = night ? 'rgba(150,120,170,.10)' : 'rgba(210,228,245,.20)';
      c.beginPath();
      c.moveTo(rcLerp(a.l, a.r, 0.18), a.t); c.lineTo(rcLerp(a.l, a.r, 0.42), a.t);
      c.lineTo(rcLerp(b.l, b.r, 0.30), b.t); c.lineTo(rcLerp(b.l, b.r, 0.10), b.t);
      c.closePath(); c.fill();
    }
  }

  // door mirrors, just ahead of the base of the screen
  /* The door mirror, on the side you can see and only that side: drawing the
     far one as well put a slab of body colour out beyond the roof line where
     nothing should be, which from behind is the single thing that reads worst.
     A mirror is a hand's width, so it is kept to one. */
  const sc = st.find(q => q.kind === 'bonnet');
  if (sc && sc.s > 20) {
    const i = st.indexOf(sc), g = st[i - 1];
    const y1 = sc.t - 0.05 * mh * sc.s, y0 = y1 - 0.085 * mh * sc.s;
    const ext = Math.min(0.10 * hw * sc.s, 0.10 * hw * 40);
    const x = right ? rcLerp(g.r, sc.r, 0.75) : rcLerp(g.l, sc.l, 0.75);
    const dx = right ? 1 : -1;
    c.fillStyle = T.flank;
    c.beginPath();
    c.moveTo(x, y1); c.lineTo(x + dx * ext, y1 - 0.02 * mh * sc.s);
    c.lineTo(x + dx * ext, y0); c.lineTo(x + dx * ext * 0.2, y0);
    c.closePath(); c.fill();
  }
  c.restore();
}

function rcDraw() {
  const c = rcC, w = rcW, h = rcH;
  const P = rcPalette();
  /* The lens widens a little as the speed builds, which stretches everything
     near the edges and makes it stream past faster, and the camera picks up
     the road through its mount. The buzz is tied to distance travelled, not
     to time, so it quickens with the speed the way the real thing does. */
  const fast = rcClamp((RC.v - 15) / 60, 0, 1);
  /* It kept widening only up to about 270 km/h and by 13%, so between there
     and 300 and more nothing changed and the traffic you were passing at
     twice its speed seemed to hang in front of you. Now it keeps going to
     about 330, by a fifth in all: the near road and the cars on it stream
     past the edges the faster you go. */
  const vast = rcClamp((RC.v - 15) / 77, 0, 1);
  const FOC = w * 0.92 * (1 - 0.20 * rcSmooth(vast));
  const camH = rcCamH();
  const camZ = RC.z - RC_CAMB;
  const shake = RC.shake * (RC.state === 'crash' ? 9 : 1.6);
  const buzz = RC.state === 'crash' ? 0 : fast * fast * 0.9 * (h / 360);
  const sx0 = shake ? (Math.random() - 0.5) * shake : 0;
  const sy0 = (shake ? (Math.random() - 0.5) * shake : 0)
    + buzz * (0.6 * Math.sin(RC.z * 2.3) + 0.4 * Math.sin(RC.z * 5.3 + 1));
  const horizon = Math.round(h * 0.42) + sy0;

  c.setTransform(rcDpr, 0, 0, rcDpr, 0, 0);
  c.clearRect(0, 0, w, h);
  rcSky(c, w, h, horizon, P);

  const vx = w / 2 - (RC.camYaw || 0) * FOC + sx0;   // where the camera is looking
  const proj = (xr, zw, off) => {
    const s = FOC / Math.max(zw, 1.4);
    return { x: vx + (xr - RC.camX + off) * s, y: horizon + camH * s + sy0, s };
  };

  /* How far the road has wandered sideways by the time it reaches each
     segment, integrated from the camera rather than from the segment boundary
     behind it. Anchoring it to the boundary meant the whole road ahead was
     rebuilt from a point that jumps back five metres every time one goes by,
     and everything drawn on it stepped sideways by up to six pixels twice a
     segment: at speed, about eleven times a second. That was the jitter.

     Second order steps, because curvature is an acceleration: over a step the
     offset gains slope*ds plus half the curvature times ds squared. */
  const base = Math.floor(camZ / RC_SEG);
  const offs = new Float64Array(RC_DRAW + 2);
  const pts = [];
  let slope = 0, off = 0, zAt = camZ, near = 0;
  for (let n = 0; n <= RC_DRAW + 1; n++) {
    const az = (base + n) * RC_SEG;
    const ds = az - zAt;
    const k = rcCurve(zAt + ds / 2);
    off += slope * ds + 0.5 * k * ds * ds;
    slope += k * ds;
    zAt = az;
    offs[n] = off;
    const width = rcWidth(az);
    const l = proj(0, az - camZ, off);
    pts.push({ az, l, width, s: l.s });
    if (l.s > 2.4) near = n;                      // markings stop being visible past here
  }

  const atZ = z => {
    const k = rcClamp(z / RC_SEG - base, 0, RC_DRAW);
    const i = Math.floor(k), f = k - i;
    return rcLerp(offs[i], offs[i + 1], f);
  };
  const atW = (z, x) => proj(x, z - camZ, atZ(z));
  rcRoad(c, pts, base, P, w, h, near, atW, camZ);
  const tun = rcTunnelAt(camZ + RC_CAMB);
  const deep = rcInTunnel(camZ + RC_CAMB);
  for (let n = Math.min(near + 14, RC_DRAW); n >= 0; n--) {
    if ((base + n) % 6 === 0 && !(tun && pts[n].az > tun.s && pts[n].az < tun.e)) rcPole(c, pts[n], P, h);
  }

  // haze into the distance, so the horizon is not a hard seam. There is no
  // horizon inside a tunnel, and a band of sky colour across the wall is the
  // one thing that would give the whole trick away.
  if (deep < 1) {
    const haze = c.createLinearGradient(0, horizon - 5, 0, horizon + h * 0.14);
    haze.addColorStop(0, P.haze); haze.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 1 - deep;
    c.fillStyle = haze; c.fillRect(0, horizon - 5, w, h * 0.15);
    c.globalAlpha = 1;
  }
  rcTunnelShell(c, pts, base, P, w, h, camZ, atW);

  rcAtmosUnder(c, w, h, horizon, P, proj, atZ, camZ);

  /* The headlights, under the traffic rather than painted over it, and as two
     soft pools rather than a beam with edges: a polygon left two hard black
     wedges either side of the lit part, which read as holes in the road. */
  const pool = (zw, dx, rx, ry, alpha) => {
    if (alpha < 0.004) return;
    const p = proj(RC.x + dx, zw, atZ(RC.z + zw - RC_CAMB));
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, rx * p.s);
    g.addColorStop(0, 'rgba(255,240,210,' + Math.min(0.55, alpha).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,240,210,0)');
    c.save(); c.translate(p.x, p.y); c.scale(1, ry / rx); c.translate(-p.x, -p.y);
    c.fillStyle = g;
    c.beginPath(); c.arc(p.x, p.y, rx * p.s, 0, 7); c.fill();
    c.restore();
  };
  if (rcIsNight(P) || deep > 0.05) {          // the dipped beam, just sitting there
    const dim = rcIsNight(P) ? 1 : deep * 0.8;
    pool(RC_CAMB + 6, 0, 9, 3.4, 0.14 * dim);
    pool(RC_CAMB + 28, 0, 13, 4.0, 0.10 * dim);
  }
  /* The flash. Headlights are two lamps a metre apart, so it is two beams
     spreading as they go rather than one wash, and it is worth drawing in
     daylight too: flashing somebody at two in the afternoon used to do nothing
     you could see at all. */
  if (RC.lamp > 0) {
    const k = RC.lamp * (rcIsNight(P) || deep > 0.3 ? 1 : 0.8);
    for (const side of [-1, 1]) {
      pool(RC_CAMB + 4, side * 0.6, 3.0, 1.2, 0.34 * k);   // the spill off the road in front
      pool(RC_CAMB + 10, side * 1.0, 5.0, 1.9, 0.34 * k);
      pool(RC_CAMB + 30, side * 2.6, 7.0, 2.4, 0.30 * k);
      pool(RC_CAMB + 66, side * 5.2, 8.0, 2.4, 0.20 * k);
    }
  }

  // everything standing on the road, furthest first
  const far = camZ + RC_DRAW * RC_SEG;
  const things = [];
  for (const t of RC.cars) if (t.z > camZ + 2 && t.z < far) things.push(t);
  for (const k of RC.cones) if (k.z > camZ + 2 && k.z < far && !k.hit) things.push(k);
  things.sort((p, q) => q.z - p.z);
  for (const t of things) {
    const p = proj(t.x !== undefined ? t.x : rcLaneX(t.lane), t.z - camZ, atZ(t.z));
    if (p.y > h + 60) continue;
    if (!t.shape) { rcCone(c, p.x, p.y, p.s, P, t.board); continue; }
    const lx = (t.x !== undefined ? t.x : rcLaneX(t.lane)) + (t.weave ? Math.sin(t.weave) * 0.32 : 0);
    // rigid too: along the road's direction at the car, plus its drift across lanes
    const o0 = atZ(t.z), sl = (atZ(t.z + 4) - o0) / 4;
    const head = (t.target !== undefined && t.lane !== t.target ? Math.sign(t.target - t.lane) * (t.shape === 'bike' ? 0.10 : 0.06) : 0)
      + (t.weave ? Math.cos(t.weave) * 0.05 : 0);
    /* Near enough to see, they are drawn the way your own car is: a body in
       3D, through the same projection, pointing where they point. Further out
       a car is a few pixels across, and the cheap drawing does. */
    const id3 = t.tuner || RC_TRAF3[t.shape];
    if (t.shape === 'bike' || (id3 && p.s > 6.5)) {
      const zr = t.z - camZ, cH = Math.cos(head), sH = Math.sin(head);
      const V = { pt: (x, y, z) => {
        const X = lx + x * cH + z * sH, Zd = zr + z * cH - x * sH;
        const q = proj(X, Zd, o0 + sl * (Zd - zr));
        return { x: q.x, y: q.y - y * q.s, s: q.s };
      } };
      { const cl = RC.camX - (lx + o0 - sl * zr), cz = -zr; V.cam = [cl * cH - cz * sH, camH, cl * sH + cz * cH]; }
      if (t.shape === 'bike') { rcBike3(c, t, V, P); continue; }
      t.car3 = t.car3 || { id: id3, paint: t.cop ? '#edf0f3' : t.paint, stage: t.stage || null, trim: '#3a3e44' };
      rcCar3(c, t.car3, V, P, t.brake > 0, 0);
      if (t.cop && !t.parked) {                 // the bar, blue then red
        const beat = Math.floor(RC.t * 5.5) % 2;
        for (const [sx, col, lit] of [[-1, '#3b78ff', beat === 0], [1, '#ff3b3b', beat === 1]]) {
          const q = V.pt(sx * 0.34, 1.53, 2.30);
          c.fillStyle = lit ? col : rcMix(col, 0, 0.62);
          c.beginPath(); c.ellipse(q.x, q.y, q.s * 0.2, q.s * 0.06, 0, 0, 7); c.fill();
          if (lit) {
            const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.s * 1.4);
            g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00');
            c.fillStyle = g; c.beginPath(); c.ellipse(q.x, q.y, q.s * 1.4, q.s * 0.7, 0, 0, 7); c.fill();
          }
        }
      }
      if (t === RC.lampAt && RC.lamp > 0) {     // your flash, lighting up the back of them
        const q = V.pt(0, 0.9, -0.05);
        c.fillStyle = 'rgba(255,245,220,' + (0.22 * RC.lamp).toFixed(3) + ')';
        c.beginPath(); c.ellipse(q.x, q.y, q.s * 1.2, q.s * 0.6, 0, 0, 7); c.fill();
      }
      continue;
    }
    const shp = t.shape === 'semi' ? 'truck' : t.tuner ? (RC_CARS.find(k => k.id === t.tuner) || {}).shape || 'coupe' : t.shape;
    const m = RC_SHAPES[shp];
    const paint = rcDusk(t.paint, P);
    rcVolume(c, RC_PROF[shp], m.w, m.h, m.len, d => proj(lx + head * d, t.z - camZ + d, o0 + sl * d), paint, P, vx);
    rcBarDark = !!t.parked;
    rcSprite(c, shp, p.x, p.y, p.s, t.paint, P, t.brake > 0, false, null,
      t === RC.lampAt ? RC.lamp : 0);
    rcBarDark = false;
  }

  if (RC.heli && RC.heli.z - camZ > 4) {
    const hl = RC.heli;
    const g = proj(hl.x, hl.z - camZ, atZ(hl.z));
    const y = g.y - hl.alt * g.s;
    // where the light is: on you, searching a little either side
    const lock = Math.min(1, hl.t / 6);
    const aim = RC.x + Math.sin(RC.t * 0.8) * 1.6 * (1 - lock * 0.7) + Math.sin(RC.t * 2.3) * 0.25;
    const me = RC.heli.phase === 'trail' ? atW(RC.z + 1.5, aim) : null;
    const fade = rcClamp(1 - (hl.z - camZ - 600) / 400, 0, 1);
    rcHeliBeam(c, g.x, y, g.s * 1.3, P, hl, me, fade * Math.min(1, hl.t / 1.2));
    rcHeliDraw(c, g.x, y, g.s, P, hl, me, fade);
  }

  rcGhostDraw(c, proj, atZ, camZ, P);

  // the car you are in, drawn as itself rather than as a set of proportions
  const f = RC_HERO[RC.car.id];
  /* Eleven metres ahead of the camera, which on a bend is eleven metres of
     road that has already started to turn. The body was projected with that
     offset and the flat rear view of it with none, so the two were up to seven
     pixels apart and the body stood out from behind the sprite on one side of
     every corner: the box. */
  const me = proj(RC.x, RC_CAMB, atZ(RC.z));
  /* Underglow, which does nothing for the lap time and is the first thing
     anybody buys. Added rather than painted on, so it lifts the tarmac it is
     lying on instead of covering it, and it is only there when it would be:
     after dark, or inside a tunnel. */
  if (RC.car.glow && (rcIsNight(P) || deep > 0.3)) {
    const r = f.w * 1.1 * me.s, gy = me.y + 3;
    const col = RC.car.glowCol || RC.car.paint;
    const gl = c.createRadialGradient(me.x, gy, 0, me.x, gy, r);
    gl.addColorStop(0, rcMix(col, 255, 0.35));
    gl.addColorStop(0.55, rcMix(col, 0, 0.45));
    gl.addColorStop(1, '#000');
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.48 * (rcIsNight(P) ? 1 : deep);
    c.translate(me.x, gy); c.scale(1, 0.30); c.translate(-me.x, -gy);
    c.fillStyle = gl;
    c.beginPath(); c.arc(me.x, gy, r, 0, 7); c.fill();
    c.restore();
  }
  /* One solid body through one projection, pointing where the car points:
     the heading turns it, the road's direction at the car carries it round a
     bend, and the camera, which turns with the car a beat late, sees the nose
     swing into a corner. */
  const off0 = atZ(RC.z), slope0 = (atZ(RC.z + 4) - off0) / 4;
  /* The heading drawn is half the heading driven. The road gives no sense of
     scale for a yaw angle, so the true figure on a hard lane change, ten
     degrees and more, read as the car spinning; half of it reads as a car
     turning in. Where the car goes is untouched. */
  const hH = rcHeadShown(), cH = Math.cos(hH), sH = Math.sin(hH);
  /* The body leans out of a corner on its springs, about two degrees at a g,
     while the wheels stay on the road: the lean fades in from the sills up.
     Both components come off the same original point. Taking y from an x that
     had already been leaned left a squared term in it, so the lean was a
     slight shear rather than the rotation it reads as. */
  const rl = rcClamp((RC.lat || 0) * 0.05, -0.08, 0.08);
  const V3 = { steer: rcClamp(RC.steer, -1, 1) * 0.32, pt: (x, y, z) => {
    if (rl && y > 0.12) {
      const f = Math.min(1, (y - 0.12) / 0.4) * rl, x0 = x;
      x = x0 - y * f; y = y + x0 * f;
    }
    const X = RC.x + x * cH + z * sH, Zd = RC_CAMB + z * cH - x * sH;
    const q = proj(X, Zd, off0 + slope0 * (Zd - RC_CAMB));
    return { x: q.x, y: q.y - y * q.s, s: q.s };
  } };
  { const cl = RC.camX - (RC.x + off0 - slope0 * RC_CAMB), cz = -RC_CAMB;
    V3.cam = [cl * cH - cz * sH, camH, cl * sH + cz * cH]; }
  rcCar3(c, RC.car, V3, P, !!RC.keys.down, RC.flame);
  if (rcHeliOn()) rcHeliGlare(c, me, P, Math.min(1, RC.heli.t / 1.2) * (0.6 + 0.4 * Math.abs(Math.sin(RC.t * 0.8))));
  rcTunnelLight(c, tun, P, w, h, camZ, atW, horizon);

  /* Their lights, on the inside of your own car. Only worth anything when
     they are close, and it alternates with the bar on their roof. */
  if (RC.cop) {
    const gap = Math.abs(RC.cop.z - RC.z);
    if (gap < 90) {
      const beat = Math.floor(RC.t * 5.5) % 2;
      c.fillStyle = (beat ? 'rgba(255,60,60,' : 'rgba(60,120,255,')
        + (0.13 * (1 - gap / 90) * (rcIsNight(P) ? 1.5 : 1)).toFixed(3) + ')';
      c.fillRect(0, 0, w, h);
    }
  }

  /* What each pass was worth, left where the car you passed was, rising and
     fading. It is the only readout that tells you a close one is worth having
     while you are busy looking at the road. */
  if (RC.pops.length) {
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const q of RC.pops) {
      const age = (RC.t - q.at) / 1.1;
      if (age < 0 || age > 1) continue;
      /* Beside you rather than at the spot it happened: at 55 m/s that spot
         is behind the camera before the number has finished fading. */
      const p = proj(rcLaneX(q.lane), RC_CAMB + 3, atZ(RC.z + 3));
      if (p.y > h + 40) continue;
      c.globalAlpha = 1 - age * age;
      c.font = '600 ' + Math.max(10, (q.close ? 15 : 12) * rcClamp(p.s / 20, 0.5, 1.6)).toFixed(1) + 'px ' + DISPLAY;
      c.fillStyle = q.close ? '#ffd27a' : '#dfe4ea';
      c.fillText('+' + rcNum(q.pts), p.x, p.y - 1.7 * p.s - age * h * 0.10);
      c.globalAlpha = 1;
    }
  }

  /* Wind streaks, flying outwards from where the road meets the sky, from
     about 110 km/h. They were seven faint dashes pinned to the edges that only
     appeared near 190, and nobody saw them. Each one rides its own lane of the
     view and is placed by distance travelled, so they run faster as you do. */
  if (RC.v > 30 && RC.state !== 'crash') {
    const k = rcClamp((RC.v - 30) / 45, 0, 1);
    const cx = vx, cy = horizon, R = Math.hypot(w, h) * 0.62;
    c.strokeStyle = rcIsNight(P) ? 'rgb(210,220,235)' : 'rgb(255,255,255)';
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const left = i % 2 === 0;
      const ang = left ? Math.PI - 0.05 + rcHash(i * 7 + 2) * 0.8 : 0.05 - rcHash(i * 7 + 2) * 0.8;
      const u = (RC.z * 0.011 * (0.8 + rcHash(i * 3 + 1) * 0.5) + rcHash(i * 11)) % 1;
      const r0 = R * (0.18 + u * u * 0.9), len = R * (0.04 + u * 0.16) * k;
      const x0 = cx + Math.cos(ang) * r0, y0 = cy - Math.sin(ang) * r0 * 0.7;
      if (y0 > h * 0.80 || y0 < horizon - h * 0.04) continue;   // off the instruments, out of the sky
      c.globalAlpha = k * 0.22 * Math.sin(u * Math.PI);
      c.lineWidth = 1 + u * 1.5;
      c.beginPath(); c.moveTo(x0, y0);
      c.lineTo(x0 + Math.cos(ang) * len, y0 - Math.sin(ang) * len * 0.7); c.stroke();
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }

  rcAtmosOver(c, w, h, horizon, P, proj, atZ, camZ);

  if (RC.flash > 0) {
    c.fillStyle = 'rgba(255,170,60,' + (RC.flash * 0.3).toFixed(3) + ')';
    c.fillRect(0, 0, w, h);
  }
  rcVignette(c, w, h);
  rcHud(c, w, h, P);
  rcMirrorDraw(c, w, h, P);
}

// one gradient, kept, because it never changes until the canvas is resized
let rcVig = null, rcVigFor = '';
function rcVignette(c, w, h) {
  const key = w + 'x' + h;
  if (rcVigFor !== key) {
    const g = c.createRadialGradient(w / 2, h * 0.55, h * 0.4, w / 2, h * 0.55, h * 1.05);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    rcVig = g; rcVigFor = key;
  }
  c.fillStyle = rcVig; c.fillRect(0, 0, w, h);
}

function rcPole(c, a, P, h) {
  const s = a.s;
  const x = a.l.x + (a.width + 2.9) * s, y = a.l.y;
  const ht = 9 * s;
  if (y > h + 10 || ht < 2) return;
  c.strokeStyle = P.pole; c.lineWidth = Math.max(1, 0.16 * s);
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - ht); c.stroke();
  c.beginPath(); c.moveTo(x, y - ht); c.lineTo(x - 2.2 * s, y - ht + 0.5 * s); c.stroke();
  c.fillStyle = P.lamp;
  c.fillRect(x - 3.0 * s, y - ht + 0.3 * s, 1.1 * s, 0.4 * s);
  if (rcIsNight(P) && s > 3) {
    const g = c.createRadialGradient(x - 2.4 * s, y - ht, 0, x - 2.4 * s, y - ht, 8 * s);
    g.addColorStop(0, 'rgba(255,214,150,.22)'); g.addColorStop(1, 'rgba(255,214,150,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x - 2.4 * s, y - ht, 8 * s, 0, 7); c.fill();
  }
}

// cones, and the arrow board that stands at the head of a closure
function rcCone(c, x, y, s, P, board) {
  if (board) {
    const bw = 1.6 * s, bh = 1.1 * s, top = y - 2.4 * s;
    c.fillStyle = '#2b2f35';
    c.fillRect(x - 0.06 * s, y - 1.4 * s, 0.12 * s, 1.4 * s);
    c.fillStyle = '#15181c';
    c.fillRect(x - bw / 2, top, bw, bh);
    c.fillStyle = (RC.t * 2 | 0) % 2 ? '#ffc857' : '#6b5a2e';
    const ax = x - bw * 0.30, ay = top + bh / 2;
    c.beginPath();
    c.moveTo(ax + bw * 0.55, ay); c.lineTo(ax + bw * 0.2, ay - bh * 0.3);
    c.lineTo(ax + bw * 0.2, ay - bh * 0.1); c.lineTo(ax - bw * 0.1, ay - bh * 0.1);
    c.lineTo(ax - bw * 0.1, ay + bh * 0.1); c.lineTo(ax + bw * 0.2, ay + bh * 0.1);
    c.lineTo(ax + bw * 0.2, ay + bh * 0.3);
    c.closePath(); c.fill();
    return;
  }
  const hh = 0.78 * s, ww = 0.40 * s;
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.beginPath(); c.ellipse(x, y, ww * 1.1, ww * 0.35, 0, 0, 7); c.fill();
  c.fillStyle = '#1e2126';
  c.fillRect(x - ww, y - hh * 0.12, ww * 2, hh * 0.12);
  c.fillStyle = '#e07b2a';
  c.beginPath(); c.moveTo(x, y - hh); c.lineTo(x + ww * 0.82, y - hh * 0.1);
  c.lineTo(x - ww * 0.82, y - hh * 0.1); c.closePath(); c.fill();
  if (s > 8) {
    c.fillStyle = rcIsNight(P) ? '#f6f1e6' : '#ffffff';
    c.fillRect(x - ww * 0.48, y - hh * 0.62, ww * 0.96, Math.max(1, hh * 0.16));
  }
}

/* The traffic, drawn the same way the car you are in is: in metres, from
   behind, one function a body style. They were proportions on a box before,
   which was fine at 200m and poor at 20, and you spend a lot of the run at 20.
   Everything is behind a level of detail switch, so the far ones cost a
   handful of fills and only the close ones get shut lines and badges. */
const RC_MODELS = {
  sedan: {
    body: rcSym([[0.62, -1.47, 0.10], [0.83, -1.12, 0.18], [0.90, -0.66, 0.08], [0.89, -0.30, 0.07], [0.40, -0.26, 0]]),
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.86, -0.56, 0.20);
    rcShell(c, this.body, paint, -1.47, 1.80);
    rcGlass(c, P, -0.58, -1.43, 1.16, 0.36, 0.08);
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.38, -0.88, 0.02], [0.86, -0.92, 0.05], [0.895, -0.66, 0.04], [0.40, -0.68, 0.02]], sx), on, braking, fine);
      rcGlow(c, sx * 0.64, -0.78, 0.45, on || braking);
    }
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.014;
      c.beginPath(); c.moveTo(-0.84, -1.00); c.quadraticCurveTo(0, -0.98, 0.84, -1.00); c.stroke();
      c.fillStyle = 'rgba(235,238,242,.5)'; c.fillRect(-0.26, -0.82, 0.52, 0.022);
      rcPlateAt(c, -0.62, 0.34);
    }
    c.fillStyle = '#23272d';
    rcPath(c, rcSym([[0.86, -0.34, 0.05], [0.84, -0.22, 0.04], [0.30, -0.22, 0]])); c.fill();
    rcPipe(c, -0.44, -0.20, 0.06, 0.04);
  } },

  /* A patrol car. The body is the saloon, because it is one; what makes it
     read at two hundred metres in a mirror is the bar on the roof, so that is
     what gets the detail: two lenses alternating about five times a second,
     each throwing its own colour onto the road when it is lit. */
  police: {
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    RC_MODELS.sedan.draw(c, '#edf0f3', P, braking, fine);
    if (fine) {                                       // the battenburg, half height
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#2f63c4' : '#f2d94a';
        c.fillRect(-0.87 + i * 0.29, -0.62, 0.29, 0.13);
      }
      c.fillStyle = 'rgba(30,40,60,.85)';
      c.font = '0.16px sans-serif'; c.textAlign = 'center';
      c.fillText('POLICE', 0, -0.98);
    }
    // the bar: a dark spine with a lens each side of it, unlit while it waits
    const beat = rcBarDark ? -1 : Math.floor(RC.t * 5.5) % 2;
    c.fillStyle = '#20242b';
    c.beginPath(); c.roundRect(-0.56, -1.63, 1.12, 0.11, 0.04); c.fill();
    for (const [sx, col, lit] of [[-1, '#3b78ff', beat === 0], [1, '#ff3b3b', beat === 1]]) {
      c.fillStyle = lit ? col : rcMix(col, 0, 0.62);
      c.beginPath(); c.roundRect(sx * 0.52 - (sx < 0 ? 0 : 0.36), -1.615, 0.36, 0.08, 0.03); c.fill();
      if (lit) {
        const g = c.createRadialGradient(sx * 0.34, -1.57, 0, sx * 0.34, -1.57, 1.5);
        g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00');
        c.fillStyle = g;
        c.beginPath(); c.ellipse(sx * 0.34, -1.57, 1.5, 0.75, 0, 0, 7); c.fill();
      }
    }
  } },

  hatch: {
    body: rcSym([[0.70, -1.46, 0.10], [0.86, -1.10, 0.20], [0.90, -0.72, 0.08], [0.89, -0.32, 0.07], [0.40, -0.28, 0]]),
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.86, -0.56, 0.20);
    rcShell(c, this.body, paint, -1.46, 1.80);
    rcGlass(c, P, -0.64, -1.41, 1.28, 0.44, 0.08);
    c.fillStyle = rcMix(paint, 0, 0.35);                  // roof spoiler
    c.beginPath(); c.roundRect(-0.68, -1.52, 1.36, 0.07, 0.03); c.fill();
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.62, -0.96, 0.03], [0.89, -0.98, 0.05], [0.895, -0.60, 0.04], [0.74, -0.62, 0.03]], sx), on, braking, fine);
      rcGlow(c, sx * 0.78, -0.78, 0.4, on || braking);
    }
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.014;
      c.beginPath(); c.moveTo(-0.64, -0.92); c.lineTo(0.64, -0.92); c.stroke();
      rcPlateAt(c, -0.66, 0.34);
    }
    c.fillStyle = '#23272d';
    rcPath(c, rcSym([[0.86, -0.36, 0.05], [0.84, -0.24, 0.04], [0.30, -0.24, 0]])); c.fill();
    rcPipe(c, -0.40, -0.20, 0.055, 0.038);
  } },

  suv: {
    body: rcSym([[0.88, -1.95, 0.10], [0.97, -1.64, 0.14], [0.99, -0.62, 0.05], [0.99, -0.46, 0.04], [0.40, -0.46, 0]]),
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.94, -0.72, 0.26);
    rcShell(c, this.body, paint, -1.95, 1.98);
    rcGlass(c, P, -0.78, -1.86, 1.56, 0.52, 0.07);
    c.fillStyle = rcMix(paint, 255, 0.08);
    c.beginPath(); c.roundRect(-0.58, -2.02, 1.16, 0.08, 0.03); c.fill();
    c.fillStyle = '#2a2e34';                              // roof rails
    for (const sx of [-1, 1]) c.fillRect(sx * 0.84 - (sx < 0 ? 0 : 0.08), -2.01, 0.08, 0.07);
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.74, -1.28, 0.03], [0.985, -1.30, 0.05], [0.985, -0.92, 0.04], [0.80, -0.94, 0.03]], sx), on, braking, fine);
      rcGlow(c, sx * 0.86, -1.10, 0.45, on || braking);
    }
    if (fine) {
      c.fillStyle = 'rgba(235,238,242,.35)'; c.fillRect(-0.70, -1.22, 1.40, 0.05);
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.014;
      c.beginPath(); c.moveTo(-0.72, -1.00); c.lineTo(0.72, -1.00); c.stroke();
      rcPlateAt(c, -0.94, 0.36);
    }
    c.fillStyle = '#2a2e34';
    rcPath(c, rcSym([[0.99, -0.56, 0.05], [0.96, -0.22, 0.05], [0.30, -0.22, 0]])); c.fill();
    c.fillStyle = '#8f959c';
    c.beginPath(); c.roundRect(-0.54, -0.30, 1.08, 0.07, 0.02); c.fill();
  } },

  van: {
    body: rcSym([[0.92, -2.10, 0.10], [0.98, -1.90, 0.10], [0.98, -0.60, 0.04], [0.98, -0.48, 0.03], [0.40, -0.48, 0]]),
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.93, -0.66, 0.24);
    rcShell(c, this.body, paint, -2.10, 1.96);
    if (fine) {                                           // barn doors, their shut line and hinges
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-0.012, -2.04, 0.024, 1.52);
      c.fillStyle = 'rgba(0,0,0,.25)';
      for (const y of [-1.80, -0.90]) for (const sx of [-1, 1]) c.fillRect(sx * 0.93 - (sx < 0 ? 0 : 0.04), y, 0.04, 0.16);
      c.fillStyle = '#2a2e34'; for (const sx of [-1, 1]) c.fillRect(sx * 0.12 - 0.02, -1.24, 0.04, 0.12);
    }
    rcGlass(c, P, -0.80, -2.00, 0.74, 0.44, 0.05);
    rcGlass(c, P, 0.06, -2.00, 0.74, 0.44, 0.05);
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.78, -1.02, 0.03], [0.975, -1.02, 0.04], [0.975, -0.56, 0.04], [0.78, -0.56, 0.03]], sx), on, braking, fine);
      rcGlow(c, sx * 0.86, -0.78, 0.45, on || braking);
    }
    if (fine) rcPlateAt(c, -0.84, 0.36);
    c.fillStyle = '#23272d';
    rcPath(c, rcSym([[0.98, -0.50, 0.04], [0.96, -0.20, 0.05], [0.30, -0.20, 0]])); c.fill();
    c.fillStyle = '#4a5058'; c.fillRect(-0.40, -0.30, 0.80, 0.06);
  } },

  pickup: {
    body: rcSym([[0.98, -1.34, 0.06], [0.98, -0.60, 0.04], [0.98, -0.46, 0.03], [0.40, -0.46, 0]]),
    cab: rcSym([[0.66, -1.88, 0.10], [0.74, -1.66, 0.08], [0.76, -1.40, 0]]),
    draw(c, paint, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.94, -0.74, 0.26);
    // the cab above, then the gap, then the bed sides and the tailgate
    rcShell(c, this.cab, paint, -1.88, 1.52);
    rcGlass(c, P, -0.62, -1.83, 1.24, 0.30, 0.05);
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(-0.76, -1.42, 1.52, 0.08);
    rcShell(c, this.body, paint, -1.34, 1.96);
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.014;
      c.beginPath(); c.roundRect(-0.84, -1.28, 1.68, 0.70, 0.04); c.stroke();
      c.fillStyle = '#2a2e34'; c.fillRect(-0.12, -1.20, 0.24, 0.05);     // the handle
      rcPlateAt(c, -0.82, 0.36);
    }
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.86, -1.30, 0.03], [0.975, -1.30, 0.03], [0.975, -0.80, 0.03], [0.86, -0.80, 0.03]], sx), on, braking, fine);
      rcGlow(c, sx * 0.90, -1.02, 0.45, on || braking);
    }
    c.fillStyle = '#9aa0a7';                              // step bumper
    rcPath(c, rcSym([[0.98, -0.48, 0.04], [0.96, -0.22, 0.04], [0.30, -0.22, 0]])); c.fill();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-0.40, -0.40, 0.80, 0.05);
  } },

  truck: { draw(c, paint, P, braking, fine) {
    const hw = 1.25, on = rcIsNight(P) || braking;
    c.fillStyle = '#12151a';                          // twin axles
    for (const sx of [-1, 1]) for (const dx of [0, 0.26]) {
      c.beginPath(); c.roundRect(sx * (1.14 - dx) - (sx < 0 ? 0 : 0.22), -0.90, 0.22, 0.90, [0.02, 0.02, 0.06, 0.06]); c.fill();
    }
    rcShell(c, rcSym([[1.23, -3.60, 0.04], [1.25, -3.50, 0.03], [1.25, -0.86, 0.02], [0.4, -0.86, 0]]), paint, -3.60, 2.5);
    if (fine) {
      c.fillStyle = 'rgba(0,0,0,.35)';                // the doors, their bars and hinges
      c.fillRect(-0.02, -3.56, 0.04, 2.68);
      for (const x of [-0.5, 0.5]) c.fillRect(x - 0.02, -3.40, 0.04, 2.4);
      for (const y of [-3.30, -2.30, -1.30]) for (const sx of [-1, 1])
        c.fillRect(sx * 1.19 - (sx < 0 ? 0 : 0.07), y, 0.07, 0.16);
      c.fillStyle = on ? '#ffb257' : '#6d5a35';
      for (let i = -2; i <= 2; i++) c.fillRect(i * 0.4 - 0.05, -3.64, 0.10, 0.05);
    }
    c.fillStyle = '#1b1e23';                          // rear bar and mudflaps
    c.fillRect(-1.18, -0.70, 2.36, 0.16);
    c.fillStyle = 'rgba(0,0,0,.6)';
    for (const sx of [-1, 1]) c.fillRect(sx * 1.20 - (sx < 0 ? 0 : 0.26), -0.50, 0.26, 0.50);
    for (let i = -3; i <= 3; i++) {                   // conspicuity chevrons
      c.fillStyle = i % 2 ? '#d64533' : '#e6e2d8';
      c.fillRect(i * 0.30 - 0.15, -0.86, 0.30, 0.16);
    }
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.88, -1.34, 0.03], [1.14, -1.34, 0.03], [1.14, -0.92, 0.03], [0.88, -0.92, 0.03]], sx), rcIsNight(P), braking, fine);
      rcGlow(c, sx * 1.0, -1.14, 0.55, on);
    }
  } },

  bus: { draw(c, paint, P, braking, fine) {
    const hw = 1.27, on = rcIsNight(P) || braking;
    c.fillStyle = '#12151a';
    for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 1.16 - (sx < 0 ? 0 : 0.24), -0.86, 0.24, 0.86, [0.02, 0.02, 0.06, 0.06]); c.fill(); }
    rcShell(c, rcSym([[1.18, -3.20, 0.14], [1.27, -3.00, 0.12], [1.27, -0.70, 0.04], [0.4, -0.66, 0]]), paint, -3.20, 2.54);
    rcGlass(c, P, -1.06, -3.08, 2.12, 1.06, 0.10);
    if (fine) {
      c.fillStyle = 'rgba(255,190,80,.55)';           // destination panel
      c.fillRect(-0.70, -3.16, 1.40, 0.10);
      c.fillStyle = 'rgba(0,0,0,.35)';                // engine hatch and its grille
      c.beginPath(); c.roundRect(-0.80, -1.62, 1.60, 0.54, 0.04); c.fill();
      c.fillStyle = 'rgba(255,255,255,.08)';
      for (let i = 0; i < 4; i++) c.fillRect(-0.76, -1.54 + i * 0.12, 1.52, 0.04);
    }
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.98, -1.12, 0.04], [1.24, -1.12, 0.04], [1.24, -0.66, 0.04], [0.98, -0.66, 0.04]], sx), rcIsNight(P), braking, fine);
      rcGlow(c, sx * 1.1, -0.88, 0.5, on);
    }
    c.fillStyle = '#23272d';
    rcPath(c, rcSym([[1.27, -0.66, 0.04], [1.25, -0.34, 0.05], [0.4, -0.34, 0]])); c.fill();
    if (fine) rcPlateAt(c, -0.60, 0.36);
  } }
};

/* The helicopter, nose on or tail on, at whatever scale its distance gives.
   Drawn in metres about its centre: a rounded cabin, glass at the front,
   skids under it, a boom and fin that only show from behind, and the disc of
   the rotor as a blur with two blades through it. The searchlight is a cone
   down to wherever your car is, strong at night and a faint wash by day. */
/* The searchlight, drawn under the helicopter and before your car so the car
   sits in the light rather than behind it. Light adds, so the beam is drawn
   with additive blending: three nested cones, wide and faint to narrow and
   bright, give it a soft edge instead of a hard triangle; the pool on the road
   has a hot centre; and at night there is dust drifting through the beam. The
   aim wanders a metre or so either side of you, the way a hand-held light
   searches, and tightens up the longer it has had you. */
function rcHeliBeam(c, x, y, s, P, hl, me, fade) {
  if (!me || fade <= 0) return;
  const night = rcIsNight(P), t = RC.t;
  const k = (night ? 1 : 0.42) * fade;
  const bx = x, by = y + s * 1.25;                     // the lamp, under the nose
  c.save();
  c.globalCompositeOperation = 'lighter';
  const sp = me.s * 2.6;
  for (const [wk, a] of [[1.6, 0.05], [1.0, 0.07], [0.5, 0.09]]) {
    const g = c.createLinearGradient(bx, by, me.x, me.y);
    g.addColorStop(0, 'rgba(255,248,220,' + (a * 1.6 * k).toFixed(3) + ')');
    g.addColorStop(0.7, 'rgba(255,248,220,' + (a * 0.7 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,248,220,' + (a * 1.1 * k).toFixed(3) + ')');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(bx - s * 0.18 * wk, by); c.lineTo(me.x - sp * wk, me.y);
    c.lineTo(me.x + sp * wk, me.y); c.lineTo(bx + s * 0.18 * wk, by);
    c.closePath(); c.fill();
  }
  // the pool on the road
  c.save();
  c.translate(me.x, me.y); c.scale(1, 0.30);
  const pg = c.createRadialGradient(0, 0, 0, 0, 0, sp * 1.5);
  pg.addColorStop(0, 'rgba(255,250,232,' + (0.34 * k).toFixed(3) + ')');
  pg.addColorStop(0.45, 'rgba(255,246,220,' + (0.16 * k).toFixed(3) + ')');
  pg.addColorStop(1, 'rgba(255,246,220,0)');
  c.fillStyle = pg; c.beginPath(); c.arc(0, 0, sp * 1.5, 0, 7); c.fill();
  c.restore();
  // dust in the beam, after dark
  if (night) {
    c.fillStyle = 'rgba(255,250,230,' + (0.35 * fade).toFixed(3) + ')';
    for (let i = 0; i < 14; i++) {
      const u = (i * 0.137 + t * 0.07) % 1, w = Math.sin(i * 12.9 + t * 0.6) * 0.8;
      const px = bx + (me.x - bx) * u + w * sp * u, py = by + (me.y - by) * u;
      const r = Math.max(0.6, s * 0.02 + me.s * 0.012 * u);
      c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
    }
  }
  c.restore();
}

// the light landing on the roof of your car, drawn over it
function rcHeliGlare(c, me, P, fade) {
  if (fade <= 0) return;
  const k = (rcIsNight(P) ? 0.20 : 0.08) * fade;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const r = me.s * 1.5, y = me.y - me.s * 1.1;
  const g = c.createRadialGradient(me.x, y, 0, me.x, y, r);
  g.addColorStop(0, 'rgba(255,250,230,' + k.toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,250,230,0)');
  c.fillStyle = g; c.beginPath(); c.arc(me.x, y, r, 0, 7); c.fill();
  c.restore();
}

function rcHeliDraw(c, x, y, s, P, hl, me, fade) {
  if (s * 11 < 3 || fade <= 0) return;
  const night = rcIsNight(P), t = RC.t;
  c.save();
  c.globalAlpha = fade;
  // a touch over life size, so it still reads as a helicopter 170 m out
  c.translate(x, y); c.scale(s * 1.3, s * 1.3); c.rotate(hl.roll || 0);
  const body = night ? '#1d2229' : '#2b313a', trim = night ? '#2c3440' : '#3d4652';
  // skids
  c.strokeStyle = '#15181d'; c.lineWidth = 0.12; c.lineCap = 'round';
  c.beginPath();
  for (const sx of [-1, 1]) {
    c.moveTo(sx * 1.3, 1.45); c.lineTo(sx * 1.3, 1.45);
    c.moveTo(sx * 0.7, 0.85); c.lineTo(sx * 1.25, 1.45);
  }
  c.moveTo(-1.55, 1.45); c.lineTo(1.55, 1.45);
  c.stroke();
  // boom and fin, tail on only
  if (hl.face > 0) {
    c.fillStyle = trim;
    c.beginPath(); c.roundRect(-0.22, -0.2, 0.44, 1.9, 0.18); c.fill();
    c.fillStyle = body;
    c.beginPath(); c.roundRect(-0.09, 0.9, 0.18, 1.3, 0.06); c.fill();
    // tail rotor, a smear of a disc beside the fin
    c.fillStyle = 'rgba(40,44,52,.35)';
    c.beginPath(); c.ellipse(0.32, 1.45, 0.1, 0.62, 0, 0, 7); c.fill();
  }
  // cabin
  c.fillStyle = body;
  c.beginPath(); c.ellipse(0, 0, 1.25, 1.05, 0, 0, 7); c.fill();
  c.fillStyle = trim;
  c.fillRect(-1.2, 0.18, 2.4, 0.22);
  if (hl.face < 0) {
    // nose on: the glass
    c.fillStyle = night ? 'rgba(120,150,190,.35)' : 'rgba(150,180,215,.6)';
    c.beginPath(); c.ellipse(0, -0.18, 0.95, 0.62, 0, Math.PI, 0); c.lineTo(0.95, -0.1);
    c.ellipse(0, -0.1, 0.95, 0.35, 0, 0, Math.PI); c.fill();
  }
  c.fillStyle = '#e8ecf0';
  c.font = '600 0.34px sans-serif'; c.textAlign = 'center';
  c.fillText('POLICE', 0, 0.72);
  // mast and the rotor disc, flattened by perspective
  c.fillStyle = '#15181d'; c.fillRect(-0.09, -1.35, 0.18, 0.4);
  c.fillStyle = 'rgba(20,24,30,.16)';
  c.beginPath(); c.ellipse(0, -1.38, 5.6, 0.42, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(15,18,22,.75)'; c.lineWidth = 0.1;
  c.beginPath();
  for (let i = 0; i < 2; i++) {
    const a = t * 31 + i * Math.PI / 2;
    const bx = Math.cos(a) * 5.5, by = Math.sin(a) * 0.4;
    c.moveTo(-bx, -1.38 - by); c.lineTo(bx, -1.38 + by);
  }
  c.stroke();
  // navigation lights and the strobe
  c.fillStyle = '#ff4040'; c.beginPath(); c.arc(-1.25 * -hl.face, 0.2, 0.11, 0, 7); c.fill();
  c.fillStyle = '#3cff70'; c.beginPath(); c.arc(1.25 * -hl.face, 0.2, 0.11, 0, 7); c.fill();
  if ((t * 1.2) % 1 < 0.08) {
    c.fillStyle = 'rgba(255,255,255,.95)';
    c.beginPath(); c.arc(0, 1.0, 0.18, 0, 7); c.fill();
    const gl = c.createRadialGradient(0, 1.0, 0, 0, 1.0, 1.6);
    gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(0, 1.0, 1.6, 0, 7); c.fill();
  }
  c.restore();
}

let rcBarDark = false;   // a patrol car parked up, lights off

/* One entry point for anything that is not the car you are in. The night
   darkening, the shadow and the flash of your headlights are common to all of
   them, so they live here rather than in seven copies. */
function rcSprite(c, shape, x, ground, s, paint, P, braking, mine, trim, lamp) {
  const m = RC_SHAPES[shape];
  if (m.w * s < 1.2) return;
  const model = RC_MODELS[shape] || RC_MODELS.sedan;
  paint = rcDusk(paint, P);
  c.save();
  c.translate(x, ground); c.scale(s, s);
  c.globalAlpha = 0.30; c.fillStyle = '#000';
  c.beginPath(); c.ellipse(0, 0, m.w * 0.60, 0.16, 0, 0, 7); c.fill();
  c.globalAlpha = 1;
  model.draw(c, paint, P, braking, m.w * s > 26);
  /* Two lamps on the back of them rather than one blob: it is the pair that
     says headlights, and it is the difference between a car lighting up and a
     car being under a street lamp. */
  if (lamp > 0) {
    const a = Math.min(0.46, lamp * 0.46), hy = -m.h * 0.46;
    for (const side of [-1, 1]) {
      const hx = side * m.w * 0.24;
      const g = c.createRadialGradient(hx, hy, 0, hx, hy, m.w * 0.44);
      g.addColorStop(0, 'rgba(255,250,232,' + a.toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,250,232,0)');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(hx, hy, m.w * 0.44, m.h * 0.52, 0, 0, 7); c.fill();
    }
  }
  c.restore();
}

/* ---- the highway: the car you are in ----
   The traffic is drawn from proportions, which is enough for something you see
   for two seconds at 200m. The car you are sitting behind for the whole run is
   not: it is drawn per model, from the back, with the details that actually
   identify one of these cars at a glance. Four round lamps means R34 and
   nothing else; a full width bar over a slatted engine lid means 911.

   Everything below is drawn in metres, with the origin on the road at the
   centre of the car and y going up as it goes negative, so the numbers are
   real dimensions and the projection does the rest. `fine` is the level of
   detail switch: badges and slats are skipped once the car is small, which is
   what lets the same code draw the chooser thumbnails. */
function rcTyres(c, halfTrack, top, wide) {
  for (const sx of [-1, 1]) {
    const x = sx * halfTrack - (sx < 0 ? 0 : wide);
    c.fillStyle = '#121418';
    c.beginPath(); c.roundRect(x - 0.01, top, wide + 0.02, -top, [0.02, 0.02, 0.07, 0.07]); c.fill();
    c.fillStyle = 'rgba(255,255,255,.07)';          // the shoulder, catching light
    c.fillRect(x + wide * 0.12, top, wide * 0.76, -top * 0.18);
    c.fillStyle = 'rgba(0,0,0,.35)';                // and the grooves
    for (let k = 1; k < 3; k++) c.fillRect(x + wide * k / 3 - 0.008, top, 0.016, -top * 0.9);
    // tread blocks between them, and the contact patch darker where it sits
    c.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = top + 0.04; y < -0.05; y += 0.07)
      for (let k = 0; k < 3; k++) c.fillRect(x + wide * (k + 0.25) / 3, y, wide * 0.16, 0.025);
    c.fillStyle = 'rgba(0,0,0,.30)';
    c.fillRect(x, -0.05, wide, 0.05);
  }
}

/* Paint, shaded from the shoulder line down. A flat fill makes even a good
   outline read as a cardboard cut out; two stops and a darker sill are enough
   for a body panel to look like it curves. */
function rcMix(hex, to, t) {
  const n = parseInt(hex.slice(1), 16);
  const m = (v) => Math.round(v + (to - v) * t).toString(16).padStart(2, '0');
  return '#' + m((n >> 16) & 255) + m((n >> 8) & 255) + m(n & 255);
}
/* Cached: the gradient is built in the car's own metre space, where the same
   body is always the same size, so one per colour and height serves every car
   of that kind at every distance. Without this it was a new gradient object
   per car per frame, thirty of them, sixty times a second. */
const rcPaints = new Map();
function rcPaint(c, hex, top) {
  const key = hex + '@' + top;
  let g = rcPaints.get(key);
  if (!g) {
    g = c.createLinearGradient(0, top, 0, 0);
    g.addColorStop(0, rcMix(hex, 255, 0.22));
    g.addColorStop(0.45, hex);
    g.addColorStop(1, rcMix(hex, 0, 0.42));
    rcPaints.set(key, g);
  }
  return g;
}

function rcGlass(c, P, x, y, w, h, r) {
  const night = rcIsNight(P);
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r || 0.04); else c.rect(x, y, w, h);
  c.fillStyle = night ? '#0e131a' : '#27333f';
  c.fill();
  c.save(); c.clip();
  c.fillStyle = night ? 'rgba(130,100,150,.18)' : 'rgba(190,210,230,.30)';
  c.fillRect(x, y, w, h * 0.32);
  c.fillStyle = night ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)';
  c.beginPath();
  c.moveTo(x + w * 0.58, y); c.lineTo(x + w * 0.70, y);
  c.lineTo(x + w * 0.52, y + h); c.lineTo(x + w * 0.40, y + h);
  c.fill();
  // the horizon behind you, a band of sky low in the glass
  c.fillStyle = night ? 'rgba(255,170,120,.06)' : 'rgba(225,235,245,.14)';
  c.fillRect(x, y + h * 0.62, w, h * 0.10);
  c.restore();
  // a dark frit round the edge, as every bonded window has
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r || 0.04); else c.rect(x, y, w, h);
  c.lineWidth = Math.min(0.03, h * 0.12); c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke();
}

function rcGlow(c, x, y, r, on) {
  if (!on) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  // gentle: at .45 the glow bleached the whole back of the car
  g.addColorStop(0, 'rgba(255,60,46,.24)'); g.addColorStop(1, 'rgba(255,60,46,0)');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

/* Shapes with rounded corners. Every body used to be straight lines between
   points, which is what made them read as boxes cut out of card: a car has
   hardly a straight edge on it from behind. A point is [x, y, radius] and
   each corner is rounded by its own radius, so a shoulder can be soft and a
   bumper corner tight in the same outline. */
function rcPath(c, pts) {
  const n = pts.length, a = pts[n - 1], b = pts[0];
  c.beginPath();
  c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    if (p[2]) c.arcTo(p[0], p[1], q[0], q[1], p[2]); else c.lineTo(p[0], p[1]);
  }
  c.closePath();
}
// the right hand half, top to bottom, and its mirror image back up the left
function rcSym(half) {
  return half.concat(half.slice().reverse().map(([x, y, r]) => [-x, y, r]));
}
// one side's lamp, given as the right hand one
function rcSide(pts, sx) {
  const out = pts.map(([x, y, r]) => [sx * x, y, r]);
  return sx < 0 ? out.reverse() : out;
}

/* The paint, and then the light on it, clipped to the outline rather than
   laid over it as a rectangle: the body darkens towards the flanks where it
   turns away from you, and the top catches the sky. */
const rcWraps = new Map();
function rcWrap(c, w, top) {
  const key = w + '@' + top;
  let g = rcWraps.get(key);
  if (!g) {
    const h = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    h.addColorStop(0, 'rgba(0,0,0,.34)'); h.addColorStop(0.13, 'rgba(0,0,0,.04)');
    h.addColorStop(0.5, 'rgba(255,255,255,.05)');
    h.addColorStop(0.87, 'rgba(0,0,0,.04)'); h.addColorStop(1, 'rgba(0,0,0,.34)');
    const v = c.createLinearGradient(0, top, 0, top * 0.45);
    v.addColorStop(0, 'rgba(255,255,255,.20)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g = { h, v };
    rcWraps.set(key, g);
  }
  return g;
}
function rcShell(c, pts, paint, top, w) {
  rcPath(c, pts);
  c.fillStyle = rcPaint(c, paint, top); c.fill();
  const g = rcWrap(c, w, top);
  c.save(); c.clip();
  c.fillStyle = g.h; c.fillRect(-w / 2, top, w, -top);
  c.fillStyle = g.v; c.fillRect(-w / 2, top, w, -top * 0.55);
  /* A crease of light across the shoulder and the bumper going into shadow
     at the bottom: the two cues that say a panel is curved rather than flat. */
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.fillRect(-w / 2, top * 0.66, w, 0.016);
  c.fillStyle = 'rgba(0,0,0,.10)';
  c.fillRect(-w / 2, top * 0.64, w, 0.012);
  const lo = c.createLinearGradient(0, top * 0.22, 0, 0);
  lo.addColorStop(0, 'rgba(0,0,0,0)'); lo.addColorStop(1, 'rgba(0,0,0,.22)');
  c.fillStyle = lo; c.fillRect(-w / 2, top * 0.22, w, -top * 0.22);
  c.restore();
  // a hairline round the outline, so the body reads as one pressed panel
  c.lineWidth = 0.012; c.strokeStyle = 'rgba(0,0,0,.28)'; c.stroke();
}

// a lamp lens: the colour, a brighter upper edge where the light catches it, a dark rim
function rcLens(c, pts, on, braking, fine) {
  rcPath(c, pts);
  c.fillStyle = braking ? '#ff3a2c' : on ? '#d63a2e' : '#8a2b26';
  c.fill();
  if (!fine) return;
  let t = 1e9, b = -1e9, l = 1e9, r = -1e9;
  for (const p of pts) { t = Math.min(t, p[1]); b = Math.max(b, p[1]); l = Math.min(l, p[0]); r = Math.max(r, p[0]); }
  c.save(); c.clip();
  c.fillStyle = braking || on ? 'rgba(255,214,190,.30)' : 'rgba(255,255,255,.18)';
  c.fillRect(l, t, r - l, (b - t) * 0.36);
  c.fillStyle = 'rgba(0,0,0,.22)';
  c.fillRect(l, b - (b - t) * 0.22, r - l, (b - t) * 0.22);
  // the LED strip through the middle of it, which is what is actually lit
  const mid = (t + b) / 2, hh = Math.max(0.012, (b - t) * 0.12);
  c.fillStyle = braking ? 'rgba(255,236,226,.80)' : on ? 'rgba(255,200,180,.55)' : 'rgba(255,170,160,.18)';
  c.fillRect(l + (r - l) * 0.08, mid - hh / 2, (r - l) * 0.84, hh);
  c.restore();
  c.lineWidth = 0.014; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
}

// a tailpipe: a polished lip round a dark bore
function rcPipe(c, x, y, rx, ry) {
  // polished, lit from above, with the heat tint a tip picks up
  const g = c.createLinearGradient(x, y - ry, x, y + ry);
  g.addColorStop(0, '#d5dae0'); g.addColorStop(0.5, '#8d949c'); g.addColorStop(1, '#5d636a');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(176,128,84,.45)'; c.lineWidth = Math.max(0.008, rx * 0.12);
  c.beginPath(); c.ellipse(x, y, rx * 0.86, ry * 0.86, 0, 0, 7); c.stroke();
  c.fillStyle = '#0d0f12';
  c.beginPath(); c.ellipse(x, y + ry * 0.08, rx * 0.70, ry * 0.66, 0, 0, 7); c.fill();
}

// fins across a diffuser
function rcFins(c, n, x0, x1, top, bottom) {
  c.fillStyle = 'rgba(255,255,255,.09)';
  for (let i = 0; i < n; i++) {
    const x = rcLerp(x0, x1, (i + 0.5) / n);
    c.fillRect(x - 0.012, top, 0.024, bottom - top);
  }
}

// a plate, with the characters as a dark band
function rcPlateAt(c, y, w) {
  c.fillStyle = '#d8d8d2'; c.fillRect(-w / 2, y, w, 0.15);
  c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-w / 2 + 0.04, y + 0.05, w - 0.08, 0.035);
}

const rcLensTone = (on, braking) => braking ? '#ff3a2c' : on ? '#d63a2e' : '#8a2b26';

const RC_HERO = {
  /* IS 350C: the convertible, roof down, so the cabin is open to the sky with
     four headrests in it. A long soft deck, lamps that wrap round the corners
     with a clear inner section, a chrome strip between them with the L in an
     oval, and a pipe at each corner of the bumper. */
  is350c: { w: 1.79, len: 4.7, h: 1.4, pipes: [[-0.62, -0.15], [0.62, -0.15]],
    prof: [[0, .76, .94, 'roof'], [.18, .73, .96, 'cabin'], [.32, .63, .88, 'glass'], [.46, .84, .80, 'glass'], [.58, .61, .97, 'bonnet'], [.92, .59, .93, 'nose'], [1, .50, .76]],
    body: rcSym([[0.66, -1.08, 0.08], [0.85, -1.02, 0.16], [0.895, -0.82, 0.12], [0.895, -0.52, 0.06], [0.875, -0.24, 0.10], [0.50, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.87, -0.60, 0.21);
    // the cabin: front headrests further away, so higher and smaller, then the rear ones
    c.fillStyle = on ? '#07090c' : '#15191f';
    c.beginPath(); c.roundRect(-0.70, -1.16, 1.40, 0.12, 0.05); c.fill();
    c.fillStyle = rcMix(car.trim, 0, 0.35);
    for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 0.40 - 0.09, -1.31, 0.18, 0.20, 0.07); c.fill(); }
    c.fillStyle = rcMix(car.trim, 0, 0.15);
    for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 0.27 - 0.08, -1.22, 0.16, 0.14, 0.06); c.fill(); }
    rcShell(c, this.body, car.paint, -1.08, 1.79);
    if (fine) {
      c.fillStyle = 'rgba(255,255,255,.22)';           // lip along the deck
      c.fillRect(-0.64, -1.07, 1.28, 0.022);
      c.strokeStyle = 'rgba(0,0,0,.30)'; c.lineWidth = 0.014;   // boot lid and bumper shut lines
      c.beginPath(); c.moveTo(-0.62, -0.62); c.lineTo(0.62, -0.62); c.stroke();
      c.beginPath(); c.moveTo(-0.86, -0.50); c.quadraticCurveTo(0, -0.47, 0.86, -0.50); c.stroke();
    }
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.30, -0.90, 0.02], [0.84, -0.95, 0.05], [0.892, -0.84, 0.06], [0.886, -0.66, 0.03], [0.58, -0.66, 0.03], [0.33, -0.72, 0.02]], sx), on, braking, fine);
      if (fine) {                                        // the clear inner section
        c.fillStyle = 'rgba(255,255,255,.42)';
        c.fillRect(sx * 0.40 - (sx < 0 ? 0.12 : 0), -0.84, 0.12, 0.10);
      }
      rcGlow(c, sx * 0.62, -0.78, 0.5, on || braking);
    }
    if (fine) {
      c.fillStyle = 'rgba(235,238,242,.70)';              // chrome strip and the badge
      c.fillRect(-0.30, -0.805, 0.60, 0.022);
      c.strokeStyle = 'rgba(235,238,242,.85)'; c.lineWidth = 0.018;
      c.beginPath(); c.ellipse(0, -0.73, 0.075, 0.05, 0, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-0.02, -0.765); c.lineTo(-0.03, -0.70); c.lineTo(0.04, -0.70); c.stroke();
      rcPlateAt(c, -0.58, 0.34);
      c.fillStyle = '#b3342b';                            // bumper reflectors
      for (const sx of [-1, 1]) c.fillRect(sx * 0.80 - (sx < 0 ? 0 : 0.10), -0.40, 0.10, 0.035);
    }
    c.fillStyle = '#1c1f24';                              // the valance, and the pipes in it
    rcPath(c, rcSym([[0.80, -0.30, 0.06], [0.84, -0.20, 0.04], [0.30, -0.19, 0]])); c.fill();
    for (const sx of [-1, 1]) rcPipe(c, sx * 0.62, -0.15, 0.085, 0.055);
  } },

  /* Huracan: as wide and low as it will go. Louvred glass over the engine
     under a ducktail, thin Y lamps along the top of a black mesh tail, vents
     in the corners, a finned diffuser and the hexagonal pipe in the middle. */
  huracan: { w: 1.92, len: 4.5, h: 1.21, pipes: [[0, -0.42]],
    prof: [[0, .95, .62, 'roof'], [.10, .91, .74, 'roof'], [.26, 1, .66, 'roof'], [.44, .98, .62, 'glass'], [.60, .66, .96, 'bonnet'], [.92, .60, .88, 'nose'], [1, .48, .66]],
    body: rcSym([[0.60, -1.19, 0.06], [0.82, -1.08, 0.24], [0.96, -0.80, 0.14], [0.96, -0.40, 0.05], [0.92, -0.14, 0.06], [0.40, -0.12, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.94, -0.52, 0.27);
    rcShell(c, this.body, car.paint, -1.19, 1.92);
    // engine cover, louvred glass in a hexagon, under the ducktail
    c.fillStyle = on ? '#0c1016' : '#1d252e';
    rcPath(c, rcSym([[0.56, -1.14, 0.03], [0.64, -1.04, 0.03], [0.52, -0.94, 0.02]])); c.fill();
    if (fine) {
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 0.016;
      for (let i = 1; i < 5; i++) {
        const y = -1.14 + i * 0.04, x = 0.52 + Math.min(i, 5 - i) * 0.035;
        c.beginPath(); c.moveTo(-x, y); c.lineTo(x, y); c.stroke();
      }
    }
    c.fillStyle = rcMix(car.paint, 0, 0.45);             // the ducktail's edge
    c.fillRect(-0.62, -1.205, 1.24, 0.035);
    // the black tail, mesh between the lamps and the diffuser
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.86, -0.86, 0.06], [0.86, -0.48, 0.04], [0.30, -0.48, 0]])); c.fill();
    if (fine) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      let row = 0;
      for (let y = -0.82; y < -0.5; y += 0.05, row++) for (let x = -0.80; x < 0.78; x += 0.07)
        c.fillRect(x + (row & 1 ? 0.035 : 0), y, 0.03, 0.02);
    }
    // the Y in each lamp, thin, on the upper edge of the black
    c.lineCap = 'round';
    c.strokeStyle = rcLensTone(on, braking); c.lineWidth = 0.05;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * 0.30, -0.88); c.lineTo(sx * 0.60, -0.88);
      c.lineTo(sx * 0.86, -0.98); c.moveTo(sx * 0.60, -0.88); c.lineTo(sx * 0.86, -0.78);
      c.stroke();
    }
    c.lineCap = 'butt';
    for (const sx of [-1, 1]) rcGlow(c, sx * 0.62, -0.88, 0.5, on || braking);
    c.fillStyle = '#0d0f12';                              // vents in the corners
    for (const sx of [-1, 1]) {
      rcPath(c, rcSide([[0.80, -0.70, 0.02], [0.94, -0.70, 0.03], [0.94, -0.36, 0.03], [0.74, -0.36, 0.02]], sx));
      c.fill();
    }
    // the diffuser, its fins, and the pipe
    c.fillStyle = '#1b1e23';
    rcPath(c, rcSym([[0.66, -0.46, 0.02], [0.80, -0.10, 0.04], [0.30, -0.10, 0]])); c.fill();
    if (fine) rcFins(c, 6, -0.66, 0.66, -0.34, -0.11);
    c.fillStyle = '#9aa1a9';
    rcPath(c, rcSym([[0.12, -0.51, 0.01], [0.17, -0.42, 0.01], [0.12, -0.33, 0.01]])); c.fill();
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.09, -0.48, 0.01], [0.13, -0.42, 0.01], [0.09, -0.36, 0.01]])); c.fill();
  } },

  /* 720S: a teardrop of a car. The rear deck is glass over the engine with
     flying buttresses either side of it, the airbrake spans the whole tail,
     the lamps are two thin blades along the upper edge, and the pipes sit
     high in the middle of an open mesh, over a diffuser as deep as the bumper. */
  mclaren: { w: 1.93, len: 4.54, h: 1.30, pipes: [[-0.13, -0.66], [0.13, -0.66]],
    prof: [[0, .94, .60, 'roof'], [.10, .90, .72, 'roof'], [.27, 1, .64, 'roof'], [.45, .97, .60, 'glass'], [.60, .64, .96, 'bonnet'], [.92, .58, .86, 'nose'], [1, .46, .64]],
    body: rcSym([[0.50, -1.19, 0.06], [0.78, -1.06, 0.22], [0.965, -0.74, 0.12], [0.965, -0.36, 0.05], [0.92, -0.12, 0.06], [0.40, -0.12, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.95, -0.54, 0.29);
    rcShell(c, this.body, car.paint, -1.19, 1.93);
    // the buttress gaps, open to the road behind
    c.fillStyle = '#0a0c0f';
    for (const sx of [-1, 1]) { rcPath(c, rcSide([[0.48, -1.13, 0.02], [0.64, -1.02, 0.03], [0.56, -0.95, 0.02]], sx)); c.fill(); }
    // glass over the engine
    c.fillStyle = on ? '#0b0f15' : '#1c242d';
    rcPath(c, rcSym([[0.34, -1.17, 0.02], [0.44, -1.00, 0.02], [0.28, -0.97, 0.01]])); c.fill();
    if (fine) {
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 0.014;
      for (let i = 1; i < 4; i++) { const y = -1.15 + i * 0.045, x = 0.33 + i * 0.02; c.beginPath(); c.moveTo(-x, y); c.lineTo(x, y); c.stroke(); }
    }
    // the airbrake, full width, carbon on its edge
    c.fillStyle = rcMix(car.paint, 0, 0.30);
    c.beginPath(); c.roundRect(-0.82, -1.07, 1.64, 0.06, 0.02); c.fill();
    c.fillStyle = '#1a1c20'; c.fillRect(-0.82, -1.02, 1.64, 0.018);
    // black mesh tail
    c.fillStyle = '#121418';
    rcPath(c, rcSym([[0.82, -0.88, 0.05], [0.82, -0.42, 0.03], [0.30, -0.42, 0]])); c.fill();
    if (fine) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      let row = 0;
      for (let y = -0.85; y < -0.45; y += 0.045, row++) for (let x = -0.78; x < 0.76; x += 0.06)
        c.fillRect(x + (row & 1 ? 0.03 : 0), y, 0.026, 0.018);
    }
    // the lamp blades along the top edge, curling down at the corners
    c.lineCap = 'round';
    c.strokeStyle = rcLensTone(on, braking); c.lineWidth = 0.045;
    for (const sx of [-1, 1]) {
      c.beginPath(); c.moveTo(sx * 0.34, -0.93);
      c.quadraticCurveTo(sx * 0.80, -0.93, sx * 0.92, -0.70); c.stroke();
    }
    if (fine && (on || braking)) {
      c.strokeStyle = 'rgba(255,230,220,.6)'; c.lineWidth = 0.014;
      for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 0.36, -0.93); c.quadraticCurveTo(sx * 0.80, -0.93, sx * 0.91, -0.71); c.stroke(); }
    }
    c.lineCap = 'butt';
    for (const sx of [-1, 1]) rcGlow(c, sx * 0.70, -0.88, 0.5, on || braking);
    // carbon surround and the two pipes, high and central
    c.fillStyle = '#1b1d21';
    c.beginPath(); c.roundRect(-0.26, -0.75, 0.52, 0.18, 0.06); c.fill();
    for (const sx of [-1, 1]) rcPipe(c, sx * 0.13, -0.66, 0.075, 0.06);
    if (fine) rcPlateAt(c, -0.53, 0.30);
    // the diffuser
    c.fillStyle = '#15181c';
    rcPath(c, rcSym([[0.70, -0.40, 0.02], [0.86, -0.10, 0.04], [0.30, -0.10, 0]])); c.fill();
    if (fine) rcFins(c, 8, -0.70, 0.70, -0.36, -0.11);
  } },

  /* 458 Italia: round lamps set high in the corners, a black mesh band under
     them, a lip of a spoiler on the deck, and the three pipes stacked in a
     triangle in the middle of the diffuser, which is the giveaway. */
  f458: { w: 1.937, len: 4.53, h: 1.30, pipes: [[-0.13, -0.38], [0.13, -0.38], [0, -0.28]],
    prof: [[0, .95, .62, 'roof'], [.10, .91, .74, 'roof'], [.27, 1, .66, 'roof'], [.45, .98, .62, 'glass'], [.61, .66, .96, 'bonnet'], [.92, .60, .88, 'nose'], [1, .48, .66]],
    body: rcSym([[0.58, -1.20, 0.06], [0.82, -1.07, 0.24], [0.965, -0.78, 0.14], [0.96, -0.40, 0.05], [0.92, -0.13, 0.06], [0.40, -0.13, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.95, -0.53, 0.28);
    rcShell(c, this.body, car.paint, -1.20, 1.937);
    rcGlass(c, P, -0.46, -1.17, 0.92, 0.15, 0.05);
    c.fillStyle = rcMix(car.paint, 0, 0.40);              // the spoiler lip
    c.fillRect(-0.70, -1.215, 1.40, 0.03);
    // black band across the tail, mesh in it
    c.fillStyle = '#121418';
    rcPath(c, rcSym([[0.86, -0.68, 0.05], [0.86, -0.44, 0.03], [0.30, -0.44, 0]])); c.fill();
    if (fine) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let y = -0.65; y < -0.47; y += 0.04) for (let x = -0.80; x < 0.78; x += 0.06) c.fillRect(x, y, 0.028, 0.018);
    }
    // the round lamps, a ring of LEDs round each when lit
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.62, -0.93, 0.095], [0.81, -0.93, 0.095], [0.81, -0.74, 0.095], [0.62, -0.74, 0.095]], sx), on, braking, fine);
      if (fine) {
        c.strokeStyle = on || braking ? 'rgba(255,215,200,.65)' : 'rgba(255,255,255,.18)'; c.lineWidth = 0.016;
        c.beginPath(); c.arc(sx * 0.715, -0.835, 0.065, 0, 7); c.stroke();
      }
      rcGlow(c, sx * 0.715, -0.835, 0.45, on || braking);
    }
    if (fine) {
      c.fillStyle = '#e8c63a';                             // the badge
      c.beginPath(); c.roundRect(-0.035, -0.92, 0.07, 0.09, 0.01); c.fill();
      rcPlateAt(c, -0.62, 0.34);
    }
    // the diffuser, and the three pipes in a triangle
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.64, -0.44, 0.02], [0.80, -0.11, 0.04], [0.30, -0.11, 0]])); c.fill();
    if (fine) rcFins(c, 6, -0.62, 0.62, -0.20, -0.12);
    for (const [x, y] of [[-0.13, -0.38], [0.13, -0.38], [0, -0.28]]) rcPipe(c, x, y, 0.068, 0.055);
  } },

  /* AMG GT R: a long fastback window, a fixed wing on two struts, lamps as
     thin slits that run from the badge out round the corners, and the two big
     trapezoid pipes in the middle of the diffuser. */
  lfa: { w: 1.895, len: 4.505, h: 1.24, pipes: [[-0.085, -0.56], [0.085, -0.56], [0, -0.45]], prof: [], body: [], draw() {} },
  amggtr: { w: 2.007, len: 4.55, h: 1.284, pipes: [[-0.13, -0.25], [0.13, -0.25]],
    prof: [[0, .94, .66, 'roof'], [.12, .94, .76, 'roof'], [.30, 1, .70, 'roof'], [.46, .97, .64, 'glass'], [.56, .70, .96, 'bonnet'], [.93, .64, .88, 'nose'], [1, .52, .70]],
    body: rcSym([[0.56, -1.28, 0.08], [0.82, -1.12, 0.24], [0.97, -0.80, 0.14], [0.965, -0.42, 0.05], [0.93, -0.15, 0.06], [0.40, -0.15, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.96, -0.56, 0.29);
    rcShell(c, this.body, car.paint, -1.28, 2.007);
    rcGlass(c, P, -0.50, -1.26, 1.00, 0.22, 0.08);
    // the wing, on its two struts
    c.fillStyle = '#16191d';
    for (const sx of [-1, 1]) c.fillRect(sx * 0.30 - 0.025, -1.14, 0.05, 0.14);
    c.fillStyle = '#1a1d22';
    c.beginPath(); c.roundRect(-0.88, -1.22, 1.76, 0.07, 0.02); c.fill();
    c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(-0.86, -1.22, 1.72, 0.012);
    for (const sx of [-1, 1]) { c.fillStyle = '#121418'; c.fillRect(sx * 0.88 - (sx < 0 ? 0 : 0.03), -1.26, 0.03, 0.14); }
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.22, -0.93, 0.02], [0.86, -0.96, 0.04], [0.90, -0.86, 0.03], [0.30, -0.86, 0.02]], sx), on, braking, fine);
      rcGlow(c, sx * 0.60, -0.90, 0.5, on || braking);
    }
    if (fine) {
      c.fillStyle = 'rgba(235,238,242,.85)';
      c.font = '700 0.07px sans-serif'; c.textAlign = 'center';
      c.fillText('AMG', 0, -0.76);
      rcPlateAt(c, -0.64, 0.36);
    }
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.66, -0.46, 0.03], [0.86, -0.12, 0.04], [0.30, -0.12, 0]])); c.fill();
    if (fine) rcFins(c, 5, -0.62, 0.62, -0.42, -0.13);
    // the trapezoid pipes
    for (const sx of [-1, 1]) {
      const g = c.createLinearGradient(0, -0.33, 0, -0.17);
      g.addColorStop(0, '#d5dae0'); g.addColorStop(1, '#6a7078');
      c.fillStyle = g;
      rcPath(c, rcSide([[0.04, -0.33, 0.02], [0.23, -0.33, 0.02], [0.21, -0.17, 0.02], [0.06, -0.17, 0.02]], sx)); c.fill();
      c.fillStyle = '#0d0f12';
      rcPath(c, rcSide([[0.065, -0.305, 0.015], [0.205, -0.305, 0.015], [0.19, -0.195, 0.015], [0.08, -0.195, 0.015]], sx)); c.fill();
    }
  } },

  /* Type R: the wing is the car, standing on two struts off the tailgate.
     Boomerang lamps joined by a gloss black bar with the H in it, black vents
     in each corner of the bumper with the reflectors inside them, and three
     pipes in the middle of the diffuser. */
  typer: { w: 1.89, len: 4.4, h: 1.5, pipes: [[-0.19, -0.20], [0, -0.20], [0.19, -0.20]],
    prof: [[0, 1, .72, 'roof'], [.08, .95, .78, 'roof'], [.46, .96, .76, 'glass'], [.62, .71, .97, 'bonnet'], [.93, .67, .93, 'nose'], [1, .56, .76]],
    body: rcSym([[0.66, -1.44, 0.08], [0.87, -1.18, 0.20], [0.945, -0.80, 0.10], [0.94, -0.40, 0.05], [0.90, -0.20, 0.06], [0.40, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.92, -0.58, 0.23);
    rcShell(c, this.body, car.paint, -1.44, 1.89);
    rcGlass(c, P, -0.68, -1.40, 1.36, 0.38, 0.06);
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 0.022;     // wiper
      c.beginPath(); c.moveTo(-0.06, -1.04); c.lineTo(0.36, -1.24); c.stroke();
      c.fillStyle = rcLensTone(false, braking); c.fillRect(-0.18, -1.425, 0.36, 0.025);  // high brake light
    }
    // the gloss black bar, and the lamps it joins
    c.fillStyle = '#121418';
    c.beginPath(); c.roundRect(-0.50, -1.00, 1.00, 0.10, 0.02); c.fill();
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.46, -1.01, 0.02], [0.88, -1.04, 0.05], [0.93, -0.90, 0.05], [0.84, -0.80, 0.03], [0.66, -0.88, 0.03], [0.48, -0.90, 0.02]], sx), on, braking, fine);
      rcGlow(c, sx * 0.72, -0.93, 0.5, on || braking);
    }
    if (fine) {
      c.strokeStyle = 'rgba(235,238,242,.85)'; c.lineWidth = 0.016;   // the H
      c.beginPath(); c.moveTo(-0.04, -0.98); c.lineTo(-0.035, -0.92); c.moveTo(0.04, -0.98); c.lineTo(0.035, -0.92);
      c.moveTo(-0.037, -0.95); c.lineTo(0.037, -0.95); c.stroke();
      rcPlateAt(c, -0.80, 0.36);
      c.fillStyle = '#d8352c'; c.fillRect(-0.05, -0.60, 0.10, 0.05);   // the red badge
    }
    // corner vents, with the reflectors standing in them
    for (const sx of [-1, 1]) {
      c.fillStyle = '#101216';
      rcPath(c, rcSide([[0.60, -0.62, 0.02], [0.93, -0.72, 0.04], [0.93, -0.34, 0.03], [0.70, -0.34, 0.02]], sx));
      c.fill();
      c.fillStyle = braking ? '#ff5a45' : '#a8322a';
      c.fillRect(sx * 0.87 - 0.02, -0.64, 0.04, 0.24);
    }
    // the wing, its struts, and its end plates, above everything
    c.fillStyle = rcMix(car.paint, 0, 0.55);
    for (const sx of [-1, 1]) {
      c.beginPath(); c.moveTo(sx * 0.40, -1.00); c.lineTo(sx * 0.48, -1.00); c.lineTo(sx * 0.47, -1.62); c.lineTo(sx * 0.41, -1.62); c.fill();
    }
    c.fillStyle = '#1a1d22';
    c.beginPath(); c.roundRect(-0.80, -1.70, 1.60, 0.10, 0.03); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-0.78, -1.695, 1.56, 0.02);
    c.fillStyle = '#101216';
    for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 0.80 - (sx < 0 ? 0 : 0.045), -1.74, 0.045, 0.19, 0.01); c.fill(); }
    // the diffuser and its three pipes
    c.fillStyle = '#1b1e23';
    rcPath(c, rcSym([[0.50, -0.36, 0.03], [0.58, -0.08, 0.04], [0.30, -0.08, 0]])); c.fill();
    if (fine) { rcFins(c, 2, 0.30, 0.52, -0.34, -0.09); rcFins(c, 2, -0.52, -0.30, -0.34, -0.09); }
    for (const x of [-0.19, 0, 0.19]) rcPipe(c, x, -0.20, x === 0 ? 0.078 : 0.064, x === 0 ? 0.078 : 0.064);
  } },

  /* R34: four round lamps in chrome rings, a flat square boot, a wing on the
     lid at roof height, the badge between the lamps and a carbon diffuser. */
  r34: { w: 1.785, len: 4.6, h: 1.42, pipes: [[-0.20, -0.15], [0.20, -0.15]],
    prof: [[0, 1, .66, 'roof'], [.10, .93, .74, 'roof'], [.24, .96, .72, 'roof'], [.46, .94, .70, 'glass'], [.62, .69, .97, 'bonnet'], [.92, .65, .92, 'nose'], [1, .55, .76]],
    body: rcSym([[0.72, -1.34, 0.06], [0.86, -1.10, 0.12], [0.893, -0.70, 0.06], [0.886, -0.36, 0.04], [0.86, -0.20, 0.05], [0.40, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.87, -0.56, 0.22);
    rcShell(c, this.body, car.paint, -1.34, 1.785);
    c.fillStyle = on ? '#0e131a' : '#26323f';           // the rear screen, narrowing to the roof
    rcPath(c, rcSym([[0.58, -1.31, 0.04], [0.70, -1.05, 0.03]])); c.fill();
    c.save(); c.clip();
    c.fillStyle = on ? 'rgba(120,100,150,.16)' : 'rgba(190,210,230,.26)'; c.fillRect(-0.7, -1.31, 1.4, 0.09);
    c.restore();
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.34)'; c.lineWidth = 0.014;   // boot lid
      c.beginPath(); c.moveTo(-0.80, -0.62); c.lineTo(-0.80, -1.00); c.lineTo(0.80, -1.00); c.lineTo(0.80, -0.62); c.stroke();
    }
    // four round lamps
    for (const sx of [-1, 1]) for (const dx of [0.38, 0.66]) {
      const x = sx * dx, y = -0.84;
      c.fillStyle = '#c9ced4';
      c.beginPath(); c.arc(x, y, 0.13, 0, 7); c.fill();
      c.fillStyle = rcLensTone(on, braking);
      c.beginPath(); c.arc(x, y, 0.108, 0, 7); c.fill();
      if (fine) {
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.016;
        c.beginPath(); c.arc(x, y, 0.062, 0, 7); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.34)';
        c.beginPath(); c.ellipse(x - 0.035, y - 0.045, 0.04, 0.022, -0.5, 0, 7); c.fill();
      }
      rcGlow(c, x, y, 0.34, on || braking);
    }
    if (fine) {
      c.fillStyle = 'rgba(235,238,242,.75)';             // the badge, as three letters
      for (const x of [-0.07, 0, 0.07]) c.fillRect(x - 0.022, -0.86, 0.044, 0.045);
      rcPlateAt(c, -0.64, 0.36);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.78 - (sx < 0 ? 0 : 0.09), -0.44, 0.09, 0.03);
    }
    // the wing, on the lid, at roof height
    c.fillStyle = rcMix(car.paint, 0, 0.45);
    for (const sx of [-1, 1]) {
      c.beginPath(); c.moveTo(sx * 0.46, -1.01); c.lineTo(sx * 0.58, -1.01); c.lineTo(sx * 0.56, -1.55); c.lineTo(sx * 0.48, -1.55); c.fill();
    }
    rcPath(c, rcSym([[0.72, -1.64, 0.03], [0.74, -1.54, 0.02]]));
    c.fillStyle = rcPaint(c, car.paint, -1.66); c.fill();
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-0.70, -1.635, 1.40, 0.018);
    c.fillStyle = '#20242a';
    for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 0.75 - (sx < 0 ? 0 : 0.045), -1.69, 0.045, 0.18, 0.01); c.fill(); }
    // carbon underneath
    c.fillStyle = '#1a1c20';
    rcPath(c, rcSym([[0.70, -0.30, 0.04], [0.76, -0.08, 0.04], [0.30, -0.08, 0]])); c.fill();
    if (fine) rcFins(c, 5, -0.56, 0.56, -0.26, -0.09);
    for (const sx of [-1, 1]) rcPipe(c, sx * 0.20, -0.15, 0.08, 0.075);
  } },

  /* Supra RZ: round everywhere, with the hoop wing standing clear of the boot
     on its two uprights and the high brake light in the middle of it. The
     lamps are three rounds a side under one smoked band that runs the width of
     the car, and there is one big pipe, out on the right. */
  supra: { w: 1.81, len: 4.52, h: 1.275, pipes: [[0.55, -0.22]],
    prof: [[0, 1, .66, 'roof'], [.10, .96, .74, 'roof'], [.28, 1, .68, 'roof'], [.48, .97, .64, 'glass'], [.64, .70, .96, 'bonnet'], [.93, .65, .90, 'nose'], [1, .53, .72]],
    body: rcSym([[0.52, -1.275, 0.14], [0.78, -1.12, 0.30], [0.905, -0.78, 0.22], [0.90, -0.44, 0.08], [0.86, -0.22, 0.08], [0.40, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.88, -0.58, 0.24);
    rcShell(c, this.body, car.paint, -1.275, 1.81);
    c.fillStyle = on ? '#0e131a' : '#26323f';            // the rear screen, curved
    rcPath(c, rcSym([[0.46, -1.25, 0.10], [0.66, -1.06, 0.06]])); c.fill();
    c.save(); c.clip();
    c.fillStyle = on ? 'rgba(120,100,150,.16)' : 'rgba(190,210,230,.26)'; c.fillRect(-0.7, -1.25, 1.4, 0.07);
    c.restore();
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.30)'; c.lineWidth = 0.014;   // the boot lid
      c.beginPath(); c.moveTo(-0.70, -0.66); c.quadraticCurveTo(-0.74, -0.98, -0.62, -1.02);
      c.lineTo(0.62, -1.02); c.quadraticCurveTo(0.74, -0.98, 0.70, -0.66); c.stroke();
    }
    // the smoked band with the three rounds a side in it
    c.fillStyle = on ? '#1a0c0c' : '#2b1414';
    c.beginPath(); c.roundRect(-0.87, -0.93, 1.74, 0.20, 0.09); c.fill();
    for (const sx of [-1, 1]) for (const dx of [0.30, 0.52, 0.74]) {
      const x = sx * dx, y = -0.83, r = 0.085;
      c.fillStyle = dx < 0.3 ? (on ? '#cfc9c0' : '#8c8780') : rcLensTone(on, braking);   // reversing lamps innermost
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      if (fine) {
        c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 0.012;
        c.beginPath(); c.arc(x, y, r * 0.55, 0, 7); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.28)';
        c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.4, r * 0.35, r * 0.18, -0.5, 0, 7); c.fill();
      }
    }
    for (const sx of [-1, 1]) rcGlow(c, sx * 0.62, -0.83, 0.5, on || braking);
    if (fine) {
      c.strokeStyle = 'rgba(235,238,242,.85)'; c.lineWidth = 0.016;   // the emblem
      c.beginPath(); c.ellipse(0, -0.83, 0.08, 0.05, 0, 0, 7); c.stroke();
      c.beginPath(); c.ellipse(0, -0.83, 0.03, 0.05, 0, 0, 7); c.stroke();
      rcPlateAt(c, -0.64, 0.36);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.80 - (sx < 0 ? 0 : 0.10), -0.44, 0.10, 0.035);
    }
    // the hoop: two uprights off the boot, the wing across them, the brake light in it
    c.fillStyle = rcMix(car.paint, 0, 0.12);
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * 0.62, -1.02); c.lineTo(sx * 0.76, -1.02);
      c.quadraticCurveTo(sx * 0.76, -1.30, sx * 0.72, -1.40);
      c.lineTo(sx * 0.64, -1.40); c.quadraticCurveTo(sx * 0.66, -1.20, sx * 0.62, -1.02);
      c.fill();
    }
    rcPath(c, rcSym([[0.70, -1.47, 0.05], [0.76, -1.37, 0.03], [0.30, -1.36, 0]]));
    c.fillStyle = rcPaint(c, car.paint, -1.48); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-0.68, -1.46, 1.36, 0.02);
    c.fillStyle = rcLensTone(false, braking); c.fillRect(-0.16, -1.42, 0.32, 0.03);
    // underneath: the valance and the one big pipe
    c.fillStyle = '#1c1f24';
    rcPath(c, rcSym([[0.82, -0.32, 0.06], [0.84, -0.20, 0.05], [0.30, -0.19, 0]])); c.fill();
    rcPipe(c, 0.55, -0.22, 0.10, 0.08);
  } },

  /* M3 E46: a square saloon shape with the arches pushed out, L shaped lamps
     split between the wing and the boot lid, a small lip on the boot, the
     roundel in the middle, the badge in its three colours, and four pipes in
     two pairs. */
  m3: { w: 1.78, len: 4.49, h: 1.37, pipes: [[-0.50, -0.17], [-0.36, -0.17], [0.36, -0.17], [0.50, -0.17]],
    prof: [[0, 1, .70, 'roof'], [.14, 1, .76, 'roof'], [.42, .99, .74, 'glass'], [.58, .72, .97, 'bonnet'], [.92, .69, .93, 'nose'], [1, .57, .76]],
    body: rcSym([[0.62, -1.37, 0.10], [0.80, -1.14, 0.20], [0.89, -0.78, 0.10], [0.89, -0.40, 0.06], [0.86, -0.22, 0.06], [0.40, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.87, -0.56, 0.25);
    rcShell(c, this.body, car.paint, -1.37, 1.78);
    c.fillStyle = on ? '#0e131a' : '#26323f';
    rcPath(c, rcSym([[0.52, -1.33, 0.06], [0.62, -1.08, 0.04]])); c.fill();
    c.save(); c.clip();
    c.fillStyle = on ? 'rgba(120,100,150,.16)' : 'rgba(190,210,230,.26)'; c.fillRect(-0.7, -1.33, 1.4, 0.08);
    c.restore();
    c.fillStyle = rcMix(car.paint, 0, 0.28);             // the lip on the boot
    c.beginPath(); c.roundRect(-0.64, -1.045, 1.28, 0.03, 0.01); c.fill();
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = 0.014;   // the boot lid, between the lamps
      c.beginPath(); c.moveTo(-0.66, -0.66); c.lineTo(-0.66, -1.00); c.lineTo(0.66, -1.00); c.lineTo(0.66, -0.66); c.stroke();
    }
    // the L lamps: the outer part on the wing, the inner on the lid
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.46, -0.98, 0.02], [0.87, -0.99, 0.05], [0.89, -0.82, 0.04], [0.86, -0.74, 0.03], [0.70, -0.74, 0.02], [0.68, -0.88, 0.02], [0.46, -0.88, 0.02]], sx), on, braking, fine);
      if (fine) {
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(sx * 0.66 - 0.006, -0.99, 0.012, 0.12);   // the split
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(sx * 0.78 - 0.04, -0.84, 0.08, 0.05);
      }
      rcGlow(c, sx * 0.72, -0.88, 0.45, on || braking);
    }
    if (fine) {
      c.fillStyle = '#eceef0';                            // the roundel
      c.beginPath(); c.arc(0, -0.93, 0.045, 0, 7); c.fill();
      c.fillStyle = '#3f7fc0';
      c.beginPath(); c.moveTo(0, -0.93); c.arc(0, -0.93, 0.032, -Math.PI / 2, 0); c.fill();
      c.beginPath(); c.moveTo(0, -0.93); c.arc(0, -0.93, 0.032, Math.PI / 2, Math.PI); c.fill();
      c.strokeStyle = '#1b1e23'; c.lineWidth = 0.008; c.beginPath(); c.arc(0, -0.93, 0.045, 0, 7); c.stroke();
      for (const [k, col] of [[0, '#5aa9e6'], [1, '#2a3b8f'], [2, '#d8352c']]) {   // the badge
        c.fillStyle = col; c.fillRect(0.46 + k * 0.022, -0.84, 0.018, 0.05);
      }
      c.fillStyle = 'rgba(235,238,242,.85)'; c.fillRect(0.54, -0.84, 0.06, 0.05);
      rcPlateAt(c, -0.66, 0.36);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.80 - (sx < 0 ? 0 : 0.09), -0.42, 0.09, 0.03);
    }
    // the valance, cut away for the pipes, and the four of them
    c.fillStyle = '#1c1f24';
    rcPath(c, rcSym([[0.80, -0.30, 0.06], [0.82, -0.12, 0.05], [0.30, -0.12, 0]])); c.fill();
    for (const x of [-0.50, -0.36, 0.36, 0.50]) rcPipe(c, x, -0.17, 0.058, 0.058);
  } },

  /* 911: hips wider than the cabin and not a straight line on it. A small rear
     screen, the engine lid with its vertical slats and the brake light between
     them, the spoiler's shut line, and the light bar across the whole car
     with the name under it. */
  carrera: { w: 1.85, len: 4.5, h: 1.32, pipes: [[-0.28, -0.17], [0.28, -0.17]],
    prof: [[0, .98, .66, 'roof'], [.14, .94, .76, 'roof'], [.32, 1, .68, 'roof'], [.50, .97, .64, 'glass'], [.68, .70, .94, 'bonnet'], [.92, .64, .86, 'nose'], [1, .53, .70]],
    body: rcSym([[0.46, -1.31, 0.14], [0.72, -1.18, 0.34], [0.925, -0.76, 0.26], [0.915, -0.44, 0.08], [0.86, -0.22, 0.07], [0.40, -0.21, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.90, -0.54, 0.25);
    rcShell(c, this.body, car.paint, -1.31, 1.85);
    rcGlass(c, P, -0.44, -1.29, 0.88, 0.11, 0.05);
    // the engine lid: vertical slats, the brake light standing in the middle
    c.fillStyle = '#16191d';
    c.beginPath(); c.roundRect(-0.52, -1.16, 1.04, 0.18, 0.03); c.fill();
    if (fine) {
      c.fillStyle = rcMix(car.paint, 0, 0.25);
      for (let x = -0.49; x < 0.5; x += 0.045) if (Math.abs(x) > 0.05) c.fillRect(x, -1.15, 0.022, 0.16);
    }
    c.fillStyle = rcLensTone(false, braking);
    c.fillRect(-0.025, -1.15, 0.05, 0.16);
    if (fine) {
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.014;   // the spoiler's edge
      c.beginPath(); c.moveTo(-0.66, -0.97); c.quadraticCurveTo(0, -0.95, 0.66, -0.97); c.stroke();
    }
    // the bar, and the slim lamps it runs into
    c.fillStyle = rcLensTone(on, braking);
    c.fillRect(-0.62, -0.905, 1.24, 0.03);
    for (const sx of [-1, 1])
      rcLens(c, rcSide([[0.60, -0.93, 0.02], [0.84, -0.94, 0.04], [0.90, -0.87, 0.03], [0.84, -0.85, 0.02], [0.60, -0.86, 0.02]], sx), on, braking, fine);
    rcGlow(c, 0, -0.89, 1.0, on || braking);
    if (fine) {
      c.fillStyle = 'rgba(40,40,40,.75)';                // the name under the bar
      for (let i = 0; i < 7; i++) c.fillRect(-0.24 + i * 0.075, -0.80, 0.04, 0.05);
      rcPlateAt(c, -0.62, 0.34);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.84 - 0.02, -0.54, 0.04, 0.14);
    }
    c.fillStyle = '#1b1e23';
    rcPath(c, rcSym([[0.74, -0.34, 0.05], [0.80, -0.08, 0.04], [0.30, -0.08, 0]])); c.fill();
    if (fine) rcFins(c, 3, -0.16, 0.16, -0.30, -0.09);
    for (const sx of [-1, 1]) rcPipe(c, sx * 0.28, -0.17, 0.095, 0.055);
  } },

  /* Land Cruiser: tall and square, but rounded at every corner. A big screen
     with its heater lines and wiper, a spoiler with the high brake light, rails
     on the roof, lamps that run in from the corners, chrome across the
     tailgate, a plastic bumper with a step, and the towbar. */
  /* Mustang: wide hips, a flat boot with a lip on it, and the one thing that
     says Mustang from behind and nothing else does, three vertical bars a
     side in a black recess. A pony in the middle and two oval pipes under a
     black valance. */
  stang: { w: 1.92, len: 4.79, h: 1.38, pipes: [[-0.34, -0.17], [0.34, -0.17]],
    prof: [[0, .95, .72, 'roof'], [.16, .98, .78, 'roof'], [.44, .96, .76, 'glass'],
      [.60, .74, .98, 'bonnet'], [.93, .71, .94, 'nose'], [1, .58, .78]],
    body: rcSym([[0.58, -1.38, 0.12], [0.84, -1.20, 0.22], [0.955, -0.86, 0.14], [0.95, -0.44, 0.06], [0.90, -0.22, 0.08], [0.42, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.93, -0.56, 0.28);
    rcShell(c, this.body, car.paint, -1.38, 1.92);
    c.fillStyle = on ? '#0d1218' : '#23303d';                  // the screen, well raked
    rcPath(c, rcSym([[0.46, -1.35, 0.06], [0.60, -1.12, 0.05]])); c.fill();
    c.save(); c.clip();
    c.fillStyle = on ? 'rgba(120,100,150,.15)' : 'rgba(190,210,230,.24)';
    c.fillRect(-0.7, -1.35, 1.4, 0.09);
    c.restore();
    c.fillStyle = rcMix(car.paint, 255, 0.12);                 // the ducktail
    c.beginPath(); c.roundRect(-0.70, -1.09, 1.40, 0.055, 0.02); c.fill();
    c.fillStyle = rcLensTone(false, braking);
    c.fillRect(-0.16, -1.075, 0.32, 0.022);
    // the recess the lamps sit in, right across the back
    c.fillStyle = on ? '#0b0e12' : '#15181d';
    c.beginPath(); c.roundRect(-0.90, -1.00, 1.80, 0.30, 0.035); c.fill();
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const x = sx * (0.36 + k * 0.17);
        rcLens(c, rcSide([[Math.abs(x) - 0.055, -0.975, 0.015], [Math.abs(x) + 0.055, -0.965, 0.015],
          [Math.abs(x) + 0.062, -0.745, 0.015], [Math.abs(x) - 0.048, -0.755, 0.015]], x < 0 ? -1 : 1), on, braking, fine);
      }
      rcGlow(c, sx * 0.53, -0.86, 0.50, on || braking);
    }
    if (fine) {
      // the pony, as the shape it is at this size: a body and a streaming tail
      c.fillStyle = 'rgba(214,218,224,.92)';
      c.beginPath();
      c.moveTo(-0.075, -0.855); c.lineTo(0.015, -0.895); c.lineTo(0.075, -0.875);
      c.lineTo(0.052, -0.845); c.lineTo(0.075, -0.815); c.lineTo(-0.02, -0.825);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(214,218,224,.55)';
      c.fillRect(-0.115, -0.868, 0.05, 0.016);
      rcPlateAt(c, -0.62, 0.38);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.84 - (sx < 0 ? 0 : 0.09), -0.42, 0.09, 0.035);
    }
    // the valance, its diffuser and the two big ovals
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.88, -0.32, 0.07], [0.86, -0.11, 0.05], [0.30, -0.11, 0]])); c.fill();
    if (fine) rcFins(c, 5, -0.30, 0.30, -0.24, -0.12);
    for (const x of [-0.34, 0.34]) rcPipe(c, x, -0.17, 0.085, 0.05);
  } },

  /* RS6: an estate, so the back of it is nearly upright, with a roof spoiler
     over a big screen and a wiper on it. Slim lamps a long way apart with a
     dark strip between them, the four rings in the middle of it, and the two
     ovals out at the corners where Audi puts them. */
  rs6: { w: 1.95, len: 5.0, h: 1.46, pipes: [[-0.56, -0.18], [0.56, -0.18]],
    prof: [[0, 1, .80, 'roof'], [.22, 1, .84, 'roof'], [.56, .99, .80, 'glass'],
      [.72, .75, .98, 'bonnet'], [.94, .72, .94, 'nose'], [1, .60, .80]],
    body: rcSym([[0.66, -1.46, 0.08], [0.885, -1.38, 0.13], [0.965, -0.90, 0.10], [0.965, -0.44, 0.06], [0.92, -0.22, 0.08], [0.44, -0.20, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.94, -0.58, 0.27);
    // the roof spoiler stands proud of the tailgate, with a fin each side
    c.fillStyle = rcMix(car.paint, 0, 0.18);
    c.beginPath(); c.roundRect(-0.70, -1.565, 1.40, 0.075, 0.028); c.fill();
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * 0.70, -1.49); c.lineTo(sx * 0.80, -1.49);
      c.lineTo(sx * 0.72, -1.38); c.lineTo(sx * 0.66, -1.40);
      c.closePath(); c.fill();
    }
    c.fillStyle = rcLensTone(false, braking);
    c.fillRect(-0.20, -1.565, 0.40, 0.026);
    rcShell(c, this.body, car.paint, -1.46, 1.95);
    c.fillStyle = on ? '#0c1016' : '#202c38';                  // the tailgate glass
    rcPath(c, rcSym([[0.74, -1.43, 0.06], [0.755, -1.02, 0.05]])); c.fill();
    c.save(); c.clip();
    c.fillStyle = on ? 'rgba(120,100,150,.14)' : 'rgba(190,210,230,.22)';
    c.fillRect(-0.8, -1.43, 1.6, 0.14);
    if (fine) {                                                // the wiper across it
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 0.02;
      c.beginPath(); c.moveTo(0.12, -1.03); c.lineTo(-0.42, -1.26); c.stroke();
    }
    c.restore();
    // the dark strip between the lamps, which is what makes them look wide
    c.fillStyle = on ? '#0a0d11' : '#16191e';
    c.beginPath(); c.roundRect(-0.92, -0.965, 1.84, 0.17, 0.03); c.fill();
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.30, -0.945, 0.02], [0.905, -0.955, 0.04], [0.925, -0.84, 0.035],
        [0.70, -0.815, 0.02], [0.30, -0.825, 0.02]], sx), on, braking, fine);
      if (fine) {
        c.fillStyle = 'rgba(255,255,255,.34)';
        c.fillRect(sx * 0.74 - (sx < 0 ? 0 : 0.10), -0.905, 0.10, 0.035);
      }
      rcGlow(c, sx * 0.62, -0.88, 0.50, on || braking);
    }
    if (fine) {
      c.strokeStyle = 'rgba(226,230,236,.9)'; c.lineWidth = 0.016;   // the four rings
      for (let k = 0; k < 4; k++) {
        c.beginPath(); c.ellipse(-0.105 + k * 0.07, -0.885, 0.042, 0.038, 0, 0, 7); c.stroke();
      }
      c.fillStyle = 'rgba(226,230,236,.75)';
      c.font = '0.06px ' + MONO;
      c.textAlign = 'center';
      c.fillText('RS 6', 0, -0.71);
      rcPlateAt(c, -0.62, 0.42);
      c.fillStyle = '#b3342b';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.86 - (sx < 0 ? 0 : 0.09), -0.42, 0.09, 0.035);
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 0.014;        // the tailgate shut
      c.beginPath(); c.moveTo(-0.90, -1.00); c.lineTo(0.90, -1.00); c.stroke();
    }
    // the diffuser, and the ovals out at the corners
    c.fillStyle = '#16191d';
    rcPath(c, rcSym([[0.90, -0.34, 0.07], [0.88, -0.11, 0.05], [0.32, -0.11, 0]])); c.fill();
    if (fine) rcFins(c, 6, -0.32, 0.32, -0.26, -0.12);
    for (const x of [-0.56, 0.56]) rcPipe(c, x, -0.18, 0.095, 0.055);
  } },

  cruiser: { w: 1.98, len: 5.0, h: 2.05, pipes: [[0.62, -0.20]],
    prof: [[0, 1, .92, 'roof'], [.18, 1, .94, 'roof'], [.60, .99, .92, 'glass'], [.74, .77, .98, 'bonnet'], [.95, .74, .94, 'nose'], [1, .63, .80]],
    body: rcSym([[0.88, -1.96, 0.08], [0.965, -1.72, 0.12], [0.99, -0.70, 0.05], [0.985, -0.50, 0.03], [0.40, -0.50, 0]]),
    draw(c, car, P, braking, fine) {
    const on = rcIsNight(P);
    rcTyres(c, 0.95, -0.76, 0.29);
    rcShell(c, this.body, car.paint, -1.96, 1.98);
    rcGlass(c, P, -0.80, -1.86, 1.60, 0.54, 0.06);
    if (fine) {
      c.strokeStyle = 'rgba(200,140,110,.18)'; c.lineWidth = 0.008;   // the heater lines
      for (let y = -1.74; y < -1.36; y += 0.05) { c.beginPath(); c.moveTo(-0.70, y); c.lineTo(0.70, y); c.stroke(); }
      c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 0.022;
      c.beginPath(); c.moveTo(0, -1.34); c.lineTo(-0.42, -1.58); c.stroke();
    }
    c.fillStyle = rcMix(car.paint, 255, 0.10);             // spoiler and the high brake light
    c.beginPath(); c.roundRect(-0.64, -2.04, 1.28, 0.09, 0.03); c.fill();
    c.fillStyle = rcLensTone(false, braking);
    c.fillRect(-0.24, -2.00, 0.48, 0.03);
    c.fillStyle = '#2a2e34';
    for (const sx of [-1, 1]) c.fillRect(sx * 0.86 - (sx < 0 ? 0 : 0.09), -2.03, 0.09, 0.08);
    // lamps running in from the corners, with the chrome between them
    for (const sx of [-1, 1]) {
      rcLens(c, rcSide([[0.54, -1.30, 0.02], [0.985, -1.33, 0.05], [0.985, -1.06, 0.04], [0.80, -1.08, 0.03], [0.74, -1.18, 0.02], [0.54, -1.20, 0.02]], sx), on, braking, fine);
      if (fine) {
        c.fillStyle = 'rgba(255,255,255,.5)';
        c.fillRect(sx * 0.93 - (sx < 0 ? 0 : 0.10), -1.15, 0.10, 0.06);
      }
      rcGlow(c, sx * 0.80, -1.22, 0.55, on || braking);
    }
    if (fine) {
      c.fillStyle = 'rgba(235,238,242,.60)';
      c.fillRect(-0.54, -1.27, 1.08, 0.05);
      c.strokeStyle = 'rgba(235,238,242,.85)'; c.lineWidth = 0.016;   // the emblem
      c.beginPath(); c.ellipse(0, -1.14, 0.09, 0.06, 0, 0, 7); c.stroke();
      c.beginPath(); c.ellipse(0, -1.14, 0.035, 0.06, 0, 0, 7); c.stroke();
      rcPlateAt(c, -0.94, 0.38);
      c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = 0.014;
      c.beginPath(); c.moveTo(-0.90, -1.00); c.lineTo(0.90, -1.00); c.stroke();
    }
    // the bumper, its step, the reflectors, the towbar and the pipe
    c.fillStyle = '#2a2e34';
    rcPath(c, rcSym([[0.99, -0.62, 0.05], [0.97, -0.24, 0.06], [0.30, -0.24, 0]])); c.fill();
    c.fillStyle = '#8f959c';
    c.beginPath(); c.roundRect(-0.62, -0.34, 1.24, 0.08, 0.02); c.fill();
    c.fillStyle = '#b3342b';
    for (const sx of [-1, 1]) c.fillRect(sx * 0.86 - (sx < 0 ? 0 : 0.10), -0.52, 0.10, 0.04);
    c.fillStyle = '#16191d';
    c.fillRect(-0.08, -0.22, 0.16, 0.12);
    c.beginPath(); c.arc(0, -0.10, 0.045, 0, 7); c.fill();
    rcPipe(c, 0.62, -0.20, 0.07, 0.045);
  } }
};

/* Unburnt fuel lighting off in the exhaust: a blue root, an orange body and a
   white core, one at each pipe, so the three centre pipes of the Type R and
   the single hexagonal one of the Huracan read differently. */
function rcFlame(c, f, k, P, big) {
  if (!f.pipes) return;
  /* Seen from directly behind, a flame out of a pipe is a bloom rather than a
     tongue: you are looking down the length of it. But a bloom is not a
     target. This drew five circles on one centre, orange then blue then
     white, so it read as a dartboard, and it painted the blue heart last and
     widest, covering the hot middle it was meant to sit under.

     Three things changed. It composites additively, because fire is light
     rather than paint. The flicker comes off the clock instead of
     Math.random, which picked a new size every frame and read as noise rather
     than as burning. And k, the flame's remaining life, is finally used: it
     was accepted and ignored, so every flame held full strength for its whole
     duration and then disappeared, which is what made it look switched on
     rather than lit. */
  const heavy = Math.min(2.2, big || 1);
  const night = rcIsNight(P);
  // k is the seconds left on it. A flame is hardest as it leaves and dies off
  // after, so the shape of it over its life is a fast rise and a longer fall.
  const life = Math.max(0, Math.min(1, k / (RC.flameT0 || 0.16)));
  // Hardest at the moment it lights and falling away after. An earlier curve
  // here peaked halfway through the decay instead, which put the weakest part
  // of the flame at the bang.
  const bloom = Math.pow(life, 0.55);
  if (bloom <= 0.02) return;
  const t = performance.now() / 1000;
  const map = RC.car && RC.car.flameMap;

  // what it throws on the road it has just left
  if (heavy > 1.3) {
    const r = f.w * 0.40 * heavy * (0.70 + 0.30 * bloom);
    const a = (night ? 0.22 : 0.11) * bloom;
    const g0 = c.createRadialGradient(0, 0.06, 0, 0, 0.06, r);
    g0.addColorStop(0, 'rgba(255,146,54,' + a.toFixed(3) + ')');
    g0.addColorStop(1, 'rgba(255,120,40,0)');
    c.save(); c.scale(1, 0.42); c.fillStyle = g0;
    c.beginPath(); c.arc(0, 0.14, r, 0, 7); c.fill(); c.restore();
  }

  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < f.pipes.length; i++) {
    const px = f.pipes[i][0], py = f.pipes[i][1];
    // each pipe burns on its own phase, so three pipes do not pulse as one
    const ph = i * 2.4 + px * 31;
    const fl = 0.78 + 0.22 * Math.sin(t * 37 + ph) * Math.sin(t * 23.3 + ph * 1.7);
    const rl = (0.050 + 0.017 * fl) * heavy * (0.60 + 0.40 * bloom);

    /* The plume as three lobes at small offsets rather than one circle: the
       edge comes out ragged, and each lobe sits a little higher than the one
       under it because hot gas goes up. */
    for (let j = 0; j < 3; j++) {
      const ox = px + Math.sin(t * 19 + ph + j * 2.1) * rl * 0.30;
      const oy = py - rl * (0.18 + j * 0.26) * (0.60 + 0.40 * fl);
      const rr = rl * (2.0 - j * 0.45);
      const a = (0.30 - j * 0.07) * bloom;
      const g = c.createRadialGradient(ox, oy, 0, ox, oy, rr);
      g.addColorStop(0, 'rgba(255,190,96,' + a.toFixed(3) + ')');
      g.addColorStop(0.45, 'rgba(255,128,34,' + (a * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(210,60,20,0)');
      c.save(); c.translate(ox, oy); c.scale(1, 1.25); c.translate(-ox, -oy);
      c.fillStyle = g; c.beginPath(); c.arc(ox, oy, rr, 0, 7); c.fill(); c.restore();
    }

    if (map) {
      /* Unburnt fuel lights off at the mouth, so the blue belongs at the base
         and around the hot middle, not over it. Drawn as a ring, with nothing
         in the centre, or adding it to the core just turns the core blue. */
      const br = rl * 1.05 * (0.60 + 0.40 * fl);
      const bg = c.createRadialGradient(px, py, 0, px, py, br);
      bg.addColorStop(0, 'rgba(60,110,255,0)');
      bg.addColorStop(0.55, 'rgba(120,170,255,' + (0.50 * bloom).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(50,90,255,0)');
      c.fillStyle = bg; c.beginPath(); c.arc(px, py, br, 0, 7); c.fill();
    }

    // the hot middle, small and just above the mouth
    const cx = px + Math.sin(t * 29 + ph) * rl * 0.12, cy = py - rl * 0.26;
    const core = c.createRadialGradient(cx, cy, 0, cx, cy, rl * 0.70);
    core.addColorStop(0, 'rgba(255,250,236,' + (0.82 * bloom).toFixed(3) + ')');
    core.addColorStop(0.42, 'rgba(255,214,128,' + (0.70 * bloom).toFixed(3) + ')');
    core.addColorStop(1, 'rgba(255,150,50,0)');
    c.save(); c.translate(cx, cy); c.scale(1, 1.15); c.translate(-cx, -cy);
    c.fillStyle = core; c.beginPath(); c.arc(cx, cy, rl * 0.70, 0, 7); c.fill(); c.restore();
  }
  c.restore();
}
function rcHero(c, car, x, ground, s, P, braking, flame) {
  const f = RC_HERO[car.id];
  // paint is darker after dark, or a white car at night is a white car in
  // daylight with the road behind it changed
  if (P && P.dark) car = Object.assign({}, car, { paint: rcDusk(car.paint, P) });
  c.save();
  c.translate(x, ground); c.scale(s, s);
  c.globalAlpha = 0.30; c.fillStyle = '#000';
  c.beginPath(); c.ellipse(0, 0, f.w * 0.60, 0.16, 0, 0, 7); c.fill();
  c.globalAlpha = 1;
  f.draw(c, car, P, braking, s > 26);
  if (flame > 0) rcFlame(c, f, flame, P, RC.flameK);
  c.restore();
}

/* ---- the cars, as solid bodies ----
   Each car used to be a flat drawing of its back with a generic block pushed
   out behind it. The two were drawn by different means, so in a corner they
   came apart, and the block was the same handful of shapes for every car,
   which is why a Huracan and an M3 had the same flanks.

   Now every car is one body. It is lofted through nineteen cross sections
   from the tail to the nose; each section is a half outline -- sill, the
   widest point of the hips, the shoulder crease, the edge of the deck or the
   foot of the glass, the roof -- and every one of those comes from numbers
   that belong to that car: where its hips swell over the rear wheels, how far
   its cabin sits back, how steeply its roof falls, how sharp its crease is.
   Faces are lit by their own normals, so a crease shows as a change of light
   rather than a drawn line. Wheels, wings and rails are solid too, and the
   tail -- lamps, badges, pipes, diffuser -- is painted onto the body's own
   rear face. Everything goes through one projection, so the car cannot come
   apart, and the thumbnails use the same model from three quarters behind. */
const rcSS = (a, b, x) => { const t = rcClamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rcBump = (u, c, r) => { const d = (u - c) / r; return d * d >= 1 ? 0 : Math.pow(1 - d * d, 1.5); };
const RC_US = [0, 0.008, 0.022, 0.042, 0.07, 0.10, 0.14, 0.18, 0.22, 0.27, 0.32, 0.37, 0.42, 0.47, 0.52, 0.57, 0.62, 0.67, 0.72, 0.77, 0.82, 0.86, 0.90, 0.935, 0.962, 0.982, 0.995, 1];
/* Nine points a side, rounded rather than faceted: the sill, a tuck under,
   the widest point, the upper flank, the crease, the foot of the glass, the
   glass, the roof edge and the crown. Each strip between two of them maps to
   one of the five roles the materials are worked out for. */
const RC_ROLE = [0, 1, 1, 2, 2, 3, 3, 4];
const rcIn = (u, r) => r && u >= r[0] && u <= r[1];

function rc3Build(m) {
  const L = m.len, ru = m.rax / L, fu = m.fax / L;
  // the plan: full width almost to the bumpers, the corners rounded off in the
  // last few per cent. Tapering over a quarter of the length made every nose a bow.
  const hw = u => m.w * (1 - m.tailIn * 0.6 * (1 - rcSS(0, m.tailLen * 0.6, u)) - m.noseIn * 0.45 * rcSS(1 - m.noseLen * 0.45, 1, u))
    + m.hip * rcBump(u, ru, 0.17) + m.fender * rcBump(u, fu, 0.14);
  const belt = u => rcLerp(m.beltR, m.beltF, u) + (m.beltKick || 0) * rcBump(u, ru, 0.2);
  const deck = u => {
    const [a, b] = m.cab;
    if (u <= a) return rcLerp(m.deckR, m.deck0, Math.pow(u / a, m.tailCurve || 1));
    if (u >= b) return rcLerp(m.deck1, m.noseH, Math.pow((u - b) / (1 - b), m.noseCurve || 1.3));
    return rcLerp(m.deck0, m.deck1, (u - a) / (b - a));
  };
  const roof = u => {
    const d = deck(u), [a, b] = m.cab;
    if (u <= a || u >= b) return d;
    if (m.open) {
      /* A convertible, roof down: the tub, sunk a little below the doors. The
         windscreen used to be a ridge raised out of the body here, and the
         back of that ridge was lofted from the low tub up to the screen's top
         corners: from behind, two white fins stood up either side of the
         seats. The screen is now a pane of its own in a frame (rcCar3). */
      return d - 0.06 * rcSS(a, a + 0.03, u) * (1 - rcSS(b - 0.03, b, u));
    }
    /* An ease-out at both ends, not a smoothstep: the smoothstep met itself in
       a ridge over a short cabin, the roof never flattened, and the steep
       slope read as glass the whole way over: every coupe a glass bubble. */
    const eo = t => Math.sin(rcClamp(t, 0, 1) * Math.PI / 2);
    return d + (m.roof - d) * eo((u - a) / m.rs) * eo((b - u) / m.fs);
  };
  const st = [];
  /* The stations: the shared spacing plus this car's own breakpoints, the ends
     of its glass and the edges of its arches, which used to fall between
     stations and get averaged away. */
  const [ca, cb] = m.cab;
  const us = [...new Set(RC_US.concat(
    [ca, ca + m.rs / 3, ca + m.rs * 2 / 3, ca + m.rs, cb - m.fs, cb - m.fs / 2, cb, (ca + cb) / 2,
     ru - 0.06, ru + 0.06, fu - 0.06, fu + 0.06].filter(u => u > 0.01 && u < 0.99)
  ).map(u => +u.toFixed(4)))].sort((x, y) => x - y).filter((u, i, a) => !i || u - a[i - 1] > 0.006);
  for (const u of us) {
    const w = hw(u), b = belt(u), d = Math.max(deck(u), b), r0 = roof(u), r = m.open ? r0 : Math.max(r0, d);
    const k = rcClamp((r - d) / 0.16, 0, 1);
    const crown = m.crown * w;
    const cut = m.open && u > m.cab[0] && u < m.cab[1];
    /* box is each car's own character from 0 to 1: at 1 the sides are flat
       and upright, the shoulder is a hard line and the roof is a slab (a Land
       Cruiser); at 0 everything is tucked, rolled and crowned (a 911). */
    const bx = m.box || 0, hh = m.hipH || 0.45;
    const foot = w * (0.955 - m.crease) - (m.tumble || 0.06) * k;
    const cr = crown * (1 - 0.75 * bx), top = cut ? r : Math.max(r, d + cr);
    /* On a box (a Land Cruiser, a van) the glass sides stand straight up from
       where the hatch starts. Widening them with the height of the cabin, as
       a coupe's rear deck does, drew the tailgate glass narrow at the bottom
       and wide at the top with white wedges under its corners: a roof that
       overhung the car. */
    const kx = rcLerp(k, 1, rcSS(0.8, 1, bx));
    const rw = Math.min(w * 0.9, m.roofW) * (0.86 + 0.14 * kx);
    st.push({ u, z: u * L, k, cut, pts: [
      [w * rcLerp(0.90, 0.99, bx), m.gc],
      [w * rcLerp(0.975, 1, bx), m.gc + (b - m.gc) * hh * 0.45],
      [w, m.gc + (b - m.gc) * hh],
      [w * rcLerp(1 - m.crease * 0.45, 1 - m.crease * 0.05, bx), m.gc + (b - m.gc) * (hh + (1 - hh) * 0.62)],
      [w * (1 - m.crease), b],
      [foot, d + 0.01],
      cut ? [w * 0.80, r + 0.01] : [rcLerp(w * 0.78, rcLerp(foot, rw, rcLerp(0.62, 0.85, bx)), kx), rcLerp(d + cr * 0.42, rcLerp(d, r, rcLerp(0.72, 0.92, bx)), k)],
      cut ? [w * 0.66, r] : [rcLerp(w * 0.56, rw * rcLerp(1, 1.06, bx), kx), rcLerp(d + cr * 0.82, r - rcLerp(0.03, 0.008, bx), k)],
      [0, top]
    ] });
  }
  m.ru = ru; m.fu = fu; m.hwAt = hw;
  /* The last twenty-odd centimetres roll off: the top edge drops and the upper
     body tucks in, the corners pull round, and the bumper's lower edge lifts.
     The back of every car was one flat panel standing on a box corner. */
  const roll = m.tailRoll || 0.05;
  for (const s of st) {
    const f = 1 - rcSS(0, roll, s.u);
    if (f <= 0) continue;
    s.pts.forEach((p, j) => {
      if (j >= 4) { p[1] -= f * 0.035; p[0] *= 1 - f * 0.07; }
      else if (j === 3) p[0] *= 1 - f * 0.05;
      else if (j >= 1) p[0] *= 1 - f * 0.025;
      else { p[1] += f * 0.05; p[0] *= 1 - f * 0.05; }
    });
  }
  /* The nose rolls off the same way: the top edge drops and pulls in over the
     last few per cent, so the front is a rounded snout rather than a wall. */
  const nroll = m.noseRoll || 0.06;
  for (const s of st) {
    const f = rcSS(1 - nroll, 1, s.u);
    if (f <= 0) continue;
    s.pts.forEach((p, j) => {
      if (j >= 4) { p[1] -= f * (m.noseDrop != null ? m.noseDrop : 0.05); p[0] *= 1 - f * 0.10; }
      else if (j === 3) p[0] *= 1 - f * 0.07;
      else if (j >= 1) p[0] *= 1 - f * 0.04;
      else { p[1] += f * 0.03; p[0] *= 1 - f * 0.06; }
    });
  }
  // the height of the top of the body along its length, for seating parts on it
  m.deckAt = z => {
    const u = rcClamp(z / L, 0, 1);
    let i = 0; while (i < st.length - 2 && st[i + 1].u < u) i++;
    const a = st[i], b = st[i + 1], t = rcClamp((u - a.u) / ((b.u - a.u) || 1), 0, 1);
    const h = s => Math.max(s.pts[5][1], s.k > 0.5 ? s.pts[5][1] : s.pts[8][1]);
    return rcLerp(h(a), h(b), t);
  };
  /* The body's own outline at any point along it, and the height of its top
     surface at any point across it. Parts used to be seated on deckAt, which
     is the height on the centreline: on a crowned boot lid that put a strut
     half a metre out hanging in the air above the real surface, and a flat
     lip's ends floating off the shoulders. */
  m.secAt = (u, j) => {
    let i = 0; while (i < st.length - 2 && st[i + 1].u < u) i++;
    const a = st[i], b = st[i + 1], t = rcClamp((u - a.u) / ((b.u - a.u) || 1), 0, 1);
    return [rcLerp(a.pts[j][0], b.pts[j][0], t), rcLerp(a.pts[j][1], b.pts[j][1], t)];
  };
  m.topAt = (z, x) => {
    const u = rcClamp(z / L, 0, 1), ax = Math.abs(x);
    let y = m.secAt(u, 4)[1];
    for (let j = 4; j < 8; j++) {
      const p = m.secAt(u, j), q = m.secAt(u, j + 1);
      if (ax <= p[0] && ax >= q[0]) { y = rcLerp(q[1], p[1], (ax - q[0]) / ((p[0] - q[0]) || 1)); break; }
      if (ax < q[0]) y = q[1];
    }
    return y;
  };
  /* Normals at the points, averaged from the strips around each one, so the
     body can be shaded smoothly: a panel blends from the light at one edge to
     the light at the other instead of being one flat tone, which is what made
     every car look cut from card. */
  const np = st[0].pts.length;
  for (const s of st) s.vn = s.pts.map(() => [0, 0, 0]);
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < np - 1; j++) {
    const a = st[i], b = st[i + 1];
    const P = [[a.pts[j][0], a.pts[j][1], a.z], [a.pts[j + 1][0], a.pts[j + 1][1], a.z], [b.pts[j + 1][0], b.pts[j + 1][1], b.z], [b.pts[j][0], b.pts[j][1], b.z]];
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) { const p = P[k], q = P[(k + 1) % 4]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); }
    const cx = (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, cy = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4;
    if (nx * cx + ny * (cy - (m.gc + (m.roof - m.gc) * 0.4)) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    for (const [s, jj] of [[a, j], [a, j + 1], [b, j], [b, j + 1]]) { s.vn[jj][0] += nx / l; s.vn[jj][1] += ny / l; s.vn[jj][2] += nz / l; }
  }
  for (const s of st) for (const v of s.vn) { const l = Math.hypot(...v) || 1; v[0] /= l; v[1] /= l; v[2] /= l; }
  return st;
}

// what each strip of the outline is made of, between two stations
function rc3Mat(m, a, b, j) {
  const um = (a.u + b.u) / 2;
  if (j === 0) return 'lower';
  if (j === 1) return rcIn(um, m.intake) ? 'dark' : 'body';
  if (j === 2) return 'body';
  if (m.open && a.cut && b.cut) return j === 3 ? 'body' : 'interior';
  if (j === 4 && rcIn(um, m.bed)) return 'interior';         // a pickup's load bed, seen from above
  if (rcIn(um, m.glassOff)) return 'body';                    // a van's load area, a lorry's box: no windows
  const top = a.pts.length - 1, steep = Math.abs(b.pts[top][1] - a.pts[top][1]) / (b.z - a.z) > 0.24;
  if (j === 3) return a.k > 0.55 && b.k > 0.55 && !rcIn(um, m.pillar) ? 'glass' : 'body';
  if (rcIn(um, m.glassDeck)) return 'glass';
  if (rcIn(um, m.grille)) return 'dark';
  if (rcIn(um, m.glassTop)) return 'glass';
  if (steep && (a.k > 0.25 || b.k > 0.25)) return 'glass';
  return a.k > 0.5 && b.k > 0.5 && m.roofCol ? 'roof' : 'body';
}

const RC_L3 = (() => { const v = [-0.30, 0.86, -0.42], n = Math.hypot(...v); return v.map(x => x / n); })();

function rcCar3(c, car, V, P, braking, flame) {
  const m = RC_M3[car.roofDown && RC_M3[car.id + '_open'] ? car.id + '_open' : car.id];
  if (!m) return;
  if (!m.st) { m.tr0 = m.tr0 || m.tr; m.tr = m.tr0 * 1.08; m.st = rc3Build(m); }
  const st = m.st;
  const night = rcIsNight(P), cam = V.cam;
  const paint = rcDusk(car.paint, P);
  const cols = {
    body: paint, lower: rcMix(paint, 0, 0.14), roof: m.roofCol || paint,
    glass: night ? '#0a0e14' : '#22303c', interior: '#0c0e11', dark: '#14161a',
    tyre: '#101215', rim: m.rim || '#a9b0b8', carbon: '#1b1d21', chrome: '#c9ced4',
    trim: rcMix(car.trim || '#444', 0, night ? 0.5 : 0.2),
    lamp: braking ? '#ff3a2c' : night ? '#d63a2e' : '#8a2b26', tow: '#d0302a', seat: night ? '#16181c' : '#2b2e34', lexan: night ? '#141c26' : '#46576a'
  };
  const faces = [], parts = [], tyres = [], nose = [];
  /* What the garage has fitted, made visible. Aero: a lip, then a wing with
     skirts and a splitter, then a big wing on endplates with canards and a
     deeper diffuser; a car that already has a wing gets a taller gurney flap
     on it instead. Weight: a carbon roof, then carbon bonnet and boot lid,
     then a lexan rear screen and a tow strap. */
  const sA = (car.stage && car.stage.aero) || 0, sW = (car.stage && car.stage.weight) || 0;
  const xp = [];
  const hatch = m.cab[0] < 0.1;
  /* Where a fitted spoiler goes: on the trailing edge of the roof if the roof
     really runs to the back of the car (an estate, a Land Cruiser), on the
     tail otherwise. Asking only whether the cabin starts near the back put
     the Huracan's, the 720S's, the 458's and the 911's on a line at roof
     height, a fifth of a metre above their engine covers. */
  const roofEdge = hatch && m.topAt(m.len * m.cab[0] + 0.2, 0) > m.roof - 0.1;
  /* The wing on the car: its own, or the one the garage fitted, as numbers
     for one builder (rcCar3's foil, below). A car with a wing of its own
     gets a gurney on it for every stage rather than a second wing; a lip is
     not a wing, so a car with only a lip gets a gurney on the lip at stage
     one and the fitted wing over it after that. Stage one on a bare tail is
     a ducktail, two a wing on posts with small plates, three a bigger wing
     hung from swan necks with tall plates and a gurney. */
  const own = m.wing && !m.wing.lip ? m.wing : null;
  let fit = null;
  if (!own && sA >= (m.wing ? 2 : 1)) {
    const zr = roofEdge ? m.len * m.cab[0] - 0.02 : sA >= 3 ? -0.03 : 0;
    if (sA === 1) fit = { half: Math.min(m.w - 0.14, roofEdge ? m.roofW : 9), te: zr, chord: 0.12, t: 0.022, aoa: roofEdge ? -0.06 : 0.32, y: -0.002, follow: 1, skirt: 1, col: 'carbon' };
    else {
      const c3 = sA >= 3, ch = c3 ? 0.30 : 0.24;
      fit = { half: m.w - (c3 ? 0.04 : 0.12), te: zr, chord: ch, t: 0.036, aoa: 0.12, y: m.topAt(zr + ch * 0.6, 0) + (c3 ? 0.22 : 0.15), col: 'carbon',
        legs: [{ x: 0.40, kind: c3 ? 'swan' : 'post', s: [0.3, 0.7], w: 0.03 }], gurney: c3 ? 0.02 : 0,
        ep: c3 ? [[-0.14, -0.10], [1.0, -0.08], [1.12, 0.11], [-0.08, 0.09]] : [[-0.05, -0.05], [1.04, -0.04], [1.07, 0.05], [-0.05, 0.05]] };
    }
  }
  if (sA >= 2) xp.push({ x: [-(m.w * (1 - m.noseIn) - 0.02), m.w * (1 - m.noseIn) - 0.02], y: [0.06, 0.09], z: [m.len - 0.06, m.len + 0.07] });
  if (sA >= 3) for (const sx of [-1, 1]) {
    const x = sx * (m.w * (1 - m.noseIn) - 0.06);
    xp.push({ x: [x - 0.10, x + 0.10].sort((a, b) => a - b), y: [m.noseH * 0.55, m.noseH * 0.55 + 0.02], z: [m.len - 0.20, m.len - 0.02] });
  }
  if (sW >= 3) xp.push({ x: [0.50, 0.58], y: [0.16, 0.30], z: [-0.03, 0.0], col: 'tow' });
  /* Seat everything on the body. Wings, lips and their struts were placed at
     fixed heights, and with the tail rolled over they hovered above it: a
     part that starts near the deck now starts on it, and a strut or endplate
     reaches down to it. */
  const allParts = (m.parts || []).concat(xp).map(b => {
    if (b.col === 'seat' || b.col === 'trim' || b.col === 'tow' || b.layer === 'under' || b.z[0] > m.len * 0.5) return b;
    const zm = (b.z[0] + b.z[1]) / 2, narrow = b.x[1] - b.x[0] < 0.12 && b.z[1] - b.z[0] < 0.12;   // a strut, not an endplate
    // the surface under the part, where it is across the car, not on the centreline
    const dk = m.topAt(zm, narrow ? (b.x[0] + b.x[1]) / 2 : 0);
    if (narrow && b.y[1] - b.y[0] > 0.05) return Object.assign({}, b, { y: [dk - 0.02, b.y[1]] });   // struts, endplates
    if (Math.abs(b.y[0] - dk) < 0.08) return Object.assign({}, b, { y: [dk - 0.005, dk - 0.005 + (b.y[1] - b.y[0])] });  // lips
    return b;
  });
  const add = (list, P3, mat, fixedN, ref, meta) => {
    let cx = 0, cy = 0, cz = 0, nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < P3.length; i++) {
      const a = P3[i], b = P3[(i + 1) % P3.length];
      cx += a[0]; cy += a[1]; cz += a[2];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    cx /= P3.length; cy /= P3.length; cz /= P3.length;
    if (fixedN) [nx, ny, nz] = fixedN;
    else {
      const r = ref || [0, m.gc + (m.roof - m.gc) * 0.4, cz];
      if (nx * (cx - r[0]) + ny * (cy - r[1]) + nz * (cz - r[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    }
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    if (nx * (cam[0] - cx) + ny * (cam[1] - cy) + nz * (cam[2] - cz) <= 0) return;
    list.push({ P3, mat, n: [nx, ny, nz], d: Math.hypot(cam[0] - cx, cam[1] - cy, cam[2] - cz), meta });
  };
  // a solid between two rings of corners, the same number in each: the sides, and both ends closed
  const prism = (list, A, B, mat) => {
    const n = A.length * 2, ref = [0, 0, 0];
    for (const p of A.concat(B)) { ref[0] += p[0] / n; ref[1] += p[1] / n; ref[2] += p[2] / n; }
    for (let i = 0; i < A.length; i++) { const k = (i + 1) % A.length; add(list, [A[i], A[k], B[k], B[i]], mat, null, ref); }
    add(list, A, mat, null, ref); add(list, B.slice().reverse(), mat, null, ref);
  };
  /* Door mirrors. They were a box at a fixed height over the shoulder, as far
     out as the widest point of the hips, drawn after everything else. So they
     floated clear of the body with nothing holding them on, and nothing could
     ever be in front of them: from behind a Land Cruiser both were painted
     across the tailgate glass. Now each one is an arm from the foot of the
     side glass, at that car's own section, out to a pod with the glass in
     its back, and they go in with the body's own faces, so the tail and the
     rear pillars hide them where they should. */
  if (!m.noMirrors) {
    const um = rcClamp(m.cab[1] - m.fs * 0.3, m.cab[0] + 0.05, 0.95), zm = um * m.len;
    const [xg, yg] = m.secAt(um, 5), hwm = m.hwAt(um);
    const xi = Math.max(xg + 0.05, hwm - 0.07), xo = Math.max(hwm + 0.09 + 0.05 * (m.box || 0), xi + 0.15), yb = yg + 0.02, yt = yb + 0.10;
    for (const sx of [-1, 1]) {
      const ring = (z, x0, x1, y0, y1) => [[sx * x0, y0, z], [sx * x1, y0, z], [sx * x1, y1, z], [sx * x0, y1, z]];
      prism(faces, ring(zm - 0.015, xg - 0.03, xi + 0.02, yg - 0.01, yb + 0.035), ring(zm + 0.035, xg - 0.03, xi + 0.02, yg - 0.01, yb + 0.035), 'paint');
      prism(faces, ring(zm - 0.03, xi, xo, yb, yt), ring(zm + 0.07, xi + 0.01, xo - 0.04, yb + 0.02, yt - 0.015), 'paint');
      add(faces, ring(zm - 0.033, xi + 0.015, xo - 0.015, yb + 0.012, yt - 0.012), 'glass', [0, 0, -1]);
    }
  }
  /* A solid of constant width across the car from an outline in its side
     view, lit by the outline's own winding so a hooked shape (a swan neck)
     faces the right way all round. */
  const slab = (list, poly, xa, xb, mat) => {
    let ar = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; ar += p[0] * q[1] - q[0] * p[1]; }
    const sg = ar > 0 ? 1 : -1, lo = Math.min(xa, xb), hi = Math.max(xa, xb);
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      add(list, [[lo, p[1], p[0]], [hi, p[1], p[0]], [hi, q[1], q[0]], [lo, q[1], q[0]]], mat, [0, -(q[0] - p[0]) * sg, (q[1] - p[1]) * sg]);
    }
    add(list, poly.map(p => [hi, p[1], p[0]]), mat, [1, 0, 0]);
    add(list, poly.map(p => [lo, p[1], p[0]]), mat, [-1, 0, 0]);
  };
  /* A wing from its numbers. The section is an inverted aerofoil, thick near
     the front and fine at the back, cambered towards the road, set at its
     angle about the leading edge; lift and rot move it from there, which is
     all the active wings do. A wing that follows the body (a lip, a panel
     let into the deck) takes the height of the surface under it at each
     point across the car. Plates close the ends, posts stand from the
     surface to its underside, swan necks rise in front of it and hook over
     onto its top, and arms reach up from the deck to a moving one. */
  const foil = (wg, lift, rot, gur) => {
    const ch = wg.chord, zle = wg.te + ch, T = wg.t, a = (wg.aoa || 0) + rot, ca = Math.cos(a), sa = Math.sin(a);
    const cm = (wg.cam != null ? wg.cam : 0.04) * ch, col = wg.col || 'carbon';
    const ht = s_ => 5 * T * (0.2969 * Math.sqrt(s_) - 0.126 * s_ - 0.3516 * s_ * s_ + 0.2843 * s_ ** 3 - 0.1036 * s_ ** 4) + 0.002;
    const mc = s_ => -4 * cm * s_ * (1 - s_);
    const S = [0, 0.03, 0.1, 0.22, 0.4, 0.6, 0.8, 1], sec = [];
    for (const s_ of S) sec.push([s_, mc(s_) + ht(s_)]);
    for (let i = S.length - 2; i > 0; i--) sec.push([S[i], mc(S[i]) - ht(S[i])]);
    const base = x => wg.y + lift + (wg.follow ? Math.max(m.topAt(zle, x), m.topAt(zle - ch / 2, x)) : 0);
    const P = (x, s_, h) => [x, base(x) + s_ * ch * sa + h * ca, zle - s_ * ch * ca + h * sa];
    const up = s_ => mc(s_) + ht(s_), dn = s_ => mc(s_) - ht(s_);
    const xs = [];
    const nx = wg.follow ? 10 : 1;
    for (let i = 0; i <= nx; i++) xs.push(-wg.half + 2 * wg.half * i / nx);
    for (let i = 0; i < nx; i++) {
      const x0 = xs[i], x1 = xs[i + 1], xm = (x0 + x1) / 2, ref = P(xm, 0.35, mc(0.35));
      for (let k = 0; k < sec.length; k++) {
        const e0 = sec[k], e1 = sec[(k + 1) % sec.length];
        add(parts, [P(x0, ...e0), P(x0, ...e1), P(x1, ...e1), P(x1, ...e0)], col, null, ref);
      }
      if (gur > 0 && !wg.flap) {           // the gurney, standing up off the trailing edge
        const g0 = P(x0, 1, up(1)), g1 = P(x1, 1, up(1)), d = [0, gur * ca, gur * sa];
        add(parts, [g0, g1, [x1, g1[1] + d[1], g1[2] + d[2]], [x0, g0[1] + d[1], g0[2] + d[2]]], 'dark', [0, sa, -ca]);
      }
      if (wg.skirt) {                      // a lip is solid down to the body under its trailing edge
        const l0 = P(x0, 1, dn(1)), l1 = P(x1, 1, dn(1));
        add(parts, [l0, l1, [x1, m.topAt(l1[2], x1) - 0.01, l1[2]], [x0, m.topAt(l0[2], x0) - 0.01, l0[2]]], col, [0, 0, -1]);
      }
    }
    for (const sx of [-1, 1]) {
      const xe = sx * wg.half;
      if (wg.ep) slab(parts, wg.ep.map(([s_, h]) => { const q = P(xe, s_, h); return [q[2], q[1]]; }), xe, xe + sx * 0.012, wg.epCol || col);
      else add(parts, sec.map(e => P(xe, ...e)), col, [sx, 0, 0]);
      for (const L of wg.legs || []) {
        const xl = sx * L.x, w2 = (L.w || 0.03) / 2, lc = L.col || col, [s0, s1] = L.s || [0.3, 0.7];
        const t0 = P(xl, s0, dn(s0) + 0.004), t1 = P(xl, s1, dn(s1) + 0.004), rk = L.rake || 0;
        let poly;
        if (L.kind === 'swan') {
          const le = P(xl, 0, 0), u0 = P(xl, 0.5, up(0.5) - 0.004), u1 = P(xl, 0.18, up(0.18) - 0.004), zf = le[2] + 0.13;
          poly = [[zf + 0.05, m.topAt(zf + 0.05, xl) - 0.01], [zf + 0.03, le[1] + 0.02], [le[2] + 0.05, le[1] + 0.10], [le[2] - 0.03, le[1] + 0.115],
            [u0[2], u0[1]], [u1[2], u1[1]], [le[2] + 0.005, le[1] + 0.06], [zf - 0.025, le[1] - 0.005], [zf - 0.03, m.topAt(zf - 0.03, xl) - 0.01]];
        } else {
          // a post stands where its top is; an arm's foot stays where the wing rests
          const f0 = L.kind === 'arm' ? zle - s0 * ch : t0[2] + rk, f1 = L.kind === 'arm' ? zle - s1 * ch : t1[2] + rk;
          const b0 = m.topAt(f0, xl) - 0.01, b1 = m.topAt(f1, xl) - 0.01;
          if (Math.min(t0[1] - b0, t1[1] - b1) < 0.012) continue;
          poly = [[f0, b0], [t0[2], t0[1]], [t1[2], t1[1]], [f1, b1]];
        }
        slab(parts, poly, xl - w2, xl + w2, lc);
      }
    }
    if (wg.flap) {                         // a second element over the trailing edge
      const f = wg.flap, q = P(0, 0.86, up(0.86) + f.gap);
      foil({ half: wg.half - 0.01, te: q[2] - f.chord, chord: f.chord, t: f.t || 0.014, aoa: a + f.aoa, cam: 0.02, y: q[1] - lift, col: f.col }, lift, 0, gur);
    }
  };
  /* Active aero. The wings that move on the real car move here: up as the
     speed comes, and on the 720S stood up as an airbrake under hard braking
     from speed, then let down again. Each runs to its target like a
     hydraulic ram, gathering speed and then slowing into place, never a
     snap. Only your own car moves its wing; traffic and the thumbnails show
     it at rest. The state lives on the car's own entry here. */
  let lift = 0, rot = 0;
  const act = m.wing && m.wing.active;
  if (act) {
    const S = m.aeroS || (m.aeroS = { up: 0, br: 0, vu: 0, vb: 0, dep: false, brk: false, t: 0 });
    const live = car === RC.car && !V.still;
    if (live) {
      const now = performance.now() / 1000, dt = rcClamp(now - S.t, 0, 0.1), kph = RC.state === 'run' ? RC.v * 3.6 : 0;
      const brake = !!(RC.keys && RC.keys.down);
      S.t = now;
      if (kph >= act.on) S.dep = true; else if (kph < act.off) S.dep = false;
      if (act.brake && brake && kph > act.brake) S.brk = true; else if (!brake || kph < act.brake * 0.5) S.brk = false;
      const ram = (x, v, to, rate) => { v += (rcClamp((to - x) * 7, -rate, rate) - v) * Math.min(1, dt * 9); return [rcClamp(x + v * dt, 0, 1), v]; };
      [S.up, S.vu] = ram(S.up, S.vu, S.dep ? (act.full ? 0.55 + 0.45 * rcSS(act.on, act.full, kph) : 1) : 0, 1.4);
      [S.br, S.vb] = ram(S.br, S.vb, S.brk ? 1 : 0, 2.6);
    }
    const up = live ? S.up : 0, br = live ? S.br : 0;
    lift = rcLerp(act.lift * up, act.bLift || 0, br); rot = rcLerp(act.aoa * up, act.bAoa || 0, br);
  }
  if (m.wing) foil(m.wing, lift, rot, own ? (own.gurney || 0) + (sA ? 0.008 + 0.01 * sA : 0) : sA === 1 ? 0.02 : 0);
  if (fit) foil(fit, 0, 0, fit.gurney || 0);
  // the body: both sides, strip by strip
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1];
    for (let jj = 0; jj < a.pts.length - 1; jj++) {
      const j = RC_ROLE[jj];
      let mat = rc3Mat(m, a, b, j);
      // the tail lamps carry on round the corners rather than stopping at the back
      if (m.lampWrap && a.u < 0.03 && jj === 3) {
        const yc = (a.pts[jj][1] + a.pts[jj + 1][1]) / 2, ly = m.lampY || [0.72, 0.95];
        if (yc > ly[0] && yc < ly[1]) mat = 'lamp';
      }
      if (sA >= 2 && j === 0) mat = 'carbon';                                   // side skirts
      if (sW >= 1 && j === 4 && mat === 'body' && a.k > 0.5 && b.k > 0.5) mat = 'carbon';   // roof
      if (sW >= 2 && j === 4 && mat === 'body' && (b.u <= m.cab[0] + 0.001 || a.u >= m.cab[1] - 0.001)) mat = 'carbon';  // bonnet, boot
      if (sW >= 3 && mat === 'glass' && j === 4 && (a.u + b.u) / 2 < 0.5) mat = 'lexan';
      for (const sx of [1, -1]) {
        add(faces, [[sx * a.pts[jj][0], a.pts[jj][1], a.z], [sx * a.pts[jj + 1][0], a.pts[jj + 1][1], a.z],
          [sx * b.pts[jj + 1][0], b.pts[jj + 1][1], b.z], [sx * b.pts[jj][0], b.pts[jj][1], b.z]], mat, null, null, { i, jj, sx });
      }
    }
  }
  const cap = (s, z) => {
    const out = [[0, m.gc, z]];
    for (const p of s.pts) out.push([p[0], p[1], z]);
    for (let j = s.pts.length - 2; j >= 0; j--) out.push([-s.pts[j][0], s.pts[j][1], z]);
    return out;
  };
  if (m.open) {
    /* The windscreen of a car with its roof down: a pane raked back from the
       scuttle in a body coloured frame, pillars and a header rail. Added both
       ways round so it shows from in front and through the open cabin. */
    const zb = m.len * m.cab[1], zt = m.len * (m.cab[1] - m.fs);
    const yb = m.deckAt(zb) - 0.01, yt = m.roof;
    const xb = m.hwAt(m.cab[1]) * 0.86, xt = Math.min(m.roofW || 9, m.hwAt(m.cab[1] - m.fs) * 0.80);
    const pane = (x0b, x0t, f0, f1) => {           // a strip of the screen, f from the bottom edge to the top
      const P = (sx, xb_, xt_, f) => [sx * rcLerp(xb_, xt_, f), rcLerp(yb, yt, f), rcLerp(zb, zt, f)];
      return [P(-1, x0b, x0t, f0), P(1, x0b, x0t, f0), P(1, x0b, x0t, f1), P(-1, x0b, x0t, f1)];
    };
    const both = (P3, mat) => { add(faces, P3, mat, null, [0, yb, zb + 2]); add(faces, P3, mat, null, [0, yb, zt - 2]); };
    both(pane(xb - 0.06, xt - 0.06, 0, 0.88), 'glass');
    both(pane(xb, xt, 0.88, 1), 'paint');           // the header rail
    for (const sx of [-1, 1]) {                    // the pillars
      const Q = (x, f) => [sx * x, rcLerp(yb, yt, f), rcLerp(zb, zt, f)];
      both([Q(xb - 0.06, 0), Q(xb, 0), Q(xt, 1), Q(xt - 0.06, 1)], 'paint');
    }
  }
  const rear = cap(st[0], 0);
  add(faces, rear, 'body', [0, 0, -1]);
  add(faces, cap(st[st.length - 1], m.len), 'body', [0, 0, 1]);
  // wheels: ten sided drums, tread and both faces
  // the front pair turn about their own centres with the steering
  const steerA = V.steer || 0, cS = Math.cos(steerA), sS = Math.sin(steerA);
  const turnW = (front, xc, zc) => (p => front && steerA ? [xc + (p[0] - xc) * cS + (p[2] - zc) * sS, p[1], zc + (p[2] - zc) * cS - (p[0] - xc) * sS] : p);
  const axleList = [[m.rax, m.ru], [m.fax, m.fu]].concat((m.axles || []).map(z => [z, z / m.len]));
  for (const [zc, ax] of axleList) {
    const outer = m.hwAt(ax) - 0.035, inner = outer - m.tw, front = zc === m.fax;
    for (const sx of [1, -1]) {
      const ring = [], tw = turnW(front, sx * (inner + outer) / 2, zc), wc = front ? cS : 1, ws = front ? sS : 0;
      for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; ring.push([zc + Math.cos(t) * m.tr, m.tr + Math.sin(t) * m.tr]); }
      for (let i = 0; i < 10; i++) {
        const p = ring[i], q = ring[(i + 1) % 10];
        add(tyres, [[sx * inner, p[1], p[0]], [sx * outer, p[1], p[0]], [sx * outer, q[1], q[0]], [sx * inner, q[1], q[0]]].map(tw), 'tyre', null, [sx * (inner + outer) / 2, m.tr, zc]);
      }
      add(tyres, ring.map(p => tw([sx * outer, p[1], p[0]])), 'wheel', [sx * wc, 0, -sx * ws]);
      add(tyres, ring.map(p => tw([sx * inner, p[1], p[0]])), 'tyre', [-sx * wc, 0, sx * ws]);
    }
  }
  // wings, rails, headrests: boxes
  for (const b of allParts) {
    const [x0, x1] = b.x, [y0, y1] = b.y, [z0, z1] = b.z, mat = b.col || 'carbon';
    // parts at the far end are behind the body from here, so they go under it
    /* Which side of the body a part is on, from where the camera is: a part on
       the far flank, or at the far end, is behind the body and goes under it.
       Deciding by position along the car alone drew the Land Cruiser's step
       across its rear wheel from the front and its roof rails over the glass. */
    const xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    /* Except on the deck behind the cabin: a wing's uprights stand in front of
       the rear glass from anywhere behind the car. Sent under the body, both
       of them vanished from straight behind (the sign of a camera on the
       centreline is zero, so both counted as far) and the far one in every
       corner, which left the wing floating. */
    const onDeck = zc < m.len * 0.25 && y0 > m.gc + (m.beltR - m.gc) * 0.8;
    const farX = !onDeck && Math.abs(xc) > 0.3 && Math.sign(xc) !== Math.sign(cam[0]);
    const farZ = (zc - m.len / 2) * (cam[2] - m.len / 2) < 0 && Math.abs(zc - m.len / 2) > m.len * 0.3;
    const parts_ = b.layer === 'under' ? nose : b.layer === 'over' ? parts : farX || farZ ? nose : parts;
    const v = (x, y, z) => [x, y, z];
    /* A wing is a wing, not a plank: a section thick at the leading edge and
       thin at the trailing one, cambered, with the trailing edge kicked up,
       swept across the span, and a shaped plate closing each end. */
    if (x1 - x0 > 1.0 && z1 - z0 >= 0.08 && y1 - y0 <= 0.07) {
      const cz = z1 - z0, t = Math.max(0.03, (y1 - y0) * 1.5), kick = 0.05 * cz, n = 6, sec = [];
      for (let i = 0; i <= n; i++) {                              // upper surface, leading edge to trailing
        const s = i / n;
        sec.push([z1 - s * cz, y0 + t * (0.45 + 0.6 * Math.sqrt(Math.sin(Math.PI * Math.min(s, 0.999))) * (1 - 0.55 * s)) + kick * s * s]);
      }
      for (let i = n - 1; i >= 1; i--) {                          // lower surface back to the front
        const s = i / n;
        sec.push([z1 - s * cz, y0 + t * (0.42 - 0.22 * Math.sin(Math.PI * s)) + kick * s * s]);
      }
      const ref = [(x0 + x1) / 2, y0 + t * 0.5, (z0 + z1) / 2];
      for (let i = 0; i < sec.length; i++) {
        const a = sec[i], b2 = sec[(i + 1) % sec.length];
        add(parts_, [v(x0, a[1], a[0]), v(x1, a[1], a[0]), v(x1, b2[1], b2[0]), v(x0, b2[1], b2[0])], mat, null, ref);
      }
      for (const [xe, sx] of [[x0, -1], [x1, 1]]) {               // the endplates, a little bigger than the section
        const pl = sec.map(([z, y]) => v(xe, ref[1] + (y - ref[1]) * 1.9, ref[2] + (z - ref[2]) * 1.12));
        add(parts_, pl, mat, [sx, 0, 0]);
      }
      continue;
    }
    add(parts_, [v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)], mat, [0, 1, 0]);
    add(parts_, [v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0)], mat, [0, 0, -1]);
    add(parts_, [v(x1, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x1, y1, z0)], mat, [1, 0, 0]);
    add(parts_, [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)], mat, [-1, 0, 0]);
    add(parts_, [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)], mat, [0, 0, 1]);
  }

  const shadeOf = f => {
    const [nx, ny, nz] = f.n;
    const base = f.mat === 'wheel' ? cols.tyre : f.mat === 'paint' ? paint : (cols[f.mat] || paint);
    const dif = Math.max(0, nx * RC_L3[0] + ny * RC_L3[1] + nz * RC_L3[2]);
    const lum = 0.58 + 0.42 * dif;
    let col = rcMix(base, 0, 1 - lum);
    // a highlight where the surface turns the light towards us: the shoulder and the hips catch it
    if (f.mat !== 'tyre' && f.mat !== 'wheel' && f.mat !== 'interior') {
      const hx = RC_L3[0], hy = RC_L3[1] + 0.25, hz = RC_L3[2] - 0.9, hl = Math.hypot(hx, hy, hz);
      const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 5);
      if (sp > 0.01) col = rcMix(col, 255, sp * (night ? 0.12 : 0.26));
    }
    if (f.mat === 'glass' || f.mat === 'lexan') col = rcMix(col, 255, (night ? 0.04 : 0.10) + Math.max(0, ny) * (night ? 0.06 : 0.22));
    else if (f.mat === 'carbon') col = rcMix(col, 255, 0.05 + Math.max(0, ny) * (night ? 0.05 : 0.14));
    else if (f.mat !== 'tyre' && f.mat !== 'wheel' && ny > 0) col = rcMix(col, 255, ny * ny * (night ? 0.05 : 0.16));
    return col;
  };
  const draw = f => {
    c.beginPath();
    for (const p of f.P3) { const q = V.pt(p[0], p[1], p[2]); c.lineTo(q.x, q.y); }
    c.closePath();
    const col = shadeOf(f);
    /* One colour per panel, taken from the normals at its four corners averaged
       together, so neighbouring panels differ by a sliver of a shade and the
       body reads as one surface. Per-panel gradients looked smooth across a
       strip but never matched the next one along, which drew streaks down the
       flanks, and so did the outline stroked in them. */
    let fillCol = col;
    if (f.meta && f.mat !== 'glass' && f.mat !== 'lexan' && f.mat !== 'interior') {
      const { i, jj, sx } = f.meta, a = st[i], b = st[i + 1];
      const v = [0, 0, 0];
      for (const q of [a.vn[jj], a.vn[jj + 1], b.vn[jj], b.vn[jj + 1]]) { v[0] += q[0]; v[1] += q[1]; v[2] += q[2]; }
      const l = Math.hypot(...v) || 1;
      fillCol = shadeOf({ mat: f.mat, n: [sx * v[0] / l, v[1] / l, v[2] / l] });
    }
    c.fillStyle = fillCol; c.strokeStyle = fillCol;
    c.fill(); c.stroke();
    if (f.mat === 'wheel') {                       // the rim, inside the tyre
      const sx = Math.sign(f.P3[0][0]), zc = f.P3[0][2] - m.tr, x = f.P3[0][0];
      c.beginPath();
      for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; const q = V.pt(x + sx * 0.005, m.tr + Math.sin(t) * m.tr * 0.66, zc + Math.cos(t) * m.tr * 0.66); c.lineTo(q.x, q.y); }
      c.closePath(); c.fillStyle = rcMix(cols.rim, 0, night ? 0.55 : 0.25); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const t = i / 5 * Math.PI * 2 + 0.3;
        const a = V.pt(x + sx * 0.006, m.tr, zc), b = V.pt(x + sx * 0.006, m.tr + Math.sin(t) * m.tr * 0.62, zc + Math.cos(t) * m.tr * 0.62);
        c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      }
      c.stroke();
    }
  };

  c.save();
  c.lineWidth = 0.8; c.lineJoin = 'round';
  // the shadow it stands in
  // soft at the edges: three nested footprints, darkest under the body
  for (const [grow, al] of [[0.30, 0.08], [0.14, 0.12], [-0.02, 0.18]]) {
    c.beginPath();
    for (const [x, z] of [[-m.w - grow, -grow], [m.w + grow, -grow], [m.w + grow, m.len + grow], [-m.w - grow, m.len + grow]]) {
      const q = V.pt(x, 0, z); c.lineTo(q.x, q.y);
    }
    c.closePath(); c.fillStyle = 'rgba(0,0,0,' + (al * (night ? 1.3 : 1)).toFixed(3) + ')'; c.fill();
  }
  tyres.sort((a, b) => b.d - a.d).forEach(draw);
  nose.sort((a, b) => b.d - a.d).forEach(draw);
  faces.sort((a, b) => b.d - a.d).forEach(draw);

  /* The flanks. A lofted side is one smooth sheet, and lit as one it read as
     a flat slab: no shoulder, no doors, nothing to catch the eye between the
     arches. On each side the camera can see, the shoulder gets its crease (a
     line of light with its shadow under it), the door its shut lines and a
     handle, and the sill a dark edge. */
  {
    const at = (u, j, sx) => {
      let i = 0; while (i < st.length - 2 && st[i + 1].u < u) i++;
      const a = st[i], b = st[i + 1], t = rcClamp((u - a.u) / ((b.u - a.u) || 1), 0, 1);
      const x = rcLerp(a.pts[j][0], b.pts[j][0], t), y = rcLerp(a.pts[j][1], b.pts[j][1], t);
      return [sx * (x + 0.004), y, u * m.len];
    };
    const yAt = (u, j0, j1, f, sx) => { const p = at(u, j0, sx), q = at(u, j1, sx); return [rcLerp(p[0], q[0], f), rcLerp(p[1], q[1], f), p[2]]; };
    const line = (pts, col, wpx) => {
      c.beginPath();
      for (const p of pts) { const q = V.pt(p[0], p[1], p[2]); c.lineTo(q.x, q.y); }
      c.strokeStyle = col; c.lineWidth = wpx; c.stroke();
    };
    const sc = V.pt(0, 0, m.len / 2).s;
    if (sc > 6) for (const sx of [1, -1]) {
      const xm = m.hwAt(0.5);
      if ((cam[0] - sx * xm) * sx <= 0.05) continue;
      const lw = Math.max(0.6, sc * 0.012);
      const us = []; for (let u = 0.04; u <= 0.94; u += 0.03) us.push(u);
      // the shoulder: the light along the crease and the shadow just under it
      line(us.map(u => yAt(u, 3, 4, 0.55, sx)), rcMix(paint, 255, night ? 0.12 : 0.38), lw);
      line(us.map(u => { const p = yAt(u, 3, 4, 0.40, sx); return p; }), rcMix(paint, 0, 0.30), lw * 0.8);
      // the sill
      line(us.map(u => yAt(u, 0, 1, 0.85, sx)), 'rgba(0,0,0,.35)', lw);
      if (!hatch || m.cab[1] - m.cab[0] > 0.3) {
        // the door, from just behind the front arch back to the cabin's rear pillar
        const u1 = rcClamp(m.fu - 0.10, 0.3, 0.9), u0 = Math.max(m.ru + 0.12, u1 - (m.doorLen || 0.27));
        const top = (u) => yAt(u, 4, 5, 0.9, sx), bot = (u) => yAt(u, 0, 1, 0.95, sx);
        for (const u of [u0, u1]) line([bot(u), yAt(u, 2, 3, 0.5, sx), top(u)], 'rgba(0,0,0,.40)', lw * 0.9);
        const hu = u0 + 0.04, h0 = yAt(hu, 3, 4, 0.15, sx), h1 = yAt(hu + 0.035, 3, 4, 0.15, sx);
        line([h0, h1], 'rgba(0,0,0,.45)', lw * 2.2);
      }
    }
  }

  /* The nose, when it is towards us: lamps at its upper corners and the
     intake below, drawn on the front face in its own metres the way the tail
     used to be. It was a bare panel of paint, which is what made every car
     look like a brick from the front. */
  if (cam[2] > m.len + 0.2) {
    const sN = st[st.length - 1], ln = m.len + 0.003;
    const q0 = V.pt(0, 0, ln), qx = V.pt(1, 0, ln), qy = V.pt(0, 1, ln);
    c.save();
    c.transform(qx.x - q0.x, qx.y - q0.y, -(qy.x - q0.x), -(qy.y - q0.y), q0.x, q0.y);
    c.beginPath();
    for (const p of cap(sN, 0)) c.lineTo(p[0], -p[1]);
    c.closePath(); c.clip();
    const hwN = Math.max(...sN.pts.map(p => p[0])), topN = Math.max(...sN.pts.map(p => p[1])), gcN = sN.pts[0][1];
    const hgt = topN - gcN;
    if (!m.nose || m.noseKeep) {
    // the intake: a dark mouth across the lower half
    c.fillStyle = '#0f1114';
    rcPath(c, rcSym([[hwN * 0.70, -(gcN + hgt * 0.55), 0.03], [hwN * 0.82, -(gcN + hgt * 0.08), 0.03], [0.2, -(gcN + hgt * 0.08), 0]])); c.fill();
    // the lamps: a slim dark-rimmed lens at each upper corner
    for (const sx of [-1, 1]) {
      c.fillStyle = '#1a1d22';
      rcPath(c, rcSide([[hwN * 0.40, -(gcN + hgt * 0.92), 0.02], [hwN * 0.96, -(gcN + hgt * 0.96), 0.03], [hwN * 0.96, -(gcN + hgt * 0.66), 0.03], [hwN * 0.52, -(gcN + hgt * 0.70), 0.02]], sx)); c.fill();
      c.fillStyle = night ? '#fff6dc' : '#dfe7ef';
      rcPath(c, rcSide([[hwN * 0.46, -(gcN + hgt * 0.88), 0.015], [hwN * 0.92, -(gcN + hgt * 0.92), 0.02], [hwN * 0.92, -(gcN + hgt * 0.73), 0.02], [hwN * 0.55, -(gcN + hgt * 0.75), 0.015]], sx)); c.fill();
    }
    }
    if (m.nose) m.nose(c, hwN, gcN, topN, night);
    c.restore();
  }

  /* Wheel arches. The body runs down to the sills, so without these the wheels
     were hidden inside it and every car was a hull on four little feet. On
     each side the camera can see, an arch is cut into the flank and the wheel
     is drawn in it: tyre, rim, spokes, and a lip of body colour round the top. */
  for (const [zc, ax] of axleList) {
    const side = m.hwAt(ax) + 0.004, face = side - 0.03, R = m.tr + 0.045, front = zc === m.fax;
    for (const sx of [1, -1]) {
      if ((cam[0] - sx * side) * sx <= 0) continue;
      const tw = turnW(front, sx * (face - m.tw / 2), zc);
      const at = (x, y, z, steer) => { const p = steer ? tw([x, y, z]) : [x, y, z]; return V.pt(p[0], p[1], p[2]); };
      const ring = (x, r, n, a0, a1, steer) => {
        c.beginPath();
        for (let i = 0; i <= n; i++) {
          const t = a0 + (a1 - a0) * i / n, q = at(sx * x, m.tr + Math.sin(t) * r, zc + Math.cos(t) * r, steer);
          c.lineTo(q.x, q.y);
        }
      };
      ring(side, R, 18, -0.35, Math.PI + 0.35); c.closePath();
      c.fillStyle = '#08090b'; c.fill();
      ring(face, m.tr, 20, 0, Math.PI * 2, true); c.closePath();
      c.fillStyle = shadeOf({ mat: 'tyre', n: [sx, 0, 0] }); c.fill();
      ring(face + 0.004, m.tr * (m.rimR || 0.66), 20, 0, Math.PI * 2, true); c.closePath();
      c.fillStyle = rcMix(cols.rim, 0, night ? 0.5 : 0.18); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.1;
      c.beginPath();
      const hub = at(sx * (face + 0.006), m.tr, zc, true);
      for (let i = 0; i < 5; i++) {
        const t = i / 5 * Math.PI * 2 + 0.3, q = at(sx * (face + 0.006), m.tr + Math.sin(t) * m.tr * 0.62, zc + Math.cos(t) * m.tr * 0.62, true);
        c.moveTo(hub.x, hub.y); c.lineTo(q.x, q.y);
      }
      c.stroke();
      c.fillStyle = '#2a2d32'; c.beginPath(); c.arc(hub.x, hub.y, Math.max(1, hub.s * 0.045), 0, 7); c.fill();
      ring(side + 0.006, R, 18, -0.35, Math.PI + 0.35);
      // a fine lip of light, not an outline drawn round it
      c.strokeStyle = rcMix(paint, 255, night ? 0.03 : 0.08); c.lineWidth = Math.max(0.8, V.pt(0, 0, zc).s * 0.012); c.stroke();
    }
  }

  /* The tail. It used to be one flat panel with the lamps, badges and plate
     painted on it, which is what made every back look like a picture stuck
     on. Now it is a shell: it bulges out of the outline of the last section,
     rounds over at the corners and along the top into the boot, and steps out
     again for the bumper. The tail is still drawn in its own metres, but into
     a texture, and that texture is laid over the shell a triangle at a time,
     so the lamps and the plate bend with it and the light falls across it the
     way it falls on the rest of the body. */
  const p0 = V.pt(0, 0, -0.002), px = V.pt(1, 0, -0.002), py = V.pt(0, 1, -0.002);
  if ((px.x - p0.x) * (p0.y - py.y) > 0) {      // the rear is towards us
    const rp = st[0].pts, top = rp[rp.length - 1][1], y0b = rp[0][1];
    const hwAt = y => {
      if (y <= y0b) return rp[0][0] * rcClamp((y - m.gc) / Math.max(0.01, y0b - m.gc), 0, 1);
      for (let i = 0; i < rp.length - 1; i++) {
        const a = rp[i], b = rp[i + 1];
        if (y <= b[1] + 1e-6) return b[1] - a[1] < 1e-4 ? Math.max(a[0], b[0]) : rcLerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
      }
      return 0;
    };
    const bulge = m.tailBulge != null ? m.tailBulge : 0.10, lean = m.tailLean != null ? m.tailLean : 0.06;
    const bt = m.bumperTop || m.gc + (m.beltR - m.gc) * 0.42, ledge = m.noBumper ? 0 : 0.035;
    const zAt = (x, y) => {
      const h = hwAt(y), u = h > 1e-3 ? rcClamp(Math.abs(x) / h, 0, 1) : 1;
      const v = rcClamp((y - m.gc) / (top - m.gc), 0, 1);
      const fx = 1 - Math.pow(u, 3.5), fy = 1 - Math.pow(Math.abs(2 * v - 1), 4);
      const step = ledge * rcClamp((bt + 0.008 - y) / 0.016, 0, 1) * rcClamp((y - m.gc) / 0.05, 0, 1) * (1 - Math.pow(u, 8));
      return -(bulge - lean * v) * fx * fy - step;
    };
    // the grid: rows at every height the outline turns, more between, and two either side of the bumper's edge
    const ys = new Set([m.gc, y0b, top]);
    for (const p of rp) ys.add(+p[1].toFixed(4));
    for (let y = y0b; y < top; y += 0.14) ys.add(+y.toFixed(4));
    if (ledge) { ys.add(+(bt - 0.008).toFixed(4)); ys.add(+(bt + 0.008).toFixed(4)); }
    const rows = [...ys].filter(y => y >= m.gc && y <= top).sort((a, b) => a - b)
      .filter((y, i, a) => i === 0 || y - a[i - 1] > 0.004);
    const us = [-1, -0.94, -0.78, -0.45, 0, 0.45, 0.78, 0.94, 1];
    const G = rows.map(y => { const h = hwAt(y); return us.map(u => { const x = u * h; return [x, y, zAt(x, y)]; }); });
    // the texture: the tail drawn flat, in its own metres
    const T = c.getTransform ? c.getTransform() : { a: 1, b: 0 }, dpr = Math.hypot(T.a, T.b) || 1;
    // resolution in steps of a quarter octave, so the cached texture is reused while the car stays near one size
    const R = Math.pow(2, Math.round(Math.log2(rcClamp(p0.s * dpr * 1.25, 24, 420)) * 4) / 4), bx = Math.max(...rp.map(p => p[0])) + 0.02;
    const TW = Math.ceil(bx * 2 * R), TH = Math.ceil((top + 0.04) * R);
    const key = [m.id || car.id, car.roofDown ? 1 : 0, paint, night ? 1 : 0, braking ? 1 : 0, p0.s > 26 ? 1 : 0, sA, R.toFixed(1)].join('|');
    let tex = rcTailTex.get(key);
    if (tex) { rcTailTex.delete(key); rcTailTex.set(key, tex); }   // most recently used last
    else {
    tex = document.createElement('canvas'); tex.width = TW; tex.height = TH;
    rcTailTex.set(key, tex);
    if (rcTailTex.size > 48) rcTailTex.delete(rcTailTex.keys().next().value);
    const tc = tex.getContext('2d');
    tc.save();
    tc.setTransform(R, 0, 0, R, bx * R, (top + 0.02) * R);
    tc.beginPath();
    for (const p of rear) tc.lineTo(p[0], -p[1]);
    tc.closePath(); tc.clip();
    const S = { hw: rp[2][0], top, belt: rp[4][1], gc: m.gc };
    tc.fillStyle = paint; tc.fillRect(-bx, -top - 0.05, bx * 2, top + 0.1);
    {
      // a little shade low down, where the road takes the light away
      const gu = tc.createLinearGradient(0, -(S.gc + 0.22), 0, -S.gc);
      gu.addColorStop(0, 'rgba(0,0,0,0)'); gu.addColorStop(1, 'rgba(0,0,0,' + (night ? 0.18 : 0.26) + ')');
      tc.fillStyle = gu; tc.fillRect(-bx, -(S.gc + 0.22), bx * 2, 0.24);
    }
    tc.lineWidth = 0.8 / R; tc.lineJoin = 'round';
    m.tail(tc, S, car, night, braking, p0.s > 26, P, paint);
    if (sA >= 3) {
      tc.fillStyle = '#0f1114';
      rcPath(tc, rcSym([[S.hw * 0.70, rcY(m.gc + 0.16), 0.02], [S.hw * 0.92, rcY(m.gc - 0.06), 0.02], [0.2, rcY(m.gc - 0.06), 0]])); tc.fill();
      if (p0.s > 26) rcFins(tc, 7, -S.hw * 0.66, S.hw * 0.66, rcY(m.gc + 0.13), rcY(m.gc - 0.05));
    }
    tc.restore();
    /* The light is baked into the texture from the slope of the shell under
       each pixel. The light does not move with the camera, and it does not
       care what colour the car is, so it is worked out once per shape and
       size, as two greys: one to multiply the tail by for the shade, one to
       screen over it for the shine. Each new paint or set of lights then
       only costs two draws. Shading each triangle on screen instead left a
       fine white mesh where neighbouring triangles met. */
    const lkey = [car.id, car.roofDown ? 1 : 0, night ? 1 : 0, R.toFixed(1)].join('|');
    let lm = rcTailLight.get(lkey);
    if (!lm) {
      const L = RC_L3, hx = L[0], hy = L[1] + 0.25, hz = L[2] - 0.9, hl = Math.hypot(hx, hy, hz);
      const mk = () => { const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; return cv; };
      const dC = mk(), sC = mk(), dX = dC.getContext('2d'), sX = sC.getContext('2d');
      const dI = dX.createImageData(TW, TH), sI = sX.createImageData(TW, TH), e = 1 / R;
      const zr = new Float32Array(TW + 1), zn = new Float32Array(TW + 1);
      const fillRow = (arr, y) => { for (let i = 0; i <= TW; i++) arr[i] = zAt(i / R - bx, y); };
      fillRow(zr, top + 0.02);
      for (let j = 0; j < TH; j++) {
        fillRow(zn, top + 0.02 - (j + 1) / R);
        for (let i = 0; i < TW; i++) {
          const k = (j * TW + i) * 4;
          // the slope across and down, from the corners of this pixel, and the outward normal from it
          const dzx = ((zr[i + 1] - zr[i]) + (zn[i + 1] - zn[i])) * 0.5 / e;
          const dzy = ((zr[i] - zn[i]) + (zr[i + 1] - zn[i + 1])) * 0.5 / e;
          let nx = dzx, ny = dzy, nz = -1;
          const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          const sp = Math.min(1, Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 5) * (night ? 0.12 : 0.26) + (ny > 0 ? ny * ny * (night ? 0.05 : 0.16) : 0));
          const dv = 255 * (1 - 0.42 * (1 - dif)), sv = 255 * sp;
          dI.data[k] = dI.data[k + 1] = dI.data[k + 2] = dv; dI.data[k + 3] = 255;
          sI.data[k] = sI.data[k + 1] = sI.data[k + 2] = sv; sI.data[k + 3] = 255;
        }
        zr.set(zn);
      }
      dX.putImageData(dI, 0, 0); sX.putImageData(sI, 0, 0);
      lm = [dC, sC];
      rcTailLight.set(lkey, lm);
      if (rcTailLight.size > 40) rcTailLight.delete(rcTailLight.keys().next().value);
    }
    tc.save();
    tc.globalCompositeOperation = 'multiply'; tc.drawImage(lm[0], 0, 0);
    tc.globalCompositeOperation = 'screen'; tc.drawImage(lm[1], 0, 0);
    // both of those filled the corners outside the outline too: cut it back out
    tc.globalCompositeOperation = 'destination-in';
    tc.setTransform(R, 0, 0, R, bx * R, (top + 0.02) * R);
    tc.beginPath();
    for (const p of rear) tc.lineTo(p[0], -p[1]);
    tc.closePath(); tc.fillStyle = '#000'; tc.fill();
    tc.restore();
    }
    // lay it over the shell, a triangle at a time, lit by the normal at each one
    const tu = p => [(p[0] + bx) * R, (top + 0.02 - p[1]) * R];
    const triPath = (Q, gr) => {
      const mx = (Q[0].x + Q[1].x + Q[2].x) / 3, my = (Q[0].y + Q[1].y + Q[2].y) / 3;
      c.beginPath();
      for (const q of Q) { const l = Math.hypot(q.x - mx, q.y - my) || 1; c.lineTo(q.x + (q.x - mx) / l * gr, q.y + (q.y - my) / l * gr); }
      c.closePath();
    };
    const tris = [];
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < us.length - 1; k++) {
      const a = G[r][k], b = G[r][k + 1], d = G[r + 1][k], e = G[r + 1][k + 1];
      tris.push([a, b, e], [a, e, d]);
    }
    // the texture, lit already, over the shell; each triangle grown by half a pixel so the seams close up
    for (const [A, B, C] of tris) {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-9) continue;
      nx /= nl; ny /= nl; nz /= nl;
      if (nz > 0) { nx = -nx; ny = -ny; nz = -nz; }
      const cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3, cz = (A[2] + B[2] + C[2]) / 3;
      if (nx * (cam[0] - cx) + ny * (cam[1] - cy) + nz * (cam[2] - cz) <= 0) continue;
      const sA_ = V.pt(...A), sB = V.pt(...B), sC = V.pt(...C);
      const [u0, v0] = tu(A), [u1, v1] = tu(B), [u2, v2] = tu(C);
      const du1 = u1 - u0, dv1 = v1 - v0, du2 = u2 - u0, dv2 = v2 - v0, det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-6) continue;
      const dx1 = sB.x - sA_.x, dy1 = sB.y - sA_.y, dx2 = sC.x - sA_.x, dy2 = sC.y - sA_.y;
      const ta = (dx1 * dv2 - dx2 * dv1) / det, tcc = (dx2 * du1 - dx1 * du2) / det;
      const tb = (dy1 * dv2 - dy2 * dv1) / det, td = (dy2 * du1 - dy1 * du2) / det;
      const te = sA_.x - ta * u0 - tcc * v0, tf = sA_.y - tb * u0 - td * v0;
      const Q = [sA_, sB, sC];
      c.save();
      triPath(Q, 0.6 / dpr); c.clip();
      c.transform(ta, tb, tcc, td, te, tf); c.drawImage(tex, 0, 0);
      c.restore();
    }
    // the pipes as short tubes standing out of the shell, not circles on it
    let flameZ = -0.002;
    if (!m.flatPipes) for (const [ppx, ppy] of m.pipes) {
      const y = -ppy, r = m.pipeR || 0.055, z0 = zAt(ppx, y) + 0.01, zt = z0 - 0.065, nS = 14, ring = z => {
        const out = [];
        for (let i = 0; i < nS; i++) { const t = i / nS * Math.PI * 2; out.push(V.pt(ppx + Math.cos(t) * r, y + Math.sin(t) * r * 0.8, z)); }
        return out;
      };
      flameZ = Math.min(flameZ, zt);
      const r0 = ring(z0), r1 = ring(zt);
      for (let i = 0; i < nS; i++) {
        const a = r0[i], b2 = r0[(i + 1) % nS], c2 = r1[(i + 1) % nS], d = r1[i];
        const t = (i + 0.5) / nS * Math.PI * 2, lit = 0.55 + 0.35 * Math.max(0, Math.sin(t));
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.lineTo(c2.x, c2.y); c.lineTo(d.x, d.y); c.closePath();
        c.fillStyle = rcMix('#c9ced4', 0, 1 - lit * (night ? 0.6 : 1)); c.fill();
      }
      c.beginPath(); r1.forEach(q => c.lineTo(q.x, q.y)); c.closePath();
      c.fillStyle = night ? '#6d737a' : '#d8dde2'; c.fill();
      const cx = r1.reduce((s2, q) => s2 + q.x, 0) / nS, cy = r1.reduce((s2, q) => s2 + q.y, 0) / nS;
      c.beginPath(); r1.forEach(q => c.lineTo(cx + (q.x - cx) * 0.74, cy + (q.y - cy) * 0.74)); c.closePath();
      c.fillStyle = '#0b0c0e'; c.fill();
    } else flameZ = Math.min(...m.pipes.map(([ppx, ppy]) => zAt(ppx, -ppy))) - 0.01;
    if (flame > 0) {
      const f0 = V.pt(0, 0, flameZ), fx = V.pt(1, 0, flameZ), fy = V.pt(0, 1, flameZ);
      c.save();
      c.transform(fx.x - f0.x, fx.y - f0.y, -(fy.x - f0.x), -(fy.y - f0.y), f0.x, f0.y);
      rcFlame(c, { pipes: m.pipes, w: m.w * 2 }, flame, P, RC.flameK);
      c.restore();
    }
  }
  parts.sort((a, b) => b.d - a.d).forEach(draw);
  c.restore();
}

// the shared bits of a tail, in rear face metres
const rcY = v => -v;
const rcTailTex = new Map();   // tails drawn flat, by car, paint, lights and size, before they are laid over their shells
const rcTailLight = new Map(); // the light over each shell, by shape and size: a shade to multiply and a shine to screen
function rcTailBits(c, S, fine) {
  if (!fine) return;
  // shut line of the boot or tailgate, and the bumper line under it
  c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = 0.012;
  c.beginPath(); c.moveTo(-S.hw * 0.8, rcY(S.gc + (S.belt - S.gc) * 0.52)); c.lineTo(S.hw * 0.8, rcY(S.gc + (S.belt - S.gc) * 0.52)); c.stroke();
}
function rcDiffuser(c, S, top, inner, fins, fine) {
  c.fillStyle = '#15181c';
  rcPath(c, rcSym([[inner, rcY(top), 0.02], [S.hw * 0.86, rcY(S.gc), 0.03], [0.2, rcY(S.gc), 0]])); c.fill();
  if (fine && fins) rcFins(c, fins, -inner, inner, rcY(top) + 0.03, rcY(S.gc) - 0.01);
}

const RC_M3 = {
  is350c: { lampY: [0.66, 0.94], len: 4.64, w: 0.86, gc: 0.13, rax: 0.95, fax: 3.64, tr: 0.32, tw: 0.24,
    beltR: 0.96, beltF: 0.86, deckR: 0.98, deck0: 1.00, deck1: 0.92, noseH: 0.66,
    cab: [0.30, 0.64], roof: 1.40, rs: 0.13, fs: 0.15, roofW: 0.64, crown: 0.07,
    crease: 0.03, tumble: 0.05, hip: 0.03, fender: 0.02, tailIn: 0.07, tailLen: 0.12, box: 0.30, noseIn: 0.18, noseLen: 0.25,
    parts: [],
    pipes: [[-0.68, -0.19], [0.68, -0.19]],
    /* From photographs of the real one, from behind: a lip spoiler with the high
       brake light let into it, lamps that wrap the corners and point in towards
       the plate with three bars of LED across them, the L in its oval over a
       chrome trapezoid round the plate, F SPORT and IS 350C either side of it, a
       deep bumper with a small reflector low in each corner and the parking
       sensors, and a round pipe under each corner. */
    tail(c, S, car, on, braking, fine) {
      // positions measured off the owner's straight-on photograph, as heights in metres
      const hw = S.hw, Y = v => -v;
      // the lip, and the high brake light let into it
      c.fillStyle = 'rgba(0,0,0,.20)'; c.fillRect(-hw * 0.80, Y(S.top - 0.03), hw * 1.60, 0.012);
      c.fillStyle = braking ? '#ff3a2c' : '#4a1214';
      c.beginPath(); c.roundRect(-0.30, Y(S.top - 0.006), 0.60, 0.022, 0.01); c.fill();
      for (const sx of [-1, 1]) {
        // flat along the top, sweeping down and in to a point beside the plate
        rcLens(c, rcSide([[0.45, Y(0.885), 0.01], [hw - 0.06, Y(0.935), 0.05], [hw - 0.005, Y(0.85), 0.05],
          [hw - 0.02, Y(0.745), 0.03], [0.64, Y(0.72), 0.02], [0.43, Y(0.655), 0.01]], sx), on, braking, fine);
        if (fine) {
          c.strokeStyle = braking ? 'rgba(255,225,210,.95)' : on ? 'rgba(255,170,150,.75)' : 'rgba(255,190,180,.35)';
          c.lineWidth = 0.016; c.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            const y = 0.895 - k * 0.042;
            c.beginPath(); c.moveTo(sx * (0.50 + k * 0.04), Y(y - 0.004)); c.lineTo(sx * (hw - 0.05), Y(y + 0.006)); c.stroke();
          }
          c.lineCap = 'butt';
        }
        rcGlow(c, sx * 0.68, Y(0.83), 0.6, on || braking);
      }
      if (fine) {
        // the L in its oval, high between the lamps
        c.strokeStyle = 'rgba(235,238,242,.95)'; c.lineWidth = 0.016;
        c.beginPath(); c.ellipse(0, Y(0.90), 0.068, 0.044, 0, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(-0.02, Y(0.93)); c.lineTo(-0.032, Y(0.875)); c.lineTo(0.036, Y(0.875)); c.stroke();
        // the chrome trapezoid round the plate: wide at the top, narrower at the foot
        c.fillStyle = 'rgba(0,0,0,.10)';
        c.beginPath(); c.moveTo(-0.44, Y(0.81)); c.lineTo(0.44, Y(0.81)); c.lineTo(0.35, Y(0.56)); c.lineTo(-0.35, Y(0.56)); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(235,238,242,.9)'; c.lineWidth = 0.02; c.stroke();
        rcPlateAt(c, Y(0.755), 0.40);
        c.font = '600 0.034px sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(40,44,50,.75)';
        c.fillText('F SPORT', -0.55, Y(0.585)); c.fillText('IS 350C', 0.55, Y(0.585));
        // the boot meets the bumper, and the bumper is deep
        c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = 0.012;
        c.beginPath(); c.moveTo(-hw + 0.06, Y(0.55)); c.quadraticCurveTo(0, Y(0.52), hw - 0.06, Y(0.55)); c.stroke();
        c.fillStyle = '#b3342b';
        for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * 0.75 - 0.06, Y(0.445), 0.12, 0.03, 0.01); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,.20)';
        for (const x of [-0.40, -0.14, 0.14, 0.40]) { c.beginPath(); c.arc(x, Y(0.38), 0.012, 0, 7); c.fill(); }
      }
      for (const sx of [-1, 1]) rcPipe(c, sx * 0.68, Y(0.19), 0.07, 0.05);
    } },

  huracan: { box: 0.75, lampY: [0.78, 0.99], noBumper: true, flatPipes: true, len: 4.46, w: 0.93, gc: 0.10, rax: 0.90, fax: 3.52, tr: 0.34, tw: 0.31,
    beltR: 0.98, beltF: 0.66, deckR: 1.02, deck0: 1.05, deck1: 0.80, noseH: 0.46,
    cab: [0.40, 0.67], roof: 1.165, rs: 0.06, fs: 0.13, roofW: 0.50, crown: 0.02,
    crease: 0.13, tumble: 0.17, hip: 0.08, fender: 0.03, tailIn: 0.05, tailLen: 0.08, noseIn: 0.26, noseLen: 0.32, noseCurve: 1.7,
    glassDeck: [0.10, 0.38], intake: [0.30, 0.42], rim: '#2a2d32',
    pipes: [[0, -0.40]],
    tail(c, S, car, on, braking, fine) {
      c.fillStyle = '#16191d';
      rcPath(c, rcSym([[S.hw * 0.92, -0.88, 0.05], [S.hw * 0.92, -0.48, 0.04], [0.3, -0.48, 0]])); c.fill();
      if (fine) {
        c.fillStyle = 'rgba(255,255,255,.05)';
        let row = 0;
        for (let y = -0.85; y < -0.5; y += 0.05, row++) for (let x = -0.78; x < 0.78; x += 0.07) c.fillRect(x + (row & 1 ? 0.035 : 0), y, 0.03, 0.02);
      }
      c.lineCap = 'round'; c.strokeStyle = rcLensTone(on, braking); c.lineWidth = 0.05;
      for (const sx of [-1, 1]) {
        c.beginPath(); c.moveTo(sx * 0.30, -0.90); c.lineTo(sx * 0.58, -0.90);
        c.lineTo(sx * (S.hw - 0.04), -0.99); c.moveTo(sx * 0.58, -0.90); c.lineTo(sx * (S.hw - 0.04), -0.80); c.stroke();
        rcGlow(c, sx * 0.60, -0.9, 0.5, on || braking);
      }
      c.lineCap = 'butt';
      c.fillStyle = '#0c0e11';
      for (const sx of [-1, 1]) { rcPath(c, rcSide([[0.74, -0.72, 0.02], [S.hw, -0.72, 0.03], [S.hw, -0.36, 0.03], [0.70, -0.36, 0.02]], sx)); c.fill(); }
      rcDiffuser(c, S, 0.46, 0.64, 6, fine);
      c.fillStyle = '#9aa1a9'; rcPath(c, rcSym([[0.12, -0.50, 0.01], [0.17, -0.41, 0.01], [0.12, -0.32, 0.01]])); c.fill();
      c.fillStyle = '#16191d'; rcPath(c, rcSym([[0.09, -0.47, 0.01], [0.13, -0.41, 0.01], [0.09, -0.35, 0.01]])); c.fill();
    } },

  typer: { box: 0.6, lampY: [0.80, 1.0], noBumper: true, len: 4.59, w: 0.945, gc: 0.12, rax: 0.80, fax: 3.54, tr: 0.34, tw: 0.27,
    beltR: 1.02, beltF: 0.92, deckR: 1.06, deck0: 1.08, deck1: 0.98, noseH: 0.74,
    cab: [0.05, 0.60], roof: 1.42, rs: 0.13, fs: 0.15, roofW: 0.62, crown: 0.05,
    crease: 0.09, tumble: 0.07, hip: 0.09, fender: 0.07, hipH: 0.55, tailIn: 0.04, tailLen: 0.06, noseIn: 0.16, noseLen: 0.22,
    parts: [],
    /* The FK8's wing: black, on two posts that stand on the tailgate above the
       inner ends of the lamps, with big angular plates cut away underneath. */
    wing: { half: 0.80, te: 0.02, chord: 0.28, y: 1.30, t: 0.04, aoa: 0.08, col: 'carbon',
      legs: [{ x: 0.44, kind: 'post', s: [0.36, 0.66], w: 0.035, rake: 0.03 }],
      ep: [[-0.08, -0.07], [0.45, -0.11], [1.05, -0.06], [1.10, 0.07], [0.25, 0.07], [-0.10, 0.02]] },
    pipes: [[-0.17, -0.24], [0, -0.24], [0.17, -0.24]],
    tail(c, S, car, on, braking, fine) {
      c.fillStyle = '#121418'; c.beginPath(); c.roundRect(-0.50, -1.00, 1.00, 0.10, 0.02); c.fill();
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[0.48, -1.00, 0.02], [S.hw - 0.04, -0.98, 0.04], [S.hw - 0.02, -0.86, 0.03], [0.80, -0.78, 0.02], [0.66, -0.86, 0.02], [0.48, -0.90, 0.01]], sx), on, braking, fine);
        rcGlow(c, sx * 0.72, -0.9, 0.5, on || braking);
        c.fillStyle = '#0d0f12';
        rcPath(c, rcSide([[0.62, -0.52, 0.02], [S.hw - 0.02, -0.56, 0.03], [S.hw - 0.04, -0.30, 0.03], [0.70, -0.30, 0.02]], sx)); c.fill();
        c.fillStyle = '#b3342b'; c.fillRect(sx * 0.78 - 0.04, -0.46, 0.08, 0.10);
      }
      if (fine) {
        c.strokeStyle = 'rgba(235,238,242,.9)'; c.lineWidth = 0.02;
        c.beginPath(); c.moveTo(-0.04, -0.98); c.lineTo(-0.04, -0.92); c.moveTo(0.04, -0.98); c.lineTo(0.04, -0.92); c.moveTo(-0.04, -0.95); c.lineTo(0.04, -0.95); c.stroke();
        rcPlateAt(c, -0.66, 0.34);
      }
      rcDiffuser(c, S, 0.34, 0.40, 0, fine);
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.06, 0.05);
    } },

  r34: { box: 0.85, lampY: [0.73, 0.90], len: 4.60, w: 0.89, gc: 0.13, rax: 0.86, fax: 3.53, tr: 0.33, tw: 0.27,
    beltR: 0.99, beltF: 0.90, deckR: 1.00, deck0: 1.02, deck1: 0.94, noseH: 0.70,
    cab: [0.24, 0.62], roof: 1.36, rs: 0.09, fs: 0.12, roofW: 0.62, crown: 0.02,
    crease: 0.08, tumble: 0.05, hip: 0.05, fender: 0.03, tailIn: 0.01, tailLen: 0.05, noseIn: 0.12, noseLen: 0.2,
    parts: [],
    // body coloured on two broad swept uprights, and the adjustable flap in black over its trailing edge
    wing: { half: 0.80, te: 0.03, chord: 0.23, y: 1.14, t: 0.034, aoa: 0.04, col: 'paint',
      legs: [{ x: 0.545, kind: 'post', s: [0.10, 0.90], w: 0.05, rake: 0.06 }], flap: { chord: 0.075, gap: 0.012, aoa: 0.30, col: 'carbon' } },
    pipes: [[0.50, -0.19]],
    tail(c, S, car, on, braking, fine) {
      // the four rounds, the thing every R34 is known by
      for (const sx of [-1, 1]) for (const x of [0.52, 0.72]) {
        rcLens(c, rcSide([[x - 0.085, -0.90, 0.085], [x + 0.085, -0.90, 0.085], [x + 0.085, -0.73, 0.085], [x - 0.085, -0.73, 0.085]], sx), on, braking, fine);
        if (fine) { c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 0.012; c.beginPath(); c.arc(sx * x, -0.815, 0.05, 0, 7); c.stroke(); }
        rcGlow(c, sx * x, -0.815, 0.35, on || braking);
      }
      rcTailBits(c, S, fine);
      if (fine) {
        c.fillStyle = 'rgba(235,238,242,.85)'; c.font = '700 0.07px sans-serif'; c.textAlign = 'center'; c.fillText('GT-R', 0, -0.80);
        rcPlateAt(c, -0.56, 0.34);
      }
      c.fillStyle = '#1b1e22'; c.fillRect(-S.hw * 0.86, -0.30, S.hw * 1.72, 0.12);
      rcPipe(c, 0.50, -0.19, 0.09, 0.07);
    } },

  supra: { box: 0, lampY: [0.70, 0.90], len: 4.52, w: 0.905, gc: 0.12, rax: 0.86, fax: 3.41, tr: 0.33, tw: 0.27,
    beltR: 0.92, beltF: 0.80, deckR: 0.94, deck0: 0.98, deck1: 0.88, noseH: 0.58,
    cab: [0.26, 0.60], roof: 1.275, rs: 0.12, fs: 0.14, roofW: 0.60, crown: 0.15,
    crease: 0.0, tumble: 0.10, hip: 0.07, fender: 0.04, tailIn: 0.15, tailLen: 0.22, noseIn: 0.20, noseLen: 0.30,
    parts: [],
    // the hoop: a body coloured blade whose uprights are its ends, standing on the corners of the boot
    wing: { half: 0.80, te: 0.01, chord: 0.25, y: 1.20, t: 0.034, aoa: 0.04, col: 'paint',
      legs: [{ x: 0.79, kind: 'post', s: [0.06, 0.78], w: 0.06, rake: 0.07 }] },
    pipes: [[0.55, -0.22]],
    tail(c, S, car, on, braking, fine) {
      // a smoked panel across the whole tail with the four rounds glowing through it
      c.fillStyle = on ? '#2a0e10' : '#3a1416';
      rcPath(c, rcSym([[S.hw - 0.04, -0.90, 0.06], [S.hw - 0.04, -0.70, 0.05], [0.2, -0.70, 0]])); c.fill();
      for (const sx of [-1, 1]) for (const x of [0.46, 0.68]) {
        c.fillStyle = rcLensTone(on, braking);
        c.beginPath(); c.arc(sx * x, -0.80, 0.075, 0, 7); c.fill();
        if (fine) { c.strokeStyle = 'rgba(255,220,210,.35)'; c.lineWidth = 0.012; c.beginPath(); c.arc(sx * x, -0.80, 0.045, 0, 7); c.stroke(); }
        rcGlow(c, sx * x, -0.80, 0.3, on || braking);
      }
      if (fine) rcPlateAt(c, -0.62, 0.34);
      c.fillStyle = '#1b1e22'; rcPath(c, rcSym([[S.hw * 0.8, -0.32, 0.06], [S.hw * 0.8, rcY(S.gc), 0.02], [0.2, rcY(S.gc), 0]])); c.fill();
      rcPipe(c, 0.55, -0.22, 0.10, 0.075);
    } },

  m3: { box: 0.45, lampY: [0.74, 0.94], len: 4.49, w: 0.89, gc: 0.12, rax: 0.80, fax: 3.53, tr: 0.32, tw: 0.26,
    beltR: 0.95, beltF: 0.86, deckR: 0.98, deck0: 0.99, deck1: 0.92, noseH: 0.68,
    cab: [0.27, 0.64], roof: 1.37, rs: 0.07, fs: 0.13, roofW: 0.62, crown: 0.06,
    crease: 0.06, tumble: 0.06, hip: 0.07, fender: 0.06, tailIn: 0.05, tailLen: 0.10, noseIn: 0.15, noseLen: 0.20,
    parts: [], wing: { lip: 1, half: 0.55, te: 0.02, chord: 0.10, t: 0.02, aoa: 0.22, y: -0.004, follow: 1, skirt: 1, col: 'paint' },
    pipes: [[-0.50, -0.17], [-0.36, -0.17], [0.36, -0.17], [0.50, -0.17]],
    tail(c, S, car, on, braking, fine) {
      // the L lamps: wide on the wing, a narrow return onto the boot lid
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[0.34, -0.92, 0.02], [S.hw - 0.04, -0.94, 0.04], [S.hw - 0.02, -0.74, 0.03], [0.62, -0.74, 0.02], [0.60, -0.84, 0.01], [0.34, -0.84, 0.01]], sx), on, braking, fine);
        rcGlow(c, sx * 0.66, -0.84, 0.5, on || braking);
      }
      rcTailBits(c, S, fine);
      if (fine) {
        c.fillStyle = '#1c4fa0'; c.beginPath(); c.arc(0, -0.88, 0.035, 0, 7); c.fill();
        c.strokeStyle = '#e8ecf0'; c.lineWidth = 0.008; c.stroke();
        rcPlateAt(c, -0.56, 0.36);
      }
      c.fillStyle = '#1c1f24'; rcPath(c, rcSym([[S.hw * 0.84, -0.27, 0.05], [S.hw * 0.84, rcY(S.gc), 0.02], [0.2, rcY(S.gc), 0]])); c.fill();
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.05, 0.045);
    } },

  carrera: { box: 0, lampY: [0.74, 0.83], len: 4.52, w: 0.86, gc: 0.11, rax: 1.02, fax: 3.47, tr: 0.34, tw: 0.31,
    beltR: 0.84, beltF: 0.70, deckR: 0.92, deck0: 1.00, deck1: 0.80, noseH: 0.60,
    cab: [0.05, 0.62], roof: 1.30, rs: 0.40, fs: 0.14, roofW: 0.55, crown: 0.15,
    crease: 0, tumble: 0.15, hip: 0.15, fender: 0.07, hipH: 0.62, tailIn: 0.15, tailLen: 0.24, noseIn: 0.22, noseLen: 0.30, noseCurve: 1.1,
    glassTop: [0.18, 0.44], grille: [0.01, 0.15],
    /* The 992's spoiler is the trailing edge of the engine lid: flush at a
       crawl, out at 90 km/h, out further and steeper by 150, in below 60. */
    wing: { lip: 1, half: 0.60, te: 0.0, chord: 0.13, t: 0.022, aoa: 0, y: -0.008, follow: 1, col: 'paint',
      legs: [{ x: 0.36, kind: 'arm', s: [0.3, 0.6], w: 0.03, col: 'carbon' }], active: { lift: 0.055, aoa: 0.22, on: 90, off: 60, full: 150 } },
    pipes: [[-0.28, -0.20], [0.28, -0.20]],
    tail(c, S, car, on, braking, fine) {
      // the light bar right across the tail, and the name under it
      rcLens(c, rcSym([[S.hw - 0.04, -0.82, 0.02], [S.hw - 0.02, -0.74, 0.02], [0.2, -0.76, 0]]), on, braking, fine);
      c.fillStyle = rcLensTone(on, braking);
      c.fillRect(-S.hw + 0.06, -0.80, (S.hw - 0.06) * 2, 0.022);
      for (const sx of [-1, 1]) rcGlow(c, sx * 0.6, -0.79, 0.45, on || braking);
      if (fine) {
        c.fillStyle = 'rgba(30,32,36,.75)'; c.font = '700 0.06px sans-serif'; c.textAlign = 'center';
        c.fillText('P O R S C H E', 0, -0.66);
        rcPlateAt(c, -0.56, 0.34);
      }
      c.fillStyle = '#1b1e22'; rcPath(c, rcSym([[S.hw * 0.80, -0.30, 0.06], [S.hw * 0.80, rcY(S.gc), 0.02], [0.2, rcY(S.gc), 0]])); c.fill();
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.075, 0.05);
    } },

  stang: { box: 0.5, lampY: [0.72, 0.94], len: 4.81, w: 0.955, gc: 0.13, rax: 0.95, fax: 3.72, tr: 0.34, tw: 0.28,
    beltR: 0.99, beltF: 0.92, deckR: 1.00, deck0: 1.02, deck1: 0.97, noseH: 0.78,
    cab: [0.20, 0.55], roof: 1.38, rs: 0.17, fs: 0.14, roofW: 0.60, crown: 0.05,
    crease: 0.09, tumble: 0.07, hip: 0.11, fender: 0.03, tailIn: 0.03, tailLen: 0.05, noseIn: 0.10, noseLen: 0.18,
    parts: [], wing: { lip: 1, half: 0.62, te: 0.0, chord: 0.10, t: 0.02, aoa: 0.25, y: -0.004, follow: 1, skirt: 1, col: 'paint' },
    pipes: [[-0.40, -0.18], [-0.28, -0.18], [0.28, -0.18], [0.40, -0.18]],
    tail(c, S, car, on, braking, fine) {
      // a black recessed panel, three vertical bars in each lamp, the pony in the middle
      c.fillStyle = '#121418'; rcPath(c, rcSym([[S.hw - 0.05, -0.94, 0.04], [S.hw - 0.05, -0.70, 0.04], [0.2, -0.70, 0]])); c.fill();
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) { c.fillStyle = rcLensTone(on, braking); c.fillRect(sx * (0.56 + i * 0.09) - 0.03, -0.92, 0.055, 0.20); }
        rcGlow(c, sx * 0.65, -0.82, 0.5, on || braking);
      }
      if (fine) {
        c.fillStyle = 'rgba(220,224,228,.9)'; c.beginPath(); c.moveTo(-0.05, -0.80); c.lineTo(0.05, -0.83); c.lineTo(0.03, -0.77); c.closePath(); c.fill();
        rcPlateAt(c, -0.62, 0.34);
      }
      c.fillStyle = '#1b1e22'; c.fillRect(-S.hw * 0.84, -0.28, S.hw * 1.68, 0.14);
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.055, 0.05);
    } },

  rs6: { box: 0.65, lampY: [0.86, 0.98], flatPipes: true, len: 4.995, w: 0.975, gc: 0.12, rax: 0.98, fax: 3.91, tr: 0.35, tw: 0.30,
    beltR: 1.02, beltF: 0.92, deckR: 1.04, deck0: 1.06, deck1: 0.98, noseH: 0.74,
    cab: [0.02, 0.62], roof: 1.46, rs: 0.06, fs: 0.14, roofW: 0.66, crown: 0.03,
    crease: 0.05, tumble: 0.07, hip: 0.1, fender: 0.08, tailIn: 0.03, tailLen: 0.04, noseIn: 0.12, noseLen: 0.18, rim: '#3a3e44',
    parts: [{ x: [-0.62, 0.62], y: [1.44, 1.47], z: [0.04, 0.24] },
      { x: [-0.56, -0.53], y: [1.44, 1.47], z: [0.7, 2.6], col: 'dark' }, { x: [0.53, 0.56], y: [1.44, 1.47], z: [0.7, 2.6], col: 'dark' }],
    pipes: [[-0.62, -0.22], [0.62, -0.22]],
    tail(c, S, car, on, braking, fine) {
      // lamps joined by a light bar over the full width of the tailgate
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[0.46, -0.96, 0.02], [S.hw - 0.04, -0.98, 0.04], [S.hw - 0.02, -0.86, 0.03], [0.50, -0.86, 0.02]], sx), on, braking, fine);
        rcGlow(c, sx * 0.70, -0.92, 0.5, on || braking);
      }
      c.fillStyle = rcLensTone(on, braking); c.fillRect(-0.48, -0.93, 0.96, 0.02);
      if (fine) {
        c.strokeStyle = 'rgba(235,238,242,.85)'; c.lineWidth = 0.012;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-0.09 + i * 0.06, -0.80, 0.032, 0, 7); c.stroke(); }
        rcPlateAt(c, -0.66, 0.36);
      }
      c.fillStyle = '#16191d'; rcPath(c, rcSym([[S.hw * 0.88, -0.34, 0.05], [S.hw * 0.88, rcY(S.gc), 0.02], [0.2, rcY(S.gc), 0]])); c.fill();
      if (fine) rcFins(c, 5, -0.4, 0.4, -0.30, -0.14);
      for (const sx of [-1, 1]) {
        c.fillStyle = '#c9ced4'; c.beginPath(); c.ellipse(sx * 0.62, -0.22, 0.12, 0.06, 0, 0, 7); c.fill();
        c.fillStyle = '#0d0f12'; c.beginPath(); c.ellipse(sx * 0.62, -0.215, 0.095, 0.042, 0, 0, 7); c.fill();
      }
    } },

  cruiser: { box: 1, lampY: [0.92, 1.30], len: 4.98, w: 0.99, gc: 0.22, rax: 1.08, fax: 3.93, tr: 0.40, tw: 0.30,
    beltR: 1.25, beltF: 1.18, deckR: 1.30, deck0: 1.32, deck1: 1.26, noseH: 1.12,
    cab: [0.02, 0.74], roof: 1.95, rs: 0.04, fs: 0.12, roofW: 0.84, crown: 0.01,
    crease: 0.01, tumble: 0.02, hip: 0.03, fender: 0.02, tailIn: 0, tailLen: 0.03, noseIn: 0.05, noseLen: 0.10,
    parts: [{ x: [-0.72, -0.69], y: [1.93, 1.97], z: [0.6, 3.4], col: 'dark' }, { x: [0.69, 0.72], y: [1.93, 1.97], z: [0.6, 3.4], col: 'dark' },
      { x: [-0.80, 0.80], y: [0.40, 0.48], z: [-0.08, 0.0], col: 'dark' }],
    pipes: [[0.62, -0.26]],
    tail(c, S, car, on, braking, fine) {
      // tall lamps up the corners, a chrome bar across the tailgate
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[S.hw - 0.20, -1.30, 0.03], [S.hw - 0.02, -1.30, 0.03], [S.hw - 0.02, -0.92, 0.03], [S.hw - 0.16, -0.92, 0.03]], sx), on, braking, fine);
        rcGlow(c, sx * (S.hw - 0.10), -1.10, 0.5, on || braking);
      }
      if (fine) {
        c.fillStyle = 'rgba(220,224,228,.85)'; c.fillRect(-0.58, -1.12, 1.16, 0.035);
        c.font = '700 0.07px sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(40,42,46,.8)'; c.fillText('LAND CRUISER', 0, -1.03);
        rcPlateAt(c, -0.86, 0.36);
      }
      c.fillStyle = '#1b1e22'; c.fillRect(-S.hw * 0.92, -0.52, S.hw * 1.84, 0.26);
      rcPipe(c, 0.62, -0.26, 0.07, 0.06);
    } },

  /* LFA: front-engined, so a long bonnet and the cabin set back, a fastback
     roof onto a short tail; slim dart lamps at the upper corners, the radiator
     vents under them, the three pipes in a triangle in the middle over a big
     diffuser, and the wing that rises at speed. */
  lfa: { box: 0.35, lampY: [0.85, 0.97], noBumper: true, len: 4.505, w: 0.945, gc: 0.11, rax: 0.84, fax: 3.45, tr: 0.34, tw: 0.30,
    beltR: 0.96, beltF: 0.78, deckR: 1.00, deck0: 1.04, deck1: 0.86, noseH: 0.60,
    cab: [0.22, 0.56], roof: 1.26, rs: 0.22, fs: 0.15, roofW: 0.56, crown: 0.10,
    crease: 0.05, tumble: 0.12, hip: 0.11, fender: 0.06, tailIn: 0.06, tailLen: 0.10, noseIn: 0.16, noseLen: 0.22,
    intake: [0.24, 0.30], rim: '#c8ccd2',
    // the wing lies in the deck and rises on two arms from 80 km/h, and goes down again below 40
    wing: { half: 0.745, te: 0.04, chord: 0.26, t: 0.03, aoa: 0, y: -0.006, follow: 1, col: 'carbon',
      legs: [{ x: 0.32, kind: 'arm', s: [0.35, 0.6], w: 0.03 }], active: { lift: 0.10, aoa: 0.08, on: 80, off: 40 } },
    pipes: [[-0.085, -0.56], [0.085, -0.56], [0, -0.45]],
    tail(c, S, car, on, braking, fine) {
      const hw = S.hw;
      // the lamps: slim darts at the upper corners, pointing in
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[0.40, -0.90, 0.01], [hw - 0.05, -0.97, 0.03], [hw - 0.01, -0.90, 0.03], [hw - 0.04, -0.85, 0.02], [0.52, -0.865, 0.01]], sx), on, braking, fine);
        if (fine) { c.strokeStyle = braking ? 'rgba(255,225,210,.95)' : on ? 'rgba(255,170,150,.75)' : 'rgba(255,190,180,.3)'; c.lineWidth = 0.012;
          c.beginPath(); c.moveTo(sx * 0.45, -0.895); c.lineTo(sx * (hw - 0.06), -0.945); c.stroke(); }
        rcGlow(c, sx * 0.68, -0.91, 0.5, on || braking);
        // the radiator outlets under them, black mesh
        c.fillStyle = '#101215';
        rcPath(c, rcSide([[0.56, -0.80, 0.02], [hw - 0.03, -0.82, 0.03], [hw - 0.04, -0.52, 0.03], [0.62, -0.52, 0.02]], sx)); c.fill();
        if (fine) { c.fillStyle = 'rgba(255,255,255,.05)'; for (let y = -0.78; y < -0.54; y += 0.04) for (let x = 0.60; x < hw - 0.06; x += 0.05) c.fillRect(sx * x - 0.015, y, 0.03, 0.018); }
      }
      if (fine) {
        c.fillStyle = 'rgba(235,238,242,.85)'; c.font = '700 0.06px sans-serif'; c.textAlign = 'center'; c.fillText('LFA', 0, -0.84);
        rcPlateAt(c, -0.78, 0.34);
      }
      // a hexagonal surround and the three pipes in a triangle
      c.fillStyle = '#16181c';
      rcPath(c, rcSym([[0.10, -0.62, 0.02], [0.19, -0.54, 0.02], [0.12, -0.38, 0.02]])); c.fill();
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.06, 0.05);
      rcDiffuser(c, S, 0.36, 0.66, 7, fine);
    } },
  mclaren: { box: 0.45, lampY: [0.78, 0.90], noBumper: true, len: 4.54, w: 0.965, gc: 0.10, rax: 0.92, fax: 3.59, tr: 0.34, tw: 0.31,
    beltR: 0.84, beltF: 0.64, deckR: 0.95, deck0: 1.06, deck1: 0.76, noseH: 0.44, tailCurve: 0.7,
    cab: [0.38, 0.71], roof: 1.20, rs: 0.17, fs: 0.20, roofW: 0.48, crown: 0.06,
    crease: 0.04, tumble: 0.26, hip: 0.15, fender: 0.05, tailIn: 0.07, tailLen: 0.10, noseIn: 0.30, noseLen: 0.36, noseCurve: 1.35,
    noseDrop: 0.08, tailBulge: 0.08, tailLean: 0.05,
    glassDeck: [0.24, 0.38], intake: [0.27, 0.41], rim: '#202327', doorLen: 0.30,
    /* The airbrake: the trailing edge of the deck between the lamps is the
       wing. It rises and takes some angle as the speed builds, and under hard
       braking from speed it stands up steeply on its rams, then settles. */
    parts: [], wing: { half: 0.74, te: 0.0, chord: 0.22, t: 0.028, aoa: 0, y: -0.008, follow: 1, col: 'paint',
      legs: [{ x: 0.28, kind: 'arm', s: [0.3, 0.55], w: 0.035, col: 'carbon' }],
      active: { lift: 0.08, aoa: 0.16, on: 60, off: 45, full: 200, brake: 100, bLift: 0.15, bAoa: 1.0 } },
    pipes: [[-0.12, -0.60], [0.12, -0.60]], pipeR: 0.05,
    /* 720S: the tail is mostly open, a black mesh with the gearbox behind it,
       framed by lamps as thin as a pencil line that run along the top and
       turn down the outer edge; the two pipes sit high in the middle, and the
       diffuser takes up everything below. */
    tail(c, S, car, on, braking, fine) {
      const hw = S.hw;
      c.fillStyle = '#0e1013'; rcPath(c, rcSym([[hw - 0.10, -0.82, 0.08], [hw - 0.06, -0.46, 0.04], [0.3, -0.46, 0]])); c.fill();
      if (fine) {
        c.fillStyle = 'rgba(255,255,255,.06)'; let row = 0;
        for (let y = -0.80; y < -0.48; y += 0.036, row++) for (let x = -hw + 0.12; x < hw - 0.12; x += 0.05) c.fillRect(x + (row & 1 ? 0.025 : 0), y, 0.022, 0.014);
      }
      c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = braking ? '#ff3a2c' : on ? '#e2402f' : '#b8352b'; c.lineWidth = 0.046;
      for (const sx of [-1, 1]) {
        c.beginPath(); c.moveTo(sx * 0.22, -0.86); c.lineTo(sx * (hw - 0.14), -0.86);
        c.quadraticCurveTo(sx * (hw - 0.04), -0.86, sx * (hw - 0.05), -0.74); c.lineTo(sx * (hw - 0.08), -0.56); c.stroke();
        if (fine) { c.strokeStyle = braking ? 'rgba(255,230,220,.9)' : on ? 'rgba(255,190,170,.7)' : 'rgba(255,190,180,.3)'; c.lineWidth = 0.010;
          c.beginPath(); c.moveTo(sx * 0.24, -0.86); c.lineTo(sx * (hw - 0.15), -0.86); c.stroke(); c.strokeStyle = braking ? '#ff3a2c' : on ? '#e2402f' : '#b8352b'; c.lineWidth = 0.046; }
        rcGlow(c, sx * (hw - 0.2), -0.84, 0.5, on || braking);
      }
      c.lineCap = 'butt';
      if (fine) { c.fillStyle = 'rgba(230,232,236,.75)'; c.font = '700 0.05px sans-serif'; c.textAlign = 'center'; c.fillText('McLAREN', 0, -0.885); }
      rcDiffuser(c, S, 0.40, 0.72, 9, fine);
      if (fine) rcPlateAt(c, -0.40, 0.30);
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.06, 0.05);
    } },

  f458: { box: 0.40, lampY: [0.76, 0.90], noBumper: true, len: 4.53, w: 0.97, gc: 0.11, rax: 0.94, fax: 3.59, tr: 0.34, tw: 0.30,
    beltR: 0.86, beltF: 0.68, deckR: 0.96, deck0: 1.07, deck1: 0.80, noseH: 0.48, tailCurve: 0.75,
    cab: [0.39, 0.70], roof: 1.21, rs: 0.16, fs: 0.19, roofW: 0.50, crown: 0.07,
    crease: 0.05, tumble: 0.22, hip: 0.17, fender: 0.07, tailIn: 0.09, tailLen: 0.14, noseIn: 0.27, noseLen: 0.33, noseCurve: 1.3,
    noseDrop: 0.08, tailBulge: 0.09, tailLean: 0.05,
    glassDeck: [0.20, 0.39], intake: [0.30, 0.40], doorLen: 0.30,
    parts: [], wing: { lip: 1, half: 0.62, te: 0.0, chord: 0.08, t: 0.02, aoa: 0.30, y: -0.004, follow: 1, skirt: 1, col: 'paint' },
    pipes: [[-0.12, -0.36], [0.12, -0.36], [0, -0.27]], pipeR: 0.05,
    /* 458 Italia: one big round lamp high on each corner, set into the body
       rather than a strip, a black grille between them, the prancing horse in
       its yellow shield, the three pipes clustered in the middle of the
       diffuser like a triangle. */
    tail(c, S, car, on, braking, fine) {
      const hw = S.hw;
      c.fillStyle = '#121418'; rcPath(c, rcSym([[hw - 0.30, -0.74, 0.05], [hw - 0.24, -0.52, 0.04], [0.3, -0.52, 0]])); c.fill();
      if (fine) { c.fillStyle = 'rgba(255,255,255,.07)'; for (let x = -hw + 0.34; x < hw - 0.34; x += 0.05) c.fillRect(x, -0.72, 0.02, 0.18); }
      for (const sx of [-1, 1]) {
        const cx = sx * (hw - 0.17), cy = -0.83;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(cx, cy, 0.105, 0, 7); c.fill();
        c.fillStyle = rcLensTone(on, braking); c.beginPath(); c.arc(cx, cy, 0.088, 0, 7); c.fill();
        if (fine) {
          c.strokeStyle = on || braking ? 'rgba(255,215,200,.75)' : 'rgba(255,255,255,.25)'; c.lineWidth = 0.014;
          c.beginPath(); c.arc(cx, cy, 0.058, 0, 7); c.stroke();
          c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(cx - 0.02, cy - 0.04, 0.04, 0.018, -0.3, 0, 7); c.fill();
        }
        rcGlow(c, cx, cy, 0.45, on || braking);
      }
      if (fine) { c.fillStyle = '#e8c63a'; c.beginPath(); c.roundRect(-0.03, -0.90, 0.06, 0.08, 0.012); c.fill(); rcPlateAt(c, -0.66, 0.32); }
      rcDiffuser(c, S, 0.42, 0.66, 7, fine);
      for (const p of this.pipes) rcPipe(c, p[0], p[1], 0.06, 0.05);
    } },

  amggtr: { box: 0.2, lampY: [0.86, 0.96], noBumper: true, flatPipes: true, len: 4.55, w: 0.985, gc: 0.11, rax: 0.88, fax: 3.51, tr: 0.34, tw: 0.31,
    beltR: 0.97, beltF: 0.80, deckR: 1.00, deck0: 1.04, deck1: 0.88, noseH: 0.64,
    cab: [0.12, 0.48], roof: 1.284, rs: 0.20, fs: 0.14, roofW: 0.58, crown: 0.1,
    crease: 0.04, tumble: 0.10, hip: 0.13, fender: 0.06, tailIn: 0.11, tailLen: 0.16, noseIn: 0.14, noseLen: 0.24,
    parts: [],
    // the fixed wing: carbon, set steep, on two posts, with tall curved plates and a gurney
    wing: { half: 0.86, te: 0.0, chord: 0.28, y: 1.17, t: 0.04, aoa: 0.12, col: 'carbon', gurney: 0.012,
      legs: [{ x: 0.30, kind: 'post', s: [0.35, 0.68], w: 0.03, rake: 0.02 }],
      ep: [[-0.06, -0.12], [0.85, -0.15], [1.10, -0.07], [1.13, 0.10], [0.35, 0.09], [-0.07, 0.03]] },
    pipes: [[-0.13, -0.25], [0.13, -0.25]],
    tail(c, S, car, on, braking, fine) {
      for (const sx of [-1, 1]) {
        rcLens(c, rcSide([[0.22, -0.93, 0.02], [S.hw - 0.05, -0.96, 0.04], [S.hw - 0.02, -0.86, 0.03], [0.30, -0.86, 0.02]], sx), on, braking, fine);
        rcGlow(c, sx * 0.60, -0.90, 0.5, on || braking);
      }
      if (fine) {
        c.fillStyle = 'rgba(235,238,242,.85)'; c.font = '700 0.07px sans-serif'; c.textAlign = 'center'; c.fillText('AMG', 0, -0.76);
        rcPlateAt(c, -0.64, 0.36);
      }
      rcDiffuser(c, S, 0.46, 0.66, 5, fine);
      for (const sx of [-1, 1]) {
        const g = c.createLinearGradient(0, -0.33, 0, -0.17);
        g.addColorStop(0, '#d5dae0'); g.addColorStop(1, '#6a7078'); c.fillStyle = g;
        rcPath(c, rcSide([[0.04, -0.33, 0.02], [0.23, -0.33, 0.02], [0.21, -0.17, 0.02], [0.06, -0.17, 0.02]], sx)); c.fill();
        c.fillStyle = '#0d0f12';
        rcPath(c, rcSide([[0.065, -0.305, 0.015], [0.205, -0.305, 0.015], [0.19, -0.195, 0.015], [0.08, -0.195, 0.015]], sx)); c.fill();
      }
    } }
};
/* The IS 350C with its roof folded, as in the owner's photo: the windscreen
   frame standing up, black seats with headrests in a short cockpit, and the
   tonneau over the folded roof in body colour behind them. The cockpit is
   kept short and the tonneau high, which is what stops it reading as an open
   boat the way the first roof-down version did. */
/* The second pass on proportions, from an expert review against the real
   cars: overall sizes were right to a few centimetres, but most cabins were
   too short and too far back (the Huracan, 720S and 458 read as shooting
   brakes), glasshouses on the AMG and Mustang rose out of decks set above
   their waistlines, and rims were one small size on every car. Each line is
   the tested set of changes for that car; lampWrap marks the cars whose real
   tail lamps carry round the corners. */
for (const [id, v] of Object.entries({
  is350c: {"cab": [0.23, 0.68], "rs": 0.13, "fs": 0.14, "lampWrap": true},
  huracan: {"cab": [0.05, 0.8], "roof": 1.165, "rs": 0.4, "fs": 0.22, "deckR": 0.95, "deck0": 0.96, "deck1": 0.76, "noseH": 0.44, "beltR": 0.9, "beltF": 0.7, "pillar": [0, 0.4], "glassDeck": [0.12, 0.34], "roofW": 0.54, "tumble": 0.2, "noseRoll": 0.12, "noseDrop": 0.12, "rimR": 0.76},
  typer: {"cab": [0.05, 0.72], "rs": 0.2, "fs": 0.18, "lampWrap": true, "rimR": 0.72},
  r34: {"cab": [0.21, 0.66], "rs": 0.12, "fs": 0.13, "rimR": 0.68},
  supra: {"cab": [0.17, 0.63], "rs": 0.21, "fs": 0.12, "noseH": 0.55, "rimR": 0.68},
  m3: {"cab": [0.19, 0.67], "rs": 0.13, "fs": 0.13, "lampWrap": true, "rimR": 0.68},
  carrera: {"cab": [0.05, 0.63], "rs": 0.4, "fs": 0.15, "rimR": 0.72},
  stang: {"cab": [0.16, 0.66], "rs": 0.24, "fs": 0.12, "lampWrap": true, "rimR": 0.72, "noseRoll": 0.04, "noseDrop": 0.02},
  rs6: {"cab": [0.02, 0.7], "rs": 0.07, "fs": 0.17, "lampWrap": true, "rimR": 0.72, "hip": 0.13, "fender": 0.11},
  cruiser: {"cab": [0.02, 0.71], "rs": 0.03, "fs": 0.11, "rimR": 0.64},
  mclaren: {"cab": [0.06, 0.79], "roof": 1.196, "rs": 0.4, "fs": 0.24, "deckR": 0.92, "deck0": 0.94, "deck1": 0.74, "noseH": 0.42, "beltR": 0.84, "beltF": 0.66, "pillar": [0, 0.3], "glassDeck": [0.14, 0.36], "roofW": 0.5, "tumble": 0.24, "tailCurve": 1, "noseRoll": 0.12, "noseDrop": 0.12, "rimR": 0.76, "intake": [0.3, 0.36]},
  f458: {"cab": [0.06, 0.78], "roof": 1.213, "rs": 0.4, "fs": 0.23, "deckR": 0.94, "deck0": 0.96, "deck1": 0.76, "noseH": 0.46, "beltR": 0.86, "beltF": 0.68, "pillar": [0, 0.42], "glassDeck": [0.16, 0.36], "roofW": 0.52, "tailCurve": 1, "noseRoll": 0.12, "noseDrop": 0.12, "rimR": 0.76},
  amggtr: {"cab": [0.1, 0.54], "rs": 0.24, "fs": 0.14, "lampWrap": true, "rimR": 0.74, "deckR": 0.96, "deck0": 0.98, "beltR": 0.92},
  lfa: {"cab": [0.2, 0.6], "roof": 1.22, "rs": 0.22, "fs": 0.15, "rimR": 0.76},
})) Object.assign(RC_M3[id], v);
/* Per-car faces, drawn instead of the generic mouth and lamps. */
(() => {
const M = RC_M3;
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
const both = f => { f(-1); f(1); };
const lamp = (night) => night ? '#fff6dc' : '#dfe7ef';
M.huracan.nose = (c, hw, gc, top, night) => {
  const Y = h => -h;
  both(sx => {   // the two big hexagonal intakes at the corners, no grille between them
    c.fillStyle = '#0f1114'; poly(c, [[sx*0.28, Y(0.36)], [sx*(hw-0.04), Y(0.40)], [sx*(hw-0.02), Y(0.16)], [sx*(hw-0.10), Y(gc+0.02)], [sx*0.34, Y(gc+0.02)], [sx*0.22, Y(0.22)]]); c.fill();
    c.fillStyle = '#1a1d22'; poly(c, [[sx*0.30, Y(top-0.02)], [sx*(hw-0.02), Y(top-0.06)], [sx*(hw-0.04), Y(top-0.12)], [sx*0.36, Y(top-0.08)]]); c.fill();
    c.strokeStyle = lamp(night); c.lineWidth = 0.022; c.lineCap = 'round';      // the Y in the lamp
    c.beginPath(); c.moveTo(sx*0.40, Y(top-0.05)); c.lineTo(sx*(hw-0.12), Y(top-0.07)); c.moveTo(sx*(hw-0.20), Y(top-0.065)); c.lineTo(sx*(hw-0.08), Y(top-0.10)); c.stroke();
  });
  c.fillStyle = '#0f1114'; c.fillRect(-0.30, Y(gc+0.05), 0.60, 0.03);          // the splitter lip
};
M.carrera.nose = (c, hw, gc, top, night) => {
  const Y = h => -h;
  both(sx => {
    c.fillStyle = '#1a1d22'; c.beginPath(); c.ellipse(sx*(hw-0.17), Y(top-0.07), 0.13, 0.085, 0, 0, 7); c.fill();   // the round lamps on the wings
    c.fillStyle = lamp(night); c.beginPath(); c.ellipse(sx*(hw-0.17), Y(top-0.07), 0.10, 0.065, 0, 0, 7); c.fill();
    c.fillStyle = '#0f1114'; c.beginPath(); c.roundRect(sx > 0 ? hw-0.36 : -hw+0.06, Y(0.40), 0.30, 0.18, 0.04); c.fill();  // side intakes
  });
  c.fillStyle = '#0f1114'; c.beginPath(); c.roundRect(-0.30, Y(0.34), 0.60, 0.12, 0.04); c.fill();             // the centre slot
};
M.rs6.nose = (c, hw, gc, top, night) => {
  const Y = h => -h;
  c.fillStyle = '#0d0f12'; poly(c, [[-0.42, Y(top-0.10)], [0.42, Y(top-0.10)], [0.50, Y(0.52)], [0.40, Y(0.24)], [-0.40, Y(0.24)], [-0.50, Y(0.52)]]); c.fill();  // the singleframe
  c.fillStyle = 'rgba(255,255,255,.06)'; for (let y = top-0.14; y > 0.28; y -= 0.05) for (let x = -0.40; x < 0.40; x += 0.06) c.fillRect(x + ((Math.round(y*20)) & 1 ? 0.03 : 0), Y(y), 0.03, 0.02);
  both(sx => {
    c.fillStyle = '#1a1d22'; poly(c, [[sx*0.50, Y(top-0.06)], [sx*(hw-0.03), Y(top-0.05)], [sx*(hw-0.05), Y(top-0.15)], [sx*0.54, Y(top-0.15)]]); c.fill();
    c.fillStyle = lamp(night); c.fillRect(sx > 0 ? 0.56 : -(hw-0.06), Y(top-0.12), hw-0.62, 0.03);
    c.fillStyle = '#0d0f12'; poly(c, [[sx*0.56, Y(0.44)], [sx*(hw-0.04), Y(0.48)], [sx*(hw-0.06), Y(0.20)], [sx*0.52, Y(0.22)]]); c.fill();
  });
};
M.amggtr.nose = (c, hw, gc, top, night) => {
  const Y = h => -h;
  c.fillStyle = '#0d0f12'; c.beginPath(); c.roundRect(-0.26, Y(top-0.06), 0.52, top-0.30, 0.06); c.fill();   // the Panamericana grille
  c.fillStyle = '#9aa1a9'; for (let i = -7; i <= 7; i++) c.fillRect(i*0.033 - 0.006, Y(top-0.08), 0.012, top-0.36);
  both(sx => {
    c.fillStyle = '#1a1d22'; poly(c, [[sx*0.34, Y(top-0.04)], [sx*(hw-0.03), Y(top-0.08)], [sx*(hw-0.04), Y(top-0.16)], [sx*0.40, Y(top-0.12)]]); c.fill();
    c.fillStyle = lamp(night); poly(c, [[sx*0.38, Y(top-0.06)], [sx*(hw-0.06), Y(top-0.09)], [sx*(hw-0.07), Y(top-0.13)], [sx*0.42, Y(top-0.10)]]); c.fill();
    c.fillStyle = '#0d0f12'; c.beginPath(); c.roundRect(sx > 0 ? 0.36 : -(hw-0.04), Y(0.36), hw-0.40, 0.22, 0.04); c.fill();
  });
};
M.m3.nose = (c, hw, gc, top, night) => {
  const Y = h => -h;
  both(sx => {
    c.fillStyle = '#c9ced4'; c.beginPath(); c.roundRect(sx > 0 ? 0.02 : -0.17, Y(top-0.04), 0.15, 0.17, 0.05); c.fill();    // the kidneys
    c.fillStyle = '#0d0f12'; c.beginPath(); c.roundRect(sx > 0 ? 0.035 : -0.155, Y(top-0.055), 0.12, 0.14, 0.04); c.fill();
    c.fillStyle = '#1a1d22'; c.beginPath(); c.roundRect(sx > 0 ? 0.24 : -(hw-0.04), Y(top-0.02), hw-0.28, 0.15, 0.04); c.fill();  // the twin rounds under one glass
    c.fillStyle = lamp(night); for (const x of [0.33, hw-0.14]) { c.beginPath(); c.arc(sx*x, Y(top-0.095), 0.05, 0, 7); c.fill(); }
    c.fillStyle = '#0d0f12'; c.beginPath(); c.roundRect(sx > 0 ? hw-0.30 : -(hw-0.06), Y(0.34), 0.24, 0.14, 0.03); c.fill();
  });
  c.fillStyle = '#0d0f12'; c.beginPath(); c.roundRect(-0.36, Y(0.34), 0.72, 0.13, 0.03); c.fill();
};
})();

/* The rest of the faces, each the one thing that names the car from the front. */
(() => {
const M = RC_M3, Y = h => -h, dark = '#0d0f12', rim = '#1a1d22';
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
const both = f => { f(-1); f(1); };
const lamp = night => night ? '#fff6dc' : '#dfe7ef';
M.mclaren.nose = (c, hw, gc, top, night) => {      // the eye sockets: dark hollows with the lamp set in them, no grille
  both(sx => {
    c.fillStyle = dark; poly(c, [[sx * 0.30, Y(top - 0.02)], [sx * (hw - 0.03), Y(top - 0.05)], [sx * (hw - 0.06), Y(0.26)], [sx * (hw - 0.20), Y(0.20)], [sx * 0.36, Y(top - 0.12)]]); c.fill();
    c.fillStyle = lamp(night); poly(c, [[sx * 0.40, Y(top - 0.05)], [sx * (hw - 0.08), Y(top - 0.07)], [sx * (hw - 0.10), Y(top - 0.11)], [sx * 0.44, Y(top - 0.09)]]); c.fill();
  });
  c.fillStyle = dark; c.fillRect(-0.34, Y(gc + 0.07), 0.68, 0.04);
};
M.f458.nose = (c, hw, gc, top, night) => {         // lamps swept back over the corners, a wide low mouth flanked by intakes
  both(sx => {
    c.fillStyle = rim; poly(c, [[sx * 0.36, Y(top - 0.02)], [sx * (hw - 0.02), Y(top - 0.06)], [sx * (hw - 0.04), Y(top - 0.14)], [sx * 0.46, Y(top - 0.10)]]); c.fill();
    c.fillStyle = lamp(night); poly(c, [[sx * 0.40, Y(top - 0.04)], [sx * (hw - 0.06), Y(top - 0.07)], [sx * (hw - 0.07), Y(top - 0.11)], [sx * 0.48, Y(top - 0.08)]]); c.fill();
    c.fillStyle = dark; c.beginPath(); c.roundRect(sx > 0 ? hw - 0.30 : -(hw - 0.06), Y(0.34), 0.24, 0.18, 0.05); c.fill();
  });
  c.fillStyle = dark; c.beginPath(); c.roundRect(-0.38, Y(0.30), 0.76, 0.14, 0.06); c.fill();
};
M.lfa.nose = (c, hw, gc, top, night) => {          // slim lamps at the corners over a large trapezoid mouth and two side vents
  both(sx => {
    c.fillStyle = rim; poly(c, [[sx * 0.42, Y(top - 0.03)], [sx * (hw - 0.03), Y(top - 0.05)], [sx * (hw - 0.05), Y(top - 0.12)], [sx * 0.50, Y(top - 0.09)]]); c.fill();
    c.fillStyle = lamp(night); c.fillRect(sx > 0 ? 0.48 : -(hw - 0.07), Y(top - 0.07), hw - 0.55, 0.025);
    c.fillStyle = dark; poly(c, [[sx * 0.52, Y(0.40)], [sx * (hw - 0.05), Y(0.42)], [sx * (hw - 0.08), Y(0.20)], [sx * 0.56, Y(0.20)]]); c.fill();
  });
  c.fillStyle = dark; poly(c, [[-0.30, Y(0.44)], [0.30, Y(0.44)], [0.40, Y(gc + 0.06)], [-0.40, Y(gc + 0.06)]]); c.fill();
};
M.stang.nose = (c, hw, gc, top, night) => {        // the tall trapezoid grille with the horse, and three slashes in each lamp
  const gt = top - 0.14, gb = gc + (top - gc) * 0.42;
  c.fillStyle = dark; poly(c, [[-0.30, Y(gt)], [0.30, Y(gt)], [0.34, Y(gb + 0.06)], [0.26, Y(gb)], [-0.26, Y(gb)], [-0.34, Y(gb + 0.06)]]); c.fill();
  c.fillStyle = '#b8bec6'; c.fillRect(-0.035, Y((gt + gb) / 2 + 0.025), 0.07, 0.05);
  c.fillStyle = dark; c.fillRect(-0.44, Y(gc + 0.14), 0.88, 0.06);
  both(sx => {
    c.fillStyle = rim; poly(c, [[sx * 0.46, Y(top - 0.04)], [sx * (hw - 0.03), Y(top - 0.06)], [sx * (hw - 0.05), Y(top - 0.18)], [sx * 0.50, Y(top - 0.14)]]); c.fill();
    c.strokeStyle = lamp(night); c.lineWidth = 0.018;
    for (let i = 0; i < 3; i++) { const x = sx * (0.55 + i * 0.07); c.beginPath(); c.moveTo(x, Y(top - 0.07)); c.lineTo(x + sx * 0.03, Y(top - 0.15)); c.stroke(); }
  });
};
M.is350c.nose = (c, hw, gc, top, night) => {       // the narrow trapezoid grille with the badge, arrowhead lamps, a separate lower intake
  c.fillStyle = dark; poly(c, [[-0.22, Y(top - 0.08)], [0.22, Y(top - 0.08)], [0.17, Y(top - 0.24)], [-0.17, Y(top - 0.24)]]); c.fill();
  c.strokeStyle = '#c9ced4'; c.lineWidth = 0.014; c.beginPath(); c.ellipse(0, Y(top - 0.16), 0.05, 0.03, 0, 0, 7); c.stroke();
  c.fillStyle = dark; c.beginPath(); c.roundRect(-0.40, Y(0.36), 0.80, 0.14, 0.04); c.fill();
  both(sx => {
    c.fillStyle = rim; poly(c, [[sx * 0.30, Y(top - 0.06)], [sx * (hw - 0.03), Y(top - 0.06)], [sx * (hw - 0.05), Y(top - 0.18)], [sx * 0.42, Y(top - 0.12)]]); c.fill();
    c.fillStyle = lamp(night); poly(c, [[sx * 0.36, Y(top - 0.08)], [sx * (hw - 0.07), Y(top - 0.08)], [sx * (hw - 0.09), Y(top - 0.13)], [sx * 0.44, Y(top - 0.10)]]); c.fill();
  });
};
M.typer.nose = (c, hw, gc, top, night) => {        // a slim upper grille, the big honeycomb mouth below, vents in the corners
  c.fillStyle = dark; c.fillRect(-0.34, Y(top - 0.10), 0.68, 0.05);
  c.fillStyle = dark; poly(c, [[-0.46, Y(0.46)], [0.46, Y(0.46)], [0.40, Y(gc + 0.06)], [-0.40, Y(gc + 0.06)]]); c.fill();
  c.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0.42; y > gc + 0.1; y -= 0.045) for (let x = -0.40; x < 0.40; x += 0.05) c.fillRect(x + (Math.round(y * 22) & 1 ? 0.025 : 0), Y(y), 0.025, 0.018);
  both(sx => {
    c.fillStyle = rim; poly(c, [[sx * 0.36, Y(top - 0.04)], [sx * (hw - 0.03), Y(top - 0.06)], [sx * (hw - 0.06), Y(top - 0.15)], [sx * 0.42, Y(top - 0.10)]]); c.fill();
    c.fillStyle = lamp(night); c.fillRect(sx > 0 ? 0.42 : -(hw - 0.08), Y(top - 0.08), hw - 0.50, 0.025);
    c.fillStyle = dark; poly(c, [[sx * (hw - 0.04), Y(0.42)], [sx * (hw - 0.02), Y(0.22)], [sx * (hw - 0.20), Y(0.20)]]); c.fill();
  });
};
M.r34.nose = (c, hw, gc, top, night) => {          // a wide shallow grille between the lamps, and the intercooler mesh filling the bumper
  c.fillStyle = dark; c.fillRect(-0.36, Y(top - 0.06), 0.72, 0.09);
  c.fillStyle = dark; c.beginPath(); c.roundRect(-0.50, Y(0.48), 1.0, 0.26, 0.03); c.fill();
  c.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0.46; y > 0.24; y -= 0.035) c.fillRect(-0.48, Y(y), 0.96, 0.008);
  both(sx => {
    c.fillStyle = rim; c.beginPath(); c.roundRect(sx > 0 ? 0.40 : -(hw - 0.03), Y(top - 0.03), hw - 0.43, 0.13, 0.03); c.fill();
    c.fillStyle = lamp(night); for (const x of [0.48, hw - 0.12]) { c.beginPath(); c.arc(sx * x, Y(top - 0.095), 0.04, 0, 7); c.fill(); }
  });
};
M.supra.nose = (c, hw, gc, top, night) => {        // one low oval mouth, and the lamps in long teardrops
  c.fillStyle = dark; c.beginPath(); c.roundRect(-0.40, Y(0.36), 0.80, 0.10, 0.05); c.fill();
  c.fillStyle = dark; c.fillRect(-0.20, Y(top - 0.12), 0.40, 0.025);
  both(sx => {
    c.fillStyle = rim; c.beginPath(); c.ellipse(sx * (hw - 0.22), Y(top - 0.08), 0.20, 0.06, sx * -0.12, 0, 7); c.fill();
    c.fillStyle = lamp(night); c.beginPath(); c.ellipse(sx * (hw - 0.20), Y(top - 0.08), 0.12, 0.035, sx * -0.12, 0, 7); c.fill();
  });
};
M.cruiser.nose = (c, hw, gc, top, night) => {      // the full-width chrome-bar grille between square lamps
  c.fillStyle = dark; c.fillRect(-0.48, Y(1.15), 0.96, 0.40);
  c.fillStyle = '#c9ced4'; for (let y = 1.12; y > 0.78; y -= 0.08) c.fillRect(-0.48, Y(y), 0.96, 0.025);
  both(sx => {
    c.fillStyle = rim; c.fillRect(sx > 0 ? 0.50 : -(hw - 0.04), Y(1.16), hw - 0.54, 0.22);
    c.fillStyle = lamp(night); c.fillRect(sx > 0 ? 0.54 : -(hw - 0.08), Y(1.12), hw - 0.62, 0.12);
  });
  c.fillStyle = dark; c.fillRect(-0.60, Y(0.48), 1.20, 0.14);
};
})();
RC_M3.is350c_open = Object.assign({}, RC_M3.is350c, {
  cab: [0.40, 0.66], roof: 1.33, fs: 0.11, open: true, deck0: 1.01, deckR: 0.99, st: null,
  parts: [-1, 1].flatMap(sx => {
    const x = (a, b) => sx < 0 ? [-b, -a] : [a, b];
    return [
      { x: x(0.20, 0.46), y: [0.92, 1.06], z: [2.40, 2.48], col: 'seat', layer: 'over' },   // front seat back
      { x: x(0.27, 0.40), y: [1.09, 1.21], z: [2.39, 2.46], col: 'seat', layer: 'over' },   // its headrest
      { x: x(0.22, 0.44), y: [0.94, 1.02], z: [1.90, 1.97], col: 'seat', layer: 'over' },   // rear seat back
      { x: x(0.28, 0.38), y: [1.04, 1.12], z: [1.89, 1.95], col: 'seat', layer: 'over' }    // and its headrest
    ];
  })
});

/* The traffic, built the same way as the cars you drive: lofted bodies with
   real arches, glass and a tail that bulges, rather than the flat drawing on a
   box they were. None of them is any car in particular; each is the shape of
   its kind. The tails are made from one recipe: where the lamps sit and how
   tall they are, a plate, a dark bumper or step for the heavy ones. */
function rcTrafTail(o) {
  return function (c, S, car, on, braking, fine) {
    const hw = S.hw, [y0, y1] = o.lampY, Y = v => -v;
    for (const sx of [-1, 1]) {
      const iw = o.lampIn != null ? o.lampIn : 0.34;          // how far in from the corner the lamp reaches
      if (o.tall) rcLens(c, rcSide([[hw - iw, Y(y1), 0.02], [hw - 0.015, Y(y1), 0.02], [hw - 0.015, Y(y0), 0.02], [hw - iw, Y(y0), 0.02]], sx), on, braking, fine);
      else rcLens(c, rcSide([[hw - iw, Y(y1 - 0.01), 0.03], [hw - 0.01, Y(y1), 0.04], [hw - 0.005, Y(y0), 0.03], [hw - iw * 0.55, Y(y0 + 0.01), 0.02], [hw - iw, Y((y0 + y1) / 2), 0.02]], sx), on, braking, fine);
      rcGlow(c, sx * (hw - iw / 2), Y((y0 + y1) / 2), 0.45, on || braking);
    }
    if (o.bar) {           // a band of lamp or trim right across
      c.fillStyle = o.bar === 'lamp' ? rcLensTone(on, braking) : 'rgba(30,32,36,.85)';
      c.fillRect(-hw + 0.30, Y(o.lampY[1] - 0.02), hw * 2 - 0.60, 0.035);
    }
    if (o.doors && fine) {   // a van's or a lorry's back doors: the split down the middle and the handles
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.014;
      c.beginPath(); c.moveTo(0, Y(o.doors[1])); c.lineTo(0, Y(o.doors[0])); c.stroke();
      c.strokeRect(-hw + 0.08, Y(o.doors[1]), hw * 2 - 0.16, o.doors[1] - o.doors[0]);
      c.fillStyle = 'rgba(200,204,210,.8)';
      for (const sx of [-1, 1]) c.fillRect(sx * 0.10 - 0.02, Y((o.doors[0] + o.doors[1]) / 2), 0.04, 0.14);
    }
    if (o.window) {          // the back window of a bus
      c.fillStyle = on ? '#0a0e14' : '#22303c';
      rcPath(c, rcSym([[hw - 0.12, Y(o.window[1]), 0.05], [hw - 0.12, Y(o.window[0]), 0.05], [0.2, Y(o.window[0]), 0]])); c.fill();
    }
    if (o.step) {            // the under-run bar on a lorry
      c.fillStyle = '#1a1c20'; c.fillRect(-hw + 0.06, Y(o.step[1]), hw * 2 - 0.12, o.step[1] - o.step[0]);
      if (fine) { c.fillStyle = 'rgba(230,60,40,.8)'; for (let i = -3; i <= 3; i++) c.fillRect(i * 0.26 - 0.06, Y(o.step[1] - 0.01), 0.12, 0.03); }
    }
    if (o.bumper) { c.fillStyle = 'rgba(24,26,30,.55)'; c.fillRect(-hw, Y(o.bumper[1]), hw * 2, o.bumper[1] - o.bumper[0]); }
    if (fine) rcPlateAt(c, Y(o.plate), 0.36);
    for (const [x, y] of o.pipes || []) rcPipe(c, x, -y, 0.04, 0.035);
    if (o.extra) o.extra(c, S, on, braking, fine);
  };
}
Object.assign(RC_M3, {
  t_sedan: { box: 0.45, lampY: [0.80, 0.95], len: 4.86, w: 0.91, gc: 0.15, rax: 1.02, fax: 3.82, tr: 0.33, tw: 0.22,
    beltR: 0.98, beltF: 0.90, deckR: 1.01, deck0: 1.04, deck1: 0.94, noseH: 0.74,
    cab: [0.25, 0.66], roof: 1.46, rs: 0.13, fs: 0.16, roofW: 0.66, crown: 0.06,
    crease: 0.03, tumble: 0.06, hip: 0.03, fender: 0.02, tailIn: 0.06, tailLen: 0.10, noseIn: 0.15, noseLen: 0.20,
    parts: [], pipes: [[-0.55, 0.24]], flatPipes: true,
    tail: rcTrafTail({ lampY: [0.80, 0.95], bar: 'trim', plate: 0.66, pipes: [[-0.55, 0.24]] }) },
  t_hatch: { box: 0.5, lampY: [0.86, 1.04], len: 4.28, w: 0.89, gc: 0.14, rax: 0.82, fax: 3.42, tr: 0.32, tw: 0.22,
    beltR: 0.98, beltF: 0.90, deckR: 1.06, deck0: 1.10, deck1: 0.94, noseH: 0.76,
    cab: [0.04, 0.66], roof: 1.48, rs: 0.07, fs: 0.17, roofW: 0.68, crown: 0.05,
    crease: 0.03, tumble: 0.06, hip: 0.03, fender: 0.02, tailIn: 0.05, tailLen: 0.08, noseIn: 0.15, noseLen: 0.20,
    glassDeck: [0.02, 0.07], parts: [], pipes: [[0.50, 0.24]], flatPipes: true,
    tail: rcTrafTail({ lampY: [0.86, 1.04], lampIn: 0.28, plate: 0.62, pipes: [[0.50, 0.24]] }) },
  t_suv: { box: 0.7, lampY: [0.98, 1.16], len: 4.72, w: 0.95, gc: 0.21, rax: 0.98, fax: 3.74, tr: 0.37, tw: 0.26,
    beltR: 1.13, beltF: 1.05, deckR: 1.19, deck0: 1.21, deck1: 1.10, noseH: 0.95,
    cab: [0.04, 0.70], roof: 1.72, rs: 0.07, fs: 0.16, roofW: 0.78, crown: 0.03,
    crease: 0.02, tumble: 0.04, hip: 0.03, fender: 0.03, tailIn: 0.04, tailLen: 0.06, noseIn: 0.10, noseLen: 0.14,
    glassDeck: [0.02, 0.06], pipes: [[-0.56, 0.30]], flatPipes: true,
    parts: [{ x: [-0.66, -0.62], y: [1.72, 1.77], z: [0.7, 3.0], col: 'dark' }, { x: [0.62, 0.66], y: [1.72, 1.77], z: [0.7, 3.0], col: 'dark' }],
    tail: rcTrafTail({ lampY: [0.98, 1.16], lampIn: 0.30, plate: 0.74, bumper: [0.24, 0.44], pipes: [[-0.56, 0.30]] }) },
  t_van: { box: 1, lampY: [0.55, 1.05], len: 5.93, w: 1.00, gc: 0.20, rax: 1.30, fax: 4.95, tr: 0.36, tw: 0.24,
    beltR: 1.15, beltF: 1.12, deckR: 1.20, deck0: 1.20, deck1: 1.16, noseH: 1.02, noseCurve: 2.2,
    cab: [0.01, 0.78], roof: 2.58, rs: 0.02, fs: 0.13, roofW: 0.93, crown: 0.01,
    crease: 0.01, tumble: 0.02, hip: 0.01, fender: 0.02, tailIn: 0.01, tailLen: 0.03, noseIn: 0.10, noseLen: 0.14,
    glassOff: [0, 0.62], tailBulge: 0.04, tailLean: 0.02, pipes: [], flatPipes: true, parts: [],
    tail: rcTrafTail({ lampY: [0.55, 1.05], tall: true, lampIn: 0.12, plate: 0.42, doors: [0.30, 2.45], bumper: [0.22, 0.40] }) },
  t_pickup: { box: 0.85, lampY: [0.82, 1.20], len: 5.70, w: 0.99, gc: 0.24, rax: 1.18, fax: 4.65, tr: 0.40, tw: 0.27,
    beltR: 1.24, beltF: 1.16, deckR: 1.26, deck0: 1.28, deck1: 1.20, noseH: 1.08, noseCurve: 2,
    cab: [0.40, 0.74], roof: 1.92, rs: 0.03, fs: 0.15, roofW: 0.84, crown: 0.02,
    crease: 0.01, tumble: 0.03, hip: 0.02, fender: 0.03, tailIn: 0.01, tailLen: 0.03, noseIn: 0.07, noseLen: 0.12,
    bed: [0.0, 0.39], tailBulge: 0.03, tailLean: 0.02, pipes: [[0.62, 0.32]], flatPipes: true, parts: [],
    tail: rcTrafTail({ lampY: [0.82, 1.20], tall: true, lampIn: 0.10, plate: 0.52, bumper: [0.28, 0.48], pipes: [[0.62, 0.32]],
      extra(c, S, on, braking, fine) { if (fine) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.014; c.strokeRect(-S.hw + 0.16, -1.20, S.hw * 2 - 0.32, 0.56); } } }) },
  // a box lorry: a flat-fronted cab, the box behind it taller than the cab
  t_box: { box: 1, lampY: [0.55, 0.80], len: 8.20, w: 1.24, gc: 0.42, rax: 1.80, fax: 6.80, tr: 0.50, tw: 0.32,
    beltR: 1.30, beltF: 1.30, deckR: 2.65, deck0: 2.65, deck1: 2.65, noseH: 1.55, noseCurve: 3,
    cab: [0.005, 0.73], roof: 3.55, rs: 0.01, fs: 0.012, roofW: 1.20, crown: 0.0,
    crease: 0.0, tumble: 0.0, hip: 0.0, fender: 0.0, tailIn: 0, tailLen: 0.01, noseIn: 0.05, noseLen: 0.06, tailRoll: 0.004,
    glassOff: [0, 0.74], tailBulge: 0.0, tailLean: 0.0, noBumper: true, pipes: [], flatPipes: true, parts: [], rim: '#7d848c',
    axles: [], noMirrors: false,
    tail: rcTrafTail({ lampY: [0.55, 0.80], tall: true, lampIn: 0.22, plate: 0.80, doors: [0.95, 3.45], step: [0.42, 0.56] }) },
  // an articulated lorry: tractor at the front, a long trailer, two axles under its tail
  t_semi: { box: 1, lampY: [0.70, 0.92], len: 16.4, w: 1.27, gc: 0.62, rax: 1.30, fax: 15.2, tr: 0.52, tw: 0.36,
    beltR: 1.30, beltF: 1.40, deckR: 3.15, deck0: 3.15, deck1: 3.15, noseH: 1.70, noseCurve: 3.5,
    cab: [0.003, 0.80], roof: 4.00, rs: 0.006, fs: 0.006, roofW: 1.24, crown: 0.0,
    crease: 0.0, tumble: 0.0, hip: 0.0, fender: 0.0, tailIn: 0, tailLen: 0.005, noseIn: 0.04, noseLen: 0.03, tailRoll: 0.002,
    glassOff: [0, 0.81], tailBulge: 0.0, tailLean: 0.0, noBumper: true, pipes: [], flatPipes: true, rim: '#8a9198',
    axles: [2.65, 11.4, 12.7],
    parts: [{ x: [-1.20, 1.20], y: [0.35, 0.62], z: [12.6, 14.2], col: 'dark' }],
    tail: rcTrafTail({ lampY: [0.70, 0.92], tall: true, lampIn: 0.24, plate: 0.90, doors: [1.15, 3.92], step: [0.48, 0.66] }) },
  t_bus: { box: 1, lampY: [0.55, 1.15], len: 12.0, w: 1.27, gc: 0.30, rax: 2.90, fax: 9.60, tr: 0.50, tw: 0.30,
    beltR: 1.30, beltF: 1.30, deckR: 1.32, deck0: 1.32, deck1: 1.30, noseH: 1.20, noseCurve: 4,
    cab: [0.004, 0.99], roof: 3.15, rs: 0.006, fs: 0.02, roofW: 1.22, crown: 0.01,
    crease: 0.0, tumble: 0.01, hip: 0.0, fender: 0.0, tailIn: 0.01, tailLen: 0.01, noseIn: 0.02, noseLen: 0.02, tailRoll: 0.003,
    tailBulge: 0.0, tailLean: 0.0, noBumper: true, pipes: [], flatPipes: true, rim: '#9aa1a8', parts: [],
    tail: rcTrafTail({ lampY: [0.55, 1.15], tall: true, lampIn: 0.16, plate: 0.60, window: [2.05, 2.90], bar: 'trim', bumper: [0.30, 0.55] }) },
  t_police: null
});
RC_M3.t_police = Object.assign({}, RC_M3.t_sedan, {
  roofCol: '#e9ecef',
  parts: [{ x: [-0.56, 0.56], y: [1.46, 1.56], z: [2.15, 2.45], col: 'dark', layer: 'over' }],
  tail: rcTrafTail({ lampY: [0.80, 0.95], bar: 'trim', plate: 0.66,
    extra(c, S, on, braking, fine) {
      if (!fine) return;
      c.fillStyle = 'rgba(20,22,26,.8)'; c.font = '700 0.085px sans-serif'; c.textAlign = 'center'; c.fillText('POLICE', 0, -0.74);
    } })
});
/* A motorbike and its rider, from the same sort of boxes and drums as the
   cars and lit the same way: two wheels, a tank and seat, a tail with its
   lamp, a can on the right, and the rider tucked over the tank in a helmet. */
function rcBike3(c, t, V, P) {
  const night = rcIsNight(P), cam = V.cam, faces = [];
  const paint = rcDusk(t.paint, P), rider = rcDusk(t.rider, P, 0.3);
  const face = (pts, col, n) => {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, cz = pts.reduce((a, p) => a + p[2], 0) / pts.length;
    if (n && n[0] * (cam[0] - cx) + n[1] * (cam[1] - cy) + n[2] * (cam[2] - cz) <= 0) return;
    faces.push({ pts, col, n, d: Math.hypot(cam[0] - cx, cam[1] - cy, cam[2] - cz) });
  };
  const box = (x0, x1, y0, y1, z0, z1, col, lean) => {
    const L = lean || 0, v = (x, y, z) => [x, y, z + (y - y0) * L];
    face([v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)], col, [0, 1, 0]);
    face([v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0)], col, [0, 0, -1]);
    face([v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)], col, [0, 0, 1]);
    face([v(x1, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x1, y1, z0)], col, [1, 0, 0]);
    face([v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)], col, [-1, 0, 0]);
  };
  const wheel = (zc, r) => {
    const ring = [];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ring.push([zc + Math.cos(a) * r, r + Math.sin(a) * r]); }
    for (let i = 0; i < 12; i++) {
      const p = ring[i], q = ring[(i + 1) % 12], a = (i + 0.5) / 12 * Math.PI * 2;
      face([[-0.07, p[1], p[0]], [0.07, p[1], p[0]], [0.07, q[1], q[0]], [-0.07, q[1], q[0]]], '#121418', [0, Math.sin(a), Math.cos(a)]);
    }
    for (const sx of [-1, 1]) face(ring.map(p => [sx * 0.07, p[1], p[0]]), '#1b1e23', [sx, 0, 0]);
  };
  wheel(0.36, 0.31); wheel(1.78, 0.31);
  box(-0.06, 0.06, 0.30, 0.62, 0.30, 0.60, '#2a2d33');            // swing arm
  box(-0.17, 0.17, 0.42, 0.80, 0.55, 1.55, paint);                // engine and fairing
  box(-0.20, 0.20, 0.80, 0.98, 1.05, 1.55, paint);                // tank
  box(-0.13, 0.13, 0.78, 0.94, 0.12, 0.75, paint);                // tail
  box(-0.10, 0.10, 0.80, 0.90, 0.10, 0.12, t.brake > 0 ? '#ff3a2c' : night ? '#d63a2e' : '#8a2b26');   // the lamp
  box(0.15, 0.25, 0.44, 0.58, 0.18, 0.62, '#b9bfc6');             // the can
  box(-0.21, 0.21, 0.82, 1.05, 1.50, 1.62, paint, 0.6);           // screen and nose
  box(-0.34, 0.34, 1.02, 1.06, 1.48, 1.52, '#2a2d33');            // bars
  box(-0.18, 0.18, 0.92, 1.16, 0.62, 0.98, rider);                // hips
  box(-0.20, 0.20, 1.12, 1.42, 0.86, 1.08, rider, 1.0);           // back, leaning over the tank
  for (const sx of [-1, 1]) {
    box(sx < 0 ? -0.27 : 0.17, sx < 0 ? -0.17 : 0.27, 0.55, 0.95, 0.70, 1.00, rider);   // legs
    box(sx < 0 ? -0.33 : 0.21, sx < 0 ? -0.21 : 0.33, 1.05, 1.32, 1.12, 1.30, rider, 0.9); // arms
  }
  // shadow first, then the parts furthest first, each lit by its normal
  c.save();
  c.beginPath();
  for (const [x, z] of [[-0.35, -0.1], [0.35, -0.1], [0.35, 2.2], [-0.35, 2.2]]) { const q = V.pt(x, 0, z); c.lineTo(q.x, q.y); }
  c.closePath(); c.fillStyle = 'rgba(0,0,0,' + (night ? 0.22 : 0.16) + ')'; c.fill();
  c.lineJoin = 'round'; c.lineWidth = 0.8;
  for (const f of faces.sort((a, b) => b.d - a.d)) {
    c.beginPath();
    for (const p of f.pts) { const q = V.pt(p[0], p[1], p[2]); c.lineTo(q.x, q.y); }
    c.closePath();
    const dif = f.n ? Math.max(0, f.n[0] * RC_L3[0] + f.n[1] * RC_L3[1] + f.n[2] * RC_L3[2]) : 0.6;
    const col = rcMix(f.col, 0, 1 - (0.58 + 0.42 * dif));
    c.fillStyle = col; c.strokeStyle = col; c.fill(); c.stroke();
  }
  // the helmet, last, on top of the rider
  const hq = V.pt(0, 1.50, 1.18);
  const hr = Math.max(1, hq.s * 0.16);
  const hg = c.createRadialGradient(hq.x - hr * 0.35, hq.y - hr * 0.4, hr * 0.1, hq.x, hq.y, hr);
  hg.addColorStop(0, rcMix(t.paint, 255, 0.45)); hg.addColorStop(1, rcMix(t.paint, 0, 0.35));
  c.fillStyle = hg; c.beginPath(); c.arc(hq.x, hq.y, hr, 0, 7); c.fill();
  if (t.brake > 0 || night) {                  // the lamp's glow
    const q = V.pt(0, 0.85, 0.08);
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.s * 0.5);
    g.addColorStop(0, 'rgba(255,60,46,' + (t.brake > 0 ? 0.45 : 0.25) + ')'); g.addColorStop(1, 'rgba(255,60,46,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, q.s * 0.5, 0, 7); c.fill();
  }
  c.restore();
}
// the traffic shapes, by the name the traffic code uses, and how far away a 3D body is still worth drawing
const RC_TRAF3 = { sedan: 't_sedan', hatch: 't_hatch', suv: 't_suv', van: 't_van', pickup: 't_pickup', truck: 't_box', semi: 't_semi', bus: 't_bus', police: 't_police' };
// the body numbers are the cars' own; keep the collision sizes in step with them
for (const id in RC_M3) {
  const m = RC_M3[id];
  if (RC_HERO[id]) { RC_HERO[id].pipes = m.pipes; RC_HERO[id].len = m.len; }
}

/* The thumbnails: the same body from three quarters behind, fitted to the
   button. Two passes, one to measure and one to draw. */
function rcThumb(cv, car) {
  const d = Math.min(devicePixelRatio || 1, 2);
  cv.width = 76 * d; cv.height = 42 * d;
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, 76, 42);
  const m = RC_M3[car.id];
  if (!m) return;
  const yv = 0.70, D = 8.5, camY = 2.3, cs = Math.cos(yv), sn = Math.sin(yv), mid = m.len * 0.45;
  const raw = (x, y, z) => {
    const zc = z - mid, xr = x * cs - zc * sn, zr = x * sn + zc * cs + D;
    return [xr / zr, (camY - y) / zr, 1 / zr];
  };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y, z] of [[-m.w - 0.1, 0, 0], [m.w + 0.1, 0, 0], [-m.w - 0.1, 0, m.len], [m.w + 0.1, 0, m.len],
    [-m.w, m.roof, m.len * 0.5], [m.w, m.roof, m.len * 0.5], [0, m.roof + 0.1, m.len * 0.4]]) {
    const r = raw(x, y, z); x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[1]);
  }
  const sc = Math.min(70 / (x1 - x0), 37 / (y1 - y0)), ox = 38 - (x0 + x1) / 2 * sc, oy = 21 - (y0 + y1) / 2 * sc;
  const V = { pt: (x, y, z) => { const r = raw(x, y, z); return { x: ox + r[0] * sc, y: oy + r[1] * sc, s: sc * r[2] }; },
    cam: [-D * sn, camY, -D * cs + mid], still: true };   // still: active wings shown at rest
  rcCar3(c, car, V, rcPalette(), false, 0);
}

function rcHud(c, w, h, P) {
  /* The binnacle keeps its own colours rather than the page's. It is a dark
     panel over the road, so the page's text colour turned it into black on
     black the moment the theme went light. Everything is scaled from the
     canvas width: at fixed sizes the speed covered a third of a phone. */
  const fg = '#f3f5f8', muted = 'rgba(243,245,248,.72)', num = '#7ad48f', bad = '#ff5b4a';
  const k = rcClamp(Math.min(w / 640, h / 380), 0.8, 1.9);
  const car = RC.car;
  const rpm = rcClamp(RC.erpm != null ? RC.erpm : rcRpmOf(RC.v, rcRatio(car, RC.gear)), car.idle || 850, car.redline);
  const turbo = !!car.turbo;
  const pad = Math.round(11 * k), bw = Math.round(190 * k), bh = Math.round((turbo ? 66 : 54) * k);
  // in full screen on a phone the pedals sit over the bottom of the road, so the binnacle rides above them
  const lift = rcFullOn && rcTouchUI ? (document.getElementById('rcTouch').offsetHeight || 0) + 8 : 0;
  const bx = pad, by = h - pad - bh - lift;

  c.fillStyle = 'rgba(0,0,0,.6)';
  c.fillRect(bx, by, bw, bh);
  c.fillStyle = fg;
  c.font = '600 ' + (26 * k).toFixed(1) + 'px ' + DISPLAY;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const kph = String(Math.round(RC.v * 3.6));
  c.fillText(kph, bx + 9 * k, by + 31 * k);
  const kphW = c.measureText(kph).width;
  c.font = Math.max(11, 10 * k).toFixed(1) + 'px ' + MONO; c.fillStyle = muted;
  c.fillText('km/h', bx + 14 * k + kphW, by + 31 * k);

  // gear and gearbox
  c.font = '600 ' + (17 * k).toFixed(1) + 'px ' + DISPLAY; c.fillStyle = fg;
  c.textAlign = 'right';
  c.fillText(RC.shiftFor > 0 ? '-' : String(RC.gear + 1), bx + bw - 9 * k, by + 24 * k);
  c.font = Math.max(11, 9 * k).toFixed(1) + 'px ' + MONO; c.fillStyle = muted;
  c.fillText(RC.mode === 'auto' ? 'AUTO' : 'MANUAL', bx + bw - 9 * k, by + 38 * k);

  // the rev counter, with the last tenth in red
  const rx = bx + 9 * k, ry = by + bh - (turbo ? 25 : 13) * k, rw = bw - 58 * k, rh = Math.max(3, 5 * k);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(rx, ry, rw, rh);
  const frac = (rpm - 900) / (car.redline - 900);
  c.fillStyle = frac > 0.88 ? bad : num;
  c.fillRect(rx, ry, rw * rcClamp(frac, 0, 1), rh);
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.fillRect(rx + rw * 0.88, ry - 1, 1, rh + 2);

  /* Boost, under the revs, on the cars that have a turbo. Two readings in one
     bar: the pressure in the manifold, which is what you are driving on, and
     behind it the speed the turbo is still doing, which is what says whether
     the next squeeze of the throttle answers at once or has to wait. */
  if (turbo) {
    const yb = ry + rh + 5 * k, hb = Math.max(3, 4 * k);
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(rx, yb, rw, hb);
    c.fillStyle = 'rgba(255,190,90,.35)';
    c.fillRect(rx, yb, rw * rcClamp(RC.spin, 0, 1), hb);
    c.fillStyle = '#ffb03a';
    c.fillRect(rx, yb, rw * rcClamp(RC.boost / (car.bmax || 1), 0, 1), hb);
    c.font = Math.max(11, 8 * k).toFixed(1) + 'px ' + MONO; c.fillStyle = muted;
    c.textAlign = 'left'; c.fillText('BOOST', rx + rw + 6 * k, yb + hb);
  }

  // tucked in behind something, where the air is doing some of the work
  /* The tyres, opposite the draft: blue while they are still cold, green in
     their window, amber as they get hot and red once they are past it and
     sliding. */
  if (RC.state === 'run' && RC.tyreT != null) {
    const T = RC.tyreT;
    c.font = Math.max(11, 9 * k).toFixed(1) + 'px ' + MONO;
    c.textAlign = 'right';
    c.fillStyle = T < 40 ? '#7fb3ff' : T <= 95 ? num : T <= 115 ? '#ffb03a' : bad;
    c.fillText('TYRES ' + Math.round(T) + '\u00b0C', bx + bw - 9 * k, by - 5 * k);
    c.textAlign = 'left';
  }

  if (RC.draft > 0.04) {
    c.font = Math.max(11, 9 * k).toFixed(1) + 'px ' + MONO;
    c.textAlign = 'left'; c.fillStyle = 'rgba(122,212,143,' + Math.min(1, RC.draft * 4).toFixed(2) + ')';
    c.fillText('DRAFT', bx + 9 * k, by - 5 * k);
  }

  /* Distance and score, top right, on their own panel for the same reason as
     the speed: it sits over the sky, which is nearly white in the daytime. */
  c.textAlign = 'right';
  const sub = ['best run ' + rcKm(rcBest), 'score ' + rcNum(RC.score), 'best score ' + rcNum(rcBestScore),
    'bank ' + rcNum(rcBank) + ' pts'];
  const lh = Math.max(13, 12 * k);
  if (RC.hits) sub.push(RC.hits + ' cone' + (RC.hits > 1 ? 's' : ''));
  c.font = '600 ' + (15 * k).toFixed(1) + 'px ' + DISPLAY;
  let dw = c.measureText(rcKm(RC.z)).width;
  c.font = Math.max(11, 9.5 * k).toFixed(1) + 'px ' + MONO;
  for (const l of sub) dw = Math.max(dw, c.measureText(l).width);
  c.fillStyle = 'rgba(0,0,0,.6)';
  c.fillRect(w - pad - dw - 10 * k, pad - 4 * k, dw + 14 * k, 18 * k + sub.length * lh + 4);
  c.font = '600 ' + (15 * k).toFixed(1) + 'px ' + DISPLAY; c.fillStyle = fg;
  c.fillText(rcKm(RC.z), w - pad - 3 * k, pad + 12 * k);
  c.font = Math.max(11, 9.5 * k).toFixed(1) + 'px ' + MONO; c.fillStyle = muted;
  sub.forEach((l, i) => {
    c.fillStyle = i === 1 && RC.score > 0 ? '#ffd27a' : muted;
    c.fillText(l, w - pad - 3 * k, pad + 25 * k + i * lh);
  });

  /* The multiplier, which is the thing you are actually playing for: it sits
     under the score, big, and it is visibly draining whenever you are not
     passing anything. */
  if (RC.mult > 1.05 && RC.state === 'run') {
    const my = pad + 30 * k + sub.length * lh;
    const hot = Math.min(1, (RC.mult - 1) / 24);
    c.textAlign = 'right';
    c.font = '600 ' + ((17 + hot * 9) * k).toFixed(1) + 'px ' + DISPLAY;
    c.fillStyle = 'rgb(255,' + Math.round(210 - hot * 90) + ',' + Math.round(120 - hot * 90) + ')';
    c.fillText('x' + RC.mult.toFixed(1), w - pad - 3 * k, my + 14 * k);
    const bwid = 46 * k, bxx = w - pad - 3 * k - bwid;
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(bxx, my + 19 * k, bwid, Math.max(2, 3 * k));
    c.fillStyle = 'rgba(255,190,90,.85)';
    c.fillRect(bxx, my + 19 * k, bwid * rcClamp((RC.mult - 1) / 24, 0, 1), Math.max(2, 3 * k));
  }

  /* The chase, across the top: how far back they are, and the four seconds of
     clear road that ends it. Nothing at all when there is nobody there. */
  if (RC.cop && RC.state === 'run') {
    const back = RC.cop.z < RC.z;
    const gap = Math.round(Math.abs(RC.cop.z - RC.z));
    const beat = Math.floor(RC.t * 5.5) % 2;
    const pw = Math.round(136 * k), px = Math.round((w - pw) / 2), py = pad;
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(px, py, pw, Math.round(30 * k));
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = '600 ' + (12 * k).toFixed(1) + 'px ' + DISPLAY;
    c.fillStyle = beat ? '#ff6b6b' : '#6ba8ff';
    c.fillText('POLICE', px + pw / 2, py + 13 * k);
    c.font = Math.max(11, 9.5 * k).toFixed(1) + 'px ' + MONO; c.fillStyle = muted;
    c.fillText(rcHeliOn() ? 'air support on you'
      : gap > RC_COP_GONE ? 'losing them' : gap + (back ? ' m back' : ' m ahead'), px + pw / 2, py + 25 * k);
    if (RC.awayFor > 0) {
      c.fillStyle = 'rgba(122,212,143,.9)';
      c.fillRect(px, py + Math.round(28 * k), pw * rcClamp(RC.awayFor / 4, 0, 1), Math.max(2, 2 * k));
    } else if (RC.nearFor > 0) {
      c.fillStyle = 'rgba(255,91,74,.9)';
      c.fillRect(px, py + Math.round(28 * k), pw * rcClamp(RC.nearFor / 5, 0, 1), Math.max(2, 2 * k));
    }
  } else if (RC.heat > 0.55 && RC.state === 'run') {
    // before they turn up: the speed you are doing has been noticed
    c.textAlign = 'center'; c.font = Math.max(11, 9 * k).toFixed(1) + 'px ' + MONO;
    c.fillStyle = 'rgba(255,190,90,' + Math.min(0.85, (RC.heat - 0.55) * 1.6).toFixed(2) + ')';
    c.fillText('SPEEDING', w / 2, pad + 11 * k);
  }

  if (RC.state === 'ready') rcCard(c, w, h, [
    car.name, car.tag,
    Math.round(car.kw * 1.341) + ' hp, ' + car.mass + ' kg, ' + car.ng + ' gears',
    rcHandling(car),
    rcTuneLine(car),
    rcTouchUI ? 'tap drive, then drag to steer' : 'enter to pull out'
  ].filter((l, i) => i !== 4 || l), k);
  if (RC.state === 'pause') rcCard(c, w, h, ['paused', '', 'P to carry on'], k);
  if (RC.state === 'crash') rcCard(c, w, h, [
    rcKm(RC.z), RC.msg,
    'top speed ' + Math.round(RC.top * 3.6) + ' km/h, ' + RC.hits + ' cones',
    'best score ' + rcNum(rcBestScore) + ', bank ' + rcNum(rcBank),
    rcTouchUI ? 'tap drive to go again' : 'R to go again, C for another car'
  ], k);
}

// what the numbers mean for the driver, in the words a driver would use
function rcHandling(car) {
  const kg = Math.round(car.aero * Math.pow(250 / 3.6, 2) / RC_G);
  return car.mu.toFixed(2) + 'g of grip, '
    + (kg > 8 ? kg + ' kg of downforce at 250'
      : kg < -4 ? 'and it goes light at speed'
      : 'no downforce to speak of');
}

/* One title, any number of lines under it, the last one in green because it is
   the one telling you what to press. */
function rcCard(c, w, h, lines, k) {
  const n = lines.length;
  const top = h * 0.5 - (n * 0.055 + 0.06) * h / 2;
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.fillRect(0, top, w, (n * 0.055 + 0.06) * h);
  c.textAlign = 'center';
  c.fillStyle = '#fff'; c.font = '600 ' + (22 * k).toFixed(1) + 'px ' + DISPLAY;
  c.fillText(lines[0], w / 2, top + h * 0.075);
  c.font = (11 * k).toFixed(1) + 'px ' + MONO;
  for (let i = 1; i < n; i++) {
    c.fillStyle = i === n - 1 ? '#7ad48f' : 'rgba(255,255,255,.74)';
    c.fillText(lines[i], w / 2, top + h * (0.075 + i * 0.055));
  }
}

/* ---- the highway: controls and wiring ---- */
const rcTouchUI = matchMedia('(pointer: coarse)').matches;
let rcDragSteer = 0;

// the drive is at night when the page is, which is the one place the theme
// reaches into the game
function rcNight() {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}

const RC_HELD = {
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right'
};
/* Shift changes up and Control changes down, the way most driving games have
   them, with E and Q kept for anyone who learned it the other way. A bare
   modifier keydown is the shift; anything with a modifier held is the
   browser's shortcut and is left alone. */
const RC_UPSHIFT = { e: 1, x: 1, ']': 1, '+': 1, '=': 1, Shift: 1 };
const RC_DOWNSHIFT = { q: 1, z: 1, '[': 1, '-': 1, _: 1, Control: 1 };

/* ---- the ghost and the mirror ----
   A ghost is your best run driven again beside you, and the mirror is the road
   behind. rcStep calls rcGhostStep every step while the game runs, and rcDraw
   calls rcGhostDraw just before your own car and rcMirrorDraw after the HUD.

   RC_VIEW is the one place either can be switched off. Recording carries on
   with the ghost hidden, so a best run is never lost for having looked away.
   rcViewSet is what a button calls, and the choice is kept the way the other
   settings are. */
const RC_VIEW = { ghost: true, mirror: true };
try {
  RC_VIEW.ghost = localStorage.getItem('raceGhostOn') !== '0';
  RC_VIEW.mirror = localStorage.getItem('raceMirrorOn') !== '0';
} catch {}
function rcViewSet(what, on) {
  if (what !== 'ghost' && what !== 'mirror') return;
  RC_VIEW[what] = !!on;
  try { localStorage.setItem(what === 'ghost' ? 'raceGhostOn' : 'raceMirrorOn', on ? '1' : '0'); } catch {}
}

/* A trace is {car, z, p}: the car's id, how far the run got, and a flat list
   of four numbers a sample (time, along, across, heading). One sample every
   0.12 s is about 1.5 m at motorway speed, and the drawing interpolates
   between them. A very long run halves its own density rather than growing
   without limit, so the largest a stored ghost gets is about 90 kB. It is
   kept per difficulty, beside the best distance, under raceGhost_<level>. */
const RC_GHOST_EVERY = 0.12, RC_GHOST_MAX = 3600;
const rcGhostBank = {};            // level -> a trace, or null; read from storage once

// whatever came out of storage is only believed once it has the right shape
function rcGhostValid(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.p) || typeof g.car !== 'string') return null;
  const p = g.p, n = p.length;
  if (n < 16 || n % 4 || n > RC_GHOST_MAX * 8 || !RC_M3[g.car]) return null;
  for (let i = 0; i < n; i++) if (typeof p[i] !== 'number' || !isFinite(p[i])) return null;
  for (let i = 4; i < n; i += 4) if (p[i] < p[i - 4]) return null;
  return { car: g.car, z: p[n - 3], p };
}
function rcGhostLoad(level) {
  if (!(level in rcGhostBank)) {
    let g = null;
    try { g = rcGhostValid(JSON.parse(localStorage.getItem('raceGhost_' + level))); } catch {}
    rcGhostBank[level] = g;
  }
  return rcGhostBank[level];
}

const rcRec = { prev: 'ready', on: false, p: [], every: RC_GHOST_EVERY, last: 0, lastT: 0, level: 'busy', car: '', ghost: null };

function rcGhostPush() {
  const R = rcRec, v = [RC.t, RC.z, RC.x, RC.yaw];
  if (!v.every(isFinite)) return;
  R.p.push(+v[0].toFixed(2), +v[1].toFixed(1), +v[2].toFixed(2), +v[3].toFixed(3));
  R.last = RC.t;
  if (R.p.length >= RC_GHOST_MAX * 4) {
    const q = [];
    for (let i = 0; i < R.p.length; i += 8) q.push(R.p[i], R.p[i + 1], R.p[i + 2], R.p[i + 3]);
    R.p = q; R.every *= 2;
  }
}

function rcGhostBegin() {
  const R = rcRec;
  R.on = true; R.p = []; R.every = RC_GHOST_EVERY; R.last = -9;
  R.level = RC.level; R.car = RC.car.id;
  R.ghost = rcGhostLoad(R.level);          // the one in the bank when you pulled out is the one you race
}

/* The run ended in a crash. rcCrash has already moved the best distance, so a
   run that equals it is the new best; it also has to beat the ghost it was
   racing, in case the best was set before ghosts existed. */
function rcGhostEnd() {
  const R = rcRec;
  R.on = false;
  rcGhostPush();
  if (RC.z < rcBest - 0.01 || RC.z < 100 || R.p.length < 16 || (R.ghost && RC.z <= R.ghost.z)) return;
  const g = { car: R.car, z: R.p[R.p.length - 3], p: R.p };
  rcGhostBank[R.level] = g;
  try { localStorage.setItem('raceGhost_' + R.level, JSON.stringify({ car: g.car, z: g.z, p: g.p })); } catch {}
}

function rcGhostStep(dt) {
  const R = rcRec, st = RC.state;
  if (st === 'run') {
    // a new run: coming from anything but a run, or the clock having gone back
    if (R.prev !== 'run' || RC.t < R.lastT) rcGhostBegin();
    R.lastT = RC.t;
    if (R.on && RC.t - R.last >= R.every) rcGhostPush();
  } else if (st === 'crash') {
    if (R.on) rcGhostEnd();
  } else R.on = false;                     // reset or abandoned: nothing worth keeping
  R.prev = st;
}

/* Where the ghost is at this moment of the run: the trace read at the run's
   own clock, so it is the same stretch of road at the same second that you
   drove it. After its last sample it stays where it ended for a moment, then
   goes. The same object is reused every frame. */
const rcGhostNow = { z: 0, x: 0, yaw: 0, fade: 1, car: '' };
function rcGhostPose() {
  const R = rcRec, g = R.ghost, t = RC.t;
  if (!RC_VIEW.ghost || !g || RC.state === 'ready') return null;
  const p = g.p, n = p.length / 4, end = p[p.length - 4], o = rcGhostNow;
  if (t > end + 1.5) return null;
  let lo = 0, hi = n - 1;
  while (lo < hi - 1) { const m = (lo + hi) >> 1; if (p[m * 4] <= t) lo = m; else hi = m; }
  const a = lo * 4, b = Math.min(n - 1, lo + 1) * 4;
  const u = t >= end ? 1 : t <= p[0] ? 0 : rcClamp((t - p[a]) / (p[b] - p[a] || 1), 0, 1);
  o.z = rcLerp(p[a + 1], p[b + 1], u); o.x = rcLerp(p[a + 2], p[b + 2], u); o.yaw = rcLerp(p[a + 3], p[b + 3], u);
  o.fade = t > end ? 1 - (t - end) / 1.5 : 1;
  o.car = g.car;
  return o;
}

/* The body is the real one, rcCar3, seen through the same projection as any
   car on the road. It is painted onto a small canvas of its own first, tinted
   as a whole and then laid on the road at one translucence: setting the alpha
   on the road itself lets every panel show through the one behind it and
   turns the car into wire. No flame, no lamps, no light thrown on the road. */
let rcGhostCv = null, rcGhostCx = null;
function rcGhostDraw(c, proj, atZ, camZ, P) {
  const o = rcGhostPose();
  if (!o) return;
  const m = RC_M3[o.car], dz = o.z - camZ, dzp = o.z - RC.z, dxp = o.x - RC.x;
  if (!m || dz < 3 || dz > 650 || (Math.abs(dzp) < 4.5 && Math.abs(dxp) < 1.9)) return;
  // fades in as it comes alongside, rather than blinking on and off at your door
  const near = Math.abs(dxp) < 1.9 ? rcClamp((Math.abs(dzp) - 4.5) / 12, 0, 1) : 1;
  const alpha = (0.42 + 0.14 * P.dark) * near * rcClamp(o.fade, 0, 1);
  if (alpha < 0.02) return;
  const base = RC_CARS.find(k => k.id === o.car) || RC_CARS[0];
  const car = { id: o.car, paint: base.paint, trim: base.trim, stage: null };
  const lx = o.x, o0 = atZ(o.z), sl = (atZ(o.z + 4) - o0) / 4;
  const head = rcClamp(o.yaw * RC_YAW_SHOW, -0.45, 0.45), cH = Math.cos(head), sH = Math.sin(head);
  const V = { ox: 0, oy: 0, pt: (x, y, z) => {
    const X = lx + x * cH + z * sH, Zd = dz + z * cH - x * sH;
    const q = proj(X, Zd, o0 + sl * (Zd - dz));
    return { x: q.x - V.ox, y: q.y - y * q.s - V.oy, s: q.s };
  } };
  const cl = RC.camX - (lx + o0 - sl * dz);
  V.cam = [cl * cH + dz * sH, rcCamH(), cl * sH - dz * cH];
  // where it lands on screen, to size the canvas it is painted on
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const sx of [-m.w, m.w]) for (const y of [0, m.roof + 0.3]) for (const z of [0, m.len]) {
    const q = V.pt(sx, y, z);
    if (q.x < x0) x0 = q.x;
    if (q.x > x1) x1 = q.x;
    if (q.y < y0) y0 = q.y;
    if (q.y > y1) y1 = q.y;
  }
  x0 = Math.floor(x0) - 4; y0 = Math.floor(y0) - 4;
  const bw = Math.ceil(x1 - x0) + 4, bh = Math.ceil(y1 - y0) + 4;
  if (bw > rcW * 1.6 || bh > rcH * 1.6 || x1 < 0 || x0 > rcW || y1 < 0 || y0 > rcH) return;
  if (!rcGhostCv) { rcGhostCv = document.createElement('canvas'); rcGhostCx = rcGhostCv.getContext('2d'); }
  const g = rcGhostCx, pw = Math.ceil(bw * rcDpr), ph = Math.ceil(bh * rcDpr);
  if (rcGhostCv.width < pw) rcGhostCv.width = pw;
  if (rcGhostCv.height < ph) rcGhostCv.height = ph;
  V.ox = x0; V.oy = y0;
  g.setTransform(rcDpr, 0, 0, rcDpr, 0, 0);
  g.clearRect(0, 0, bw, bh);
  rcCar3(g, car, V, P, false, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(120,190,255,0.62)';
  g.fillRect(0, 0, bw, bh);
  g.globalCompositeOperation = 'source-over';
  c.globalAlpha = alpha;
  c.drawImage(rcGhostCv, 0, 0, pw, ph, x0, y0, bw, bh);
  c.globalAlpha = 1;
}

/* ---- the mirror ----
   A strip at the top centre, under the police panel, looking straight back
   from your own position. It is its own little projection, not a second
   render of the world: distance behind you d gives a scale F/d, the road is
   the ground under it and the cars are boxes seen from the front, which is
   all that fits in a few hundred pixels. Left and right are as in a real
   mirror, your right on its right. The bend behind you is integrated the
   same way rcDraw does it ahead, from the same curvature, so a curve you
   have just driven shows as one. */
const RC_MD = [3, 5, 8, 12, 18, 26, 38, 55, 80, 115, 160, 220, 300, 400];
const rcMdOff = new Float64Array(RC_MD.length);
let rcMirrorSky = null, rcMirrorSkyKey = '';

function rcMirrorCar(c, sh, x, y, s, paint, P, o) {
  const bw = sh.w * s, bh = sh.h * s, night = rcIsNight(P);
  const box = rcHeavy(o.shape) || o.shape === 'van' || o.shape === 'suv' || o.shape === 'pickup';
  const body = o.ghost ? '#8fc6ff' : rcMix(paint, 0, 0.42 * P.dark);
  c.globalAlpha = o.ghost ? 0.5 : 1;
  const low = box ? bh * 0.84 : bh * 0.62;
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(x - bw / 2, y - bh * 0.04, bw, Math.max(1, bh * 0.07));
  c.fillStyle = body; c.fillRect(x - bw / 2, y - low, bw, low);
  const glass = o.ghost ? '#dff0ff' : night ? '#0a0e14' : '#2a3946';
  if (!box) {                                     // the cabin, narrower, with the windscreen in it
    const cw = bw * Math.min(0.9, sh.roofW + 0.2), ch = bh * 0.40;
    c.fillRect(x - cw / 2, y - low - ch, cw, ch);
    c.fillStyle = glass;
    c.fillRect(x - cw / 2 + bw * 0.04, y - low - ch * 0.88, cw - bw * 0.08, ch * 0.72);
  } else {
    c.fillStyle = glass;
    c.fillRect(x - bw * 0.40, y - low * 0.97, bw * 0.80, low * (rcHeavy(o.shape) ? 0.26 : 0.34));
  }
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.fillRect(x - bw * 0.46, y - bh * 0.17, bw * 0.17, bh * 0.17);
  c.fillRect(x + bw * 0.29, y - bh * 0.17, bw * 0.17, bh * 0.17);
  const lw = Math.max(1, bw * 0.15), lh = Math.max(1, bh * 0.07), ly = y - bh * 0.30;
  c.fillStyle = night ? '#fff4cf' : '#e6e3d6';
  c.fillRect(x - bw * 0.40, ly, lw, lh); c.fillRect(x + bw * 0.40 - lw, ly, lw, lh);
  if (night && !o.ghost) {                        // lit lamps carry further than the car does
    c.globalAlpha = 0.28; c.fillStyle = '#fff4cf';
    c.fillRect(x - bw * 0.40 - lw, ly - lh, lw * 3, lh * 3);
    c.fillRect(x + bw * 0.40 - lw * 2, ly - lh, lw * 3, lh * 3);
  }
  c.globalAlpha = 1;
}

function rcMirrorDraw(c, w, h, P) {
  if (!RC_VIEW.mirror) return;
  const k = rcClamp(Math.min(w / 640, h / 380), 0.8, 1.9), pad = Math.round(11 * k);
  const mw = Math.round(rcClamp(w * 0.30, 104, 340)), mh = Math.round(mw * 0.34);
  // under the police panel, which owns the very top and is 30 units tall
  const mx = Math.round((w - mw) / 2), my = Math.round(pad + 34 * k);
  const hy = mh * 0.40, F = mw * 0.9, camH = 1.5, cx = mw / 2;
  const yaw = RC.yaw || 0, night = rcIsNight(P), beat = Math.floor(RC.t * 5.5) % 2;

  // the bend behind, as far back as it is drawn
  let zAt = RC.z, off = 0, slope = 0, prev = 0;
  for (let i = 0; i < RC_MD.length; i++) {
    const ds = -(RC_MD[i] - prev), kk = rcCurve(zAt + ds / 2);
    off += slope * ds + 0.5 * kk * ds * ds;
    slope += kk * ds;
    zAt += ds; prev = RC_MD[i]; rcMdOff[i] = off;
  }
  const offAt = d => {
    let i = 1;
    while (i < RC_MD.length - 1 && RC_MD[i] < d) i++;
    return rcLerp(rcMdOff[i - 1], rcMdOff[i], rcClamp((d - RC_MD[i - 1]) / (RC_MD[i] - RC_MD[i - 1]), 0, 1));
  };
  const sx = (X, d) => cx + ((X + offAt(d) - RC.x) / d + yaw) * F;
  const gy = d => hy + camH * F / d;

  c.save();
  c.translate(mx, my);
  c.beginPath(); c.roundRect(0, 0, mw, mh, 5 * k); c.clip();
  const key = mw + P.sky[0] + P.sky[1];
  if (key !== rcMirrorSkyKey) {
    rcMirrorSkyKey = key;
    rcMirrorSky = c.createLinearGradient(0, 0, 0, hy);
    rcMirrorSky.addColorStop(0, P.sky[0]); rcMirrorSky.addColorStop(1, P.sky[1]);
  }
  c.fillStyle = rcMirrorSky; c.fillRect(0, 0, mw, hy + 1);
  c.fillStyle = P.sand[0]; c.fillRect(0, hy, mw, mh - hy);
  c.fillStyle = P.haze; c.globalAlpha = 0.5; c.fillRect(0, hy - 2, mw, 3); c.globalAlpha = 1;

  // the tarmac, from the nearest few metres out to the haze
  const n = RC_MD.length;
  c.fillStyle = P.road[0];
  c.beginPath();
  for (let i = 0; i < n; i++) c.lineTo(sx(0, RC_MD[i]), gy(RC_MD[i]));
  for (let i = n - 1; i >= 0; i--) c.lineTo(sx(rcWidth(RC.z - RC_MD[i]), RC_MD[i]), gy(RC_MD[i]));
  c.closePath(); c.fill();
  c.strokeStyle = P.edge; c.lineWidth = Math.max(1, mw / 260);
  for (let right = 0; right < 2; right++) {
    c.beginPath();
    for (let i = 0; i < n; i++) c.lineTo(sx(right ? rcWidth(RC.z - RC_MD[i]) : 0, RC_MD[i]), gy(RC_MD[i]));
    c.stroke();
  }
  // lane dashes, twelve metres apart and fixed to the road, so they stream towards you
  c.strokeStyle = P.dash;
  for (let pass = 0; pass < 2; pass++) {
    c.lineWidth = pass ? Math.max(1, mw / 200) : Math.max(0.6, mw / 400);
    c.beginPath();
    for (let zd = Math.floor((RC.z - 4) / 12) * 12; ; zd -= 12) {
      const d = RC.z - zd;
      if (d > 230) break;
      if (d < 3 || (d < 45) !== !!pass) continue;
      const lanes = Math.floor(rcLanes(zd));
      for (let i = 1; i < lanes; i++) {
        c.moveTo(sx(i * RC_LANE, d), gy(d));
        c.lineTo(sx(i * RC_LANE, d + 4), gy(d + 4));
      }
    }
    c.stroke();
  }

  // what is behind, furthest first. A box seen from the front is all they get.
  const list = [];
  for (const t of RC.cars) {
    const sh = RC_SHAPES[t.shape];
    if (!sh) continue;
    const d = RC.z - t.z - sh.len;
    if (d > 1 && d < 380) list.push([d, t]);
  }
  list.sort((a, b) => b[0] - a[0]);
  let edge = 0;                                 // a police car out past the side of the glass
  for (const [d, t] of list) {
    const sh = RC_SHAPES[t.shape];
    const X = (t.x !== undefined ? t.x : rcLaneX(t.lane)) + (t.weave ? Math.sin(t.weave) * 0.32 : 0);
    const s = F / d, x = sx(X, d), y = gy(d);
    if (t.cop && !t.parked) { if (x < 0) edge = -1; else if (x > mw) edge = 1; }
    if (x + sh.w * s < 0 || x - sh.w * s > mw) continue;
    rcMirrorCar(c, sh, x, y, s, t.cop ? '#eef1f4' : t.paint || '#888888', P, { shape: t.shape });
    if (t.cop && !t.parked) {                   // the bar, blue then red, and it is the point of the mirror
      const r = Math.max(3.5, s * 1.3), by = y - sh.h * s * 1.02;
      for (const [dx, col, lit] of [[-1, '59,120,255', beat === 0], [1, '255,59,59', beat === 1]]) {
        const bx = x + dx * sh.w * s * 0.2;
        c.fillStyle = 'rgba(' + col + ',' + (lit ? 0.95 : 0.35) + ')';
        c.fillRect(bx - Math.max(1.5, sh.w * s * 0.17), by - Math.max(1, s * 0.08), Math.max(3, sh.w * s * 0.34), Math.max(2, s * 0.16));
        if (lit) {
          c.fillStyle = 'rgba(' + col + ',.35)'; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill();
          c.fillStyle = 'rgba(' + col + ',.18)'; c.beginPath(); c.arc(bx, by, r * 2, 0, 7); c.fill();
        }
      }
    }
  }
  const gp = rcGhostPose();
  if (gp && gp.fade > 0) {
    const gd = RC.z - gp.z - 4.5;
    const x = sx(gp.x, gd);
    if (gd > 1 && gd < 380 && x > -20 && x < mw + 20) rcMirrorCar(c, RC_SHAPES.coupe, x, gy(gd), F / gd, '#8fc6ff', P, { shape: 'coupe', ghost: true });
  }
  if (edge) {                                   // out past the edge of the glass: say which side
    c.fillStyle = beat ? 'rgba(255,59,59,.85)' : 'rgba(59,120,255,.85)';
    c.fillRect(edge < 0 ? 0 : mw - 3 * k, 0, 3 * k, mh);
  }
  if (RC.cop && !RC.cop.parked && RC.z > RC.cop.z && RC.z - RC.cop.z < 90) {
    c.fillStyle = (beat ? 'rgba(255,60,60,' : 'rgba(60,120,255,') + (0.16 * (1 - (RC.z - RC.cop.z) / 90)).toFixed(3) + ')';
    c.fillRect(0, 0, mw, mh);
  }
  if (P.dark > 0.01) { c.fillStyle = 'rgba(0,0,0,' + (0.3 * P.dark).toFixed(3) + ')'; c.fillRect(0, 0, mw, mh); }
  // the glass catches a little light across one corner
  c.fillStyle = 'rgba(255,255,255,.07)';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(mw * 0.38, 0); c.lineTo(mw * 0.12, mh); c.lineTo(0, mh); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(12,14,17,.95)'; c.lineWidth = Math.max(2.5, 3 * k);
  c.beginPath(); c.roundRect(mx, my, mw, mh, 5 * k); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1;
  c.beginPath(); c.roundRect(mx - 1.5 * k, my - 1.5 * k, mw + 3 * k, mh + 3 * k, 6 * k); c.stroke();
}

/* ---- the leaderboard ----
   A run that beats your personal best on its difficulty asks for a name, and
   the top five go on the board under the badge. For now the board lives in
   this browser's storage, so it is your scores and nobody else's. Everything
   goes through LB.top and LB.add, which are async on purpose: putting a shared
   database behind those two is the whole of making it public. Names are only
   ever set as text, never as markup, and are trimmed to sixteen characters. */
const LB_KEY = 'raceBoard', LB_SHOW = 5, LB_KEEP = 50;
/* Shared when a database is configured, local when not. LB_DB is a Supabase
   project: its URL and its public "anon" key, which is meant to sit in page
   code. What that key can do is set by the table's row level security: read
   every score and add new ones, never edit or delete, so the only way a score
   leaves the board is the owner removing it from the dashboard. The table
   itself refuses names over sixteen characters or with angle brackets,
   unknown traffic levels and absurd scores. Anyone can still post a made up
   score from the console; that cannot be prevented without a server that
   watches the run, and is what the dashboard is for. If the database cannot
   be reached the board quietly falls back to this browser's scores. */
const LB_DB = { url: 'https://aiudpsvptnquobvbyefg.supabase.co', key: 'sb_publishable_z5l2ptm-v_GrmkI73MnXQw_LlueL8sz' };
const LB_TABLE = 'highway_scores';
const lbShared = () => !!(LB_DB.url && LB_DB.key);
// a legacy anon key is a JWT and goes in both headers; a newer publishable key only in apikey
const lbHeaders = () => LB_DB.key.startsWith('eyJ')
  ? { apikey: LB_DB.key, Authorization: 'Bearer ' + LB_DB.key } : { apikey: LB_DB.key };
const lbLocal = {
  top(n) {
    let all = [];
    try { all = JSON.parse(localStorage.getItem(LB_KEY) || '[]'); } catch {}
    if (!Array.isArray(all)) all = [];
    return all.filter(e => e && typeof e.name === 'string' && isFinite(e.score))
      .sort((a, b) => b.score - a.score).slice(0, n);
  },
  add(entry) {
    const all = lbLocal.top(LB_KEEP);
    all.push(entry);
    all.sort((a, b) => b.score - a.score);
    try { localStorage.setItem(LB_KEY, JSON.stringify(all.slice(0, LB_KEEP))); } catch {}
  }
};
let lbOnline = false;
const LB = {
  async top(n) {
    if (lbShared()) {
      try {
        const r = await fetch(LB_DB.url.replace(/\/$/, '') + '/rest/v1/' + LB_TABLE
          + '?select=name,score,level,car,created_at&order=score.desc&limit=' + n,
          { headers: lbHeaders() });
        if (r.ok) {
          const rows = await r.json();
          lbOnline = true;
          return rows.map(e => ({ name: String(e.name), score: +e.score, level: e.level, car: e.car,
            at: Date.parse(e.created_at) || 0 }));
        }
      } catch {}
    }
    lbOnline = false;
    return lbLocal.top(n);
  },
  async add(entry) {
    lbLocal.add(entry);                    // always kept here too, so it survives being offline
    if (lbShared()) {
      try {
        await fetch(LB_DB.url.replace(/\/$/, '') + '/rest/v1/' + LB_TABLE, {
          method: 'POST',
          headers: Object.assign(lbHeaders(), { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ name: entry.name, score: Math.round(entry.score), level: entry.level, car: entry.car || null })
        });
      } catch {}
    }
    return entry;
  }
};
const LB_LEVEL = { quiet: 'quiet', busy: 'busy', rush: 'rush hour' };
const lbList = document.getElementById('lbList');
const lbForm = document.getElementById('lbForm');
const lbName = document.getElementById('lbName');
const lbScoreEl = document.getElementById('lbScore');
let lbPending = null, lbMine = null, lbTop = [];
const lbLead = document.getElementById('lbLead');

function lbClean(name) {
  return String(name).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

async function lbRender() {
  const top = await LB.top(LB_SHOW);
  lbTop = top;
  document.getElementById('lbNote').textContent = lbOnline ? 'everyone who has driven it' : 'scores from this browser';
  lbList.textContent = '';
  if (!top.length) {
    const li = document.createElement('li');
    li.className = 'lbempty';
    li.textContent = 'No scores yet. Beat your best to put your name here.';
    lbList.appendChild(li);
    return;
  }
  for (const e of top) {
    const li = document.createElement('li');
    if (lbMine && e.score === Math.round(lbMine.score) && e.name === lbMine.name) li.className = 'me';
    const n = document.createElement('span'); n.className = 'n'; n.textContent = e.name;
    const lv = document.createElement('small'); lv.textContent = LB_LEVEL[e.level] || '';
    n.appendChild(lv);
    const sc = document.createElement('span'); sc.className = 's'; sc.textContent = rcNum(e.score);
    li.append(n, sc);
    lbList.appendChild(li);
  }
}

// the form and the board live in the game panel only, so nothing on the page
// gives the game away; a best set just before closing waits there for next time
function lbPlace() {
  const slot = document.getElementById('lbSlotGame');
  if (lbForm.parentNode !== slot) slot.appendChild(lbForm);
}

/* A run is over: is it worth a name? A personal best always is, and so is
   anything that would make the top five. Asking only on a personal best left
   the board empty for anyone whose best was set before the board existed,
   since nothing they drove afterwards could beat it. */
function lbRunEnd() {
  const peak = Math.round(RC.runPeak || 0);
  RC.runPeak = 0;
  if (peak < 1) return;
  const best = peak > Math.round(RC.pbBefore || 0);
  const makesTop = lbTop.length < LB_SHOW || peak > lbTop[lbTop.length - 1].score;
  if (!best && !makesTop) return;
  if (best) RC.pbBefore = peak;
  if (lbPending && lbPending.score >= peak) return;
  lbOffer(peak, RC.runLevel || RC.level, RC.stock && RC.stock.id, best ? 'New personal best' : 'That makes the top 5');
}

let lbRunId = 0;
const lbSent = new Set();
function lbOffer(score, level, car, lead) {
  lbPending = { score, level, car, id: ++lbRunId };
  lbLead.textContent = lead;
  lbScoreEl.textContent = rcNum(score);
  try { lbName.value = localStorage.getItem('raceName') || ''; } catch {}
  lbPlace();
  lbForm.hidden = false;
}

lbForm.addEventListener('submit', async e => {
  e.preventDefault();
  const name = lbClean(lbName.value);
  if (!name || !lbPending) { lbName.focus(); return; }
  /* One run, one row. The pending score is taken and cleared before the
     upload starts: it used to be cleared after, so a second click, or Enter
     then a click, while the first was still on its way sent the same run
     again. The run is also remembered once sent, so it cannot be offered
     a second time. */
  const run = lbPending;
  lbPending = null; lbForm.hidden = true;
  if (lbSent.has(run.id)) return;
  lbSent.add(run.id);
  try { localStorage.setItem('raceName', name); localStorage.setItem('raceSkip', String(run.score)); } catch {}
  lbMine = await LB.add({ name, score: run.score, level: run.level, car: run.car, at: Date.now() });
  lbName.blur();
  await lbRender();
  rcTab('top');                         // show where it went
});
document.getElementById('lbSkip').addEventListener('click', () => {
  // a skipped score is not offered again on the next visit
  try { if (lbPending) localStorage.setItem('raceSkip', String(lbPending.score)); } catch {}
  lbPending = null; lbForm.hidden = true;
});
// a best from before the board existed: offer it once the board is known empty
lbRender().then(() => {
  if (lbPending) return;
  let top = null;
  for (const lv of Object.keys(LB_LEVEL)) {
    let v = 0;
    try { v = +(localStorage.getItem('raceScore_' + lv) || 0) || 0; } catch {}
    if (v >= 1 && (!top || v > top.score)) top = { score: Math.round(v), level: lv };
  }
  let skipped = 0;
  try { skipped = +(localStorage.getItem('raceSkip') || 0) || 0; } catch {}
  const fits = top && (lbTop.length < LB_SHOW || top.score > lbTop[lbTop.length - 1].score);
  const there = top && lbTop.some(e => e.score === top.score);
  if (fits && !there && top.score > skipped) lbOffer(top.score, top.level, null, 'Your best so far');
});

function rcStart() {
  if (RC.state === 'crash') rcReset(true);
  RC.state = 'run'; RC.msg = ''; rcHudText();
}

function rcShift(dir) {
  if (RC.mode !== 'manual' || RC.state !== 'run' || RC.shiftFor > 0) return;
  const g = rcClamp(RC.gear + dir, 0, RC.car.gears.length - 1);
  if (g === RC.gear) return;
  if (dir > 0 && RC.keys.up) rcShiftPop(RC.car);
  if (dir < 0) RC.blip = 0.20;
  RC.gear = g; RC.shiftFor = RC.car.shift;
}

function rcSetMode(m) {
  RC.mode = m;
  rcModeBtn.textContent = m === 'auto' ? 'Automatic' : 'Manual';
  rcModeBtn.setAttribute('aria-label', 'Gearbox: ' + (m === 'auto' ? 'automatic' : 'manual') + '. Press T to change.');
  document.getElementById('rcTouch').classList.toggle('man', m === 'manual');
}

function rcPickCar(car) {
  rcApplyCar(car);
  rcCarsEl.querySelectorAll('button').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.car === car.id)));
  rcReset(true);
  rcShopSync();
}

function rcBuildCars() {
  if (rcCarsEl.childElementCount) return;
  for (const car of RC_CARS) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.car = car.id;
    b.setAttribute('aria-pressed', String(car === RC.stock));
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    b.appendChild(cv);
    b.appendChild(document.createTextNode(car.name));
    rcThumb(cv, rcTuned(car));
    b.addEventListener('click', () => rcPickCar(car));
    rcCarsEl.appendChild(b);
  }
}

let rcLast = null;
function rcFrame(t) {
  RC.raf = requestAnimationFrame(rcFrame);
  const dt = Math.min(1 / 30, rcLast === null ? 1 / 60 : (t - rcLast) / 1000);
  rcLast = t; RC.dt = dt;
  if (RC.state !== 'pause') rcStep(dt);
  rcDraw();
}

function rcOpen() {
  if (!raceEl.hidden) return;
  // opening it was a click, which is the gesture a browser wants before it
  // will let a page make a sound
  rcSetSound(rcSoundOn);
  // the thumbnails carry lit lamps, so they are redrawn if the theme moved
  rcCarsEl.querySelectorAll('canvas').forEach((cv, i) => rcThumb(cv, rcTuned(RC_CARS[i])));
  rcShopSync();
  rcGoBack = document.activeElement;
  raceEl.hidden = false;
  rcBuildCars();
  rcLevelEl.value = RC.level;
  rcLoadBest();
  rcSize();
  rcReset(true);
  rcSetMode(RC.mode);
  rcLast = null;
  cancelAnimationFrame(RC.raf);
  RC.raf = requestAnimationFrame(rcFrame);
  // focus without scrolling: the close button is at the bottom, and the road is the thing to see
  document.getElementById('rcClose').focus({ preventScroll: true });
  raceEl.scrollTop = 0;
  lbPlace();
}

/* Full screen. The road alone, edge to edge, with the touch controls laid
   over it on a phone and a button to get out. Uses the browser's own full
   screen where it has one, and covers the window where it does not (iPhone
   Safari will not put anything but a video in full screen). The canvas is
   resized to the screen, with the pixel count capped so a large monitor does
   not cost more frames than it gives. */
const rcStage = document.getElementById('rcStage'), rcFullBtn = document.getElementById('rcFull');
var rcFullOn = false, rcTouchHome = null;   // var: rcSize can run before this line has
function rcFullSync(on) {
  rcFullOn = on;
  rcStage.classList.toggle('rcfs', on);
  rcFullBtn.setAttribute('aria-pressed', String(on));
  rcFullBtn.textContent = on ? 'Leave full screen' : 'Full screen';
  const pads = document.getElementById('rcTouch');
  if (on && rcTouchUI && pads.parentElement !== rcStage) { rcTouchHome = pads.parentElement; rcStage.appendChild(pads); }
  if (!on && rcTouchHome && pads.parentElement === rcStage) rcTouchHome.insertBefore(pads, rcTouchHome.querySelector('.rtabs'));
  requestAnimationFrame(() => rcSize());
}
function rcFullscreen(on) {
  if (on === rcFullOn) return;
  const real = rcStage.requestFullscreen && document.fullscreenEnabled;
  if (on) {
    if (real) rcStage.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
    }).catch(() => rcFullSync(true));
    else rcFullSync(true);
  } else {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    rcFullSync(false);
  }
}
document.addEventListener('fullscreenchange', () => rcFullSync(document.fullscreenElement === rcStage));
rcFullBtn.addEventListener('click', () => rcFullscreen(!rcFullOn));
document.getElementById('rcFullX').addEventListener('click', () => rcFullscreen(false));
raceCv.addEventListener('dblclick', () => rcFullscreen(!rcFullOn));

function rcClose() {
  rcPullOff();
  rcFullscreen(false);
  raceEl.hidden = true;
  lbPlace();
  rcSoundStop();
  cancelAnimationFrame(RC.raf); RC.raf = 0;
  RC.keys = Object.create(null); rcDragSteer = 0;
  // Back where it came from, which is the badge: what was focused when the
  // badge was tapped is usually the body, and focusing that leaves the focus
  // ring on a button inside a dialog that is no longer there.
  const back = rcGoBack && rcGoBack.isConnected && rcGoBack.tabIndex >= 0 ? rcGoBack : idCv;
  back.focus?.();
}
let rcGoBack = null;

document.getElementById('rcClose').addEventListener('click', rcClose);
document.getElementById('rcAgain').addEventListener('click', () => { rcReset(true); rcStart(); });
rcModeBtn.addEventListener('click', () => rcSetMode(RC.mode === 'auto' ? 'manual' : 'auto'));
document.getElementById('rcSound').addEventListener('click', () => rcSetSound(!rcSoundOn));

/* The ghost and the mirror, each a button that says what it is doing, the way
   the sound's does, and remembered the same way. */
function rcViewSync() {
  for (const [id, what, name] of [['rcGhost', 'ghost', 'Ghost'], ['rcMirror', 'mirror', 'Mirror']]) {
    const b = document.getElementById(id);
    if (!b) continue;
    b.textContent = name + (RC_VIEW[what] ? ' on' : ' off');
    b.setAttribute('aria-pressed', String(RC_VIEW[what]));
  }
}
document.getElementById('rcGhost').addEventListener('click', () => { rcViewSet('ghost', !RC_VIEW.ghost); rcViewSync(); });
document.getElementById('rcMirror').addEventListener('click', () => { rcViewSet('mirror', !RC_VIEW.mirror); rcViewSync(); });
rcViewSync();

const rcLevelEl = document.getElementById('rcLevel');
rcLevelEl.addEventListener('change', () => {
  RC.level = rcLevelEl.value;
  try { localStorage.setItem('raceLevel', RC.level); } catch {}
  rcLoadBest();                      // each difficulty keeps its own best
  rcReset(true);
});
raceEl.addEventListener('click', e => { if (e.target === raceEl) rcClose(); });

addEventListener('keydown', e => {
  if (raceEl.hidden) return;
  // the name box for the leaderboard keeps its own keys
  if (e.target instanceof Element && e.target.closest('input, select, textarea')) return;
  if (e.key === 'Escape') { e.preventDefault(); if (rcFullOn) rcFullscreen(false); else rcClose(); return; }
  // Enter and space belong to whichever button has focus, not to the car.
  // e.target is not always an element, so it is asked rather than assumed.
  const onBtn = e.target instanceof Element && e.target.closest('button');
  if (onBtn && (e.key === 'Enter' || e.key === ' ')) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // Control on its own is a downshift; Control with something is the browser's
  if ((e.ctrlKey || e.metaKey || e.altKey) && k !== 'Control') return;
  if (RC_HELD[k]) {
    RC.keys[RC_HELD[k]] = 1;
    if (RC.state === 'ready') rcStart();
    e.preventDefault(); return;
  }
  if (k === 'Enter' || k === ' ') {
    if (RC.state !== 'run') { rcStart(); e.preventDefault(); }
    return;
  }
  // held for the beam, and a key's own repeat is not another flash
  if (k === 'f') { if (!e.repeat) rcFlash(); RC.keys.flash = 1; e.preventDefault(); return; }
  if (RC_UPSHIFT[k]) { rcShift(1); e.preventDefault(); return; }
  if (RC_DOWNSHIFT[k]) { rcShift(-1); e.preventDefault(); return; }
  if (k === 't') { rcSetMode(RC.mode === 'auto' ? 'manual' : 'auto'); e.preventDefault(); return; }
  if (k === 'g') { rcShopShow(rcShopEl.hidden); e.preventDefault(); return; }
  if (k === 'v') { rcFullscreen(!rcFullOn); e.preventDefault(); return; }
  if (k === 'm') { rcSetSound(!rcSoundOn); e.preventDefault(); return; }
  if (k === 'r') { rcReset(true); rcStart(); e.preventDefault(); return; }
  if (k === 'c') { rcReset(true); e.preventDefault(); return; }
  if (k === 'p') {
    RC.state = RC.state === 'pause' ? 'run' : RC.state === 'run' ? 'pause' : RC.state;
    RC.msg = RC.state === 'pause' ? 'paused' : '';
    rcHudText(); e.preventDefault();
  }
}, true);

addEventListener('keyup', e => {
  if (raceEl.hidden) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (RC_HELD[k]) { RC.keys[RC_HELD[k]] = 0; e.preventDefault(); }
  if (k === 'f') RC.keys.flash = 0;
}, true);

// a finger steers by dragging anywhere on the road, relative to where it landed
let rcTouchId = null, rcTouchX = 0;
raceCv.addEventListener('pointerdown', e => {
  if (RC.state === 'ready' || RC.state === 'crash') { rcStart(); return; }
  rcTouchId = e.pointerId; rcTouchX = e.clientX;
  raceCv.setPointerCapture(e.pointerId);
  e.preventDefault();
});
raceCv.addEventListener('pointermove', e => {
  if (e.pointerId !== rcTouchId) return;
  rcDragSteer = rcClamp((e.clientX - rcTouchX) / 55, -1, 1);
});
const rcLetGo = e => {
  if (e.pointerId !== rcTouchId) return;
  rcTouchId = null; rcDragSteer = 0;
};
raceCv.addEventListener('pointerup', rcLetGo);
raceCv.addEventListener('pointercancel', rcLetGo);

// the on screen controls, for a car being driven with a thumb
document.getElementById('rcTouch').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.dataset.rc;
  if (a === 'drive') { rcStart(); return; }
  if (a === 'flash') { rcFlash(); RC.keys.flash = 1; e.preventDefault(); return; }
  if (a === 'gup') { rcShift(1); return; }
  if (a === 'gdn') { rcShift(-1); return; }
  RC.keys[a] = 1;
  e.preventDefault();
});
const rcRelease = e => {
  const b = e.target.closest('button'); if (!b) return;
  RC.keys[b.dataset.rc] = 0;
};
document.getElementById('rcTouch').addEventListener('pointerup', rcRelease);
document.getElementById('rcTouch').addEventListener('pointercancel', rcRelease);
document.getElementById('rcTouch').addEventListener('pointerleave', rcRelease);

addEventListener('resize', () => { if (!raceEl.hidden) rcSize(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && RC.state === 'run') { RC.state = 'pause'; RC.msg = 'paused'; rcHudText(); rcSoundStop(); }
});

export { rcOpen };
