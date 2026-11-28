# Crusher Run store texts (App Store + Google Play), 7 languages. Run: python3 texts.py -> checks limits and writes STORE-TEXTS.md + store.json
import json
T = {
 'en-US': dict(
  name='Crusher Run: Quarry Simulator',
  subtitle='Run a real jaw crusher',
  short='Run a jaw crusher in your own quarry. Real rock physics, no idle clicking.',
  promo='Tip shot rock, break oversize blocks with the sledge and keep the motor out of the red. A hands-on quarry simulator.',
  keywords='rock,stone,crushing,mining,gravel,aggregate,excavator,truck,machine,construction,physics,industry',
  long='''Your own aggregate quarry. A used 1998 jaw crusher with half-worn plates, a tractor with a tipping trailer and a bench full of shot rock. Can you keep it running?

Crusher Run is a hands-on quarry simulator seen from the side. Every rock is its own physics body: it tumbles off the feeder, wedges in the jaw, cracks along its grain and breaks into real pieces. Nothing is faked and nothing plays itself.

YOU RUN THE MACHINE
• Tip loads onto the vibrating feeder and set the feed rate yourself
• Watch the motor amps: push too hard and the jaw stalls
• Break oversize blocks with the sledge, pry bridged rocks loose and lift stuck slabs out with the chain
• Tramp steel in the feed? Stop the crusher before it breaks the toggle plate
• Set the closed side setting (CSS) to hit the size your customers ordered

KEEP IT ALIVE
• Jaw plates wear tooth by tooth: turn them, swap them, buy manganese
• V-belts, bearings and toggle plates need service between shifts
• Granite, gneiss, gabbro, marble and mica schist all crush differently

GROW THE PLANT
• Deliver orders for crusher run, sub-base, base course and screened aggregates
• Borrow from the bank, buy a bigger jaw: four crushers from PE-400×600 to PE-1200×1500
• Add a hydraulic breaker, tracked chassis, screens, a cone crusher, an impact crusher, a VSI sand crusher and a second crushing line
• 22 goals guide you from the first load to a full crushing plant

FAIR TO PLAY
• No ads and no purchases in this version
• Plays fully offline, no account, no data collected
• Your progress is saved on your device

Made by Studio.grane, a small independent game studio.'''),
 'no-NO': dict(
  name='Crusher Run: Steinknuser',
  subtitle='Kjør en ekte kjeftknuser',
  short='Kjør en kjeftknuser i ditt eget steinbrudd. Ekte steinfysikk, ingen idle.',
  promo='Tipp sprengstein, knus overstore blokker med slegga og hold motoren unna rødt. En steinbrudd-simulator der du gjør jobben selv.',
  keywords='stein,pukk,grus,knuser,steinbrudd,gravemaskin,lastebil,maskin,anlegg,fysikk,simulator,industri',
  long='''Ditt eget pukkverk. En brukt kjeftknuser fra 1998 med halvslitte plater, en traktor med tippvogn og en pall full av sprengstein. Klarer du å holde den i gang?

Crusher Run er en steinbrudd-simulator sett fra siden, der du gjør jobben selv. Hver stein er sitt eget fysiske legeme: den triller av materen, kiler seg i kjeften, sprekker langs skiferen og brekker i ekte biter. Ingenting er jukset, og ingenting spiller seg selv.

DU KJØRER MASKINEN
• Tipp lass på vibrasjonsmateren og still matehastigheten selv
• Følg med på ampere: kjører du for hardt, stopper kjeften
• Knus overstore blokker med slegga, bryt løs steiner som har kilt seg og løft ut fastkjørte heller med kjettingen
• Skrapjern i materialet? Stopp knuseren før trykkplaten ryker
• Still spalteåpningen (CSS) så steinen får den størrelsen kunden har bestilt

HOLD DEN I LIVE
• Kjeftplatene slites tann for tann: snu dem, bytt dem, kjøp manganstål
• Kileremmer, lagre og trykkplater må ha service mellom skiftene
• Granitt, gneis, gabbro, marmor og glimmerskifer knuses ulikt

BYGG UT ANLEGGET
• Lever bestillinger på knust fjell, forsterkningslag, bærelag og sortert pukk
• Lån i banken og kjøp større kjeft: fire knusere fra PE-400×600 til PE-1200×1500
• Hydraulisk pigghammer, beltegående knuser, sikt, kjegleknuser, slagknuser, VSI-sandknuser og en ekstra knuselinje
• 22 mål tar deg fra første lass til et helt knuseanlegg

RETTFERDIG
• Ingen reklame og ingen kjøp i denne versjonen
• Virker helt uten nett, ingen konto, ingen data samles inn
• Fremgangen lagres på enheten din

Spillet er på engelsk.

Laget av Studio.grane, et lite, uavhengig spillstudio.'''),
 'de-DE': dict(
  name='Crusher Run: Steinbruch-Sim',
  subtitle='Steuere einen echten Brecher',
  short='Steuere einen Backenbrecher im eigenen Steinbruch. Echte Steinphysik, kein Idle.',
  promo='Kipp Sprenggestein, zerschlag Überkorn mit dem Vorschlaghammer und halte den Motor aus dem roten Bereich.',
  keywords='stein,schotter,kies,brecher,bergbau,bagger,lkw,maschine,baustelle,physik,simulator,industrie',
  long='''Dein eigener Schotter-Steinbruch. Ein gebrauchter Backenbrecher von 1998 mit halb abgenutzten Platten, ein Traktor mit Kippanhänger und eine Sohle voller Sprenggestein. Hältst du ihn am Laufen?

Crusher Run ist eine Steinbruch-Simulation in der Seitenansicht, bei der du selbst anpackst. Jeder Stein ist ein eigener Physikkörper: Er rollt vom Aufgeber, verkeilt sich im Brechmaul, reißt entlang seiner Schichtung und zerbricht in echte Stücke. Nichts ist getrickst, nichts spielt sich von selbst.

DU BEDIENST DIE MASCHINE
• Kipp Ladungen auf den Schwingaufgeber und stell die Aufgabeleistung selbst ein
• Behalte den Motorstrom im Blick: Zu viel, und der Brecher bleibt stehen
• Zerschlag Überkorn mit dem Vorschlaghammer, hebel Brücken los und zieh feste Platten mit der Kette heraus
• Eisen im Material? Halte den Brecher an, bevor die Druckplatte bricht
• Stell die Spaltweite (CSS) auf die Körnung ein, die der Kunde bestellt hat

HALTE IHN AM LEBEN
• Brechbacken verschleißen Zahn für Zahn: wenden, tauschen, Manganstahl kaufen
• Keilriemen, Lager und Druckplatten brauchen Wartung zwischen den Schichten
• Granit, Gneis, Gabbro, Marmor und Glimmerschiefer brechen unterschiedlich

BAU DIE ANLAGE AUS
• Liefere Aufträge für Brechkorn, Frostschutz, Tragschicht und gesiebten Schotter
• Nimm einen Kredit auf und kauf größere Brecher: vier Modelle von PE-400×600 bis PE-1200×1500
• Hydraulikhammer, Raupenfahrwerk, Siebanlage, Kegelbrecher, Prallbrecher, VSI-Sandbrecher und eine zweite Brechlinie
• 22 Ziele führen dich von der ersten Ladung bis zur kompletten Brechanlage

FAIR
• Keine Werbung und keine Käufe in dieser Version
• Komplett offline spielbar, kein Konto, keine Datenerfassung
• Dein Fortschritt wird auf deinem Gerät gespeichert

Das Spiel ist auf Englisch.

Von Studio.grane, einem kleinen unabhängigen Spielestudio.'''),
 'fr-FR': dict(
  name='Crusher Run: Carrière',
  subtitle='Pilotez un vrai concasseur',
  short='Pilotez un concasseur à mâchoires dans votre carrière, avec une vraie physique.',
  promo='Basculez la roche abattue, cassez les hors-gabarits à la masse et gardez le moteur hors du rouge.',
  keywords='pierre,roche,granulat,gravier,concassage,mine,pelleteuse,camion,machine,chantier,physique,simulateur',
  long='''Votre propre carrière de granulats. Un concasseur à mâchoires d'occasion de 1998 aux plaques à moitié usées, un tracteur avec une benne basculante et un gradin plein de roche abattue. Saurez-vous le faire tourner ?

Crusher Run est un simulateur de carrière vu de côté, où vous faites le travail vous-même. Chaque pierre est un vrai corps physique : elle roule du distributeur, se coince dans la mâchoire, se fend selon son grain et se brise en vrais morceaux. Rien n'est truqué et rien ne joue tout seul.

VOUS PILOTEZ LA MACHINE
• Basculez les chargements sur l'alimentateur vibrant et réglez le débit vous-même
• Surveillez l'intensité du moteur : trop fort et la mâchoire cale
• Cassez les blocs hors-gabarit à la masse, dégagez les voûtes au pied-de-biche et sortez les dalles coincées à la chaîne
• De la ferraille dans le flux ? Arrêtez le concasseur avant que la plaque de genouillère ne casse
• Réglez l'ouverture de sortie (CSS) sur la taille commandée par le client

GARDEZ-LE EN VIE
• Les plaques de mâchoire s'usent dent par dent : retournez-les, changez-les, passez au manganèse
• Courroies, roulements et genouillères demandent de l'entretien entre les postes
• Granite, gneiss, gabbro, marbre et micaschiste se concassent différemment

AGRANDISSEZ L'INSTALLATION
• Livrez des commandes de tout-venant, couche de forme, couche de base et granulats criblés
• Empruntez à la banque et achetez une plus grande mâchoire : quatre concasseurs, du PE-400×600 au PE-1200×1500
• Brise-roche hydraulique, châssis sur chenilles, cribles, concasseur à cône, concasseur à percussion, concasseur VSI et une seconde ligne
• 22 objectifs vous guident du premier chargement à une installation complète

JUSTE
• Pas de publicité et pas d'achats dans cette version
• Fonctionne entièrement hors ligne, sans compte, sans collecte de données
• Votre progression est enregistrée sur votre appareil

Le jeu est en anglais.

Créé par Studio.grane, un petit studio de jeux indépendant.'''),
 'es-ES': dict(
  name='Crusher Run: Cantera',
  subtitle='Maneja una machacadora real',
  short='Maneja una trituradora de mandíbulas en tu cantera. Física real, sin idle.',
  promo='Vuelca roca volada, rompe los bloques grandes con el mazo y mantén el motor fuera del rojo.',
  keywords='piedra,roca,grava,árido,trituradora,minería,excavadora,camión,máquina,obra,física,simulador',
  long='''Tu propia cantera de áridos. Una trituradora de mandíbulas usada de 1998 con las placas a medio gastar, un tractor con remolque basculante y un banco lleno de roca volada. ¿Podrás mantenerla en marcha?

Crusher Run es un simulador de cantera visto de lado, en el que haces el trabajo tú mismo. Cada piedra es un cuerpo físico propio: rueda del alimentador, se atasca en la mandíbula, se raja por su veta y se parte en trozos reales. Nada es falso y nada se juega solo.

TÚ MANEJAS LA MÁQUINA
• Vuelca cargas en el alimentador vibrante y ajusta el caudal tú mismo
• Vigila los amperios del motor: si fuerzas demasiado, la mandíbula se cala
• Rompe los bloques grandes con el mazo, suelta las piedras acuñadas con la palanca y saca las losas atascadas con la cadena
• ¿Hierro en el material? Para la trituradora antes de que se rompa la placa de articulación
• Ajusta la abertura de salida (CSS) al tamaño que pidió el cliente

MANTENLA VIVA
• Las placas se desgastan diente a diente: dales la vuelta, cámbialas, compra manganeso
• Correas, rodamientos y placas de articulación necesitan servicio entre turnos
• Granito, gneis, gabro, mármol y micaesquisto se trituran de forma distinta

AMPLÍA LA PLANTA
• Entrega pedidos de todo-uno, subbase, base y áridos cribados
• Pide un préstamo y compra una mandíbula mayor: cuatro trituradoras, de la PE-400×600 a la PE-1200×1500
• Martillo hidráulico, chasis de orugas, cribas, cono, trituradora de impacto, VSI para arena y una segunda línea
• 22 objetivos te llevan de la primera carga a una planta completa

JUSTO
• Sin anuncios y sin compras en esta versión
• Funciona sin conexión, sin cuenta y sin recopilar datos
• Tu progreso se guarda en tu dispositivo

El juego está en inglés.

Hecho por Studio.grane, un pequeño estudio de juegos independiente.'''),
 'es-419': dict(
  name='Crusher Run: Cantera',
  subtitle='Opera una trituradora real',
  short='Opera una trituradora de quijadas en tu cantera. Física real, sin idle.',
  promo='Descarga roca de voladura, rompe los bloques grandes con el marro y mantén el motor fuera del rojo.',
  keywords='piedra,roca,grava,agregado,trituradora,minería,excavadora,camión,máquina,obra,física,simulador',
  long='''Tu propia cantera de agregados. Una trituradora de quijadas usada de 1998 con las placas a medio gastar, un tractor con remolque de volteo y un banco lleno de roca de voladura. ¿Podrás mantenerla funcionando?

Crusher Run es un simulador de cantera visto de lado, en el que haces el trabajo tú mismo. Cada piedra es un cuerpo físico propio: rueda del alimentador, se atora en la quijada, se agrieta por su veta y se parte en pedazos reales. Nada es falso y nada se juega solo.

TÚ OPERAS LA MÁQUINA
• Descarga cargas en el alimentador vibratorio y ajusta el flujo tú mismo
• Vigila los amperes del motor: si lo fuerzas, la quijada se detiene
• Rompe los bloques grandes con el marro, suelta las piedras trabadas con la barreta y saca las lajas atoradas con la cadena
• ¿Fierro en el material? Detén la trituradora antes de que se rompa la placa de articulación
• Ajusta la abertura de descarga (CSS) al tamaño que pidió el cliente

MANTENLA VIVA
• Las placas se desgastan diente por diente: voltéalas, cámbialas, compra manganeso
• Bandas, rodamientos y placas de articulación necesitan servicio entre turnos
• Granito, gneis, gabro, mármol y esquisto de mica se trituran distinto

HAZ CRECER LA PLANTA
• Entrega pedidos de material triturado, subbase, base y agregados cribados
• Pide un préstamo y compra una quijada más grande: cuatro trituradoras, de la PE-400×600 a la PE-1200×1500
• Martillo hidráulico, chasis de orugas, cribas, cono, trituradora de impacto, VSI para arena y una segunda línea
• 22 objetivos te llevan de la primera carga a una planta completa

JUSTO
• Sin anuncios y sin compras en esta versión
• Funciona sin conexión, sin cuenta y sin recopilar datos
• Tu progreso se guarda en tu dispositivo

El juego está en inglés.

Hecho por Studio.grane, un pequeño estudio de juegos independiente.'''),
 'pt-BR': dict(
  name='Crusher Run: Pedreira',
  subtitle='Opere um britador de verdade',
  short='Opere um britador de mandíbulas na sua pedreira. Física real, nada de idle.',
  promo='Despeje rocha detonada, quebre os matacões na marreta e mantenha o motor fora do vermelho.',
  keywords='pedra,rocha,brita,cascalho,britador,mineração,escavadeira,caminhão,máquina,obra,física,simulador',
  long='''Sua própria pedreira de brita. Um britador de mandíbulas usado de 1998 com as placas meio gastas, um trator com carreta basculante e uma bancada cheia de rocha detonada. Você consegue mantê-lo rodando?

Crusher Run é um simulador de pedreira visto de lado, em que você mesmo faz o trabalho. Cada pedra é um corpo físico próprio: rola do alimentador, entala na mandíbula, trinca no sentido do veio e se parte em pedaços reais. Nada é falso e nada joga sozinho.

VOCÊ OPERA A MÁQUINA
• Despeje cargas no alimentador vibratório e ajuste a vazão você mesmo
• Fique de olho na corrente do motor: forçou demais, a mandíbula trava
• Quebre matacões na marreta, solte pedras engastadas com a alavanca e tire lajes presas com a corrente
• Ferro no material? Pare o britador antes que a placa de articulação quebre
• Ajuste a abertura de saída (APF) para o tamanho que o cliente pediu

MANTENHA-O VIVO
• As placas se desgastam dente por dente: vire, troque, compre manganês
• Correias, rolamentos e placas de articulação precisam de manutenção entre turnos
• Granito, gnaisse, gabro, mármore e micaxisto britam de jeitos diferentes

AUMENTE A USINA
• Entregue pedidos de bica corrida, sub-base, base e brita peneirada
• Pegue um empréstimo e compre uma mandíbula maior: quatro britadores, do PE-400×600 ao PE-1200×1500
• Rompedor hidráulico, chassi de esteiras, peneiras, britador cônico, britador de impacto, VSI para areia e uma segunda linha
• 22 metas levam você da primeira carga a uma usina completa

JUSTO
• Sem anúncios e sem compras nesta versão
• Funciona totalmente offline, sem conta e sem coleta de dados
• Seu progresso fica salvo no seu aparelho

O jogo está em inglês.

Feito pela Studio.grane, um pequeno estúdio de jogos independente.'''),
}
LIM = dict(name=30, subtitle=30, short=80, promo=170, keywords=100, long=4000)
bad = []
for lang, d in T.items():
    for k, lim in LIM.items():
        if len(d[k]) > lim: bad.append(f'{lang} {k} {len(d[k])}>{lim}')
    kw = [w.lower() for w in d['keywords'].split(',')]
    if any(' ' in w for w in kw): bad.append(f'{lang} keyword with space')
