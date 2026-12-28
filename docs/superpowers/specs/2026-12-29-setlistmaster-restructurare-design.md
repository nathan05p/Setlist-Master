# SetlistMaster: design, arhitectură și infrastructură

Data: 29 decembrie 2026. Stare: **aprobat pentru etapa 1** (29 decembrie 2026). Nimic din acest document nu este construit încă. Planul de lucru: `docs/superpowers/plans/2026-12-29-etapa-1-baza.md`.

Cum se citește: capitolele 1–4 spun ce facem și cum arată. Capitolele 5–8 spun cum se construiește. Capitolul 9 detaliază prima etapă, singura care se planifică acum. Etapele 2–5 primesc fiecare un design scurt propriu înainte de a fi construite.

## 1. Ce facem și de ce

**Pentru cine.** Music directorul sau worship leaderul care pregătește duminica și cântă la pian.

**Ce se întâmplă azi.** Biserica ține piesele, predica și prezentările în Planning Center. La pian, MD-ul se uită în Music Stand sau doar la listă și cântă din memoria repetițiilor și din intuiție. SetlistMaster are multe funcții, dar nu a ajuns încă folosit într-un serviciu: nu e destul de stabil și nu ajungi direct unde trebuie.

**Ideea.** Aduci duminica din Planning Center, o faci a ta și o cânți. Aplicația ține minte ce ați stabilit la repetiție și îți arată exact când ai nevoie.

**Reușita primei versiuni.** MD-ul conduce o duminică întreagă cu aplicația, fără plan B. Vânzarea vine după.

### Obiective

1. Un utilizator nou înțelege în primul minut ce are de făcut.
2. De la deschiderea aplicației până în Live pentru duminica asta: cel mult două apăsări.
3. Un singur loc pentru fiecare lucru: o piesă, o fișă; un metronom; un nume, „program”.
4. Ce personalizezi la o piesă regăsești data viitoare.
5. Senzație premium: mișcare fluidă, ordine, text lizibil de la distanță.

### Ce nu facem

- Nu înlocuim Planning Center: programarea echipei, confirmările, predica și prezentările se editează acolo.
- Nu construim chat. WhatsApp rămâne doar pentru urgențe, în afara aplicației.
- Nu facem încă o aplicație doar de citit acorduri.

### Ce ar însemna eșec, chiar dacă tehnic merge

- MD-ul pierde o notiță sau o aranjare.
- Aplicația suprascrie singură ceva personalizat.
- Efectele vizuale încetinesc sau distrag în timpul cântatului.

## 2. Decizii luate împreună

| Decizie | Sursa |
|---|---|
| Planning Center este ușa de intrare, nu centrul | cerut de utilizator |
| Sesiunea are două vederi, Fir și Tablă, peste aceleași date | cerut de utilizator |
| Un utilizator nou pornește în Fir | ales de utilizator |
| Rămân funcțiile AI, BPM, acorduri, Planning Center | cerut de utilizator |
| OpenDAW, Mesaje și Documente nu mai sunt secțiuni principale | aprobat de utilizator |
| Interfață premium, cu adâncime 3D și animații | cerut de utilizator |
| În Live fără efecte decorative | propunere, neobiectată |

### Abordările analizate pentru ecranul sesiunii

1. **Firul serviciului.** Lista devine ecranul principal. Ușor de citit la pian, dar nu vezi toate piesele așezate liber.
2. **Tabla de acum, simplificată.** Libertate maximă, dar greu de citit rapid și greu pentru un începător.
3. **Foi pe piesă, ca în Music Stand.** Ușor de înțeles, dar fără diferență față de ce există.

Ales: 1 și 2 împreună, ca două vederi. Costul este că fiecare informație trebuie să aibă un loc clar în ambele; regula este în capitolul 4.3.

### Schimbare de ordine față de ce am discutat

Contul și salvarea în cloud trec din etapa 5 în **etapa 2**, din două motive:

- conectarea la Planning Center cere un server care păstrează permisiunea în siguranță, pentru o persoană anume;
- pregătești pe laptop și cânți de pe tabletă doar dacă datele ajung pe ambele.

## 3. Structura aplicației

### Navigarea

```
Acasă            programul următor + celelalte programe
Piese            toate piesele, o fișă pentru fiecare
────────
Mai multe        Partituri, Audio, Documente, Generator click, OpenDAW, Setări
```

Pe telefon, aceleași trei intrări stau în bara de jos. „Mesaje” se ascunde: azi e doar o previzualizare cu persoane inventate.

