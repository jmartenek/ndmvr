# NDMVR (2D Mode)

Interaktívny 2D a desktopový klient na vizualizáciu dát (React, TypeScript, Three.js, JSROOT, `@ndmspc/ndmvr-core`).

## Videoprezentácia

* **YouTube:** <https://youtu.be/nz-v-q6cLz8>

## Reflexia

* **Najdôležitejšie zmeny oproti digitálnemu prototypu:** Zapracovali sme zistenia z používateľského testovania — doplnili sme jasnú spätnú väzbu a ochranu pred stratou scény pri chybe importu v `Settings` (`Your workspace has not changed.`), stav validácie súboru, označenie podporovaného formátu (`.root`) a stručné inštrukcie v krokoch `Explorer` (`Reshape`, `Map`, `Spectra`) vrátane predvolených hodnôt.

* **Nesprávne pôvodné rozhodnutie:** Pôvodný návrh sa spoliehal len na názvy dropdownov v `Explorer` bez kontextových inštrukcií a v `Settings` nezobrazoval stav spracovania ani zachovanie pôvodného stavu pri neplatnom súbore, čo pri testovaní spôsobovalo neistotu a obavu zo straty rozpracovanej scény.

* **Nevyriešený problém:** Pri súčasnom otvorení a duplikovaní viacerých plávajúcich okien (`Pads`, `Explorer`, `Bin Information`) dochádza k ich prekrývaniu.

## Deklarácia použitia generatívnej AI

* **Nástroje:** Gemini/Figma Make

* **Účel:** Pomoc pri štruktúrovaní React/TypeScript komponentov, ladení CSS štýlov pre responzívne plávajúce okná a úprave dokumentácie. Všetok vygenerovaný kód bol manuálne skontrolovaný, upravený a otestovaný.

---

## Inštalácia a spustenie

**Požiadavky:** Node.js (v18+), npm a  `ndmspc` backend na `ws://localhost:8080/ws/root.websocket` pre živé dáta (Explorer bez toho nebude fungovat).

- **Spustenie `ndmspc` servera (Docker)** — podľa [oficiálnej dokumentácie](https://ndmspc.gitlab.io/docs/ndmspc/installation/container/):
  ```bash
  docker run --rm --name ndmspc -p 8080:8080 [registry.gitlab.com/ndmspc/ndmspc/base:v1.4.0-rc51](https://registry.gitlab.com/ndmspc/ndmspc/base:v1.4.0-rc51)
  ```


1. **Inštalácia závislostí:**

   ```bash
   npm install
   ```

2. **Spustenie vývojového servera:**

   ```bash
   npm run dev
   ```

   Aplikácia sa otvorí na lokálnej adrese vypísanej v termináli (zvyčajne `http://localhost:5173`).


## Skripty a ovládanie

| Príkaz | Popis |
| :--- | :--- |
| `npm run dev` | Spustí vývojový server (Vite). |
| `npm run build` | Vytvorí produkčný build. |
| `npm run preview` | Lokálny náhľad produkčného buildu. |
| `npm run lint` | Kontrola kódu cez ESLint. |

* **`M`** – zobrazenie / skrytie plávajúceho menu
* **Hlavička / pravý dolný roh okna** – zmena veľkosti panelov, ikona **`+`** duplikuje okno
* **Prepínač `Full 3D Mode` (vľavo dole)** – prepnutie medzi 2D JSROOT plátnom a 3D scénou
* **`W A S D` / `Q E` / ťahanie myšou** – pohyb v scéne
* **`Settings` → `Export` / `Import`** – uloženie a načítanie rozloženia pracovnej plochy (`workspace.json`)
