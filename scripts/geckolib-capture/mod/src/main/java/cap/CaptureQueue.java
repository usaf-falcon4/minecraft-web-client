package cap;

import com.google.gson.Gson;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

public final class CaptureQueue {
    public final WorldSpec world;
    public final List<Step> steps;

    private CaptureQueue(WorldSpec world, List<Step> steps) {
        this.world = world;
        this.steps = steps;
    }

    public static CaptureQueue read(Path file) throws IOException {
        FileDto dto;
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            dto = new Gson().fromJson(reader, FileDto.class);
        }
        if (dto == null || dto.steps == null || dto.steps.isEmpty()) {
            throw new IOException("queue has no steps: " + file);
        }
        WorldSpec world = dto.world == null
                ? new WorldSpec("capture-world", null, true, true, "creative")
                : new WorldSpec(
                        dto.world.name == null ? "capture-world" : dto.world.name,
                        dto.world.seed == null ? null : String.valueOf(dto.world.seed),
                        dto.world.flat == null || dto.world.flat,
                        dto.world.cheats == null || dto.world.cheats,
                        dto.world.gamemode == null ? "creative" : dto.world.gamemode);

        List<Step> steps = new ArrayList<>();
        for (int i = 0; i < dto.steps.size(); i++) {
            StepDto raw = dto.steps.get(i);
            if (raw == null) throw new IOException("queue step " + i + " is null");
            // Legacy GeckoLib queues require entity+clip. Broader scenarios may omit them when only motion/sound/screenshot is recorded.
            boolean gecko = raw.entity != null && !raw.entity.isBlank();
            if (gecko && (raw.clip == null || raw.clip.isBlank())) {
                throw new IOException("queue step " + i + " has entity but no clip");
            }
            if (raw.recordTicks <= 0) throw new IOException("queue step " + i + " needs recordTicks > 0");
            if (raw.transitionTicks < 0) throw new IOException("queue step " + i + " has a negative transitionTicks");
            CaptureModel model = null;
            if (gecko) {
                model = CaptureModel.byId(raw.entity);
                if (model == null) throw new IOException("queue step " + i + " has unknown entity " + raw.entity);
            }
            List<String> record = raw.record == null || raw.record.isEmpty()
                    ? (gecko ? List.of("geckolib-bones") : List.of("entity-motion"))
                    : Collections.unmodifiableList(Arrays.asList(raw.record));
            String id = raw.id != null ? raw.id : (raw.clip != null ? raw.clip : ("step-" + i));
            steps.add(new Step(id, model, raw.clip, raw.transitionTicks, raw.recordTicks, raw.fromClip, record));
        }
        return new CaptureQueue(world, steps);
    }

    public record WorldSpec(String name, String seed, boolean flat, boolean cheats, String gamemode) {}

    public record Step(
            String id,
            CaptureModel model,
            String clip,
            int transitionTicks,
            int recordTicks,
            String fromClip,
            List<String> record
    ) {
        public boolean records(String kind) {
            return record.contains(kind);
        }
    }

    private static final class FileDto {
        WorldDto world;
        List<StepDto> steps;
    }

    private static final class WorldDto {
        String name;
        Object seed;
        Boolean flat;
        Boolean cheats;
        String gamemode;
    }

    private static final class StepDto {
        String id;
        String entity;
        String clip;
        int transitionTicks;
        int recordTicks;
        String fromClip;
        String[] record;
    }
}