### Vocabularul

Un singur cuvânt: **program**. „Setlist” și „tablă nouă” dispar din texte. „Tablă” rămâne doar numele vederii libere a unui program.

### Unde ajunge fiecare funcție de azi

| Azi | În structura nouă | Etapa |
|---|---|---|
| Programe, Table | Acasă | 1 |
| Toate piesele, Versuri | Piese, fișa piesei | 1 |
| Mod Live | buton în Acasă și în program | 1 |
| Acorduri, transpunere, BPM, metronom, tap | pe piesă, în Fir; bara actuală rămâne pe Tablă | 1, apoi 3 |
| Tablă cu desen, forme, notițe, text | vederea Tablă | 1, simplificată în 3 |
| PDF, partajare | meniul „⋯” al programului | 1 |
| Planning Center | „Adaugă program” și starea sursei în program | 1 mutat, 2 refăcut |
| Asistent AI, citire din poză | buton pe piesă și pe Tablă | 1 pe Tablă, 3 pe piesă |
| Sunete de referință | atingi un acord și îl auzi | 3 |
| Înregistrări, partituri | pe fișa piesei | 3 |
| Documente, OpenDAW, export click | Mai multe | 1 |

Nicio funcție nu se șterge. Dispar doar intrările duble.

## 4. Ecranele

### 4.1 Acasă

```
┌───────────────────────────────────────────┐
│ Duminică, 3 ianuarie            peste 5 zile│
│ 4 piese · 1 fără acorduri                  │
│ [ Continuă pregătirea ]        [ ▶ Live ]  │
└───────────────────────────────────────────┘
Urmează          Duminică, 10 ianuarie   5 piese
Fără dată        Repetiție joi           3 piese
Trecute ▸
                              [ + Adaugă program ]
```

- **Programul următor** este cel cu data cea mai apropiată, de azi înainte. Ziua de azi contează până la miezul nopții, ora locală. Dacă niciun program nu are dată viitoare, apare ultimul deschis.
- **Ce lipsește** este o listă scurtă, pe care poți apăsa: piese fără acorduri și versuri, piese fără tonalitate. Atât; fără procente.
- **Adaugă program** are două opțiuni: „Din Planning Center” și „Program nou”.
- **Prima intrare** arată doar aceste două opțiuni și un link „Vezi un exemplu”. Exemplul se adaugă numai la cerere și se poate șterge.

### 4.2 Programul, vederea Fir

```
‹ Acasă   Duminică, 3 ianuarie     [Fir|Tablă]  [▶ Live] ⋯
────────────────────────────────────────────────
1  Oceans                          D    66
   ╰ țin D, fără pauză
2  Doamne, Numele-Ți înalț      −  G  + 110   ▾
   │ Intru pe G. 2× refren, final a cappella
   │ Strofă   G  C  D  C
   │ Refren   G  C  D  Em  C  D  G
   │ + doar duminica asta
   │ [Editează acordurile]  [♩ Click]  [Foaia completă]
   ╰ + tranziție
┊  Predică · 35 min
3  Mărețul Har                     F    70
────────────────────────────────────────────────
+ Piesă    + Moment
```

- O singură piesă e deschisă odată. Pe rândul închis se văd titlul, tonalitatea, BPM-ul și primul rând din notiță.
- La deschidere apar, în ordine: notițele, acordurile pe secțiuni, apoi la cerere foaia completă.
- **Tonalitatea** se schimbă doar pentru programul acesta. Tonalitatea originală a piesei rămâne afișată.
- **Notițele** sunt două câmpuri separate, ca nimic să nu se mute sau să se șteargă din greșeală:
  - *La piesă*, câmpul principal: apare în toate programele, și în cele viitoare.
  - *Doar duminica asta*, adăugat la nevoie: apare numai aici, sub primul, cu altă etichetă.
  - Rândul închis arată întâi nota din duminica asta, dacă există. Fir deschis și Live le arată pe amândouă.
- **Tranziția** este un text scurt între două rânduri, legat de rândul de deasupra.
- **Momentele** (predică, anunțuri, rugăciune) sunt rânduri subțiri cu titlu și, opțional, durată.
- **Ordinea** se schimbă prin tragere sau din meniul rândului, „Mută mai sus / mai jos”.
- Ștergerile și reordonările au „Anulează” în mesajul de confirmare și Ctrl+Z.

### 4.3 Programul, vederea Tablă

Aceleași piese, așezate liber. Regula:

