/**
 * Professional profiles, as data. Every feature value comes from the published
 * description linked beside it. None has been checked against footage by two
 * reviewers yet, so all are drafts and the site says so. Never add a value from
 * memory: leave it out until there is a source.
 */
export type ProGroup = 'pace' | 'spin' | 'batting';
export type ProFeature = { measure: string; bands: string[]; said: string; source: string };
export type Pro = { name: string; group: ProGroup; status: 'draft' | 'reviewed'; reviewers: string[]; features: ProFeature[] };

const WIKI = 'https://en.wikipedia.org/wiki/Bowling_action';
const ZAP = 'https://zapcricket.com/blogs/newsroom/cricket-bowling-action';
const TYPES = 'https://cricmotion.pages.dev/learn/cricket-bowling-action-types-guide';
const DAWN = 'https://dawn.com/news/683577';
const NICHOLAS = 'https://www.thenews.com.pk/tns/detail/858873-what-makes-williamson-smith-kohli-and-root-excel';

const pro = (group: ProGroup, name: string, ...features: ProFeature[]): Pro =>
  ({ name, group, status: 'draft', reviewers: [], features });
const align = (band: string, said: string, source: string): ProFeature => ({ measure: 'alignment', bands: [band], said, source });

export const PROS: Pro[] = [
  pro('pace', 'Dennis Lillee', align('side-on', 'described as a classic side-on bowler', WIKI)),
  pro('pace', 'James Anderson', align('side-on', 'listed as a classical side-on action', TYPES)),
  pro('pace', 'Brett Lee', align('side-on', 'given as an example of a side-on approach', ZAP)),
  pro('pace', 'Allan Donald', align('midway', 'described as a midway bowler, between side-on and chest-on', WIKI)),
  pro('pace', 'Malcolm Marshall', align('front-on', 'given as an example of a chest-on bowler', WIKI)),
  pro('pace', 'Jasprit Bumrah', align('front-on', 'described as extremely chest-on', TYPES)),
  pro('pace', 'Makhaya Ntini', align('front-on', 'given as an example of an open-chested approach', ZAP)),
  pro('pace', 'Ellyse Perry', {
    measure: 'armHeight', bands: ['high'], said: 'described as having a good, high-arm action',
    source: 'https://www.thecricketmonthly.com/story/1302237/jhulan-goswami-i-want-to-lift-the-game-because-in-india-there-is-a-question-mark-over-everything-women-do',
  }),
  pro('pace', 'Shabnim Ismail', {
    measure: 'frontKnee', bands: ['straight'], said: 'described as landing with a braced front leg',
    source: 'https://bestofcricket.substack.com/p/how-mis-shabnim-ismail-became-the',
  }),
  pro('pace', 'Lasith Malinga', {
    measure: 'armHeight', bands: ['round-arm'], said: 'described as having an extremely round-arm action',
    source: 'https://www.espncricinfo.com/print/story/971413',
  }),
  pro('spin', 'Shane Warne', align('front-on', 'described as more front-on than a traditional leg-spinner', DAWN)),
  pro('spin', 'Mushtaq Ahmed', align('side-on', 'described as completely side-on', DAWN)),
  pro('spin', 'Devendra Bishoo', align('side-on', 'described as completely side-on', DAWN)),
  pro('spin', 'Abdul Qadir', { measure: 'armHeight', bands: ['round-arm', 'three-quarter'], said: 'described as bowling with the arm out to the side', source: DAWN }),
  pro('batting', 'Steve Smith',
    { measure: 'footwork', bands: ['back'], said: 'described as playing almost exclusively back', source: NICHOLAS }),
  pro('batting', 'Virat Kohli',
    { measure: 'footwork', bands: ['front'], said: 'described as liking to play forward', source: NICHOLAS },
    { measure: 'backlift', bands: ['low'], said: 'described as lifting the bat to about bail height', source: NICHOLAS }),
  pro('batting', 'Kane Williamson',
    { measure: 'footwork', bands: ['front', 'back'], said: 'described as easing into position off both feet', source: NICHOLAS },
    { measure: 'backlift', bands: ['low'], said: 'described as lifting the bat to about bail height', source: NICHOLAS }),
  pro('batting', 'Joe Root',
    { measure: 'footwork', bands: ['front', 'back'], said: 'described as moving smoothly from front foot to back', source: NICHOLAS }),
];
