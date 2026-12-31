package local.elflix.android;

import android.webkit.JavascriptInterface;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Die Krypto-Grundrechenarten fuer den Kern - aus Java, weil sie synchron sein
 * muessen.
 *
 * <p>{@code geraete-schluessel.js} ruft {@code crypto.hkdfSync},
 * {@code createHmac} und {@code createCipheriv} und arbeitet mit dem Ergebnis
 * in derselben Zeile weiter. Die WebCrypto-API des WebViews kann alles davon,
 * aber ausschliesslich mit Versprechen - ein Ersatz darueber muesste das Modul
 * umschreiben, und dann stuende die Regel wieder zweimal da.
 *
 * <p>Ein Aufruf ueber {@link JavascriptInterface} kehrt dagegen sofort mit
 * seinem Wert zurueck. Deshalb liegt hier, was Node sonst mitbringt - und nur
 * das: Zufall, HKDF, HMAC, SHA-256 und AES-256-GCM. Keine Entscheidung, keine
 * Ablage, kein Schluessel im Speicher, der nicht gerade gebraucht wird.
 *
 * <p>Alles geht als Hex hinein und heraus. Das ist ein paar Zeichen teurer als
 * Base64, aber es gibt keine zwei Schreibweisen davon - bei Base64 waeren
 * Polsterung und URL-Form zwei Gelegenheiten, aneinander vorbeizurechnen.
 *
 * <p>Dass hier dasselbe herauskommt wie bei Node, ist nicht behauptet, sondern
 * geprueft: {@code tools/kryptoprobe} faehrt die Vektoren, die Node erzeugt
 * hat, gegen genau diese Methoden.
 */
public final class Krypto {
    private static final SecureRandom ZUFALL = new SecureRandom();
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    /** Zufall, wie {@code crypto.randomBytes}. */
    @JavascriptInterface
    public String zufall(int anzahl) {
        if (anzahl <= 0 || anzahl > 1024) return "";
        byte[] bytes = new byte[anzahl];
        ZUFALL.nextBytes(bytes);
        return hex(bytes);
    }

    /**
     * HKDF nach RFC 5869 mit SHA-256 - dasselbe, was {@code crypto.hkdfSync}
     * rechnet.
     *
     * <p>Steht nicht in der Standardbibliothek, ist aber ueber HMAC in wenigen
     * Zeilen zu haben: erst aus Salz und Ausgangsmaterial einen
     * Zwischenschluessel gewinnen (extract), dann daraus so viele Bloecke
     * ziehen, wie gebraucht werden (expand).
     */
    @JavascriptInterface
    public String hkdf(String ikmHex, String salzHex, String infoHex, int laenge) {
        try {
            if (laenge <= 0 || laenge > 255 * 32) return "";
            byte[] zwischen = hmacRoh(bytes(salzHex), bytes(ikmHex));
            byte[] info = bytes(infoHex);
            byte[] aus = new byte[laenge];
            byte[] block = new byte[0];
            int geschrieben = 0;
            for (int zaehler = 1; geschrieben < laenge; zaehler += 1) {
                byte[] eingabe = new byte[block.length + info.length + 1];
                System.arraycopy(block, 0, eingabe, 0, block.length);
                System.arraycopy(info, 0, eingabe, block.length, info.length);
                eingabe[eingabe.length - 1] = (byte) zaehler;
                block = hmacRoh(zwischen, eingabe);
                int nehmen = Math.min(block.length, laenge - geschrieben);
                System.arraycopy(block, 0, aus, geschrieben, nehmen);
                geschrieben += nehmen;
            }
            return hex(aus);
        } catch (Exception fehler) {
            return "";
        }
    }

