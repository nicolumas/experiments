#!/usr/bin/env python3
"""Regenerate the English review copy from the German canonical.

    python3 translate-en.py

Edit penguins-art-drop.html (German) and re-run. Never hand-edit the English
file: it is a build artefact and will be overwritten. If a new German string
appears, add it to T below; the script exits non-zero if any German survives.

This drop is DE only (brief: "Sale Period 21. - 22.12.2026 -> DE only"), so the
English file is a review copy for non-German stakeholders, not a market build.
Prices stay EUR and every link still points at lumas.de.

Two rules learned the expensive way on the previous builds:

  * The validator scans user-facing ATTRIBUTES (alt, aria-label, title,
    placeholder, data-fallback) as well as text nodes. Stripping tags wholesale
    once hid a half-translated alt for weeks.
  * Entries are whole strings, not word fragments. A bare word rule turned
    AUSFÜHRUNGEN into EXECUTIONEN and produced "CERTIFICATE · CERTIFICATE".

NB = U+00A0. The German source uses real non-breaking spaces (not &nbsp;) in
units, dimensions and prices, so the keys below have to carry them too. Watch
for this when copying a key by hand: a plain space silently fails to match, and
the only symptom is an untranslated string in the report. _flex() makes every
space in a key match either kind, which is why most keys can be written plainly.
"""
import pathlib
import re
import subprocess
import sys

SRC = pathlib.Path(__file__).with_name('penguins-art-drop.html')
OUT = pathlib.Path(__file__).with_name('penguins-art-drop-en.html')

NB = ' '


def _flex(key):
    """Match a key whether its spaces are plain or non-breaking.

    fix-typography.py rewrites the source with real U+00A0 between bound words,
    which used to make every long key in T miss silently. Rather than keeping two
    copies of every sentence, the key is compiled into a pattern where each
    space matches either kind.
    """
    return re.compile(''.join(
        '[  ]' if ch in '  ' else re.escape(ch) for ch in key))


