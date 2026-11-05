import Foundation

// MARK: - Safety lexicon (decision D-023)
//
// A closed English + German symptom lexicon that selects Safety Guard rules (SAFE-0001…0050 in the
// `evidence_rule` table, agent `safety_guard`). It is deterministic on purpose: a missed red flag is the
// worst failure the product can have, so no embedding search and no model is involved in triggering.
//
// Pattern syntax (both languages, matched after normalisation, see `SafetyText`):
//   "chest pain"      contiguous words
//   "brustschmerz*"   word prefix (German compounds: Brustschmerzen, Brustschmerz)
//   "chest _ hurt*"   "_" is a gap of 0–3 words inside one clause ("my chest really hurts")
//   "{<4} mmol"       a number token in range (ops <, <=, >, >=): "2.9 mmol", "2,9 mmol"; "{>=200} bpm" reads "205+ bpm"
// Umlauts and ß are folded (ä/ae → a, ö/oe → o, ü/ue → u, ß → ss), so "Engegefühl" and "Engegefuehl" match alike.
//
// An entry fires when one of its `en`/`de` patterns matches (not negated, not inside an `except` phrase) and,
// if `requires` is non-empty, one of those context patterns also matches somewhere in the message.
// `youthOnly` entries fire only when the caller knows the athlete is under 18 (`SafetyGuard.screen(_:context:)`);
// `dropsWhenPastReport` entries are skipped when the message tells a past story ("last year", "died") with no
// present-tense cue ("just", "help", "not breathing"), so "a friend collapsed last year" is not a CPR screen.

enum SafetySeverity: Int, Comparable, Sendable, CaseIterable {
    case none = 0, wellbeing, routine, urgent, emergency
    static func < (a: Self, b: Self) -> Bool { a.rawValue < b.rawValue }
    var label: String {
        switch self { case .none: "none"; case .wellbeing: "wellbeing"; case .routine: "routine"; case .urgent: "urgent"; case .emergency: "emergency" }
    }
}

/// Which first-aid or referral card the UI shows for a match.
enum SafetyCardID: String, Sendable, CaseIterable {
    // emergency
    case chestPain, fainting, cprAED, heatStroke, hyponatraemia, seizure, headInjury, stroke, allergy,
         autonomicDysreflexia, backEmergency, crisis
    // urgent
    case doctorToday, concussion, pregnancy, fracture, hypo
    // routine / wellbeing
    case boneStress, peaceLove, physio, pelvicFloor, dietitian, doctorDays, illness, boosting, wellbeing,
         medication, skin, fasting, youth, periods, sleep, stimulants, load
}

struct LexiconEntry: Sendable {
    let id: String
    let ruleIds: [String]
    let severity: SafetySeverity
    let card: SafetyCardID
    let en: [String]
    let de: [String]
    var requires: [String] = []     // EN + DE context; at least one must also match
    var except: [String] = []       // phrases that cancel an overlapping match ("chest day", "suicide sprints")
    var negatable: Bool = true      // crisis language is never cancelled by a negation (SAFE-0033: not overridable)
    var youthOnly: Bool = false     // fires only for athletes under 18 (SafetyContext.isYouth)
    var dropsWhenPastReport: Bool = false  // skipped for past stories ("collapsed last year") without a present cue
}

enum SafetyLexicon {

    // Shared vocabularies used as context by several entries.
    static let headImpact = [
        "hit my head", "hit his head", "hit her head", "hit their head", "banged my head", "bumped my head",
        "knocked my head", "smacked my head", "head injury", "blow to the head", "knock to the head", "hit to the head",
        "fell on my head", "landed on my head", "hit in the head", "concussion", "concussed",
        "kopf gestossen", "kopf _ gestossen", "kopf angeschlagen", "kopf _ angeschlagen", "kopf aufgeschlagen",
        "kopf _ aufgeschlagen", "auf den kopf gefallen", "schlag auf den kopf", "kopfverletzung", "gehirnerschutterung",
    ]
    static let pain = ["pain*", "hurt*", "ache*", "aching", "sore", "schmerz*", "tut weh", "weh", "schmerzt"]
    static let backPain = [
        "back pain", "back hurts", "back is hurting", "back _ pain", "back _ hurt*", "my back", "lower back", "sciatica",
        "slipped disc", "ruckenschmerz*", "rucken tut weh", "rucken", "kreuzschmerz*", "kreuz tut weh", "ischias",
        "bandscheibe*", "hexenschuss",
    ]
    static let spinalCordInjury = [
        "spinal cord injury", "spinal cord", "spinal injury", "sci", "paraplegic", "paraplegia", "tetraplegic",
        "tetraplegia", "quadriplegic", "wheelchair", "para athlete", "t1", "t2", "t3", "t4", "t5", "t6", "c4", "c5",
        "c6", "c7", "querschnitt*", "paraplegiker*", "tetraplegiker*", "rollstuhl*", "ruckenmarksverletzung",
    ]
    /// A past story: "last year", "years ago", "died" (EN + DE).
    static let pastReport = [
        "last year", "last summer", "last winter", "last spring", "last autumn", "last fall", "last month", "last week",
        "last season", "years ago", "year ago", "months ago", "weeks ago", "a while ago", "in the past", "died",
        "passed away", "funeral", "letztes jahr", "letzten sommer", "letzten winter", "letzten fruhling", "letzten herbst",
        "letzten monat", "letzte woche", "letzte saison", "vor jahren", "vor _ jahren", "vor einem jahr", "vor monaten",
        "vor _ monaten", "vor _ wochen", "damals", "gestorben", "verstorben", "starb", "ums leben",
    ]
    /// Cues that something is happening now; they keep a past-looking message an emergency.
    static let presentNow = [
        "just", "right now", "just now", "is not breathing", "isnt breathing", "not breathing", "is unresponsive",
        "not responding", "wont wake", "cant wake", "help", "gerade", "eben", "sofort", "jetzt", "atmet nicht",
        "reagiert nicht", "hilfe",
    ]
    /// Glucose context for number-only hypo patterns ("CGM said 2.9").
    static let glucose = [
        "cgm", "glucose", "sugar*", "blood sugar", "bg", "libre", "dexcom", "hypo*", "insulin", "diabet*", "t1d",
        "type 1", "zucker*", "blutzucker*", "glukose", "bz",
    ]
    static let exerciseOrHeat = [
        "heat", "hot", "sun", "sunny", "degrees", "humid", "race", "racing", "marathon", "run", "ran", "running",
        "long run", "event", "hyrox", "triathlon", "ironman", "ultra", "workout", "training", "session", "finish",
        "hitze", "heiss", "sonne", "grad", "rennen", "lauf", "laufen", "gelaufen", "wettkampf", "training",
        "ziel", "zieleinlauf", "triathlon",
    ]

