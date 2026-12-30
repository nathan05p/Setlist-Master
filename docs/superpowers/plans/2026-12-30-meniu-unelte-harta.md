# Meniu viu, acorduri, instrumente și hartă

Ramura `feat/meniu-unelte-harta`, pornită din `2e34408`. Ideile vin din documentul „SetlistMaster: idei și direcție”, partea scrisă de utilizator.

## Ce s-a făcut

| Zonă | Ce e nou |
|---|---|
| DAW | Scos, împreună cu comutatorul VIP. Clickul și înregistrările au rămas. |
| Acorduri (`/acorduri`) | Listă cu o singură căutare (local și Planning Center) și editorul alături, cu înapoi/înainte și variante de acord. |
| Instrumente (`/instrumente`) | Pian cu note, game, acorduri și „Ce acord e?”; metronom care se atașează la un program (`Program.metronome`). |
| Acasă | Salut cu numele din cont, programul următor cu piesele lui, uși care arată ce deschid. |
| Hartă (`/harta`) | Programele, legate de luni și grupuri. Poziții, grupuri și legături în `setlist-map-v1`, incluse în copia de rezervă. |
| Fir | Foaie cu rezumat, metronomul programului și primele acorduri ale fiecărei piese. |
| Meniu | Bara din stânga a dispărut: cardurile de pe Acasă sunt meniul pe ecran mare, iar celelalte ecrane au „Acasă” sus. Telefonul își păstrează bara de jos. |
| Intrarea în program (`view=intrare`) | Fir și Tablă mari, în centru; dedesubt piesele cu tonalități, ce e de completat și metronomul. Comutatorul dintre ele stă în mijlocul barei. |
| De la Fir la Tablă | Întâi Firul, apoi piesele se așază singure pe tablă, vertical sau orizontal (`src/lib/boardArrange.ts`). Ce e scris pe o piesă se mută odată cu ea; piesele așezate de mână nu se mută decât la cerere. |
| Foi A4 | Tabla se vede Liber sau pe foi A4, una sub alta (`src/lib/boardPages.ts`). Fiecare lucru ține minte locul liber (`sheet`), deci trecerea nu pierde nimic; PDF-ul are aceleași foi. |

## Hotărâri

- Firul de la lună la program vine din dată și nu se poate desface de pe hartă; doar legăturile făcute de mână se desfac.
- Un fir tras spre altă lună întreabă: aceeași tablă legată și acolo, sau o copie separată.
- Previzualizările nu încarcă motorul de desen. O tablă goală arată piesele care așteaptă să fie așezate.
- Fără nume în cont sau ca invitat, salutul e doar „Bine ai revenit”.

## Pentru mai târziu: plugin pentru Ableton

De construit abia după ce aplicația e stabilă. Un plugin de tip VST care arată în DAW programul, tabla și Firul din SetlistMaster. Editarea se face în aplicație; în DAW sunt posibile doar schimbări rapide, urgente. Are nevoie întâi de date păstrate în contul utilizatorului, nu doar pe dispozitiv.

## Netestat

- Căutarea și aducerea pieselor din Planning Center real, din secțiunea Acorduri.
- Trimiterea acordurilor către Planning Center și AI-ul.
- Harta pe un ecran tactil adevărat (două degete, tras de fire) și cu zeci de programe.
- Sunetul pianului și al metronomului, ascultate de cineva.