| Informație | Fir | Tablă |
|---|---|---|
| Ordine, tonalitate | se editează | se editează din lista și bara existente, în aceleași date |
| BPM, notițe, tranziție | se editează | se văd |
| Acorduri și versuri ale piesei | se editează la piesă | copie așezată pe tablă |
| Desene, forme, text și notițe libere, audio așezat | nu apar | se editează |

Tonalitatea originală se schimbă doar din fișa piesei. Selectorul din panoul de acorduri al tablei schimbă tonalitatea în programul curent, nu piesa.

Azi, versurile și acordurile de pe tablă sunt o copie făcută la așezare. În etapa 1 rămân așa:

- Copia reține o amprentă a foii piesei. Dacă acordurile sau versurile piesei se schimbă, pe tablă apare „Piesa s-a schimbat. Actualizează”. Tonalitatea se aplică imediat, fără actualizare.
- „Actualizează” reface blocul piesei în același loc. Desenele și notițele libere rămân. Modificările făcute direct în copie se înlocuiesc; utilizatorul este avertizat înainte și poate da „Anulează”.
- Copiile așezate înainte de etapa 1 nu au amprentă, deci nu pot fi verificate. Ele au în meniu „Reașază piesa”.

O legătură completă, în ambele sensuri, și legarea unei notițe libere de o piesă se decid în designul etapei 3.

### 4.4 Live

```
2 / 4    DOAMNE, NUMELE-ȚI ÎNALȚ      G   ♩110
─────────────────────────────────────────────
Intru pe G. 2× refren, final a cappella

Strofă    G    C    D    C
Refren    G    C    D    Em   C   D   G

─────────────────────────────────────────────
Apoi: țin D, fără pauză → Predică (35 min)
```

- Trei niveluri: **Notițe**, **Acorduri** (implicit), **Foaie completă**. Alegerea se ține minte.
- Mergi mai departe prin atingerea marginii, glisare, săgeți sau pedală (inclusiv Page Up / Page Down). Săgețile sus/jos derulează foaia.
- Se păstrează din Live-ul actual: întunecat sau luminos, derulare automată, transpunere rapidă, ecran aprins.
- Sunt noi pe ecran mare: mărime text A− / A+ și metronom vizual cu sunet opțional. Azi există doar pe telefon.
- **Momentele sunt un pas de sine stătător:** „Predică · 35 min”, cu nota lor și cu piesa care urmează, ca să te poți pregăti. Contorul „2 / 4” numără doar piesele.
- Dacă reîncarci pagina, revii la același pas.
- Din Fir se deschide Live-ul descris aici. Din Tablă se deschide Live-ul actual, care urmărește piesele pe tablă.

### 4.5 Fișa piesei

Aceeași componentă în Piese și în Fir: titlu, tonalitate originală, BPM, măsură, notițele mele, acorduri și versuri, structură, „Folosită în”. Partiturile și înregistrările se adaugă în etapa 3.

### 4.6 Limbajul vizual

- Se păstrează paleta (grafit, hârtie caldă, albastru ardezie, alamă) și fontul Plus Jakarta Sans. Albastrul marchează selecția, alama marchează notițele tale.
- **Adâncime cu sens:** piesa deschisă vine în față, celelalte se retrag puțin; trecerea Fir ↔ Tablă mută fiecare piesă la noul loc, ca să nu te pierzi.
- Tehnic: transformări CSS, fără WebGL. Doar `transform` și `opacity`, 180–420 ms, întreruptibile.
- Cine cere mai puțină mișcare în setările dispozitivului primește o schimbare simplă.
- În Live: schimbare de piesă sub 100 ms, fără adâncime.
- Ținte de atingere de minimum 44 px; contrast AA; totul accesibil din tastatură.

Etapa 1 conține mișcarea de bază (deschidere, reordonare). Etapa 4 adaugă adâncimea și trecerea Fir ↔ Tablă animată.

## 5. Arhitectura aplicației

Se păstrează Next.js 15, React 19, TypeScript, Tailwind, Zustand, Konva și Tone.js. Rescrierea de la zero ar pierde funcții care merg.

### 5.1 Straturi

```
Ecrane           src/features/{home, program, live, song, planning-center}
   ↓ folosesc
Reguli           src/domain/      funcții pure, testate, fără React
   ↓
Date             src/data/        magazinul de programe, migrare, apoi sincronizare
   ↓
Dispozitiv / Cloud
```

Un ecran nu citește direct din stocare. `src/domain` nu importă nimic din celelalte straturi. Codul existent rămâne unde este până când o etapă îl atinge.

