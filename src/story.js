// All the words characters say live here, so the story is easy to read and change.


export const MAIN_QUEST = {
  title: 'The Precious Artifact',
  text: {
    // Exact wording from theme.md.
    offer: [
      'The village as we know it is in imminent danger you must slay a Gelationus Slime to retrieve our villages precious artifact. you will be rewarded handsomely',
    ],
    active: [
      'The slime crawled away into the dark, where the mountain keeps its secrets.',
      'Others lurk in there too. The shop at the forge may have something to help, if you have the coins.',
      'And Hana the baker makes food that mends a hero. Press F to eat it.',
    ],
    turnIn: [
      'You did it! Our precious artifact is safe once more.',
      'As promised, you will be rewarded handsomely. Here are 100 gold coins!',
    ],
    complete: ['Thank you, hero! The whole village is safe because of you.'],
  },
};

export const OBJECTIVES = {
  meet: 'Talk to the merchant at the market stall',
  slay: 'Slay the Gelationus Slime in the mountain cave',
  pickup: 'Pick up the precious artifact',
};

export const TOASTS = {
  slimeAppeared: 'A Gelationus Slime is lurking in the mountain cave!',
  slimeDefeated: 'You slew the Gelationus Slime!',
  artifact: 'You got the precious artifact!',
};

export const SIDE_QUESTS = {
  gems: {
    giver: 'Pip',
    title: 'Lost Gems',
    text: {
      offer: [
        'Oh no, oh no! I was juggling my shiny gems and they flew all over the island!',
        'There were six. They glow when the light catches them... and some flew really, REALLY far.',
      ],
      active: ['Six gems, all glowing somewhere out there. Keep your eyes open!'],
      turnIn: ['My gems! All of them! You are the best gem finder ever. Here, take some coins!'],
      complete: ['I am never juggling gems again. Probably.'],
    },
  },
  hunt: {
    giver: 'Jonah',
    title: 'Slime Trouble',
    text: {
      offer: [
        'Howdy! Somethin\' blue and bouncy keeps squishin\' my cabbages, out where the flowers grow thick.',
        'A whole gang of \'em, and they\'re tougher than they look. Could you shoo them off for good?',
      ],
      active: ['Out where the flowers grow thick. Listen for the squish-squish!'],
      turnIn: ['My cabbages are saved! Thank you kindly. Here is a little something for your trouble.'],
      complete: ['The cabbages are growing big and happy now.'],
    },
  },
  puzzle: {
    giver: 'Elda',
    title: 'The Rainbow Stones',
    text: {
      offer: [
        'Hello, dearie. Out past the trees there is a ring of old standing stones.',
        'Each stone is a different color. Step on them in the right order and a treasure appears!',
        'The old rhyme says: "After the storm, follow the bow that bends across the sky." Step wrong, and you start again.',
      ],
      active: ['"After the storm, follow the bow that bends across the sky." That is all the rhyme says, dearie.'],
      turnIn: ['You solved the riddle of the stones! I knew you could do it. Keep the treasure, dearie.'],
      complete: ['Those old stones have not glowed like that in a hundred years.'],
    },
  },
  crystal: {
    giver: 'Captain Finn',
    title: 'The Mystery Crystal',
    text: {
      offer: [
        'Ahoy there! Ever looked out to sea, toward the sunrise? There is an old tower out there.',
        'Folks say something glows at the very top. I would fetch it myself, but my knees are too creaky for all those stairs.',
        'There is no bridge, matey. My dock is as good a place as any to start a swim. And the sea has teeth!',
      ],
      active: [
        'The tower stands toward the sunrise. Whatever glows up there is waiting at the very top.',
        'Sharks bite, and something by the rocks zaps. Keep moving, and keep some food handy.',
      ],
      turnIn: [
        'Shiver me timbers, you found it! Look how it sparkles...',
        'Hmm. I have seen a lock that shape somewhere... I just cannot remember where. Somebody who collects crystals might know!',
        'Keep it, matey, and take these coins too.',
      ],
      complete: ['Found where that crystal belongs yet? A crystal collector would know. They always do.'],
    },
  },
  charibdis: {
    giver: 'Old Man Keegan',
    title: 'Slay Charibdis',
    text: {
      offer: [
        'Well, well! A visitor! Nobody has opened that trapdoor in fifty years.',
        'Listen close. Far out at sea there is a rocky cave full of water, and in it lives Charibdis: a fish with a huge mouth, covered in eyes!',
        'Its whirlpool sinks ships. But even a whirlpool has to rest sometimes...',
        'The cave is locked tight. Its key was swallowed long ago by one of the two great beasts of the deep: one with many arms, and one long and quick.',
        'Watch the water around them. It will warn you before they strike.',
        'Go now, and slay Charibdis!',
      ],
      active: [
        'One of the two great beasts of the deep has the key. The cave waits beyond.',
        'And remember: even a whirlpool must rest.',
      ],
      turnIn: ['You... you slew Charibdis?! The seas are safe at last! Take my treasure, hero. You have earned every coin.'],
      complete: ['Ahh, I can finally sleep without hearing that whirlpool. Thank you, hero.'],
    },
  },
};

