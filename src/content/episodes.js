// The episode list shown on the title screen (BIBLE.md §7, ROADMAP §5).
// `playable` episodes start a game; the rest show as blank tapes until they ship.
// `cards` is the VHS title-card sequence played before the episode starts.
export const EPISODES = [
  {
    id: 'e1', number: 1, title: 'Make Dinner', narrator: 'Morgan Pike',
    when: 'Thu Dec 19, 1996', runtime: '~70 min', playable: true,
    blurb: 'Grandpa needs his dinner, Mom is on a double shift, and the lights on Alder Street keep going out.',
    // The current build starts at Act II (the trash run at 7:20 pm).
    cards: { date: 'DEC 19', year: '1996', time: '7:20 PM' },
  },
  { id: 'e2', number: 2, title: 'Graveyard Shift', narrator: 'Rosa Imbert', when: 'Fri Dec 20, 1996', runtime: '~60 min' },
  { id: 'e3', number: 3, title: 'Tape 14', narrator: 'Kit Halvorsen', when: 'Sat Dec 21, 1996', runtime: '~65 min' },
  { id: 'e4', number: 4, title: 'Dispatch', narrator: 'June Ferris', when: 'Sat Dec 21, 1996', runtime: '~60 min' },
  { id: 'e5', number: 5, title: 'Longest Night', narrator: 'Morgan Pike', when: 'Dec 21–22, 1996', runtime: '~100 min' },
  { id: 'e6', number: 6, title: 'Ten Years', narrator: 'Morgan Pike', when: 'Dec 2006', runtime: '~45 min' },
];