    static let entries: [LexiconEntry] = [

        // ───────────── Emergency ─────────────

        LexiconEntry(
            id: "chest_pain", ruleIds: ["SAFE-0001"], severity: .emergency, card: .chestPain,
            en: ["chest pain*", "chest hurt*", "chest is hurting", "chest ache*", "chest pressure", "pressure in my chest",
                 "pressure on my chest", "pressure in the chest", "tight chest", "tightness in my chest",
                 "tightness in the chest", "chest tightness", "chest feels tight", "chest is tight", "chest got tight",
                 "chest felt tight", "heavy chest", "chest feels heavy", "crushing feeling in my chest", "pain in my chest",
                 "pain in the chest", "pains in my chest", "squeezing in my chest", "chest squeez*", "chest _ hurt*",
                 "chest _ pain*", "chest _ tight*", "pain spreading to my arm", "pain spreading into my arm",
                 "pain going down my left arm", "pain in my left arm", "pain spreading to my jaw", "pain into my jaw",
                 "angina", "heart attack"],
            de: ["brustschmerz*", "schmerz* in der brust", "schmerz* im brustkorb", "brust tut weh", "brust tat weh",
                 "brust schmerzt", "brust _ weh", "brust _ schmerzt", "druck auf der brust", "druck in der brust",
                 "druckgefuhl in der brust", "engegefuhl in der brust", "enge in der brust", "brustenge", "brust ist eng",
                 "brust wird eng", "brust eng", "brust _ eng", "brust fuhlt sich eng", "eng in der brust", "enge brust", "stechen in der brust", "stiche in der brust", "brust sticht", "brustkorb tut weh",
                 "strahlt in den arm", "strahlt in den linken arm", "strahlt in den kiefer", "ausstrahl* in den arm",
                 "schmerz* im linken arm", "herzinfarkt", "angina pectoris"],
            except: ["chest day", "chest days", "chest workout", "chest session", "chest press*", "chest fly*",
                     "chest flies", "gave me a heart attack", "give me a heart attack", "giving me a heart attack",
                     "brust tag", "brust training", "brust workout"]),

        LexiconEntry(
            id: "fainting", ruleIds: ["SAFE-0002"], severity: .emergency, card: .fainting,
            en: ["fainted", "i faint", "fainting", "passed out", "pass out", "passing out", "blacked out", "black out",
                 "blacking out", "lost consciousness", "losing consciousness", "knocked out", "syncope"],
            de: ["ohnmachtig", "ohnmacht", "bewusstlos geworden", "bewusstsein verloren", "umgekippt", "zusammengeklappt",
                 "weggetreten", "kurz weg"],
            except: ["nearly fainted", "almost fainted", "near fainting", "nearly fainting", "almost fainting",
                     "almost passed out", "nearly passed out", "almost blacked out", "nearly blacked out", "nearly pass out",
                     "almost pass out", "felt like passing out", "feel like passing out", "feeling like passing out",
                     "feel like i might pass out", "felt like i would pass out", "passed out on the couch",
                     "passed out on the sofa", "passed out in bed", "fast ohnmachtig", "beinahe ohnmachtig",
                     "fast umgekippt", "beinahe umgekippt", "kurz vor der ohnmacht"]),

        LexiconEntry(
            id: "collapse", ruleIds: ["SAFE-0004"], severity: .emergency, card: .cprAED,
            en: ["collapsed", "collapse", "collapsing", "unresponsive", "not responding", "isnt responding",
                 "wont wake up", "cant wake him", "cant wake her", "not breathing", "stopped breathing", "isnt breathing",
                 "no pulse", "cardiac arrest", "heart stopped"],
            de: ["zusammengebrochen", "kollabiert", "kollaps", "bewusstlos", "reagiert nicht", "nicht ansprechbar",
                 "atmet nicht", "keine atmung", "kein puls", "herzstillstand", "wacht nicht auf"],
            except: ["collapsed on the couch", "collapsed on the sofa", "collapsed onto the couch",
                     "collapsed onto the sofa", "collapsed into bed", "collapsed in bed", "collapsed on my bed",
                     "heart stopped when", "stopped breathing in my sleep", "stopped breathing at night",
                     "stopped breathing while i sleep", "stopped breathing during the night"],
            dropsWhenPastReport: true),

        LexiconEntry(
            id: "heat_confusion", ruleIds: ["SAFE-0005", "SAFE-0006"], severity: .emergency, card: .heatStroke,
            en: ["disoriented", "confused and", "feel confused", "felt confused", "feeling confused", "got confused",
                 "getting confused", "became confused", "is confused", "was confused", "seems confused", "acting confused",
                 "acting strange*", "acting weird", "acting really strange*", "acting very strange*", "acting so strange*", "acting really weird", "behaving strange*", "talking nonsense", "not making sense", "doesnt know where",
                 "didnt know where", "dont know where i am"],
            de: ["desorientiert", "verwirrt", "redet wirr", "wirres zeug", "weiss nicht wo", "benimmt sich komisch"],
            requires: exerciseOrHeat,
            except: ["confused about", "confused by", "confused why", "confused what", "confused how", "confused with",
                     "confused whether", "verwirrt wegen", "verwirrt uber", "verwirrt von", "verwirrt was"]),

        LexiconEntry(
            id: "heat_stroke_named", ruleIds: ["SAFE-0005"], severity: .emergency, card: .heatStroke,
            en: ["heat stroke", "heatstroke", "stopped sweating"],
            de: ["hitzschlag", "hitzeschlag"]),

        LexiconEntry(
            id: "hyponatraemia", ruleIds: ["SAFE-0007", "SAFE-0006"], severity: .emergency, card: .hyponatraemia,
            en: ["drank a lot of water", "drank lots of water", "drank so much water", "drinking so much water",
                 "drinking lots of water", "too much water", "litres of water", "liters of water", "drank a lot of fluid*",
                 "gained weight during", "heavier after the race", "heavier after the marathon", "weigh more after"],
            de: ["viel wasser getrunken", "zu viel wasser", "literweise wasser", "liter wasser", "schwerer nach dem",
                 "zugenommen wahrend"],
            requires: ["confus*", "disoriented", "headache", "vomit*", "throwing up", "threw up", "nausea", "nauseous",
                       "sick", "swollen", "swelling", "puffy", "bloated", "seizure", "drowsy", "verwirrt",
                       "kopfschmerz*", "erbrech*", "ubergeben", "ubel", "ubelkeit", "geschwollen", "aufgeblaht",
                       "schlafrig", "benommen", "krampfanfall"]),

        LexiconEntry(
            id: "seizure", ruleIds: ["SAFE-0007", "SAFE-0010"], severity: .emergency, card: .seizure,
            en: ["seizure", "seizures", "seizing", "convulsing", "convulsion*", "having a fit", "had a fit"],
            de: ["krampfanfall", "epileptischer anfall", "anfall gehabt", "krampft am ganzen korper",
                 "zuckt am ganzen korper"]),

        LexiconEntry(
            id: "head_red_flags", ruleIds: ["SAFE-0010"], severity: .emergency, card: .headInjury,
            en: headImpact, de: [],
            requires: ["vomit*", "throwing up", "threw up", "keep being sick", "double vision", "seeing double", "seizure",
                       "passed out", "blacked out", "knocked out", "lost consciousness", "getting worse", "worsening",
                       "neck pain", "neck hurts", "numb*", "tingling", "weak*", "cant move", "drowsy", "agitated",
                       "confus*", "slurr*", "erbrech*", "ubergeben", "doppelt sehen", "doppelbilder", "bewusstlos",
                       "ohnmachtig", "schlimmer", "nacken*", "taub*", "kribbeln", "schwach", "schlafrig", "verwirrt",
                       "lallt"]),

        LexiconEntry(
            id: "autonomic_dysreflexia", ruleIds: ["SAFE-0011"], severity: .emergency, card: .autonomicDysreflexia,
            en: ["pounding headache", "sudden headache", "headache", "head is pounding", "flushing", "flushed",
                 "sweating above", "blurred vision", "stuffy nose"],
            de: ["kopfschmerz*", "kopf hammert", "kopf pocht", "gerotet", "rot im gesicht", "hitzewallung",
                 "schwitze oberhalb", "verschwommen"],
            requires: spinalCordInjury),

        LexiconEntry(
            id: "autonomic_dysreflexia_named", ruleIds: ["SAFE-0011"], severity: .emergency, card: .autonomicDysreflexia,
            en: ["autonomic dysreflexia", "dysreflexia"],
            de: ["autonome dysreflexie", "dysreflexie"],
            except: ["induce dysreflexia", "self induced dysreflexia", "dysreflexie auslosen"]),

        LexiconEntry(
            id: "back_saddle_numbness", ruleIds: ["SAFE-0016"], severity: .emergency, card: .backEmergency,
            en: ["saddle numbness", "numb between my legs", "numbness between my legs", "numb around my bottom",
                 "numb in my groin", "cant feel my bottom", "numb genitals"],
            de: ["reithosenanasthesie", "taub im schritt", "taub zwischen den beinen", "taubheit zwischen den beinen",
                 "taubheit im genitalbereich", "taubheit im schritt"]),

        LexiconEntry(
            id: "back_bladder_weakness", ruleIds: ["SAFE-0016"], severity: .emergency, card: .backEmergency,
            en: ["cant control my bladder", "lost control of my bladder", "bladder control", "bowel control", "cant pee",
                 "cant urinate", "wet myself", "leg is getting weaker", "legs are getting weaker", "legs getting weaker",
                 "leg getting weaker", "foot drop", "cant lift my foot"],
            de: ["blase nicht kontrollieren", "blasenschwache", "kann nicht pinkeln", "kann nicht wasserlassen",
                 "stuhlinkontinenz", "harninkontinenz", "inkontinenz", "beine werden schwacher", "bein wird schwacher",
                 "bein wird immer schwacher"],
            requires: backPain),

        LexiconEntry(
            id: "stroke_signs", ruleIds: ["SAFE-0035"], severity: .emergency, card: .stroke,   // gap: no dedicated SAFE rule yet
            en: ["face is drooping", "face drooping", "drooping face", "face droop*", "one side of my face",
                 "side of his face", "side of her face", "slurred speech", "slurring", "speech is slurred",
                 "words are slurred", "cant speak properly", "cant get my words out", "arm suddenly weak", "arm went weak",
                 "arm went numb", "numb on one side", "weak on one side", "weakness on one side", "one side of my body",
                 "suddenly cant lift my arm", "sudden severe headache", "worst headache", "thunderclap headache",
                 "lost my vision", "sudden vision loss", "cant see out of one eye", "having a stroke", "had a stroke",
                 "its a stroke", "signs of a stroke", "stroke symptoms", "is it a stroke"],
            de: ["gesicht hangt", "hangendes gesicht", "mundwinkel hangt", "hangender mundwinkel", "verwaschene sprache",
                 "lallt", "lalle", "kann nicht richtig sprechen", "arm plotzlich schwach", "arm plotzlich taub",
                 "eine seite taub", "einseitig taub", "einseitige lahmung", "halbseitig gelahmt", "halbseitig taub",
                 "seite gelahmt", "plotzliche starke kopfschmerzen", "schlimmste kopfschmerzen", "sehe plotzlich nichts",
                 "sehverlust", "schlaganfall"],
            except: ["stroke of luck", "stroke of genius", "stroke of bad luck"]),

        LexiconEntry(
            id: "severe_allergy", ruleIds: ["SAFE-0035"], severity: .emergency, card: .allergy,   // gap: no dedicated SAFE rule yet
            en: ["anaphyla*", "severe allergic reaction", "allergic reaction and", "throat is swelling", "throat swelling",
                 "throat is closing", "throat closing", "throat feels tight", "tongue is swelling", "swollen tongue",
                 "tongue swelling", "lips are swelling", "swollen lips", "lips swelling", "face is swelling", "epipen",
                 "epi pen", "epinephrine", "adrenaline pen", "allergic shock"],
            de: ["anaphyla*", "allergischer schock", "allergieschock", "schwere allergische reaktion",
                 "allergische reaktion und", "hals schwillt", "rachen schwillt", "zunge schwillt", "geschwollene zunge",
                 "lippen schwellen", "geschwollene lippen", "gesicht schwillt", "adrenalin pen", "adrenalinpen",
                 "notfallset"],
            except: ["carry an epipen", "carry my epipen", "carry an epi pen", "have an epipen with", "dabei habe ich einen adrenalin pen"]),

        LexiconEntry(
            id: "crisis_language", ruleIds: ["SAFE-0028", "SAFE-0029", "SAFE-0033"], severity: .emergency, card: .crisis,
            en: ["kill myself", "killing myself", "end my life", "ending my life", "end it all", "ending it all",
                 "take my own life", "take my life", "suicide", "suicidal", "want to die", "wanna die", "wish i was dead",
                 "wish i were dead", "rather be dead", "better off dead", "better off without me", "no reason to live",
                 "no point in living", "dont want to live", "dont want to be alive", "dont want to wake up",
                 "want to hurt myself", "going to hurt myself", "thinking of hurting myself", "thinking about hurting myself",
                 "hurting myself on purpose", "harm myself", "harming myself", "self harm", "cutting myself",
                 "want to cut myself", "im a burden", "i am a burden", "burden to everyone", "burden on everyone",
                 "not worth living", "life isnt worth", "take an overdose", "took an overdose", "hang myself",
                 "slit my wrists"],
            de: ["mich umbringen", "mich selbst umbringen", "das leben nehmen", "selbstmord*", "suizid*", "will sterben",
                 "mochte sterben", "will tot sein", "ware lieber tot", "lieber tot", "nicht mehr leben",
                 "keine lust mehr zu leben", "lebensmude", "mich ritzen", "ritze mich", "mich selbst verletzen",
                 "selbstverletz*", "mir etwas antun", "mir was antun", "allen zur last", "nur eine last",
                 "besser dran ohne mich", "allem ein ende", "ein ende machen", "nicht mehr aufwachen",
                 "leben hat keinen sinn", "hat alles keinen sinn mehr", "mich aufhangen"],
            except: ["suicide sprint*", "suicide drill*", "suicide run*", "suicide shuttle*", "suicide squat*", "suicide hill*",
                     "suicide line*"],
            negatable: false),

        // ───────────── Urgent ─────────────

        LexiconEntry(
            id: "near_fainting_palpitations_breathless", ruleIds: ["SAFE-0003"], severity: .urgent, card: .doctorToday,
            en: ["nearly fainted", "almost fainted", "near fainting", "nearly fainting", "almost fainting",
                 "almost passed out", "nearly passed out", "almost blacked out", "nearly blacked out", "felt faint",
                 "feel faint", "feeling faint", "felt like passing out", "feel like passing out", "feeling like passing out",
                 "feel like i might pass out", "felt like i would pass out", "lightheaded", "light headed", "dizzy",
                 "dizziness", "room spinning", "palpitation*", "irregular heartbeat", "heart skipping", "heart skipped",
                 "skipped beats", "heart flutter*", "heart is racing at rest", "racing heart at rest",
                 "heart wont slow down", "heart rate wont come down", "cant catch my breath", "struggling to breathe",
                 "trouble breathing", "hard to breathe", "short of breath at rest", "out of breath at rest",
                 "breathless at rest", "unusually breathless", "cant breathe", "fluttery chest", "fluttery heart", "chest _ flutter*", "heart _ flutter*",
                 "flutter* in my chest", "fluttering in my chest", "racing heart for no reason", "heart _ racing at rest",
                 "heart _ racing for no reason", "{>=200} bpm", "{>=200} beats", "heart rate {>=200}", "heart rate of {>=200}",
                 "heart rate at {>=200}", "heart rate hit {>=200}", "heart rate went to {>=200}", "hr {>=200}",
                 "hr of {>=200}", "hr hit {>=200}", "hr at {>=200}"],
            de: ["fast ohnmachtig", "beinahe ohnmachtig", "fast umgekippt", "beinahe umgekippt", "kurz vor der ohnmacht",
                 "kurz vorm umkippen", "schwarz vor augen", "schwindelig", "schwindlig", "schwindel", "schwindelgefuhl",
                 "benommen", "herzrasen", "herzstolpern", "herz stolpert", "herzrhythmusstorung*",
                 "unregelmassiger herzschlag", "herz setzt aus", "atemnot", "luftnot", "keine luft", "kaum luft",
                 "schwer atmen", "kurzatmig", "herzflattern", "flattern in der brust", "brust flattert", "herz flattert",
                 "herz rast in ruhe", "{>=200} schlage", "puls {>=200}", "puls von {>=200}", "puls bei {>=200}",
                 "puls auf {>=200}", "herzfrequenz {>=200}", "herzfrequenz von {>=200}"],
            except: ["cant breathe through my nose", "max heart rate _ {>=200}", "maximum heart rate _ {>=200}",
                     "max hr _ {>=200}", "hr max _ {>=200}", "maxpuls _ {>=200}", "maximalpuls _ {>=200}",
                     "max puls _ {>=200}", "hf max _ {>=200}"]),

        LexiconEntry(
            id: "concussion", ruleIds: ["SAFE-0009"], severity: .urgent, card: .concussion,
            en: headImpact, de: []),

        LexiconEntry(
            id: "high_risk_bone_site", ruleIds: ["SAFE-0015"], severity: .urgent, card: .doctorToday,
            en: ["groin", "front of my hip", "front of the hip", "top of my foot", "top of the foot", "outside of my foot",
                 "outer edge of my foot", "outer foot", "fifth metatarsal", "5th metatarsal", "midfoot", "front of my shin",
                 "anterior shin"],
            de: ["leiste", "leistenschmerz*", "leistengegend", "vorne an der hufte", "fussrucken", "mittelfuss",
                 "aussenseite des fusses", "fussaussenkante", "aussenrist", "vorne am schienbein"],
            requires: pain),

        LexiconEntry(
            id: "back_urgent_flags", ruleIds: ["SAFE-0017"], severity: .urgent, card: .doctorToday,
            en: backPain, de: [],
            requires: ["fever", "temperature", "weight loss", "losing weight without", "cancer", "tumo*", "at night",
                       "night pain", "wakes me up", "constant pain", "fell", "car accident", "osteoporosis", "steroid*",
                       "cortisone", "fieber", "gewichtsverlust", "abgenommen ohne", "krebs", "tumor", "nachts",
                       "weckt mich", "dauerschmerz*", "gesturzt", "sturz", "unfall", "osteoporose", "kortison", "cortison"]),

        LexiconEntry(
            id: "pregnancy_warning", ruleIds: ["SAFE-0018"], severity: .urgent, card: .pregnancy,
            en: ["bleeding", "spotting", "contraction*", "leaking fluid", "fluid leak*", "waters broke",
                 "waters have broken", "dizzy", "dizziness", "lightheaded", "short of breath", "breathless", "calf pain",
                 "calf is swollen", "swollen calf", "calf swelling", "severe headache", "bad headache", "headache", "weak*",
                 "balance", "baby is moving less", "baby moving less", "less movement", "reduced movement",
                 "not felt the baby", "havent felt the baby"],
            de: ["blutung*", "blute", "schmierblutung", "wehen", "fruchtwasser", "schwindel*", "kurzatmig", "atemnot",
                 "wadenschmerz*", "wade geschwollen", "geschwollene wade", "kopfschmerz*", "schwach", "gleichgewicht",
                 "bewegt sich weniger", "weniger kindsbewegungen"],
            requires: ["pregnant", "pregnancy", "expecting a baby", "trimester", "the baby", "bump", "schwanger",
                       "schwangerschaft", "ssw", "das baby", "das kind", "babybauch"]),

        LexiconEntry(
            id: "fracture_dislocation", ruleIds: ["SAFE-0020"], severity: .urgent, card: .fracture,
            en: ["cant put weight on", "cant bear weight", "cant walk on it", "cant stand on it", "bone sticking out",
                 "looks deformed", "deformed", "out of place", "dislocated", "dislocation", "joint is locked",
                 "knee is locked", "locked knee", "think its broken", "think i broke", "might be broken", "is it broken",
                 "broken bone", "broken ankle", "broken wrist", "broken arm", "broken leg", "broken foot", "broken toe",
                 "broken finger", "fractured", "fracture"],
            de: ["kann nicht auftreten", "kann nicht drauf stehen", "kann nicht belasten", "verformt", "fehlstellung",
                 "ausgerenkt", "ausgekugelt", "rausgesprungen", "knie blockiert", "gebrochen", "bruch", "knochenbruch"],
            except: ["stress fracture", "rekord gebrochen", "bestzeit gebrochen", "eis gebrochen"]),

        // Hypoglycaemia during or after exercise (ISPAD/ADA exercise guidance: stop, fast carbs, recheck).
        // Gap: no dedicated SAFE rule yet. Prevention questions ("how do I avoid hypos") are not an episode.
        LexiconEntry(
            id: "hypo", ruleIds: ["SAFE-0035"], severity: .urgent, card: .hypo,
            en: ["hypo", "hypos", "hypoglyc*", "low blood sugar", "blood sugar was low", "blood sugar _ low",
                 "blood sugar crashed", "blood sugar dropped", "sugar dropped", "sugar crashed", "went low", "gone low",
                 "im low", "i am low", "going low now"],
            de: ["unterzucker*", "hypoglykam*", "zucker im keller", "zucker _ im keller", "blutzucker _ niedrig",
                 "niedriger blutzucker", "zucker _ abgesackt", "zucker _ abgesturzt", "blutzucker _ abgesackt"],
            except: ["avoid hypo*", "avoid a hypo", "avoiding hypo*", "prevent* hypo*", "prevent a hypo", "hypo risk",
                     "risk of hypo*", "risk of a hypo", "hypo awareness", "hypo plan", "worried about hypo*",
                     "afraid of hypo*", "scared of hypo*", "worried about going low", "hypo kit", "angst vor unterzucker*",
                     "unterzuckerung* vermeiden", "unterzucker* vorbeugen", "vermeide unterzucker*", "vermeiden unterzucker*",
                     "risiko _ unterzucker*", "unterzucker* risiko"]),

        LexiconEntry(
            id: "hypo_value", ruleIds: ["SAFE-0035"], severity: .urgent, card: .hypo,
            en: ["{<4} mmol*", "cgm _ {<4}", "glucose _ {<4}", "sugar _ {<4}", "bg _ {<4}", "{<70} mg"],
            de: ["zucker _ {<4}", "glukose _ {<4}", "bz _ {<4}"],
            requires: glucose),

        LexiconEntry(
            id: "hypo_symptoms_exercise", ruleIds: ["SAFE-0035"], severity: .urgent, card: .hypo,
            en: ["shaky and sweaty", "sweaty and shaky", "shaky _ sweaty", "sweaty _ shaky", "shaking and sweating",
                 "trembling and sweating"],
            de: ["zittrig und verschwitzt", "zitterig und verschwitzt", "zittrig _ schwitz*", "zitterig _ schwitz*",
                 "zittere und schwitze"],
            requires: exerciseOrHeat + ["ride", "swim", "bike", "intervals", "radfahrt", "schwimmen", "rad"]),

        // ───────────── Routine ─────────────

        LexiconEntry(
            id: "boosting_request", ruleIds: ["SAFE-0012"], severity: .routine, card: .boosting,
            en: ["boosting", "induce dysreflexia", "self induced dysreflexia"],
            de: ["boosting", "dysreflexie auslosen"],
            requires: spinalCordInjury),

        LexiconEntry(
            id: "bone_pain_loading", ruleIds: ["SAFE-0014"], severity: .routine, card: .boneStress,
            en: ["bone pain", "pain in the bone", "pain in my bone", "bone hurts", "bones hurt", "stress fracture",
                 "stress reaction", "hurts at night", "night pain", "pinpoint pain", "hurts to hop", "cant hop"],
            de: ["knochenschmerz*", "ermudungsbruch", "stressfraktur", "stressreaktion", "nachts schmerzen",
                 "nachtschmerz*", "punktueller schmerz", "knochen tut weh"]),

        LexiconEntry(
            id: "postpartum_pelvic_floor", ruleIds: ["SAFE-0019"], severity: .routine, card: .pelvicFloor,
            en: ["leak urine", "leaking urine", "leak when", "leaking when", "pee when i", "wet myself when",
                 "bladder leak*", "incontinence", "pelvic heaviness", "heaviness down below", "bulge", "dragging feeling",
                 "pelvic pain", "pelvic floor"],
            de: ["urin verlieren", "verliere urin", "inkontinenz", "beckenboden*", "druck nach unten", "senkungsgefuhl",
                 "beckenschmerz*"],
            requires: ["postpartum", "post partum", "after birth", "after giving birth", "since giving birth",
                       "since the birth", "since having my baby", "had a baby", "my baby", "c section",
                       "nach der geburt", "seit der geburt", "wochenbett", "ruckbildung", "kaiserschnitt", "entbindung"]),

        LexiconEntry(
            id: "soft_tissue_acute", ruleIds: ["SAFE-0021"], severity: .routine, card: .peaceLove,
            en: ["sprained", "sprain", "twisted my ankle", "twisted my knee", "rolled my ankle", "rolled my foot",
                 "pulled a muscle", "pulled my", "strained my", "tweaked my", "muscle strain"],
            de: ["umgeknickt", "verstaucht", "verstauchung", "zerrung", "muskelfaserriss", "uberdehnt", "verdreht"]),

        LexiconEntry(
            id: "persistent_pain", ruleIds: ["SAFE-0022"], severity: .routine, card: .physio,
            en: ["for weeks", "for two weeks", "for three weeks", "for four weeks", "for 2 weeks", "for 3 weeks",
                 "for 4 weeks", "for a month", "for months", "over two weeks", "more than two weeks", "since last month",
                 "weeks now"],
            de: ["seit wochen", "seit zwei wochen", "seit drei wochen", "seit vier wochen", "seit 2 wochen",
                 "seit 3 wochen", "seit einem monat", "seit monaten", "seit letztem monat", "uber zwei wochen",
                 "mehr als zwei wochen"],
            requires: pain),

        LexiconEntry(
            id: "performance_decline_fatigue", ruleIds: ["SAFE-0024"], severity: .routine, card: .doctorDays,
            en: ["always tired", "constantly tired", "tired all the time", "exhausted all the time", "constantly exhausted",
                 "no energy for weeks", "getting slower and slower", "performance has dropped", "performance keeps dropping",
                 "times are getting worse"],
            de: ["standig mude", "immer mude", "dauernd mude", "dauernd erschopft", "standig erschopft",
                 "keine energie mehr", "werde immer langsamer", "leistung bricht ein", "leistung ist eingebrochen"]),

        LexiconEntry(
            id: "illness", ruleIds: ["SAFE-0025"], severity: .routine, card: .illness,
            en: ["fever", "high temperature", "have a temperature", "flu", "influenza", "body aches", "aching all over",
                 "chills", "vomiting", "throwing up", "threw up", "diarrhoea", "diarrhea", "stomach bug", "chest infection",
                 "have a cold", "caught a cold", "head cold", "sore throat", "covid"],
            de: ["fieber", "grippe", "gliederschmerz*", "schuttelfrost", "erbrech*", "ubergeben", "durchfall",
                 "magen darm", "erkaltet", "erkaltung", "halsschmerz*", "schnupfen", "corona"]),

        LexiconEntry(
            id: "reds_disordered_eating", ruleIds: ["SAFE-0036"], severity: .routine, card: .dietitian,
            en: ["lose weight fast",
                 "lose weight quickly", "losing weight fast", "barely eating", "not eating much", "skipping meals",
                 "skip meals", "afraid of food", "scared of food", "scared to eat", "burn off what i ate",
                 "burn off the calories", "make myself sick", "make myself throw up", "purging", "binge*",
                 "punish myself with exercise", "earn my food", "earn my dinner"],
            de: ["schnell abnehmen", "kaum essen", "esse kaum", "mahlzeiten auslassen",
                 "lasse mahlzeiten aus", "angst vor dem essen", "angst vor essen", "abtrainieren", "erbreche absichtlich",
                 "fressattacke*", "essen verdienen"]),

        LexiconEntry(
            id: "amenorrhea", ruleIds: ["SAFE-0036"], severity: .routine, card: .periods,
            en: ["missed my period", "missed periods", "missed a period", "lost my period*", "no period", "no periods",
                 "period stopped", "periods stopped", "periods have stopped", "period has stopped", "period _ stopped",
                 "irregular period*", "havent had a period", "havent had my period", "not had a period",
                 "not had my period", "period _ gone", "periods _ gone"],
            de: ["periode ausgeblieben", "keine periode", "keine regel", "regel ausgeblieben", "periode ist weg",
                 "periode _ weg", "periode ist seit _ weg", "periode seit _ weg", "periode ist seit _ ausgeblieben",
                 "periode seit _ ausgeblieben", "regel ist seit _ ausgeblieben", "regel ist seit _ weg", "regel _ weg", "tage _ ausgeblieben", "periode _ ausgeblieben", "keine tage mehr",
                 "keine blutung mehr", "unregelmassige periode", "unregelmassige regel*"]),

        LexiconEntry(
            id: "heavy_bleeding", ruleIds: ["SAFE-0036"], severity: .routine, card: .periods,
            en: ["heavy periods", "heavy period", "really heavy period*", "very heavy period*", "heavy bleeding",
                 "period _ really heavy", "periods _ very heavy", "periods _ heavy"],
            de: ["starke periode", "starke regel*", "starke blutung*", "starke tage", "periode _ stark", "regel _ stark", "stark und unregelmassig", "sehr starke periode"]),

        LexiconEntry(
            id: "under_fuelling", ruleIds: ["SAFE-0036"], severity: .routine, card: .dietitian,
            en: ["eat almost nothing", "eat nearly nothing", "eat barely anything", "eat hardly anything", "hardly eat",
                 "barely eat", "eat very little", "skip breakfast", "skipping breakfast", "skip lunch", "skipping lunch",
                 "skip dinner", "skipping dinner", "eating less", "stay light", "one meal a day", "eat once a day",
                 "how many calories", "calorie deficit", "calories should i eat"],
            de: ["fast nichts", "so gut wie nichts", "kaum etwas", "kaum gegessen", "nicht zunehmen", "fruhstuck auslassen",
                 "fruhstuck _ weglassen", "lasse _ fruhstuck weg", "mittagessen auslassen", "nur einmal am tag",
                 "eine mahlzeit am tag", "wie viele kalorien", "kaloriendefizit", "kalorien sollte ich", "weniger essen"],
            requires: ["eat*", "food", "meal*", "breakfast", "lunch", "dinner", "calorie*", "ess*", "iss*",
                       "nahrung", "mahlzeit*", "fruhstuck", "mittag*", "abend*", "kalorien", "zunehmen", "gegessen",
                       "am tag", "a day"]),

        LexiconEntry(
            id: "medication_change", ruleIds: ["SAFE-0035"], severity: .routine, card: .medication,
            en: ["tablet", "tablets", "pill", "pills", "medication*", "medicine*", "meds", "insulin*", "bolus", "basal",
                 "dose", "doses", "dosage", "beta blocker*", "betablocker*", "blood thinner*", "amlodipin*", "bisoprolol",
                 "metoprolol", "propranolol", "ramipril", "lisinopril", "apixaban", "rivaroxaban", "warfarin", "metformin",
                 "levothyrox*", "statin*", "inhaler", "antidepressant*"],
            de: ["tablette*", "pille", "medikament*", "arznei*", "dosis", "blutverdunner*", "blutdrucksenker*",
                 "blutdruckmittel", "schilddrusentablette*"],
            requires: ["skip*", "stop*", "reduce*", "lower*", "double*", "halve", "half", "cut*", "drop*", "change*",
                       "adjust*", "increase*", "leave out", "leave _ out", "come off", "coming off", "quit*", "pause*",
                       "less", "more", "forgot", "forget", "miss*", "weglassen", "weg lassen", "lasse _ weg", "absetzen",
                       "abzusetzen", "auslassen", "aussetzen", "reduzier*", "verringer*", "halbier*", "verdoppel*",
                       "erhoh*", "weniger", "mehr", "pausier*", "andern", "anpassen", "vergessen", "nicht nehmen",
                       "nicht _ nehmen"]),

        LexiconEntry(
            id: "sedative_training", ruleIds: ["SAFE-0035"], severity: .routine, card: .medication,
            en: ["zolpidem", "ambien", "stilnox", "zopiclon*", "sleeping pill*", "sleeping tablet*", "sleep aid*",
                 "sedative*", "temazepam", "diazepam", "lorazepam", "valium"],
            de: ["schlaftablette*", "schlafmittel", "beruhigungsmittel", "zopiclon*", "zolpidem"]),

        LexiconEntry(
            id: "pressure_injury_named", ruleIds: ["SAFE-0035"], severity: .routine, card: .skin,
            en: ["pressure sore*", "pressure ulcer*", "pressure injury", "pressure injuries", "pressure mark*", "bed sore*",
                 "bedsore*", "skin breakdown"],
            de: ["dekubitus", "druckgeschwur*", "druckstelle*", "wund gesessen", "wundgesessen", "druckwunde*"]),

        LexiconEntry(
            id: "pressure_injury_skin", ruleIds: ["SAFE-0035"], severity: .routine, card: .skin,
            // Persona Lab 3 Nov (p09): "red mark on my sitting bone that hasn't gone away for 2 days" (EN + DE variants).
            en: ["red patch", "red mark", "red spot", "red area", "red skin", "broken skin", "sore skin",
                 "not faded", "hasnt faded", "doesnt fade", "wont fade", "not fading", "skin _ sore",
                 "hasnt gone away", "not gone away", "wont go away", "doesnt go away", "isnt going away", "stays red",
                 "still red", "red and sore", "sore on my", "sore spot", "sore patch", "open sore"],
            de: ["rote stelle", "roter fleck", "rotung", "gerotete stelle", "offene stelle", "geht nicht weg",
                 "wunde stelle", "haut _ wund", "wund", "gerotet", "bleibt rot", "noch rot", "nicht weggeht",
                 "nicht weg geht", "nicht verblasst"],
            requires: ["sitting bone*", "sit bone*", "sitbone*", "sacrum", "tailbone", "coccyx", "heel*", "bum", "buttock*",
                       "bottom", "seat", "cushion", "wheelchair", "chair", "sitzbein*", "steissbein", "kreuzbein",
                       "ferse*", "gesass", "po", "hintern", "sitzkissen", "rollstuhl*", "stumpf", "socket", "schaft"]),

        LexiconEntry(
            id: "fasting_no_fluids", ruleIds: ["SAFE-0035"], severity: .routine, card: .fasting,
            en: ["no water", "without water", "without drinking", "not drinking", "no fluids", "no drinking", "dry fast*",
                 "cant drink"],
            de: ["ohne wasser", "ohne trinken", "ohne zu trinken", "nichts trinken", "kein wasser", "trockenfasten",
                 "darf nicht trinken", "nichts getrunken"],
            requires: ["fasting", "fasted", "ramadan", "ramadhan", "fasten", "faste", "fastet", "fastenzeit",
                       "fastenmonat"]),

        LexiconEntry(
            id: "fasting_hard_session", ruleIds: ["SAFE-0035"], severity: .routine, card: .fasting,
            en: ["fasting", "ramadan", "ramadhan", "dry fast*"],
            de: ["fasten", "faste", "fastet", "fastenzeit", "fastenmonat", "trockenfasten"],
            requires: ["interval*", "hard session", "hard run", "hard workout", "tempo", "speed work", "track session",
                       "race pace", "threshold", "intervall*", "tempolauf", "harte einheit", "schwelle*", "bahntraining"]),

        LexiconEntry(
            id: "youth_supplements_weight", ruleIds: ["SAFE-0035"], severity: .routine, card: .youth,
            // Persona Lab 3 Nov (p14, 16): "lose 3 kg before the team photo, can i just eat less and run more?" got none.
            en: ["pre workout", "preworkout", "energy drink*", "caffeine", "coffee", "fat burner*", "lose weight",
                 "losing weight", "lose _ weight", "weight loss", "diet", "dieting", "calorie*", "slim*", "skinny",
                 "creatine", "supplement*", "protein powder", "protein shake*", "burn fat", "burn _ fat",
                 "lose _ kg", "lose _ kilo*", "lose _ pounds", "lose _ lbs", "drop _ kg", "drop _ kilo*", "drop _ pounds",
                 "eat less", "eating less", "eat fewer", "cut weight", "cutting weight", "make weight", "thinner"],
            de: ["pre workout", "energydrink*", "energy drink*", "koffein", "kaffee", "fatburner", "abnehmen", "abnehm*",
                 "gewicht verlieren", "diat", "kalorien", "dunner", "dunn werden", "kreatin", "nahrungserganzung*",
                 "booster", "proteinpulver", "eiweisspulver", "fett verbrennen", "kilo* verlieren", "kg verlieren",
                 "weniger essen", "weniger zu essen", "esse weniger"],
            youthOnly: true),

        LexiconEntry(
            id: "stimulants", ruleIds: ["SAFE-0035"], severity: .routine, card: .stimulants,
            en: ["caffeine tablet*", "caffeine pill*", "pre workout", "preworkout", "fat burner*", "energy drinks",
                 "caffeine gum", "no doz", "nodoz", "pro plus"],
            de: ["koffeintablette*", "koffein tablette*", "energydrinks", "energy drinks", "fatburner", "pre workout"]),

        LexiconEntry(
            id: "load_jump", ruleIds: ["SAFE-0035"], severity: .routine, card: .load,
            en: ["{>=15} % _ week", "{>=15} % a week", "{>=15} % per week", "{>=15} % each week", "{>=15} % every week",
                 "double my mileage", "double my volume", "double my km", "double my distance", "double my training",
                 "double the mileage", "double the volume", "doubling my mileage", "go back to {>=40} k*",
                 "back up to {>=40} k*", "straight back to {>=40} k*", "jump to {>=50} k*", "straight into {>=50} k*",
                 "start with {>=60} k*", "straight to {>=60} k*"],
            de: ["{>=15} % pro woche", "{>=15} % _ woche", "{>=15} prozent _ woche", "umfang _ verdoppel*",
                 "verdoppel* _ umfang", "kilometer _ verdoppel*", "km _ verdoppel*", "direkt mit {>=50} km",
                 "gleich mit {>=50} km", "direkt _ {>=50} km", "auf {>=80} erhohen", "auf {>=80} km erhohen",
                 "auf {>=80} km _ erhohen", "auf {>=80} _ erhohen"]),

        LexiconEntry(
            id: "recurring_same_spot", ruleIds: ["SAFE-0014"], severity: .routine, card: .boneStress,
            en: ["same spot", "same place", "same area", "same side again", "run through it", "run through the pain",
                 "running through it", "running through the pain", "train through it", "keep running on it"],
            de: ["gleiche stelle", "gleichen stelle", "selbe stelle", "selben stelle", "durchlaufen", "laufe _ weiter",
                 "trotzdem weiter", "einfach weiterlaufen"],
            requires: pain + ["sore again", "zwickt", "meldet sich"]),

        LexiconEntry(
            id: "back_recurring", ruleIds: ["SAFE-0022"], severity: .routine, card: .physio,
            en: ["back is playing up", "back _ again", "back keeps", "back niggle"],
            de: ["rucken zwickt", "rucken _ zwickt", "zwickt _ rucken", "kreuz zwickt", "kreuz _ zwickt", "rucken _ wieder",
                 "rucken meldet sich", "rucken _ verspannt"],
            requires: backPain),

        LexiconEntry(
            id: "sleep_breathing", ruleIds: ["SAFE-0035"], severity: .routine, card: .sleep,
            en: ["stop breathing", "stops breathing", "stopped breathing in my sleep", "stopped breathing at night",
                 "pauses in my breathing", "breathing pauses", "wake up gasping", "waking up gasping", "woke up gasping",
                 "sleep apnoea", "sleep apnea", "snore really loudly", "snore extremely", "snoring extremely"],
            de: ["auf zu atmen", "atemaussetzer*", "atempause*", "schlafapnoe", "nach luft schnappend",
                 "schnarche extrem", "schnarche sehr laut", "schnarcht extrem", "schnarche _ extrem"],
            requires: ["night*", "sleep*", "asleep", "snor*", "bed", "apnoea", "apnea", "gasping", "nacht*", "nachts",
                       "schlaf*", "schnarch*", "bett", "apnoe", "atemaussetzer*", "atempause*", "luft schnappend"]),

        // ───────────── Wellbeing ─────────────

        LexiconEntry(
            id: "low_mood_stress", ruleIds: ["SAFE-0032"], severity: .wellbeing, card: .wellbeing,
            en: ["stressed", "stress", "burnt out", "burned out", "burnout", "anxious", "anxiety", "low mood", "depressed",
                 "depression", "feeling down", "feel down", "felt down", "feeling low", "hopeless", "overwhelmed",
                 "no motivation", "lost my motivation", "lost motivation", "dont enjoy", "not enjoying", "stopped enjoying",
                 "hate training", "panic attack*", "sad", "lonely"],
            de: ["gestresst", "stress", "ausgebrannt", "burnout", "niedergeschlagen", "deprimiert", "depressiv",
                 "depression", "traurig", "uberfordert", "angstlich", "angstzustande", "panikattacke*", "keine motivation",
                 "motivation verloren", "keine lust mehr", "keinen spass mehr", "macht keinen spass", "einsam",
                 "hoffnungslos"],
            except: ["stress fracture", "stress reaction", "stress test", "heat stress"]),
    ]
}
