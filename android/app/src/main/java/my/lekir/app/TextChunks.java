package my.lekir.app;

import java.util.ArrayList;
import java.util.List;

final class TextChunks {
    private TextChunks() {}
    /** potong ikut ayat supaya suara mula cepat dan boleh dihentikan di tengah. */
    static List<String> split(String text) {
        List<String> out = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (String s : text.split("(?<=[.!?;:\\n])\\s+")) {
            if (cur.length() > 0 && cur.length() + s.length() > 180) { out.add(cur.toString()); cur.setLength(0); }
            if (cur.length() > 0) cur.append(' ');
            cur.append(s);
            if (cur.length() > 60) { out.add(cur.toString()); cur.setLength(0); }
        }
        if (cur.length() > 0) out.add(cur.toString());
        return out;
    }

}
