// A picture for every word and phrase: an emoji that is shown as a 3D drawing from public/words/
// (Microsoft Fluent Emoji, MIT license; see public/words/LICENSE.txt). Abstract words get a symbol.
// One line per level of an island, so the same word can have another picture elsewhere.
// The second set of words has its pictures in more-words.js.
// After changing this list run `node scripts/word-pictures.mjs <folder with the drawings>`.
const TEXT = `
house=🏠|kitchen=🍳|bed=🛏️|window=🪟|clean=🧼|breakfast=🥞|door=🚪|table=🍽️|chair=🪑|sleep=😴|wash=🫧|room=🛋️|wake up=⏰|get dressed=👕|brush my teeth=🪥|go to bed=🛌|have lunch=🥪|watch TV=📺
neighbor=🏘️|chores=🧹|laundry=🧺|rent=🔑|commute=🚇|routine=🔁|landlord=🤵|vacuum=🌪️|groceries=🛒|utilities=💡|messy=🙈|furniture=🪑|take out the trash=🗑️|do the dishes=🧽|make the bed=🛏️|run late=🏃|get along with=🤝|pay the rent=💸
household=👨‍👩‍👧‍👦|tidy up=🧹|run out of=🫙|errand=📝|cozy=🧣|procrastinate=🦥|declutter=📦|maintenance=🔧|spotless=✨|renovate=🔨|overdue=⏳|hectic=🤯|make ends meet=🪙|settle in=🏡|put off=🗓️|keep up with=🏃‍♀️|sort out=🗂️|wind down=🛀
apple=🍎|water=💧|bread=🍞|cheese=🧀|hungry=😋|cup=☕|egg=🥚|milk=🥛|soup=🍲|cake=🍰|rice=🍚|delicious=🤤|I would like=🙋|a glass of=🥤|make breakfast=🍳|set the table=🍽️|have dinner=🍝|thank you=🙏
menu=📖|order=🧑‍🍳|bill=🧾|spicy=🌶️|recipe=📜|takeaway=🥡|ingredient=🧂|vegetarian=🥦|dessert=🍨|tip=🪙|portion=🍕|fresh=🥬|book a table=📅|for here or to go=🛍️|on the side=🥗|split the bill=➗|eat out=🍴|help yourself=🍱
appetizer=🧆|savory=🥨|leftovers=🍛|dietary restriction=🚫|bland=😐|craving=🍩|cuisine=🥘|seasoning=🧄|homemade=🥧|allergic=🤧|overcooked=🔥|mouth-watering=🍔|grab a bite=🌯|to die for=😍|an acquired taste=🫒|cut down on=✂️|whip up=🥣|I'm stuffed=🐡
ticket=🎫|map=🗺️|hotel=🏨|bag=👜|beach=🏖️|passport=🛂|train=🚆|bus=🚌|holiday=🌴|sea=🌊|photo=🖼️|visit=🕌|go on holiday=🏝️|take a photo=📸|pack my bag=🧳|Where is=❓|have fun=🥳|go swimming=🏊
luggage=🧳|reservation=📅|sightseeing=🚌|destination=📍|delay=⏳|souvenir=🎁|abroad=🌍|currency=💱|tourist=🧑‍🦱|guide=🚩|backpack=🎒|journey=🛤️|check in=🛎️|check out=👋|get lost=🧭|catch the train=🚉|look forward to=🤩|travel light=🪶
itinerary=🗒️|layover=🪑|off the beaten path=🥾|jet lag=🥱|accommodation=🏩|wanderlust=🌏|picturesque=🏞️|landmark=🗼|excursion=🚡|remote=🏜️|touristy=🎡|immerse=🤿|get away from it all=⛱️|hit the road=🛣️|on a shoestring=👟|a tourist trap=🪤|soak up the atmosphere=🎑|the trip of a lifetime=🎆
plane=✈️|pilot=👨‍✈️|gate=🚪|seat=💺|flight=🛩️|runway=🛣️|airport=🏢|suitcase=🧳|late=⏰|early=🌅|uniform=🥼|fly=🦋|fasten your seatbelt=🔒|on time=⌚|take off=🛫|excuse me=🙋‍♀️|have a nice flight=👋|turn off=📴
boarding pass=🎟️|check-in=🛄|baggage claim=🛅|security check=🛃|departure=🛫|ground staff=🦺|passenger=🧍|arrival=🛬|cancel=❌|aisle=↕️|announcement=📢|shift=🕘|board the plane=✈️|hand luggage=👜|line up=👥|pick up=🤲|fill in the form=📝|lost and found=🔍
overbooked=😤|customs=👮|turnaround=🔄|standby=⏸️|connecting flight=🔀|prohibited items=🚫|compensation=💶|upgrade=👑|diverted=↪️|turbulence=🎢|apron=🛬|manifest=📋|bump a passenger=🙅|keep you posted=📨|at short notice=⚡|go through security=🛂|make an announcement=🎙️|the final call=🔔
office=🏢|boss=🤵|desk=🗄️|email=📧|meeting=👥|job=👷|phone=📞|paper=📄|busy=🐝|start=▶️|finish=🏁|lunch=🥪|go to work=🚶|have a meeting=🗣️|send an email=📤|take a break=☕|work hard=💪|good morning=🌞
deadline=⏰|colleague=🧑‍💼|schedule=📆|promotion=📈|task=✅|feedback=💬|manager=👩‍💼|report=📊|client=🤝|project=📁|overtime=🌙|agenda=📋|work from home=🏡|be in charge of=🫡|meet a deadline=🎯|call in sick=🤒|take notes=✍️|set up a meeting=🗓️
workload=📚|follow up=🔁|stakeholder=👥|touch base=📱|burnout=🪫|streamline=🧮|delegate=🫴|prioritize=🥇|productivity=🚀|initiative=🙋|proposal=📑|milestone=🚩|think outside the box=📦|on the same page=📃|get the ball rolling=🎳|cut corners=✂️|give me a heads-up=⚠️|back to square one=🔙
name=📛|work=💼|team=👫|hello=👋|good at=👍|help=🆘|age=🎂|live=🏠|like=❤️|speak=🗣️|question=❓|answer=💡|nice to meet you=🤝|I am from=🌍|I can=💪|how are you=😊|sit down=🪑|see you=🫶
experience=🧗|skill=🛠️|strength=🦾|weakness=🩹|salary=💰|resume=📄|interview=🎤|position=🪧|company=🏭|reliable=🪨|employer=🤵|degree=🎓|apply for=📨|tell me about yourself=💬|work under pressure=🌋|team player=🙌|get the job=🎉|full-time=🕔
candidate=🧑|qualifications=📜|achievement=🏆|negotiate=⚖️|career goals=🎯|hire=✍️|leverage=🔩|accomplish=✅|adaptable=🦎|probation=⏱️|benefits=🎁|shortlist=📝|bring to the table=🍽️|step up=🪜|learn the ropes=🪢|a good fit=🧩|hit the ground running=🏃|follow up on=📬
book=📖|teacher=👩‍🏫|pencil=✏️|class=🏫|friend=🧒|homework=📝|student=🧑‍🎓|lesson=🔤|learn=🧠|write=✍️|easy=👌|difficult=😖|raise your hand=🙋|open your book=📚|listen to=👂|at school=🎒|I don't know=🤷|well done=👏
exam=💯|subject=🧪|grade=🅰️|library=📚|notes=🗒️|improve=📈|semester=🗓️|lecture=👨‍🏫|essay=📃|timetable=🕐|term=🍂|revise=🔁|pass the exam=✅|fail the exam=❌|hand in=📥|make progress=🪜|look up=🔎|pay attention=👀
assignment=📋|scholarship=🏅|graduate=🎓|curriculum=🗂️|thesis=📘|fluent=🗨️|dissertation=📕|plagiarism=🦜|tuition=💳|literacy=🔡|undergraduate=👨‍🎓|extracurricular=🎭|cram for an exam=🌃|by heart=❤️|brush up on=🖌️|fall behind=🐢|drop out=🚪|a steep learning curve=⛰️
computer=🖥️|screen=📺|click=👆|game=🎮|password=🔐|app=📱|keyboard=⌨️|mouse=🖱️|internet=🌐|robot=🤖|type=👩‍💻|save=💾|turn on=🔛|log in=🔑|play a game=🕹️|watch a video=📹|click on=👉|try again=🔄
bug=🐛|update=🆙|feature=🎛️|database=🗄️|release=🎈|user=👤|software=💿|developer=👨‍💻|download=⬇️|install=📲|crash=💥|screenshot=📸|fix a bug=🪲|back up=💽|sign up=🖊️|run the tests=🧪|work on=🛠️|go live=🔴
deploy=🚀|refactor=♻️|backlog=🥞|scalable=📈|code review=🧐|troubleshoot=🔧|latency=🐌|rollback=⏪|endpoint=🔌|legacy=🦖|bottleneck=🍾|outage=🔦|technical debt=💳|edge case=🎲|roll out=🧻|under the hood=⚙️|up and running=✅|ship it=🚢
draw=🖍️|sing=🎤|dance=💃|read=📖|play=🪁|paint=🎨|guitar=🎸|piano=🎹|puzzle=🧩|cook=👨‍🍳|ride=🚲|favorite=⭐|in my free time=🌤️|ride a bike=🚴|play the guitar=👨‍🎤|I love=❤️|at the weekend=📆|every day=🌞
knit=🧶|photography=📷|hiking=🥾|collect=🐚|gardening=🧑‍🌾|board game=🎲|camping=🏕️|pottery=🏺|chess=♟️|volunteer=🙋‍♂️|instrument=🎻|relaxing=🧘|I'm into=🤩|spend time=⌛|join a club=👯|get better at=📈|give it a try=🎯|in my spare time=🎣
take up=🆕|pastime=🃏|passionate=❤️‍🔥|unwind=🛀|amateur=🔰|hands-on=🙌|enthusiast=🤓|fulfilling=🌟|therapeutic=🪴|self-taught=🧠|craftsmanship=🪚|leisure=🛶|get hooked on=🪝|have a knack for=🪄|a labour of love=💝|lose track of time=🕰️|pick up a hobby=🪡|for the sake of it=🤸
sun=☀️|rain=🌧️|tree=🌳|flower=🌸|snow=❄️|sky=🌌|wind=💨|cloud=☁️|hot=🥵|cold=🥶|river=🏞️|mountain=⛰️|it is sunny=🌞|it is raining=☔|go for a walk=🚶|look at=👀|in the garden=🌻|what's the weather like=🌦️
forest=🌲|storm=⛈️|cloudy=🌥️|lake=🛶|season=🍁|temperature=🌡️|foggy=🌫️|thunder=🌩️|valley=🏔️|waterfall=💦|forecast=📡|freezing=🧊|pour with rain=🌧️|get soaked=🌂|clear up=🌤️|go camping=🏕️|set up a tent=⛺|the fresh air=🍃
environment=🌍|drought=🏜️|breathtaking=😮|humid=🥵|climate change=🌡️|scenery=🌄|biodiversity=🦋|sustainable=♻️|deforestation=🪓|ecosystem=🪸|renewable=🔋|pollution=🏭|carbon footprint=👣|go green=🌱|the tip of the iceberg=🧊|in the long run=🔭|a heatwave=🔥|run out=🪫
cat=🐈|dog=🐕|bird=🐦|fish=🐟|horse=🐎|rabbit=🐇|cow=🐄|duck=🦆|sheep=🐑|lion=🦁|monkey=🐒|zoo=🦒|on the farm=🚜|take care of=🤲|look after=🐣|be afraid of=😨|I have a=🐹|a lot of=🐜
wild=🐗|tail=🦚|feather=🪶|pet=🐹|feed=🥕|nest=🪺|shelter=🛖|vet=👩‍⚕️|claw=🦞|fur=🧸|paw=🐾|breed=🐩|go for a walk with=🐕‍🦺|wag its tail=🐶|house-trained=🏠|feed the cat=🐱|keep an eye on=👁️|a stray dog=🐕
endangered=🐼|habitat=🪹|predator=🐅|herd=🐘|adopt=🏡|migrate=🦢|extinct=🦕|captivity=🔒|camouflage=🦎|prey=🐁|nocturnal=🦉|poaching=🚫|on the brink of extinction=🦏|in the wild=🐆|at the top of the food chain=🦈|animal welfare=💚|a protected species=🐢|raise awareness=📣
happy=😀|sad=😢|angry=😠|tired=😫|scared=😱|love=🥰|smile=😊|cry=😭|laugh=😂|kind=😇|bored=😑|hug=🤗|I feel=💭|don't worry=👌|I'm sorry=🥺|cheer up=🌈|calm down=😌|best friend=👭
nervous=😬|proud=🦚|lonely=🧍|excited=🤩|jealous=😒|grateful=🙏|upset=😞|confident=😎|disappointed=😔|anxious=😰|shy=🫣|mood=🎭|in a good mood=😁|get on my nerves=😡|feel down=☹️|burst into tears=😭|make friends=🫂|lose my temper=🤬
overwhelmed=😵‍💫|relieved=😮‍💨|frustrated=😤|empathy=💞|embarrassed=😳|content=☺️|resilient=🌵|vulnerable=🥚|nostalgic=📻|apprehensive=😟|elated=🥳|self-esteem=🪞|on cloud nine=☁️|bottle up=🍾|have mixed feelings=🙃|get something off my chest=🗯️|keep a stiff upper lip=😐|at the end of my rope=🪢
music=🎵|band=🥁|stage=🎪|fan=📣|loud=🔊|star=⭐|song=🎶|singer=👩‍🎤|drum=🪘|dancer=💃|radio=📻|beautiful=🌹|listen to music=🎧|sing a song=🎤|turn up=🎚️|my favorite band=🎸|clap your hands=👏|on the radio=📡
concert=🎫|lyrics=📜|album=💿|choreography=🕺|rehearsal=🎹|chart=📊|audience=👥|playlist=🎧|tour=🚌|release=🎈|chorus=🎼|backstage=🚪|sing along=🎙️|go on tour=🗺️|a big hit=🔥|stream a song=📱|get tickets=🎟️|in the front row=💺
debut=🐣|catchy=🎵|fandom=💜|sold out=🈵|music video=🎥|perform=👯|lineup=📋|merchandise=👕|vocals=🎤|encore=🔂|collaboration=🤝|streaming=📲|go viral=🦠|steal the show=🌟|top the charts=🥇|play it by ear=👂|a household name=🏠|behind the scenes=🎬
ball=🏀|run=🏃|swim=🏊|win=🏆|jump=🦘|healthy=🥗|football=⚽|player=⛹️|fast=⚡|strong=💪|goal=🥅|kick=🦵|play football=👟|play tennis=🎾|drink water=🚰|well played=👏|get up=🧍|be careful=⚠️
coach=📋|match=🆚|injury=🤕|score=🔢|gym=🏋️|warm up=🤸|opponent=🤺|training=🥊|stadium=🏟️|draw=🟰|muscle=💪|fit=🚴|keep fit=🏃‍♀️|take part in=🙋|lose weight=⚖️|beat the other team=🥇|break a record=🏅|out of breath=😮‍💨
endurance=🚵|referee=🟨|tournament=🏆|work out=🏋️‍♀️|competitive=🏇|recover=❤️‍🩹|stamina=🔋|underdog=🐕|sprain=🩼|rehabilitation=🧑‍🦽|sportsmanship=🤝|comeback=🪃|push yourself=🧗‍♀️|give it your all=💯|throw in the towel=🏳️|level the playing field=⚖️|in peak condition=🏔️|a close call=😅
movie=🎥|funny=🤣|hero=🦸|popcorn=🍿|watch=👀|scary=👻|cinema=🎦|cartoon=🐭|actress=👩‍🎤|story=📖|princess=👸|monster=👹|go to the cinema=🎟️|watch a movie=📽️|turn off your phone=📵|I like it=👍|be quiet=🤫|the end=🔚
episode=📺|series=🎞️|actor=🎭|plot=🕸️|subtitles=🔤|trailer=⏯️|director=🎬|scene=🌆|character=🧙|review=⭐|genre=🧛|season=4️⃣|based on=📚|come out=🎉|take place=📍|keep me on the edge of my seat=🪑|catch up on=⏩|in the original language=🗣️
binge-watch=🛋️|spoiler=🙉|cliffhanger=🧗|cast=👥|sequel=2️⃣|critically acclaimed=👏|screenplay=📝|protagonist=🦸‍♀️|cinematography=📷|box office=💰|premiere=🥂|predictable=🔮|a plot twist=🌀|a slow burn=🕯️|live up to the hype=🚀|on the big screen=📽️|stay tuned=📡|a must-see=🤩
money=💵|shop=🏪|buy=🛒|cheap=🪙|expensive=💎|shoes=👟|price=🏷️|toy=🧸|dress=👗|pay=💳|market=🍅|new=🆕|how much is=❓|I want to buy=🫰|go shopping=🛍️|here you are=🫴|too big=🐘|try it on=👒
discount=📉|receipt=🧾|try on=👖|cash=💴|size=📏|refund=↩️|customer=🙋‍♀️|sale=🔖|brand=®️|changing room=🚪|exchange=🔄|online=💻|on sale=🏷️|pay by card=💳|shop around=🏬|window shopping=🪟|a good deal=👍|run out of money=👛
bargain=🤑|budget=🧮|installment=📅|impulse buy=🎰|out of stock=📦|warranty=🛡️|consumer=🛒|counterfeit=🥸|haggle=🗣️|splurge=💸|frugal=🐖|subscription=🔔|a rip-off=🦹|cost an arm and a leg=🦿|shop till we drop=😵|buy in bulk=🧺|return policy=📜|tighten my belt=👖
`

const MAP = new Map()
const TOPICS = ['daily', 'food', 'travel', 'airport', 'office', 'interviews', 'school', 'tech', 'hobbies', 'nature', 'animals', 'feelings', 'music', 'sports', 'movies', 'shopping']
// Three lines per topic: beginner, intermediate, advanced.
TEXT.trim()
  .split('\n')
  .slice(0, TOPICS.length * 3)
  .forEach((line, i) => {
    for (const entry of line.split('|')) {
      const at = entry.indexOf('=')
      MAP.set(`${TOPICS[Math.floor(i / 3)]}/${entry.slice(0, at).toLowerCase()}`, entry.slice(at + 1))
    }
  })

// The emoji for a game word, or null (the explorer's own words have no picture).
export const pictureOf = (word) => word.pic ?? MAP.get(`${word.topic}/${word.en.toLowerCase()}`) ?? null

// The file name of an emoji's drawing: its code points, as in "2615" or "1f468-200d-1f373".
export const pictureFile = (emoji) => [...emoji].map((c) => c.codePointAt(0).toString(16).padStart(4, '0')).join('-')