### 5.2 Adrese

Azi toată aplicația stă la o singură adresă și ecranul curent e o variabilă internă, deci butonul „înapoi” nu funcționează cum te aștepți.

| Adresă | Ecran |
|---|---|
| `/` | prezentare; utilizatorul cu sesiune ajunge la `/acasa` |
| `/acasa` | Acasă |
| `/program?id=…&view=fir\|tabla\|live` | programul |
| `/piese`, `/piesa?id=…` | piesele |
| `/mai-multe?sectiune=…` | restul |
| `/s` | link partajat, neschimbat |

Se folosesc parametri, nu segmente dinamice: în etapa 1 programele există doar pe dispozitiv, iar serverul nu le poate cunoaște după adresă. `/setlists`, `/songs` și `/settings` redirecționează.

### 5.3 Modelul de date

```ts
interface Program {
  id: string
  title: string
  date: string | null            // AAAA-LL-ZZ, fără oră
  details: string
  items: ProgramItem[]           // ordinea din listă este ordinea serviciului
  source: null | {
    kind: 'planning-center'
    serviceTypeId: string
    planId: string
    lastPulledAt: string
  }
  lastView: 'fir' | 'tabla'
  createdAt: string
  updatedAt: string
  lastOpenedAt: string | null
}

type ProgramItem = SongItem | MomentItem

interface SongItem {
  id: string
  kind: 'song'
  songId: string
  transpose: number              // semitonuri față de original, doar în acest program
  bpm: number | null             // null = BPM-ul piesei
  note: string                   // „Doar duminica asta”
  transitionAfter: string
  keyHint?: string               // tonalitate găsită la migrare, care nu se potrivea cu piesa
  pcoItemId?: string
}

interface MomentItem {
  id: string
  kind: 'moment'
  title: string
  durationSec: number | null
  note: string
  transitionAfter: string
  pcoItemId?: string
}
```

`Song` păstrează câmpurile de azi și primește:

- `notes: string`: notițele care rămân la piesă;
- `chart: string`: foaia piesei în ChordPro, **singura sursă** pentru acorduri și versuri. Structura și nivelul „Acorduri” din Live se calculează din ea: secțiunile și șirul de acorduri al fiecăreia. Butonul „Editează acordurile” modifică numai acest câmp;
- `arrangement?: string`: numele aranjamentului, când există mai multe variante ale aceluiași cântec;
- `pco?: { songId, arrangementId, chartSnapshot }`: legătura cu Planning Center și ultima variantă primită.

Câmpurile vechi `lyrics` și `structure` se citesc o singură dată, la migrare. `original_key` poate fi gol, cu sensul „necunoscută”; nu se mai completează automat cu „G”. Transpunerea unei piese fără tonalitate cere întâi alegerea ei.

Când piesa este adăugată într-un program nou, `transpose` pornește de la ultima valoare folosită pentru ea.

`Song.transpose_steps` nu mai este sursa tonalității într-un program. Straturile așezate pe tablă primesc `programItemId`, iar funcția care scrie acordurile (`createChordLabeler`) ia transpunerea din rândul programului: întâi după `programItemId`, altfel după primul rând cu aceeași piesă. PDF-ul și linkul partajat folosesc aceeași regulă. Astfel, aceeași piesă așezată de două ori își păstrează tonalitatea pe fiecare rând.

Formatul acordurilor (litere, Nashville, solfegiu) devine preferință a utilizatorului în Fir și Live. Pe Tablă rămân regulile actuale.

### 5.4 O singură sursă pentru programe

Azi ordinea pieselor stă în două locuri (`folders[].setlists[].songIds` și `byBoard[id].items`), iar unul îl ascunde pe celălalt. Noul `useProgramStore` (cheia `setlist-programs-v1`) devine singura sursă.

- ID-ul programului este ID-ul setlist-ului sau al tablei din care provine. Straturile desenate pe tablă sunt legate de acest ID, deci rămân la locul lor fără nicio modificare.
- Funcțiile vechi de scriere pentru setlist-uri, table și ordine se elimină din `useLibraryStore` și `useBoardSetlistStore`, iar cele 11 fișiere care le apelează trec pe magazinul nou. TypeScript arată orice loc uitat.
- `useBoardSetlistStore` rămâne doar pentru poziția și vizibilitatea widgetului de pe tablă.

### 5.5 Trecerea datelor existente

Se execută o singură dată, la prima pornire, printr-o funcție pură `migrateToPrograms(old)`.