// More quests the villagers give you over time (after their first one).
Object.assign(SIDE_QUESTS, {
  shells: {
    giver: 'Pip',
    title: 'Seashell Hunt',
    text: {
      offer: [
        'Guess what? I am starting a seashell collection! But the waves keep washing them away.',
        'Can you find five pretty ones for me? They wash up where the sand meets the waves.',
      ],
      active: ['Where the sand meets the waves. Five of them!'],
      turnIn: ['Ooh, they are SO pretty! This one sounds like the sea. Thank you, here are some coins!'],
      complete: ['My seashell collection is the best in the whole village.'],
    },
  },
  wood: {
    giver: 'Jonah',
    title: 'Fence Mending',
    text: {
      offer: [
        'Those slimes squashed my fence flat, and the wind blew the planks all over the island!',
        'Could you find my 5 fence planks? Look out in the meadows. They\'re hard to miss: bright red paint!',
      ],
      active: ['5 red fence planks, out in the meadows somewhere. That wind sure was strong!'],
      turnIn: ['All five planks! My fence will be stronger than ever. Thank you, partner!'],
      complete: ['Not a single slime has gotten through my new fence.'],
    },
  },
  reverse: {
    giver: 'Elda',
    title: 'The Backwards Rainbow',
    text: {
      offer: [
        'The stones are humming again, dearie. I found another riddle in my old book.',
        'This time it says: "Walk the bow home, from its end back to its start."',
        'Solve it and the stones will give you another treasure!',
      ],
      active: ['"Walk the bow home, from its end back to its start."'],
      turnIn: ['Backwards and all! You are cleverer than I was at your age. Keep the treasure, dearie.'],
      complete: ['I wonder what other secrets those old stones are hiding...'],
    },
  },
  stone: {
    giver: 'Julian',
    title: 'Stones for the Well',
    text: {
      offer: [
        'Lovely day! Say, the old well is getting a bit wobbly.',
        'Some of its old blue stones rolled away down the hills. Could you find 5 of them for me?',
        'And a tip: press Tab to see all your quests, and Esc for the menu!',
      ],
      active: ['5 blue well stones, rolled off across the island. They glow a little, like the well water.'],
      turnIn: ['Wonderful! The well will be good as new. Here, take these coins.'],
      complete: [
        'Lovely day for a walk! Drag the mouse, or press Q and E to turn the camera. C puts it right behind you.',
        'I heard an old sailor down by the water is looking for a brave swimmer.',
      ],
    },
  },
  jungle: {
    giver: 'Captain Finn',
    title: 'The Jungle Island',
    text: {
      offer: [
        'Ahoy, hero! Old Keegan told me you slew Charibdis! Now the sea is safe, I can show you something.',
        'Far away there is a wild jungle island. I know a secret way there through the sea currents.',
        'But beware: some of the plants there BITE. They are slow, but you do not want to find out how hard.',
        'Hold on tight... here we go!',
      ],
      active: [
        'The biting plants have to go. Watch their mouths!',
        'Talk to me on the jungle beach when you want to go home.',
      ],
      back: ['Those biting plants are still out there! Back to the jungle, matey? Hold on tight!'],
      turnIn: ['You cleared out the fly traps! You are the bravest explorer on the seven seas. Here is your reward!'],
      complete: ['Back to the jungle, matey? Hold on tight! (Talk to me on the jungle beach to come home.)'],
    },
  },
});

