package cap;

import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.resources.ResourceLocation;
import software.bernie.geckolib3.core.AnimationState;
import software.bernie.geckolib3.core.controller.AnimationController;
import software.bernie.geckolib3.core.event.predicate.AnimationEvent;
import software.bernie.geckolib3.core.manager.AnimationData;
import software.bernie.geckolib3.model.AnimatedGeoModel;
import software.bernie.geckolib3.renderers.geo.GeoEntityRenderer;

public class CaptureRenderer extends GeoEntityRenderer<CaptureEntity> {
    public CaptureRenderer(EntityRendererProvider.Context ctx) {
        super(ctx, new Model());
    }

    public static class Model extends AnimatedGeoModel<CaptureEntity> {
        @Override
        public void setCustomAnimations(CaptureEntity entity, int uniqueID, AnimationEvent customPredicate) {
            super.setCustomAnimations(entity, uniqueID, customPredicate);
            AnimationData data = entity.getFactory().getOrCreateAnimationData(uniqueID);
            AnimationController<?> controller = data.getAnimationControllers().get("controller");
            AnimationState state = controller == null ? AnimationState.Stopped : controller.getAnimationState();
            double tick = customPredicate == null ? data.tick : customPredicate.getAnimationTick();
            CaptureLog.tick(entity.model().id(), CaptureSession.clip(), tick, getAnimationProcessor().getModelRendererList(), state);
        }

        @Override
        public ResourceLocation getModelResource(CaptureEntity entity) {
            return entity.model().modelResource();
        }

        @Override
        public ResourceLocation getTextureResource(CaptureEntity entity) {
            return entity.model().textureResource();
        }

        @Override
        public ResourceLocation getAnimationResource(CaptureEntity entity) {
            return entity.model().animationResource();
        }
    }
}
