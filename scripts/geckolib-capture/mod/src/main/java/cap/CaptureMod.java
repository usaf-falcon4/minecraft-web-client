package cap;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraftforge.event.entity.EntityAttributeCreationEvent;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import net.minecraftforge.client.event.EntityRenderersEvent;

@Mod(CaptureMod.MODID)
public class CaptureMod {
    public static final String MODID = "geckolibcapture";
    public static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, MODID);
    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, MODID);
    public static final DeferredRegister<BlockEntityType<?>> BLOCK_ENTITIES = DeferredRegister.create(ForgeRegistries.BLOCK_ENTITY_TYPES, MODID);

    public static final RegistryObject<EntityType<CaptureEntity>> BAT = entity("bat_capture");
    public static final RegistryObject<EntityType<CaptureEntity>> BIKE = entity("bike_capture");
    public static final RegistryObject<EntityType<CaptureEntity>> CREEPER = entity("creeper_capture");
    public static final RegistryObject<EntityType<CaptureEntity>> EXTENDED = entity("extended_capture");
    public static final RegistryObject<Block> BOTARIUM_BLOCK = BLOCKS.register("botarium_capture", BotariumCaptureBlock::new);
    public static final RegistryObject<BlockEntityType<BotariumCaptureBlockEntity>> BOTARIUM_BE = BLOCK_ENTITIES.register("botarium_capture",
            () -> BlockEntityType.Builder.of(BotariumCaptureBlockEntity::new, BOTARIUM_BLOCK.get()).build(null));

    public CaptureMod() {
        IEventBus bus = FMLJavaModLoadingContext.get().getModEventBus();
        ENTITIES.register(bus);
        BLOCKS.register(bus);
        BLOCK_ENTITIES.register(bus);
        bus.addListener(this::onAttributes);
        bus.addListener(this::onRenderers);
    }

    private static RegistryObject<EntityType<CaptureEntity>> entity(String path) {
        return ENTITIES.register(path, () -> EntityType.Builder.of(CaptureEntity::new, MobCategory.MISC)
                .sized(0.6F, 1.8F)
                .clientTrackingRange(64)
                .build(MODID + ":" + path));
    }

    private void onAttributes(EntityAttributeCreationEvent event) {
        event.put(BAT.get(), CaptureEntity.createAttributes().build());
        event.put(BIKE.get(), CaptureEntity.createAttributes().build());
        event.put(CREEPER.get(), CaptureEntity.createAttributes().build());
        event.put(EXTENDED.get(), CaptureEntity.createAttributes().build());
    }

    private void onRenderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerEntityRenderer(BAT.get(), CaptureRenderer::new);
        event.registerEntityRenderer(BIKE.get(), CaptureRenderer::new);
        event.registerEntityRenderer(CREEPER.get(), CaptureRenderer::new);
        event.registerEntityRenderer(EXTENDED.get(), CaptureRenderer::new);
        event.registerBlockEntityRenderer(BOTARIUM_BE.get(), BotariumCaptureRenderer::new);
    }
}