// The jungle and the dream dimension.
Object.assign(SIDE_QUESTS, {
  oak: {
    giver: 'Master Oak',
    title: 'The Spin Attack',
    text: {
      offer: [
        'Hmm. A young adventurer, deep in my jungle. I am Master Oak.',
        'I know a secret move: the SPIN ATTACK. But I only teach those who can beat me in battle.',
        'Be warned: my own spin attack hurts a LOT.',
        'Watch my staff. It will tell you when to strike, and when to run. I may be old, but I do not flinch!',
        'Are you ready? Then let us begin!',
      ],
      active: ['Defeat Master Oak in battle! Watch his staff closely.'],
      turnIn: [
        'Ha! You have beaten me, fair and square. Now, the spin attack:',
        'Hold down your attack button until your weapon sparkles. Then let go, and spin round to hit everything near you!',
      ],
      complete: ['Practice your spin, young one. You will need it.'],
    },
  },
  vine: {
    giver: 'Master Oak',
    title: 'The Viniac',
    text: {
      offer: [
        'Now hear me. Where the morning sun first touches this jungle, something huge has taken root: the Viniac.',
        'Its arms fall like trees. When the ground beneath you turns red, do not stand there admiring it!',
        'Defeat the Viniac and the jungle will be free. Use everything you have learned.',
      ],
      active: ['The Viniac grows where the morning sun first touches the jungle. Mind the red.'],
      turnIn: [
        'You did it! The Viniac is gone, and look... where it grew, a portal has opened!',
        'They say it leads to the dream dimension, where the Dream Keeper teaches amazing dream powers to those who help her.',
        'And listen... do you feel the ground rumble? Somewhere across the sea, an old volcano has woken up. Sailors always know the way.',
      ],
      complete: ['The portal shimmers where the Viniac used to grow.'],
    },
  },
  findJackson: {
    giver: 'Master Oak',
    title: 'The Second Master',
    text: {
      offer: [
        'You beat me, and you beat the Viniac. There is nothing left for me to teach you.',
        'But I have an old friend: Master Jackson. We trained together when we were young. Nobody has ever landed a hit on him!',
        'He lives alone on a speck of sand, far beyond the old tower, toward the sunrise. Find him, and tell him Oak sent you.',
      ],
      active: ['Beyond the old tower, toward the sunrise. A speck of sand with a stubborn man on it.'],
      complete: [
        'Did you find Jackson? Ha! I bet he is still doing push-ups on that beach.',
        'We both learned from the same teacher, long ago: Master Zach. He lives out where the sun sets over the sea... north of it, I think.',
      ],
    },
  },
  skyStrike: {
    giver: 'Master Oak',
    title: 'The Sky Strike',
    text: {
      offer: [
        'You have the spin. Now my second secret: the SKY STRIKE. Jump high, then attack while you are in the air.',
        'You will dive straight down and SLAM the ground, hitting everything around you!',
        'Show me you can do it: smash my three training posts. Only a Sky Strike can break them!',
      ],
      active: ['Jump, then swing in the air to Sky Strike! Smash all three of Master Oak\'s training posts.'],
      turnIn: ['Ha! Look at those splinters! You have mastered the Sky Strike. Here, take these coins.'],
      complete: ['Jump high and swing to Sky Strike. Bounce mushrooms and double jumps make it even stronger... or at least more fun!'],
    },
  },
  jackson: {
    giver: 'Master Jackson',
    title: 'The Untouchable Master',
    text: {
      locked: ['Hm? Who are you? I only train the students of my old friend, Master Oak.'],
      offer: [
        'Oak sent you? That old tree! Welcome, welcome. I am Master Jackson.',
        'I teach the art of the PERFECT DODGE. But first, you must land a hit on me... and nobody has ever hit Master Jackson!',
        'Swing, shoot, slam: I will dodge them all. Well... almost all. Let us see what Oak taught you. Begin!',
      ],
      active: ['Land hits on Master Jackson! He dodges almost everything... what did Master Oak teach you?'],
      turnIn: [
        'Oof! A spin attack! Nobody can dodge something that comes from every side at once. Well fought!',
        'Now my secret: the PERFECT DODGE. When a blow is about to land, roll right through it.',
        'Time slows down for you, and your very next swing is a mighty counter-attack!',
      ],
      complete: [
        'Remember: roll through the blow just as it lands, then strike back!',
        'Oak and I learned everything from old Master Zach. They say he could dodge raindrops. He went to live on an island toward the sunset.',
      ],
    },
  },
  velizar: {
    giver: 'Ani',
    title: 'Velizar the Dragon',
    text: {
      offer: [
        'An adventurer! On the fire island! I am Ani. I study volcanoes... from a safe distance.',
        'When the Viniac fell, the volcano woke up, and so did VELIZAR, the dragon who sleeps in the lair beside it.',
        'He breathes fire! Watch the ground: it always knows where the fire is going before he does. And even dragons get out of breath.',
        'Oh, and do not walk on the lava. It burns! Some say crystals can keep your feet cool...',
        'Will you defeat Velizar? He sleeps in the volcano\'s shadow, inside a ring of black stones.',
      ],
      active: ['A ring of black stones, in the volcano\'s shadow. When the ground glows, MOVE!'],
      turnIn: [
        'You did it! Velizar is beaten, and the island is safe again. You are the bravest adventurer I have ever met! Take this treasure.',
        'Oh! A sailor told me the merchant in Crestview has been asking about you. Something about a sunken ship...',
      ],
      complete: ['Lava monsters still climb out of the lava now and then. Be careful out there!'],
    },
  },
  deep: {
    giver: 'Merchant',
    title: 'The Deep',
    text: {
      locked: MAIN_QUEST.text.complete,
      offer: [
        'Ah, the hero of Crestview! A dragon, now? There is no stopping you. Then let me tell you a story. A true one... probably.',
        'Long ago, a Tulane treasure ship sank far out at sea, into a place the sailors call the Deep. Down, down, where the sunlight gets lost.',
        'It carried the Star of Tulane: the royal jewel of the kingdom! Nobody has ever brought it back up.',
        'Sailors say the way down is where the bubbles rise, south of our island. And they say something with VERY big claws sleeps by the wreck...',
        'Bring the Star back, and the tale will cross the sea all the way to Tulane. Then they will HAVE to listen to you.',
      ],
      active: ['Where the bubbles rise, south of the island. Down, down, down...', 'And mind the claws!'],
      turnIn: [
        'The Star of Tulane! I never thought I would see it with my own eyes!',
        'Sailors will tell this tale in every port... and Tulane will hear it. Here, take this, hero!',
      ],
      complete: ['The Star of Tulane... what a tale! The sailors sing about you in every port now.'],
    },
  },
  king: {
    giver: 'King Stuart',
    title: 'The King of Tulane',
    text: {
      // (a function of Bobert's class: what he juggled, and what he fights with)
      offer: (cls) => [
        `So. The ${JUGGLING[cls] ?? 'sword'} juggler returns.`,
        'I hear the people of Crestview sing your name now. Hmph! Fame will not bring back my son.',
        `You came to do your duty? Then ${{ mage: 'open your spell book', monk: 'raise your fists' }[cls] ?? 'draw your sword'}. Let us end this!`,
      ],
      active: ['Defeat King Stuart. His shield guards his front... but not every side at once.'],
      turnIn: ['...'],
      complete: ['...'],
    },
  },
  stars: {
    giver: 'Dream Keeper',
    title: 'Fallen Stars',
    text: {
      offer: [
        'Welcome, dreamer. I am the Dream Keeper. This is where dreams are made.',
        'Some of my stars have fallen onto the dream islands. Catch them all and I will teach you a dream power.',
        'And visit Aleli at the shrine. Her magic conduit lets you call down the STAR BURST.',
      ],
      active: ['My stars fell wherever the rainbows lead.'],
      turnIn: ['My stars! They shine so brightly again. Now you can DOUBLE JUMP: jump again in the air!'],
      complete: ['Every star you saved is a happy dream for someone.'],
    },
  },
  wisps: {
    giver: 'Dream Keeper',
    title: 'Nightmare Wisps',
    text: {
      offer: [
        'Oh dear. Nightmare wisps are floating around the islands, giving everyone bad dreams.',
        'Chase them away! They sting a little, but two good hits will pop them.',
      ],
      active: ['Chase away the nightmare wisps on the floating islands.'],
      turnIn: ['Sweet dreams have returned! Thank you. Now your roll becomes a DREAM DASH: long and fast, and it hurts any monster in your way!'],
      complete: ['No more nightmares. Well... not today.'],
    },
  },
  hop: {
    giver: 'Dream Keeper',
    title: 'Above the Clouds',
    text: {
      offer: [
        'One last thing. A staircase of clouds climbs to the very top of the dream.',
        'A star waits at the very top, for anyone brave enough to jump that high.',
      ],
      active: ['Up, up, up the clouds. The star is waiting at the top.'],
      turnIn: ['You reached the top of the dream! You are a true dreamer. Now your Star Burst heals you too: that is DREAM HEAL.'],
      complete: ['Come back whenever you like, dreamer. The dream is always here.'],
    },
  },
  thomage: {
    giver: 'Dream Keeper',
    title: 'The Nightmare Mage',
    text: {
      offer: [
        'Dreamer... I have not told you everything. Someone else lives in the dream.',
        'Thomage. Once he was a dream wizard, but now he only makes nightmares, and he wants the whole dream for himself.',
        'He floats where swords cannot reach, and his staff glows before every spell. Watch it!',
        'But even a great mage gets tired. When he sinks down to rest... that is your moment.',
      ],
      active: ['His staff glows before every spell. When he gets tired and sinks down, strike!'],
      turnIn: ['The nightmares are gone, and the dream is peaceful again. You are the greatest dreamer I have ever known. Take this treasure!'],
      complete: ['Sweet dreams, hero. Sweet dreams.'],
      later: ['Rest a while, dreamer. There is something else I must tell you, when you are ready.'],
    },
  },
});

