import type { Evidence, SourceId } from './sources.ts';

export type Drill = { name: string; steps: string[]; dose: string };
export type Rule = {
  id: string;
  group: 'pace' | 'spin' | 'batting';
  measure: string;
  bands: string[];
  /** Extra conditions on other measurements, so advice fits the shot that was played. */
  needs?: Record<string, string[]>;
  kind: 'strength' | 'fix' | 'note';
  /** For fixes, 1 to 10. Higher is shown first. */
  weight: number;
  title: string;
  /** What happened in this clip. The time is added by the report. */
  seen: string;
  why: string;
  cue?: string;
  drill?: Drill;
  /** How the player will know it is working. */
  check?: string;
  evidence: Evidence;
  sources: SourceId[];
};

const railway: Drill = {
  name: 'Railway tracks',
  steps: [
    'Lay two lines of cones from your run-up to the crease, just wider than your hips.',
    'Bowl at half pace, keeping your run-up and first two follow-through steps inside the lines.',
    'Look at one stump with level eyes until the ball lands.',
  ],
  dose: '3 sets of 6 balls. Speed up only when you stay inside the lines 5 times out of 6.',
};
const standingFinish: Drill = {
  name: 'Bowl and walk through',
  steps: [
    'Bowl from a standing start at the crease.',
    'Let your bowling arm swing past your opposite hip and your chest go down towards your front thigh.',
    'Take two steps towards the target before you stop.',
  ],
  dose: '2 sets of 6 balls, then 6 from a short run-up.',
};
const reach: Drill = {
  name: 'Reach and chop',
  steps: [
    'Stand side-on at the crease with the ball in your bowling hand.',
    'Lift your front hand up between your eyes and the target.',
    'Bring that arm down past your side as your bowling arm comes over.',
  ],
  dose: '10 slow repeats without a ball, then 2 sets of 6 at half pace.',
};
const oneLeg: Drill = {
  name: 'One-leg drive',
  steps: [
    'Have someone feed gentle underarm half-volleys.',
    'Step into the drive and lift your back foot just off the ground as you hit.',
    'Hold the finish for two seconds with your head over your front knee.',
  ],
  dose: '3 sets of 8. Move on to throw-downs when you can hold 6 out of 8.',
};
const holdFinish: Drill = {
  name: 'Freeze the finish',
  steps: [
    'Hit a ball from a tee or a soft feed.',
    'Freeze as soon as you finish the shot and count to three.',
    'If you have to move a foot to stay up, hit the next one at a slower tempo.',
  ],
  dose: '3 sets of 8.',
};

