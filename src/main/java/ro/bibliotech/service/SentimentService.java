package ro.bibliotech.service;

import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.*;

/**
 * Analiza de sentiment minimala pentru recenzii in romana (si cateva cuvinte englezesti), bazata pe lexicon:
 * - textul se normalizeaza (litere mici, fara diacritice) si se imparte in cuvinte;
 * - fiecare cuvant din lexicon are un scor (+1 pozitiv, -1 negativ);
 * - „nu / fara / deloc” inverseaza urmatoarele 3 cuvinte, „foarte / extrem” amplifica, „cam / putin” atenueaza;
 * - scorul textului = tanh(suma / 2), deci ramane intre -1 si 1.
 * Nu este un model de invatare automata: este transparent si explicabil, potrivit pentru un proiect de facultate.
 */
@Service
public class SentimentService {

    public record Result(double score, boolean hasSignal) {
    }

    /** Aspectele pe care le recunoastem intr-o recenzie. */
    public enum Topic { CHARACTERS, ENDING, PLOT, STYLE, PACE }

    /** Ce a spus un comentariu: aspecte lăudate / criticate + semnale speciale. */
    public record Findings(Set<Topic> positive, Set<Topic> negative, boolean bored, boolean annoyedByCharacters,
                           boolean gripped) {
    }

    private static final Set<String> POS_EXACT = Set.of("bun", "buna", "bune", "buni", "super", "wow", "top", "bine", "util",
            "utila", "great", "good", "love", "amazing", "perfect", "frumos", "frumoasa", "frumoase");
    private static final String[] POS_PREFIX = {"minun", "excel", "fantas", "genial", "perfec", "fascin", "captiv",
            "emotion", "savuros", "delicios", "uimit", "extraordin", "incant", "adorabil", "recomand", "placut",
            "placer", "apreciat", "inteligent", "original", "antrenant", "atasant", "profund", "reusit", "valoros",
            "iubit", "adorat", "devorat", "magnific", "superb", "impresion", "fermecat", "relaxant", "amuzant", "haios"};

    private static final Set<String> NEG_EXACT = Set.of("lent", "lenta", "lente", "fad", "fada", "fade", "rau", "rea", "prost",
            "proasta", "slab", "slaba", "slabe", "urat", "urata", "boring", "bad", "awful", "naspa", "trist");
    private static final String[] NEG_PREFIX = {"plictis", "groaznic", "dezam", "enerv", "irit", "dezastr", "nereusit",
            "mediocr", "obosit", "banal", "previzibil", "confuz", "haotic", "inutil", "monoton", "suparat", "detest",
            "oribil", "cumplit", "dezgust", "intins", "repetitiv", "neinteresant", "incoerent", "exagerat", "antipat",
            "neplacut", "greoi", "ratat", "nesuferit", "insuportabil"};

    private static final Set<String> NEGATIONS = Set.of("nu", "nici", "fara", "deloc", "niciodata", "n");
    private static final Set<String> BOOSTERS = Set.of("foarte", "extrem", "incredibil", "absolut", "total", "mega");
    private static final Set<String> DAMPENERS = Set.of("cam", "putin", "oarecum", "relativ");

    private static final Map<Topic, String[]> TOPIC_WORDS = Map.of(
            Topic.CHARACTERS, new String[]{"personaj", "erou", "eroin", "protagonist", "antagonist"},
            Topic.ENDING, new String[]{"final", "sfarsit", "deznodamant", "epilog"},
            Topic.PLOT, new String[]{"actiune", "poveste", "intriga", "subiect", "naratiune"},
            Topic.STYLE, new String[]{"stil", "scris", "limbaj", "scriitur", "traducer"},
            Topic.PACE, new String[]{"ritm", "inceput", "desfasur"});

    private static final String[] BORED = {"plictis", "monoton", "adormit", "se tarase", "greoi", "intins", "obosit"};
    private static final String[] ANNOYED = {"enerv", "irit", "antipat", "nesuferit", "insuportabil", "exasper"};
    private static final String[] GRIPPED = {"captiv", "nu m-am putut opri", "nu am putut sa o las", "devorat", "o singura suflare",
            "intr-o zi", "te tine lipit", "te tine cu sufletul"};

    // ------------------------------------------------------------------ scor

