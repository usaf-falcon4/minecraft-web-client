package cap;

import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;

/** One spike subject. Resources stay in the geckolib3 jar; this mod does not copy them. */
public enum CaptureModel {
    BAT("bat_capture", "geo/bat.geo.json", "textures/model/entity/bat.png", "animations/bat.animation.json", false),
    BIKE("bike_capture", "geo/bike.geo.json", "textures/model/entity/bike.png", "animations/bike.animation.json", false),
    CREEPER("creeper_capture", "geo/creeper.geo.json", "textures/model/entity/creeper.png", "animations/creeper.animation.json", false),
    EXTENDED("extended_capture", "geo/extendedrendererentity.geo.json", "textures/entity/extendedrendererentity.png", "animations/extendedrendererentity.animation.json", false),
    BOTARIUM("botarium_capture", "geo/botarium.geo.json", "textures/block/botarium.png", "animations/botarium.animation.json", true);

    public final String path;
    public final String geo;
    public final String texture;
    public final String animation;
    public final boolean block;

    CaptureModel(String path, String geo, String texture, String animation, boolean block) {
        this.path = path;
        this.geo = geo;
        this.texture = texture;
        this.animation = animation;
        this.block = block;
    }

    public String id() {
        return CaptureMod.MODID + ":" + path;
    }

    public ResourceLocation modelResource() {
        return new ResourceLocation("geckolib3", geo);
    }

    public ResourceLocation textureResource() {
        return new ResourceLocation("geckolib3", texture);
    }

    public ResourceLocation animationResource() {
        return new ResourceLocation("geckolib3", animation);
    }

    public static CaptureModel byId(String id) {
        for (CaptureModel model : values()) {
            if (model.id().equals(id)) return model;
        }
        return null;
    }

    public EntityType<CaptureEntity> entityType() {
        return switch (this) {
            case BAT -> CaptureMod.BAT.get();
            case BIKE -> CaptureMod.BIKE.get();
            case CREEPER -> CaptureMod.CREEPER.get();
            case EXTENDED -> CaptureMod.EXTENDED.get();
            case BOTARIUM -> throw new IllegalStateException("botarium is a block");
        };
    }
}