// Pip, once you've got the mystery crystal: he tells you about Old Man Keegan, and opens a crystal shop.
export const PIP_CRYSTAL = {
  first: [
    'Whoa! Is that... a MYSTERY CRYSTAL? I collect crystals, and I have never seen one that glows like that!',
    'You know who would love to see it? Old Man Keegan. Nobody ever sees him. They say he lives UNDER the ground, below an old trapdoor near a road.',
    'Grown-ups say he knows all about the monsters out at sea. And I bet his trapdoor has a crystal-shaped lock...',
    'Hey, since you like crystals too: I am opening a crystal shop! You will find me at my stall on the plaza from now on.',
  ],
  shop: {
    title: "💎 Pip's Crystals",
    greeting: 'Crystals from all over the island! Some are even magic.',
  },
};

// The intro: Bobert juggles swords for King Stuart of Tulane, an accident happens, and he is
// banished to Crestview Village. The narration is the owner's words (from theme.md). A mage
// juggles fireballs conjured with magic instead (theme.md), and a monk juggles stones.
export const JUGGLING = { warrior: 'sword', mage: 'fireball', monk: 'stone' };
export const INTRO = {
  kingdom: 'Tulane Kingdom',
  king: ['My son! MY SON!', 'GUARDS! Seize that juggler! You are BANISHED from Tulane Kingdom, forever!'],
  narration: (cls = 'warrior') => [
    `After being banished from the Tulane Kingdom, Bobert is taken to Crestview Village as punishment for killing King Stuart's son in a ${JUGGLING[cls] ?? 'sword'} juggling accident.`,
    'You must work your way to fame again through acts of kindness and helping others in the village.',
    'Once more powerful, you must come and do your duty by killing the king of Tulane Kingdom.',
    'So, are you ready? Because your story starts... NOW.',
  ],
  village: 'Crestview Village',
  soldiers: (cls = 'warrior') => ['This is Crestview Village. Your new home, juggler.', `And keep your ${JUGGLING[cls] ?? 'sword'}s to yourself!`],
};

// Once Bobert brings the Star of Tulane up from the Deep, Tulane's herald comes to Crestview.
export const HERALD = [
  'Hear ye, hear ye! The tale of Bobert and the Star of Tulane has reached Tulane Kingdom!',
  'Songs are sung of your kindness and your courage. They say you are not the boy who was banished... but a hero.',
  'It is time to face King Stuart. My ship is ready. Shall we sail?',
];

export const TULANE_GUARD = ['Long live... um. Whoever is in charge.', 'Welcome to Tulane Kingdom.'];

// The end of the story (after King Stuart).
export const ENDING = [
  'King Stuart is defeated!',
  'The people of Tulane gather in the courtyard. They remember the Bobert they knew, before the banishment.',
  'Tulane Kingdom is yours to protect now. Welcome home, Bobert!',
  'THE END... but the adventure goes on!',
];

// Max, Captain Finn's young deckhand, fishes on the beach beside the dock.
export const MAX = [
  'Ahoy! I am Max. Captain Finn is teaching me to be a sailor. So far I mostly scrub the dock.',
  'I fish here every day. Sharks swim out past the dock. If you see a fin, swim for the shore!',
  'Sailors say a giant Kraken lives far to the south, and a sea serpent far to the west. I am NOT fishing there.',
];

// Ward the woodcutter chops wood on the way from the village to the mountain.
export const WARD = [
  'Hello there! I am Ward. I chop the wood for every fireplace in Crestview.',
  'See the mountain to the south-east? There is a cave in it. I hear skittering in there... spiders. Big ones.',
  'If you go in, take something to block with. They sell that sort of thing at the forge.',
];

// Winston the wayfinder. King Stuart locked him in a cage in the courtyard of Tulane; once the king
// is beaten you can let him out, and he sails you to Amberfall to choose a subclass.
export const WINSTON = {
  // Before King Stuart is beaten.
  caged: [
    'Psst! You there! I am Winston the wayfinder. I have sailed to every island on the map... and a few that are not.',
    'King Stuart wanted my map to Amberfall. I said no. So he locked me in this cage!',
    'Only the king can open it. Beat King Stuart, and you could let me out. I would be ever so grateful.',
  ],
  // King Stuart is beaten, and you open the cage.
  freed: [
    'The door is open! Oh, my poor legs. Thank you, thank you!',
    'You beat King Stuart AND you set me free. You are a true hero. Let me pay you back.',
    'Far across the sea is a huge island: Amberfall. In the middle is the Hall of Paths. Every hero who goes there chooses a path, and comes back stronger.',
    'My boat is ready. Talk to me whenever you want to sail!',
  ],
  // On the beach of Amberfall, before you've chosen a path.
  isle: [
    'Here we are: Amberfall! Bigger than you thought, eh? Much, much bigger.',
    'Follow the road north to the Hall of Paths, in the middle of the island, and touch the Stone of Paths.',
    'Past the Hall, three roads lead to three villages: Maplewood, Hollowmere and Emberbrook. I hear they could use a hero.',
    'Careful! The monsters out here are tough, and bats come out at night. Stay on the roads if you want a quiet walk.',
  ],
  tripsGreeting: 'Where shall we sail, my friend?',
};