const bowling = (group: 'pace' | 'spin'): Rule[] => [
  {
    id: `${group}-head-falling`, group, measure: 'headOffset', bands: ['falling'], kind: 'fix', weight: 8,
    title: 'Keep your head travelling towards the target',
    seen: 'Your head was well to the side of your hips as you let the ball go.',
    why: 'When your head falls away, your weight goes sideways instead of down the pitch. It is usually a symptom, so check for a kink in your run-up or a last-step jump before changing your arm.',
    cue: 'Eyes level, chin to the target.', drill: railway,
    check: 'Film from behind again. Your head should be closer to being above your hips at release.',
    evidence: 'coaching', sources: ['fallingAway'],
  },
  {
    id: `${group}-head-drifting`, group, measure: 'headOffset', bands: ['drifting'], kind: 'fix', weight: 5,
    title: 'Bring your head back in line',
    seen: 'Your head had drifted to the side of your hips at release.',
    why: 'Some sideways lean is normal in bowling. This is worth working on if you are missing your line or feel off balance after the ball. If you are accurate and comfortable, leave it alone.',
    cue: 'Eyes level, chin to the target.', drill: railway,
    check: 'Bowl 12 balls at one stump before and after, and compare how many are on line.',
    evidence: 'coaching', sources: ['fallingAway'],
  },
  {
    id: `${group}-head-stacked`, group, measure: 'headOffset', bands: ['stacked'], kind: 'strength', weight: 6,
    title: 'Your head stays in line',
    seen: 'Your head was close to being above your hips at release.',
    why: 'That keeps your weight going towards the target. Keep it as you bowl faster.',
    evidence: 'coaching', sources: ['fallingAway'],
  },
  {
    id: `${group}-lean-large`, group, measure: 'sideLean', bands: ['large'], kind: 'fix', weight: 6,
    title: 'Lean over less at the crease',
    seen: 'Your upper body was leaning a long way sideways at release.',
    why: 'Bowlers often lean to force the arm higher. The height gained can cost balance. Let the arm come over naturally beside your head instead. Some small studies also found more sideways bend in bowlers with back injuries, though they cannot show that it was the cause.',
    cue: 'Tall front side.',
    drill: {
      name: 'Kneeling arm swing',
      steps: ['Kneel on your back knee, side-on to a target 10 metres away.', 'Bowl using only your shoulders and arms.', 'Keep your ribs tall on the front side as your arm comes over.'],
      dose: '2 sets of 8, then 6 balls from a walk-in.',
    },
    check: 'From behind, your trunk should look closer to upright at release.',
    evidence: 'mixed', sources: ['fallingAway', 'injury'],
  },
  {
    id: `${group}-front-arm-low`, group, measure: 'frontArm', bands: ['low'], kind: 'fix', weight: 6,
    title: 'Use your front arm',
    seen: 'Your front arm stayed low as you gathered to bowl.',
    why: 'The front arm helps you balance, stay lined up and carry momentum through the crease. You do not need to rip it down as hard as you can. One study of 34 bowlers found it works in time with the whole body.',
    cue: 'Reach, then chop.', drill: reach,
    check: 'Your front hand should get above your head before your bowling arm comes over.',
    evidence: 'mixed', sources: ['frontArmCoach', 'frontArmStudy'],
  },
  {
    id: `${group}-front-arm-high`, group, measure: 'frontArm', bands: ['high'], kind: 'strength', weight: 5,
    title: 'Strong front arm',
    seen: 'Your front arm reached high in the gather.',
    why: 'That helps you line up the target and stay balanced as your bowling arm comes over.',
    evidence: 'coaching', sources: ['frontArmCoach'],
  },
  {
    id: `${group}-follow-full`, group, measure: 'followThrough', bands: ['full'], kind: 'strength', weight: 4,
    title: 'You finish the action',
    seen: 'Your chest kept going down after release.',
    why: 'You are bowling through the crease and not stopping at release, which lets your body slow down gradually.',
    evidence: 'coaching', sources: [],
  },
  {
    id: `${group}-follow-short`, group, measure: 'followThrough', bands: ['short'], kind: 'fix', weight: 6,
    title: 'Finish your action',
    seen: 'You stayed upright after letting the ball go.',
    why: 'Stopping early usually means the arm did the work alone. Letting your chest and arm carry on brings your whole body into the ball.',
    cue: 'Arm past the opposite hip.', drill: standingFinish,
    check: 'Half a second after release, your chest should be facing the ground.',
    evidence: 'coaching', sources: [],
  },
];

