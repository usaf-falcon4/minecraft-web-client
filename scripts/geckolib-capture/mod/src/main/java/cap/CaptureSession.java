package cap;

import net.minecraft.client.Minecraft;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.level.block.Blocks;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

import java.io.IOException;
import java.nio.file.Path;

/** Client tick driver. Reads the queue once, spawns on the server thread, records, then discards. */
@Mod.EventBusSubscriber(modid = CaptureMod.MODID, bus = Mod.EventBusSubscriber.Bus.FORGE, value = Dist.CLIENT)
public final class CaptureSession {
    private static final Logger LOG = LogManager.getLogger();
    private static final int WORLD_TIMEOUT = 7200;
    private static boolean worldLoadStarted;
    private static final int SAMPLE_TIMEOUT = 200;

    private enum Stage { LOAD, IDLE, WAIT_WORLD, PLACE, WAIT_SAMPLE, RECORD, REMOVE, WAIT_GONE, DONE, FAILED }

    private static Stage stage = Stage.LOAD;
    private static CaptureQueue queue;
    private static Path out;
    private static int index;
    private static int wait;
    private static boolean begun;
    private static boolean removed;
    private static boolean pauseDisabled;
    private static double sx;
    private static double sy;
    private static double sz;
    private static BlockPos placed;

    private CaptureSession() {}

    public static String clip() {
        CaptureQueue.Step step = active();
        if (step == null) return null;
        if (stage != Stage.PLACE && stage != Stage.WAIT_SAMPLE && stage != Stage.RECORD && stage != Stage.REMOVE && stage != Stage.WAIT_GONE) {
            return null;
        }
        return step.clip();
    }

    public static float transitionTicks() {
        CaptureQueue.Step step = active();
        return step == null ? 0.0F : step.transitionTicks();
    }

