package cap;

import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.sound.PlaySoundEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Locale;

/** Client sound-event JSONL (schema sound-v1). Active only while a capture step is recording. */
@Mod.EventBusSubscriber(modid = CaptureMod.MODID, bus = Mod.EventBusSubscriber.Bus.FORGE, value = Dist.CLIENT)
public final class SoundRecorder {
    private static BufferedWriter writer;
    private static boolean active;
    private static int lines;
    private static int gameTick;

    private SoundRecorder() {}

    public static synchronized void begin(Path dir, String stepId) throws IOException {
        close();
        active = true;
        lines = 0;
        gameTick = 0;
        Files.createDirectories(dir);
        writer = Files.newBufferedWriter(dir.resolve(safe(stepId) + ".sounds.jsonl"), StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
        writer.write("{\"schema\":\"sound-v1\",\"step\":\"" + escape(stepId) + "\"}");
        writer.newLine();
        writer.flush();
    }

    public static synchronized void setTick(int tick) {
        gameTick = tick;
    }

    public static synchronized void close() throws IOException {
        active = false;
        if (writer != null) {
            writer.close();
            writer = null;
        }
    }

    public static synchronized int lines() {
        return lines;
    }

    @SubscribeEvent
    public static void onPlay(PlaySoundEvent event) {
        if (!active || writer == null || event.getSound() == null) return;
        var sound = event.getSound();
        String id = sound.getLocation() == null ? "unknown" : sound.getLocation().toString();
        String line = String.format(Locale.ROOT,
                "{\"tick\":%d,\"id\":\"%s\",\"x\":%.4f,\"y\":%.4f,\"z\":%.4f,\"volume\":%.4f,\"pitch\":%.4f}",
                gameTick, escape(id), sound.getX(), sound.getY(), sound.getZ(), sound.getVolume(), sound.getPitch());
        try {
            writer.write(line);
            writer.newLine();
            writer.flush();
            lines++;
        } catch (IOException e) {
            throw new RuntimeException("sound write failed", e);
        }
    }

    private static String safe(String id) {
        return id.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