export const RULES: Rule[] = [
  ...bowling('pace'), ...bowling('spin'),
  {
    id: 'pace-knee-collapse', group: 'pace', measure: 'kneeChange', bands: ['collapses'], kind: 'fix', weight: 7,
    title: 'Land on a firmer front leg',
    seen: 'Your front knee kept bending between landing and release.',
    why: 'In several studies of adult men, faster bowlers had a straighter front leg. In a study of juniors it made little difference, and run-up speed mattered more. So treat this as a strength and control goal, not a promise of extra pace, and never force a locked knee.',
    cue: 'Land and stand tall.',
    drill: {
      name: 'Step and hold',
      steps: ['Take one walking step into your landing position, with your front knee slightly soft.', 'Hold for two seconds without the knee sinking.', 'Add your bowling arm once you can hold it.'],
      dose: '2 sets of 8. Stop if your knee or back hurts.',
    },
    check: 'From side-on, your knee should keep roughly the same shape from landing to release.',
    evidence: 'mixed', sources: ['review', 'worthington', 'junior'],
  },
  {
    id: 'pace-knee-holds', group: 'pace', measure: 'kneeChange', bands: ['holds', 'extends'], kind: 'strength', weight: 6,
    title: 'Firm front leg',
    seen: 'Your front knee held its shape from landing to release.',
    why: 'That gives your upper body something solid to bowl over. In adult men, a straighter front leg goes with higher speed.',
    evidence: 'mixed', sources: ['review', 'junior'],
  },
  {
    id: 'pace-forward', group: 'pace', measure: 'forwardLean', bands: ['forward'], kind: 'strength', weight: 5,
    title: 'You drive over the front leg',
    seen: 'Your upper body was moving forward over your front leg at release.',
    why: 'In a study of 20 elite men, the fastest bowlers bent their upper body forward more by release.',
    evidence: 'mixed', sources: ['worthington', 'review'],
  },
  {
    id: 'pace-leaning-back', group: 'pace', measure: 'forwardLean', bands: ['back'], kind: 'fix', weight: 6,
    title: 'Get your chest over your front leg',
    seen: 'Your upper body was still leaning back at release.',
    why: 'You may be letting go before your body has caught up. Some studies link forward trunk movement with speed, though not all of them agree.',
    cue: 'Chest past the front knee.', drill: standingFinish,
    check: 'From side-on, your shoulders should be in front of your hips at release.',
    evidence: 'mixed', sources: ['worthington', 'review'],
  },
  {
    id: 'pace-stride-long', group: 'pace', measure: 'stride', bands: ['long'], kind: 'note', weight: 3,
    title: 'You take a long delivery stride',
    seen: 'Your front foot landed a long way in front of your back foot.',
    why: 'Most studies found no link between a longer stride and speed, and one found lower accuracy with longer strides. If you are spraying the ball, try a slightly shorter stride for 12 balls and compare.',
    evidence: 'single', sources: ['review'],
  },
  {
    id: 'pace-round-arm', group: 'pace', measure: 'armHeight', bands: ['round-arm'], kind: 'note', weight: 3,
    title: 'You bowl with a low arm',
    seen: 'Your bowling arm was well away from vertical at release.',
    why: 'This can be a real advantage, because batters see it less often. It can also make line harder to control. Keep it if it is natural and repeatable.',
    evidence: 'coaching', sources: [],
  },
  {
    id: 'spin-arm-low', group: 'spin', measure: 'armHeight', bands: ['round-arm', 'three-quarter'], kind: 'fix', weight: 5,
    title: 'Look at your front side to raise your arm',
    seen: 'Your bowling arm was some way from vertical at release.',
    why: 'A higher arm helps with bounce and flight for many spinners. One spin coach advises working on the front side first, because the front arm guides the bowling arm. Some good spinners bowl lower on purpose, so check with a coach before changing a delivery that works.',
    cue: 'Front arm up, bowling arm past 12 o’clock.',
    drill: {
      name: 'Kneeling spinners',
      steps: ['Kneel side-on, about a quarter of the way down the pitch.', 'Bowl with only your shoulders and arms, at less than full pace.', 'Finish with your bowling shoulder pointing at the target.'],
      dose: '3 sets of 8.',
    },
    check: 'From behind, your arm should pass closer to your head.',
    evidence: 'coaching', sources: ['spinBrown'],
  },
  {
    id: 'spin-arm-high', group: 'spin', measure: 'armHeight', bands: ['high'], kind: 'strength', weight: 5,
    title: 'High bowling arm',
    seen: 'Your bowling arm was close to vertical at release.',
    why: 'That gives you a good base for bounce and flight.',
    evidence: 'coaching', sources: ['spinBrown'],
  },
  {
    id: 'spin-front-on', group: 'spin', measure: 'alignment', bands: ['front-on'], kind: 'fix', weight: 6,
    title: 'Turn more side-on, then rotate',
    seen: 'Your chest was already facing the batter as your back foot landed.',
    why: 'Starting more side-on leaves room for your hips and shoulders to turn, which is where spin comes from. In a study of 23 elite finger spinners, the biggest spinners were midway, not fully side-on, with the hips leading the shoulders.',
    cue: 'Look over your front shoulder.',
    drill: {
      name: 'Stand and pivot',
      steps: ['Stand side-on at the crease with no run-up.', 'Step onto the ball of your front foot and push up tall.', 'Turn on that foot until your back hip faces the target.'],
      dose: '3 sets of 6, then add a three-step run-up.',
    },
    check: 'From behind, your shoulders should look narrower as your back foot lands.',
    evidence: 'mixed', sources: ['spinStudy', 'spinPivot', 'spinBrown'],
  },
  {
    id: 'spin-midway', group: 'spin', measure: 'alignment', bands: ['midway'], kind: 'strength', weight: 5,
    title: 'Good position to rotate from',
    seen: 'You were between side-on and front-on as your back foot landed.',
    why: 'In a study of elite finger spinners, those who spun the ball most had a midway hip position. This has not been shown for wrist spin.',
    evidence: 'single', sources: ['spinStudy'],
  },

  // Batting
  {
    id: 'bat-head-behind', group: 'batting', measure: 'headFront', bands: ['behind'], needs: { footwork: ['front'] }, kind: 'fix', weight: 9,
    title: 'Lead with your head on the front foot',
    seen: 'You stepped forward, but your head was still behind your front foot when your hands were fastest.',
    why: 'If your head stays back, you reach for the ball and tend to hit it in the air. In a study of the off drive, skilled batters kept their heads further forward than less-skilled batters.',
    cue: 'Nose over toe.', drill: oneLeg,
    check: 'From square, your head should be above your front knee or foot as you hit.',
    evidence: 'single', sources: ['taliep', 'footwork', 'balance'],
  },
  {
    id: 'bat-head-over', group: 'batting', measure: 'headFront', bands: ['over'], needs: { footwork: ['front'] }, kind: 'strength', weight: 8,
    title: 'Your head leads the shot',
    seen: 'Your head was close to over your front foot when your hands were fastest.',
    why: 'Skilled batters kept their heads further forward in a study of the off drive.',
    evidence: 'single', sources: ['taliep', 'balance'],
  },
  {
    id: 'bat-weight-back', group: 'batting', measure: 'weight', bands: ['back'], needs: { footwork: ['front'] }, kind: 'fix', weight: 7,
    title: 'Get your weight into the front-foot shot',
    seen: 'Your front foot went forward, but your weight stayed on your back foot.',
    why: 'Stepping without moving your weight leaves only your arms to hit the ball. Fix it if your drives lack power or go in the air.',
    cue: 'Bend the front knee and go with it.', drill: oneLeg,
    check: 'You should be able to lift your back foot at the end of the drive without falling.',
    evidence: 'coaching', sources: ['weight', 'oneLeg'],
  },
  {
    id: 'bat-weight-front', group: 'batting', measure: 'weight', bands: ['front'], needs: { footwork: ['front'] }, kind: 'strength', weight: 6,
    title: 'You move your weight into the ball',
    seen: 'Your weight was on your front foot when your hands were fastest.',
    why: 'Your body is going into the shot, not just your arms.',
    evidence: 'coaching', sources: ['weight'],
  },
  {
    id: 'bat-feet-still', group: 'batting', measure: 'footwork', bands: ['still'], kind: 'fix', weight: 6,
    title: 'Make a clear move forward or back',
    seen: 'Your feet barely moved during the shot.',
    why: 'Standing still leaves you reaching when the ball is full or wide, and cramped when it is short. It can be fine for a ball already in your hitting area, so look at this across several shots.',
    cue: 'Head to the ball, feet follow.',
    drill: {
      name: 'Two-colour feeds',
      steps: ['Have a partner hold two different coloured balls.', 'They call a colour as they throw: one means step forward, the other means step back.', 'Get your foot down before you swing.'],
      dose: '4 sets of 6 throws.',
    },
    check: 'Your foot should be down before your hands start moving fast.',
    evidence: 'coaching', sources: ['footwork', 'stuelcken'],
  },
  {
    id: 'bat-feet-move', group: 'batting', measure: 'footwork', bands: ['front', 'back'], kind: 'strength', weight: 4,
    title: 'Clear footwork',
    seen: 'You made a definite move into position for the shot.',
    why: 'Committing forward or back gives you a stable base to hit from.',
    evidence: 'coaching', sources: ['footwork'],
  },
  {
    id: 'bat-head-moves', group: 'batting', measure: 'headDrop', bands: ['large'], kind: 'fix', weight: 6,
    title: 'Keep your eye height steadier',
    seen: 'Your head moved up or down a lot during the shot.',
    why: 'A big rise or drop changes your view of the ball while you are judging it. Your head should still turn to follow the ball. Elite batters do that, so do not try to freeze it.',
    cue: 'Same height, follow the ball in.',
    drill: {
      name: 'Low ceiling',
      steps: ['Have a partner hold a foam noodle just above your helmet, from the side.', 'Play soft feeds without touching it or sinking away from it.', 'Watch the ball right onto the bat.'],
      dose: '3 sets of 8.',
    },
    check: 'From square, your head should stay at about the same height until you hit.',
    evidence: 'mixed', sources: ['mann', 'balance'],
  },
  {
    id: 'bat-head-steady', group: 'batting', measure: 'headDrop', bands: ['still'], kind: 'strength', weight: 5,
    title: 'Steady head height',
    seen: 'Your head stayed at about the same height through the shot.',
    why: 'That gives you a steady view of the ball while still letting you turn to follow it.',
    evidence: 'coaching', sources: ['balance', 'mann'],
  },
  {
    id: 'bat-finish-falling', group: 'batting', measure: 'finish', bands: ['falling'], kind: 'fix', weight: 8,
    title: 'Finish the shot in balance',
    seen: 'After the shot, your head was well outside your feet.',
    why: 'Falling over means your head was moving away from the line of the ball. It makes straight balls harder to hit and leaves you slow to run.',
    cue: 'Hold your finish.', drill: holdFinish,
    check: 'You should be able to hold your finish for three seconds.',
    evidence: 'coaching', sources: ['balance'],
  },
  {
    id: 'bat-finish-balanced', group: 'batting', measure: 'finish', bands: ['balanced'], kind: 'strength', weight: 6,
    title: 'Balanced finish',
    seen: 'Your head stayed over your feet after the shot.',
    why: 'Good balance after the shot is a sign you were stable when you hit it.',
    evidence: 'coaching', sources: ['balance'],
  },
  {
    id: 'bat-stance-narrow', group: 'batting', measure: 'stanceWidth', bands: ['narrow'], kind: 'fix', weight: 4,
    title: 'Try a slightly wider stance',
    seen: 'Your feet were close together as you waited for the ball.',
    why: 'Feet about shoulder width apart give most players better balance and an easier first step. Plenty of good batters stand differently, so keep what feels comfortable if you are balanced.',
    cue: 'Feet under your shoulders, knees soft.',
    drill: {
      name: 'Push test',
      steps: ['Take your stance.', 'Have a partner push your shoulders gently from the front, back and side.', 'Widen your feet a little until you can stay still.'],
      dose: '5 pushes before each net.',
    },
    check: 'You should be able to step forward or back without rocking first.',
    evidence: 'coaching', sources: ['stance'],
  },
  {
    id: 'bat-stance-wide', group: 'batting', measure: 'stanceWidth', bands: ['wide'], kind: 'note', weight: 3,
    title: 'You stand with a wide base',
    seen: 'Your feet were wider than your shoulders as you waited.',
    why: 'A wide base is stable but can shorten your stride. If you struggle to reach full balls, try bringing your feet in a little.',
    evidence: 'coaching', sources: ['stance'],
  },
  {
    id: 'bat-stance-good', group: 'batting', measure: 'stanceWidth', bands: ['medium'], kind: 'strength', weight: 3,
    title: 'Solid stance',
    seen: 'Your feet were about shoulder width apart as you waited.',
    why: 'That is a balanced base for moving either way.',
    evidence: 'coaching', sources: ['stance'],
  },
  {
    id: 'bat-hands-high', group: 'batting', measure: 'backlift', bands: ['high'], kind: 'note', weight: 2,
    title: 'You have a high backlift',
    seen: 'Your hands went up near your shoulders before the shot.',
    why: 'A high backlift gives the bat a longer path to swing through, but takes more time to bring down. Change it only if you are often late on fast or full balls.',
    evidence: 'coaching', sources: ['backliftReview'],
  },
  {
    id: 'bat-hands-low', group: 'batting', measure: 'backlift', bands: ['low'], kind: 'note', weight: 2,
    title: 'You have a low backlift',
    seen: 'Your hands stayed near your waist before the shot.',
    why: 'A short backlift is quick to bring down, but gives the bat less room to gather speed. Try a slightly higher one if your drives do not travel, and compare.',
    evidence: 'coaching', sources: ['backliftReview'],
  },
  {
    id: 'bat-eyes-tilted', group: 'batting', measure: 'eyeLine', bands: ['steep'], kind: 'fix', weight: 6,
    title: 'Level your eyes in your stance',
    seen: 'Your eyes were clearly tilted as you waited for the ball.',
    why: 'Coaches advise level eyes because it is easier to judge line and length. Turn your chin further towards the bowler.',
    cue: 'Chin to the front shoulder.',
    drill: {
      name: 'Mirror stance',
      steps: ['Take your stance facing a mirror placed where the bowler would be.', 'Turn your chin until both eyes are level.', 'Close your eyes, reset, and check again.'],
      dose: '10 resets before each net.',
    },
    check: 'From the front, a line through your eyes should be close to flat.',
    evidence: 'coaching', sources: ['stance'],
  },
  {
    id: 'bat-eyes-level', group: 'batting', measure: 'eyeLine', bands: ['level'], kind: 'strength', weight: 4,
    title: 'Eyes level',
    seen: 'Your eyes were level as you waited for the ball.',
    why: 'That gives you a clear view of the bowler’s hand.',
    evidence: 'coaching', sources: ['stance'],
  },
  {
    id: 'bat-knee-straight', group: 'batting', measure: 'batKnee', bands: ['straight'], needs: { footwork: ['front'] }, kind: 'fix', weight: 5,
    title: 'Bend your front knee into the drive',
    seen: 'Your front leg was nearly straight on a front-foot shot.',
    why: 'A bent front knee is a sign that your weight has gone forward. A straight one can hold you back.',
    cue: 'Knee over laces.', drill: oneLeg,
    check: 'From square, your front knee should be bent as you hit.',
    evidence: 'coaching', sources: ['weight'],
  },
];
