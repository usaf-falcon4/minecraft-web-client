package cap;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.block.entity.BlockEntity;
import software.bernie.geckolib3.core.AnimationState;
import software.bernie.geckolib3.core.controller.AnimationController;
import software.bernie.geckolib3.core.event.predicate.AnimationEvent;
import software.bernie.geckolib3.core.manager.AnimationData;
import software.bernie.geckolib3.model.AnimatedGeoModel;
import software.bernie.geckolib3.renderers.geo.GeoBlockRenderer;

public class BotariumCaptureRenderer extends GeoBlockRenderer<BotariumCaptureBlockEntity> {
    public BotariumCaptureRenderer(BlockEntityRendererProvider.Context ctx) {
        super(ctx, new Model());
    }

    /** The production GeckoLib jar implements this under its obfuscated name, so the dev compile needs the bridge. */
    @Override
    public void render(BlockEntity entity, float partialTick, PoseStack poseStack, MultiBufferSource buffer, int packedLight, int packedOverlay) {
        if (entity instanceof BotariumCaptureBlockEntity block) {
            super.render(block, partialTick, poseStack, buffer, packedLight);
        }
    }

    public static class Model extends AnimatedGeoModel<BotariumCaptureBlockEntity> {
        @Override
        public void setCustomAnimations(BotariumCaptureBlockEntity entity, int uniqueID, AnimationEvent customPredicate) {
            super.setCustomAnimations(entity, uniqueID, customPredicate);
            AnimationData data = entity.getFactory().getOrCreateAnimationData(uniqueID);
            AnimationController<?> controller = data.getAnimationControllers().get("controller");
            AnimationState state = controller == null ? AnimationState.Stopped : controller.getAnimationState();
            double tick = customPredicate == null ? data.tick : customPredicate.getAnimationTick();
            CaptureLog.tick(CaptureModel.BOTARIUM.id(), CaptureSession.clip(), tick, getAnimationProcessor().getModelRendererList(), state);
        }

        @Override
        public ResourceLocation getModelResource(BotariumCaptureBlockEntity animatable) {
            return CaptureModel.BOTARIUM.modelResource();
        }

        @Override
        public ResourceLocation getTextureResource(BotariumCaptureBlockEntity animatable) {
            return CaptureModel.BOTARIUM.textureResource();
        }

        @Override
        public ResourceLocation getAnimationResource(BotariumCaptureBlockEntity animatable) {
            return CaptureModel.BOTARIUM.animationResource();
        }
    }
}
