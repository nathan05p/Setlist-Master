# SetlistMaster Desktop (Windows / Electron)

Aplicația desktop nativă pentru **SetlistMaster**, construită cu Electron în folderul izolat `desktop/` (nu afectează build-ul Next.js / Cloudflare Workers).

Se conectează implicit la serverul live `https://setlist-master.nathan-popa16.workers.dev`, păstrând astfel toate rutele server-side (`/api/ai`, `/api/pco`, `/api/youtube`), sincronizarea și actualizările automate din aplicația web.

## Funcționalități
- Fereastră Windows nativă (single-instance, păstrează dimensiunea și poziția între sesiuni)
- Iconiță personalizată (`assets/icon.ico`) și **System Tray**
- Meniu în limba română (`Fișier`, `Editare`, `Vizualizare`, `Fereastră`, `Ajutor`)
- Ecran **Mod Scenă / Ecran Complet** cu `F11`
- Permisiuni pentru microfon (Audio Studio) și `Referer` configurat pentru clipurile YouTube embedded
- Ecran offline elegant cu buton de reîncercare și schimbare rapidă a URL-ului serverului (`Fișier → Schimbă URL server...`)
- Build automat **`.exe`** (installer NSIS + versiune portabilă) prin GitHub Actions

## Rulare locală
```bash
cd desktop
npm install
npm start
```

Pentru serverul local Next.js (`http://localhost:3000`):
```bash
npm run start:local
```

## Generare `.exe` pentru Windows
### Varianta 1: Automat pe GitHub Actions (recomandat)
Workflow-ul `.github/workflows/build-desktop.yml` rulează pe `windows-latest`:
- La **push pe `master`** (când se modifică `desktop/**` sau workflow-ul)
- Manual din tab-ul **Actions → Build Desktop (Windows) → Run workflow**
- La un **tag de versiune** (`git tag v1.0.0 && git push origin v1.0.0`) — publică automat un **GitHub Release** cu fișierele `.exe` atașate.

Fișierele generate:
- `SetlistMaster-<version>-x64-nsis.exe` (installer Windows cu shortcut pe Desktop & Start Menu)
- `SetlistMaster-<version>-portable.exe` (rulează direct fără instalare)

### Varianta 2: Build local pe Windows
```bash
cd desktop
npm install
npm run dist:win
```
Fișierele `.exe` apar în `desktop/dist/`.