    /** HMAC-SHA256 ueber einen UTF-8-Text, wie {@code createHmac(...).update(text)}. */
    @JavascriptInterface
    public String hmac(String schluesselHex, String text) {
        try {
            return hex(hmacRoh(bytes(schluesselHex),
                (text == null ? "" : text).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception fehler) {
            return "";
        }
    }

    /** SHA-256 ueber einen UTF-8-Text. */
    @JavascriptInterface
    public String hash(String text) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return hex(digest.digest((text == null ? "" : text).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception fehler) {
            return "";
        }
    }

    /**
     * AES-256-GCM verschluesseln.
     *
     * <p>Java haengt die Marke hinten an den Geheimtext; Node haelt sie
     * getrennt. Hier wird sie abgeschnitten und getrennt zurueckgegeben, damit
     * das Ergebnis genau die Form hat, die {@code verschluesseln()} erwartet:
     * erst der Zufallsvorspann, dann die Marke, dann die Daten.
     *
     * @return {@code "<datenHex>:<markeHex>"}, oder leer bei einem Fehler
     */
    @JavascriptInterface
    public String gcmZu(String schluesselHex, String ivHex, String klartext) {
        return gcmZuMit(schluesselHex, ivHex, klartext, "");
    }

    /** Dasselbe mit Beigabe ({@code setAAD}) - die Post zwischen Freunden bindet daran den Absender. */
    @JavascriptInterface
    public String gcmZuMit(String schluesselHex, String ivHex, String klartext, String beigabeHex) {
        try {
            Cipher chiffre = Cipher.getInstance("AES/GCM/NoPadding");
            chiffre.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(bytes(schluesselHex), "AES"),
                new GCMParameterSpec(128, bytes(ivHex)));
            byte[] beigabe = bytes(beigabeHex);
            if (beigabe.length > 0) chiffre.updateAAD(beigabe);
            byte[] alles = chiffre.doFinal(
                (klartext == null ? "" : klartext).getBytes(StandardCharsets.UTF_8));
            int schnitt = alles.length - 16;
            if (schnitt < 0) return "";
            byte[] daten = new byte[schnitt];
            byte[] marke = new byte[16];
            System.arraycopy(alles, 0, daten, 0, schnitt);
            System.arraycopy(alles, schnitt, marke, 0, 16);
            return hex(daten) + ":" + hex(marke);
        } catch (Exception fehler) {
            return "";
        }
    }

    /**
     * AES-256-GCM entschluesseln.
     *
     * <p>Leer heisst "damit ist nichts anzufangen" - falscher Schluessel,
     * beschaedigter Klumpen, fremde Fassung. Geworfen wird nichts: ein
     * einzelner unlesbarer Eintrag darf nicht den ganzen Abgleich anhalten.
     */
    @JavascriptInterface
    public String gcmAuf(String schluesselHex, String ivHex, String datenHex, String markeHex) {
        return gcmAufMit(schluesselHex, ivHex, datenHex, markeHex, "");
    }

    @JavascriptInterface
    public String gcmAufMit(String schluesselHex, String ivHex, String datenHex, String markeHex, String beigabeHex) {
        try {
            byte[] daten = bytes(datenHex);
            byte[] marke = bytes(markeHex);
            byte[] alles = new byte[daten.length + marke.length];
            System.arraycopy(daten, 0, alles, 0, daten.length);
            System.arraycopy(marke, 0, alles, daten.length, marke.length);
            Cipher chiffre = Cipher.getInstance("AES/GCM/NoPadding");
            chiffre.init(Cipher.DECRYPT_MODE, new SecretKeySpec(bytes(schluesselHex), "AES"),
                new GCMParameterSpec(128, bytes(ivHex)));
            byte[] beigabe = bytes(beigabeHex);
            if (beigabe.length > 0) chiffre.updateAAD(beigabe);
            return new String(chiffre.doFinal(alles), StandardCharsets.UTF_8);
        } catch (Exception fehler) {
            return "";
        }
    }

    private static final BigInteger P25519 = BigInteger.ONE.shiftLeft(255).subtract(BigInteger.valueOf(19));
    private static final BigInteger A24 = BigInteger.valueOf(121665);

    /**
     * X25519 (RFC 7748) - der gemeinsame Schluessel zweier Freunde. Android
     * bringt es erst ab 13 mit, ELFIX laeuft ab 8.
     *
     * @param punktHex der oeffentliche Teil des anderen; leer rechnet den eigenen aus
     * @return leer bei Unsinn - auch, wenn nur Nullen herauskaemen
     */
    @JavascriptInterface
    public String x25519(String privatHex, String punktHex) {
        try {
            byte[] k = bytes(privatHex);
            byte[] u = new byte[32];
            u[0] = 9;
            if (punktHex != null && !punktHex.isEmpty()) u = bytes(punktHex);
            if (k.length != 32 || u.length != 32) return "";
            k[0] &= (byte) 248;
            k[31] &= 127;
            k[31] |= 64;
            u[31] &= 127;
            BigInteger x1 = new BigInteger(1, gedreht(u)).mod(P25519);
            BigInteger x2 = BigInteger.ONE;
            BigInteger z2 = BigInteger.ZERO;
            BigInteger x3 = x1;
            BigInteger z3 = BigInteger.ONE;
            boolean getauscht = false;
            for (int t = 254; t >= 0; t -= 1) {
                boolean bit = ((k[t >> 3] >> (t & 7)) & 1) == 1;
                if (bit != getauscht) {
                    BigInteger x = x2;
                    x2 = x3;
                    x3 = x;
                    BigInteger z = z2;
                    z2 = z3;
                    z3 = z;
                }
                getauscht = bit;
                BigInteger a = x2.add(z2);
                BigInteger b = x2.subtract(z2);
                BigInteger aa = a.multiply(a).mod(P25519);
                BigInteger bb = b.multiply(b).mod(P25519);
                BigInteger e = aa.subtract(bb);
                BigInteger da = x3.subtract(z3).multiply(a).mod(P25519);
                BigInteger cb = x3.add(z3).multiply(b).mod(P25519);
                BigInteger summe = da.add(cb);
                BigInteger differenz = da.subtract(cb);
                x3 = summe.multiply(summe).mod(P25519);
                z3 = x1.multiply(differenz.multiply(differenz).mod(P25519)).mod(P25519);
                x2 = aa.multiply(bb).mod(P25519);
                z2 = e.multiply(aa.add(A24.multiply(e))).mod(P25519);
            }
            BigInteger ergebnis = (getauscht ? x3 : x2)
                .multiply((getauscht ? z3 : z2).modPow(P25519.subtract(BigInteger.valueOf(2)), P25519)).mod(P25519);
            if (ergebnis.signum() == 0) return "";
            byte[] roh = ergebnis.toByteArray();
            byte[] voll = new byte[32];
            int nehmen = Math.min(32, roh.length);
            System.arraycopy(roh, roh.length - nehmen, voll, 32 - nehmen, nehmen);
            return hex(gedreht(voll));
        } catch (Exception fehler) {
            return "";
        }
    }

    private static byte[] gedreht(byte[] bytes) {
        byte[] aus = new byte[bytes.length];
        for (int i = 0; i < bytes.length; i += 1) aus[i] = bytes[bytes.length - 1 - i];
        return aus;
    }

    /**
     * scrypt (RFC 7914) - daraus ist die PIN eines Profils gerechnet, am Rechner
     * mit {@code crypto.scryptSync}. javax.crypto kennt es nicht.
     */
    @JavascriptInterface
    public String scrypt(String passwortHex, String salzHex, int n, int r, int p, int laenge) {
        try {
            if (n < 2 || n > 1 << 15 || Integer.bitCount(n) != 1 || r != 8 || p < 1 || p > 4 || laenge < 1 || laenge > 128) return "";
            byte[] passwort = bytes(passwortHex);
            byte[] block = pbkdf2Einmal(passwort, bytes(salzHex), p * 128 * r);
            java.nio.IntBuffer sicht = java.nio.ByteBuffer.wrap(block).order(java.nio.ByteOrder.LITTLE_ENDIAN).asIntBuffer();
            int breite = 32 * r;
            int[] x = new int[breite];
            for (int i = 0; i < p; i += 1) {
                sicht.position(i * breite);
                sicht.get(x);
                romix(x, n, r);
                sicht.position(i * breite);
                sicht.put(x);
            }
            return hex(pbkdf2Einmal(passwort, block, laenge));
        } catch (Exception fehler) {
            return "";
        }
    }

    /** PBKDF2-HMAC-SHA256 mit einer einzigen Runde - mehr verlangt scrypt nicht. */
    private static byte[] pbkdf2Einmal(byte[] passwort, byte[] salz, int laenge) throws Exception {
        byte[] aus = new byte[laenge];
        byte[] ein = java.util.Arrays.copyOf(salz, salz.length + 4);
        for (int nummer = 1, stelle = 0; stelle < laenge; nummer += 1, stelle += 32) {
            java.nio.ByteBuffer.wrap(ein, salz.length, 4).putInt(nummer);
            byte[] teil = hmacRoh(passwort, ein);
            System.arraycopy(teil, 0, aus, stelle, Math.min(32, laenge - stelle));
        }
        return aus;
    }

    private static void romix(int[] x, int n, int r) {
        int breite = x.length;
        int[] v = new int[n * breite];
        int[] y = new int[breite];
        for (int i = 0; i < n; i += 1) {
            System.arraycopy(x, 0, v, i * breite, breite);
            blockmix(x, y, r);
        }
        for (int i = 0; i < n; i += 1) {
            int j = (x[breite - 16] & (n - 1)) * breite;
            for (int k = 0; k < breite; k += 1) x[k] ^= v[j + k];
            blockmix(x, y, r);
        }
    }

    private static void blockmix(int[] b, int[] y, int r) {
        int[] x = new int[16];
        System.arraycopy(b, b.length - 16, x, 0, 16);
        for (int i = 0; i < 2 * r; i += 1) {
            for (int k = 0; k < 16; k += 1) x[k] ^= b[i * 16 + k];
            salsa8(x);
            System.arraycopy(x, 0, y, ((i & 1) * r + (i >> 1)) * 16, 16);
        }
        System.arraycopy(y, 0, b, 0, b.length);
    }

    private static void salsa8(int[] b) {
        int[] x = b.clone();
        for (int i = 0; i < 4; i += 1) {
            viertel(x, 0, 4, 8, 12); viertel(x, 5, 9, 13, 1); viertel(x, 10, 14, 2, 6); viertel(x, 15, 3, 7, 11);
            viertel(x, 0, 1, 2, 3); viertel(x, 5, 6, 7, 4); viertel(x, 10, 11, 8, 9); viertel(x, 15, 12, 13, 14);
        }
        for (int i = 0; i < 16; i += 1) b[i] += x[i];
    }

    private static void viertel(int[] x, int a, int b, int c, int d) {
        x[b] ^= Integer.rotateLeft(x[a] + x[d], 7);
        x[c] ^= Integer.rotateLeft(x[b] + x[a], 9);
        x[d] ^= Integer.rotateLeft(x[c] + x[b], 13);
        x[a] ^= Integer.rotateLeft(x[d] + x[c], 18);
    }

    // --- Umrechnen ---------------------------------------------------------

    private static byte[] hmacRoh(byte[] schluessel, byte[] daten) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        // Ein leerer Schluessel ist fuer HKDF gueltig (Salz darf fehlen), aber
        // SecretKeySpec verbietet ihn. Ein Nullblock ist genau das, was RFC 5869
        // an dieser Stelle vorsieht.
        mac.init(new SecretKeySpec(schluessel.length == 0 ? new byte[32] : schluessel, "HmacSHA256"));
        return mac.doFinal(daten);
    }

    static String hex(byte[] bytes) {
        char[] aus = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i += 1) {
            aus[i * 2] = HEX[(bytes[i] >> 4) & 0xf];
            aus[i * 2 + 1] = HEX[bytes[i] & 0xf];
        }
        return new String(aus);
    }

    static byte[] bytes(String hex) {
        String sauber = hex == null ? "" : hex.trim();
        int laenge = sauber.length() / 2;
        byte[] aus = new byte[laenge];
        for (int i = 0; i < laenge; i += 1) {
            aus[i] = (byte) Integer.parseInt(sauber.substring(i * 2, i * 2 + 2), 16);
        }
        return aus;
    }
}