Regula generală: **după migrare, tabla arată la fel, iar nicio piesă și niciun acord nu dispare.**

1. Fiecare setlist și fiecare tablă devine un program cu același ID.
2. Piesele vin din `byBoard[id].items` dacă lista are elemente, altfel din `songIds`: ordinea pe care o arată azi tabla. Telefonul și asistentul AI citesc azi doar `songIds`, deci acolo ordinea se poate schimba; devine cea de pe tablă.
3. Piesele desenate pe tablă, dar absente din listă, se adaugă la sfârșit, în ordinea citirii, exact cum le arată azi Live (`getBoardSongs`).
4. Potrivirea cu biblioteca se face după ID, apoi după titlu normalizat.
   - Fără potrivire: se creează o piesă nouă din datele elementului.
   - Cu potrivire, dar elementul are acorduri sau versuri proprii, diferite: se creează o piesă separată, cu același titlu și `arrangement` completat. Nu se alege între ele.
   - Doar BPM diferit: devine `bpm` pe rândul programului.
   - Doar tonalitate diferită: acordurile rămân ca azi, iar rândul primește `keyHint`. Fir afișează „În lista veche scria E. Folosești E?”.
5. `transpose` pornește de la `transpose_steps` al piesei, ca acordurile să arate ca înainte.
6. `chart` se compune astfel: dacă textul conține deja acorduri, se ia ca atare; altfel se îmbină versurile cu progresiile din structură, prin funcția care produce azi ChordPro pentru Planning Center.
7. Nota elementelor vechi conține numele aranjamentului din Planning Center, nu o notiță scrisă de utilizator. Devine `arrangement`, nu `note`.
8. Data rămâne goală dacă nu exista. Nu se ghicește din nume; Acasă oferă „Adaugă data”.
9. Dosarele își pierd rolul. Dacă există mai multe, numele dosarului se adaugă la detalii.
10. Tablele legate direct de o piesă se deschid din fișa piesei, „Tabla piesei”. Cele create de azi din secțiunea Versuri sunt table obișnuite și devin programe fără dată.
11. **Exemplele livrate cu aplicația** nu sunt salvate până la prima modificare. Dacă biblioteca a fost salvată cu ele, sunt datele utilizatorului și rămân neschimbate. Dacă nu a fost salvată, dar pe tabla unui exemplu există straturi, exemplul se păstrează fără versuri. Altfel dispare.

Cheile vechi nu se șterg și nu se mai scriu. Înainte de migrare se păstrează o copie, iar în Setări, un ecran nou și mic, apar „Descarcă o copie” și „Restaurează dintr-un fișier” (JSON, fără înregistrări audio). Dacă migrarea eșuează, aplicația nu scrie nimic, arată eroarea și oferă descărcarea datelor.

## 6. Cloud, conturi și Planning Center (etapa 2)

### 6.1 Componente

```
Browser / tabletă
  │  date locale + coadă de trimis
  ▼
Cloudflare Worker (Next.js prin OpenNext)
  ├─ /api/sync       salvează și citește documente
  ├─ /api/pco/*      conectare, aducere, trimitere
  ├─ /api/ai         asistentul
  └─ /api/billing    notificări de plată (etapa 5)
  │
  ├── Supabase, regiune UE: conturi + PostgreSQL
  ├── Planning Center API
  ├── furnizorul AI
  └── R2: audio și PDF (etapa 3)
```

### 6.2 Conturi

Supabase Auth, cu cod primit pe email sau Google. Conturile „locale” de azi, cu parola păstrată în browser, se opresc; datele lor se preiau la prima autentificare. Se poate lucra și fără cont, dar numai pe dispozitivul respectiv și fără Planning Center.

### 6.3 Baza de date

| Tabel | Conținut |
|---|---|
| `churches` | biserica; la început, una personală, creată automat |
| `memberships` | utilizator, biserică, rol: `owner`, `editor`, `viewer` |
| `songs`, `programs`, `boards` | `(church_id, id)` cheie, `doc jsonb`, `version`, `updated_at`, `deleted_at` |
| `pco_connections` | tokenuri criptate, pe utilizator și biserică |
| `share_links` | link stabil către un program, revocabil |
| `subscriptions` | starea plății (etapa 5) |

- Cheia compusă `(church_id, id)` permite păstrarea ID-urilor de azi, care se repetă între utilizatori („1”, „sl1”).
- Row Level Security pe toate tabelele: citești doar datele bisericilor tale. `pco_connections` nu are nicio regulă de acces pentru browser; o citește doar serverul.
- Notițele personale stau azi în piesă. Când aceeași biserică are mai mulți membri, trebuie separate pe persoană; se rezolvă în designul etapei 5, înainte de invitarea echipei.

