package reference;

import com.google.gson.Gson;
import io.netty.buffer.Unpooled;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.zip.GZIPOutputStream;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.Ingredient;
import net.minecraft.world.item.crafting.Recipe;
import net.minecraft.world.item.crafting.RecipeSerializer;
import net.minecraft.world.item.crafting.ShapedRecipe;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.server.ServerStartedEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.registries.ForgeRegistries;

@Mod("parityrecipeobserver")
public final class RecipeObserver {
    public RecipeObserver() {
        MinecraftForge.EVENT_BUS.addListener(this::onStarted);
    }

    private static String hash(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    private static Map<String, Object> stack(ItemStack value) throws Exception {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("item", ForgeRegistries.ITEMS.getKey(value.m_41720_()).toString());
        out.put("count", value.m_41613_());
        if (value.m_41783_() != null) {
            out.put("snbtSha256", hash(value.m_41783_().toString().getBytes(StandardCharsets.UTF_8)));
        }
        return out;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static Map<String, Object> recipe(Recipe<?> recipe) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("type", String.valueOf(ForgeRegistries.RECIPE_TYPES.getKey(recipe.m_6671_())));
        out.put("serializer", String.valueOf(ForgeRegistries.RECIPE_SERIALIZERS.getKey(recipe.m_7707_())));
        try {
            out.put("preview", stack(recipe.m_8043_()));
            if (recipe instanceof ShapedRecipe shaped) {
                out.put("width", shaped.m_44220_());
                out.put("height", shaped.m_44221_());
            }
            List<Object> slots = new ArrayList<>();
            for (Ingredient ingredient : recipe.m_7527_()) {
                List<Object> alternatives = new ArrayList<>();
                for (ItemStack value : ingredient.m_43908_()) {
                    alternatives.add(stack(value));
                }
                slots.add(alternatives);
            }
            out.put("slots", slots);
        } catch (Exception e) {
            out.put("previewOrSlotsError", e.getClass().getName());
        }
        FriendlyByteBuf buffer = new FriendlyByteBuf(Unpooled.buffer());
        try {
            ((RecipeSerializer) recipe.m_7707_()).m_6178_(buffer, recipe);
            byte[] encoded = new byte[buffer.readableBytes()];
            buffer.getBytes(buffer.readerIndex(), encoded);
            out.put("wireSha256", hash(encoded));
        } catch (Exception e) {
            out.put("wireError", e.getClass().getName());
        } finally {
            buffer.release();
        }
        return out;
    }

    private static <T> Map<String, Object> registry(Registry<T> registry) {
        Map<String, Object> tags = new TreeMap<>();
        registry.m_203612_().forEach(pair -> {
            List<String> ids = new ArrayList<>();
            for (var member : pair.getSecond()) {
                ids.add(String.valueOf(registry.m_7981_(member.m_203334_())));
            }
            tags.put(pair.getFirst().f_203868_().toString(), ids);
        });
        return Map.of("keys", registry.m_6566_().stream().map(Object::toString).sorted().toList(), "tags", tags);
    }

    private static Map<String, Object> resources(MinecraftServer server) throws Exception {
        Map<String, Object> result = new TreeMap<>();
        var stacks = server.m_177941_().m_214160_("recipes", key -> key.toString().endsWith(".json"));
        for (var entry : stacks.entrySet()) {
            List<Object> layers = new ArrayList<>();
            for (Resource resource : entry.getValue()) {
                try (InputStream stream = resource.m_215507_()) {
                    layers.add(Map.of("pack", resource.m_215506_(), "sha256", hash(stream.readAllBytes())));
                }
            }
            result.put(entry.getKey().toString(), layers);
        }
        return result;
    }

    private void onStarted(ServerStartedEvent event) {
        MinecraftServer server = event.getServer();
        Path temp = Path.of("parity-server-reference.json.gz.partial");
        try {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("schema", 1);
            out.put("hook", "ServerStartedEvent");
            out.put("seed", server.m_129783_().m_7328_());
            out.put("selectedPacks", server.m_129891_().m_10523_());
            Map<String, Object> regs = new TreeMap<>();
            for (RegistryAccess.RegistryEntry<?> entry : server.m_206579_().m_206193_().toList()) {
                regs.put(entry.f_206233_().m_135782_().toString(), registry(entry.f_206234_()));
            }
            out.put("registries", regs);
            Map<String, Object> recipes = new TreeMap<>();
            for (Recipe<?> r : server.m_129894_().m_44051_()) {
                if (recipes.put(r.m_6423_().toString(), recipe(r)) != null) {
                    throw new IOException("Duplicate recipe ID " + r.m_6423_());
                }
            }
            out.put("recipes", recipes);
            out.put("recipeResourceLayers", resources(server));
            try (var writer = new OutputStreamWriter(new GZIPOutputStream(Files.newOutputStream(temp)), StandardCharsets.UTF_8)) {
                new Gson().toJson(out, writer);
            }
            Files.move(temp, Path.of("parity-server-reference.json.gz"), StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
