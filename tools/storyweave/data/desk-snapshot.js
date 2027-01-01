/* The Guild Master's Desk as it was at 2027-01-01T10:08Z (read by a Claude session; the live desk is https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY). */
window.SW_DESK = {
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
};