    private static CaptureQueue.Step active() {
        if (queue == null || index < 0 || index >= queue.steps.size()) return null;
        return queue.steps.get(index);
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ClientTickEvent event) {
        if (event.phase != TickEvent.Phase.END) return;
        if (stage == Stage.IDLE || stage == Stage.DONE || stage == Stage.FAILED) return;
        Minecraft mc = Minecraft.getInstance();
        keepRunning(mc);
        try {
            switch (stage) {
                case LOAD -> load(mc);
                case WAIT_WORLD -> waitWorld(mc);
                case PLACE -> place(mc);
                case WAIT_SAMPLE -> waitSample(mc);
                case RECORD -> record(mc);
                case REMOVE -> remove(mc);
                case WAIT_GONE -> waitGone(mc);
                case IDLE, DONE, FAILED -> { }
            }
        } catch (RuntimeException | IOException e) {
            fail(mc, e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @SubscribeEvent
    public static void onRender(TickEvent.RenderTickEvent event) {
        if (event.phase != TickEvent.Phase.START) return;
        if (stage == Stage.IDLE || stage == Stage.LOAD || stage == Stage.DONE || stage == Stage.FAILED) return;
        keepRunning(Minecraft.getInstance());
    }

    /** World load reloads options, and a lost-focus pause freezes the entity clock the capture is reading. */
    private static void keepRunning(Minecraft mc) {
        mc.options.pauseOnLostFocus = false;
        if (mc.player != null && mc.level != null && mc.isPaused()) {
            mc.setScreen(null);
        }
    }

    private static void load(Minecraft mc) {
        String queueProp = System.getProperty("geckolibcapture.queue");
        String outProp = System.getProperty("geckolibcapture.out");
        if ((queueProp == null || queueProp.isBlank()) && (outProp == null || outProp.isBlank())) {
            stage = Stage.IDLE;
            return;
        }
        if (!pauseDisabled) {
            mc.options.pauseOnLostFocus = false;
            pauseDisabled = true;
        }
        out = CaptureLog.propertyPath("geckolibcapture.out");
        Path queuePath = CaptureLog.propertyPath("geckolibcapture.queue");
        if (out == null || queuePath == null) {
            fail(mc, "geckolibcapture.queue and geckolibcapture.out are both required");
            return;
        }
        try {
            queue = CaptureQueue.read(queuePath);
        } catch (IOException e) {
            fail(mc, e.getMessage());
            return;
        }
        index = 0;
        wait = 0;
        WorldBootstrap.reset();
        stage = Stage.WAIT_WORLD;
        LOG.info("geckolib capture queue has {} steps, output {}", queue.steps.size(), out);
    }

    private static void waitWorld(Minecraft mc) throws IOException {
        if (WorldBootstrap.ready(mc)) {
            wait = 0;
            stage = Stage.PLACE;
            return;
        }
        if (wait > 40) {
            worldLoadStarted = true;
            WorldBootstrap.ensureWorld(mc, queue == null ? null : queue.world, out);
            if (out != null && java.nio.file.Files.exists(out.resolve("CREATE_WORLD_NEEDED.txt"))) {
                fail(mc, "capture world missing; see CREATE_WORLD_NEEDED.txt");
                return;
            }
        }
        if (++wait > WORLD_TIMEOUT) fail(mc, "no singleplayer world became ready");
    }

    private static void place(Minecraft mc) {
        CaptureQueue.Step step = active();
        IntegratedServer server = mc.getSingleplayerServer();
        if (step == null || server == null || mc.player == null) {
            fail(mc, "cannot place a capture subject");
            return;
        }
        sx = mc.player.getX();
        sy = mc.player.getY();
        sz = mc.player.getZ() + 2.0;
        begun = false;
        removed = false;
        look(mc);
        if (step.model() == null) {
            // Motion/sound/screenshot-only step: no GeckoLib subject to place.
            placed = null;
            wait = 0;
            stage = Stage.WAIT_SAMPLE;
            return;
        }
        if (step.model().block) {
            placed = new BlockPos(sx, sy, sz);
            BlockPos pos = placed;
            server.execute(() -> {
                ServerLevel level = server.overworld();
                level.setBlockAndUpdate(pos, CaptureMod.BOTARIUM_BLOCK.get().defaultBlockState());
            });
        } else {
            placed = null;
            EntityType<CaptureEntity> type = step.model().entityType();
            double x = sx;
            double y = sy;
            double z = sz;
            server.execute(() -> {
                ServerLevel level = server.overworld();
                CaptureEntity created = type.create(level);
                if (created == null) return;
                created.moveTo(x, y, z, 0.0F, 0.0F);
                created.setNoAi(true);
                created.setNoGravity(true);
                created.setInvulnerable(true);
                level.addFreshEntity(created);
            });
        }
        wait = 0;
        stage = Stage.WAIT_SAMPLE;
    }

    private static void waitSample(Minecraft mc) throws IOException {
        look(mc);
        CaptureQueue.Step step = active();
        if (step == null) {
            fail(mc, "waitSample without a step");
            return;
        }
        boolean needsSubject = step.model() != null;
        if (needsSubject && !present(mc, step)) {
            if (++wait > SAMPLE_TIMEOUT) fail(mc, "no samples for " + step.id());
            return;
        }
        if (!begun) {
            beginRecorders(step);
            begun = true;
        }
        if (step.records("geckolib-bones") && needsSubject && CaptureLog.lines() == 0) {
            if (++wait > SAMPLE_TIMEOUT) fail(mc, "no bone samples for " + step.id());
            return;
        }
        wait = 0;
        stage = Stage.RECORD;
    }

    private static void beginRecorders(CaptureQueue.Step step) throws IOException {
        if (step.records("geckolib-bones") && step.model() != null && step.clip() != null) {
            CaptureLog.begin(out, step.model().id(), step.clip());
        }
        if (step.records("entity-motion")) MotionRecorder.begin(out, step.id());
        if (step.records("sound-events")) SoundRecorder.begin(out, step.id());
    }

    private static void finishRecorders(CaptureQueue.Step step) throws IOException {
        if (step.records("geckolib-bones") && step.clip() != null) {
            CaptureLog.finish(step.clip(), step.fromClip(), step.transitionTicks());
        }
        MotionRecorder.close();
        SoundRecorder.close();
    }

    private static void record(Minecraft mc) throws IOException {
        look(mc);
        CaptureQueue.Step step = active();
        if (step == null) {
            fail(mc, "recording without a step");
            return;
        }
        SoundRecorder.setTick(wait);
        if (step.records("entity-motion") && step.model() != null && !step.model().block && mc.level != null) {
            for (CaptureEntity entity : mc.level.getEntities(step.model().entityType(), area(), found -> true)) {
                MotionRecorder.tick(entity, wait);
            }
        } else if (step.records("entity-motion") && mc.player != null) {
            MotionRecorder.tick(mc.player, wait);
        }
        int samples = step.records("geckolib-bones") ? CaptureLog.lines() : (step.records("entity-motion") ? MotionRecorder.lines() : wait + 1);
        if (samples >= step.recordTicks()) {
            finishRecorders(step);
            stage = Stage.REMOVE;
            return;
        }
        int budget = step.recordTicks() * 5 + SAMPLE_TIMEOUT;
        if (++wait > budget) fail(mc, "timed out recording " + step.id() + " with " + samples + " samples");
    }

    private static void remove(Minecraft mc) {
        CaptureQueue.Step step = active();
        IntegratedServer server = mc.getSingleplayerServer();
        if (step == null || server == null) {
            fail(mc, "cannot remove a capture subject");
            return;
        }
        if (!removed) {
            if (step.model() == null) {
                removed = true;
            } else if (step.model().block) {
                BlockPos pos = placed;
                server.execute(() -> {
                    if (pos != null) server.overworld().setBlockAndUpdate(pos, Blocks.AIR.defaultBlockState());
                });
                removed = true;
            } else {
                EntityType<CaptureEntity> type = step.model().entityType();
                AABB box = area();
                server.execute(() -> {
                    for (CaptureEntity entity : server.overworld().getEntities(type, box, found -> true)) entity.discard();
                });
                removed = true;
            }
        }
        wait = 0;
        stage = Stage.WAIT_GONE;
    }

    private static void waitGone(Minecraft mc) throws IOException {
        CaptureQueue.Step step = active();
        if (step == null || step.model() == null || !present(mc, step)) {
            index++;
            begun = false;
            removed = false;
            if (index >= queue.steps.size()) {
                CaptureLog.note("DONE", "ok");
                stage = Stage.DONE;
                LOG.info("geckolib capture finished");
                mc.stop();
                return;
            }
            stage = Stage.PLACE;
            return;
        }
        if (++wait > SAMPLE_TIMEOUT) fail(mc, "subject for " + step.clip() + " was not removed");
    }

    private static boolean present(Minecraft mc, CaptureQueue.Step step) {
        if (mc.level == null || step.model() == null) return false;
        if (step.model().block) {
            return placed != null && mc.level.getBlockState(placed).is(CaptureMod.BOTARIUM_BLOCK.get());
        }
        return !mc.level.getEntities(step.model().entityType(), area(), found -> true).isEmpty();
    }

    private static AABB area() {
        return new AABB(sx - 8.0, sy - 8.0, sz - 8.0, sx + 8.0, sy + 8.0, sz + 8.0);
    }

    private static void look(Minecraft mc) {
        if (mc.player == null) return;
        double dx = sx - mc.player.getX();
        double dy = (sy + 0.9) - (mc.player.getY() + mc.player.getEyeHeight());
        double dz = sz - mc.player.getZ();
        double horiz = Math.sqrt(dx * dx + dz * dz);
        mc.player.setYRot((float) Math.toDegrees(Math.atan2(-dx, dz)));
        mc.player.setXRot((float) Math.toDegrees(-Math.atan2(dy, Math.max(horiz, 1.0e-4))));
    }

    private static void fail(Minecraft mc, String message) {
        LOG.error("geckolib capture failed: {}", message);
        stage = Stage.FAILED;
        try {
            if (out != null) CaptureLog.note("ERROR.txt", message);
        } catch (IOException e) {
            LOG.error("could not write ERROR.txt", e);
        }
        mc.stop();
    }
}
