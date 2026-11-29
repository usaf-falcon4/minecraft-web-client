package cap;

import com.google.gson.Gson;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

public final class CaptureQueue {
    public final List<Step> steps;

    private CaptureQueue(List<Step> steps) {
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
        List<Step> steps = new ArrayList<>();
        for (int i = 0; i < dto.steps.size(); i++) {
            StepDto raw = dto.steps.get(i);
            if (raw == null || raw.entity == null || raw.entity.isBlank() || raw.clip == null || raw.clip.isBlank()) {
                throw new IOException("queue step " + i + " needs entity and clip");
            }
            if (raw.recordTicks <= 0) throw new IOException("queue step " + i + " needs recordTicks > 0");
            if (raw.transitionTicks < 0) throw new IOException("queue step " + i + " has a negative transitionTicks");
            CaptureModel model = CaptureModel.byId(raw.entity);
            if (model == null) throw new IOException("queue step " + i + " has unknown entity " + raw.entity);
            steps.add(new Step(raw.id == null ? raw.clip : raw.id, model, raw.clip, raw.transitionTicks, raw.recordTicks, raw.fromClip));
        }
        return new CaptureQueue(steps);
    }

    public record Step(String id, CaptureModel model, String clip, int transitionTicks, int recordTicks, String fromClip) {}

    private static final class FileDto {
        List<StepDto> steps;
    }

    private static final class StepDto {
        String id;
        String entity;
        String clip;
        int transitionTicks;
        int recordTicks;
        String fromClip;
    }
}