// Master Zach, who taught Master Oak and Master Jackson, lives on the island toward the sunset.
export const ZACH = [
  'Oh! A visitor. Not many people find this island. I am Zach.',
  'Long ago, two young students came to me: a quiet one who loved trees, and one who could not stand still for a single second.',
  'Oak and Jackson! Ha! I taught them everything they know. Well... almost everything.',
  'If you have learned from both of them, then you are my student too. Keep practicing: spin, strike from the sky, and dodge.',
];

// Ollie looks after the save stones.
export const OLLIE = [
  "Hi! I'm Ollie. I look after the save stones. Well... I polish them.",
  'See the glowing crystal? Walk up to it, and it remembers your whole adventure. Every time!',
  "There's one on every island. Even the far-away ones. Even the ones up in the clouds, I heard.",
];

// What side-quest givers say before you've helped the merchant.
export const QUEST_LOCKED = [
  'Oh, hello there! I could really use some help...',
  'But the merchant at the market stall needs you more right now. Go talk to them first, then come back!',
];

// What a villager says while they don't have a new quest for you yet.
export const COME_BACK_LATER = ['Come back a little later. I might need your help again!'];

export const VILLAGER_CHATTER = {
  Clara: [
    'Hello! I grow all the flowers you see around the island.',
    'My secret? Talk to them every morning. And keep the slimes away!',
  ],
  Emi: [
    'I am going to be a famous fisherman one day!',
    'Have you seen the sharks out there? Captain Finn says the water is safe if you keep swimming. I am not so sure.',
  ],
  Hatty: [
    'Back in my day we did not have fancy iron shields. We had a stick! And we liked it!',
    'If you are hungry, Hana bakes the best berry pie on the island.',
  ],
  Eve: [
    'I keep watch over the village, day and night. Well... mostly day.',
    'Be careful after dark. Monsters get stronger at night.',
  ],
  Evie: [
    'I am painting the sea tower! It is so tall I need a very long brush.',
    'Have you been all the way to the top? I hear there are gargoyles.',
  ],
  Julian: [
    'Lovely day for a walk! If you want to look around, drag with the mouse, or press Q and E to turn the camera.',
    'Press C to put the camera right behind you. Handy when you get turned around!',
    'Captain Finn at the dock on the east beach is looking for a brave swimmer.',
  ],
};

// Willowby: a little village north of the road to the dock (six houses round a well). The first
// one stands by the well; the others stroll round the square.
export const WILLOWBY = {
  name: 'Willowby',
  folk: [
    { name: 'Mabel', look: 'grandma', lines: ['Welcome to Willowby! Only six houses, but the friendliest village on the island.', 'Crestview is down the lane and along the road. Say hello to Hana for me!'] },
    { name: 'Tobias', look: 'farmer', lines: ['This island is bigger than people think. I walked all the way round it once. It took me all day!', 'Monsters like the far side of the island. Keep your sword handy out there.'] },
    { name: 'Wren', look: 'kid', lines: ['I am going to be an adventurer like you one day!', 'I found a shell on the beach that sounds like the sea. Want to hear? ...Shhh!'] },
    { name: 'Felix', look: 'sailor', lines: ['I used to sail with Captain Finn. Now I watch the boats from up here.', 'See that tower out at sea? I have never dared to climb it.'] },
    { name: 'Daisy', look: 'painter', lines: ['I planted a willow by every house. That is how Willowby got its name!', 'Well, they are very small willows. Give them a few years.'] },
    { name: 'Rosie', look: 'villager', lines: ['Hana makes the best bread on the island. Do not tell her I said so!', 'At night we all go inside. You should too, when the monsters get stronger.'] },
  ],
};

// The people of Tulane's town: a square of houses on each side of the road up to the castle.
export const TULANE_TOWN = {
  Westgate: [
    { name: 'Agnes', look: 'grandma', lines: ['Welcome to Tulane, the finest kingdom across the sea!', 'The castle is up the road. You cannot miss it: it is the big white thing.'] },
    { name: 'Bertram', look: 'farmer', lines: ['I grow the turnips for the king\'s soup.', 'He says they are too lumpy. I say he should chew more.'] },
    { name: 'Lottie', look: 'kid', lines: ['When I grow up I want to juggle swords!', 'Mum says no. Mum always says no.'] },
    { name: 'Percy', look: 'fisher', lines: ['The currents round Tulane are far too strong to swim.', 'Only ships come and go. Ships from all over the sea!'] },
    { name: 'Ivy', look: 'painter', lines: ['I painted the king once. He said I made his nose too big.', 'So I painted it bigger. I am a very honest painter.'] },
    { name: 'Cedric', look: 'villager', lines: ['Have you seen the old man in the cage, up at the castle? Winston, they call him.', 'They say he knows the way to a faraway island. The king wants his map.'] },
  ],
  Eastgate: [
    { name: 'Hazel', look: 'gardener', lines: ['I keep the castle\'s flowers blue and gold, just how the king likes them.', 'He notices if even one is the wrong color!'] },
    { name: 'Gideon', look: 'guard', lines: ['I am off duty today. That means I am allowed to smile.', 'Smiling is hard work. My face is not used to it.'] },
    { name: 'Millie', look: 'baker', lines: ['Fresh bread for the castle every morning!', 'The king likes his toast very, very crispy. Almost black.'] },
    { name: 'Rupert', look: 'elder', lines: ['When I was a boy, Tulane was a little fishing village.', 'Look at it now: a castle, two squares and a pier! Whatever next?'] },
    { name: 'Tilly', look: 'kid', lines: ['Race you to the castle gate!', '...Hey! Wait for me!'] },
    { name: 'Oswin', look: 'sailor', lines: ['Ships come into Tulane\'s pier from all over the sea.', 'Even Captain Finn, now and then. He always brings fish.'] },
  ],
};