T = {
    '<html lang="de">': '<html lang="en">',

    # --- head ------------------------------------------------------------
    'Penguins in Japan von Robert Jahns. Fotografischer Abzug unter Acrylglas, 80 × 60 cm, handsigniert, limitiert auf 400 Exemplare. LUMAS Art Drop, 21. und 22. Dezember 2026.':
        'Penguins in Japan by Robert Jahns. Photographic print under acrylic glass, 80 × 60 cm, hand-signed, limited to 400 pieces. LUMAS Art Drop, 21 and 22 December 2026.',

    # --- chrome ----------------------------------------------------------
    'Zum Inhalt springen': 'Skip to content',
    '>Kunstwerke<': '>Artworks<',
    '>Bestseller<': '>Bestsellers<',
    '>Inspiration<': '>Inspiration<',
    '>Galerien<': '>Galleries<',
    '>Über uns<': '>About us<',
    '>Suche<': '>Search<',
    'placeholder="Suche"': 'placeholder="Search"',
    'aria-label="Hauptnavigation"': 'aria-label="Main navigation"',
    'aria-label="Menü"': 'aria-label="Menu"',
    'aria-label="Suchen"': 'aria-label="Search"',
    'aria-label="Wunschliste"': 'aria-label="Wishlist"',
    'aria-label="Konto"': 'aria-label="Account"',
    'aria-label="Warenkorb"': 'aria-label="Basket"',
    'aria-label="Telefon"': 'aria-label="Phone"',
    'aria-label="LUMAS, zur Startseite"': 'aria-label="LUMAS, home"',
    'aria-label="Sprache: Deutsch"': 'aria-label="Language: English"',
    '>DE<': '>EN<',

    # --- the offer, in every slot it appears -----------------------------
    # Dates are printed, durations are not. "48H ONLY" is the campaign name and
    # the PDP's own product copy; the purchasable public window is about 36
    # hours, so the page says two days and prints 21 and 22 December instead.
    'ART DROP · 21. UND 22. DEZEMBER · GARANTIERTE LIEFERUNG VOR WEIHNACHTEN':
        'ART DROP · 21 AND 22 DECEMBER · GUARANTEED DELIVERY BEFORE CHRISTMAS',
    'DAS LETZTE WERK VOR WEIHNACHTEN · NUR AM 21. UND 22. DEZEMBER':
        'THE LAST WORK BEFORE CHRISTMAS · ONLY ON 21 AND 22 DECEMBER',
    'DER ART DROP IST VORBEI · PENGUINS IN JAPAN IST NICHT MEHR ERHÄLTLICH':
        'THE ART DROP IS OVER · PENGUINS IN JAPAN IS NO LONGER AVAILABLE',
    'Art Drop am 21. und 22. Dezember 2026, bis 23:59 Uhr':
        'Art Drop on 21 and 22 December 2026, until 23:59',
    'DER VERKAUF STARTET IN': 'THE SALE STARTS IN',
    'DER DROP ENDET IN': 'THE DROP ENDS IN',
    'DER DROP IST VORBEI': 'THE DROP IS OVER',
    # The hero lockup is no longer markup: it is baked into the teaser graphic,
    # so it is translated by swapping the file, not the text. bake-hero.js
    # renders an -en set; these four lines point the page at it. The alt text
    # below has to repeat the baked words, because nothing else carries them.
    'hero-500x667.jpg': 'hero-500x667-en.jpg',
    'hero-900x506.jpg': 'hero-900x506-en.jpg',
    'hero-1220x686.jpg': 'hero-1220x686-en.jpg',
    'hero-1920x850.jpg': 'hero-1920x850-en.jpg',
    'hero-ende-500x320.jpg': 'hero-ende-500x320-en.jpg',
    'hero-ende-900x400.jpg': 'hero-ende-900x400-en.jpg',
    'hero-ende-1220x450.jpg': 'hero-ende-1220x450-en.jpg',
    'hero-ende-1920x600.jpg': 'hero-ende-1920x600-en.jpg',
    '21. und 22. Dezember 2026': '21 and 22 December 2026',
    'Nur am 21. und 22. Dezember, bis 23:59 Uhr.': 'Only on 21 and 22 December, until 23:59.',
    '€ 299, nur am 21. und 22. Dezember bis 23:59 Uhr, geliefert noch vor Weihnachten. Danach ist Penguins in Japan nicht mehr erhältlich.':
        '€ 299, only on 21 and 22 December until 23:59, delivered before Christmas. After that Penguins in Japan is no longer available.',
    'Zwei Tage. 400 Exemplare.': 'Two days. 400 pieces.',
    'Der Art Drop ist vorbei.': 'The Art Drop is over.',
    'Der Art Drop ist vorbei': 'The Art Drop is over',
    'Penguins in Japan war auf 400 Exemplare limitiert und nur am 21. und 22. Dezember erhältlich.':
        'Penguins in Japan was limited to 400 pieces and available only on 21 and 22 December.',
    'Penguins in Japan war auf 400 Exemplare limitiert. Melde dich an, um den nächsten Art Drop nicht zu verpassen.':
        'Penguins in Japan was limited to 400 pieces. Sign up so you do not miss the next Art Drop.',
    '>Preis<': '>Price<',

    # --- the work --------------------------------------------------------
    'Garantierte Lieferung vor Weihnachten': 'Guaranteed delivery before Christmas',
    '>WERK<': '>WORK<',
    '>EDITION<': '>EDITION<',
    '>FORMAT<': '>FORMAT<',
    '>AUSFÜHRUNG<': '>FINISH<',
    '>SIGNATUR<': '>SIGNATURE<',
    '>VERFÜGBAR<': '>AVAILABLE<',
    'Handsigniert, limitiert auf 400 Exemplare': 'Hand-signed, limited to 400 pieces',
    'Fotografischer Abzug unter glänzendem Acrylglas, rahmenlos':
        'Photographic print under glossy acrylic glass, frameless',
    'Handsigniert, mit Echtheitszertifikat': 'Hand-signed, with a certificate of authenticity',
    'WERK SICHERN': 'SECURE THE WORK',
    'WEITERE WERKE VON ROBERT JAHNS': 'MORE WORKS BY ROBERT JAHNS',

    # --- newsletter ------------------------------------------------------
    'E-Mail-Adresse': 'Email address',
    'ZUM START ERINNERN LASSEN': 'REMIND ME AT THE START',
    'ZUM NEWSLETTER ANMELDEN': 'SIGN UP FOR THE NEWSLETTER',
    'JETZT ANMELDEN': 'SIGN UP NOW',
    'Bitte gib eine gültige E-Mail-Adresse ein.': 'Please enter a valid email address.',
    'Wir melden uns einmal, am 21. Dezember um 09:00 Uhr, sobald die Edition verfügbar ist. LUMAS schützt deine Daten (':
        'We will contact you once, on 21 December at 09:00, as soon as the edition is available. LUMAS protects your data (',
    'LUMAS schützt deine Daten (': 'LUMAS protects your data (',
    'Datenschutzerklärung': 'Privacy policy',
    'Du bist dabei.': 'You are in.',
    'Deine Erinnerung erreicht dich am 21. Dezember um 09:00 Uhr.':
        'Your reminder reaches you on 21 December at 09:00.',
    'Wir melden uns, sobald der nächste Art Drop startet.':
        'We will be in touch as soon as the next Art Drop begins.',
    'Wir melden uns, sobald es losgeht.': 'We will be in touch as soon as it starts.',
    'Mehr von Robert Jahns ansehen →': 'See more by Robert Jahns →',
    'Melde dich an und wir erinnern dich am 21. Dezember um 09:00 Uhr,':
        'Sign up and we will remind you on 21 December at 09:00,',
    'sobald die Edition verfügbar ist.': 'as soon as the edition is available.',

    # --- the one execution -------------------------------------------------
    'Eine Ausführung, von Hand gefertigt.': 'One finish, made by hand.',
    'Für diesen Art Drop gibt es genau eine Ausführung, und sie ist entschieden, bevor du sie siehst: 80 × 60 cm, kaschiert unter glänzendem Acrylglas, rahmenlos.':
        'This Art Drop comes in exactly one finish, and it is settled before you see it: 80 × 60 cm, laminated under glossy acrylic glass, frameless.',
    'Glänzendes Acrylglas': 'Glossy acrylic glass',
    'Der fotografische Abzug wird unter glänzendes Acrylglas kaschiert. Die Oberfläche gibt dem Motiv Tiefe und Leuchtkraft, besonders in den Schneeflächen und im Abendhimmel.':
        'The photographic print is laminated under glossy acrylic glass. The surface gives the image depth and luminosity, most of all in the fields of snow and the evening sky.',
    'Rahmenlos, handgefertigt': 'Frameless, handmade',
    'Die Edition kommt ohne Rahmen an die Wand. Nichts steht zwischen dem Bild und dem Raum, und das Format bleibt, wie der Künstler es angelegt hat: 80 × 60 cm.':
        'The edition goes on the wall without a frame. Nothing stands between the image and the room, and the format stays as the artist set it: 80 × 60 cm.',
    'In Galeriequalität gefertigt': 'Made to gallery standard',
    'Jedes der 400 Exemplare wird von Hand gefertigt, geprüft und handsigniert. Das beiliegende Echtheitszertifikat nennt die Nummer deines Exemplars.':
        'Each of the 400 pieces is made, checked and hand-signed in the studio. The certificate of authenticity that comes with it carries the number of your piece.',
    'MEHR DETAILS': 'MORE DETAILS',

    # --- voice -----------------------------------------------------------
    'Der Künstler': 'The artist',
    'Er baut Welten, die es nicht gibt, und lässt sie echt aussehen.':
        'He builds worlds that do not exist, and makes them look real.',
    '„In meinen Werken stecken viele Emotionen und in jeder neuen Kreation steckt ein Stück meiner Seele.“':
        '“There is a lot of emotion in my works, and a piece of my soul in every new creation.”',
    'Robert Jahns lebt und arbeitet in Hamburg. Mit 15 entdeckte er Fotografie und Bildbearbeitung, daraus wurde ein Stil, den er seit vielen Jahren beibehält: farbstarke Fotomontagen, die Mensch, Natur und Bewegung zusammenführen. Bekannt wurde er mit Serien wie NYC Balloons und Dreams, in denen Städte Szenen zeigen, die dort niemand erwartet.':
        'Robert Jahns lives and works in Hamburg. At 15 he discovered photography and image editing, and out of that came a style he has kept for many years: strongly coloured photomontages that bring together people, nature and movement. He became known for series such as NYC Balloons and Dreams, in which cities hold scenes nobody expects to find there.',
    'Auszeichnungen': 'Awards',
    'Im Überblick': 'At a glance',
    'Influencer of the Year, Fotografie, German Influencer Awards':
        'Influencer of the Year, Photography, German Influencer Awards',
    'Platz 1 weltweit, Kategorie Kunst, Top 100 Photographers on the Web':
        'First worldwide, Art category, Top 100 Photographers on the Web',
    'Platz 1 Deutschland, Top 100 Photographers on the Web':
        'First in Germany, Top 100 Photographers on the Web',
    '>Arbeitet<': '>Works<',
    '>in Hamburg<': '>in Hamburg<',
    '>Technik<': '>Technique<',
    'Digitale Fotomontage': 'Digital photomontage',
    '>Serien<': '>Series<',
    '>Finalist<': '>Finalist<',

    # --- rooms -----------------------------------------------------------
    'Rahmenlos an der Wand, 80 × 60 cm.': 'Frameless on the wall, 80 × 60 cm.',
    'Der zartrosa Abendhimmel bringt Wärme in kühle Räume, die Schneeflächen halten das Bild ruhig. Drei Hängungen, damit du siehst, wie sich das Licht darin verändert.':
        'The pale pink evening sky brings warmth into cool rooms, and the fields of snow keep the image quiet. Three hangings, so you can see how the light in it changes.',

    # --- inspiration -----------------------------------------------------
    'Über das Werk': 'About the work',
    'Ein Dorf im Schnee, der Fuji dahinter, und eine Pinguinfamilie, die dort niemand erwartet.':
        'A village in the snow, Mount Fuji behind it, and a family of penguins nobody expects to find there.',
    'Robert Jahns baut seine Bilder am Rechner, aus Aufnahmen, die so nie zusammengehört haben. Warmes Fensterlicht, zartrosa Abendhimmel, Spuren im Schnee: jedes Detail stimmt, nur die Bewohner nicht. Genau an dieser Stelle setzt seine Arbeit an. Man sieht eine Winterszene, die es geben könnte, und merkt erst im zweiten Blick, dass sie es nicht gibt.':
        'Robert Jahns builds his images on the computer, out of photographs that never belonged together. Warm light in the windows, a pale pink evening sky, tracks in the snow: every detail is right except the residents. That is exactly where his work begins. You see a winter scene that could exist, and only on second look realise that it does not.',
    '„Meine Kunst finde ich in meinen Gedanken und meiner Leidenschaft.“':
        '“I find my art in my thoughts and my passion.”',
    'Die Idee steht bei ihm vor dem Bild. Er visualisiert die Szene zuerst im Kopf und baut sie dann Ebene für Ebene auf, und die Farbe trägt dabei die Stimmung: hier ein Abendhimmel, der ein verschneites Dorf eher warm als kalt erscheinen lässt.':
        'The idea comes before the image for him. He visualises the scene in his head first and then builds it layer by layer, and colour carries the mood: here an evening sky that makes a snow-covered village read as warm rather than cold.',

    # --- assure (the trust row under the buy box) -------------------------
    'Streng limitiert': 'Strictly limited',
    '400 Exemplare, handsigniert': '400 pieces, hand-signed',
    '400 Exemplare, handsigniert, mit Zertifikat': '400 pieces, hand-signed, with a certificate',
    'Vor Weihnachten da': 'There before Christmas',
    'bereits verpackt und versandfertig': 'already packed and ready to ship',

    # --- the gift band ---------------------------------------------------
    'Noch rechtzeitig': 'Still in time',
    'Die Fristen sind vorbei. Dieses eine Werk schafft es noch.':
        'The deadlines have passed. This one work still makes it.',
    'Alle Bestellfristen für Weihnachten sind vorbei. Diese eine Edition ist bereits produziert und verpackt, deshalb geht sie am 21. und 22. Dezember noch raus und ist vor dem Fest bei dir.':
        'Every Christmas order deadline has passed. This one edition is already made and packed, which is why it can still go out on 21 and 22 December and reach you before the holiday.',
    '60 Tage Rückgaberecht': '60-day right of return',
    'ohne Angabe von Gründen': 'no reason required',
    '</span> von <span': '</span> of <span',
    '>verkauft<': '>sold<',

    # --- continue: more works by the artist --------------------------------
    'Weitere Werke von Robert Jahns': 'More works by Robert Jahns',
    'aria-label="Vorherige Werke"': 'aria-label="Previous works"',
    'aria-label="Weitere Werke"': 'aria-label="More works"',
    'zur Wunschliste hinzufügen': 'add to wishlist',
    'WERK · ': 'WORK · ',
    'von Robert Jahns:': 'by Robert Jahns:',
    'von Robert Jahns.': 'by Robert Jahns.',
    'Central Park Penguins von Robert Jahns: Pinguine im verschneiten Central Park vor der Skyline von Manhattan.':
        'Central Park Penguins by Robert Jahns: penguins in a snow-covered Central Park against the Manhattan skyline.',
    'San Francisco Emperor Penguins von Robert Jahns: Kaiserpinguine vor der Golden Gate Bridge.':
        'San Francisco Emperor Penguins by Robert Jahns: emperor penguins in front of the Golden Gate Bridge.',
    'Cape Town Penguins von Robert Jahns: Pinguine am Strand von Kapstadt, dahinter eine Bergkette im Abendlicht.':
        'Cape Town Penguins by Robert Jahns: penguins on a beach at Cape Town, a mountain range behind them in the evening light.',
    'Neuschwanstein von Robert Jahns: das Schloss im Schneenebel, verschneite Zweige rahmen den Blick, eine Treppe mit Laternen führt hinab.':
        'Neuschwanstein by Robert Jahns: the castle in snow fog, snow-covered branches framing the view, a stair with lanterns leading down.',
    'Whale in Venice von Robert Jahns: ein Wal taucht im Canal Grande auf, dahinter die beleuchteten Palazzi und eine Kuppel in der Abenddämmerung.':
        'Whale in Venice by Robert Jahns: a whale surfacing in the Grand Canal, the lit palazzi and a dome behind it at dusk.',
    'Angkor Wat von Robert Jahns: die Tempelanlage bei Sonnenaufgang, gespiegelt im Wasser, im Vordergrund ein sitzender Mönch.':
        'Angkor Wat by Robert Jahns: the temple complex at sunrise, mirrored in the water, a seated monk in the foreground.',
    'Colorful Zebras von Robert Jahns: Zebras laufen durch Nebel, dahinter ein Gebirge in Regenbogenfarben.':
        'Colorful Zebras by Robert Jahns: zebras running through mist, a rainbow-coloured mountain range behind them.',
    'London Balloons II von Robert Jahns: bunte Ballons über dem Palace of Westminster und Big Ben, auf der Brücke ein roter Bus.':
        'London Balloons II by Robert Jahns: coloured balloons above the Palace of Westminster and Big Ben, a red bus on the bridge.',
    'Tower Bridge Balloons von Robert Jahns: bunte Ballons über der Tower Bridge, rechts The Shard.':
        'Tower Bridge Balloons by Robert Jahns: coloured balloons above Tower Bridge, The Shard to the right.',

    # --- rooms carousel ---------------------------------------------------
    'aria-label="Vorheriges Bild"': 'aria-label="Previous image"',
    'aria-label="Nächstes Bild"': 'aria-label="Next image"',
    'aria-label="Penguins in Japan im Raum, Bildergalerie"':
        'aria-label="Penguins in Japan in the room, image gallery"',

    # --- alt text ---------------------------------------------------------
    'Art Drop. Robert Jahns. Nur zwei Tage, 21.–22. Dezember. Penguins in Japan, rahmenlos an einer hellen Wand über einem gedeckten Esstisch.':
        'Art Drop. Robert Jahns. Only two days, 21–22 December. Penguins in Japan, frameless on a pale wall above a laid dining table.',
    'Art Drop. Robert Jahns. Penguins in Japan, rahmenlos an einer hellen Wand über einem gedeckten Esstisch.':
        'Art Drop. Robert Jahns. Penguins in Japan, frameless on a pale wall above a laid dining table.',
    'Art Drop: Robert Jahns, Penguins in Japan': 'Art Drop: Robert Jahns, Penguins in Japan',
    'Der Art Drop ist vorbei': 'The Art Drop is over',
    'Penguins in Japan in einer salbeigrünen Küche, darunter eine Anrichte mit Tischleuchte, im Vordergrund Lebkuchen auf einem Blech.':
        'Penguins in Japan in a sage green kitchen, a sideboard and a table lamp below it, gingerbread on a baking tray in the foreground.',
    'Penguins in Japan im Flur über einer Steinkonsole, daneben ein Mantel am Haken, eine Kerze und ein verpacktes Geschenk.':
        'Penguins in Japan in a hallway above a stone console, a coat on a hook beside it, a candle and a wrapped gift.',
    'Penguins in Japan an die Wand gelehnt, davor der geöffnete Versandkarton mit Seidenpapier und Band, rechts ein geschmückter Weihnachtsbaum.':
        'Penguins in Japan leaning against the wall, the opened shipping box with tissue paper and ribbon in front of it, a decorated Christmas tree to the right.',
    'Penguins in Japan von Robert Jahns: eine Pinguinfamilie zieht durch ein verschneites japanisches Dorf, dahinter der Fuji vor zartrosa Abendhimmel, warmes Licht in den Fenstern.':
        'Penguins in Japan by Robert Jahns: a family of penguins walks through a snow-covered Japanese village, Mount Fuji behind it against a pale pink evening sky, warm light in the windows.',
    'Nahaufnahme der Kante des glänzenden Acrylglases, unter das der fotografische Abzug kaschiert ist.':
        'Close-up of the edge of the glossy acrylic glass the photographic print is laminated under.',
    'Die rahmenlose Edition wird unter einem geschmückten Weihnachtsbaum aus dem Seidenpapier gehoben, die freie Kante liegt in beiden Händen.':
        'The frameless edition is lifted out of its tissue paper under a decorated Christmas tree, its bare edge held in both hands.',
    'Die Oberfläche der Edition im Streiflicht: das glänzende Acrylglas gibt Schnee und Abendhimmel Tiefe.':
        'The surface of the edition in raking light: the glossy acrylic glass gives the snow and the evening sky depth.',
    'Makroaufnahme der rahmenlosen Kante: das Acrylglas steht frei, ohne Rahmen und ohne Passepartout.':
        'Macro of the frameless edge: the acrylic glass stands clear, with no frame and no mount.',
    'Eine Hand im weißen LUMAS Baumwollhandschuh prüft die Oberfläche der fertigen Edition.':
        'A hand in a white LUMAS cotton glove checking the surface of the finished edition.',
    'Penguins in Japan über einem Sideboard aus Nussbaum, daneben eine Tischleuchte mit Papierschirm und eine Messingschale.':
        'Penguins in Japan above a walnut sideboard, a table lamp with a paper shade and a brass bowl beside it.',
    'Robert Jahns im Schwarz-Weiß-Porträt, mit runder Brille und Kapuzenpullover, hinter ihm eine weite Landschaft.':
        'Robert Jahns in a black-and-white portrait, round glasses and a hooded sweatshirt, a wide landscape behind him.',

    # --- fallback labels (and the placeholder panels they name) -----------
    'WERK · PENGUINS IN JAPAN': 'WORK · PENGUINS IN JAPAN',
    'RAUM · SIDEBOARD · 4:3': 'ROOM · SIDEBOARD · 4:3',
    'RAUM · BIBLIOTHEK · 3:2': 'ROOM · LIBRARY · 3:2',
    'RAUM · KONSOLE · 3:2': 'ROOM · CONSOLE · 3:2',
    'DETAIL · ACRYLGLAS · 3:2': 'DETAIL · ACRYLIC GLASS · 3:2',
    'DETAIL · HANDARBEIT · 3:2': 'DETAIL · HANDWORK · 3:2',
    'RAUM · SIDEBOARD MIT LEUCHTE · 3:2': 'ROOM · SIDEBOARD AND LAMP · 3:2',
    'RAUM · KÜCHE · 3:2': 'ROOM · KITCHEN · 3:2',
    'RAUM · FLUR · 3:2': 'ROOM · HALLWAY · 3:2',
    'RAUM · ANGELEHNT · 3:2': 'ROOM · LEANING · 3:2',
    'EDITION · AUSGEPACKT · 3:2': 'EDITION · UNWRAPPED · 3:2',
    'PORTRÄT · ROBERT JAHNS': 'PORTRAIT · ROBERT JAHNS',

    # --- script strings --------------------------------------------------
    "const PRICE = '€ 299';": "const PRICE = '€ 299';",
    'Set to an integer (0-400) to display "<n> von 400 verkauft".':
        'Set to an integer (0-400) to display "<n> of 400 sold".',
    "segs.push([pad(d), 'TAGE']);": "segs.push([pad(d), 'DAYS']);",
    "segs.push([pad(h), 'STD'], [pad(m), 'MIN'], [pad(s), 'SEK']);":
        "segs.push([pad(h), 'HRS'], [pad(m), 'MIN'], [pad(s), 'SEC']);",
    "'de-DE'": "'en-GB'",
    "' fehlende Bilder · '": "' missing images · '",
    "' Platzhalter · '": "' placeholders · '",
    "' offene Texte · '": "' open copy items · '",
    "'echte Zeit'": "'real time'",
    "'kein Stock-Feed'": "'no stock feed'",
    "'Stock ok'": "'stock ok'",
    "'Kaufphase ansehen'": "'View buy phase'",
    "'Ankündigung ansehen'": "'View announce phase'",
}

