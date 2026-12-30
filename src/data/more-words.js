// The second set of words for every island: 6 for beginners, 12 for the other levels.
// One line per word: English = Turkish = picture = example (which must contain the word).
// Like in topics.js, the English text makes the word's id, so it must not change once published.
const TEXT = {
  'daily.beginner': `
garden=bahçe=🌷=We have tea in the garden.
mirror=ayna=🪞=I look in the mirror.
lamp=lamba=💡=The lamp is next to my bed.
key=anahtar=🔑=I can't find my key.
stairs=merdiven=🪜=The cat sleeps on the stairs.
towel=havlu=🧖=I need a clean towel.`,
  'daily.intermediate': `
appliance=ev aleti=🔌=The kitchen needs a new appliance.
leak=sızıntı=💧=There is a leak under the sink.
tenant=kiracı=🔑=The new tenant pays on time.
spill=dökmek=🫗=Be careful not to spill your coffee.
drawer=çekmece=🗄️=The keys are in the top drawer.
mop=paspaslamak=🧹=I mop the floor on Saturdays.
plumber=tesisatçı=🔧=We called a plumber this morning.
doze off=uyuklamak, içi geçmek=😴=I often doze off on the sofa.
rush hour=trafiğin yoğun olduğu saat=🚗=I hate driving in rush hour.
spare key=yedek anahtar=🗝️=My neighbor has a spare key.
fold=katlamak=👕=Please fold the clean clothes.
decorate=süslemek, dekore etmek=🎀=We want to decorate the living room.`,
  'daily.advanced': `
mundane=sıradan, tekdüze=😑=Even mundane tasks can be relaxing.
dwelling=konut, mesken=🏠=The old dwelling has thick walls.
clutter=dağınıklık=🗃️=There is too much clutter on my desk.
mortgage=konut kredisi=🏦=They finally paid off their mortgage.
faucet=musluk=🚰=The faucet has been dripping all night.
insulate=yalıtmak=🧤=We need to insulate the roof.
secluded=kuytu, gözlerden uzak=🏕️=They live in a secluded house by the lake.
thermostat=termostat=🌡️=Set the thermostat to twenty degrees.
drowsy=uykulu, mahmur=🥱=The heat made me drowsy.
squeaky=gıcırdayan=🐭=The squeaky door woke the baby.
heirloom=aile yadigârı=🏺=This clock is a family heirloom.
oversleep=uyuyakalmak=⏰=I oversleep when I forget my alarm.`,
  'food.beginner': `
banana=muz=🍌=I eat a banana after lunch.
tea=çay=🍵=Do you want some tea?
chicken=tavuk=🍗=We have chicken for dinner.
salad=salata=🥗=The salad is fresh.
spoon=kaşık=🥄=I eat soup with a spoon.
sweet=tatlı=🍬=This apple is very sweet.`,
  'food.intermediate': `
stir=karıştırmak=🥄=You need to stir the soup slowly.
chop=doğramak=🔪=First, chop the onions.
bitter=buruk, acımsı=☕=This coffee is too bitter for me.
beverage=içecek=🥤=Which beverage would you like?
sour=ekşi=🍋=The lemon cake is a little sour.
bake=fırında pişirmek=🍞=I bake bread every Sunday.
starving=çok aç, açlıktan ölen=🐺=I'm starving! When is dinner?
seafood=deniz ürünleri=🦐=We ate seafood by the harbor.
nutritious=besleyici=🥦=Lentil soup is cheap and nutritious.
flavor=lezzet, aroma=🍦=My favorite flavor is vanilla.
peel=soymak=🍌=Can you peel the potatoes?
grain=tahıl=🌾=Rice is the most popular grain in Asia.`,
  'food.advanced': `
simmer=kısık ateşte pişirmek=🍲=Let the sauce simmer for an hour.
garnish=süslemek (yemeği)=🌿=We garnish the soup with mint.
palatable=yenebilir, damağa uygun=👅=Honey makes the medicine more palatable.
gourmet=gurme=👨‍🍳=He opened a gourmet restaurant.
ravenous=kurt gibi aç=🐺=We were ravenous after the hike.
marinate=marine etmek=🍖=You should marinate the chicken overnight.
perishable=çabuk bozulan=🧊=Keep perishable food in the fridge.
stale=bayat=🍞=The bread went stale in two days.
zest=kabuk rendesi=🍋=Add some lemon zest to the cake.
indulge=kendini şımartmak=🍫=I like to indulge in chocolate at the weekend.
scrumptious=enfes=😋=Her apple pie is scrumptious.
culinary=mutfak sanatına ait=🍽️=Gaziantep is a culinary capital.`,
  'travel.beginner': `
car=araba=🚗=We go to the beach by car.
city=şehir=🏙️=Istanbul is a big city.
road=yol=🛣️=The road is very long.
bridge=köprü=🌉=We walk over the bridge.
boat=tekne=⛵=The boat is small and blue.
island=ada=🏝️=We visit a small island.`,
  'travel.intermediate': `
explore=keşfetmek=🔦=We want to explore the old town.
crowded=kalabalık=👥=The museum is crowded at weekends.
cruise=gemi turu=🛳️=They went on a cruise last summer.
border=sınır (ülke)=🚧=We crossed the border at night.
fare=yol ücreti=🎫=The bus fare is higher this year.
harbor=liman=⚓=The boats return to the harbor at sunset.
scenic=manzaralı=🏞️=We took the scenic road along the coast.
vaccination=aşı=💉=You need a vaccination for this trip.
hostel=hostel, ucuz konaklama yeri=🛏️=We stayed in a hostel in Prague.
round trip=gidiş dönüş=🔄=A round trip is cheaper than two tickets.
seasick=deniz tutmuş=🤢=I get seasick on small boats.
wander=amaçsızca dolaşmak=🚶=I love to wander through narrow streets.`,
  'travel.advanced': `
detour=yolu uzatma, dolambaçlı yol=↩️=We made a detour to see the castle.
backpacker=sırt çantalı gezgin=🎒=Every backpacker loves this cheap hotel.
hospitality=misafirperverlik=🤗=The village is famous for its hospitality.
pilgrimage=hac yolculuğu=🕌=Thousands of people make the pilgrimage every year.
quaint=şirin, eski usul=🏡=We stayed in a quaint village.
voyage=uzun deniz yolculuğu=🚢=The voyage across the ocean took six weeks.
expedition=keşif gezisi=🧭=The expedition reached the North Pole.
stranded=mahsur kalmış=🏝️=We were stranded at the station all night.
bustling=hareketli, kalabalık=🏙️=We walked through the bustling market.
embark on=(yolculuğa) başlamak=⛵=They will embark on a trip around the world.
trek=zorlu yürüyüş=🥾=The trek through the mountains took five days.
nomad=göçebe=🐪=He lives like a nomad.`,
  'airport.beginner': `
wing=kanat=🪽=I can see the wing from my seat.
clock=saat (duvar)=🕐=The clock says ten.
wait=beklemek=⏳=We wait at the gate.
open=açık=🔓=The shop is open all night.
family=aile=👨‍👩‍👧‍👦=My family is at the airport.
help desk=yardım masası=💁=The help desk is over there.`,
  'airport.intermediate': `
carry-on=kabin bagajı=🧳=My carry-on fits under the seat.
crew=mürettebat=👩‍✈️=The crew arrived two hours early.
landing=iniş=🛬=The landing was very smooth.
trolley=bagaj arabası=🛒=I need a trolley for my bags.
fragile=kırılacak, hassas=🏺=Please be careful, this box is fragile.
conveyor belt=bagaj bandı=🛄=Put your bag on the conveyor belt.
duty-free=gümrüksüz=🛍️=She bought perfume at the duty-free shop.
valid=geçerli=✅=Your passport is not valid any more.
declare=beyan etmek=📢=Do you have anything to declare?
control tower=kontrol kulesi=🗼=The control tower gave us permission to land.
refuel=yakıt almak=⛽=The plane has to refuel before the next flight.
scale=tartı=⚖️=Put your suitcase on the scale, please.`,
  'airport.advanced': `
tarmac=uçakların park ettiği alan=🛣️=We waited on the tarmac for an hour.
taxiing=pistte ilerleme=🛞=Stay in your seat while the plane is taxiing.
jet bridge=yolcu körüğü=🌉=The jet bridge is out of service.
confiscate=el koymak=👮=They will confiscate any sharp objects.
air traffic control=hava trafik kontrolü=📡=We are waiting for air traffic control.
de-icing=buz çözme=❄️=The de-icing took twenty minutes.
cargo hold=kargo bölümü=📦=Your dog will travel in the cargo hold.
grounded=uçuşu durdurulmuş=⛔=All planes are grounded because of the fog.
unattended=sahipsiz, başıboş=💼=Never leave your bags unattended.
evacuate=tahliye etmek=🚨=They had to evacuate the terminal.
load sheet=yük ve denge formu=📋=The captain signed the load sheet.
clearance=izin, onay=🟢=The pilot is waiting for clearance to land.`,
  'office.beginner': `
printer=yazıcı=🖨️=The printer is next to the door.
pen=tükenmez kalem=🖊️=Can I use your pen?
bag=çanta=💼=My bag is under the desk.
coffee=kahve=☕=I drink coffee at work.
door=kapı=🚪=Please close the door.
floor=kat; zemin=🏢=We work on the second floor.`,
  'office.intermediate': `
postpone=ertelemek=⏭️=We have to postpone the meeting.
attach=eklemek, iliştirmek=📎=Don't forget to attach the file.
assist=yardımcı olmak=🤝=I can assist you with the report.
department=bölüm, departman=🏢=She works in the sales department.
approve=onaylamak=👍=My manager has to approve the plan.
purchase=satın alma=🛒=Every purchase needs a receipt.
employee=çalışan=🧑‍💼=Every employee has a card.
remind=hatırlatmak=🔔=Please remind me about the call.
resign=istifa etmek=👋=He decided to resign in May.
priority=öncelik=🥇=Safety is our first priority.
handle=üstesinden gelmek, ilgilenmek=🫴=I can handle this problem.
brief=kısa, özet=📄=She gave a brief talk about the project.`,
  'office.advanced': `
bureaucracy=bürokrasi=🗂️=The bureaucracy slowed everything down.
allocate=(kaynak) ayırmak=🧮=We need to allocate more time to testing.
consensus=fikir birliği=🤝=The team finally reached a consensus.
micromanage=her ayrıntıya karışmak=🔬=Good leaders don't micromanage.
outsource=dışarıdan hizmet almak=🌐=They decided to outsource the support work.
redundant=gereksiz, işten çıkarılmış=🗑️=This step in the process is redundant.
turnover=personel değişim oranı; ciro=🔃=The company has a high turnover of staff.
revenue=gelir=💵=Our revenue grew by ten percent.
merger=şirket birleşmesi=🔗=The merger will create a huge company.
bottom line=sonuç, işin özü=📉=The bottom line is that we need more time.
tentative=kesinleşmemiş=✏️=We have a tentative date for the launch.
accountable=sorumlu, hesap verebilir=🫵=Everyone is accountable for their own work.`,
  'interviews.beginner': `
young=genç=👦=My sister is young.
country=ülke=🌍=Turkey is a beautiful country.
language=dil=🗣️=English is an easy language.
number=numara, sayı=🔢=This is my phone number.
year=yıl=📅=I am ten this year.
smart=akıllı=🧠=Your brother is very smart.`,
  'interviews.intermediate': `
ambitious=hırslı=🏔️=She is young and ambitious.
hard-working=çalışkan=🐜=I am a hard-working person.
vacancy=açık pozisyon=🪑=There is a vacancy in our team.
reference=referans=📇=My old boss gave me a good reference.
applicant=başvuran kişi=🙋=Every applicant gets an answer.
responsibility=sorumluluk=🫡=I want more responsibility in my next job.
knowledge=bilgi=📚=My knowledge of history is good.
certificate=sertifika=📜=I have a certificate in first aid.
flexible=esnek=🤸=My working hours are flexible.
punctual=dakik=⏱️=I am always punctual.
solve=çözmek=🧩=I like to solve difficult problems.
career=kariyer=📈=He started his career as a teacher.`,
  'interviews.advanced': `
credentials=yeterlilik belgeleri=🪪=Please bring your credentials to the interview.
meticulous=titiz=🔍=She is meticulous about details.
proficient=yetkin=🎯=I am proficient in three languages.
self-motivated=kendi kendini motive eden=🔥=We need self-motivated people.
incentive=teşvik=🥕=A bonus is a good incentive.
versatile=çok yönlü=🔀=He is a versatile designer.
resourceful=becerikli, çare bulan=🧰=A resourceful person always finds a way.
relocate=(iş için) taşınmak=🚚=Are you willing to relocate?
expertise=uzmanlık=🎓=Her expertise is in marketing.
counteroffer=karşı teklif=↔️=They made a counteroffer the next day.
track record=geçmiş performans=📊=He has a strong track record in sales.
overqualified=fazla nitelikli=🦸=They said I was overqualified for the job.`,
  'school.beginner': `
school bag=okul çantası=🎒=My school bag is red.
ruler=cetvel=📏=I draw a line with a ruler.
board=tahta=🧑‍🏫=The teacher writes on the board.
word=kelime=🔤=I learn a new word every day.
count=saymak=🧮=I can count to one hundred.
page=sayfa=📄=Open your book at page ten.`,
  'school.intermediate': `
memorize=ezberlemek=🧠=I memorize ten words a day.
attend=katılmak, devam etmek=🏫=You must attend every lesson.
research=araştırma=🔬=We did some research on whales.
summary=özet=📝=Write a short summary of the story.
graduation=mezuniyet=🎓=Her graduation is in June.
chemistry=kimya=⚗️=We mix colors in chemistry class.
curious=meraklı=🐱=Curious students ask good questions.
concentrate=odaklanmak=🎯=I can't concentrate with loud music.
mistake=hata=❌=Everyone makes a mistake sometimes.
knowledgeable=bilgili=🦉=Our history teacher is very knowledgeable.
tutor=özel öğretmen=🧑‍🏫=My tutor comes on Wednesdays.
absent=yok, devamsız=👻=Two students are absent today.`,
  'school.advanced': `
comprehension=kavrama=💡=Reading comprehension takes practice.
faculty=fakülte; öğretim kadrosu=🏛️=The faculty voted for the new program.
peer=akran, denk=🧑‍🤝‍🧑=You will get feedback from a peer.
hypothesis=hipotez=🧪=Our hypothesis was wrong.
eloquent=güzel konuşan, etkili=🎙️=She gave an eloquent speech.
diligent=gayretli=🐝=He is a diligent student.
transcript=not dökümü=🧾=You need a transcript to apply.
syllabus=ders planı=📋=The exam dates are in the syllabus.
enroll=kaydolmak=✍️=I want to enroll in an evening course.
grasp=kavramak=✊=It took me a week to grasp the idea.
prerequisite=ön koşul=🔐=Math is a prerequisite for this course.
rote learning=ezbere öğrenme=🦜=Rote learning is not enough for this exam.`,
  'tech.beginner': `
phone=telefon=📱=My phone is new.
photo=fotoğraf=📷=I send a photo to my mom.
message=mesaj=💬=I have a message from Ali.
button=düğme=🔘=Press the red button.
camera=kamera=📸=The camera is on the desk.
send=göndermek=📤=I send a message to Ali.`,
  'tech.intermediate': `
device=cihaz=📟=You can use the app on any device.
wireless=kablosuz=🛜=I bought wireless headphones.
storage=depolama alanı=🗄️=My phone has no storage left.
encrypt=şifrelemek=🔐=We encrypt every message.
attachment=e-posta eki=📎=Don't open a strange attachment.
charger=şarj aleti=🔋=I left my charger at home.
search engine=arama motoru=🔎=Which search engine do you use?
delete=silmek=🗑️=Don't delete this file.
bandwidth=bant genişliği=📶=Video calls need a lot of bandwidth.
settings=ayarlar=⚙️=You can change the language in settings.
artificial intelligence=yapay zekâ=🤖=Artificial intelligence can write music.
virus=virüs=🦠=My computer has a virus.`,
  'tech.advanced': `
dependency=bağımlılık (kod)=🔗=This dependency is out of date.
throughput=birim zamanda işlenen miktar=🚿=The new server doubled our throughput.
vulnerability=güvenlik açığı=🕳️=They found a serious vulnerability.
redundancy=yedeklilik=👯=Redundancy keeps the system online.
seamless=kusursuz, pürüzsüz=🪡=The change was seamless for our users.
obsolete=modası geçmiş, eskimiş=📼=This phone will soon be obsolete.
debug=hata ayıklamak=🪲=It took me two hours to debug the code.
breach=ihlal=🚨=The company reported a data breach.
cutting-edge=son teknoloji=✂️=The lab uses cutting-edge technology.
workaround=geçici çözüm=🚧=We found a workaround for the problem.
compatible=uyumlu=🔌=Is this app compatible with my phone?
automate=otomatikleştirmek=🦾=We want to automate the tests.`,
  'hobbies.beginner': `
music=müzik=🎵=I listen to music at home.
ball=top=🏀=The children play with a ball.
camera=fotoğraf makinesi=📷=I take my camera to the park.
kite=uçurtma=🪁=My kite is in the sky.
toy=oyuncak=🧸=This toy is for my brother.
story=hikâye=📖=I read a story at night.`,
  'hobbies.intermediate': `
sew=dikiş dikmek=🧵=My aunt can sew beautiful dresses.
fishing=balık tutma=🎣=My father goes fishing on Sundays.
sketch=eskiz, taslak çizim=✏️=I made a sketch of the old bridge.
creative=yaratıcı=🎨=You need to be creative to write songs.
outdoors=açık havada=🌳=I love spending time outdoors.
sculpture=heykel=🗿=There is a big sculpture in the park.
climbing=tırmanış=🧗=Climbing is good for your arms.
canvas=tuval=🖼️=She painted flowers on a large canvas.
rehearse=prova yapmak=🎭=We rehearse the play every Friday.
handmade=el yapımı=🧶=I gave her a handmade scarf.
talented=yetenekli=🌟=Your son is a talented painter.
beginner's luck=acemi şansı=🍀=I won the game, but it was beginner's luck.`,
  'hobbies.advanced': `
embroidery=nakış=🪡=My grandmother taught me embroidery.
woodwork=ahşap işçiliği=🪵=He learned woodwork from his uncle.
stargazing=yıldız gözlemi=🔭=We went stargazing in the desert.
connoisseur=uzman, erbap=🍷=She is a connoisseur of modern art.
dexterity=el becerisi=🤹=Playing the violin needs dexterity.
memorabilia=hatıra eşyaları=🏅=He collects football memorabilia.
improvise=doğaçlama yapmak=🎷=Jazz musicians improvise on stage.
absorbing=sürükleyici=🧽=Chess is an absorbing game.
dabble in=amatörce uğraşmak=🖌️=I dabble in painting at weekends.
calligraphy=hat sanatı, kaligrafi=🖋️=Calligraphy needs a steady hand.
solitary=tek başına yapılan=🧍=Writing is a solitary hobby.
escapism=gerçeklerden kaçış=🚪=For many people, games are pure escapism.`,
  'nature.beginner': `
grass=çimen=🌱=The dog runs on the grass.
leaf=yaprak=🍃=The leaf is green.
moon=ay=🌙=The moon is big tonight.
stone=taş=🪨=I have a small white stone.
spring=ilkbahar=🌸=The flowers open in spring.
rainbow=gökkuşağı=🌈=Look, there is a rainbow!`,
  'nature.intermediate': `
lightning=şimşek=⚡=We saw lightning over the sea.
cliff=uçurum, yar=🧗=Don't stand near the cliff.
shore=kıyı=🐚=We found shells on the shore.
earthquake=deprem=🏚️=The earthquake lasted ten seconds.
flood=sel=🌊=The flood damaged many houses.
soil=toprak=🪴=These plants need rich soil.
breeze=esinti=🍃=A cool breeze came from the sea.
branch=dal=🌿=A bird is sitting on the branch.
root=kök=🫚=The root of this tree is very long.
desert=çöl=🏜️=It is cold in the desert at night.
sunset=gün batımı=🌇=We watched the sunset from the hill.
mild=ılıman=🌤️=Winters are mild in Antalya.`,
  'nature.advanced': `
erosion=erozyon=⛰️=Trees protect the land from erosion.
wilderness=vahşi doğa, el değmemiş doğa=🏕️=They spent a month in the wilderness.
blizzard=kar fırtınası=🌨️=The blizzard closed every road.
fertile=verimli (toprak)=🌾=The valley has fertile soil.
lush=yemyeşil, gür=🌴=The island is lush and green.
barren=çorak=🏜️=Nothing grows on this barren land.
conservation=doğayı koruma=🛡️=The park is a conservation area.
downpour=sağanak=⛈️=We got wet in a sudden downpour.
glacier=buzul=🧊=The glacier is getting smaller every year.
pristine=el değmemiş, tertemiz=💎=The lake is still pristine.
emission=salım, emisyon=🏭=The law limits every emission from the factory.
dormant=uykuda (yanardağ)=🌋=The volcano has been dormant for centuries.`,
  'animals.beginner': `
bear=ayı=🐻=The bear likes honey.
frog=kurbağa=🐸=The frog is green.
elephant=fil=🐘=The elephant is very big.
bee=arı=🐝=A bee is on the flower.
chick=civciv=🐥=The chick is yellow.
mouse=fare=🐭=The cat sees a mouse.`,
  'animals.intermediate': `
beak=gaga=🦜=The parrot opened its beak.
hoof=toynak=🐴=The horse hurt its hoof.
whale=balina=🐋=We saw a whale from the boat.
poisonous=zehirli=🐍=This snake is not poisonous.
cage=kafes=🪹=The bird flew out of its cage.
insect=böcek=🐞=An insect has six legs.
owl=baykuş=🦉=I heard an owl last night.
squirrel=sincap=🐿️=A squirrel ran up the tree.
bark=havlamak=🐕=Our dog doesn't bark at night.
bite=ısırmak=🦷=Don't worry, the dog won't bite.
playful=oyuncu=🐬=Dolphins are smart and playful.
hatch=yumurtadan çıkmak=🐣=The eggs will hatch next week.`,
  'animals.advanced': `
mammal=memeli=🐋=The whale is the largest mammal.
reptile=sürüngen=🦎=A lizard is a small reptile.
scavenger=leşçil hayvan=🦅=The vulture is a famous scavenger.
venomous=zehirli (ısıran, sokan)=🐍=Some venomous snakes live in the desert.
offspring=yavru=🐣=The lion protects its offspring.
hibernate=kış uykusuna yatmak=🐻=Bears hibernate in winter.
domesticated=evcilleştirilmiş=🐑=Sheep were domesticated thousands of years ago.
carnivore=etçil=🥩=The tiger is a carnivore.
burrow=yuva, in (toprak altında)=🐇=The rabbit ran into its burrow.
swarm=böcek topluluğu=🐝=A swarm of bees flew over the garden.
instinct=içgüdü=🧠=Birds fly south by instinct.
thrive=gelişmek, serpilmek=🌿=Camels thrive in the desert.`,
  'feelings.beginner': `
fine=iyi=🙂=I am fine, thank you.
thirsty=susamış=🥤=I am thirsty after the game.
sick=hasta=🤒=My brother is sick today.
lucky=şanslı=🍀=I am lucky to have you.
brave=cesur=🦁=You are a brave girl.
surprised=şaşırmış=😮=Mom is surprised to see me.`,
  'feelings.intermediate': `
ashamed=utanmış, mahcup=😳=He was ashamed of his words.
hopeful=umutlu=🌅=We are hopeful about the future.
annoyed=sinir olmuş=😒=She was annoyed by the noise.
confused=kafası karışmış=😕=I am confused about the time.
homesick=evini özleyen=🏠=I felt homesick in my first week abroad.
cheerful=neşeli=😄=She is cheerful even on Mondays.
regret=pişman olmak=😞=I regret selling my guitar.
trust=güvenmek=🤝=I trust my best friend.
terrified=dehşete kapılmış=😱=I am terrified of snakes.
sensitive=hassas, duygusal=🌸=He is sensitive about his hair.
stubborn=inatçı=🐐=My little brother is very stubborn.
moody=bir anı bir anına uymayan=🎭=I get moody when I don't sleep.`,
  'feelings.advanced': `
melancholy=hüzün, melankoli=🌧️=The song has a quiet melancholy.
exasperated=sabrı tükenmiş=😤=The teacher sounded exasperated.
compassion=merhamet, şefkat=💗=Nurses need patience and compassion.
resentment=içerleme, kırgınlık=😠=He spoke without any resentment.
serene=huzurlu, dingin=🧘=She looked calm and serene.
bewildered=şaşkına dönmüş=😵=The tourists looked bewildered.
gloomy=kasvetli, karamsar=☁️=Don't be so gloomy about the exam.
envious=kıskanan, imrenen=👀=I am envious of your garden.
devastated=yıkılmış, perişan=💔=They were devastated by the news.
enthusiastic=hevesli, coşkulu=🤩=The fans were loud and enthusiastic.
restless=huzursuz, yerinde duramayan=🔄=The children got restless on the long trip.
reluctant=isteksiz=🐌=He was reluctant to answer.`,
  'music.beginner': `
violin=keman=🎻=She plays the violin.
trumpet=trompet=🎺=The trumpet is very loud.
quiet=sessiz=🤫=This song is slow and quiet.
night=gece=🌃=We dance all night.
poster=poster, afiş=🖼️=I have a poster of Manifest in my room.
microphone=mikrofon=🎤=He sings into the microphone.`,
  'music.intermediate': `
melody=ezgi, melodi=🎵=I can't forget this melody.
rhythm=ritim=🥁=Clap your hands to the rhythm.
composer=besteci=🎼=Mozart was a famous composer.
award=ödül=🏆=The band won an award for this song.
applause=alkış=👏=The applause lasted five minutes.
record label=plak şirketi=💿=They signed with a big record label.
performance=performans, gösteri=💃=The dance performance by Manifest was amazing.
volume=ses seviyesi=🔊=Please turn down the volume.
duet=düet=👯=They sang a duet at the end.
busker=sokak müzisyeni=🎸=A busker was playing near the station.
headphones=kulaklık=🎧=I wear headphones on the bus.
idol=idol, hayran olunan kişi=🌟=I met my idol after the show.`,
  'music.advanced': `
harmony=armoni, uyum=🎶=The four voices sing in harmony.
ballad=balad, yavaş şarkı=🕯️=The album ends with a slow ballad.
acoustics=akustik=🏛️=The old theater has great acoustics.
virtuoso=virtüöz=🎻=She is a piano virtuoso.
anthem=marş=🏳️=The song became an anthem for young people.
rendition=yorum, icra=🎤=I loved his rendition of the old song.
pitch=ses perdesi=🎚️=She can sing at a very high pitch.
royalties=telif geliri=💰=The writer still earns royalties from the song.
soundtrack=film müziği=🎞️=The soundtrack is better than the film.
prodigy=harika çocuk=🧒=He was a child prodigy.
discography=diskografi, albüm listesi=💽=I know the whole discography of Manifest.
mesmerizing=büyüleyici=🌀=The dance was mesmerizing.`,
  'sports.beginner': `
game=maç, oyun=🏟️=The game starts at three.
team=takım=👫=Our team is very good.
bike=bisiklet=🚲=I ride my bike to school.
winner=kazanan=🏆=Ela is the winner today.
slow=yavaş=🐢=The turtle is slow.
throw=atmak=🤾=Throw the ball to me.`,
  'sports.intermediate': `
defeat=yenilgi=🏳️=It was our first defeat this year.
champion=şampiyon=🏆=She is the world champion.
whistle=düdük=📣=The game ends with a whistle.
sweat=terlemek=😅=I sweat a lot when I run.
stretch=esnemek=🤸=Always stretch before you run.
spectator=seyirci=👀=Every spectator stood up and clapped.
captain=kaptan=🧢=The captain scored the last goal.
balance=denge=⚖️=Yoga is good for your balance.
medal=madalya=🥇=He won a gold medal in swimming.
marathon=maraton=🏃=She ran her first marathon in Berlin.
athlete=sporcu=🏃=A good athlete sleeps well.
teammate=takım arkadaşı=🤝=He passed the ball to his teammate.`,
  'sports.advanced': `
agility=çeviklik=🐆=Tennis needs speed and agility.
grueling=yorucu, çetin=🥵=It was a grueling race.
relentless=amansız, durmak bilmeyen=🌪️=Their attack was relentless.
dehydrated=susuz kalmış=🥤=Drink water or you will get dehydrated.
penalty shootout=penaltı atışları=🥅=They won the penalty shootout.
morale=moral=📣=The goal was good for the team's morale.
sprint=depar, kısa mesafe koşusu=🏃=She won the race with a final sprint.
undefeated=yenilgisiz=🛡️=The team is still undefeated.
setback=aksilik, gerileme=🚧=The injury was a serious setback.
formidable=zorlu, heybetli=🦍=We face a formidable opponent on Sunday.
discipline=disiplin=🥋=Karate teaches discipline.
runner-up=ikinci (yarışmada)=🥈=He was the runner-up last year.`,
  'movies.beginner': `
ticket=bilet=🎟️=I have a ticket for the movie.
king=kral=🤴=The king lives in a big house.
dragon=ejderha=🐉=The dragon is red and big.
magic=sihir=🪄=The girl has a magic hat.
ghost=hayalet=👻=The ghost is not scary.
voice=ses=🗣️=The hero has a nice voice.`,
  'movies.intermediate': `
screen time=ekranda görünme süresi=⏱️=The hero's dog gets a lot of screen time.
villain=kötü karakter=🦹=The villain has the best lines.
costume=kostüm=👗=Her costume took a month to make.
audition=seçmeler=🎬=She has an audition tomorrow.
documentary=belgesel=🎥=We watched a documentary about whales.
stunt=dublör gösterisi, tehlikeli sahne=🏍️=He did every stunt himself.
ending=son, bitiş=🔚=The ending made me cry.
narrator=anlatıcı=🗣️=The narrator has a deep voice.
fictional=kurgusal=🦄=The town in the film is fictional.
dubbed=dublajlı=🎙️=I don't like dubbed films.
rating=puan, değerlendirme=⭐=This film has a high rating.
special effects=özel efektler=💥=The special effects look real.`,
  'movies.advanced': `
adaptation=uyarlama=📕=The film is an adaptation of a famous novel.
blockbuster=gişe rekortmeni=💣=It was the biggest blockbuster of the summer.
flashback=geriye dönüş sahnesi=⏪=The story is told in a long flashback.
ensemble=topluluk, kadro=🎭=The film has a brilliant ensemble.
satire=hiciv=🤡=The series is a satire about office life.
suspense=gerilim, merak=😰=The director is a master of suspense.
cameo=kısa konuk rolü=📸=The writer makes a cameo in the film.
gripping=sürükleyici=✊=It is a gripping story from start to finish.
far-fetched=inandırıcı olmayan, abartılı=🛸=The plot is a bit far-fetched.
heartwarming=iç ısıtan=💖=It is a heartwarming film about friendship.
antagonist=karşı karakter=🦹=The antagonist is more interesting than the hero.
remake=yeniden çevrim=🔁=The remake is not as good as the original.`,
  'shopping.beginner': `
hat=şapka=👒=I want a blue hat.
shirt=gömlek=👔=This shirt is clean.
box=kutu=📦=The shoes are in the box.
gift=hediye=🎁=I buy a gift for Mom.
small=küçük=🐜=The dress is too small.
sell=satmak=🏪=They sell toys here.`,
  'shopping.intermediate': `
affordable=uygun fiyatlı=🏷️=We need an affordable sofa.
queue=kuyruk, sıra=🚶=There is a long queue at the door.
checkout=kasa=🛒=Please pay at the checkout.
delivery=teslimat=🚚=Delivery is free this week.
damaged=hasarlı=📦=The box was damaged when it arrived.
wallet=cüzdan=👛=I left my wallet at home.
guarantee=garanti=🛡️=The phone has a two-year guarantee.
quality=kalite=💎=The quality of this coat is excellent.
complaint=şikâyet=😠=I want to make a complaint.
trend=akım, moda=📈=Big hats are the new trend.
second-hand=ikinci el=♻️=I buy second-hand books.
shelf=raf=📚=The milk is on the top shelf.`,
  'shopping.advanced': `
merchant=tüccar=🧔=The merchant sold silk and spices.
retail=perakende=🏬=She has worked in retail for ten years.
wholesale=toptan=🏭=We buy our coffee at wholesale prices.
exorbitant=fahiş=💸=The price of the ticket was exorbitant.
lavish=gösterişli, savurgan=👑=He bought lavish gifts for everyone.
voucher=hediye çeki, kupon=🎟️=You can pay with this voucher.
authentic=orijinal, gerçek=✅=Is this bag authentic?
hoard=stoklamak, biriktirmek=🐿️=Some people hoard sugar and oil.
loyalty card=sadakat kartı=💳=Do you have a loyalty card?
defective=kusurlu, arızalı=🔧=They replaced the defective phone.
clearance sale=tasfiye satışı=🏷️=I found these boots in a clearance sale.
commodity=ticari mal, emtia=🛢️=Coffee is an important commodity.`,
}

