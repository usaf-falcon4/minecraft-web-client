package cap;

import software.bernie.geckolib3.core.builder.AnimationBuilder;
import software.bernie.geckolib3.core.builder.ILoopType;

import java.util.HashMap;
import java.util.Map;

/** One AnimationBuilder instance per clip name. The same instance is returned on every predicate pass. */
public final class ClipCache {
    private static final Map<String, AnimationBuilder> BUILDERS = new HashMap<>();

    private ClipCache() {}

    public static synchronized AnimationBuilder get(String clip) {
        AnimationBuilder existing = BUILDERS.get(clip);
        if (existing != null) return existing;
        AnimationBuilder created = new AnimationBuilder().addAnimation(clip, ILoopType.EDefaultLoopTypes.LOOP);
        BUILDERS.put(clip, created);
        return created;
    }
}