### 6.4 Sincronizarea

- Dispozitivul scrie întâi local, apoi trimite documentele modificate. Aplicația merge și fără internet.
- Fiecare document are `version`. Dacă serverul are o versiune mai nouă, rămâne cea mai recentă, iar cealaltă se păstrează ca „Versiune de pe alt dispozitiv”. Nu se pierde nimic în tăcere.
- Datele locale trec din localStorage (limită mică) în IndexedDB în această etapă.
- Un service worker păstrează aplicația și programele deschise, ca duminica să meargă fără Wi-Fi.
- De ce e obligatoriu cloudul: Safari poate șterge datele locale ale unui site nefolosit. Până în etapa 2 se recomandă instalarea pe ecranul principal și copia descărcată.

### 6.5 Planning Center

**Obligatoriu, nu opțional.** Termenii pentru dezvoltatori, în vigoare din 29 octombrie 2026, permit aplicații cu plată, dar interzic unei aplicații folosite de mai multe biserici să ceară sau să păstreze Application ID și Secret. Formularul de azi trebuie eliminat înainte ca altă biserică să folosească aplicația. ([termeni](https://api.planningcenteronline.com/docs/developer-terms), [autentificare](https://api.planningcenteronline.com/docs/overview/authentication))

**Conectarea.** OAuth 2.0 cu PKCE, aplicație confidențială, doar permisiunea `services`. O singură aplicație OAuth pentru toate bisericile, înregistrată sub o organizație Planning Center separată, a produsului, cu una separată pentru testare. Doar un administrator al acelei organizații o poate crea.

**Tokenurile.** Accesul expiră după 2 ore, reînnoirea după 90 de zile fără folosire. Se păstrează doar pe server, criptate AES-GCM cu o cheie din secretele Worker-ului. Reînnoirea primește și un token nou, deci se face sub blocare în baza de date, ca două ferestre deschise să nu se invalideze reciproc.

**Aducerea.** La deschiderea programului și la butonul „Verifică schimbările”. Se compară elementele planului cu cele aduse ultima dată, cu regulile de potrivire din etapa 1:

- schimbările (adăugat, scos, reordonat, tonalitate, acorduri) apar într-o singură listă cu bife; nimic nu se aplică singur;
- notițele, tranzițiile și tabla nu sunt atinse niciodată;
- o piesă scoasă din plan, dar cu notițe, le păstrează în fișa ei.

**Trimiterea acordurilor înapoi.** Doar la apăsare, cu comparație înainte/după și avertismentul că aranjamentul se schimbă pentru toată biserica și pentru toate planurile care îl folosesc.

**Limite.** 100 de cereri la 20 de secunde pe utilizator, valoare care se poate schimba. Se citesc antetele răspunsului; la 429 se așteaptă `Retry-After`.

**Neverificat.** Dacă există notificări (webhooks) pentru schimbarea unui plan; lista se vede doar după autentificare. Designul nu depinde de ele.

### 6.6 Partajarea

Link stabil, doar pentru citit, revocabil. Muzicianul nu are nevoie de cont și vede mereu ultima versiune. Linkurile vechi `/s#…`, cu datele în interior, se deschid în continuare.

## 7. Infrastructură

| Mediu | Unde | Baza de date |
|---|---|---|
| Local | calculatorul tău | Supabase local sau proiectul de test |
| Test | Worker `setlist-master-staging` | proiect Supabase de test |
| Producție | Worker `setlist-master` | proiect Supabase de producție, UE |

- **O singură platformă: Cloudflare.** Proiectul are azi și configurare Netlify. Se scoate după ce se confirmă că nu publică nimic.
- **Ramuri.** Pe GitHub, `main` este ramura implicită, dar conține doar primul commit; munca este în `master`. Trebuie aleasă una. Propunere: `master` devine implicită și `main` se arhivează. Se face doar cu acordul tău.
- **Verificări automate** la fiecare modificare: tipuri, lint, teste, build. Publicare în test automat; în producție la apăsare.
- **Migrările bazei de date** sunt fișiere în proiect, aplicate întâi în test.
- **Erori:** jurnalele Cloudflare, fără versuri, notițe sau tokenuri în ele. **Copii de siguranță:** zilnice, prin planul plătit Supabase, plus o restaurare de probă înainte de lansare.

### Costuri orientative

| | Dezvoltare | La lansare |
|---|---|---|
| Cloudflare Workers | 0 | [5 $/lună](https://developers.cloudflare.com/workers/platform/pricing/) |
| Supabase | 0; se oprește după o săptămână de inactivitate | [25 $/lună](https://supabase.com/pricing) |
| R2 (fișiere) | 0 | [0 până la 10 GB](https://developers.cloudflare.com/r2/pricing/) |
| Total fix | **0** | **aproximativ 30 $/lună** |

Se adaugă domeniul, emailul și consumul AI, neestimate. Un al doilea proiect Supabase plătit pentru test ar costa în jur de 10 $/lună; poate rămâne gratuit.

### Securitate: de rezolvat din etapa 1

1. `/api/pco` folosește cheile serverului pentru oricine apelează adresa, inclusiv pentru scriere în Planning Center. Dacă versiunea publicată are aceste chei setate, este deschisă. În producție se elimină folosirea cheilor de server; rămân doar pe calculatorul tău.
2. `/api/ai` poate fi apelat de oricine, pe cheltuiala ta. Primește limită pe adresă IP în etapa 1 și cont obligatoriu în etapa 2. Limitarea Cloudflare este aproximativă, pe fiecare locație, deci nu ține loc de plafon de cost.
3. Accesul VIP este azi un câmp pe care utilizatorul și-l poate schimba singur. Pentru plată, starea va sta doar pe server.

## 8. Pentru vânzare (etapa 5, doar direcția)

- **Plata** printr-un vânzător oficial (Paddle sau similar), care se ocupă de TVA în fiecare țară. Comisionul uzual este [în jur de 5% + 0,50 $](https://dodopayments.com/blogs/paddle-vs-lemon-squeezy/) de plată, deci un abonament anual pe biserică are mai mult sens decât unul lunar mic. De confirmat cu un contabil.
- **Prețul** se stabilește după ce 3–5 biserici folosesc aplicația o lună. Reper: Music Stand costă [5 $/lună](https://planningcenter.com/musicstand) pentru 50 de membri.
- **Drepturi de autor.** Versurile și acordurile introduse sau aduse aparțin licenței bisericii (CCLI sau echivalent). Aplicația nu livrează versuri proprii. De clarificat cu CCLI înainte de lansare.
- **Exemplele de azi conțin versuri** ale unor cântece protejate, livrate odată cu aplicația. Se scot în etapa 1.
- **AI.** Textele din Planning Center pot ajunge la furnizorul AI doar la cererea utilizatorului, cu informare și contract. De verificat dacă planul NVIDIA folosit permite uz comercial.
- **Necesare:** politică de confidențialitate, termeni, ștergerea contului și a datelor, deconectare de la Planning Center. Se scrie „funcționează cu Planning Center”, fără a sugera o asociere.
- **Limba.** Româna întâi. Textele ecranelor noi stau într-un singur fișier pe ecran, ca engleza să se poată adăuga.

## 9. Etapele

| Etapa | Rezultat | Când e gata |
|---|---|---|
| **1. Baza** | Acasă, Fir, Live, notițe la piesă, date vechi preluate | pregătești și parcurgi un program întreg pe un dispozitiv |
| **2. Duminica reală** | cont, cloud, Planning Center cu un buton, fără internet | **conduci o duminică întreagă** |
| **3. Tabla și uneltele** | tablă cu mai puține butoane; acorduri, AI, sunete, partituri, audio pe piesă | |
| **4. Finisajul** | adâncime 3D, trecerea animată Fir ↔ Tablă | |
| **5. Produsul** | echipe, plată, documente legale | prima biserică plătitoare |

Repetiția de probă se face după etapa 1. Pregătești pe calculatorul tău, inclusiv cu importul din Planning Center. Pentru tabletă, muți programele cu „Descarcă o copie” și „Restaurează”. Publicarea și mediul de test intră în etapa 2.

### Etapa 1 în detaliu

**Intră:**

1. `src/domain` cu modelul, migrarea și regulile: programul următor, ce lipsește, reordonare, tonalitate, `songsForProgram`.
2. `useProgramStore` și trecerea tuturor celor care scriau programe (tabla, widgetul, importul Planning Center, AI, telefonul, PDF, partajarea, ștergerea).
3. Adresele noi și meniul Acasă / Piese / Mai multe, cu secțiunile vechi mutate. Generatorul de click se deschide azi doar din tablă, deci se montează la nivelul aplicației.
4. Acasă, Fir, fișa piesei, Live din Fir.
5. Importul Planning Center existent creează un `Program`:
   - Piesa se potrivește după ID-ul Planning Center și aranjament; altfel după titlu identic, dacă piesa locală nu e deja legată; altfel se creează. Așa se regăsesc notițele săptămâna următoare.
   - Predica și anunțurile devin momente. Antetele de grup se ignoră.
   - Tonalitatea originală este cea a foii de acorduri (`chord_chart_key`); tonalitatea din plan devine transpunere. Dacă foaia nu are tonalitate, se folosește cea din plan, iar dacă lipsește și aceasta rămâne necunoscută.
   - Descrierile și notele echipei din plan nu se mai lipesc de versuri. Descrierea unui rând devine nota „doar duminica asta”.
   - Același plan adus din nou deschide programul existent și oferă „Adaugă piesele noi”. Nu șterge și nu reordonează.
   - Formularul cu ID și Secret funcționează doar în versiunea rulată pe calculatorul tău și este oprit în versiunea publicată, până la etapa 2.
6. Tabla actuală ca vedere a programului. Se scot: panoul stâng (înlocuit de Fir și Piese), butonul „Hub” și comutatorul Edit/Live dublat. Restul tablei rămâne pentru etapa 3.
7. Telefonul folosește aceleași ecrane. `MobileStudioShell` se retrage; „Tablă” rămâne accesibilă.
8. Copie de siguranță: descărcare și restaurare.
9. Securitatea, punctele 1 și 2. Exemplele cu versuri protejate se scot; exemplul nou folosește doar material liber de drepturi. Piesele adăugate de utilizator nu se modifică.

**Nu intră:** cont nou, cloud, OAuth, înregistrări în fișa piesei, adâncime 3D, refacerea uneltelor tablei, refacerea paginii de prezentare.

**Erori și cazuri limită:**

| Situație | Comportament |
|---|---|
| Spațiu plin | mesajul de azi, plus „Descarcă o copie” |
| Program inexistent la adresă | „Programul nu mai există”, buton spre Acasă |
| Piesă ștearsă din Piese, dar folosită | se cere confirmare cu lista programelor; rândurile ei dispar din programe |
| Program fără piese | Fir arată „+ Piesă”; Live e dezactivat, cu explicație |
| Aceeași piesă de două ori | permis; tonalitate și notiță separate pe fiecare rând |
| Două ferestre deschise | cealaltă fereastră reîncarcă datele când se schimbă stocarea |

**Teste:**

- Vitest pentru `src/domain`, scrise înaintea codului. Migrarea se verifică pe date reale anonimizate: setlist fără tablă, tablă cu ordine proprie, piese doar desenate, același titlu cu acorduri diferite, tonalitate diferită, exemple nesalvate, date goale.
- Playwright pentru cinci drumuri: utilizator nou creează un program; utilizator vechi își regăsește datele; schimbă tonalitatea într-un program fără a-l afecta pe celălalt; Live cu tastatura și reîncărcare; copie și restaurare.
- Verificare manuală pe tabletă și telefon.

**Gata înseamnă:**

- datele salvate cu versiunea de azi se deschid, cu aceeași ordine și aceleași acorduri;
- cel mult două apăsări de la Acasă la Live;
- schimbarea piesei în Live sub 100 ms pe o tabletă obișnuită;
- Acasă și Fir nu încarcă tabla, OpenDAW sau motorul de sunet;
- testele, verificarea tipurilor și build-ul trec; lint fără probleme noi.

## 10. Rămâne la constructor

Împărțirea în componente, textele mici, valorile exacte de spațiere și mișcare în limitele de la 4.6, biblioteca de tragere (dacă e nevoie de una) și ordinea lucrului în interiorul etapei 1.

## 11. Alegerile mele, de verificat de tine

1. Notița principală rămâne la piesă; separat, poți scrie una doar pentru duminica asta.
2. Tonalitatea se schimbă doar în programul curent, din Fir sau de pe Tablă.
3. Cloudul și contul se mută în etapa 2.
4. Tabla copiază acordurile la așezare și anunță când piesa s-a schimbat. „Actualizează” înlocuiește modificările făcute direct în copie, cu avertisment.
5. Conturile locale de azi se opresc în etapa 2, cu preluarea datelor.
6. O singură platformă, Cloudflare, și o singură ramură principală.
7. Predica și anunțurile sunt pași proprii în Live.
8. În etapa 1, importul din Planning Center merge doar de pe calculatorul tău; pe tabletă muți programul printr-un fișier.
