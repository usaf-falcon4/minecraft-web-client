package reference;

import cpw.mods.fml.common.FMLCommonHandler;
import cpw.mods.fml.common.Loader;
import cpw.mods.fml.common.Mod;
import cpw.mods.fml.common.ModContainer;
import cpw.mods.fml.common.event.FMLInitializationEvent;
import cpw.mods.fml.common.eventhandler.SubscribeEvent;
import cpw.mods.fml.common.gameevent.TickEvent;
import com.google.gson.Gson;
import java.io.*;
import java.lang.reflect.*;
import java.util.*;

@Mod(modid="parityreferenceobserver", name="Parity Reference Observer", version="1")
public class ReferenceObserver {
    private boolean started, recorded;
    private volatile boolean readyToClose;
    private int ticks;
    private int actionTicks, x, y, z;
    private Object originalBlock;
    private final Map<String,Object> action = new TreeMap<>();
    private static Class<?> type(String name) throws Exception { return Class.forName(name); }
    private static Object call(Object target, String name, Object... args) throws Exception {
        Class<?> clazz = target instanceof Class ? (Class<?>)target : target.getClass();
        for (Method m : clazz.getMethods()) {
            if (!m.getName().equals(name) || m.getParameterTypes().length != args.length) continue;
            try { return m.invoke(target instanceof Class ? null : target, args); }
            catch (IllegalArgumentException wrongOverload) { continue; }
        }
        throw new NoSuchMethodException(clazz.getName()+"."+name);
    }
    private static Object field(Object obj, String name) throws Exception {
        Class<?> clazz = obj instanceof Class ? (Class<?>)obj : obj.getClass();
        Field f = clazz.getField(name);
        return f.get(obj instanceof Class ? null : obj);
    }
    private static Object registry(String kind) throws Exception {
        return call(type("cpw.mods.fml.common.registry.GameData"),"get"+kind+"Registry");
    }
    private static Map<String,Integer> entries(String kind) throws Exception {
        Object reg = registry(kind);
        Map<String,Integer> result = new TreeMap<>();
        Method getId=reg.getClass().getMethod("getId",String.class);
        for (Object k : (Set<?>)call(reg,"func_148742_b"))
            result.put(k.toString(), (Integer)getId.invoke(reg,k.toString()));
        return result;
    }
    private static Object stack(Object obj) throws Exception {
        if (obj == null) return null;
        if (obj instanceof List) {
            List<Object> alternatives = new ArrayList<>();
            for (Object s : (List<?>)obj) alternatives.add(stack(s));
            return alternatives;
        }
        Object item = call(obj,"func_77973_b");
        return Arrays.asList(call(registry("Item"),"func_148750_c",item),
                             call(obj,"func_77960_j"),field(obj,"field_77994_a"));
    }
    private static List<Object> recipes() throws Exception {
        Object manager=call(type("net.minecraft.item.crafting.CraftingManager"),"func_77594_a");
        List<Object> rows = new ArrayList<>();
        for(Object recipe : (List<?>)call(manager,"func_77592_b")) {
            Map<String,Object> row=new LinkedHashMap<>();
            String cls=recipe.getClass().getName();
            row.put("class",cls);
            try {
                row.put("output",stack(call(recipe,"func_77571_b")));
                Object input = null;
                if (cls.equals("net.minecraft.item.crafting.ShapedRecipes")) {
                    input=field(recipe,"field_77574_d");
                    row.put("width",field(recipe,"field_77576_b"));
                    row.put("height",field(recipe,"field_77577_c"));
                } else if (cls.equals("net.minecraft.item.crafting.ShapelessRecipes"))
                    input=field(recipe,"field_77579_b");
                else if (cls.equals("net.minecraftforge.oredict.ShapedOreRecipe") ||
                         cls.equals("net.minecraftforge.oredict.ShapelessOreRecipe"))
                    input=call(recipe,"getInput");
                if(input != null) {
                    List<Object> slots=new ArrayList<>();
                    Iterable<?> ingredients=input instanceof Object[] ? Arrays.asList((Object[])input) : (List<?>)input;
                    for(Object s : ingredients) slots.add(stack(s));
                    row.put("slots",slots);
                }
            } catch(Exception e) { row.put("partial",e.getClass().getSimpleName()); }
            rows.add(row);
        }
        return rows;
    }
    private static void write(String name, Object obj) throws Exception {
        try(Writer out=new OutputStreamWriter(new FileOutputStream("reference-"+name+".json"),"UTF-8")) {
            new Gson().toJson(obj,out);
        }
    }
    @Mod.EventHandler public void init(FMLInitializationEvent e) {
        FMLCommonHandler.instance().bus().register(this);
    }
    @SubscribeEvent public void client(TickEvent.ClientTickEvent e) {
        if(readyToClose && e.phase == TickEvent.Phase.END) {
            readyToClose=false;
            try {
                Object mc=call(type("net.minecraft.client.Minecraft"),"func_71410_x");
                call(field(mc,"field_71441_e"),"func_72882_A");
                call(mc,"func_71403_a",(Object)null);
                call(mc,"func_147108_a",type("net.minecraft.client.gui.GuiMainMenu").newInstance());
                call(mc,"func_71400_g");
            } catch(Throwable t) { t.printStackTrace(); }
            return;
        }
        if(e.phase != TickEvent.Phase.END) return;
        if(started) {
            try {
                Object mc=call(type("net.minecraft.client.Minecraft"),"func_71410_x");
                Object player=field(mc,"field_71439_g"), world=field(mc,"field_71441_e");
                if(player==null || world==null || actionTicks++ < 60 || actionTicks>240) return;
                if(originalBlock==null) {
                    x=(int)Math.floor((Double)field(player,"field_70165_t"));
                    z=(int)Math.floor((Double)field(player,"field_70161_v"));
                    y=(int)Math.floor((Double)field(field(player,"field_70121_D"),"field_72338_b")-0.01);
                    originalBlock=call(world,"func_147439_a",x,y,z);
                    action.put("target",Arrays.asList(x,y,z));
                    action.put("block",call(registry("Block"),"func_148750_c",originalBlock));
                    action.put("before",inventory(player));
                    call(field(mc,"field_71442_b"),"func_78743_b",x,y,z,1);
                }
                if(originalBlock.equals(call(world,"func_147439_a",x,y,z))) {
                    call(player,"func_71038_i");
                    call(field(mc,"field_71442_b"),"func_78759_c",x,y,z,1);
                }
            } catch(Throwable t) { actionTicks=241; t.printStackTrace(); }
            return;
        }
        started=true;
        try {
            Map<String,String> mods=new TreeMap<>();
            for(ModContainer mod:Loader.instance().getActiveModList()) mods.put(mod.getModId(),mod.getVersion());
            write("mods",mods);
            write("items",entries("Item"));
            write("blocks",entries("Block"));
            write("recipes",recipes());
            Class<?> dims=type("net.minecraftforge.common.DimensionManager");
            Map<Integer,Object> dimensions=new TreeMap<>();
            for(Integer id:(Integer[])call(dims,"getStaticDimensionIDs"))
                dimensions.put(id,call(dims,"getProviderType",id));
            write("dimensions",dimensions);
            Object mc=call(type("net.minecraft.client.Minecraft"),"func_71410_x");
            Class<?> settings=type("net.minecraft.world.WorldSettings");
            Class<?> mode=type("net.minecraft.world.WorldSettings$GameType");
            Class<?> wt=type("net.minecraft.world.WorldType");
            Object ws=settings.getConstructor(long.class,mode,boolean.class,boolean.class,wt)
                .newInstance(20261128L,field(mode,"SURVIVAL"),true,false,field(wt,"field_77137_b"));
            call(mc,"func_71371_a","VoltzReference","VoltzReference",ws);
        } catch(Throwable t) { t.printStackTrace(); }
    }
    private static List<Object> inventory(Object player) throws Exception {
        List<Object> inventory = new ArrayList<>();
        Object[] slots=(Object[])field(field(player,"field_71071_by"),"field_70462_a");
        for(int i=0;i<slots.length;i++) if(slots[i]!=null)
            inventory.add(Arrays.asList(i,stack(slots[i])));
        return inventory;
    }
    @SubscribeEvent public void server(TickEvent.ServerTickEvent e) {
        if(recorded || e.phase != TickEvent.Phase.END || ++ticks < 360) return;
        recorded=true;
        try {
            Object world=call(type("net.minecraftforge.common.DimensionManager"),"getWorld",0);
            Object info=call(world,"func_72912_H");
            Map<String,Object> result=new TreeMap<>();
            result.put("seed",call(world,"func_72905_C"));
            result.put("mode",call(info,"func_76077_q").toString());
            result.put("spawn",Arrays.asList(call(info,"func_76079_c"),call(info,"func_76075_d"),call(info,"func_76074_e")));
            result.put("worldTime",call(world,"func_72820_D"));
            write("world",result);
            write("world-recipes",recipes());
            Class<?> dims=type("net.minecraftforge.common.DimensionManager");
            Map<Integer,Object> dimensions=new TreeMap<>();
            for(Integer id:(Integer[])call(dims,"getStaticDimensionIDs"))
                dimensions.put(id,call(dims,"getProviderType",id));
            write("world-dimensions",dimensions);
            Map<String,Object> ores=new TreeMap<>();
            Class<?> ore=type("net.minecraftforge.oredict.OreDictionary");
            for(String name:(String[])call(ore,"getOreNames"))
                ores.put(name,stack(call(ore,"getOres",name)));
            write("ores",ores);
            Object furnace=call(type("net.minecraft.item.crafting.FurnaceRecipes"),"func_77602_a");
            List<Object> smelting=new ArrayList<>();
            for(Map.Entry<?,?> pair:((Map<?,?>)call(furnace,"func_77599_b")).entrySet())
                smelting.add(Arrays.asList(stack(pair.getKey()),stack(pair.getValue())));
            write("smelting",smelting);
            Object players=field(world,"field_73010_i");
            if(!((List<?>)players).isEmpty()){
                Map<String,Object> observation=new TreeMap<>(action);
                observation.put("after",inventory(((List<?>)players).get(0)));
                Object block=call(world,"func_147439_a",x,y,z);
                observation.put("resultBlock",call(registry("Block"),"func_148750_c",block));
                write("action",observation);
            }
            call(world,"func_73044_a",true,null);
            readyToClose=true;
        } catch(Throwable t) { t.printStackTrace(); }
    }
}