    public Result score(String text) {
        if (text == null || text.isBlank()) {
            return new Result(0, false);
        }
        String norm = normalize(text);
        double sum = 0;
        boolean signal = false;
        // expresii fixe
        if (norm.contains("nu merita")) {
            sum -= 2;
            signal = true;
        } else if (norm.contains("merita citit") || norm.contains("merita")) {
            sum += 1.5;
            signal = true;
        }
        for (String phrase : new String[]{"nu m-am putut opri", "nu am putut sa o las", "o recomand"}) {
            if (norm.contains(phrase)) {
                sum += 2;
                signal = true;
            }
        }
        for (String sentence : norm.split("[.!?;\n]+")) {
            List<String> tokens = tokens(sentence);
            int negationLeft = 0;
            double multiplier = 1;
            for (String t : tokens) {
                if (NEGATIONS.contains(t)) {
                    negationLeft = 3;
                    continue;
                }
                if (BOOSTERS.contains(t)) {
                    multiplier = 1.5;
                    continue;
                }
                if (DAMPENERS.contains(t)) {
                    multiplier = 0.6;
                    continue;
                }
                int polarity = polarity(t);
                if (polarity != 0) {
                    signal = true;
                    double value = polarity * multiplier;
                    if (negationLeft > 0) {
                        // „nu mi-a placut” = negativ; „nu e rau” = pozitiv, dar mai slab
                        value = polarity > 0 ? -value : Math.abs(value) * 0.5;
                        negationLeft = 0;
                    }
                    sum += value;
                    multiplier = 1;
                } else if (negationLeft > 0) {
                    negationLeft--;
                }
            }
        }
        return new Result(Math.tanh(sum / 2.0), signal);
    }

    /** Scor combinat: nota conteaza mai mult (60%), textul completeaza (40%). Rezultat intre -1 si 1. */
    public double combined(int rating, String comment) {
        double ratingScore = (rating - 3) / 2.0;
        Result r = score(comment);
        return r.hasSignal() ? 0.6 * ratingScore + 0.4 * r.score() : ratingScore;
    }

    public String label(double combined) {
        if (combined >= 0.2) {
            return "POSITIVE";
        }
        if (combined <= -0.2) {
            return "NEGATIVE";
        }
        return "NEUTRAL";
    }

    // ------------------------------------------------------------------ aspecte

    /** Ce aspecte (personaje, final, intriga, stil, ritm) sunt laudate sau criticate in comentariu, propozitie cu propozitie. */
    public Findings findings(String text) {
        EnumSet<Topic> pos = EnumSet.noneOf(Topic.class);
        EnumSet<Topic> neg = EnumSet.noneOf(Topic.class);
        if (text == null || text.isBlank()) {
            return new Findings(pos, neg, false, false, false);
        }
        String norm = normalize(text);
        boolean bored = false;
        boolean annoyed = false;
        boolean gripped = false;
        for (String sentence : norm.split("[.!?;\n]+")) {
            double s = score(sentence).score();
            boolean negated = containsNegationBefore(sentence);
            for (var e : TOPIC_WORDS.entrySet()) {
                for (String w : e.getValue()) {
                    if (sentence.contains(w)) {
                        if (s <= -0.25) {
                            neg.add(e.getKey());
                        } else if (s >= 0.25) {
                            pos.add(e.getKey());
                        }
                        break;
                    }
                }
            }
            if (!negated && s < 0 && containsAny(sentence, BORED)) {
                bored = true;
            }
            if (!negated && s < 0 && containsAny(sentence, ANNOYED)) {
                annoyed = true;
            }
            if (s > 0 && containsAny(sentence, GRIPPED)) {
                gripped = true;
            }
        }
        if (annoyed) {
            neg.add(Topic.CHARACTERS);
        }
        return new Findings(pos, neg, bored, annoyed, gripped);
    }

    // ------------------------------------------------------------------ utilitare

    private static boolean containsAny(String s, String[] needles) {
        for (String n : needles) {
            if (s.contains(n)) {
                return true;
            }
        }
        return false;
    }

    private static boolean containsNegationBefore(String sentence) {
        // „nu e plictisitoare” nu inseamna ca e plictisitoare
        return sentence.matches(".*\\b(nu|fara|deloc)\\b.{0,12}(plictis|monoton|enerv|irit|greoi|intins).*");
    }

    private static int polarity(String t) {
        if (POS_EXACT.contains(t)) {
            return 1;
        }
        if (NEG_EXACT.contains(t)) {
            return -1;
        }
        for (String p : POS_PREFIX) {
            if (t.startsWith(p)) {
                return 1;
            }
        }
        for (String p : NEG_PREFIX) {
            if (t.startsWith(p)) {
                return -1;
            }
        }
        return 0;
    }

    private static List<String> tokens(String s) {
        List<String> out = new ArrayList<>();
        for (String t : s.split("[^a-z]+")) {
            if (!t.isEmpty()) {
                out.add(t);
            }
        }
        return out;
    }

    static String normalize(String s) {
        String lower = s.toLowerCase(Locale.ROOT);
        return Normalizer.normalize(lower, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
    }
}
