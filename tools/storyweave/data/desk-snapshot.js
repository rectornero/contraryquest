/* The Dex · Contrary Quest as it was at 2027-01-01T11:29Z (read by a Claude session; live: https://claude.ai/artifact/BK7x5xMzXDW3hRE9GDGofi),
   plus what is left on the old Guild Master's Desk (https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY). */
window.SW_DESK = {
 "old": {
  "at": "2027-01-01T10:08Z",
  "desk": "https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY",
  "decisions": [
   {
    "id": "2026-12-07-licensing-crew-redesign",
    "subject": "Crew designs and the Popular Fantasy Character Pack",
    "topic": "Licensing",
    "office": "licensing",
    "question": "Should the ten crew designs closest to the bought character pack be redesigned?",
    "context": "On 10 Nov you asked whether the main crew is safe to release, because their designs grew from the Popular Fantasy Character Pack (Yutaro Tsuyuki) that you bought. Verdict: the game is safe, since the pack allows edits inside an RPG Maker game and the credit \"(C) Yutaro Tsuyuki\" is already on the credits page. Seven designs are clearly our own (Nero, Jimmy, Jesse, Alfred, Martin, Elisebeth, Wilhelm). Ten still share their source's colours and signature costume or prop (Zephir, Aria, Laura, Charlotte, Matilda, Nadir, Mara, Wilfred, Friedrich, Asha), so they are locked for merch, a sold artbook or manga, another engine, or free reuse by others. This question was asked as a card in the old office thread and never answered; it moves here now. Pictures side by side: licensing/crew-check-2026-11-10/ and register section 6.",
    "options": [
     {
      "consequence": "They stay as they are, licensed inside RPG Maker games with the credit, and stay locked for merch, artbooks, manga and other engines.",
      "label": "Keep them for the game"
     },
     {
      "consequence": "Character Design gives each a new colour scheme and signature item, so all 17 are fully ours for any use. This means new sheets and busts.",
      "label": "Redesign all ten"
     },
     {
      "consequence": "Only the closest one changes now. The other nine stay locked outside the game until you decide.",
      "label": "Redesign Zephir only"
     }
    ],
    "recommended": 0,
    "reason": "The game is covered either way. A redesign only matters if you plan merch, a sold artbook or manga, or a move off RPG Maker.",
    "heldNote": "Nothing waits on this. Until you answer, the ten stay as they are in the game and stay locked outside it.",
    "createdAt": "2026-12-07T19:36:00Z",
    "reserve": "safety"
   }
  ],
  "requests": [
   {
    "id": "2026-11-02-desk-companions",
    "title": "Your desk companions: who sits with you at the desk",
    "office": "management",
    "why": "You asked for a set of characters you can actively engage with, drawn from Contrary Quest and Liminal Outliers. Their look, their jobs and how you talk to them are linked choices, so they come as one request. I'm starting from the Contrary Quest side; nothing is drawn or final until you answer and send me your aesthetic ideas and the Liminal Outliers notes.",
    "summary": "My proposal: each companion hosts one part of the desk (speaks in that drawer and guides you), and you can open a short chat with any of them. Bianca and Laura already work this way; the rest would join them.",
    "items": [
     {
      "id": "role",
      "options": [
       {
        "consequence": "Each companion lives in one part of the desk, comments on what's there and explains it. No extra token cost.",
        "label": "A host for one drawer"
       },
       {
        "consequence": "A Talk button opens a short chat in their voice, on this page. Each chat uses a little Claude time.",
        "label": "Someone you can talk to"
       },
       {
        "consequence": "Hosts in their drawers, plus a Talk button on each. Chats stay short and are off until you switch them on.",
        "label": "Both"
       }
      ],
      "q": "What should a companion be?",
      "reason": "You asked for characters you can actively engage with; hosting gives them a reason to exist, the chat makes them engaging, and it stays cheap if chats are short.",
      "recommended": 2,
      "required": true,
      "type": "choice"
     },
     {
      "help": "My first pairing of characters and desk jobs. Pick the ones you like; you can rename the jobs in the note.",
      "id": "cast",
      "options": [
       {
        "consequence": "She already rules the ledger: token dials and costs",
        "label": "Laura · the Counting Room"
       },
       {
        "consequence": "Too lazy to look every day, so once a week he reads all your projects in one hyperfocused sitting",
        "label": "Zephir · Company-Wide Awareness"
       },
       {
        "consequence": "Too outgoing for safety: gets every office talking at the table",
        "label": "Mara · Meetings"
       },
       {
        "consequence": "Calm and precise: turns a crossroads into clean questions",
        "label": "Elisebeth · Feedback Requests"
       },
       {
        "consequence": "The priest who isn't holy hears the testers' confessions",
        "label": "Martin · the Testers' Table"
       },
       {
        "consequence": "Reliable and brave: keeps the sigils and the roll-back key",
        "label": "Wilfred · Coworkers' seats"
       },
       {
        "consequence": "Translates your Italian, grudgingly, and never admits she enjoys it",
        "label": "Charlotte · Quill translation"
       },
       {
        "consequence": "The comic duo tries ideas in pencil and gets lost on the trails",
        "label": "Jimmy and Jesse · the Map Room"
       }
      ],
      "q": "Which Contrary Quest characters should take a seat?",
      "type": "multi"
     },
     {
      "guide": [
       "Same Storybook ink as the game, or a different look for the desk?",
       "Age and vibe (Bianca is a young girl: is that the pattern?)",
       "Desk outfits: guild clothes, office clothes, their game outfits?",
       "How the Liminal Outliers characters should sit next to them"
      ],
      "help": "Optional, but it shapes everything: write it the way it comes.",
      "id": "look",
      "long": true,
      "q": "Your aesthetic ideas for the set",
      "type": "open"
     },
     {
      "guide": [
       "What Liminal Outliers is (a game, a story, a world?)",
       "Each character: name, personality, look",
       "Which of them you'd like at the desk"
      ],
      "help": "I don't have it in this project. Names, who they are, the tone, and where I can read more (a link, or a file in the Quill).",
      "id": "lo",
      "long": true,
      "q": "Tell me about Liminal Outliers and its characters",
      "type": "open"
     },
     {
      "hi": "Full theatre",
      "id": "voice",
      "lo": "Quiet and practical",
      "max": 5,
      "min": 1,
      "q": "How much personality in their lines?",
      "type": "scale"
     },
     {
      "id": "where",
      "options": [
       {
        "consequence": "They stay in this guild hall.",
        "label": "Contrary Quest only"
       },
       {
        "consequence": "The same set travels to your other projects' desks, each in that project's dress.",
        "label": "Every project's desk"
       }
      ],
      "q": "Only this desk, or every desk?",
      "reason": "You said they should help with \"this project and more\".",
      "recommended": 1,
      "type": "choice"
     }
    ],
    "createdAt": "2026-11-02T18:40:00Z",
    "priority": 0
   }
  ],
  "reviews": [
   {
    "id": "godot-art-sample-2026-12-13",
    "title": "Art sample: our cast in Fourleaves (5 pictures)",
    "office": "art",
    "kind": "art",
    "summary": "Five sample pictures for the Godot rebuild, made only from our own approved Starchasers sheets: busts of Nero, Mirta the hunter and Laura, a Fourleaves village map piece, and Nero's walking sprite (already cut to true pixels). Say which are right and what to change before any batch. One known fix: the sprite's jerkin opens on bare skin in the front view.",
    "link": "https://claude.ai/artifact/5D3KFaU9jZtH3HikHag79r",
    "createdAt": "2026-12-13T18:09:00Z"
   },
   {
    "id": "manga-test-pages",
    "title": "Manga test pages: The Rescue at Forest Spring",
    "office": "manga",
    "kind": "manga",
    "summary": "Three comic pages of the Episode 1 scene where Nero \"rescues\" Mirta from a giant forest stag who overacts the villain, drawn in the game's ink-and-watercolour style. Does this look and pacing work for Contrary Quest comics? Tell me what to change, or which scene to draw next.",
    "link": "https://claude.ai/artifact/CZXpwdG73TxyKTZXPMHYd8",
    "createdAt": "2026-10-29T09:08:00Z"
   },
   {
    "id": "build-ep3-install",
    "title": "Episode 3: The Town of Water, installed",
    "office": "build",
    "kind": "build",
    "summary": "Nine new maps: River Landing, Seaside Road, Coast Village, Road of Tides, Seaside Cove, Enetia, Undercanal 1 and 2, and Port Town Loft. New systems: the tide clock with Laura's Tide Table, the canal lock wheels (which can flood the café), the lamp choir, mending nets, café dates with Lucia's order card and foam reading, Pia's 40 cats, Charlotte's exam, the Regatta bench, the Break rescue ferry on Old Brine, the Undertow fight, and the ledger summary page. To play: after the Ep 2 ending, walk into the guild hall. A headless run covered the whole episode, card to save. Backup: Desktop\\Claude\\ContraryQuest\\backup-ep3-2026-10-27.",
    "createdAt": "2026-10-27T18:40:00Z"
   },
   {
    "id": "build-episode-2",
    "title": "Episode 2: Gildmark (installed)",
    "office": "build",
    "kind": "build",
    "summary": "Gildmark is on your PC (steps 6000 to 6900). Finish Episode 1, then walk out of the east exit of Forest Trail 3 for the Episode 2 card. Laura joins, the ledger opens at 11,406 G, and the Break plays on the Ep 1 maps. Undo: copy Desktop\\Claude\\ContraryQuest\\backup-ep2-2026-10-27 back into the game folder.",
    "link": "",
    "createdAt": "2026-10-27T16:40:00Z"
   },
   {
    "id": "story-ep3",
    "title": "Episode 3 script: The Town of Water",
    "office": "story",
    "kind": "script",
    "summary": "Enetia: Charlotte and Wilhelm join by breaking a gondola, café dates, the lamp choir, Old Brine and the third crystal, the Regatta Break, Alfred's party arrives and the prince gets the credit. 18 small systems.",
    "link": "https://claude.ai/artifact/66LNgETMt6L5DVQ6dfkMcd#scripts",
    "createdAt": "2026-10-27T16:40:00Z"
   },
   {
    "id": "articles-desk-article",
    "title": "Article: One desk for the producer",
    "office": "articles",
    "kind": "article",
    "summary": "The TZERØ devlog post about this desk: seven offices, one producer, the writs, the three rules (single input, standing authorization, least-privilege PC access) and the devlog that writes itself. No story spoilers.",
    "link": "https://claude.ai/artifact/KNGGJ6auznt15RbuYaYepm",
    "createdAt": "2026-10-27T16:10:00Z"
   },
   {
    "id": "story-ep2",
    "title": "Episode 2 script: Gildmark",
    "office": "story",
    "kind": "script",
    "summary": "Gildmark, Laura and the ledger, the first job and payday, the first rebuild, the first Abyss Break with Laura in the field, Jimmy and Jesse stealing the guild sign. About 200 gabs and 19 small systems.",
    "link": "/mnt/project-files/ContraryQuest/story/ep2/README.md",
    "createdAt": "2026-10-27T15:20:00Z"
   },
   {
    "id": "trilogy-article",
    "title": "The Contrary Quest Trilogy article",
    "office": "story",
    "kind": "article",
    "summary": "Internal dev article on CQ1, CQ2 and CQ3, with spoilers in blurred boxes. Covers are placeholders until ChatGPT's image limit resets.",
    "link": "https://claude.ai/artifact/Q2UAttBVEuff8CFkCbXLmo",
    "createdAt": "2026-10-27T14:56:00Z"
   },
   {
    "id": "animation-codex",
    "title": "Animation Pack 1",
    "office": "animation",
    "kind": "codex",
    "summary": "16 Storybook ink effects, 15 ink emote balloons (5 new), living busts that react to moods, cutscene acting, ambience and ink-blot transitions, previewed live on your art.",
    "link": "https://claude.ai/artifact/9qauCmwkLoqJXsPN4GzoMp",
    "createdAt": "2026-10-27T14:55:00Z"
   },
   {
    "id": "book-of-systems",
    "title": "The Book of Systems",
    "office": "systems",
    "kind": "codex",
    "summary": "A book of how every game mechanic works, with pictures from the game. It covers rebuilding the guild and the town, Laura's ledger and the debt, the meter that fills when Nero slacks off, friendships shown as bars, each character's flaw in battle and their team-up attacks, retrying a lost fight, talking monsters down, the two fight styles, trials and puzzles, the tears in the world, and Episode 3's new mechanics. Is it clear, and is anything missing?",
    "link": "https://claude.ai/artifact/VQckLnRQVjQFk9tyeM8KmL",
    "createdAt": "2026-10-27T14:54:00Z"
   },
   {
    "id": "book-of-screens",
    "title": "The Book of Screens",
    "office": "ui",
    "kind": "codex",
    "summary": "The book of all the game's menu screens, with pictures taken from the game: the title screen, the main menu shaped like a book, friendships drawn as red threads with knots, Laura's account book, the speech and thought bubbles, the meter that fills when the party nags you to get on with the quest, and two Episode 3 screens (the café date and Laura's hidden page). Pages marked Proposal are ideas, not built yet.",
    "link": "https://claude.ai/artifact/VigTHxGZBZRRVCVRhyo315",
    "createdAt": "2026-10-27T14:53:00Z"
   },
   {
    "id": "ep1-playtest",
    "title": "Play Episode 1",
    "office": "build",
    "kind": "build",
    "summary": "Installed on your PC with the UI, Animation and Systems plugins. Load an end-of-slice save and sleep after the Day 3 festival. Headless tests passed, but nobody has played it yet. Backup: backup-ep1-2026-10-27.",
    "link": "",
    "createdAt": "2026-10-27T14:52:00Z"
   },
   {
    "id": "story-chronicle",
    "title": "Story picks in The Contrary Chronicle",
    "office": "story",
    "kind": "codex",
    "summary": "The whole story as an in-world book. Every story pick has keep and change buttons with a note margin; chapter IX lists them all.",
    "link": "https://claude.ai/artifact/66LNgETMt6L5DVQ6dfkMcd",
    "createdAt": "2026-10-27T14:51:00Z"
   }
  ],
  "notices": []
 },
 "decisions": [
  {
   "id": "cq-title",
   "num": 1,
   "topic": "Studio",
   "office": "Office",
   "question": "Keep the title “Contrary Quest: (Not) Heroes”?",
   "context": "You picked it on 18 Dec. The direction doc asked whether the Starchasers name should carry over to the fantasy game instead.",
   "options": [
    {
     "consequence": "The sunset name and the new game don't mix; the website and channel use (Not) Heroes.",
     "label": "Keep (Not) Heroes"
    },
    {
     "consequence": "The fantasy game takes the name; old Starchasers pages need a clear note that the space game is sunset.",
     "label": "Carry the Starchasers name over"
    }
   ],
   "recommended": 0,
   "reason": "A clean name keeps the sunset game and the new one apart for players and press.",
   "link": "https://claude.ai/artifact/ASdo2hLxdw9qy7BhdwT5Gx",
   "linkLabel": "Direction doc",
   "createdAt": "2026-12-30T14:00:00Z"
  },
  {
   "id": "cq-abyss",
   "num": 5,
   "topic": "Story",
   "office": "Office",
   "question": "How do dad's Abyss machine and the new summon gate relate?",
   "context": "In canon the Abyss feeds a gacha machine and dad slowly recovers from it (one moment of recognition in Ep 6). The direction doc's pick assumed no game system would use gacha, but your 11:08 brief keeps an in-world summon gate. So the question is how the two sit side by side.",
   "options": [
    {
     "consequence": "Dad's machine belongs to the Abyss; the gate is a fair guild tool with no money and no Abyss in it. Dad's story stays one person's recovery.",
     "label": "Separate"
    },
    {
     "consequence": "The gate is a tamed piece of the Abyss that the party learns to use safely; dad's story and the gate echo each other.",
     "label": "Same source, tamed"
    },
    {
     "consequence": "Dad's story changes; the Abyss stays only as the threat to both worlds.",
     "label": "Drop the machine thread"
    }
   ],
   "recommended": 0,
   "reason": "It keeps the recovery story warm and personal and keeps the gate free of any shadow, which suits a positive game.",
   "link": "https://claude.ai/artifact/ASdo2hLxdw9qy7BhdwT5Gx",
   "linkLabel": "Direction doc",
   "createdAt": "2026-12-30T14:00:00Z"
  },
  {
   "id": "cq-heart",
   "num": 10,
   "topic": "Systems",
   "office": "Office",
   "question": "What happens to Heart, the stamina from Starchasers?",
   "context": "In Starchasers, Heart paid for level-ups, festivals and crew games, with a cap. A cap sits badly in a hard game with free retries.",
   "options": [
    {
     "consequence": "Heart becomes a warmth or friendship meter with no cap and no waiting.",
     "label": "Drop the cap, keep the name"
    },
    {
     "consequence": "Level-ups and crew games use other things; the name retires.",
     "label": "Drop Heart"
    },
    {
     "consequence": "Heart keeps its cap and its jobs.",
     "label": "Keep it as it was"
    }
   ],
   "recommended": 0,
   "reason": "No waiting and no timers fits the game, and the name still means something warm.",
   "link": "https://claude.ai/artifact/ASdo2hLxdw9qy7BhdwT5Gx",
   "linkLabel": "Direction doc",
   "createdAt": "2026-12-30T14:00:00Z"
  },
  {
   "id": "cq-live-service",
   "num": 21,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Is Contrary Quest a single-player game sold in chapters, or does it lean live service?",
   "context": "On 30 Dec you said a banner buying system is only worth considering if the game leans live service, and left it to be decided. Nothing waits on this today; it shapes the summon gate's economy and how chapters ship.",
   "options": [
    {
     "consequence": "Each chapter is a finished paid part. The summon gate is earned in play only, and no banner buying is ever built.",
     "label": "Single player, sold in chapters"
    },
    {
     "consequence": "Chapters keep coming as updates, and a fair banner buying system can be designed later under the studio's rules.",
     "label": "Lean live service"
    },
    {
     "consequence": "Build Chapter 1 as single player and keep the door open; the gate's economy stays simple until then.",
     "label": "Decide after Chapter 1"
    }
   ],
   "recommended": 0,
   "reason": "It matches the hard, no-auto-play, everything-a-discovery game you described, and it keeps money away from chance.",
   "createdAt": "2026-12-30T14:00:00Z"
  },
  {
   "id": "cq-artists",
   "num": 24,
   "topic": "Art sources & licences",
   "office": "Office",
   "question": "Which artists make up the look, and how many?",
   "context": "Picked so far: the Popular Fantasy Character Pack (Yutaro Tsuyuki) for people, Aekashics for monsters, REFMAP for maps. Fewer artists means one look; creatures later need many pictures in one style.",
   "options": [
    {
     "consequence": "People from the pack, monsters from Aekashics, maps from REFMAP. New characters only from these or hand drawing.",
     "label": "Stop at these three"
    },
    {
     "consequence": "Choose a fourth artist for NPCs and creatures when that layer starts, by how well the look matches.",
     "label": "Add one more later"
    },
    {
     "consequence": "Invite artists to apply once Chapter 1 has a shape.",
     "label": "Open call"
    }
   ],
   "recommended": 0,
   "reason": "It keeps one look and costs nothing now; a fourth artist can still join when creatures start.",
   "link": "https://claude.ai/artifact/ASdo2hLxdw9qy7BhdwT5Gx",
   "linkLabel": "Direction doc",
   "createdAt": "2026-12-30T14:00:00Z"
  },
  {
   "id": "cq-mech-033",
   "num": 33,
   "topic": "Systems",
   "office": "Office",
   "question": "Do fights give EXP?",
   "context": "The old CQ pillar says the party never gets strong, the player gets good. Growth is random per stat (decided), so EXP decides how much grinding can replace skill.",
   "options": [
    {
     "consequence": "Every win gives EXP, so extra fights always make the party stronger.",
     "label": "Every fight"
    },
    {
     "consequence": "The first win against each kind of foe gives EXP; repeats give loot only, so grinding helps little.",
     "label": "First win per foe kind"
    },
    {
     "consequence": "Levels come from story steps and quests; fights give loot and Bestiary notes.",
     "label": "No EXP from fights"
    }
   ],
   "recommended": 1,
   "reason": "Fights stay worth taking, but no one can grind past a hard boss, which keeps the player-gets-good pillar.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-034",
   "num": 34,
   "topic": "Systems",
   "office": "Office",
   "question": "Do beaten foes come back on the map?",
   "context": "On-map foes disappear when beaten (self switch A). A map that stays empty is calm; one that refills lets you farm.",
   "options": [
    {
     "consequence": "A beaten foe is gone for good; maps get quieter as you clear them.",
     "label": "Never"
    },
    {
     "consequence": "All foes return after a night's sleep.",
     "label": "After you sleep"
    },
    {
     "consequence": "Small roaming foes come back after sleep; placed story and guard fights stay beaten.",
     "label": "Roamers return, set fights never"
    }
   ],
   "recommended": 2,
   "reason": "Gathering trips still have a little life, and every placed fight keeps its meaning.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-035",
   "num": 35,
   "topic": "Systems",
   "office": "Office",
   "question": "How do foes move on the map?",
   "context": "Fights start by touch. Foe habits are decided; this is about how they walk before the touch.",
   "options": [
    {
     "consequence": "Every foe walks a set path you can learn.",
     "label": "Fixed patrols"
    },
    {
     "consequence": "Foes notice you nearby and follow you.",
     "label": "Chase when close"
    },
    {
     "consequence": "Each foe kind has its own way: some patrol, some chase, some sleep until bumped.",
     "label": "By habit"
    }
   ],
   "recommended": 2,
   "reason": "Reading a foe's habit before the fight is the same skill as reading it in the fight.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-036",
   "num": 36,
   "topic": "Systems",
   "office": "Office",
   "question": "Who acts first when a fight starts?",
   "context": "Touch encounters can start from any side. A rule here makes sneaking up on foes mean something.",
   "options": [
    {
     "consequence": "Touching a foe from behind gives your side the first phase; being caught from behind gives it to them.",
     "label": "Who touched from behind"
    },
    {
     "consequence": "The party always starts.",
     "label": "Always your side"
    },
    {
     "consequence": "Foes always start, so you plan around their first move.",
     "label": "Always the foes"
    }
   ],
   "recommended": 0,
   "reason": "It rewards watching the map, and lets a careless step cost you without a random roll.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-037",
   "num": 37,
   "topic": "Systems",
   "office": "Office",
   "question": "How many skills does a character bring into a fight?",
   "context": "The battle test uses a fixed set: Attack, one skill, one ult, Guard. The full game needs a rule as characters learn more.",
   "options": [
    {
     "consequence": "Each character always has the same four; new skills replace old ones.",
     "label": "Fixed four buttons"
    },
    {
     "consequence": "Characters learn many skills and you choose four before leaving town.",
     "label": "Pick four from what you know"
    },
    {
     "consequence": "Every learned skill is in the fight menu.",
     "label": "Everything learned"
    }
   ],
   "recommended": 1,
   "reason": "Choosing a small set is where a hard game lets you outthink it, and menus stay short.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-038",
   "num": 38,
   "topic": "Systems",
   "office": "Office",
   "question": "How does the ult fill up?",
   "context": "Each character has one ult with its cut-in picture.",
   "options": [
    {
     "consequence": "The ult meter fills as the character deals and takes damage.",
     "label": "Hits given and taken"
    },
    {
     "consequence": "Ready from the start, usable once each fight.",
     "label": "Once per fight"
    },
    {
     "consequence": "Fills when the character guards, heals or shields a friend.",
     "label": "Helping friends"
    }
   ],
   "recommended": 2,
   "reason": "It rewards teamwork, which is the heart of the weakness pillar, and keeps ults from firing on turn one.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-039",
   "num": 39,
   "topic": "Systems",
   "office": "Office",
   "question": "What do skills cost?",
   "context": "RPG Maker MV uses MP by default. Costs change how long you can explore before going home.",
   "options": [
    {
     "consequence": "Classic MP that carries between fights.",
     "label": "MP, refilled by rest"
    },
    {
     "consequence": "A meter starts empty every fight and builds as you act.",
     "label": "Fills during each fight"
    },
    {
     "consequence": "No points; each skill waits a few phases after use.",
     "label": "Cooldowns"
    }
   ],
   "recommended": 2,
   "reason": "Cooldowns are easy to read on the grid, and every fight starts fair without potion chores.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-040",
   "num": 40,
   "topic": "Systems",
   "office": "Office",
   "question": "How far does each character move on the grid?",
   "context": "Starchasers used Speed for movement (Speed divided by 20).",
   "options": [
    {
     "consequence": "Faster characters move more tiles, as in Starchasers.",
     "label": "By Speed"
    },
    {
     "consequence": "Everyone moves three tiles.",
     "label": "Same for all"
    },
    {
     "consequence": "Each phase a character either moves far or acts, never both.",
     "label": "Move or act"
    }
   ],
   "recommended": 0,
   "reason": "Speed then has a clear job and each character feels different on the map.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-041",
   "num": 41,
   "topic": "Systems",
   "office": "Office",
   "question": "Carry Starchasers' flat special tiles into MV fights?",
   "context": "Starchasers had flat, coherent patches of special ground (no height steps). MV maps can mark tiles by region.",
   "options": [
    {
     "consequence": "Bushes hide, shallow water slows, high grass blocks sight; each shown plainly.",
     "label": "Yes, a few kinds"
    },
    {
     "consequence": "Special ground only where a boss fight is built around it.",
     "label": "Boss arenas only"
    },
    {
     "consequence": "All ground is the same in fights.",
     "label": "No special tiles"
    }
   ],
   "recommended": 0,
   "reason": "The map itself becomes a tool, which fits fights that happen on the real tiles.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-042",
   "num": 42,
   "topic": "Systems",
   "office": "Office",
   "question": "How do you leave a fight?",
   "context": "Antiheroes running from the main quest should be good at running. Bosses are the exception either way.",
   "options": [
    {
     "consequence": "A menu command tries to flee.",
     "label": "Flee button"
    },
    {
     "consequence": "Reach the edge of the fight area and that character escapes; everyone out ends the fight.",
     "label": "Walk off the edge"
    },
    {
     "consequence": "A flee button for quick exits, and the edge for a clean escape with no penalty.",
     "label": "Both"
    }
   ],
   "recommended": 1,
   "reason": "Escaping becomes a small puzzle of its own, and it fits the theme of running toward a happy life.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-043",
   "num": 43,
   "topic": "Systems",
   "office": "Office",
   "question": "Where does the Second Chance put you back?",
   "context": "Retries are free (decided). This is only about the spot you return to.",
   "options": [
    {
     "consequence": "The same fight begins again.",
     "label": "Start of the fight"
    },
    {
     "consequence": "You stand just before the foe, free to change gear or skills.",
     "label": "A few steps before"
    },
    {
     "consequence": "Each time, pick either one.",
     "label": "Your choice"
    }
   ],
   "recommended": 2,
   "reason": "Some players want to try again at once, others want to prepare; both are free.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-044",
   "num": 44,
   "topic": "Systems",
   "office": "Office",
   "question": "How many characters fight at once?",
   "context": "MV's default party is four. The story sometimes splits the group.",
   "options": [
    {
     "consequence": "Smaller, tighter fights.",
     "label": "Three"
    },
    {
     "consequence": "MV's default, four on the grid.",
     "label": "Four"
    },
    {
     "consequence": "Four as the rule; some chapters send a smaller group.",
     "label": "Four, fewer when the story says"
    }
   ],
   "recommended": 2,
   "reason": "Four gives room for pairs to work together; story splits keep it scrappy.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-045",
   "num": 45,
   "topic": "Systems",
   "office": "Office",
   "question": "Do characters on the bench still grow?",
   "context": "Freedom is the core value, so swapping people should not feel like a loss.",
   "options": [
    {
     "consequence": "Only fighters grow.",
     "label": "No"
    },
    {
     "consequence": "Bench members get half.",
     "label": "Half"
    },
    {
     "consequence": "The whole party grows together.",
     "label": "Fully"
    }
   ],
   "recommended": 2,
   "reason": "Nobody is punished for playing with favourites or trying someone new.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-046",
   "num": 46,
   "topic": "Systems",
   "office": "Office",
   "question": "Can you swap a character during a fight?",
   "context": "Party changes happen in menus today.",
   "options": [
    {
     "consequence": "The four who start, finish.",
     "label": "No"
    },
    {
     "consequence": "One swap with the bench each fight.",
     "label": "Once per fight"
    },
    {
     "consequence": "Swap whenever, but the character coming in waits a phase.",
     "label": "Any time, costs the action"
    }
   ],
   "recommended": 2,
   "reason": "It keeps the whole party useful, with a real cost so it stays a choice.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-047",
   "num": 47,
   "topic": "Systems",
   "office": "Office",
   "question": "How do foe weaknesses work?",
   "context": "MV supports classic elements. Discovery is a pillar.",
   "options": [
    {
     "consequence": "Fire, ice, thunder and the rest, as in most RPGs.",
     "label": "Classic elements"
    },
    {
     "consequence": "No weaknesses; foe habits carry the fights.",
     "label": "None"
    },
    {
     "consequence": "Each foe kind has one odd soft spot (hates noise, scared of light) you find by trying or watching.",
     "label": "Quirks to discover"
    }
   ],
   "recommended": 2,
   "reason": "Finding a quirk is a small discovery every time, and it suits the game's humour.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-048",
   "num": 48,
   "topic": "Systems",
   "office": "Office",
   "question": "When is a foe's weakness shown?",
   "context": "Follows the question above.",
   "options": [
    {
     "consequence": "Once found, the Bestiary and the fight show it from then on.",
     "label": "After you find it"
    },
    {
     "consequence": "Shown from the first meeting.",
     "label": "Always shown"
    },
    {
     "consequence": "You remember it yourself.",
     "label": "Never shown"
    }
   ],
   "recommended": 0,
   "reason": "Discovery stays, and you never have to memorise a spreadsheet.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-049",
   "num": 49,
   "topic": "Systems",
   "office": "Office",
   "question": "Which status effects exist?",
   "context": "MV has many effects by default; each needs a clear icon and rule.",
   "options": [
    {
     "consequence": "Poison, sleep, confuse, silence and the rest.",
     "label": "MV's full set"
    },
    {
     "consequence": "A small set with plain names and one clear rule each.",
     "label": "Five of our own"
    },
    {
     "consequence": "Fights use damage, moves and habits only.",
     "label": "None"
    }
   ],
   "recommended": 1,
   "reason": "Fewer effects are easier to read in a hard game and easier to draw well.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-050",
   "num": 50,
   "topic": "Systems",
   "office": "Office",
   "question": "How do critical hits happen?",
   "context": "Random crits can turn a careful plan upside down.",
   "options": [
    {
     "consequence": "A luck stat decides.",
     "label": "Random by luck"
    },
    {
     "consequence": "Hitting from behind or the side is always a critical.",
     "label": "By position"
    },
    {
     "consequence": "Position gives a sure crit; luck adds a small random chance.",
     "label": "Both"
    }
   ],
   "recommended": 1,
   "reason": "A sure rule rewards planning, and losses never come from a coin toss.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-051",
   "num": 51,
   "topic": "Systems",
   "office": "Office",
   "question": "Can attacks miss?",
   "context": "MV rolls hit and evade by default.",
   "options": [
    {
     "consequence": "Any attack can miss.",
     "label": "MV's rolls"
    },
    {
     "consequence": "Every attack lands.",
     "label": "Never"
    },
    {
     "consequence": "Some foe kinds can dodge, and they show it.",
     "label": "Only against nimble foes"
    }
   ],
   "recommended": 2,
   "reason": "Most fights stay predictable; dodgy foes become a known puzzle.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-052",
   "num": 52,
   "topic": "Systems",
   "office": "Office",
   "question": "How much does damage vary?",
   "context": "MV adds 20% random spread to damage.",
   "options": [
    {
     "consequence": "Numbers change a lot from hit to hit.",
     "label": "MV's 20%"
    },
    {
     "consequence": "The same hit always does the same damage.",
     "label": "Fixed"
    },
    {
     "consequence": "A little spread so it feels alive.",
     "label": "Small, 5%"
    }
   ],
   "recommended": 1,
   "reason": "Exact numbers let players plan a win to the last point, which a very hard game needs.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-053",
   "num": 53,
   "topic": "Systems",
   "office": "Office",
   "question": "Can bosses be beaten without bringing HP to zero?",
   "context": "Fights can be about discovery. Some bosses could have another way out.",
   "options": [
    {
     "consequence": "Each boss has a hidden second way to win (talk, trick, outlast).",
     "label": "Every boss"
    },
    {
     "consequence": "Bosses fall only to damage.",
     "label": "Never"
    },
    {
     "consequence": "Chosen bosses have a second way; the Office proposes which.",
     "label": "Some bosses"
    }
   ],
   "recommended": 2,
   "reason": "A few special cases feel like real discoveries; doing it for all would make it a routine.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-054",
   "num": 54,
   "topic": "Systems",
   "office": "Office",
   "question": "Can you talk a foe out of fighting?",
   "context": "The heroes would rather not fight. A talk option fits the theme.",
   "options": [
    {
     "consequence": "Certain foes can be calmed or talked down with the right words or item.",
     "label": "Yes, some foes"
    },
    {
     "consequence": "Fights are fights.",
     "label": "No"
    },
    {
     "consequence": "Only human foes listen; monsters don't.",
     "label": "People only"
    }
   ],
   "recommended": 0,
   "reason": "It fits antiheroes who dodge trouble, and it gives the writing a place in fights.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-055",
   "num": 55,
   "topic": "Systems",
   "office": "Office",
   "question": "What does Guard do?",
   "context": "Guard is one of the four test buttons.",
   "options": [
    {
     "consequence": "A plain guard until the next phase.",
     "label": "Halves damage"
    },
    {
     "consequence": "Guarding also builds the ult meter.",
     "label": "Halves and fills the ult"
    },
    {
     "consequence": "The guard hits back at the next attacker.",
     "label": "Counters"
    }
   ],
   "recommended": 0,
   "reason": "If ults fill from helping friends, a plain guard is enough and stays easy to read.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-056",
   "num": 56,
   "topic": "Systems",
   "office": "Office",
   "question": "Can skills that hit an area hurt friends?",
   "context": "Some characters are chaotic by nature.",
   "options": [
    {
     "consequence": "Aim with care every time.",
     "label": "Yes, all area skills"
    },
    {
     "consequence": "Area skills only hit foes.",
     "label": "Never"
    },
    {
     "consequence": "A few wild skills can catch friends, and say so on the card.",
     "label": "Only wild skills"
    }
   ],
   "recommended": 2,
   "reason": "It gives wild characters flavour without making every area skill a chore.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-057",
   "num": 57,
   "topic": "Systems",
   "office": "Office",
   "question": "How do items work in fights?",
   "context": "Crafting makes many items, so the fight rule shapes how much they matter.",
   "options": [
    {
     "consequence": "Use any item from the bag.",
     "label": "Anything, costs the action"
    },
    {
     "consequence": "Pick four items before leaving town; only those can be used in fights.",
     "label": "A pouch of four"
    },
    {
     "consequence": "Items cost no action.",
     "label": "Free use"
    }
   ],
   "recommended": 1,
   "reason": "Packing becomes a real choice and crafted items stay special.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-058",
   "num": 58,
   "topic": "Systems",
   "office": "Office",
   "question": "Does HP come back after a fight?",
   "context": "Retries are free, so the question is about tension between fights.",
   "options": [
    {
     "consequence": "Everyone is healed after each fight.",
     "label": "Full heal"
    },
    {
     "consequence": "HP stays low until you rest or use items.",
     "label": "Carries over"
    },
    {
     "consequence": "A share of lost HP returns after each win.",
     "label": "Part back"
    }
   ],
   "recommended": 2,
   "reason": "Each fight matters a bit for the next one without turning trips into potion chores.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-059",
   "num": 59,
   "topic": "Systems",
   "office": "Office",
   "question": "Is there a level cap?",
   "context": "Connected to how EXP works.",
   "options": [
    {
     "consequence": "The cap rises with each chapter.",
     "label": "Cap per chapter"
    },
    {
     "consequence": "Levels go as high as you like.",
     "label": "No cap"
    },
    {
     "consequence": "Above the chapter's usual level, EXP shrinks a lot.",
     "label": "Soft cap"
    }
   ],
   "recommended": 2,
   "reason": "Players are never blocked, but the hard parts stay hard.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-060",
   "num": 60,
   "topic": "Systems",
   "office": "Office",
   "question": "How does a character unlock a Calling?",
   "context": "Callings (class changes) carry over from Starchasers.",
   "options": [
    {
     "consequence": "Callings open as the story goes.",
     "label": "At story points"
    },
    {
     "consequence": "A level opens the next Calling.",
     "label": "At a level"
    },
    {
     "consequence": "Each character has a small quest that opens their Calling.",
     "label": "Through a personal quest"
    }
   ],
   "recommended": 2,
   "reason": "Personal quests tie growth to who the character is, and they're discoveries.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-061",
   "num": 61,
   "topic": "Systems",
   "office": "Office",
   "question": "Where do limit break materials come from?",
   "context": "Limit breaks carry over from Starchasers.",
   "options": [
    {
     "consequence": "Each boss drops one.",
     "label": "Bosses"
    },
    {
     "consequence": "Made at the bench from rare finds.",
     "label": "Crafting"
    },
    {
     "consequence": "Found in secret spots across the world.",
     "label": "Hidden places"
    }
   ],
   "recommended": 2,
   "reason": "It makes exploring pay off in power, and no boss becomes a farm.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-062",
   "num": 62,
   "topic": "Systems",
   "office": "Office",
   "question": "What do shops sell for gear?",
   "context": "Keepsakes are gifts (decided), and crafting makes everything.",
   "options": [
    {
     "consequence": "Towns sell full gear as usual.",
     "label": "Normal gear shops"
    },
    {
     "consequence": "Shops sell simple gear; the best comes from gifts and crafting.",
     "label": "Plain gear only"
    },
    {
     "consequence": "Gear only from gifts, crafting and finds.",
     "label": "No gear shops"
    }
   ],
   "recommended": 1,
   "reason": "Gifts and crafting stay special, while a stuck player can always buy something plain.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-063",
   "num": 63,
   "topic": "Systems",
   "office": "Office",
   "question": "How many gear slots does a character have?",
   "context": "MV has five by default: weapon, shield, head, body, accessory.",
   "options": [
    {
     "consequence": "Keep the default slots.",
     "label": "MV's five"
    },
    {
     "consequence": "Weapon, outfit and keepsake.",
     "label": "Three"
    },
    {
     "consequence": "Weapon, outfit, keepsake and charm.",
     "label": "Four"
    }
   ],
   "recommended": 1,
   "reason": "Fewer slots make each gift count and the character sheet easier to read.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-064",
   "num": 64,
   "topic": "Systems",
   "office": "Office",
   "question": "Can a gift be worn by someone else?",
   "context": "Keepsakes already allow passing on as one path after breaking.",
   "options": [
    {
     "consequence": "Any character who can use that kind of gear can wear it.",
     "label": "Anyone of that kind"
    },
    {
     "consequence": "A gift belongs to the person it was given to.",
     "label": "Only the receiver"
    },
    {
     "consequence": "Only the receiver wears it, until they choose to pass it on in a small scene.",
     "label": "Receiver, or passed on"
    }
   ],
   "recommended": 2,
   "reason": "The gift keeps its meaning, and passing it on becomes a moment instead of a menu swap.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-065",
   "num": 65,
   "topic": "Systems",
   "office": "Office",
   "question": "Which stats does a character have?",
   "context": "MV has eight built-in stats with stock names.",
   "options": [
    {
     "consequence": "Keep all eight.",
     "label": "MV's eight"
    },
    {
     "consequence": "Trim to five readable stats with our own names.",
     "label": "Five of our own"
    },
    {
     "consequence": "Keep eight, give them our names.",
     "label": "MV's eight, renamed"
    }
   ],
   "recommended": 1,
   "reason": "Random growth is more exciting when each stat clearly matters.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-066",
   "num": 66,
   "topic": "Systems",
   "office": "Office",
   "question": "Should the game show how each character tends to grow?",
   "context": "Level-ups are random per stat and shown one by one (decided).",
   "options": [
    {
     "consequence": "No hints; every level-up is a surprise.",
     "label": "Hidden"
    },
    {
     "consequence": "The sheet says things like 'Aria leans toward magic'.",
     "label": "A gentle lean"
    },
    {
     "consequence": "Each stat shows its chance to rise.",
     "label": "Exact odds"
    }
   ],
   "recommended": 1,
   "reason": "Players can plan a little while the reveal stays exciting.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-067",
   "num": 67,
   "topic": "Systems",
   "office": "Office",
   "question": "How does the weakness pillar work in play?",
   "context": "Pillar: every character has a weakness that goes away when they are together.",
   "options": [
    {
     "consequence": "Each character has a flaw that lifts while a chosen friend is in the party.",
     "label": "Lifts with a partner"
    },
    {
     "consequence": "The flaw fades for good after enough time together.",
     "label": "Lifts after bond scenes"
    },
    {
     "consequence": "The pillar lives in the writing, not the numbers.",
     "label": "Story only"
    }
   ],
   "recommended": 0,
   "reason": "Players feel the pillar in every fight, and party choices gain warmth.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-068",
   "num": 68,
   "topic": "Systems",
   "office": "Office",
   "question": "How do friendships grow?",
   "context": "Bond scenes and keepsakes exist. This is about what moves a friendship forward.",
   "options": [
    {
     "consequence": "Talks and outings you start yourself.",
     "label": "Scenes you choose"
    },
    {
     "consequence": "Talks plus crafted or found gifts.",
     "label": "Scenes and gifts"
    },
    {
     "consequence": "Fighting side by side raises the bond.",
     "label": "Fighting together"
    }
   ],
   "recommended": 1,
   "reason": "It ties the crafting system to people, and it never asks you to grind fights for friendship.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-069",
   "num": 69,
   "topic": "Systems",
   "office": "Office",
   "question": "How do characters learn new skills?",
   "context": "Starchasers had a skill tree.",
   "options": [
    {
     "consequence": "Each character spends points in a small tree.",
     "label": "Small skill tree"
    },
    {
     "consequence": "Each Calling brings its skills.",
     "label": "From Callings"
    },
    {
     "consequence": "Skills are found in the world from teachers, books and odd jobs.",
     "label": "Teachers and books"
    }
   ],
   "recommended": 2,
   "reason": "Each new skill becomes a small discovery with a story behind it.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-070",
   "num": 70,
   "topic": "Systems",
   "office": "Office",
   "question": "Can you change your skill choices later?",
   "context": "Freedom is the core value.",
   "options": [
    {
     "consequence": "Change any time at the guild.",
     "label": "Free at the guild"
    },
    {
     "consequence": "Each change costs something hard to find.",
     "label": "Costs a rare material"
    },
    {
     "consequence": "Choices are final.",
     "label": "Never"
    }
   ],
   "recommended": 0,
   "reason": "People can try things without fear, which makes them try more.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-071",
   "num": 71,
   "topic": "Systems",
   "office": "Office",
   "question": "How tight is money?",
   "context": "Nero inherits a broke guild.",
   "options": [
    {
     "consequence": "Every purchase is a choice.",
     "label": "Tight"
    },
    {
     "consequence": "Money rarely matters.",
     "label": "Comfortable"
    },
    {
     "consequence": "Early chapters are lean; the guild's growth eases it.",
     "label": "Tight early, easier later"
    }
   ],
   "recommended": 2,
   "reason": "It follows the story: a broke guild that slowly gets back on its feet.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-072",
   "num": 72,
   "topic": "Systems",
   "office": "Office",
   "question": "How does the guild work as a game system?",
   "context": "Dad's guild is the home base in Castle Town C.",
   "options": [
    {
     "consequence": "A board of side jobs that earn money and guild standing.",
     "label": "Job board"
    },
    {
     "consequence": "The guild is a place, not a system.",
     "label": "Story only"
    },
    {
     "consequence": "Hire, assign and run the guild like a sim.",
     "label": "Full management"
    }
   ],
   "recommended": 0,
   "reason": "A job board gives side content a home without turning the game into a management sim.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-073",
   "num": 73,
   "topic": "Systems",
   "office": "Office",
   "question": "What do guild repairs unlock?",
   "context": "Crafting covers guild and town repairs (Nero's pick).",
   "options": [
    {
     "consequence": "Each repair opens a room: kitchen, workshop, library.",
     "label": "New rooms with services"
    },
    {
     "consequence": "Repairs change how the guild looks.",
     "label": "Looks only"
    },
    {
     "consequence": "Repairs add bench space for more characters.",
     "label": "More party space"
    }
   ],
   "recommended": 0,
   "reason": "Each repair is a visible reward that also changes how you play.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-074",
   "num": 74,
   "topic": "Systems",
   "office": "Office",
   "question": "Does the guild's old debt become a system?",
   "context": "Dad left the guild broke. No timed pressure is allowed.",
   "options": [
    {
     "consequence": "A debt you pay off at your own pace, with small story moments at milestones.",
     "label": "Yes, no deadline"
    },
    {
     "consequence": "The debt is mentioned, never tracked.",
     "label": "Story only"
    },
    {
     "consequence": "Pay by a certain chapter.",
     "label": "With a deadline"
    }
   ],
   "recommended": 0,
   "reason": "It gives money a warm long-term purpose without any clock.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-075",
   "num": 75,
   "topic": "Systems",
   "office": "Office",
   "question": "Does each town remember how you treat it?",
   "context": "Living towns with named NPCs are a tone rule.",
   "options": [
    {
     "consequence": "Helping a town opens its shops, jobs and secrets.",
     "label": "Per-town standing"
    },
    {
     "consequence": "Towns don't track you.",
     "label": "None"
    },
    {
     "consequence": "A single reputation everywhere.",
     "label": "One world standing"
    }
   ],
   "recommended": 0,
   "reason": "Each town's people and gabs get a reason to change as you help.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-076",
   "num": 76,
   "topic": "Systems",
   "office": "Office",
   "question": "Do meals give a boost?",
   "context": "Crafting includes food (Nero: everything imaginable).",
   "options": [
    {
     "consequence": "One meal boost at a time, lasting until you sleep.",
     "label": "Until your next rest"
    },
    {
     "consequence": "Rare meals raise a stat for good.",
     "label": "Small and permanent"
    },
    {
     "consequence": "Food is for healing and gifts.",
     "label": "No boosts"
    }
   ],
   "recommended": 0,
   "reason": "Cooking matters before a hard trip without becoming a daily chore.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-077",
   "num": 77,
   "topic": "Systems",
   "office": "Office",
   "question": "How much can the bag hold?",
   "context": "Gathering and crafting bring in many items.",
   "options": [
    {
     "consequence": "Carry everything.",
     "label": "Unlimited"
    },
    {
     "consequence": "A small bag; a big chest at home.",
     "label": "Limited, storage at the guild"
    },
    {
     "consequence": "Heavy things fill the bag faster.",
     "label": "By weight"
    }
   ],
   "recommended": 0,
   "reason": "Inventory limits mostly add chores; the fight pouch of four already gives packing its choice.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-078",
   "num": 78,
   "topic": "Systems",
   "office": "Office",
   "question": "How do unknown items get their true names?",
   "context": "Items carry Nero's clueless names until someone in the world identifies them (tone rule).",
   "options": [
    {
     "consequence": "Certain people recognise certain things when you show them.",
     "label": "Show the right person"
    },
    {
     "consequence": "Using the item reveals it.",
     "label": "Use it once"
    },
    {
     "consequence": "Either way works.",
     "label": "Both"
    }
   ],
   "recommended": 2,
   "reason": "Showing items to people makes the town feel alive, and using them keeps it quick.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-079",
   "num": 79,
   "topic": "Systems",
   "office": "Office",
   "question": "Where can you save?",
   "context": "Bianca appears at save points.",
   "options": [
    {
     "consequence": "Only at Bianca's points.",
     "label": "Save points only"
    },
    {
     "consequence": "Free saving on roads and towns; points inside dungeons.",
     "label": "Anywhere outside dungeons"
    },
    {
     "consequence": "Save at any moment.",
     "label": "Anywhere"
    }
   ],
   "recommended": 1,
   "reason": "Dungeons keep their tension, and you stop playing whenever you want.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-080",
   "num": 80,
   "topic": "Systems",
   "office": "Office",
   "question": "Is there an optional way to make the game harder?",
   "context": "No easy mode (decided). Some players want even more challenge.",
   "options": [
    {
     "consequence": "Self-chosen challenges (no items, no bench) that earn a small badge.",
     "label": "Vows"
    },
    {
     "consequence": "A harder New Game+.",
     "label": "Harder new game"
    },
    {
     "consequence": "The game is hard enough.",
     "label": "Nothing extra"
    }
   ],
   "recommended": 0,
   "reason": "Vows are free, optional and fit the discovery spirit.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-081",
   "num": 81,
   "topic": "Systems",
   "office": "Office",
   "question": "What happens after the ending?",
   "context": "The game sells in chapters.",
   "options": [
    {
     "consequence": "Start again keeping keepsakes and the Bestiary.",
     "label": "New Game+ with keepsakes"
    },
    {
     "consequence": "Replay any chapter from its start.",
     "label": "Chapter select"
    },
    {
     "consequence": "The story ends.",
     "label": "Nothing"
    }
   ],
   "recommended": 1,
   "reason": "Chapter select fits a chapter release, and it never costs your saved game.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-082",
   "num": 82,
   "topic": "Systems",
   "office": "Office",
   "question": "Can you sell gifts and keepsakes?",
   "context": "Keepsakes carry memories.",
   "options": [
    {
     "consequence": "Everything sells.",
     "label": "Sell anything"
    },
    {
     "consequence": "Only loot can be sold.",
     "label": "Junk only"
    },
    {
     "consequence": "Sold gifts wait in a pawn shop so you can buy them back.",
     "label": "Pawn shop keeps them"
    }
   ],
   "recommended": 2,
   "reason": "Nobody loses a memory by accident, and selling stays free.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-083",
   "num": 83,
   "topic": "Systems",
   "office": "Office",
   "question": "How does the Bestiary fill in?",
   "context": "The World page has a Bestiary (Aekashics monsters).",
   "options": [
    {
     "consequence": "Beating a foe adds it.",
     "label": "By fighting"
    },
    {
     "consequence": "Watching a foe on the map for a moment adds a sketch.",
     "label": "By watching"
    },
    {
     "consequence": "Watching adds a sketch; fighting fills the rest.",
     "label": "Both"
    }
   ],
   "recommended": 2,
   "reason": "Players who sneak past foes still fill the book.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-084",
   "num": 84,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Does taking a hidden skip cost anything?",
   "context": "Hidden skips past the hardest parts are decided.",
   "options": [
    {
     "consequence": "A skip is pure discovery.",
     "label": "No cost"
    },
    {
     "consequence": "Skipped parts keep their loot.",
     "label": "You miss that part's reward"
    },
    {
     "consequence": "Friends react to the shortcut in a small scene, no penalty.",
     "label": "A party reaction"
    }
   ],
   "recommended": 2,
   "reason": "A skip feels seen and fun without punishing the player for finding it.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-085",
   "num": 85,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "How many hidden skips per chapter?",
   "context": "Skips are never on the main line.",
   "options": [
    {
     "consequence": "Each very hard part has one.",
     "label": "One per hardest part"
    },
    {
     "consequence": "A few spread around.",
     "label": "Two or three"
    },
    {
     "consequence": "Some chapters have none, some many.",
     "label": "It varies"
    }
   ],
   "recommended": 0,
   "reason": "Skips stay linked to where they help most.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-086",
   "num": 86,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Does a found skip stay found?",
   "context": "Players replay chapters.",
   "options": [
    {
     "consequence": "A notebook remembers every skip across saves.",
     "label": "Noted for good"
    },
    {
     "consequence": "Each save finds its own.",
     "label": "Per save"
    },
    {
     "consequence": "All skips are listed after finishing.",
     "label": "Shown after the ending"
    }
   ],
   "recommended": 0,
   "reason": "Finding one is a lasting achievement.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-087",
   "num": 87,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Who notices when the player uses a glitch?",
   "context": "Glitches are explained in-lore as reality being breakable.",
   "options": [
    {
     "consequence": "The Goddess of Fate, seen only by the player, comments at the next save point.",
     "label": "Bianca"
    },
    {
     "consequence": "The game stays silent.",
     "label": "Nobody"
    },
    {
     "consequence": "Friends notice something odd.",
     "label": "The party"
    }
   ],
   "recommended": 0,
   "reason": "Bianca already speaks to the player alone, so the fourth-wall wink has a home.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-088",
   "num": 88,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Should the black cat hint at hidden skips?",
   "context": "The cat guides you when stuck (decided). Skips must stay well hidden.",
   "options": [
    {
     "consequence": "The cat never mentions skips.",
     "label": "Never"
    },
    {
     "consequence": "Close to a skip, the cat may drop a vague riddle.",
     "label": "Riddles nearby"
    },
    {
     "consequence": "Ask and the cat tells.",
     "label": "When asked"
    }
   ],
   "recommended": 1,
   "reason": "The skip stays hidden, and curious players get a thread to pull.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-089",
   "num": 89,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Add optional hidden bosses?",
   "context": "A hard game attracts players who want more.",
   "options": [
    {
     "consequence": "Secret bosses harder than the story.",
     "label": "Yes, hidden"
    },
    {
     "consequence": "Only in the post-game.",
     "label": "After the ending"
    },
    {
     "consequence": "The story bosses are the peak.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "They reward exploration and give challenge lovers a goal.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-090",
   "num": 90,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Add a practice yard at the guild?",
   "context": "Starchasers had no training sessions (about stamina). This is only about testing skills.",
   "options": [
    {
     "consequence": "A yard with dummies to test skills, no rewards.",
     "label": "Yes"
    },
    {
     "consequence": "Learn in real fights.",
     "label": "No"
    },
    {
     "consequence": "Free retries already cover practice.",
     "label": "Second Chance is enough"
    }
   ],
   "recommended": 2,
   "reason": "Free retries already let anyone practise on the real thing, with no extra room to build.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-091",
   "num": 91,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Can you undo your last phase in a fight?",
   "context": "Starchasers had retry from a turn. Second Chance retries the whole fight.",
   "options": [
    {
     "consequence": "Undo the last phase any time.",
     "label": "Always"
    },
    {
     "consequence": "One undo each fight.",
     "label": "Once per fight"
    },
    {
     "consequence": "Only a full retry.",
     "label": "No"
    }
   ],
   "recommended": 1,
   "reason": "One undo forgives a slip of the hand without turning fights into trial and error.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-092",
   "num": 92,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Do foes get stronger when you level up?",
   "context": "Scaling changes how growth feels.",
   "options": [
    {
     "consequence": "Each area keeps its foes' strength.",
     "label": "No, fixed per area"
    },
    {
     "consequence": "Foes match your level.",
     "label": "Yes"
    },
    {
     "consequence": "Bosses match; roamers stay fixed.",
     "label": "Bosses only"
    }
   ],
   "recommended": 0,
   "reason": "Growth feels real, and old areas become safe places.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-093",
   "num": 93,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Do old areas change after story events?",
   "context": "Returning to places keeps the world alive.",
   "options": [
    {
     "consequence": "After key events, some old areas get new foes and finds.",
     "label": "Yes, some"
    },
    {
     "consequence": "Places stay as you left them.",
     "label": "No"
    },
    {
     "consequence": "Old places change only in the post-game.",
     "label": "After the ending"
    }
   ],
   "recommended": 0,
   "reason": "It rewards going back, which is part of discovery.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-094",
   "num": 94,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "What happens with traps outside fights?",
   "context": "Dungeons may have traps.",
   "options": [
    {
     "consequence": "Only puzzles.",
     "label": "No traps"
    },
    {
     "consequence": "A trap sends you back to the room's door.",
     "label": "Gentle resets"
    },
    {
     "consequence": "Traps cost HP.",
     "label": "Traps hurt"
    }
   ],
   "recommended": 1,
   "reason": "Traps add care without costing anything but a few steps.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-095",
   "num": 95,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Add optional sneaking routes?",
   "context": "The heroes would rather avoid trouble. Touching a foe starts a fight, never a game over.",
   "options": [
    {
     "consequence": "Some maps have quiet paths past foes who watch in one direction.",
     "label": "Yes, optional"
    },
    {
     "consequence": "Foes are just in the way.",
     "label": "No"
    },
    {
     "consequence": "Some parts must be sneaked.",
     "label": "Required in places"
    }
   ],
   "recommended": 0,
   "reason": "It fits the antihero theme and gives another way through without forcing it.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-096",
   "num": 96,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Can you pass a chapter with very few fights?",
   "context": "Sneaking and talking could allow it.",
   "options": [
    {
     "consequence": "Only story fights are required.",
     "label": "Yes, if you're clever"
    },
    {
     "consequence": "Many fights are gates.",
     "label": "No"
    },
    {
     "consequence": "Possible, with a small reaction at chapter end.",
     "label": "Yes, and the party notices"
    }
   ],
   "recommended": 2,
   "reason": "A quiet route is its own discovery and the friends can tease you for it.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-097",
   "num": 97,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "Are side areas easier than the main line?",
   "context": "The main story is very hard on purpose.",
   "options": [
    {
     "consequence": "Side places are less harsh.",
     "label": "Gentler side areas"
    },
    {
     "consequence": "Same difficulty everywhere.",
     "label": "The same"
    },
    {
     "consequence": "Optional places are the hardest.",
     "label": "Harder side areas"
    }
   ],
   "recommended": 0,
   "reason": "Side areas become a place to grow and breathe between the hard parts.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-098",
   "num": 98,
   "topic": "Difficulty & skips",
   "office": "Office",
   "question": "What does the game say after a lost fight?",
   "context": "No handholding, but the player always knows what to do.",
   "options": [
    {
     "consequence": "After a few losses the cat offers one idea.",
     "label": "A cat tip"
    },
    {
     "consequence": "Just the Second Chance.",
     "label": "Nothing"
    },
    {
     "consequence": "Nero writes one witty line about what went wrong.",
     "label": "A diary line"
    }
   ],
   "recommended": 2,
   "reason": "A line in Nero's voice helps without lecturing, and keeps the cat for being lost.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-099",
   "num": 99,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How does time of day pass?",
   "context": "No timed mechanics. Crops grow a stage per night slept (decided).",
   "options": [
    {
     "consequence": "Day and night change when you rest; no clock.",
     "label": "Only when you sleep"
    },
    {
     "consequence": "Time moves as you play.",
     "label": "A clock"
    },
    {
     "consequence": "No night.",
     "label": "Always day"
    }
   ],
   "recommended": 0,
   "reason": "No pressure from a clock, and nights still exist for mood and events.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-100",
   "num": 100,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Are there night-only things?",
   "context": "Follows the question above.",
   "options": [
    {
     "consequence": "Some people, foes and events only at night.",
     "label": "Yes, some"
    },
    {
     "consequence": "Night is only a look.",
     "label": "No"
    },
    {
     "consequence": "One special night place per town.",
     "label": "A night market"
    }
   ],
   "recommended": 0,
   "reason": "Night becomes a reason to look again.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-101",
   "num": 101,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Add a map screen?",
   "context": "Maps are hand-drawn by REFMAP.",
   "options": [
    {
     "consequence": "A hand-drawn map that reveals places you've seen.",
     "label": "Fills as you explore"
    },
    {
     "consequence": "The whole map is shown.",
     "label": "Full from the start"
    },
    {
     "consequence": "Learn the way.",
     "label": "No map"
    }
   ],
   "recommended": 0,
   "reason": "It rewards exploring and uses REFMAP's art.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-102",
   "num": 102,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How big are dungeons?",
   "context": "Tone rule: every part introduces something new.",
   "options": [
    {
     "consequence": "Dense rooms, little walking.",
     "label": "Compact"
    },
    {
     "consequence": "Big winding places.",
     "label": "Long mazes"
    },
    {
     "consequence": "Mostly compact, some long.",
     "label": "Mixed"
    }
   ],
   "recommended": 0,
   "reason": "Dense rooms keep new things coming and fit a hard game.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-103",
   "num": 103,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Do dungeons have shortcuts back?",
   "context": "Not fast travel: a door that opens from the far side once you get there.",
   "options": [
    {
     "consequence": "Each opens a shortcut after a deep point.",
     "label": "Yes, in every dungeon"
    },
    {
     "consequence": "Only in long dungeons.",
     "label": "Some"
    },
    {
     "consequence": "Walk back the long way.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "Reaching a shortcut feels great and retries stay short.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-104",
   "num": 104,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Where can you rest inside a dungeon?",
   "context": "HP questions above affect this.",
   "options": [
    {
     "consequence": "A few marked camp spots.",
     "label": "Camp spots"
    },
    {
     "consequence": "Save points also heal.",
     "label": "Bianca's points heal"
    },
    {
     "consequence": "No rest inside.",
     "label": "Only outside"
    }
   ],
   "recommended": 0,
   "reason": "Camp spots add small scenes and pacing.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-105",
   "num": 105,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How many puzzles per dungeon?",
   "context": "The game is hard; puzzles can carry part of it.",
   "options": [
    {
     "consequence": "Each dungeon has one puzzle idea, used in a few ways.",
     "label": "One signature idea"
    },
    {
     "consequence": "Many puzzles.",
     "label": "Heavy puzzles"
    },
    {
     "consequence": "Dungeons are for fights and finds.",
     "label": "None"
    }
   ],
   "recommended": 0,
   "reason": "One idea per place is memorable without slowing the story.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-106",
   "num": 106,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Do characters have field abilities?",
   "context": "Each character could open paths in their own way.",
   "options": [
    {
     "consequence": "Each character opens certain paths (burn a bush, pick a lock, squeeze through).",
     "label": "Yes"
    },
    {
     "consequence": "Doors need keys.",
     "label": "Keys only"
    },
    {
     "consequence": "Paths are open.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "It makes each friend useful outside fights and fills maps with secrets.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-107",
   "num": 107,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How do you use a field ability?",
   "context": "Follows the question above.",
   "options": [
    {
     "consequence": "The walking leader's ability is used.",
     "label": "Switch the leader"
    },
    {
     "consequence": "Any party member's ability from a quick wheel.",
     "label": "Pick from a wheel"
    },
    {
     "consequence": "The right person steps in.",
     "label": "Automatic"
    }
   ],
   "recommended": 1,
   "reason": "Quick, always under your control, and no leader juggling.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-108",
   "num": 108,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How are secret doors found?",
   "context": "Discovery is a pillar.",
   "options": [
    {
     "consequence": "A crack, a draft, a stray bird shows the spot.",
     "label": "Small clues"
    },
    {
     "consequence": "Only abilities open them.",
     "label": "Field abilities"
    },
    {
     "consequence": "Clues point; abilities open.",
     "label": "Both"
    }
   ],
   "recommended": 2,
   "reason": "Clues reward looking; abilities reward returning later.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-109",
   "num": 109,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Show how much of a map you've found?",
   "context": "Some players love counts, others feel pushed by them.",
   "options": [
    {
     "consequence": "Each map shows a percentage.",
     "label": "Always"
    },
    {
     "consequence": "No counts.",
     "label": "Never"
    },
    {
     "consequence": "Counts appear once the chapter is done.",
     "label": "After a chapter"
    }
   ],
   "recommended": 2,
   "reason": "No pressure on the first visit; completion lovers get their list later.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-110",
   "num": 110,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Add a few wacky minigames in towns?",
   "context": "Crew games for mending exist (short, wacky).",
   "options": [
    {
     "consequence": "Some linked to crew games.",
     "label": "A few"
    },
    {
     "consequence": "Towns are for people and shops.",
     "label": "None"
    },
    {
     "consequence": "A minigame in every town.",
     "label": "Many"
    }
   ],
   "recommended": 0,
   "reason": "A few give towns a memorable beat without diluting the RPG.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-111",
   "num": 111,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Add an in-world collection?",
   "context": "Living towns and Nero's family story.",
   "options": [
    {
     "consequence": "Lost pages of dad's guild ledger tell his old adventures.",
     "label": "Dad's ledger pages"
    },
    {
     "consequence": "A sticker album of foes.",
     "label": "Monster stickers"
    },
    {
     "consequence": "No collection.",
     "label": "None"
    }
   ],
   "recommended": 0,
   "reason": "It rewards exploring with story, in Nero's family.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-112",
   "num": 112,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Can you go back to earlier chapters' places?",
   "context": "Chapters are sold separately.",
   "options": [
    {
     "consequence": "The world stays open.",
     "label": "Always"
    },
    {
     "consequence": "Each chapter has its own area.",
     "label": "Locked per chapter"
    },
    {
     "consequence": "Old places open again at chapter end.",
     "label": "After finishing"
    }
   ],
   "recommended": 0,
   "reason": "An open world matches discovery and going back.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-113",
   "num": 113,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Does a save carry into the next chapter?",
   "context": "Chapters release over time.",
   "options": [
    {
     "consequence": "Continue the same save in each new chapter.",
     "label": "Yes, one save"
    },
    {
     "consequence": "Each chapter starts fresh.",
     "label": "New start"
    },
    {
     "consequence": "Carry over, or start fresh with a set party.",
     "label": "Both"
    }
   ],
   "recommended": 2,
   "reason": "Returning players keep everything; new players can start at any chapter.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-114",
   "num": 114,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Do town gabs change after story events?",
   "context": "Gabs are 'insanely important' (20+ per town map).",
   "options": [
    {
     "consequence": "Town chatter refreshes with each beat.",
     "label": "After every story step"
    },
    {
     "consequence": "Only major events change gabs.",
     "label": "After big events"
    },
    {
     "consequence": "Gabs stay the same.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "Living towns feel alive only if they react.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-115",
   "num": 115,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Can side quests fail?",
   "context": "No timed mechanics.",
   "options": [
    {
     "consequence": "No deadlines; side quests wait for you.",
     "label": "Never"
    },
    {
     "consequence": "A few vanish after story events.",
     "label": "Some can be missed"
    },
    {
     "consequence": "Some vanish; the diary warns first.",
     "label": "Missable, but marked"
    }
   ],
   "recommended": 0,
   "reason": "No worry about missing things, and freedom stays whole.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-116",
   "num": 116,
   "topic": "Maps & events",
   "office": "Office",
   "question": "Can choices close off content?",
   "context": "Every remembered choice comes back later.",
   "options": [
    {
     "consequence": "Choices change scenes, never what you can reach.",
     "label": "Nothing closes"
    },
    {
     "consequence": "Choices open some paths and close others; chapter select lets you see both.",
     "label": "Some paths"
    },
    {
     "consequence": "Choices shape a lot.",
     "label": "Many missables"
    }
   ],
   "recommended": 1,
   "reason": "Choices feel real, and chapter select keeps everything reachable.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-117",
   "num": 117,
   "topic": "Maps & events",
   "office": "Office",
   "question": "How does camping work on roads?",
   "context": "Rest between towns.",
   "options": [
    {
     "consequence": "Marked places on road maps.",
     "label": "Camp spots only"
    },
    {
     "consequence": "Crafted tents let you camp on any road.",
     "label": "Anywhere with a tent"
    },
    {
     "consequence": "Rest only in towns.",
     "label": "No camping"
    }
   ],
   "recommended": 0,
   "reason": "Camp spots can hold small scenes and keep roads tense.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-118",
   "num": 118,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "What pays for a summon at the gate?",
   "context": "Summons are never bought with real money (decided).",
   "options": [
    {
     "consequence": "An in-world coin earned from guild jobs.",
     "label": "Guild coins"
    },
    {
     "consequence": "Stones made at the bench from gathered things.",
     "label": "Crafted summon stones"
    },
    {
     "consequence": "Seals hidden in the world.",
     "label": "Found seals only"
    }
   ],
   "recommended": 1,
   "reason": "It ties the gate to crafting and gathering, and every summon is earned by play.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-119",
   "num": 119,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Is the gate random?",
   "context": "Gacha stays in-world. No money is involved.",
   "options": [
    {
     "consequence": "A random monster you don't have yet, until all are found.",
     "label": "Random, no repeats"
    },
    {
     "consequence": "Classic odds, repeats possible, a pity count.",
     "label": "Random with odds shown"
    },
    {
     "consequence": "Pick the monster; the cost is the stone.",
     "label": "You choose"
    }
   ],
   "recommended": 0,
   "reason": "It keeps the gacha surprise with no waste and nothing to feel bad about.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-120",
   "num": 120,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "What do gate monsters do in town?",
   "context": "The gate calls monsters that work in your town (Nero's brief).",
   "options": [
    {
     "consequence": "They staff stalls, repairs and the guild, opening services.",
     "label": "Run shops and jobs"
    },
    {
     "consequence": "They make the town lively.",
     "label": "Just live there"
    },
    {
     "consequence": "They add to guild money.",
     "label": "Earn income"
    }
   ],
   "recommended": 0,
   "reason": "Each monster changes the town in a visible way.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-121",
   "num": 121,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Can gate monsters help on the farm?",
   "context": "Open since the homestead plan: must never become auto-play.",
   "options": [
    {
     "consequence": "They keep you company and add a small harvest bonus; every action stays yours.",
     "label": "Company and small bonuses"
    },
    {
     "consequence": "The farm is yours alone.",
     "label": "No help"
    },
    {
     "consequence": "They water and harvest for you.",
     "label": "They tend crops"
    }
   ],
   "recommended": 0,
   "reason": "Warm and useful without doing the playing for you.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-122",
   "num": 122,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Do gate monsters need care?",
   "context": "Freedom: nothing should nag you to log in.",
   "options": [
    {
     "consequence": "Feeding and petting give small joys; moods never drop while you're away.",
     "label": "Light care"
    },
    {
     "consequence": "They're always fine.",
     "label": "No care"
    },
    {
     "consequence": "Moods drop if ignored.",
     "label": "Full care"
    }
   ],
   "recommended": 0,
   "reason": "Care feels good and never turns into a duty.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-123",
   "num": 123,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Can you release a gate monster?",
   "context": "Contrary Creatures was about releasing creatures.",
   "options": [
    {
     "consequence": "A small goodbye scene and a parting gift.",
     "label": "Yes, with a farewell"
    },
    {
     "consequence": "Monsters stay.",
     "label": "No"
    },
    {
     "consequence": "A menu option.",
     "label": "Yes, quietly"
    }
   ],
   "recommended": 0,
   "reason": "It echoes the creature-releasing idea and makes monsters feel like people.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-124",
   "num": 124,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Who comes through the portal?",
   "context": "The portal contracts party members; the pool is the main cast only.",
   "options": [
    {
     "consequence": "Pick from cast you've met in the story.",
     "label": "You choose"
    },
    {
     "consequence": "A random main-cast member.",
     "label": "Random"
    },
    {
     "consequence": "The portal opens for certain people at certain times.",
     "label": "Story decides"
    }
   ],
   "recommended": 0,
   "reason": "Party members are people, not prizes; choosing fits a warm game.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-125",
   "num": 125,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Can the portal bring someone before the story does?",
   "context": "Follows the question above.",
   "options": [
    {
     "consequence": "Only those already met.",
     "label": "Never"
    },
    {
     "consequence": "A lighter version arrives early, with its own small jokes.",
     "label": "As a 'what if'"
    },
    {
     "consequence": "Anyone, once finished.",
     "label": "After the ending"
    }
   ],
   "recommended": 0,
   "reason": "The story keeps its first meetings.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-126",
   "num": 126,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "Where is the summon gate?",
   "context": "The guild is in Castle Town C.",
   "options": [
    {
     "consequence": "A repaired room holds the gate.",
     "label": "In the guild"
    },
    {
     "consequence": "Found in the world.",
     "label": "A shrine outside"
    },
    {
     "consequence": "Appears in different places.",
     "label": "It moves"
    }
   ],
   "recommended": 0,
   "reason": "The guild becomes the heart of everything you build.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-127",
   "num": 127,
   "topic": "Summon gate & portal",
   "office": "Office",
   "question": "How many monsters can the gate call?",
   "context": "Aekashics is the monster source.",
   "options": [
    {
     "consequence": "All Aekashics monsters are callable.",
     "label": "Every monster we own"
    },
    {
     "consequence": "A curated set.",
     "label": "A chosen 30"
    },
    {
     "consequence": "The list grows with the chapters.",
     "label": "More each chapter"
    }
   ],
   "recommended": 2,
   "reason": "Each chapter brings new arrivals, matching the chapter release.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-128",
   "num": 128,
   "topic": "Story",
   "office": "Office",
   "question": "How are story choices tracked?",
   "context": "Starchasers used Warmth, Resolve and Wonder. Nero writes the story by hand.",
   "options": [
    {
     "consequence": "Warmth, Resolve, Wonder as in Starchasers.",
     "label": "Keep the three kinds"
    },
    {
     "consequence": "A new set fitting antiheroes.",
     "label": "New kinds"
    },
    {
     "consequence": "No kinds; each choice is remembered and comes back later.",
     "label": "Just remembered"
    }
   ],
   "recommended": 2,
   "reason": "It leaves Nero's story free, without a score to feed.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-129",
   "num": 129,
   "topic": "Story",
   "office": "Office",
   "question": "Add a 'happy life' scrapbook?",
   "context": "Theme: antiheroes running toward a happy life.",
   "options": [
    {
     "consequence": "Small good moments you find fill a scrapbook, no score.",
     "label": "Scrapbook"
    },
    {
     "consequence": "A happiness meter.",
     "label": "A meter"
    },
    {
     "consequence": "The theme stays in the writing.",
     "label": "None"
    }
   ],
   "recommended": 0,
   "reason": "It makes the theme something you gather, without numbers.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-130",
   "num": 130,
   "topic": "Story",
   "office": "Office",
   "question": "How do endings work?",
   "context": "Story is Nero's; this is only about the structure.",
   "options": [
    {
     "consequence": "One ending; remembered choices change its details.",
     "label": "One ending, many details"
    },
    {
     "consequence": "Different endings by choices.",
     "label": "Several endings"
    },
    {
     "consequence": "One ending and a hidden extra.",
     "label": "One plus a secret"
    }
   ],
   "recommended": 2,
   "reason": "A secret extra rewards discovery without splitting Nero's story.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-131",
   "num": 131,
   "topic": "Story",
   "office": "Office",
   "question": "Should foes react to your story choices?",
   "context": "Remembered choices come back later.",
   "options": [
    {
     "consequence": "Some foes remember how you treated them earlier.",
     "label": "Yes, some"
    },
    {
     "consequence": "Only bosses remember.",
     "label": "Only bosses"
    },
    {
     "consequence": "Foes don't react.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "It makes choices echo in fights, too.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  },
  {
   "id": "cq-mech-132",
   "num": 132,
   "topic": "Story",
   "office": "Office",
   "question": "Can Nero's laziness be a mechanic?",
   "context": "Nero (the hero) is lazy and witty.",
   "options": [
    {
     "consequence": "Some tasks have a lazy, clever way that the story notices.",
     "label": "Lazy shortcuts"
    },
    {
     "consequence": "A laziness stat.",
     "label": "A stat"
    },
    {
     "consequence": "Only in the writing.",
     "label": "No"
    }
   ],
   "recommended": 0,
   "reason": "It turns his flaw into play and discovery without numbers.",
   "source": "Mechanics batch of 100 (Nero asked 1 Jan 2027)",
   "batch": "mech-2027-01-01",
   "createdAt": "2027-01-01T11:40:00Z"
  }
 ],
 "returns": [
  {
   "id": "cq-play-baseline-ep1",
   "num": 1,
   "kind": "play",
   "title": "Baseline play: the Prologue and Episode 1, as the game is today",
   "summary": "Nobody has played Episodes 1 to 4 yet. This plays the MV build as it stood on 30 Oct, before the new direction, so we know what to keep when the episodes get harder. It was “Session 1” on the old CQ desk; the small checks for the Day 4 hints and the west exit are folded in.",
   "start": "New Game in the MV project. Episode 1 begins when you sleep after the Day 3 festival.",
   "ends": "The end of Episode 1 (Forgotten Ruins). Save before you stop.",
   "minutes": 60,
   "checks": [
    "Were you ever unsure where to go or whom to talk to? Where?",
    "Day 4: do the NEW GOAL banner and the gold pin point the right way? Does H (What now?) help?",
    "Before packing, the west exit should stop you with a line about the chest upstairs, and Talk to Marco should not crash.",
    "Fights: hard in a good way, too hard, too easy, or boring?",
    "Any crash, freeze or wrong text (a phone photo is perfect).",
    "The bits you liked."
   ],
   "source": "Old CQ desk: playtests 2026-10-29-s1-prologue-ep1, systems-whatnow, build-gates",
   "createdAt": "2026-10-29T22:50:00Z"
  },
  {
   "id": "cq-play-baseline-ep2",
   "num": 2,
   "kind": "play",
   "title": "Baseline play: Episode 2, Castle Town C, and the Satchel",
   "summary": "The first big town, as the game stood on 30 Oct: the “What now?” hints, the conversation layout and the two-page Satchel with item names in Nero's voice. It was “Session 2” and the Satchel check on the old CQ desk.",
   "start": "Load your save after Episode 1, then take Forest Trail 3's east exit to Castle Town C.",
   "ends": "The Episode 2 ending in the guild hall. Save before you stop.",
   "minutes": 55,
   "checks": [
    "When unsure, press H: did the hint tell you where to go?",
    "Conversations: easy to read? Any portrait covering text?",
    "Anything that still says Gildmark instead of Castle Town C.",
    "Open the Satchel: do the pockets and item names make sense? Use one healing item.",
    "Fights: hard in a good way, too hard, too easy, or boring?",
    "The bits you liked."
   ],
   "source": "Old CQ desk: playtests 2026-10-29-s2-ep2, 2026-10-30-ui-satchel",
   "createdAt": "2026-10-29T22:50:00Z"
  }
 ],
 "at": "2027-01-01T11:29Z",
 "source": "dex",
 "dex": "https://claude.ai/artifact/BK7x5xMzXDW3hRE9GDGofi"
};
