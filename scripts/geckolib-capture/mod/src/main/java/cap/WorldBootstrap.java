package cap;

import net.minecraft.client.Minecraft;
import net.minecraft.world.level.storage.LevelStorageSource;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Loads the capture world, or records that it must be created.
 * Prefer a pre-seeded save (mcref can drop a flat creative template into saves/).
 * When the named world is missing, writes CREATE_WORLD_NEEDED.txt so the CLI can fail clearly
 * instead of hanging on the title screen.
 */
public final class WorldBootstrap {
    private static final Logger LOG = LogManager.getLogger();
    private static boolean loadStarted;
    private static boolean missingReported;

    private WorldBootstrap() {}

    public static boolean ready(Minecraft mc) {
        return mc.player != null && mc.level != null && mc.getSingleplayerServer() != null;
    }

    /**
     * @return true when the singleplayer world is ready
     */
    public static boolean ensureWorld(Minecraft mc, CaptureQueue.WorldSpec world, Path outDir) throws IOException {
        if (ready(mc)) return true;
        if (mc.screen == null || mc.getOverlay() != null || mc.level != null) return false;

        String name = world == null || world.name() == null || world.name().isBlank() ? "capture-world" : world.name();
        if (!worldExists(mc, name)) {
            if (!missingReported && outDir != null) {
                missingReported = true;
                String seed = world == null || world.seed() == null ? "" : world.seed();
                CaptureLog.note("CREATE_WORLD_NEEDED.txt",
                        "world " + name + " is missing. Seed a flat creative save named " + name
                                + (seed.isBlank() ? "" : (" with seed " + seed))
                                + " under game/saves/, or create it once manually. Auto UI create is not used.");
                LOG.error("capture world {} is missing", name);
            }
            return false;
        }
        if (!loadStarted) {
            loadStarted = true;
            LOG.info("loading capture world {}", name);
            mc.createWorldOpenFlows().loadLevel(mc.screen, name);
        }
        return false;
    }

    private static boolean worldExists(Minecraft mc, String name) {
        try {
            LevelStorageSource.LevelStorageAccess access = mc.getLevelSource().createAccess(name);
            boolean exists = access != null;
            if (access != null) access.close();
            // createAccess succeeds for missing names on some versions; also check the folder.
            Path dir = mc.gameDirectory.toPath().resolve("saves").resolve(name);
            return Files.isDirectory(dir) && Files.exists(dir.resolve("level.dat"));
        } catch (IOException e) {
            Path dir = mc.gameDirectory.toPath().resolve("saves").resolve(name);
            return Files.isDirectory(dir) && Files.exists(dir.resolve("level.dat"));
        }
    }

    public static void reset() {
        loadStarted = false;
        missingReported = false;
    }
}
