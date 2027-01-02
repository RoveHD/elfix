package local.elflix.android;

import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.IBinder;

/** Haelt den Prozess am Leben, solange jemand Nachrichten sofort haben will. Die Arbeit tut {@link FreundeWache}. */
public final class FreundeWacheDienst extends Service {
    private ConnectivityManager.NetworkCallback netz;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        FreundeWache wache = FreundeWache.von(this);
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(FreundeWache.DIENST_ID, wache.dienstAnzeige(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(FreundeWache.DIENST_ID, wache.dienstAnzeige());
        } catch (RuntimeException verwehrt) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (wache.art() != FreundeWache.SOFORT) {
            stopSelf();
            return START_NOT_STICKY;
        }
        wache.dienstLaeuft(true);
        ConnectivityManager netze = getSystemService(ConnectivityManager.class);
        if (netz == null && netze != null) {
            netz = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network neues) {
                    wache.netzDa();
                }
            };
            netze.registerDefaultNetworkCallback(netz);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        FreundeWache.von(this).dienstLaeuft(false);
        ConnectivityManager netze = getSystemService(ConnectivityManager.class);
        if (netz != null && netze != null) netze.unregisterNetworkCallback(netz);
        super.onDestroy();
    }
}
