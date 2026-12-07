/** Cricket quotes shown at the top of the home page to fire everyone up before the match. */

export interface CricketQuote {
  text: string
  author: string
}

export const CRICKET_QUOTES: CricketQuote[] = [
  { text: 'You have to believe in your ability and keep fighting on. It is not over till the last ball is bowled.', author: 'MS Dhoni' },
  { text: 'The more you practice, the luckier you get. There is no shortcut to hard work.', author: 'Sachin Tendulkar' },
  { text: 'I have always believed that the simplest things are the most effective. Watch the ball, hit the ball.', author: 'Virat Kohli' },
  { text: 'If you are on top and you are not working to get better, someone else will come along and take it away.', author: 'Ricky Ponting' },
  { text: 'The bowler must never let the batsman know he is beaten. Keep running in with the same heart every ball.', author: 'Wasim Akram' },
  { text: 'It is not about how hard you hit, it is about how hard you can get hit and keep moving forward.', author: 'Sylvester Stallone (Rocky Balboa)' },
  { text: 'When you face the toughest spells, that is when you find out what you are made of.', author: 'Brian Lara' },
  { text: 'Of course, I want to win. But the biggest thing I have learnt is to enjoy the game while it lasts.', author: 'Kumar Sangakkara' },
  { text: 'Every ball is an opportunity, whether it is the first over or the last. Make it count.', author: 'Shoaib Akhtar' },
  { text: 'Twenty-two yards of pitch is nothing compared to the fight inside your heart.', author: 'Jacques Kallis' },
  { text: 'You can\'t be honest without admitting you have to fight. Pressure is a privilege, so enjoy it.', author: 'AB de Villiers' },
  { text: 'I do not run to win the race—I run because I love it. Play cricket because you love it too.', author: 'Sachin Tendulkar' },
  { text: 'Behind every great catch is a hundred that never made it, and a hundred more that did.', author: 'Jonty Rhodes' },
  { text: 'The goal is not to be perfect. It is to be relentless, one ball at a time.', author: 'Rahul Dravid' },
  { text: 'Cricket is a game of moments. Grab every single one of them—the match can turn on a single ball.', author: 'Ben Stokes' },
]

/** Picks a quote at random, so a fresh one shows up each time the app is opened. */
export function pickQuote(): CricketQuote {
  return CRICKET_QUOTES[Math.floor(Math.random() * CRICKET_QUOTES.length)]
}
