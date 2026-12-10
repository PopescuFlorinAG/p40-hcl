# CONTEXT.md — Vocabularul și domeniul P40 (HCL)

## Termeni de domeniu
- **HCL (Hotărâre a Consiliului Local)**: act administrativ adoptat de consiliul local, identificat prin număr și an (ex. `HCL nr. 45/2022`), dată de adoptare, titlu, inițiator și document PDF.
- **Monitorul Oficial Local (MOL)**: secțiunea de pe site-ul primăriei unde sunt publicate oficial hotărârile și procesele-verbale.
- **Proces-verbal (PV)**: documentul ședinței de consiliu în care sunt consemnate prezența consilierilor și voturile (`pentru`, `împotrivă`, `abținere`).
- **Stare hotărâre**: `în vigoare`, `modificată parțial`, `abrogată`, calculată din lanțul de legături (`modifică`, `abrogă`, `completează`) la o dată dată.
- **Curator**: rol cu permisiuni de revizuire a clasificărilor pe teme, confirmare a legăturilor ambigue între HCL-uri și validare a voturilor extrase din procese-verbale.
- **Abonat**: utilizator autentificat care urmărește teme, cuvinte-cheie sau străzi și primește notificări.

## Variabilele proiectului
- **Localitatea**: Municipiul Sibiu, Județul Sibiu (`DATA.md`: `e-serviciielectronice.sibiu.ro/Registratura/RegistruHCL` + `www.sibiu.ro/consiliu/procese`)
- **Taxonomia temelor**: `urbanism`, `buget`, `taxe`, `patrimoniu`, `social`, `mediu`, `transport`, `educatie`, `administratie` (rafinată după interviu)
- **Extracție procese-verbale**: ce se extrage automat vs. ce se marchează `nedeterminat` pentru curator
