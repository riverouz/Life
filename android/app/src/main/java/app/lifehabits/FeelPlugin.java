package app.lifehabits;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * What a touch in Life feels like, in the phone's own effects: the ones its maker tuned for its motor, which
 * are over in a few milliseconds. The names are the ones in src/lib/haptics.ts. A phone without them gets
 * the shortest pulse that can still be felt.
 */
@CapacitorPlugin(name = "LifeFeel")
public class FeelPlugin extends Plugin {

    private Vibrator motor;

    @Override
    public void load() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) motor = ((VibratorManager) c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
        else motor = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
    }

    @PluginMethod
    public void play(PluginCall call) {
        String kind = call.getString("kind", "tap");
        try {
            if (motor != null && motor.hasVibrator()) motor.vibrate(effect(kind));
        } catch (RuntimeException e) {
            // A phone that can't play it stays quiet; the press still shows.
        }
        call.resolve();
    }

    private VibrationEffect effect(String kind) {
        VibrationEffect fine = fine(kind);
        if (fine != null) return fine;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            switch (kind) {
                case "tick": case "off": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK);
                case "edge": case "confirm": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK);
                case "done": case "warn": break;
                default: return VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK);
            }
        }
        switch (kind) {
            case "tick": return pulse(8, 90);
            case "off": return pulse(10, 110);
            case "edge": return pulse(18, 200);
            case "confirm": return pulse(20, 220);
            case "done": return VibrationEffect.createWaveform(new long[] { 0, 14, 70, 14, 70, 26 }, new int[] { 0, 120, 0, 170, 0, 255 }, -1);
            case "warn": return VibrationEffect.createWaveform(new long[] { 0, 26, 60, 26 }, new int[] { 0, 230, 0, 230 }, -1);
            default: return pulse(12, 160);
        }
    }

    private static VibrationEffect pulse(long ms, int strength) {
        return VibrationEffect.createOneShot(ms, strength);
    }

    /** Newer phones can put small pieces together: a switch that falls into place, a finish that climbs. */
    private VibrationEffect fine(String kind) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null;
        int tick = VibrationEffect.Composition.PRIMITIVE_TICK, click = VibrationEffect.Composition.PRIMITIVE_CLICK;
        if (!motor.areAllPrimitivesSupported(tick, click)) return null;
        VibrationEffect.Composition c = VibrationEffect.startComposition();
        switch (kind) {
            case "tick": c.addPrimitive(tick, 0.5f); break;
            case "off": c.addPrimitive(tick, 0.8f); break;
            case "on": c.addPrimitive(tick, 0.6f).addPrimitive(click, 0.8f, 40); break;
            case "edge": c.addPrimitive(click, 1f); break;
            case "confirm": c.addPrimitive(tick, 0.4f).addPrimitive(click, 1f, 25); break;
            case "done": c.addPrimitive(click, 0.4f).addPrimitive(click, 0.7f, 70).addPrimitive(click, 1f, 70); break;
            case "warn": c.addPrimitive(click, 1f).addPrimitive(click, 1f, 60); break;
            default: c.addPrimitive(click, 0.6f);
        }
        return c.compose();
    }
}
