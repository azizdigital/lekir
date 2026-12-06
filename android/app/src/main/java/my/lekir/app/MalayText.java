package my.lekir.app;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Sediakan teks Bahasa Melayu untuk suara offline (model MMS hanya kenal huruf): nombor, masa, wang dan simbol jadi perkataan. */
final class MalayText {
    private MalayText() {}
    private static final String[] D = {"kosong", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "lapan", "sembilan"};

    static String words(long n) {
        if (n < 0) return "negatif " + words(-n);
        if (n < 10) return D[(int) n];
        if (n == 10) return "sepuluh";
        if (n == 11) return "sebelas";
        if (n < 20) return D[(int) (n - 10)] + " belas";
        if (n < 100) return D[(int) (n / 10)] + " puluh" + (n % 10 > 0 ? " " + D[(int) (n % 10)] : "");
        if (n < 1000) return (n / 100 == 1 ? "seratus" : D[(int) (n / 100)] + " ratus") + (n % 100 > 0 ? " " + words(n % 100) : "");
        if (n < 1_000_000) return (n / 1000 == 1 ? "seribu" : words(n / 1000) + " ribu") + (n % 1000 > 0 ? " " + words(n % 1000) : "");
        if (n < 1_000_000_000L) return (n / 1_000_000 == 1 ? "sejuta" : words(n / 1_000_000) + " juta") + (n % 1_000_000 > 0 ? " " + words(n % 1_000_000) : "");
        return words(n / 1_000_000_000L) + " bilion" + (n % 1_000_000_000L > 0 ? " " + words(n % 1_000_000_000L) : "");
    }

    private static String digits(String s) { StringBuilder b = new StringBuilder(); for (char c : s.toCharArray()) if (Character.isDigit(c)) b.append(D[c - '0']).append(' '); return b.toString().trim(); }

    private static String num(String s) {
        s = s.replace(",", "");
        if (s.length() > 12) return digits(s);
        int dot = s.indexOf('.');
        if (dot < 0) return words(Long.parseLong(s));
        return words(Long.parseLong(s.substring(0, dot).isEmpty() ? "0" : s.substring(0, dot))) + " perpuluhan " + digits(s.substring(dot + 1));
    }

    private static String replace(String t, Pattern p, java.util.function.Function<Matcher, String> f) {
        Matcher m = p.matcher(t); StringBuffer sb = new StringBuffer();
        while (m.find()) m.appendReplacement(sb, Matcher.quoteReplacement(" " + f.apply(m) + " "));
        m.appendTail(sb); return sb.toString();
    }

    /* masa: "10:30" (titik bertindih) sentiasa masa; "10.30" hanya bila didahului pukul/jam atau diikuti pagi/petang/malam/am/pm (jika tidak, perpuluhan) */
    private static final Pattern TIME = Pattern.compile("\\b(\\d{1,2}):(\\d{2})\\b|(?<=\\b(?:pukul|jam)\\s{1,2})(\\d{1,2})\\.(\\d{2})\\b|\\b(\\d{1,2})\\.(\\d{2})(?=\\s*(?:pagi|tengah|petang|malam|am|pm|a\\.m|p\\.m)\\b)", Pattern.CASE_INSENSITIVE);
    private static final Pattern VERSION = Pattern.compile("\\b\\d+(?:\\.\\d+){2,}\\b");
    private static final Pattern MONEY = Pattern.compile("\\bRM\\s?(\\d[\\d,]*(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PCT = Pattern.compile("(\\d[\\d,]*(?:\\.\\d+)?)\\s?%");
    private static final Pattern DEG = Pattern.compile("(\\d[\\d,]*(?:\\.\\d+)?)\\s?°\\s?C?");
    private static final Pattern ORD = Pattern.compile("\\bke-?(\\d+)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUM = Pattern.compile("\\d[\\d,]*(?:\\.\\d+)?");

    /** allowed = aksara dalam tokens.txt model (null = huruf a-z sahaja). */
    static String prepare(String text, Set<Character> allowed) {
        String t = text == null ? "" : text;
        t = replace(t, MONEY, m -> {
            String v = m.group(1).replace(",", ""); int dot = v.indexOf('.');
            if (dot < 0) return words(Long.parseLong(v)) + " ringgit";
            String c = (v.substring(dot + 1) + "00").substring(0, 2); long sen = Long.parseLong(c);
            return words(Long.parseLong(v.substring(0, dot).isEmpty() ? "0" : v.substring(0, dot))) + " ringgit" + (sen > 0 ? " " + words(sen) + " sen" : "");
        });
        t = replace(t, PCT, m -> num(m.group(1)) + " peratus");   // sebelum masa: "3.75%" bukan pukul 3:75
        t = replace(t, DEG, m -> num(m.group(1)) + " darjah");
        t = replace(t, VERSION, m -> String.join(" titik ", java.util.Arrays.stream(m.group().split("\\.")).map(x -> words(Long.parseLong(x))).toArray(String[]::new)));
        t = replace(t, TIME, m -> { String hs = m.group(1) != null ? m.group(1) : m.group(3) != null ? m.group(3) : m.group(5), ms = m.group(2) != null ? m.group(2) : m.group(4) != null ? m.group(4) : m.group(6);
            int h = Integer.parseInt(hs), mi = Integer.parseInt(ms); return words(h) + (mi == 0 ? "" : mi == 30 ? " setengah" : mi < 10 ? " kosong " + D[mi] : " " + words(mi)); });
        t = replace(t, ORD, m -> "ke" + words(Long.parseLong(m.group(1))));
        t = replace(t, NUM, m -> num(m.group()));
        t = t.replace("&", " dan ").replace("+", " tambah ").replace("=", " sama dengan ").replace("@", " di ");
        t = t.toLowerCase(Locale.ROOT).replace('’', '\'').replace('–', ',').replace('—', ',');
        StringBuilder b = new StringBuilder(t.length());
        for (char c : t.toCharArray()) {
            boolean ok = allowed != null ? allowed.contains(c) : (c >= 'a' && c <= 'z');
            if (ok) b.append(c);
            else if (c == '!' || c == '?' || c == ';' || c == ':') b.append(allowed != null && allowed.contains('.') ? '.' : ' ');
            else b.append(' ');
        }
        return b.toString().replaceAll("\\s+", " ").replaceAll("\\s+([.,])", "$1").trim();
    }
}
