package cap;

import net.minecraftforge.fml.loading.FMLPaths;
import software.bernie.geckolib3.core.AnimationState;
import software.bernie.geckolib3.core.processor.IBone;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.List;
import java.util.Locale;

/** capture-v1 lines plus a trigger sidecar. Output stays at -Dgeckolibcapture.out, never the game directory. */
public final class CaptureLog {
    private static final String VERSION = "capture-v1";
    private static Path outDir;
    private static BufferedWriter writer;
    private static String openClip;
    private static String openEntity;
    private static double lastTick = Double.NaN;
    private static int lines;

    private CaptureLog() {}

    public static synchronized void begin(Path dir, String entityId, String clip) throws IOException {
        closeWriter();
        outDir = dir;
        openEntity = entityId;
        openClip = clip;
        lastTick = Double.NaN;
        lines = 0;
        Files.createDirectories(dir);
        writer = Files.newBufferedWriter(file(clip, ".jsonl"), StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
        writer.write("{\"schema\":\"" + VERSION + "\",\"clip\":\"" + escape(clip) + "\",\"entity\":\"" + escape(entityId)
                + "\",\"units\":\"rotation=radians as read from GeoBone; position=model units\",\"note\":\"spike file-to-motion, not a pack entity\"}");
        writer.newLine();
        writer.flush();
    }

    public static synchronized int lines() {
        return lines;
    }

    public static synchronized void tick(String entityId, String clip, double animationTick, List<IBone> bones, AnimationState state) {
        if (writer == null || clip == null || !clip.equals(openClip) || !entityId.equals(openEntity)) return;
        if (animationTick == lastTick) return;
        lastTick = animationTick;
        boolean blend = state == AnimationState.Transitioning || lines == 0;
        StringBuilder sb = new StringBuilder(512);
        sb.append("{\"tick\":").append(String.format(Locale.ROOT, "%.4f", animationTick))
                .append(",\"phase\":\"").append(blend ? "blend" : "steady").append("\",\"bones\":{");
        boolean first = true;
        for (IBone bone : bones) {
            if (!first) sb.append(',');
            first = false;
            sb.append('"').append(escape(bone.getName())).append("\":[")
                    .append(f(bone.getRotationX())).append(',').append(f(bone.getRotationY())).append(',').append(f(bone.getRotationZ())).append(',')
                    .append(f(bone.getPositionX())).append(',').append(f(bone.getPositionY())).append(',').append(f(bone.getPositionZ())).append(',')
                    .append(f(bone.getScaleX())).append(']');
        }
        sb.append("}}");
        try {
            writer.write(sb.toString());
            writer.newLine();
            writer.flush();
            lines++;
        } catch (IOException e) {
            throw new RuntimeException("capture write failed", e);
        }
    }

    public static synchronized void finish(String requestedClip, String fromClip, int transitionTicks) throws IOException {
        closeWriter();
        if (outDir == null || openClip == null) return;
        String from = fromClip == null ? "null" : "\"" + escape(fromClip) + "\"";
        String body = "{\"requestedClip\":\"" + escape(requestedClip) + "\",\"fromClip\":" + from
                + ",\"transitionTicks\":" + transitionTicks
                + ",\"evidenceNote\":\"" + escape(evidenceNote()) + "\"}";
        Files.writeString(file(openClip, ".trigger.json"), body + System.lineSeparator(), StandardCharsets.UTF_8);
    }

    private static String evidenceNote() {
        if ("geckolibcapture:botarium_capture".equals(openEntity)) {
            return "spike block geckolibcapture:botarium_capture playing the botarium geometry of FertilizerTileEntity (geckolib3:fertilizertile) while not raining. The pack's botarium is that fertilizer block entity, not a separate entity";
        }
        return "spike entity " + openEntity + " playing the geckolib3 asset, not a pack entity";
    }

    public static synchronized void note(String name, String text) throws IOException {
        if (outDir == null) return;
        Files.createDirectories(outDir);
        Files.writeString(outDir.resolve(name), text + System.lineSeparator(), StandardCharsets.UTF_8);
    }

    public static Path propertyPath(String property) {
        String raw = System.getProperty(property);
        if (raw == null || raw.isBlank()) return null;
        Path path = Path.of(raw).toAbsolutePath().normalize();
        Path game = FMLPaths.GAMEDIR.get().toAbsolutePath().normalize();
        if (path.startsWith(game)) {
            throw new IllegalStateException(property + " is inside the game directory: " + path);
        }
        return path;
    }

    private static Path file(String clip, String suffix) {
        return outDir.resolve(clip.replaceAll("[^A-Za-z0-9._-]", "_") + suffix);
    }

    private static void closeWriter() throws IOException {
        if (writer != null) {
            writer.close();
            writer = null;
        }
    }

    private static String f(float v) {
        return Float.isFinite(v) ? String.format(Locale.ROOT, "%.6f", v) : "null";
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
