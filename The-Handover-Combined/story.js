const root = document.documentElement;
const progress = document.querySelector('.read-progress');
const beats = [...document.querySelectorAll('[data-beat]')];
const pairs = [...document.querySelectorAll('[data-pair]')].map(element => ({
  element,
  follow: element.querySelector('[data-follow]'),
}));
const donationScene = document.querySelector('.donations');
const donationStage = donationScene.querySelector('.donation-stage');
const masthead = document.querySelector('.masthead');
const opening = document.querySelector('.opening');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let updatePending = false;

function cap(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function easeIn(value) {
  const x = cap(value, 0, 1);
  return x * x * (3 - 2 * x);
}

function updateScroll() {
  updatePending = false;
  const height = window.innerHeight;
  const maxScroll = root.scrollHeight - height;
  const fraction = maxScroll > 0 ? cap(window.scrollY / maxScroll, 0, 1) : 0;

  if (motionPreference.matches) {
    ['--wobble', '--dim', '--l1', '--l2', '--blink', '--hint'].forEach(name => opening?.style.removeProperty(name));
    return;
  }

  updateOpening(height);
  const frames = beats.map(beat => beat.getBoundingClientRect());
  const followPositions = pairs.map(pair => pair.follow.getBoundingClientRect().top);
  const donationBounds = donationScene.getBoundingClientRect();
  const pinnedDistance = donationBounds.height - donationStage.offsetHeight;
  const stageOffset = (masthead ? masthead.offsetHeight : 0) - donationBounds.top;
  const donationProgress = pinnedDistance > 0 ? cap(stageOffset / pinnedDistance, 0, 1) : 1;
  frames.forEach((frame, index) => {
    const arrive = easeIn((height * .94 - frame.top) / (height * .52));
    const shift = cap((frame.top + frame.height / 2 - height / 2) * .064, -40, 40);
    beats[index].style.setProperty('--arrive', arrive.toFixed(3));
    beats[index].style.setProperty('--shift', shift.toFixed(1) + 'px');
  });
  pairs.forEach((pair, index) => {
    const follow = easeIn((height * .82 - followPositions[index]) / (height * .53));
    pair.element.style.setProperty('--follow', follow.toFixed(3));
  });
  const travel = easeIn((donationProgress - .04) / .77);
  donationStage.style.setProperty('--jumper-travel', travel.toFixed(3));
  donationStage.style.setProperty('--jumper-tilt', (Math.sin(travel * Math.PI * 2) * 9).toFixed(1) + 'deg');
  const reveal = .21 + .79 * easeIn((donationProgress - .13) / .67);
  donationStage.style.setProperty('--count-reveal', reveal.toFixed(3));
}

// The opening is pinned for the section's extra height; p runs 0 to 1 across that pin.
// right? wobbles, pause, question 1 dims, question 2 rises line by line, its ? blinks once.
function updateOpening(height) {
  if (!opening) return;
  const box = opening.getBoundingClientRect();
  const run = box.height - height;
  const p = run > 0 ? cap(-box.top / run, 0, 1) : 1;
  const ramp = (from, to) => cap((p - from) / (to - from), 0, 1);
  const wob = ramp(.01, .17);
  const style = opening.style;
  style.setProperty('--wobble', (Math.sin(wob * Math.PI * 3) * (1 - wob)).toFixed(3));
  style.setProperty('--dim', easeIn(ramp(.3, .42)).toFixed(3));
  style.setProperty('--l1', easeIn(ramp(.4, .55)).toFixed(3));
  style.setProperty('--l2', easeIn(ramp(.53, .68)).toFixed(3));
  style.setProperty('--blink', p > .75 && p < .81 ? '0' : '1');
  style.setProperty('--hint', (1 - ramp(.36, .42)).toFixed(3));
}

function scheduleUpdate() {
  if (updatePending) return;
  updatePending = true;
  requestAnimationFrame(updateScroll);
}

function syncMotion() {
  root.toggleAttribute('data-story-motion', !motionPreference.matches);
  scheduleUpdate();
}

window.addEventListener('scroll', scheduleUpdate, { passive: true });
window.addEventListener('resize', scheduleUpdate);
motionPreference.addEventListener('change', syncMotion);
document.fonts?.ready.then(scheduleUpdate);
syncMotion();
