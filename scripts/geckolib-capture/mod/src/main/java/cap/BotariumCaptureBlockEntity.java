package cap;

import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import software.bernie.geckolib3.core.IAnimatable;
import software.bernie.geckolib3.core.PlayState;
import software.bernie.geckolib3.core.controller.AnimationController;
import software.bernie.geckolib3.core.event.predicate.AnimationEvent;
import software.bernie.geckolib3.core.manager.AnimationData;
import software.bernie.geckolib3.core.manager.AnimationFactory;

/** Block spike for botarium. The clip still comes from the client queue. */
public class BotariumCaptureBlockEntity extends BlockEntity implements IAnimatable {
    private final AnimationFactory factory = new AnimationFactory(this);
    private String appliedClip;

    public BotariumCaptureBlockEntity(BlockPos pos, BlockState state) {
        super(CaptureMod.BOTARIUM_BE.get(), pos, state);
    }

    @Override
    public void registerControllers(AnimationData data) {
        data.addAnimationController(new AnimationController<>(this, "controller", CaptureSession.transitionTicks(), this::predicate));
    }

    private PlayState predicate(AnimationEvent<BotariumCaptureBlockEntity> event) {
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
