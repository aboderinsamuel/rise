// Ranks, paintings, verses and the built-in task ideas. Change numbers and words here.
(function (root) {
  // focus: which part of the painting stays in view when it is cropped.
  // lights: where light falls [prayer, first task, second task, third task], as fractions of the painting.
  const RANKS = [
    { id: 'prodigal', shape: 0.766, name: 'The Prodigal', need: 0, level: 1, painter: 'Rembrandt', work: 'The Return of the Prodigal Son',
      line: 'You came back. That is where it starts.', focus: [.36, .5], lift: 2.6,
      lights: [[.28, .42], [.20, .80], [.80, .20], [.65, .45]],
      colors: { top: '#a3122b', bg: '#210a1e', glow: '#ffb84d' } },
    { id: 'shepherd', shape: 0.808, name: 'The Shepherd', need: 10, level: 3, painter: 'Caravaggio', work: 'David with the Head of Goliath',
      line: 'He was only keeping sheep. He kept them well.', focus: [.5, .45], lift: 1.7,
      lights: [[.45, .30], [.42, .65], [.80, .72], [.20, .88]],
      colors: { top: '#a8480c', bg: '#1f0d14', glow: '#ffd9a8' } },
    { id: 'apprentice', shape: 0.671, name: 'The Apprentice', need: 30, level: 7, painter: 'Leonardo da Vinci', work: 'Mona Lisa',
      line: 'He worked on her for years. Patience is the craft.', focus: [.45, .4], lift: 1.35,
      lights: [[.45, .28], [.42, .80], [.12, .35], [.85, .35]],
      colors: { top: '#0b7a5c', bg: '#071d22', glow: '#ffe27a' } },
    { id: 'builder', shape: 1.366, name: 'The Builder', need: 75, level: 12, painter: 'Pieter Bruegel the Elder', work: 'The Tower of Babel',
      line: 'Stone on stone. Remember who you build it for.', focus: [.5, .5],
      lights: [[.5, .35], [.40, .80], [.75, .75], [.30, .30]],
      colors: { top: '#c23a12', bg: '#200c1c', glow: '#ffd27a' } },
    { id: 'conqueror', shape: 0.765, name: 'The Conqueror', need: 150, level: 20, painter: 'Albrecht Altdorfer', work: 'The Battle of Alexander at Issus',
      line: 'The hardest city to take was your own spirit.', focus: [.62, .45], lift: 1.6,
      lights: [[.88, .33], [.5, .42], [.35, .78], [.5, .12]],
      colors: { top: '#1550c8', bg: '#0a0f33', glow: '#ff9d5c' } },
    { id: 'king', shape: 1.289, name: 'The Philosopher King', need: 300, level: 35, painter: 'Raphael', work: 'The School of Athens',
      line: 'You rule yourself now. Go and teach.', focus: [.53, .5],
      lights: [[.52, .45], [.35, .62], [.70, .62], [.5, .2]],
      colors: { top: '#5a3cc4', bg: '#150f35', glow: '#ffe9a3' } }
  ];

  // King James Version. One verse is kept for seven days.
  const VERSES = [
    ['Lamentations 3:22–23', 'It is of the LORD’s mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.'],
    ['Luke 15:20', 'But when he was yet a great way off, his father saw him, and had compassion, and ran, and fell on his neck, and kissed him.'],
    ['John 1:5', 'And the light shineth in darkness; and the darkness comprehended it not.'],
    ['Proverbs 24:16', 'For a just man falleth seven times, and riseth up again.'],
    ['Psalm 23:1–2', 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.'],
    ['Luke 16:10', 'He that is faithful in that which is least is faithful also in much.'],
    ['Colossians 3:23', 'And whatsoever ye do, do it heartily, as to the Lord, and not unto men.'],
    ['Galatians 6:9', 'And let us not be weary in well doing: for in due season we shall reap, if we faint not.'],
    ['Proverbs 22:29', 'Seest thou a man diligent in his business? he shall stand before kings.'],
    ['Proverbs 16:3', 'Commit thy works unto the LORD, and thy thoughts shall be established.'],
    ['Psalm 127:1', 'Except the LORD build the house, they labour in vain that build it.'],
    ['Joshua 1:9', 'Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.'],
    ['Proverbs 16:32', 'He that is slow to anger is better than the mighty; and he that ruleth his spirit than he that taketh a city.'],
    ['1 Corinthians 16:13', 'Watch ye, stand fast in the faith, quit you like men, be strong.'],
    ['Micah 6:8', 'He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?'],
    ['Proverbs 4:7', 'Wisdom is the principal thing; therefore get wisdom: and with all thy getting get understanding.'],
    ['John 3:16', 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'],
    ['Psalm 23:4', 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.'],
    ['Philippians 4:13', 'I can do all things through Christ which strengtheneth me.'],
    ['Proverbs 3:5–6', 'Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.'],
    ['Romans 8:28', 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'],
    ['Isaiah 40:31', 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.'],
    ['Psalm 119:105', 'Thy word is a lamp unto my feet, and a light unto my path.'],
    ['Matthew 6:33', 'But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.'],
    ['2 Timothy 1:7', 'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.'],
    ['Psalm 46:1', 'God is our refuge and strength, a very present help in trouble.'],
    ['Hebrews 11:1', 'Now faith is the substance of things hoped for, the evidence of things not seen.'],
    ['Romans 12:2', 'And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.'],
    ['1 Corinthians 10:13', 'There hath no temptation taken you but such as is common to man: but God is faithful, who will not suffer you to be tempted above that ye are able; but will with the temptation also make a way to escape, that ye may be able to bear it.'],
    ['Matthew 11:28', 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.'],
    ['Psalm 27:1', 'The LORD is my light and my salvation; whom shall I fear? the LORD is the strength of my life; of whom shall I be afraid?']
  ];

  const AREAS = ['spirit', 'mind', 'body', 'food'];

  const IDEAS = {
    spirit: ['Read 1 chapter of the Gospels', 'Sit in silence for 10 minutes', 'Call someone I have neglected', 'Write down 3 things I am thankful for', 'Do one kind thing and tell nobody', 'Pray for 5 people by name'],
    mind: ['Read 20 pages', 'Deep work for 60 minutes', 'Study for 45 minutes', 'Write 1 honest page', 'Practise a language for 15 minutes', 'Finish the thing I keep avoiding'],
    body: ['Walk for 30 minutes', 'Do 50 press-ups', 'Run 3 km', 'Lift for 40 minutes', 'Stretch for 10 minutes', 'Be in bed by 10:30'],
    food: ['Drink 8 glasses of water', 'Cook one meal at home', 'No sugar today', 'Eat protein at breakfast', 'Stop eating by 8 pm', 'Eat 2 servings of vegetables']
  };

  const api = { RANKS, VERSES, AREAS, IDEAS };
  if (typeof module !== 'undefined') module.exports = api; else root.RiseData = api;
})(typeof self !== 'undefined' ? self : this);