BANNER = """<!DOCTYPE html>
<!-- ============================================================================
     ENGLISH REVIEW COPY — generated by translate-en.py from penguins-art-drop.html.
     Do not hand-edit: this file is overwritten on every regeneration.
     NOT a market build. This drop is DE only; pricing stays EUR and links
     point at lumas.de.
============================================================================ -->"""

# Words that mean the pass missed something. Kept narrow on purpose: a broad
# rule fires on brand and place names.
# "Edition" is deliberately absent: it is the same word in both languages, and
# listing it made the validator fail on correct English.
GERMAN = re.compile(
    r'[äöüßÄÖÜ]'
    r'|^(?:der|die|das|den|dem|des|und|oder|mit|von|vom|zum|zur|auf|aus|bei'
    r'|nicht|wird|werden|sind|eine|einen|einem|einer|dich|deine|Uhr|Werk|Werke'
    r'|Exemplare|Signatur|Ausführung|Abzug|Rahmen|rahmenlos|Dorf|Schnee'
    r'|Pinguine|Galerien|Kunstwerke|Suche|Sammler|Dezember|Raum|Räume|Bild)$'
    r'|EN$(?<=ONEN)', re.I)

# Legitimately German, or shared, in an English page: proper nouns and names.
ALLOW = {'jahns', 'robert', 'hamburg', 'lumas', 'penguins', 'japan', 'fuji',
         'art', 'drop', 'december', 'balloons', 'london', 'tower', 'bridge',
         'angkor', 'wat', 'neuschwanstein', 'venice', 'whale', 'central',
         'park', 'cape', 'town', 'san', 'francisco', 'emperor', 'colorful',
         'zebras', 'nyc', 'dreams', 'influencer', 'year', 'photography',
         'german', 'awards', 'top', 'photographers', 'web', 'instagrammer',
         'shorty', 'finalist', 'series', 'technique', 'works'}


