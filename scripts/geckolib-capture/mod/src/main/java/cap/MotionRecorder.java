package cap;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.AABB;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Locale;

/** Per-tick entity motion JSONL (schema motion-v1). Independent of GeckoLib bones. */
public final class MotionRecorder {
    private static BufferedWriter writer;
    private static String openId;
    private static int lines;

    private MotionRecorder() {}

    public static synchronized void begin(Path dir, String stepId) throws IOException {
        close();
        openId = stepId;
        lines = 0;
        Files.createDirectories(dir);
        writer = Files.newBufferedWriter(dir.resolve(safe(stepId) + ".motion.jsonl"), StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
        writer.write("{\"schema\":\"motion-v1\",\"step\":\"" + escape(stepId) + "\",\"units\":\"blocks and degrees\"}");
        writer.newLine();
        writer.flush();
    }

    public static synchronized void tick(Entity entity, int gameTick) {
        if (writer == null || entity == null) return;
        AABB box = entity.getBoundingBox();
        String line = String.format(Locale.ROOT,
                "{\"tick\":%d,\"x\":%.6f,\"y\":%.6f,\"z\":%.6f,\"vx\":%.6f,\"vy\":%.6f,\"vz\":%.6f,\"yaw\":%.4f,\"pitch\":%.4f,\"bb\":[%.6f,%.6f,%.6f,%.6f,%.6f,%.6f]}",
                gameTick,
                entity.getX(), entity.getY(), entity.getZ(),
                entity.getDeltaMovement().x, entity.getDeltaMovement().y, entity.getDeltaMovement().z,
                entity.getYRot(), entity.getXRot(),
                box.minX, box.minY, box.minZ, box.maxX, box.maxY, box.maxZ);
        try {
            writer.write(line);
            writer.newLine();
            writer.flush();
            lines++;
        } catch (IOException e) {
            throw new RuntimeException("motion write failed", e);
        }
    }

    public static synchronized int lines() {
        return lines;
    }

    public static synchronized void close() throws IOException {
        if (writer != null) {
            writer.close();
            writer = null;
        }
        openId = null;
    }

    private static String safe(String id) {
        return id.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
