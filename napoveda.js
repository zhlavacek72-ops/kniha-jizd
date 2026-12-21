'use strict';
// [klíč, otázka, odpověď]. Klíč = název záložky: otázka se sama rozbalí, když se nápověda otevře z té záložky.
window.NAPOVEDA = [
  ['Jízdy', [
    ['dnes', 'Jak zapíšu jízdu?', '<p>Před cestou klepni na <b>Vyjíždím</b>, po příjezdu na <b>Dojel jsem</b>. Doplň odkud, kam, proč a kolik kilometrů. Místo kilometrů stačí opsat tachometr na konci.</p><p>Obvyklé cesty se nabízejí nahoře, stačí na ně klepnout.</p>'],
    ['', 'Zapomněl jsem jízdu zapsat. Co teď?', '<p>Na obrazovce Dnes dej <b>Zapsat jízdu</b> a změň datum a časy. V knize bude vidět, že je doplněná zpětně.</p>'],
    ['jizdy', 'Jak opravím nebo smažu záznam?', '<p>V záložce <b>Jízdy</b> na něj klepni. Jde to u jízd, tankování i stavů tachometru. Aplikace si pamatuje, co se u záznamu změnilo.</p>'],
    ['', 'Co napsat do účelu?', '<p>Konkrétně, ke komu a proč: „Předání zakázky, firma Novák“. Slova jako „schůzka“ nebo „práce“ jsou příliš obecná a Kontrola na ně upozorní.</p>'],
  ]],
  ['Tachometr a chybějící kilometry', [
    ['', 'Proč aplikace píše, že chybí kilometry?', '<p>Tachometr narostl víc, než kolik je zapsaných jízd. Klepni na nabízenou cestu, na <b>Jiná jízda</b>, nebo na <b>Jezdil jsem soukromě</b>.</p><p>Jezdíte dva? Nejdřív se zeptej druhého řidiče, jestli má svoje jízdy zapsané a otevřel aplikaci s internetem.</p>'],
    ['', 'Jak vyfotím tachometr?', '<p>Na obrazovce Dnes dej <b>Opsat tachometr</b> a pak <b>Vyfotit tachometr</b>. Foť zblízka, rovně a bez odlesků.</p><p>Když se číslo nepřečte, objeď ho na fotce prstem. Před uložením ho vždycky porovnej s fotkou, čtení se může splést.</p>'],
    ['', 'Jak často tachometr opisovat?', '<p>Stačí při každém tankování a poslední den v měsíci. Čím častěji, tím snáz si vzpomeneš, co chybí.</p>'],
  ]],
  ['Dva řidiči na jednom autě', [
    ['', 'Jak přidám druhého řidiče?', '<p>V záložce Auto dej <b>Sdílet auto</b>, vyplň svoje jméno a klepni na <b>Začít sdílet</b>. Pak dej <b>Poslat odkaz</b>.</p><p>Odkaz nikomu dalšímu neposílej. Kdo ho má, vidí a upravuje celou knihu.</p>'],
    ['', 'Přišel mi odkaz. Jak se připojím na iPhonu?', '<p>1. Otevři odkaz a dej <b>Zkopírovat odkaz</b>.<br>2. Zavři okénko, dej Sdílet a „Přidat na plochu“.<br>3. Otevři aplikaci z plochy, dej <b>Připojit se ke společné knize</b> a odkaz vlož.</p>'],
    ['', 'Nevidím jízdy druhého řidiče', '<p>Oba musíte aplikaci otevřít s internetem, jízdy se pak srovnají samy. Urychlíš to v záložce Auto tlačítkem <b>Srovnat teď</b>.</p><p>Fotky se nepřenášejí, zůstávají v telefonu, který je vyfotil.</p>'],
  ]],
  ['Konec měsíce a účetní', [
    ['kontrola', 'Co udělat na konci měsíce?', '<p>Opiš tachometr a otevři záložku <b>Kontrola</b>. Projdi upozornění, klepnutím se většinou dostaneš rovnou k opravě. Pak ulož výkaz.</p>'],
    ['', 'Jak pošlu výkaz účetní?', '<p>V záložce Kontrola vyber období a dej <b>PDF nebo tisk</b>, nebo <b>Tabulka pro Excel</b>. U PDF na iPhonu v náhledu tisku klepni na Sdílet a pošli ho.</p>'],
  ]],
  ['Data a potíže', [
    ['auto', 'Jak nepřijít o data?', '<p>V záložce Auto dej občas <b>Uložit zálohu</b> a soubor si nech mimo telefon, třeba na iCloudu. Je v něm i přístup ke společné knize, tak ho nikomu neposílej.</p><p>Nový telefon: na první obrazovce vyber soubor u „Mám zálohu z jiného telefonu“.</p>'],
    ['', 'Kniha je najednou prázdná', '<p>Nejspíš je aplikace otevřená v Safari. Otevři ji z ikony na ploše, Safari má na iPhonu vlastní data.</p><p>Když je prázdná i tam, obnov zálohu, nebo se znovu připoj odkazem od druhého řidiče. Nové auto zatím nezakládej.</p>'],
    ['', 'Funguje to bez signálu?', '<p>Ano, zapisovat jde i bez internetu. Je potřeba jen poprvé, při čtení první fotky a při srovnávání s druhým telefonem.</p>'],
    ['', 'Něco se zaseklo', '<p>Aplikaci úplně zavři a otevři znovu z plochy. Uložené jízdy zůstanou.</p><p>Ikonu z plochy nemaž, na iPhonu bys tím smazal i jízdy. Kdyby to jinak nešlo, nejdřív ulož zálohu.</p>'],
  ]],
];