// More of Tulane's people: they stroll up and down the road between the squares.
export const TULANE_STROLLERS = [
  { name: 'Barnaby', look: 'herald', lines: ['Hear ye, hear ye! Nothing has happened today!', 'I shout it anyway. It is my job.'] },
  { name: 'Clementine', look: 'grandma', lines: ['The king was not always so grumpy, you know.', 'When he was little he cried at sad songs. Do not tell him I said so!'] },
  { name: 'Pippa', look: 'kid', lines: ['Did you see the man in the cage? He has the biggest moustache in the world!'] },
  { name: 'Ambrose', look: 'oldMan', lines: ['Tulane\'s shops are the finest across the sea.', 'And the dearest! Bring plenty of coins.'] },
];

// Tulane's merchants (they charge more: COINS.islePrices in config.js). Where each stands: a
// square's market stall spot or blacksmith spot (see IsleVillage).
export const TULANE_SHOPS = {
  market: { name: 'Martha', look: 'baker', town: 'Westgate', spot: 'marketSpot', greeting: 'Bread, apples and pie, fit for a king! And priced for one, too. You can carry 5 things.', bought: 'A fine choice! Press F to eat it when you are hurt.' },
  potions: { name: 'Silas', look: 'oldMan', town: 'Westgate', spot: 'smithSpot', greeting: 'Potions! Lotions! Notions! Quick feet, tough scales and a lucky tail, all brewed in Tulane. Each one lasts five minutes.', bought: 'Drink it down! No, it is not supposed to taste nice.' },
  smith: { name: 'Godfrey', look: 'blacksmith', town: 'Eastgate', spot: 'smithSpot', greeting: 'The royal smith, at your service! Anything the forge in Crestview has, I have too. Royal prices, mind.', bought: 'Forged in Tulane! There is none finer.' },
};

// Tulane's quests: two from Agnes in Westgate, two from Hazel in Eastgate (once you've sailed there).
export const TULANE_QUESTS = {
  locked: ['Hello, dear! Welcome to Tulane.'],
  scrolls: {
    title: 'The Scattered Scrolls',
    text: {
      offer: [
        'Oh, thank goodness, a hero! I look after the royal library, and I left the window open.',
        'A great gust of wind blew six old scrolls right out of it! They are all over the fields round Westgate.',
        'Could you find them for me? If the king finds out, I will be cleaning the moat for a year.',
      ],
      active: ['Six scrolls, tied with blue ribbons. The wind took them out past the houses.'],
      turnIn: ['All six! Not even a little bit muddy. You are a treasure. Here, take these coins.'],
      complete: ['I keep the window shut now. Mostly.'],
    },
  },
  slimes: {
    title: 'Slimes in the Royal Gardens',
    text: {
      offer: [
        'Now there is another problem. Slimes have got into the king\'s gardens. Blue ones, with gold insides!',
        'They eat the flowers and then they wobble about looking pleased with themselves.',
        'Send five of them packing, would you? They live out past the town.',
      ],
      active: ['Five royal slimes. Blue and gold, and very pleased with themselves. Out past the town.'],
      turnIn: ['Five! The gardeners will be dancing in the streets. Well, in the gardens. Here you are.'],
      complete: ['The gardens are safe. Until the slimes come back, anyway. They always do.'],
    },
  },
  flowers: {
    title: 'Gold for the Throne Room',
    text: {
      offer: [
        'The king wants golden flowers in the throne room. Golden ones! As if blue ones were not enough.',
        'They only grow out in the wild grass round Eastgate, and my knees are not what they were.',
        'Could you find six for me? They glow a little, so you will spot them.',
      ],
      active: ['Six golden flowers, out in the grass round Eastgate. They glow!'],
      turnIn: ['Six golden flowers! The king will be so pleased he might even smile. Here are some coins.'],
      complete: ['He did not smile. But his moustache twitched. That is nearly the same.'],
    },
  },
  panthers: {
    title: 'Eyes in the Woods',
    text: {
      offer: [
        'At night I see yellow eyes in the woods past the town. Panthers! Big black ones.',
        'Nobody dares go out to pick the berries any more.',
        'You are brave. Could you chase off four of them?',
      ],
      active: ['Four panthers, in the woods past the town. Look for the glowing yellow eyes.'],
      turnIn: ['Four panthers! You are as brave as they say. Take these coins, and some berries if you like.'],
      complete: ['We are picking berries again. Would you like some? They are a bit squashed.'],
    },
  },
};

export const BAKER = {
  name: 'Hana',
  greeting: 'Fresh from the oven! Food makes you feel better when you are hurt. Press F to eat. You can carry 5 things.',
  bought: 'Enjoy! Press F to eat it when you are hurt.',
};

// Amberfall's shops: a market stall in every village, and a blacksmith in Emberbrook. Everything came
// a long way across the sea, so it costs more than in Crestview (COINS.islePrices in config.js).
export const ISLE_SHOPS = {
  merchants: {
    Maplewood: { name: 'Tamsin', look: 'farmer' },
    Hollowmere: { name: 'Corwin', look: 'fisher' },
    Emberbrook: { name: 'Juniper', look: 'gardener' },
  },
  merchantGreeting: 'Apples, bread and berry pie! It all came a long way across the sea, so it costs more than back home. You can carry 5 things.',
  merchantBought: 'Enjoy! Press F to eat it when you are hurt.',
  smith: {
    name: 'Greta',
    village: 'Emberbrook',
    greeting: 'Everything the forge in Crestview has, I have too! But I carried every bit of it across the sea, so it costs double.',
    bought: 'Hauled all the way across the sea, just for you. Use it well!',
  },
};