def main():
    s = SRC.read_text(encoding='utf-8')
    # longest key first, so a long sentence is replaced before a short substring
    # of it can chop the sentence into a half-translated hybrid
    for de, en in sorted(T.items(), key=lambda kv: -len(kv[0])):
        s = _flex(de).sub(lambda _m, e=en: e, s)
    s = s.replace('<!DOCTYPE html>', BANNER, 1)
    OUT.write_text(s, encoding='utf-8')

    body = re.sub(r'<script.*?</script>|<style.*?</style>|<!--.*?-->', '', s, flags=re.S)
    # user-facing attributes count as copy too
    attrs = ' '.join(m.group(2) for m in re.finditer(
        r'\b(alt|aria-label|title|placeholder|data-fallback)="([^"]*)"', body))
    visible = re.sub(r'<[^>]+>', ' ', body) + ' ' + attrs
    leftovers = sorted({w for w in re.findall(r'[A-Za-zÄÖÜäöüß]{3,}', visible)
                        if GERMAN.search(w) and w.lower() not in ALLOW})

    print('wrote', OUT.name, len(s), 'chars')
    # the English copy needs the same line-break binding as the German
    subprocess.run([sys.executable,
                    str(pathlib.Path(__file__).with_name('fix-typography.py')),
                    str(OUT)], check=True)
    if leftovers:
        print('UNTRANSLATED GERMAN:', leftovers, file=sys.stderr)
        sys.exit(1)
    print('no untranslated German found')


main()
