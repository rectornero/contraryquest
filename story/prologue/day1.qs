~ Contrary Quest, Prologue "three days, four leaves", Day 1.
~ Office draft (13 Dec 2026), written from the canon in the Story Macro Plan and the Migration Codex.
~ The old MV scripts can replace these lines whenever Nero brings them over. Steps 0-1000 of the prologue range.

@map NerosHouse "Nero's House" grid=neros_house
@npc Agata at 9,2 face left
@object Bed at 2,3
@exit Door at 6,6 to Fourleaves 9,7 when: step 100+

@map Fourleaves "Fourleaves" grid=fourleaves
@exit Home at 9,6 to NerosHouse 6,5
@exit West Road at 0,9 to Route1 0,0 when: step 99999
@npc Lena at 10,14 face up
@npc Marco at 26,7 face down when: step <600
@npc Marco at 6,8 face left when: step 600+
@npc Chiara at 28,8 face left
@npc Mirta at 6,10 face left
@npc Ottilie at 12,3 face down
@npc Nina at 20,10 face left
@npc Pina at 24,14 face down
@object Fallen Oak at 19,2 when: !switch OakChopped
@object Broken Bridge at 4,9 when: !switch BridgeFixed


@talk Opening
Agata: Nero. Nero! The sun has been up for an hour.
Nero (thought): The sun is an overachiever. I don't judge it.
Agata (stern): I can see you're awake. Your left eye just opened.
Nero: That eye works independently. I'm not responsible for it.
Agata: Breakfast needs bread, and the bread is at Lena's. Here.
! give Grandma's Coins
Agata: Crisp Bread from Lena's Groceries, south of the square. Then come straight back.
! step 100

@talk Agata when: step 100
Agata: Still here? Lena's Groceries, south of the square. Crisp Bread. Go.

@talk Agata when: step 200
Agata (happy): Bread! And still warm. You ran?
Nero: I walked with purpose.
! take Crisp Bread
Agata: Marco came by while you were out. The storm took half the bridge on the west road.
Agata: He wants a young back. I told him I had one, somewhere under a blanket.
Agata: Go to Marco's forge on the east side of the village. He'll tell you what he needs.
! step 300

@talk Agata when: step 300-600
Agata: Marco's forge, east side. Don't make him come looking for you twice.

@talk Agata when: step 700
Agata: Look at you. Wrung out like a dishcloth, and it's only the first day of three.
Agata: The festival is the day after tomorrow, and I want you awake for it. Bed.

@talk Agata
Agata: The festival's in two days. Even you can stay awake for a festival.

@talk Bed when: step 700
Nero (thought): Bed. The one place that never asks me for anything.
? Sleep until tomorrow
  (thought) Day one: survived. Mostly horizontal from here.
  ! day 2
  ! step 1000
  ! save
? Not yet
  Nero (thought): Five more minutes of being awake. Character building.

@talk Bed
Nero (thought): Bed. Tempting. Grandma would notice, and then she'd say something wise at me.

@talk Door when: step 0
Nero (thought): Not before breakfast. Grandma's rules, and my stomach agrees.


@talk Lena when: step 100
Lena: Morning, Nero. Let me guess. Agata, bread, and you volunteered.
Nero: I was volunteered. There's a difference, and it's mostly spiritual.
Lena (amused): Crisp Bread, out of the oven ten minutes ago.
! take Grandma's Coins
! give Crisp Bread
Lena: Have you heard? Someone's coming to Fourleaves. A girl, travelling alone, they say.
Nero: Someone new? Here? On purpose?
Lena: That's what everyone's asking. Now off you go. Bread goes home to Agata while it's warm.
! step 200

@talk Lena when: step 200
Lena: That bread won't stay warm on its own. Home to Agata.

@talk Lena when: step 300+
Lena: Nina says you're helping Marco. She has bet me a bun you'll nap halfway through.


@talk Marco when: step <300
Marco: The bridge, the storm, all of it. Ask your grandmother, I already told her everything twice.

@talk Marco when: step 300
Marco: There he is. Agata said you'd come. She also said "eventually".
Marco: The storm took half the bridge on the west road. No bridge, no Route 1, no festival supplies.
Nero: And you need a young back.
Marco: I need planks. The back is just how they get here. Take this.
! give Chopping Axe
Marco: There's a fallen oak in the north field. Chop it, then bring the planks to the broken bridge on the west road.
! step 400

@talk Marco when: step 400
Marco: The fallen oak, in the north field. Swing from the shoulders, not from your feelings.

@talk Marco when: step 500
Marco: Planks! Good. Now the broken bridge, on the west road. I'll meet you there.

@talk Marco when: step 600
Marco: Look at that. A bridge, and you did half of it. Maybe a third. A respectable third.
Nero: I'll take a respectable third.
Marco: Route 1's open again. Supplies can come in for the festival.
Marco: It's getting dark. Go home before Agata sends the whole village after you.
! step 700

@talk Marco
Marco: Bridge is holding. Better than my knees.


@talk Fallen Oak when: step 400, has Chopping Axe
Nero (thought): One fallen oak. One Chopping Axe. One reluctant hero.
A dozen swings, three breaks for water and one long speech to the tree later...
! take Chopping Axe
! give Planks
! switch OakChopped
Nero (thought): Planks. Now to the broken bridge on the west road.
! step 500

@talk Fallen Oak
Nero (thought): A fallen oak. It's very peaceful. I respect that about it.


@talk Broken Bridge when: step 500, has Planks
Nero lays the planks across the gap. Marco hammers. Nero holds things that don't really need holding.
! take Planks
! switch BridgeFixed
! step 600

@talk Broken Bridge
Nero (thought): Half a bridge. The other half is on its way to the sea, having the time of its life.


@talk West Road
Nero (thought): Route 1. Adventure. Danger. A lot of walking.
Nero (thought): Grandma said nobody leaves before the festival. For once, I'm on her side.


@talk Chiara
Chiara: If Marco says "a respectable third", it means he's proud of you. He'll never say it any other way.

@talk Mirta when: step <600
Mirta: You're Agata's boy. The one who sleeps on the hay cart.
Nero: It's a very good hay cart. I'm not the only one who thinks so.
Mirta (amused): I'm Mirta. I hunt in the woods past the river, when there's a bridge.

@talk Mirta
Mirta: So the bridge is back. And you helped? I'd have paid to watch that.

@talk Ottilie
Ottilie (sing-song): One bell for the wind, two bells for the rain, three bells for the stranger who walks down the lane...
Nero: Is that new?
Ottilie: It's very old. I just remembered it this morning.

@talk Nina when: step <500
Nina: Mum bet you'd nap before lunch. I bet after lunch. Don't let me down.

@talk Nina
Nina: You didn't nap! Now I owe Mum a bun. Thanks a lot.

@talk Pina
Pina: The inn's full of festival talk already. Two days to go and the bunting is winning.


@gab Fourleaves
Ottilie: Three bells for the stranger...
Pina: More bunting. There's always room for more bunting.
Chiara: Marco, your knees!

@gab Fourleaves when: step 100-500
Lena: A girl travelling alone. Fourleaves is getting famous.
Nina: Bun bet. Bun bet. Bun bet.
Mirta: Hm. Agata's boy is moving faster than usual.

@gab Fourleaves when: step 600+
Mirta: A bridge, back in a day. Who knew.
Marco: Holding. Still holding.