// Amberfall's three villages (see PathIsle.js and quest/isleQuests.js). Each has an elder with three
// quests, one after another: a job, a puzzle, then a boss. And a couple of neighbours to chat with.
export const AMBERFALL = {
  villages: [
    {
      name: 'Maplewood',
      elder: 'Rowan',
      look: 'farmer',
      roofs: ['#d9493f', '#e08a2e', '#c9402c'],
      neighbours: [
        { name: 'Fern', look: 'gardener', lines: ['The leaves here are always orange. Always! Even in spring. Nobody knows why.', 'Watch out for the big orange slimes in the meadows. They hop like jelly and hit like a door.'] },
        { name: 'Tobin', look: 'kid', lines: ['I saw a slime wearing a CROWN once. Nobody believes me.', 'It lives somewhere past the houses, where the grass gets squishy.'] },
      ],
      quests: {
        amberSlimes: {
          title: 'Jelly in the Meadows',
          text: {
            offer: [
              'Welcome to Maplewood, traveller! I am Rowan. I would shake your hand, but mine are sticky.',
              'Amber slimes keep rolling out of the meadows and gumming up our paths. Big ones, tough as old boots.',
              'Could you send four of them back to where they came from? You will find them out in the open grass.',
            ],
            active: ['Four amber slimes. They like the open grass, away from the roads. You will hear them before you see them.'],
            turnIn: ['Four! And not even sticky. Well, a little sticky. Take these coins, friend.'],
            complete: ['The paths are clear. For now, anyway. Slimes always come back.'],
          },
        },
        lanterns: {
          title: 'The Lantern Ring',
          text: {
            offer: [
              'There is an old ring of lanterns out past the houses. When all five burn at once, they say the ring gives a gift.',
              'But they are stubborn things. Touch one, and its neighbours change their minds too.',
              'Light all five, if you can. I never could.',
            ],
            active: ['Every lantern you touch flips the ones beside it, too. Think before you touch!'],
            turnIn: ['I saw the glow from my window! All five at once. You are a clever one.'],
            complete: ['The lanterns still glow at night. It makes the whole village feel warmer.'],
          },
        },
        slimeKing: {
          title: 'Gloopus the Slime King',
          text: {
            offer: [
              'Now I know why the slimes keep coming. They have a king! Gloopus, they call him. He wears a crown, and he is as big as a house.',
              'He sits in a clearing beyond the village, making more slimes. Every time you hit him, bits of him break off.',
              'Will you face him? Be careful, friend.',
            ],
            active: ['Gloopus waits in the clearing past the houses. When little slimes splat off him, deal with them too!'],
            turnIn: ['The Slime King is gone! Maplewood owes you everything. Here, it is all I have saved.'],
            complete: ['No more slimes on our doorsteps. Well, fewer. Thank you, hero.'],
          },
        },
      },
    },
    {
      name: 'Hollowmere',
      elder: 'Willa',
      look: 'elder',
      roofs: ['#7a4fd1', '#3f7fd9', '#5a4a9a'],
      neighbours: [
        { name: 'Nell', look: 'grandma', lines: ['We lock our doors when the sun goes down. The bats come out, you see.', 'Little ones, mostly. But there is one that is not little at all.'] },
        { name: 'Otis', look: 'fisher', lines: ['Our old bells used to ring every evening. Now they just hang there.', 'Low to high, my grandpa used to say. Low to high.'] },
      ],
      quests: {
        nightBats: {
          title: 'Night Watch',
          text: {
            offer: [
              'Good day. I am Willa, the oldest person in Hollowmere. Probably the oldest on the whole island.',
              'When night falls, bats pour out of the dark and flap round the meadows. Nobody can sleep for the squeaking!',
              'Wait for the dark, then chase five of them off. They are quick, but one good hit will do.',
            ],
            active: ['The bats only come out at night. Wait for the sun to set, then listen for the flapping.'],
            turnIn: ['It was so quiet last night, I slept like a baby. Thank you, dear.'],
            complete: ['A few bats still come, but they keep their distance now.'],
          },
        },
        bells: {
          title: 'The Old Bells',
          text: {
            offer: [
              'Out in the meadow there is a frame with four old bells. Long ago they rang every evening, in just the right order.',
              'The rhyme went: "From the deepest voice to the smallest squeak." Ring them wrong, and they go quiet again.',
              'Will you make them sing?',
            ],
            active: ['"From the deepest voice to the smallest squeak." The big bells have the deep voices.'],
            turnIn: ['I heard them! After all these years! You have made an old woman very happy.'],
            complete: ['The bells ring every evening again, just like when I was a girl.'],
          },
        },
        batQueen: {
          title: 'Duskwing the Bat Queen',
          text: {
            offer: [
              'The bats have a queen: Duskwing. Her wings are wider than a cart, and she has a silver crown.',
              'She roosts in the meadow beyond the houses. When she is angry, she calls her bats to help her.',
              'If she is gone, the bats will give up. Will you do it?',
            ],
            active: ['Duskwing roosts beyond the houses. Keep moving when her bats come!'],
            turnIn: ['Duskwing is beaten! Hollowmere can sleep in peace. Take this, with all our thanks.'],
            complete: ['The nights are peaceful now. Well, peaceful-ish.'],
          },
        },
      },
    },
    {
      name: 'Emberbrook',
      elder: 'Bram',
      look: 'villager',
      roofs: ['#2fa36b', '#e08a2e', '#3f8a45'],
      neighbours: [
        { name: 'Poppy', look: 'painter', lines: ['Golden acorns! They fall from the old trees round here. They are lucky, you know.', 'Or maybe they just look lucky. Same thing.'] },
        { name: 'Hugo', look: 'guard', lines: ['There is something big and made of stone sleeping past the houses. I do not go that way.', 'Sometimes the ground shakes. I do not like it when the ground shakes.'] },
      ],
      quests: {
        goldenAcorns: {
          title: 'Golden Acorns',
          text: {
            offer: [
              'Now that the ground has stopped shaking, I can get back to my acorns. Golden ones, to be exact.',
              'The Colossus shook six of them out of the old trees. They are lying in the grass all round the village.',
              'Bring them back and I will make it worth your while.',
            ],
            active: ['Six golden acorns, scattered round Emberbrook. They shine in the grass.'],
            turnIn: ['All six! Look at them shine. Here are some coins, as promised.'],
            complete: ['I have planted one. In a hundred years it will be a very lucky tree.'],
          },
        },
        chimes: {
          title: 'The Chime Stones',
          text: {
            offer: [
              'There are four colored stones out in the meadow, round an old pillar. They sing, if you know how.',
              'Touch the pillar, and the stones play a little tune. Then step on them and play it back.',
              'I can never remember the tune past the second note. Maybe you can.',
            ],
            active: ['Touch the pillar, watch the stones light up, then step on them in the same order.'],
            turnIn: ['I heard the whole tune from here! What a memory you have.'],
            complete: ['I hum that tune all day now. Everyone is getting quite tired of it.'],
          },
        },
        colossus: {
          title: 'The Amber Colossus',
          text: {
            offer: [
              'Ho there! Bram is the name. Do you feel the ground shaking? That is the Amber Colossus: an old stone giant, older than the village. It has woken up!',
              'When it raises its fists, a big red circle glows on the ground. Get out of that circle, quick!',
              'It sleeps in the meadow past the houses. Please, stop it before it walks into Emberbrook.',
            ],
            active: ['The Colossus is past the houses. When the ground glows red, run!'],
            turnIn: ['The ground has stopped shaking! You beat a giant made of stone! Take this, and our thanks.'],
            complete: ['Emberbrook is safe, thanks to you. We have named a street after you. Well, a path.'],
          },
        },
      },
    },
  ],
};

