import { person } from './engine.js'
export function describe(i, h) {
  const pair = person(i.field, h.bowler) + ' to ' + person(i.bat, h.striker)
  const type = {
    wd: 'wide',
    nb: 'no ball',
    b: 'bye',
    lb: 'leg bye',
    'nb+b': 'no ball and byes',
    'nb+lb': 'no ball and leg byes',
  }[h.extra]
  const headline = h.out
    ? 'OUT! ' + person(i.bat, h.victim) + ' — ' + h.dismissal
    : h.boundary
      ? h.bat === 6
        ? 'SIX! Over the rope'
        : 'FOUR! To the boundary'
      : h.sum === 0
        ? 'Dot ball'
        : h.sum === 1
          ? '1 run'
          : h.sum + ' runs'
  const details = [
    type,
    h.bat && h.extra ? h.bat + ' off the bat' : '',
    h.out && h.sum ? h.sum + ' added' : '',
    h.free ? 'free hit' : '',
  ].filter(Boolean)
  const award = h.bursts.filter((x) => !['WICKET', 'FOUR', 'SIX'].includes(x)).join(' · ')
  return {
    pair,
    headline:
      headline +
      (details.length ? ' (' + details.join(', ') + ')' : '') +
      (award ? ' · ' + award + '!' : ''),
  }
}
