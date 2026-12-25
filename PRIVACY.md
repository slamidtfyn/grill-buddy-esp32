# Privatlivspolitik for Grill Buddy

Senest opdateret: 25. december 2026

Denne politik beskriver, hvordan Grill Buddy-appen og tilhørende server behandler personoplysninger, når du bruger appen.

## Dataansvarlig og kontakt

Dataansvarlig er **slamidtfyn**. Du kan kontakte os via [GitHub-profilen](https://github.com/slamidtfyn) eller ved at oprette et issue i [repoet](https://github.com/slamidtfyn/grill-buddy-esp32/issues).

## Hvilke data behandles?

Appen behandler følgende data for at levere sine funktioner:

- **Expo push-token:** Når du tillader push-notifikationer, registreres appens push-token på serveren, så alarmer kan sendes til din enhed.
- **Enheds-ID:** Appen og serveren bruger et fast enheds-ID (`cook-baker-1`) til at knytte målinger og notifikationer sammen.
- **Temperaturmålinger:** ESP32-enheden sender temperatur, målstemperatur, alarmstatus og tidspunkt til serveren. Appen viser seneste måling og historik.
- **Tekniske logoplysninger:** Serveren kan logge fejl og status for notifikationsafsendelse.

Appen bruger ikke analytik- eller reklame-SDK'er i den aktuelle kode.

## Formål og retsgrundlag

Data behandles for at levere temperaturvisning, historik og push-notifikationer samt for at drive og sikre systemet. Notifikationsdata behandles, når du har givet tilladelse til notifikationer i appen eller Android.

## Opbevaring og sletning

Målinger og push-token opbevares i Altare KV. Serveren gemmer seneste måling og begrænser historikken til højst 144 punkter; ældre punkter fjernes, når nye tilføjes. Der sker ikke automatisk sletning alene på baggrund af alder. Push-token overskrives, når appen registrerer et nyt token.

Du kan tilbagekalde notifikationstilladelsen i Androids indstillinger. For at anmode om sletning af lagrede data kan du kontakte os via GitHub-profilen ovenfor.

## Tjenester og modtagere

Data kan blive behandlet af følgende tjenester, afhængigt af appens opsætning:

- **Altare:** opbevaring af målinger og push-token.
- **Expo:** afsendelse af push-notifikationer.
- **Google/Firebase:** Android- og notifikationsrelaterede tjenester.
- **GitHub:** offentliggørelse af denne politik og repoets indhold.

Disse tjenester har egne privatlivspolitikker og vilkår. Der kan ske behandling eller overførsel uden for EU/EØS, når tjenesterne behandler data.

## Dine rettigheder

Du har ret til indsigt, berigtigelse, sletning, begrænsning af behandling og indsigelse, hvor det er relevant. Du kan også klage til Datatilsynet via [datatilsynet.dk](https://www.datatilsynet.dk/).

## Ændringer

Denne politik kan opdateres, hvis appens dataflow eller tjenester ændres. Den seneste version offentliggøres i dette repo.