// Amberfall's dungeons (see world/Dungeon.js): Ida the explorer, at the Hall of Paths, sends you
// down each one in turn. Their rooms are in world/dungeonLayouts.js.
export const DUNGEON_TEXT = {
  ida: {
    name: 'Ida',
    locked: [
      'Oh, hello! I am Ida. I explore the old places under the ground, and Amberfall is full of them!',
      'Choose your path at the Stone of Paths first. Then come back and talk to me: I could use a hero.',
    ],
  },
  // Shown the first time you walk into a room.
  hints: {
    fight: 'The doors slam shut! Defeat every monster to open them.',
    blocks: 'Push the stone blocks onto the glowing plates: stand next to a block and press T. Stuck? Pull the lever by the door.',
    braziers: 'Light every brazier with T, quick! Each one only burns for a little while.',
    beams: 'Turn the mirrors with T to bend the beam of light onto the sunstone.',
  },
  mine: {
    name: 'the Old Amber Mine',
    door: 'Press T to go down into the Old Amber Mine',
    quest: {
      title: 'The Old Amber Mine',
      objective: 'Explore the Old Amber Mine, out past Maplewood, and find the treasure at the bottom',
      text: {
        offer: [
          'Oh, hello! I am Ida. I explore the old places under the ground, and Amberfall is full of them!',
          'Out past Maplewood, in the west, there is an old amber mine. The miners left in a hurry, long ago. Something big scared them away.',
          'Go down and find what they left at the very bottom. Push, fight, think! I will wait right here.',
        ],
        active: ['The Old Amber Mine is out past Maplewood, in the west. Look for the stone doorway in the rocks.'],
        turnIn: ["You found the miners' treasure! And you met Old Rumble?! Ha! Here, you have earned this."],
        complete: ['I am writing all about the mine in my book. You are in it, of course.'],
      },
    },
  },
  caves: {
    name: 'the Echo Caves',
    door: 'Press T to go down into the Echo Caves',
    quest: {
      title: 'The Echo Caves',
      objective: 'Explore the Echo Caves, out past Hollowmere, and find the treasure at the bottom',
      text: {
        offer: [
          'Next: the Echo Caves, out past Hollowmere in the north. Shout in there and the caves shout back!',
          'They say a spider queen lives at the very bottom, sitting on a pile of treasure. Spiders do love shiny things.',
          'Bring a light. Well, light the braziers. You will see.',
        ],
        active: ['The Echo Caves are out past Hollowmere, in the north.'],
        turnIn: ['Queen Skitter, beaten! And all that treasure! You are braver than I am. Here.'],
        complete: ['I still hear echoes when I close my eyes. Echoes... echoes...'],
      },
    },
  },
  vault: {
    name: 'the Sunstone Vault',
    door: 'Press T to go down into the Sunstone Vault',
    quest: {
      title: 'The Sunstone Vault',
      objective: 'Explore the Sunstone Vault, out past Emberbrook, and find the treasure at the bottom',
      text: {
        offer: [
          'The last one is the oldest place on Amberfall: the Sunstone Vault, out past Emberbrook in the east.',
          'The first people of Amberfall kept their sunstones there. Bend the light onto a sunstone, and the doors open.',
          'And a great golden panther guards the treasure, they say. Be careful!',
        ],
        active: ['The Sunstone Vault is out past Emberbrook, in the east.'],
        turnIn: ['Goldfang, beaten! And the treasure of the sunstones! You are the greatest explorer Amberfall has ever seen. Well, after me.'],
        complete: ['Three dungeons! I think I need a nap. A long one.'],
      },
    },
  },
};