export const MORE_WORDS = Object.fromEntries(
  Object.entries(TEXT).map(([key, text]) => [key, text.trim().split('\n').map((line) => line.split('='))]),
)

// Words of the first set that turned out too easy for their level. They are no longer taught or
// reviewed; saved progress and album cards of explorers who already met them stay.
export const TOO_EASY = new Set(
  Object.entries({
    'daily.intermediate': 'routine|furniture',
    'food.intermediate': 'menu|order|fresh|dessert',
    'food.advanced': 'homemade',
    'travel.intermediate': 'tourist|guide',
    'airport.intermediate': 'cancel|arrival|passenger',
    'office.intermediate': 'task|project|manager|report',
    'interviews.intermediate': 'interview|company|position',
    'interviews.advanced': 'hire',
    'school.intermediate': 'exam|library|notes|subject|grade',
    'tech.intermediate': 'update|user|software|download',
    'hobbies.intermediate': 'collect|camping|chess',
    'nature.intermediate': 'forest|storm|cloudy|lake|season',
    'nature.advanced': 'pollution',
    'animals.intermediate': 'wild|tail|pet|feed',
    'feelings.intermediate': 'shy|excited|upset',
    'music.intermediate': 'concert|album|playlist',
    'music.advanced': 'music video',
    'sports.intermediate': 'coach|match|score|gym',
    'movies.intermediate': 'series|actor|scene|character',
    'shopping.intermediate': 'cash|size|sale|online|customer',
  }).flatMap(([key, words]) => words.split('|').map((w) => `${key}.${w.replace(' ', '-')}`)),
)
