package local.elflix.android;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Knoepfe der Benachrichtigungen, der Wecker fuer Verabredungen, Hochfahren und Update. */
public final class FreundeEmpfaenger extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String aktion = intent == null ? null : intent.getAction();
        if (aktion == null) return;
        FreundeWache wache = FreundeWache.von(context);
        if (wache.art() == FreundeWache.AUS) return;
        PendingResult ergebnis = goAsync();
        switch (aktion) {
            case FreundeWache.AKTION_ANTWORT:
                wache.antworten(intent.getStringExtra(FreundeWache.KENNUNG), ergebnis::finish);
                break;
            case FreundeWache.AKTION_WECKER:
                wache.wecker(ergebnis::finish);
                break;
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
                wache.einrichten();
                wache.wecker(ergebnis::finish);
                break;
            default:
                ergebnis.finish();
        }
    }
}
