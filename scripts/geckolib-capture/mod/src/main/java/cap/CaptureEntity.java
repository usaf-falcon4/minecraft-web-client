package cap;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.level.Level;
import software.bernie.geckolib3.core.IAnimatable;
import software.bernie.geckolib3.core.PlayState;
import software.bernie.geckolib3.core.controller.AnimationController;
import software.bernie.geckolib3.core.event.predicate.AnimationEvent;
import software.bernie.geckolib3.core.manager.AnimationData;
import software.bernie.geckolib3.core.manager.AnimationFactory;

/** Living spike. The queue names the clip; this predicate plays that cached builder. */
public class CaptureEntity extends PathfinderMob implements IAnimatable {
    private final AnimationFactory factory = new AnimationFactory(this);
    private String appliedClip;

    public CaptureEntity(EntityType<? extends PathfinderMob> type, Level level) {
        super(type, level);
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Mob.createMobAttributes();
    }

    public CaptureModel model() {
        EntityType<?> type = getType();
        if (type == CaptureMod.BAT.get()) return CaptureModel.BAT;
        if (type == CaptureMod.BIKE.get()) return CaptureModel.BIKE;
        if (type == CaptureMod.CREEPER.get()) return CaptureModel.CREEPER;
        if (type == CaptureMod.EXTENDED.get()) return CaptureModel.EXTENDED;
        throw new IllegalStateException("no capture model for " + type);
    }

    @Override
    public void registerControllers(AnimationData data) {
        data.addAnimationController(new AnimationController<>(this, "controller", CaptureSession.transitionTicks(), this::predicate));
    }

    private PlayState predicate(AnimationEvent<CaptureEntity> event) {
        String clip = CaptureSession.clip();
        if (clip == null) return PlayState.STOP;
        if (!clip.equals(appliedClip)) {
            appliedClip = clip;
            event.getController().transitionLengthTicks = CaptureSession.transitionTicks();
        }
        event.getController().setAnimation(ClipCache.get(clip));
        return PlayState.CONTINUE;
    }

    @Override
    public AnimationFactory getFactory() {
        return factory;
    }
}
