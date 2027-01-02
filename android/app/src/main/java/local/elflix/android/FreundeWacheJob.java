package local.elflix.android;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Sieht alle 15 Minuten nach, ob Freunde etwas geschickt haben. */
public final class FreundeWacheJob extends JobService {
    @Override
    public boolean onStartJob(JobParameters angaben) {
        FreundeWache.von(this).einmal(() -> jobFinished(angaben, false));
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters angaben) {
        return false;
    }
}
