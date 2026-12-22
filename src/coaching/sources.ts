export type Evidence = 'strong' | 'moderate' | 'mixed' | 'single' | 'coaching';
export type Source = { title: string; url: string; says: string };

export const EVIDENCE_TEXT: Record<Evidence, string> = {
  strong: 'Several good studies agree',
  moderate: 'Some studies support this',
  mixed: 'Studies or coaches disagree',
  single: 'One study supports this',
  coaching: 'Common coaching advice, not tested by a study we found',
};

export const SOURCES = {
  review: {
    title: 'Systematic review of fast bowling technique, 2024', url: 'https://www.mdpi.com/2076-3417/14/15/6752/htm',
    says: 'Links faster run-ups and a straighter front knee to ball speed. In the one study that tested it, longer strides went with lower accuracy.',
  },
  worthington: {
    title: 'Worthington, King and Ranson, 2013', url: 'https://dspace.lboro.ac.uk/2134/12151',
    says: 'Among 20 elite men, the fastest had quicker run-ups, a straighter front knee, and more upper-trunk flexion up to release.',
  },
  junior: {
    title: 'Study of 18 junior fast bowlers', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12899921/',
    says: 'Front knee angle had only a small, non-significant effect on speed. Run-up speed mattered most.',
  },
  frontArmStudy: {
    title: 'Mechanics of the front arm in fast bowling', url: 'https://ojs.ub.uni-konstanz.de/cpa/article/view/6541',
    says: 'In 34 New Zealand bowlers, the front arm did not simply pull down as hard as possible. It worked with the whole body.',
  },
  frontArmCoach: {
    title: 'ESPNcricinfo, on the non-bowling arm', url: 'https://www.espncricinfo.com/story/pull-the-other-one-611440',
    says: 'Advises lifting the front arm between your head and the target, then chopping it down, for balance and momentum.',
  },
  fallingAway: {
    title: 'PitchVision, on falling away', url: 'https://cdn0.pitchvision.com/falling-away',
    says: 'Treats falling away as a symptom of an earlier fault such as a kink in the run-up, and says it does not always need fixing.',
  },
  spinPivot: {
    title: 'PitchVision, on the spin bowling pivot', url: 'https://www.pitchvision.com/spin-bowling-pivot',
    says: 'Advises pushing up and turning on the ball of the front foot, with a no-run-up drill.',
  },
  spinStudy: {
    title: 'Sanders, Felton and King, 2018', url: 'https://repository.lboro.ac.uk/articles/journal_contribution/Kinematic_parameters_contributing_to_the_production_of_spin_in_elite_finger_spin_bowling/9610757',
    says: 'Among 23 elite finger spinners, those who spun it most had a midway hip position at front-foot landing, with the hips leading the shoulders.',
  },
  spinBrown: {
    title: 'Wisden, spin coaching with Chris Brown', url: 'https://wisden.com/stories/your-game/cricket-coaching/learn-from-pros-spin-with-chris-brown',
    says: 'Advises off-spinners to get side-on and bring the arm up close to 12 o’clock, and to work on the front side if the arm stays low.',
  },
  taliep: {
    title: 'Taliep and colleagues, 2007', url: 'https://informahealthcare.com/doi/abs/10.1080/14763140701491310',
    says: 'In the front-foot off drive, 10 skilled batters kept their heads further forward than 10 less-skilled batters, and most moved their feet before committing.',
  },
  stuelcken: {
    title: 'Stuelcken, Portus and Mason, 2005', url: 'https://research.usc.edu.au/esploro/outputs/journalArticle/Off-side-front-foot-drives-in-mens/99448906702621',
    says: 'Nine international batters delayed the front stride and downswing, and placed the front foot just before impact.',
  },
  mann: {
    title: 'Mann, Spratford and Abernethy, 2013', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3596397',
    says: 'Elite batters turned their heads to follow the ball. A completely still head is not the goal.',
  },
  backlift: {
    title: 'Noorbhai and Noakes, on Bradman and Smith', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7047504',
    says: 'Describes successful batters whose backlift does not follow the straight textbook path.',
  },
  footwork: {
    title: 'PitchVision, on batting footwork', url: 'https://cdn0.pitchvision.com/the-myth-of-batting-footwork-and-how-to-really-fix-your-footwork-problem',
    says: 'Argues that footwork starts by moving the head towards the ball. Some coaches there prefer leading with the shoulder.',
  },
  weight: {
    title: 'PitchVision, on weight transfer', url: 'https://cdn0.pitchvision.com/weight-transfer',
    says: 'Advises moving weight onto the front foot in the drive, with a bent front knee, but only correcting it if it causes a problem.',
  },
  oneLeg: {
    title: 'PitchVision, one-leg drive drill', url: 'https://cdn0.pitchvision.com/coaching-drills-one-leg-front-foot-drive',
    says: 'Describes driving with the back leg lifted so that all your weight is on the front foot and your head is over the ball.',
  },
  stance: {
    title: 'ESPNcricinfo coaching, stance', url: 'https://i.imgci.com/link_to_database/INTERACTIVE/COACHING/BATTING/STANCE.html',
    says: 'Advises feet about shoulder width apart, weight even on the balls of the feet, knees slightly bent and eyes level.',
  },
  balance: {
    title: 'Wiltshire Cricket, balance', url: 'https://www.wiltshire-ccc.co.uk/skills-framework/balance.html',
    says: 'Advises lining up head, hands and feet in the setup, and “nose over toe” at contact.',
  },
  injury: {
    title: 'Systematic review of back injury in fast bowlers, 2023', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10512628/',
    says: 'Two of the studies found more sideways trunk bend in bowlers with back pain or injury. Most studies in the review were small or at high risk of bias, so this cannot show cause.',
  },
  backliftReview: {
    title: 'Noorbhai, review of the backlift, 2020', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7706682',
    says: 'Reviewed 30 coaching manuals and 8 studies. Most manuals teach a straight backlift, but many top batters do not use one. The studies were small.',
  },
  juniorLoad: {
    title: 'Cricket Australia junior pace bowling guidelines', url: 'https://play.cricket.com.au/community/resources/player-safety/junior-bowling-guidelines',
    says: 'Sets limits by age for overs in a spell and in a day, and asks for rest days between bowling days.',
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