print('\n'.join(bad) or 'all within limits')
json.dump(T, open('store.json', 'w'), ensure_ascii=False, indent=1)
out = ['# Crusher Run – butikktekster (App Store + Google Play)', '',
 'Lages av `python3 texts.py` (sjekker lengdene). Felter: navn/tittel (30), undertittel Apple (30), kort beskrivelse Play (80), promotekst Apple (170), søkeord Apple (100, ikke ord fra navnet), lang beskrivelse (4000).',
 '', 'Kategori: **Spill → Simulering** (Apple: Games / Simulation, sekundær Strategy; Google Play: Simulering). Molten Mill går som Idle/Casual – ikke samme kategori. Spillet selv er på engelsk; ikke-engelske tekster sier det.', '']
for lang, d in T.items():
    out += [f'## {lang}', '', f'**Navn:** {d["name"]} ({len(d["name"])})  ', f'**Undertittel (Apple):** {d["subtitle"]} ({len(d["subtitle"])})  ',
            f'**Kort beskrivelse (Play):** {d["short"]} ({len(d["short"])})  ', f'**Promotekst (Apple):** {d["promo"]} ({len(d["promo"])})  ',
            f'**Søkeord (Apple):** `{d["keywords"]}` ({len(d["keywords"])})', '', '**Lang beskrivelse** (' + str(len(d['long'])) + ' tegn):', '', '```', d['long'], '```', '']
open('STORE-TEXTS.md', 'w').write('\n'.join(out))
