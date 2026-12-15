import { LAYER_ONE_BLOCKS } from './models';

export interface ModFile {
  path: string;
  language: 'java' | 'json' | 'gradle' | 'yaml' | 'markdown' | 'properties' | 'batch' | 'shell';
  category: 'build' | 'java' | 'assets' | 'worldgen';
  content: string;
}

export const MOD_METADATA = {
  modId: 'mine_cu',
  modName: 'Mine:CU',
  mcVersion: '1.21.1',
  loader: 'Fabric',
  loaderVersion: '0.16.7',
  fabricApiVersion: '0.107.0+1.21.1',
  yarnMappings: '1.21.1+build.3',
  loomVersion: '1.8-SNAPSHOT',
  gradleVersion: '8.10.2',
  javaVersion: '21',
  group: 'com.minecu',
};

export function generateModProjectFiles(): ModFile[] {
  const files: ModFile[] = [];

  // 1. GitHub Actions CI build workflow
  files.push({
    path: '.github/workflows/build.yml',
    language: 'yaml',
    category: 'build',
    content: `name: Build Fabric Mod

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Determine Mod Version
        run: |
          PATCH="\${{ github.run_number }}"
          MOD_VER="1.0.\${PATCH}"
          if [ "\${{ github.event_name }}" != "pull_request" ]; then
            while git ls-remote --tags origin "refs/tags/v\${MOD_VER}" 2>/dev/null | grep -q .; do
              PATCH=\$((PATCH + 1))
              MOD_VER="1.0.\${PATCH}"
            done
          fi
          echo "MOD_VERSION=\${MOD_VER}" >> "\$GITHUB_ENV"

      - name: Set up JDK 21
        uses: actions/setup-java@v4
        with:
          java-version: '21'
          distribution: 'temurin'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'

      - name: Build Mod JAR
        run: gradle build --no-daemon -PmodVersion="\${{ env.MOD_VERSION }}" -PgithubRepo="\${{ github.repository }}"

      - name: Upload Mod JAR Artifact
        uses: actions/upload-artifact@v4
        with:
          name: mine-cu-\${{ env.MOD_VERSION }}-fabric-1.21.1
          path: build/libs/*.jar

      - name: Publish Versioned Release
        if: github.event_name == 'workflow_dispatch' || (github.event_name == 'push' && github.ref_name == github.event.repository.default_branch)
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          TAG="v\${{ env.MOD_VERSION }}"
          if gh release view "\${TAG}" >/dev/null 2>&1; then
            gh release upload "\${TAG}" build/libs/*.jar --clobber
          else
            gh release create "\${TAG}" build/libs/*.jar \\
              --target "\${{ github.sha }}" \\
              --title "Mine:CU \${TAG}" \\
              --notes "Автозбірка Fabric мода Mine:CU (1.21.1) версії \${TAG}." \\
              --latest
          fi
`,
  });

  // 2. Gradle configuration
  files.push({
    path: 'gradle.properties',
    language: 'properties',
    category: 'build',
    content: `# Done to increase the memory available to gradle.
org.gradle.jvmargs=-Xmx2G
org.gradle.parallel=true

# Fabric Properties
minecraft_version=1.21.1
yarn_mappings=1.21.1+build.3
loader_version=0.16.7
loom_version=1.8-SNAPSHOT

# Mod Properties
mod_version=1.0.0
maven_group=com.minecu
archives_base_name=mine_cu
github_repo=larinartom0-pixel/mcu

# Dependencies
fabric_version=0.107.0+1.21.1
`,
  });

  files.push({
    path: 'settings.gradle',
    language: 'gradle',
    category: 'build',
    content: `pluginManagement {
	repositories {
		maven {
			name = 'Fabric'
			url = 'https://maven.fabricmc.net/'
		}
		mavenCentral()
		gradlePluginPortal()
	}
}
`,
  });

  files.push({
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    category: 'build',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  });

  files.push({
    path: 'build.gradle',
    language: 'gradle',
    category: 'build',
    content: `plugins {
	id 'fabric-loom' version "\${loom_version}"
	id 'maven-publish'
}

version = project.hasProperty('modVersion') ? project.property('modVersion') : project.mod_version
group = project.maven_group

base {
	archivesName = project.archives_base_name
}

repositories {
}

loom {
	splitEnvironmentSourceSets()

	mods {
		"mine_cu" {
			sourceSet sourceSets.main
			sourceSet sourceSets.client
		}
	}
}

dependencies {
	minecraft "com.mojang:minecraft:\${project.minecraft_version}"
	mappings "net.fabricmc:yarn:\${project.yarn_mappings}:v2"
	modImplementation "net.fabricmc:fabric-loader:\${project.loader_version}"
	modImplementation "net.fabricmc.fabric-api:fabric-api:\${project.fabric_version}"
}

processResources {
	def resolvedRepo = (project.findProperty('githubRepo') ?: project.findProperty('github_repo') ?: "").toString()
	inputs.property "version", project.version
	inputs.property "github_repo", resolvedRepo

	filesMatching("fabric.mod.json") {
		expand(
			"version": project.version,
			"github_repo": resolvedRepo
		)
	}
}

tasks.withType(JavaCompile).configureEach {
	it.options.release = 21
}

java {
	withSourcesJar()

	sourceCompatibility = JavaVersion.VERSION_21
	targetCompatibility = JavaVersion.VERSION_21
}

jar {
	from("LICENSE") {
		rename { "\${it}_\${project.archivesBaseName}"}
	}
}
`,
  });

  files.push({
    path: 'build_mod.bat',
    language: 'batch',
    category: 'build',
    content: `@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ==================================================
echo   Mine:CU - Fabric 1.21.1 PC Builder
echo ==================================================
echo.

set "JDK21_HOME="
for /f "usebackq delims=" %%P in (\`powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=@(); if($env:JAVA_HOME){$c+=$env:JAVA_HOME}; $w=Get-Command javac.exe -ErrorAction SilentlyContinue; if($w){$c+=(Split-Path (Split-Path $w.Source))}; $roots=@('C:\\Program Files\\Eclipse Adoptium','C:\\Program Files\\Java','C:\\Program Files\\Microsoft','C:\\Program Files\\Amazon Corretto','C:\\Program Files\\Zulu','C:\\Program Files\\BellSoft',($env:LOCALAPPDATA+'\\Programs\\Eclipse Adoptium'),($env:USERPROFILE+'\\.jdks')); foreach($r in $roots){if(Test-Path $r){Get-ChildItem $r -Directory -ErrorAction SilentlyContinue | ForEach-Object{$c+=$_.FullName}}}; foreach($d in ($c | Select-Object -Unique)){$jc=Join-Path $d 'bin\\javac.exe'; $jv=Join-Path $d 'bin\\java.exe'; if((Test-Path $jc) -and (Test-Path $jv)){$o=(& $jv -version 2>&1) -join ' '; if($o -match 'version\\D+(\\d+)(?:\\.(\\d+))?'){$m=if($matches[1]-eq'1' -and $matches[2]){[int]$matches[2]}else{[int]$matches[1]}; if($m -ge 21){Write-Output $d; break}}}}" \`) do (
    set "JDK21_HOME=%%P"
)

if not defined JDK21_HOME (
    echo [ERROR] Java 21 JDK not found on this PC.
    echo You currently have an older Java ^(like Java 8^) or no JDK 21 installed.
    echo Minecraft 1.21.1 Fabric requires JDK 21.
    echo.
    echo Download Temurin JDK 21 ^(Windows x64 .msi^):
    echo   https://adoptium.net/temurin/releases/?version=21
    echo.
    echo After installing JDK 21, run build_mod.bat again.
    pause
    exit /b 1
)

set "JAVA_HOME=!JDK21_HOME!"
set "PATH=!JAVA_HOME!\\bin;!PATH!"
echo [INFO] Using JDK: !JAVA_HOME!

set "GRADLE_CMD="
where gradle >nul 2>nul
if not errorlevel 1 (
    set "GRADLE_CMD=gradle"
)

if "%GRADLE_CMD%"=="" (
    set "LOCAL_GRADLE=%~dp0.gradle-portable\\gradle-8.10.2\\bin\\gradle.bat"
    if not exist "!LOCAL_GRADLE!" (
        echo [INFO] Local Gradle not found. Downloading Gradle 8.10.2 portable...
        if not exist "%~dp0.gradle-portable" mkdir "%~dp0.gradle-portable"
        powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -Uri 'https://services.gradle.org/distributions/gradle-8.10.2-bin.zip' -OutFile '%~dp0.gradle-portable\\gradle.zip'"
        if errorlevel 1 (
            echo [ERROR] Failed to download Gradle. Check internet connection.
            pause
            exit /b 1
        )
        echo [INFO] Extracting Gradle 8.10.2...
        powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference = 'SilentlyContinue'; Expand-Archive -Path '%~dp0.gradle-portable\\gradle.zip' -DestinationPath '%~dp0.gradle-portable' -Force"
        del /q "%~dp0.gradle-portable\\gradle.zip" >nul 2>nul
    )
    set "GRADLE_CMD=!LOCAL_GRADLE!"
)

echo [INFO] Building Fabric mod JAR (first build may take 2-4 minutes)...
call "%GRADLE_CMD%" build --no-daemon -Dorg.gradle.java.home="!JAVA_HOME!"
if errorlevel 1 (
    echo.
    echo [ERROR] Build failed! Copy the error log above and send it for fixing.
    pause
    exit /b 1
)

if not exist "%~dp0output" mkdir "%~dp0output"
del /q "%~dp0output\\*.jar" >nul 2>nul
for %%F in ("%~dp0build\\libs\\*.jar") do (
    echo %%~nF | findstr /i /c:"-sources" >nul
    if errorlevel 1 (
        copy /y "%%~fF" "%~dp0output\\" >nul
        echo [SUCCESS] Mod JAR ready: output\\%%~nxF
    )
)

echo.
echo Put the JAR from "output\\" and Fabric API 1.21.1 into your mods/ folder.
pause
`,
  });

  files.push({
    path: 'build_mod.sh',
    language: 'shell',
    category: 'build',
    content: `#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v javac >/dev/null 2>&1; then
  echo "[ERROR] JDK 21 not found. Install Temurin JDK 21: https://adoptium.net/temurin/releases/?version=21"
  exit 1
fi

JAVA_VER=$(java -version 2>&1 | awk -F '"' '/version/ {print $2}' | awk -F. '{print ($1 == "1" ? $2 : $1)}')
if [ "\${JAVA_VER:-0}" -lt 21 ]; then
  echo "[ERROR] Found Java $JAVA_VER, but Minecraft 1.21.1 requires JDK 21: https://adoptium.net/temurin/releases/?version=21"
  exit 1
fi

GRADLE_BIN="gradle"
if ! command -v gradle >/dev/null 2>&1; then
  LOCAL_DIR=".gradle-portable/gradle-8.10.2"
  if [ ! -x "$LOCAL_DIR/bin/gradle" ]; then
    echo "[INFO] Downloading Gradle 8.10.2 portable..."
    mkdir -p .gradle-portable
    curl -fL "https://services.gradle.org/distributions/gradle-8.10.2-bin.zip" -o .gradle-portable/gradle.zip
    unzip -q -o .gradle-portable/gradle.zip -d .gradle-portable
    rm -f .gradle-portable/gradle.zip
  fi
  GRADLE_BIN="$LOCAL_DIR/bin/gradle"
fi

"$GRADLE_BIN" build --no-daemon

mkdir -p output
rm -f output/*.jar
for f in build/libs/*.jar; do
  case "$f" in
    *-sources.jar) ;;
    *) cp "$f" output/ && echo "[SUCCESS] Mod JAR ready: output/$(basename "$f")" ;;
  esac
done
`,
  });

  files.push({
    path: 'README.md',
    language: 'markdown',
    category: 'build',
    content: `# Mine:CU (Fabric 1.21.1)

Каркас мода для перенесення Першого шару **Mine:CU** у Minecraft 1.21.1 (Fabric).

## Що вже входить у Етап 1
- **Шар 0 — Порожнеча з твоєю єдиною структурою** (\`mine_cu:layer_zero\`): повністю порожній вимір, у якому **один раз на світ** спавниться твоя власна структура з файлу \`src/main/resources/data/mine_cu/structure/layer_zero_lab.nbt\`, а гравець при першому вході у світ з'являється прямо всередині неї.
- **Шар 1 — Заросла печера** (\`mine_cu:layer_one\`): темний підземний вимір (\`Y=0..128\`) з печерним і зарослим сланцем.
- **Блоки Шару 0 та Шару 1**: \`cavern_slate\`, \`overgrown_slate\`, \`bunker_concrete\`, \`corroded_grate\`, \`geotree\`, \`pale_lichen_cluster\`, \`scavenge_crate\`, \`lab_tile\`, \`lab_hazard_trim\`, \`lab_glass\`, \`cracked_lab_glass\`, \`lab_console\`, \`lab_ceiling_lamp\`, \`vent_duct\`.
- **Предмети**: \`geofruit\` *(заготовка під майбутні механіки води/їжі)*, \`crude_bandage\`, \`rusty_scrap\`.

## Як підключити свою єдину структуру (Шар 0)
1. Побудуй у креативі свою лабораторію та збережи її через **Structure Block** (у полі імені напиши \`mine_cu:layer_zero_lab\`).
2. Скопіюй створений файл \`layer_zero_lab.nbt\` (з папки \`saves/<світ>/generated/mine_cu/structure/\`) у папку проєкту:
   \`src/main/resources/data/mine_cu/structure/layer_zero_lab.nbt\`
   *(порада: якщо поставиш всередині своєї структури один Structure Block у режимі Data — мод автоматично замінить його на повітря і заспавнить гравця точно на тому місці)*.
3. Запусти \`build_mod.bat\` — при створенні нового світу гравець одразу з'явиться у твоїй структурі, а навколо буде суцільна порожнеча!

## Швидка збірка на ПК (Windows / Linux / macOS)
1. Встанови **Java 21 (JDK 21)**, наприклад Adoptium Temurin 21.
2. Розпакуй архів у папку та запусти **\`build_mod.bat\`** (на Windows подвійним кліком) або \`./build_mod.sh\`.
3. Поклади \`.jar\` із \`output/\` та **Fabric API 1.21.1** у папку \`mods/\`.

## Команди для тесту в грі
- \`/minecu lab\` — телепорт у твою структуру Шару 0 (\`mine_cu:layer_zero\`)
- \`/minecu layer1\` — телепорт у Перший шар (\`mine_cu:layer_one\`)
`,
  });

  files.push({
    path: 'MECHANICS_TODO.md',
    language: 'markdown',
    category: 'build',
    content: `# Mine:CU — Нотатки по механіках і подальших етапах

Цей файл зберігає стан механік і плани на наступні кроки:

## 1. Вже реалізовано
- **Мінімалістичний HUD-лінії (\`InGameHudMixin\`)**: замість ванільних сердечок, окорочків, іконок броні та бульбашок кисню малюються чисті тонкі лінії (HP, Броня, Голод, Спрага, Кисень).
- **Система спраги / води (\`ThirstManager\`, \`ThirstState\`)**:
  - Шкала \`0..20\`, витрачається з часом і швидше під час бігу; при \`< 5\` не дає бігти, при \`0\` завдає шкоди від зневоднення.
  - Поповнення: **Гео-фрукт** (\`+6\` води + \`2\` ситості), **пляшка води** (\`+8\` води), або **ПКМ порожньою рукою по джерелу води** (\`+4\` води за ковток).
- **Гео-дерево (\`mine_cu:geotree\`)**: висота **2.5 блоки**, ламається рукою ~4 с, у виживанні дропає лише \`1..2 mine_cu:geofruit\` (без дюпу блока).

## 2. Подальші механіки виживання (Шар 0 і Шар 1)
- **Ящик припасів (\`scavenge_crate\`)**: при додаванні луту (\`rusty_scrap\`, \`crude_bandage\`) випадає лише лут без повернення блока ящика (або одноразовий контейнер без дюпу).
- **Блідий лишайник (\`pale_lichen_cluster\`)**: окремий лут/ефект при зборі без самодюпу.
- Розширена система **кровотеч і травм** (для \`crude_bandage\` та медикаментів).
- Генерація печер, **Гео-дерев** і **блідого лишайника** на \`overgrown_slate\` у Першому шарі.

## 3. Діалоги, тригери та моби
- Зчитування тегів із \`Structure Block (Data)\` / маркерів усередині \`layer_zero_lab.nbt\` (\`dialog_1\`, \`dialog_2\`, \`mob_...\`, \`to_layer_1\`).
- Темні силуети вчених із глітч-ефектом та складніші істоти з Blockbench.
`,
  });

  // 3. Fabric mod metadata & mixins
  files.push({
    path: 'src/main/resources/fabric.mod.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        schemaVersion: 1,
        id: 'mine_cu',
        version: '${version}',
        name: 'Mine:CU',
        description:
          'Layer 1 subterranean survival, custom 3D flora, structures, and trauma foundation for Minecraft 1.21.1.',
        authors: ['Mine:CU Team'],
        license: 'MIT',
        environment: '*',
        entrypoints: {
          main: ['com.minecu.MineCuMod'],
          client: ['com.minecu.MineCuClient'],
        },
        mixins: [
          'mine_cu.mixins.json',
          {
            config: 'mine_cu.client.mixins.json',
            environment: 'client',
          },
        ],
        depends: {
          fabricloader: '>=0.16.7',
          minecraft: '~1.21.1',
          java: '>=21',
          'fabric-api': '*',
        },
        custom: {
          'mine_cu:github_repo': '${github_repo}',
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/mine_cu.mixins.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        required: true,
        package: 'com.minecu.mixin',
        compatibilityLevel: 'JAVA_21',
        mixins: ['PotionItemMixin', 'SlotMixin', 'PlayerInventoryMixin', 'PlayerEntityMixin', 'HungerManagerMixin'],
        injectors: {
          defaultRequire: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/client/resources/mine_cu.client.mixins.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        required: true,
        package: 'com.minecu.mixin.client',
        compatibilityLevel: 'JAVA_21',
        client: [
          'InGameHudMixin',
          'MinecraftClientMixin',
          'HandledScreenMixin',
          'AbstractInventoryScreenMixin',
          'InventoryScreenMixin',
          'AbstractClientPlayerEntityMixin',
          'KeyboardInputMixin',
          'SoundSystemMixin',
          'TitleScreenMixin',
        ],
        injectors: {
          defaultRequire: 1,
        },
      },
      null,
      2
    ),
  });

  // 4. Java Sources
  files.push({
    path: 'src/main/java/com/minecu/MineCuMod.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu;

import com.minecu.MineCuMod;
import com.minecu.audio.Mp3PlayerManager;
import com.minecu.block.BearTrapBlock;
import com.minecu.character.CharacterPreset;
import com.minecu.character.CharacterState;
import com.minecu.health.BodyHealthManager;
import com.minecu.health.BodyPart;
import com.minecu.health.MedicalInspectManager;
import com.minecu.health.TraumaStumbleAccess;
import com.minecu.network.BandageWrapC2SPayload;
import com.minecu.network.BearTrapActionC2SPayload;
import com.minecu.network.BodyHealthSyncPayload;
import com.minecu.network.CharacterSelectC2SPayload;
import com.minecu.network.CharacterSyncPayload;
import com.minecu.network.CloseMedicalInspectC2SPayload;
import com.minecu.network.LegTraumaActionC2SPayload;
import com.minecu.network.Mp3BroadcastSyncPayload;
import com.minecu.network.Mp3PlayerActionC2SPayload;
import com.minecu.network.OpenBandageScreenPayload;
import com.minecu.network.OpenBearTrapScreenPayload;
import com.minecu.network.OpenMp3PlayerPayload;
import com.minecu.network.OpenSplintScreenPayload;
import com.minecu.network.PlayerStumbleSyncPayload;
import com.minecu.network.RequestPlayerSyncC2SPayload;
import com.minecu.network.TargetMedicalActionC2SPayload;
import com.minecu.network.TargetMedicalSyncPayload;
import com.minecu.network.ThirstSyncPayload;
import com.minecu.network.TraumaDebuffPayload;
import com.minecu.registry.ModBlocks;
import com.minecu.registry.ModFeatures;
import com.minecu.registry.ModItemGroups;
import com.minecu.registry.ModItems;
import com.minecu.registry.ModScreenHandlers;
import com.minecu.registry.ModSounds;
import com.minecu.registry.ModStatusEffects;
import com.minecu.survival.FlashlightManager;
import com.minecu.survival.ThirstManager;
import com.minecu.world.LabSpawnState;
import com.minecu.world.LayerOneWorldManager;
import com.minecu.world.LayerZeroLabBuilder;
import com.mojang.brigadier.arguments.FloatArgumentType;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.entity.event.v1.ServerEntityWorldChangeEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerLivingEntityEvents;
import net.fabricmc.fabric.api.entity.event.v1.ServerPlayerEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.event.player.AttackBlockCallback;
import net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents;
import net.fabricmc.fabric.api.event.player.UseEntityCallback;
import net.fabricmc.fabric.api.event.player.UseItemCallback;
import net.fabricmc.fabric.api.networking.v1.EntityTrackingEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.block.BlockState;
import net.minecraft.entity.ItemEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.network.packet.s2c.play.UpdateSelectedSlotS2CPacket;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.command.CommandManager;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.GameRules;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class MineCuMod implements ModInitializer {
	public static final String MOD_ID = "mine_cu";
	public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);
	private static final Map<UUID, Integer> PENDING_LAYER_ZERO_SPAWNS = new ConcurrentHashMap<>();

	@Override
	public void onInitialize() {
		ModBlocks.register();
		ModItems.register();
		ModItemGroups.register();
		ModFeatures.register();
		ModScreenHandlers.register();
		ModStatusEffects.register();
		ModSounds.register();

		PayloadTypeRegistry.playS2C().register(ThirstSyncPayload.ID, ThirstSyncPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(CharacterSyncPayload.ID, CharacterSyncPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(CharacterSelectC2SPayload.ID, CharacterSelectC2SPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(RequestPlayerSyncC2SPayload.ID, RequestPlayerSyncC2SPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(BodyHealthSyncPayload.ID, BodyHealthSyncPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(OpenBandageScreenPayload.ID, OpenBandageScreenPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(BandageWrapC2SPayload.ID, BandageWrapC2SPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(TraumaDebuffPayload.ID, TraumaDebuffPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(PlayerStumbleSyncPayload.ID, PlayerStumbleSyncPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(TargetMedicalSyncPayload.ID, TargetMedicalSyncPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(CloseMedicalInspectC2SPayload.ID, CloseMedicalInspectC2SPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(TargetMedicalActionC2SPayload.ID, TargetMedicalActionC2SPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(OpenSplintScreenPayload.ID, OpenSplintScreenPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(LegTraumaActionC2SPayload.ID, LegTraumaActionC2SPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(OpenMp3PlayerPayload.ID, OpenMp3PlayerPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(Mp3PlayerActionC2SPayload.ID, Mp3PlayerActionC2SPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(Mp3BroadcastSyncPayload.ID, Mp3BroadcastSyncPayload.CODEC);
		PayloadTypeRegistry.playS2C().register(OpenBearTrapScreenPayload.ID, OpenBearTrapScreenPayload.CODEC);
		PayloadTypeRegistry.playC2S().register(BearTrapActionC2SPayload.ID, BearTrapActionC2SPayload.CODEC);

		ServerPlayNetworking.registerGlobalReceiver(CharacterSelectC2SPayload.ID, (payload, context) -> {
			String requestedId = payload.characterId();
			ServerPlayerEntity player = context.player();
			MinecraftServer server = context.server();
			server.execute(() -> {
				CharacterPreset preset = CharacterPreset.byId(requestedId);
				if (preset == null) {
					return;
				}
				CharacterState.get(server).setCharacter(server, player, preset.id);
				broadcastCharacter(server, player.getUuid(), preset.id);
			});
		});

		ServerPlayNetworking.registerGlobalReceiver(RequestPlayerSyncC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			MinecraftServer server = context.server();
			server.execute(() -> {
				ThirstManager.sync(player);
				BodyHealthManager.sync(player);
				syncAllCharactersTo(server, player);
				CharacterState charState = CharacterState.get(server);
				String ownChar = charState.resolveCharacterId(server, player);
				if (ownChar != null && !ownChar.isEmpty()) {
					broadcastCharacter(server, player.getUuid(), ownChar);
				} else if (!PENDING_LAYER_ZERO_SPAWNS.containsKey(player.getUuid())) {
					ServerPlayNetworking.send(player, new CharacterSyncPayload(player.getUuid(), "", true));
				}
				for (ServerPlayerEntity other : server.getPlayerManager().getPlayerList()) {
					if (other instanceof TraumaStumbleAccess access && access.minecu$getStumbleTicks() > 0) {
						ServerPlayNetworking.send(player, new PlayerStumbleSyncPayload(other.getUuid(), access.minecu$getStumbleTicks()));
					}
				}
			});
		});

		ServerPlayNetworking.registerGlobalReceiver(BandageWrapC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			context.server().execute(() -> BodyHealthManager.onBandageWrap(player, payload));
		});

		ServerPlayNetworking.registerGlobalReceiver(CloseMedicalInspectC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			context.server().execute(() -> MedicalInspectManager.closeSession(player.getUuid()));
		});

		ServerPlayNetworking.registerGlobalReceiver(TargetMedicalActionC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			context.server().execute(() -> MedicalInspectManager.handleAction(player, payload));
		});

		ServerPlayNetworking.registerGlobalReceiver(LegTraumaActionC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			context.server().execute(() -> BodyHealthManager.onLegTraumaAction(player, payload));
		});

		ServerPlayNetworking.registerGlobalReceiver(Mp3PlayerActionC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			MinecraftServer server = context.server();
			server.execute(() -> Mp3PlayerManager.handleAction(server, player, payload));
		});

		ServerPlayNetworking.registerGlobalReceiver(BearTrapActionC2SPayload.ID, (payload, context) -> {
			ServerPlayerEntity player = context.player();
			MinecraftServer server = context.server();
			BlockPos pos = payload.pos();
			server.execute(() -> {
				if (player.isSpectator()
					|| player.squaredDistanceTo(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5) > 36.0) {
					return;
				}
				ServerWorld world = player.getServerWorld();
				BlockState state = world.getBlockState(pos);
				if (state.isOf(ModBlocks.BEAR_TRAP) && !state.get(BearTrapBlock.OPEN)) {
					BodyHealthManager.releaseBearTrapAt(server, pos);
					world.removeBlock(pos, false);
					ItemEntity drop = new ItemEntity(
						world,
						pos.getX() + 0.5,
						pos.getY() + 0.35,
						pos.getZ() + 0.5,
						new ItemStack(ModBlocks.BEAR_TRAP)
					);
					drop.setPickupDelay(5);
					world.spawnEntity(drop);
					world.playSound(null, pos, SoundEvents.BLOCK_IRON_TRAPDOOR_OPEN, SoundCategory.BLOCKS, 1.0F, 1.1F);
					player.sendMessage(Text.literal("§a[Mine:CU] Капкан відкрито та скинуто як предмет."), true);
				}
			});
		});

		UseEntityCallback.EVENT.register((player, world, hand, entity, hitResult) -> {
			if (!world.isClient() && hand == Hand.MAIN_HAND
				&& player instanceof ServerPlayerEntity inspector
				&& entity instanceof ServerPlayerEntity target
				&& inspector != target
				&& inspector.isSneaking()
				&& !inspector.isSpectator()
				&& !target.isSpectator()
				&& inspector.squaredDistanceTo(target) <= 25.0) {
				MedicalInspectManager.openInspection(inspector, target);
				return ActionResult.SUCCESS;
			}
			return ActionResult.PASS;
		});

		EntityTrackingEvents.START_TRACKING.register((entity, player) -> {
			if (entity instanceof ServerPlayerEntity target) {
				MinecraftServer server = player.getServer();
				if (server != null) {
					String targetChar = CharacterState.get(server).resolveCharacterId(server, target);
					if (targetChar != null && !targetChar.isEmpty()) {
						ServerPlayNetworking.send(player, new CharacterSyncPayload(target.getUuid(), targetChar, false));
					}
				}
				if (target instanceof TraumaStumbleAccess access && access.minecu$getStumbleTicks() > 0) {
					ServerPlayNetworking.send(player, new PlayerStumbleSyncPayload(target.getUuid(), access.minecu$getStumbleTicks()));
				}
			}
		});

		ServerEntityWorldChangeEvents.AFTER_PLAYER_CHANGE_WORLD.register((player, origin, destination) -> {
			MinecraftServer server = player.getServer();
			ThirstManager.sync(player);
			BodyHealthManager.sync(player);
			if (server != null) {
				FlashlightManager.clearPlayer(server, player.getUuid());
				Mp3PlayerManager.syncAllTo(server, player);
				syncAllCharactersTo(server, player);
				String ownChar = CharacterState.get(server).resolveCharacterId(server, player);
				if (ownChar != null && !ownChar.isEmpty()) {
					broadcastCharacter(server, player.getUuid(), ownChar);
				}
			}
		});

		ServerLivingEntityEvents.AFTER_DAMAGE.register((entity, source, baseDamageTaken, damageTaken, blocked) -> {
			BodyHealthManager.onAfterDamage(entity, source, damageTaken);
		});

		ServerLifecycleEvents.SERVER_STARTED.register(server -> {
			server.getGameRules().get(GameRules.NATURAL_REGENERATION).set(false, server);
		});

		ServerLifecycleEvents.SERVER_STOPPED.register(server -> {
			PENDING_LAYER_ZERO_SPAWNS.clear();
			FlashlightManager.clearAll(server);
			Mp3PlayerManager.clearAll();
			ThirstManager.clearCaches();
			BodyHealthManager.clearCaches();
			MedicalInspectManager.clear();
			LayerOneWorldManager.clearCaches();
		});

		// При першому вході гравця у світ чекаємо кілька тіків, щоб клієнт завершив підключення до Overworld,
		// і вже потім чисто переносимо його у вимір Шару 0 (інакше камера може відкріпитися при вході).
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> {
			ServerPlayerEntity player = handler.getPlayer();
			ThirstManager.sync(player);
			BodyHealthManager.sync(player);
			Mp3PlayerManager.syncAllTo(server, player);

			CharacterState charState = CharacterState.get(server);
			syncAllCharactersTo(server, player);
			String ownChar = charState.resolveCharacterId(server, player);
			if (ownChar != null && !ownChar.isEmpty()) {
				broadcastCharacter(server, player.getUuid(), ownChar);
			}

			ServerWorld layerZero = server.getWorld(LayerZeroLabBuilder.LAYER_ZERO_KEY);
			if (layerZero == null) {
				if (ownChar == null || ownChar.isEmpty()) {
					ServerPlayNetworking.send(player, new CharacterSyncPayload(player.getUuid(), "", true));
				}
				return;
			}

			LabSpawnState state = LabSpawnState.get(layerZero);
			if (!state.hasPlayerSpawned(player.getUuid())) {
				LayerZeroLabBuilder.ensureGenerated(layerZero);
				PENDING_LAYER_ZERO_SPAWNS.put(player.getUuid(), 5);
			} else if (ownChar == null || ownChar.isEmpty()) {
				ServerPlayNetworking.send(player, new CharacterSyncPayload(player.getUuid(), "", true));
			}
		});

		ServerPlayConnectionEvents.DISCONNECT.register((handler, server) -> {
			UUID uuid = handler.getPlayer().getUuid();
			PENDING_LAYER_ZERO_SPAWNS.remove(uuid);
			FlashlightManager.clearPlayer(server, uuid);
			Mp3PlayerManager.onDisconnect(server, uuid);
			ThirstManager.onDisconnect(uuid);
			BodyHealthManager.onDisconnect(uuid);
			MedicalInspectManager.onPlayerDisconnect(server, uuid);
			LayerOneWorldManager.onDisconnect(uuid);
		});

		ServerPlayerEvents.AFTER_RESPAWN.register((oldPlayer, newPlayer, alive) -> {
			if (!alive) {
				ThirstManager.setThirst(newPlayer, ThirstManager.BASE_MAX);
				ThirstManager.setFood(newPlayer, ThirstManager.BASE_MAX);
				BodyHealthManager.healAll(newPlayer);
			} else {
				ThirstManager.sync(newPlayer);
				BodyHealthManager.sync(newPlayer);
			}
			MinecraftServer server = newPlayer.getServer();
			if (server != null) {
				syncAllCharactersTo(server, newPlayer);
				String ownChar = CharacterState.get(server).resolveCharacterId(server, newPlayer);
				if (ownChar != null && !ownChar.isEmpty()) {
					broadcastCharacter(server, newPlayer.getUuid(), ownChar);
				}
			}
		});

		UseItemCallback.EVENT.register(ThirstManager::onEmptyHandUseWater);

		// У режимі виживання в Лабораторії (Шар 0) заборонено ламати блоки; замкнений капкан відкривається лише через міні-гру (ПКМ)
		AttackBlockCallback.EVENT.register((player, world, hand, pos, direction) -> {
			if (!player.isCreative() && world.getRegistryKey().equals(LayerZeroLabBuilder.LAYER_ZERO_KEY)) {
				return ActionResult.FAIL;
			}
			BlockState st = world.getBlockState(pos);
			if (!player.isCreative() && st.isOf(ModBlocks.BEAR_TRAP) && !st.get(BearTrapBlock.OPEN)) {
				return ActionResult.FAIL;
			}
			return ActionResult.PASS;
		});

		PlayerBlockBreakEvents.BEFORE.register((world, player, pos, state, blockEntity) -> {
			if (!player.isCreative() && state.isOf(ModBlocks.BEAR_TRAP) && !state.get(BearTrapBlock.OPEN)) {
				return false;
			}
			return player.isCreative() || !world.getRegistryKey().equals(LayerZeroLabBuilder.LAYER_ZERO_KEY);
		});

		ServerTickEvents.END_SERVER_TICK.register(server -> {
			// Вимикаємо стандартну регенерацію здоров'я від ситості/мирного режиму
			if (server.getGameRules().getBoolean(GameRules.NATURAL_REGENERATION)) {
				server.getGameRules().get(GameRules.NATURAL_REGENERATION).set(false, server);
			}

			// Тримаємо активний слот у межах 6 швидких слотів у виживанні
			for (ServerPlayerEntity p : server.getPlayerManager().getPlayerList()) {
				if (!p.isCreative() && !p.isSpectator() && p.getInventory().selectedSlot >= 6) {
					p.getInventory().selectedSlot = 0;
					p.networkHandler.sendPacket(new UpdateSelectedSlotS2CPacket(0));
				}
			}

			ThirstManager.tickServer(server);
			BodyHealthManager.tickServer(server);
			MedicalInspectManager.tickServer(server);
			FlashlightManager.tickServer(server);
			Mp3PlayerManager.tickServer(server);
			LayerZeroLabBuilder.tickLabTriggers(server);
			LayerOneWorldManager.tickServer(server);

			if (PENDING_LAYER_ZERO_SPAWNS.isEmpty()) {
				return;
			}

			Iterator<Map.Entry<UUID, Integer>> it = PENDING_LAYER_ZERO_SPAWNS.entrySet().iterator();
			while (it.hasNext()) {
				Map.Entry<UUID, Integer> entry = it.next();
				int remaining = entry.getValue() - 1;
				if (remaining > 0) {
					entry.setValue(remaining);
					continue;
				}

				it.remove();
				UUID uuid = entry.getKey();
				ServerPlayerEntity player = server.getPlayerManager().getPlayer(uuid);
				if (player == null) {
					continue;
				}

				ServerWorld layerZero = server.getWorld(LayerZeroLabBuilder.LAYER_ZERO_KEY);
				if (layerZero == null) {
					continue;
				}

				LabSpawnState state = LabSpawnState.get(layerZero);
				if (!state.hasPlayerSpawned(uuid)) {
					BlockPos spawnPos = LayerZeroLabBuilder.ensureGenerated(layerZero);
					state.recordSpawnedPlayer(uuid);

					player.setSpawnPoint(LayerZeroLabBuilder.LAYER_ZERO_KEY, spawnPos, 0.0F, true, false);
					player.setVelocity(Vec3d.ZERO);
					player.teleport(layerZero, spawnPos.getX() + 0.5, spawnPos.getY(), spawnPos.getZ() + 0.5, 0.0F, 0.0F);
					ThirstManager.sync(player);
					BodyHealthManager.sync(player);
					syncAllCharactersTo(server, player);

					if (!state.usedCustomTemplate()) {
						player.sendMessage(
							Text.literal("[Mine:CU] Поки що стоїть тимчасова платформа. Поклади свій файл у data/mine_cu/structure/layer_zero_lab.nbt і перезбери мод."),
							false
						);
					}

					String ownChar = CharacterState.get(server).resolveCharacterId(server, player);
					if (ownChar == null || ownChar.isEmpty()) {
						ServerPlayNetworking.send(player, new CharacterSyncPayload(uuid, "", true));
					} else {
						broadcastCharacter(server, uuid, ownChar);
					}
				}
			}
		});

		// Команди /minecu lab, /minecu layer1, /minecu thirst, /minecu character, /minecu bleed, /minecu heal, /minecu partdamage
		CommandRegistrationCallback.EVENT.register((dispatcher, registryAccess, environment) -> {
			dispatcher.register(
				CommandManager.literal("minecu")
					.then(CommandManager.literal("lab")
						.requires(source -> source.hasPermissionLevel(2))
						.executes(context -> {
							ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
							ServerWorld target = context.getSource().getServer().getWorld(LayerZeroLabBuilder.LAYER_ZERO_KEY);
							if (target == null) {
								context.getSource().sendError(Text.literal("Вимір mine_cu:layer_zero не знайдено."));
								return 0;
							}
							BlockPos spawnPos = LayerZeroLabBuilder.ensureGenerated(target);
							player.teleport(target, spawnPos.getX() + 0.5, spawnPos.getY(), spawnPos.getZ() + 0.5, 0.0F, 0.0F);
							ThirstManager.sync(player);
							BodyHealthManager.sync(player);
							context.getSource().sendFeedback(
								() -> Text.literal("Переміщено до стартової структури Шару 0."),
								false
							);
							return 1;
						}))
					.then(CommandManager.literal("layer1")
						.requires(source -> source.hasPermissionLevel(2))
						.executes(context -> {
							ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
							ServerWorld target = context.getSource().getServer().getWorld(LayerZeroLabBuilder.LAYER_ONE_KEY);
							if (target == null) {
								context.getSource().sendError(Text.literal("Вимір mine_cu:layer_one не знайдено."));
								return 0;
							}
							BlockPos safePos = LayerZeroLabBuilder.findSafeLayerOnePos(target);
							player.setVelocity(Vec3d.ZERO);
							player.teleport(target, safePos.getX() + 0.5, safePos.getY(), safePos.getZ() + 0.5, 0.0F, 0.0F);
							ThirstManager.sync(player);
							BodyHealthManager.sync(player);
							context.getSource().sendFeedback(
								() -> Text.literal("Переміщено у Перший шар (mine_cu:layer_one)."),
								false
							);
							return 1;
						}))
					.then(CommandManager.literal("bedrockpad")
						.requires(source -> source.hasPermissionLevel(2))
						.executes(context -> {
							ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
							ServerWorld target = context.getSource().getServer().getWorld(LayerZeroLabBuilder.LAYER_ONE_KEY);
							if (target == null) {
								context.getSource().sendError(Text.literal("Вимір mine_cu:layer_one не знайдено."));
								return 0;
							}
							BlockPos padPos = LayerOneWorldManager.ensureNearestBedrockPlatform(target, player.getBlockPos());
							player.setVelocity(Vec3d.ZERO);
							player.teleport(target, padPos.getX() + 0.5, padPos.getY(), padPos.getZ() + 0.5, 0.0F, 0.0F);
							ThirstManager.sync(player);
							BodyHealthManager.sync(player);
							context.getSource().sendFeedback(
								() -> Text.literal("Переміщено на бедрокову платформу переходу до Шару 2."),
								false
							);
							return 1;
						}))
					.then(CommandManager.literal("thirst")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("value", FloatArgumentType.floatArg(0.0F, ThirstManager.OVERFILL_MAX))
							.executes(context -> {
								ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
								float val = FloatArgumentType.getFloat(context, "value");
								ThirstManager.setThirst(player, val);
								float excess = Math.max(0.0F, val - ThirstManager.BASE_MAX);
								context.getSource().sendFeedback(
									() -> Text.literal(excess > 0.05F
										? String.format("Рівень спраги встановлено на %.1f / 20.0 (+%.1f надлишок)", val, excess)
										: String.format("Рівень спраги встановлено на %.1f / 20.0", val)),
									false
								);
								return 1;
							})))
					.then(CommandManager.literal("food")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("value", FloatArgumentType.floatArg(0.0F, ThirstManager.OVERFILL_MAX))
							.executes(context -> {
								ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
								float val = FloatArgumentType.getFloat(context, "value");
								ThirstManager.setFood(player, val);
								float excess = Math.max(0.0F, val - ThirstManager.BASE_MAX);
								context.getSource().sendFeedback(
									() -> Text.literal(excess > 0.05F
										? String.format("Рівень їжі встановлено на %.1f / 20.0 (+%.1f надлишок)", val, excess)
										: String.format("Рівень їжі встановлено на %.1f / 20.0", val)),
									false
								);
								return 1;
							})))
					.then(CommandManager.literal("heal")
						.requires(source -> source.hasPermissionLevel(2))
						.executes(context -> {
							ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
							BodyHealthManager.healAll(player);
							context.getSource().sendFeedback(
								() -> Text.literal("Усі частини тіла відновлено (100/100), кровотечі зупинено."),
								false
							);
							return 1;
						}))
					.then(CommandManager.literal("partdamage")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("part", StringArgumentType.word())
							.then(CommandManager.argument("amount", FloatArgumentType.floatArg(0.5F, BodyPart.MAX_HP))
								.executes(context -> {
									ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
									BodyPart part = BodyPart.byId(StringArgumentType.getString(context, "part"));
									if (part == null) {
										context.getSource().sendError(Text.literal("Частини: head, torso, left_arm, right_arm, left_leg, right_leg"));
										return 0;
									}
									float dmg = FloatArgumentType.getFloat(context, "amount");
									BodyHealthManager.applyPartDamageCommand(player, part, dmg);
									context.getSource().sendFeedback(
										() -> Text.literal(String.format("Нанесено %.1f шкоди в %s", dmg, part.displayNameUk)),
										false
									);
									return 1;
								}))))
					.then(CommandManager.literal("condition")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("value", FloatArgumentType.floatArg(0.0F, 100.0F))
							.executes(context -> {
								ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
								float val = FloatArgumentType.getFloat(context, "value");
								BodyHealthManager.setConditionCommand(player, val);
								context.getSource().sendFeedback(
									() -> Text.literal(String.format("Стан персонажа встановлено на %.0f%%", val)),
									false
								);
								return 1;
							})))
					.then(CommandManager.literal("legtrauma")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("leg", StringArgumentType.word())
							.then(CommandManager.argument("kind", StringArgumentType.word())
								.executes(context -> {
									ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
									String legArg = StringArgumentType.getString(context, "leg");
									String kindArg = StringArgumentType.getString(context, "kind");
									int defaultSec = "fracture".equalsIgnoreCase(kindArg) ? 720 : 300;
									return executeLegTraumaCommand(context.getSource(), player, legArg, kindArg, defaultSec);
								})
								.then(CommandManager.argument("seconds", IntegerArgumentType.integer(5, 1800))
									.executes(context -> {
										ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
										String legArg = StringArgumentType.getString(context, "leg");
										String kindArg = StringArgumentType.getString(context, "kind");
										int sec = IntegerArgumentType.getInteger(context, "seconds");
										return executeLegTraumaCommand(context.getSource(), player, legArg, kindArg, sec);
									})))))
					.then(CommandManager.literal("bleed")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("part", StringArgumentType.word())
							.then(CommandManager.argument("level", IntegerArgumentType.integer(1, BodyPart.MAX_BLEED_LEVEL))
								.executes(context -> {
									ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
									String rawPart = StringArgumentType.getString(context, "part");
									int level = IntegerArgumentType.getInteger(context, "level");
									return executeBleedCommand(context.getSource(), player, rawPart, level, BodyHealthManager.defaultBleedSeconds(level));
								})
								.then(CommandManager.argument("seconds", IntegerArgumentType.integer(5, 300))
									.executes(context -> {
										ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
										String rawPart = StringArgumentType.getString(context, "part");
										int level = IntegerArgumentType.getInteger(context, "level");
										int sec = IntegerArgumentType.getInteger(context, "seconds");
										return executeBleedCommand(context.getSource(), player, rawPart, level, sec);
									})))))
					.then(CommandManager.literal("immunity")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("value", FloatArgumentType.floatArg(0.0F, BodyPart.MAX_IMMUNITY))
							.executes(context -> {
								ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
								float val = FloatArgumentType.getFloat(context, "value");
								BodyHealthManager.setImmunityCommand(player, val);
								context.getSource().sendFeedback(
									() -> Text.literal(String.format("Імунітет встановлено: %.0f / %.0f", val, BodyPart.MAX_IMMUNITY)),
									false
								);
								return 1;
							})))
					.then(CommandManager.literal("infect")
						.requires(source -> source.hasPermissionLevel(2))
						.then(CommandManager.argument("part", StringArgumentType.word())
							.then(CommandManager.argument("percent", FloatArgumentType.floatArg(0.0F, 100.0F))
								.executes(context -> {
									ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
									String rawPart = StringArgumentType.getString(context, "part");
									float pct = FloatArgumentType.getFloat(context, "percent");
									if ("all".equalsIgnoreCase(rawPart)) {
										for (BodyPart p : BodyPart.values()) {
											BodyHealthManager.setInfectionCommand(player, p, pct);
										}
										context.getSource().sendFeedback(
											() -> Text.literal(String.format("Зараження %.0f%% встановлено на всі частини тіла", pct)),
											false
										);
										return 1;
									}
									BodyPart part = BodyPart.byId(rawPart);
									if (part == null) {
										context.getSource().sendError(Text.literal("Частини: head, torso, left_arm, right_arm, left_leg, right_leg, all"));
										return 0;
									}
									BodyHealthManager.setInfectionCommand(player, part, pct);
									int st = BodyPart.infectionStage(pct);
									context.getSource().sendFeedback(
										() -> Text.literal(String.format("Зараження %.0f%% (стадія %d): %s", pct, st, part.displayNameUk)),
										false
									);
									return 1;
								}))))
					.then(CommandManager.literal("character")
						.executes(context -> {
							ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
							MinecraftServer server = context.getSource().getServer();
							String currentId = CharacterState.get(server).resolveCharacterId(server, player);
							ServerPlayNetworking.send(player, new CharacterSyncPayload(player.getUuid(), currentId == null ? "" : currentId, true));
							return 1;
						})
						.then(CommandManager.argument("preset", StringArgumentType.word())
							.executes(context -> {
								ServerPlayerEntity player = context.getSource().getPlayerOrThrow();
								String raw = StringArgumentType.getString(context, "preset");
								CharacterPreset preset = CharacterPreset.byId(raw);
								if (preset == null) {
									context.getSource().sendError(Text.literal("Доступні персонажі: dune, experiment, milky"));
									return 0;
								}
								MinecraftServer server = context.getSource().getServer();
								CharacterState.get(server).setCharacter(server, player, preset.id);
								broadcastCharacter(server, player.getUuid(), preset.id);
								context.getSource().sendFeedback(
									() -> Text.literal("Обрано персонажа: " + preset.displayName),
									false
								);
								return 1;
							})))
					.then(CommandManager.literal("version")
						.executes(context -> {
							String ver = FabricLoader.getInstance()
								.getModContainer(MOD_ID)
								.map(c -> c.getMetadata().getVersion().getFriendlyString())
								.orElse("unknown");
							context.getSource().sendFeedback(
								() -> Text.literal("§6[Mine:CU] §fВстановлена версія: §av" + ver),
								false
							);
							return 1;
						}))
			);
		});

		LOGGER.info("Mine:CU module initialized.");
	}

	private static int executeBleedCommand(
		net.minecraft.server.command.ServerCommandSource source,
		ServerPlayerEntity player,
		String rawPart,
		int level,
		int seconds
	) {
		int ticks = seconds * 20;
		if ("all".equalsIgnoreCase(rawPart)) {
			for (BodyPart part : BodyPart.values()) {
				BodyHealthManager.applyBleed(player, part, level, ticks);
			}
			source.sendFeedback(
				() -> Text.literal(String.format("Кровотеча %d рівня (%d с) на всі частини тіла", level, seconds)),
				false
			);
			return 1;
		}
		BodyPart part = BodyPart.byId(rawPart);
		if (part == null) {
			source.sendError(Text.literal("Частини: head, torso, left_arm, right_arm, left_leg, right_leg, all"));
			return 0;
		}
		BodyHealthManager.applyBleed(player, part, level, ticks);
		source.sendFeedback(
			() -> Text.literal(String.format("Кровотеча %d рівня (%d с): %s", level, seconds, part.displayNameUk)),
			false
		);
		return 1;
	}

	private static int executeLegTraumaCommand(
		net.minecraft.server.command.ServerCommandSource source,
		ServerPlayerEntity player,
		String legArg,
		String kindArg,
		int seconds
	) {
		BodyPart part = BodyPart.byId(legArg);
		if (part != BodyPart.LEFT_LEG && part != BodyPart.RIGHT_LEG) {
			source.sendError(Text.literal("Нога: left_leg або right_leg"));
			return 0;
		}
		int legIdx = part == BodyPart.LEFT_LEG ? 0 : 1;
		int type;
		if ("clear".equalsIgnoreCase(kindArg) || "none".equalsIgnoreCase(kindArg)) {
			type = 0;
		} else if ("displacement".equalsIgnoreCase(kindArg) || "dislocation".equalsIgnoreCase(kindArg)) {
			type = 1;
		} else if ("fracture".equalsIgnoreCase(kindArg)) {
			type = 2;
		} else {
			source.sendError(Text.literal("Тип: displacement, fracture або clear"));
			return 0;
		}
		BodyHealthManager.setLegTraumaCommand(player, legIdx, type, seconds * 20);
		if (type == 0) {
			source.sendFeedback(() -> Text.literal("Травму ноги знято: " + part.displayNameUk), false);
		} else {
			String name = type == 1 ? "Зміщення кістки" : "Перелом";
			source.sendFeedback(() -> Text.literal(String.format("%s (%d с): %s", name, seconds, part.displayNameUk)), false);
		}
		return 1;
	}

	private static void syncAllCharactersTo(MinecraftServer server, ServerPlayerEntity receiver) {
		CharacterState charState = CharacterState.get(server);
		for (ServerPlayerEntity other : server.getPlayerManager().getPlayerList()) {
			String otherId = charState.resolveCharacterId(server, other);
			if (otherId != null && !otherId.isEmpty()) {
				ServerPlayNetworking.send(receiver, new CharacterSyncPayload(other.getUuid(), otherId, false));
			}
		}
	}

	private static void broadcastCharacter(MinecraftServer server, UUID playerUuid, String characterId) {
		CharacterSyncPayload packet = new CharacterSyncPayload(playerUuid, characterId, false);
		for (ServerPlayerEntity online : server.getPlayerManager().getPlayerList()) {
			ServerPlayNetworking.send(online, packet);
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/health/BodyPart.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.health;

public enum BodyPart {
	HEAD("head", "Голова", "Гол.", true),
	TORSO("torso", "Торс", "Торс", true),
	LEFT_ARM("left_arm", "Ліва рука", "Л.Рука", false),
	RIGHT_ARM("right_arm", "Права рука", "П.Рука", false),
	LEFT_LEG("left_leg", "Ліва нога", "Л.Нога", false),
	RIGHT_LEG("right_leg", "Права нога", "П.Нога", false);

	public static final float MAX_HP = 100.0F;
	public static final float MAX_IMMUNITY = 200.0F;
	public static final float START_IMMUNITY = 150.0F;
	public static final float INFECTION_STAGE2_MIN = 25.0F;
	public static final float INFECTION_STAGE3_MIN = 65.0F;
	public static final float INFECTION_SPREAD_MIN = 80.0F;
	public static final int MAX_BLEED_LEVEL = 10;
	public static final int COUNT = values().length;

	public final String id;
	public final String displayNameUk;
	public final String shortNameUk;
	public final boolean vital;

	BodyPart(String id, String displayNameUk, String shortNameUk, boolean vital) {
		this.id = id;
		this.displayNameUk = displayNameUk;
		this.shortNameUk = shortNameUk;
		this.vital = vital;
	}

	public static int infectionStage(float percent) {
		if (percent < 1.0F) {
			return 0;
		}
		if (percent < INFECTION_STAGE2_MIN) {
			return 1;
		}
		if (percent < INFECTION_STAGE3_MIN) {
			return 2;
		}
		return 3;
	}

	public static BodyPart adjacentPart(BodyPart part, net.minecraft.util.math.random.Random random) {
		if (part == null) {
			return TORSO;
		}
		if (part != TORSO) {
			return TORSO;
		}
		return switch (random.nextInt(5)) {
			case 0 -> HEAD;
			case 1 -> LEFT_ARM;
			case 2 -> RIGHT_ARM;
			case 3 -> LEFT_LEG;
			default -> RIGHT_LEG;
		};
	}

	public static float bleedDamagePerSecond(int level) {
		return switch (level) {
			case 1 -> 0.25F;
			case 2 -> 0.45F;
			case 3 -> 0.70F;
			case 4 -> 1.00F;
			case 5 -> 1.35F;
			case 6 -> 1.75F;
			case 7 -> 2.25F;
			case 8 -> 2.85F;
			case 9 -> 3.55F;
			case 10 -> 4.40F;
			default -> 0.0F;
		};
	}

	public static float traumaChanceForHp(float hp) {
		if (hp <= 10.0F) {
			return 0.40F;
		}
		if (hp <= 30.0F) {
			return 0.20F;
		}
		if (hp <= 50.0F) {
			return 0.10F;
		}
		return 0.0F;
	}

	public static BodyPart byId(String id) {
		if (id == null) {
			return null;
		}
		for (BodyPart part : values()) {
			if (part.id.equalsIgnoreCase(id)) {
				return part;
			}
		}
		return null;
	}

	public static BodyPart byIndex(int index) {
		BodyPart[] all = values();
		if (index < 0 || index >= all.length) {
			return null;
		}
		return all[index];
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/health/TraumaStumbleAccess.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.health;

public interface TraumaStumbleAccess {
	int minecu$getStumbleTicks();
	void minecu$setStumbleTicks(int ticks);
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/effect/BleedingStatusEffect.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.effect;

import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;

public class BleedingStatusEffect extends StatusEffect {
	public BleedingStatusEffect() {
		super(StatusEffectCategory.HARMFUL, 0xB91C1C);
	}

	@Override
	public boolean canApplyUpdateEffect(int duration, int amplifier) {
		return false;
	}

	@Override
	public boolean applyUpdateEffect(LivingEntity entity, int amplifier) {
		return true;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/effect/TraumaStatusEffect.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.effect;

import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;

public class TraumaStatusEffect extends StatusEffect {
	public TraumaStatusEffect(int color) {
		this(StatusEffectCategory.HARMFUL, color);
	}

	public TraumaStatusEffect(StatusEffectCategory category, int color) {
		super(category, color);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModStatusEffects.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import com.minecu.effect.BleedingStatusEffect;
import com.minecu.effect.TraumaStatusEffect;
import net.minecraft.entity.attribute.EntityAttributeModifier;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.util.Identifier;

public class ModStatusEffects {
	public static final RegistryEntry<StatusEffect> BLEEDING = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "bleeding"),
		new BleedingStatusEffect()
	);

	public static final RegistryEntry<StatusEffect> STUMBLE = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "stumble"),
		new TraumaStatusEffect(0xD97706)
	);

	public static final RegistryEntry<StatusEffect> DISORIENTATION = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "disorientation"),
		new TraumaStatusEffect(0x9333EA)
	);

	public static final RegistryEntry<StatusEffect> AFTERIMAGE = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "afterimage"),
		new TraumaStatusEffect(0xE11D48)
	);

	public static final RegistryEntry<StatusEffect> PAINKILLER = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "painkiller"),
		new TraumaStatusEffect(StatusEffectCategory.BENEFICIAL, 0x14B8A6)
	);

	public static final RegistryEntry<StatusEffect> NUMBNESS = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "numbness"),
		new TraumaStatusEffect(StatusEffectCategory.HARMFUL, 0x64748B)
	);

	public static final RegistryEntry<StatusEffect> PAIN = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "pain"),
		new TraumaStatusEffect(StatusEffectCategory.HARMFUL, 0xB91C1C)
	);

	public static final RegistryEntry<StatusEffect> BONE_DISPLACEMENT = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "bone_displacement"),
		new TraumaStatusEffect(StatusEffectCategory.HARMFUL, 0xD97706)
			.addAttributeModifier(
				EntityAttributes.GENERIC_MOVEMENT_SPEED,
				Identifier.of(MineCuMod.MOD_ID, "bone_displacement_slow"),
				-0.20,
				EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL
			)
	);

	public static final RegistryEntry<StatusEffect> FRACTURE = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "fracture"),
		new TraumaStatusEffect(StatusEffectCategory.HARMFUL, 0x991B1B)
			.addAttributeModifier(
				EntityAttributes.GENERIC_MOVEMENT_SPEED,
				Identifier.of(MineCuMod.MOD_ID, "fracture_slow"),
				-0.45,
				EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL
			)
	);

	public static final RegistryEntry<StatusEffect> INFECTION = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "infection"),
		new TraumaStatusEffect(StatusEffectCategory.HARMFUL, 0x65A30D)
	);

	public static final RegistryEntry<StatusEffect> ANTIBIOTICS = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "antibiotics"),
		new TraumaStatusEffect(StatusEffectCategory.BENEFICIAL, 0x06B6D4)
	);

	public static final RegistryEntry<StatusEffect> IMMUNE_BOOST = Registry.registerReference(
		Registries.STATUS_EFFECT,
		Identifier.of(MineCuMod.MOD_ID, "immune_boost"),
		new TraumaStatusEffect(StatusEffectCategory.BENEFICIAL, 0x22C55E)
	);

	public static void register() {
		MineCuMod.LOGGER.debug("Registered status effects for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModSounds.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.sound.SoundEvent;
import net.minecraft.util.Identifier;

public class ModSounds {
	public static final Identifier AFTERIMAGE_LOBOTOMY_ID = Identifier.of(MineCuMod.MOD_ID, "effect.afterimage_lobotomy");
	public static final SoundEvent AFTERIMAGE_LOBOTOMY = Registry.register(
		Registries.SOUND_EVENT,
		AFTERIMAGE_LOBOTOMY_ID,
		SoundEvent.of(AFTERIMAGE_LOBOTOMY_ID)
	);

	public static final Identifier LAYER_MUSIC_ID = Identifier.of(MineCuMod.MOD_ID, "music.layers");
	public static final RegistryEntry<SoundEvent> LAYER_MUSIC = Registry.registerReference(
		Registries.SOUND_EVENT,
		LAYER_MUSIC_ID,
		SoundEvent.of(LAYER_MUSIC_ID)
	);

	public static final Identifier MUSIC_DOWNWARDS_ID = Identifier.of(MineCuMod.MOD_ID, "music.downwards");
	public static final SoundEvent MUSIC_DOWNWARDS = Registry.register(
		Registries.SOUND_EVENT,
		MUSIC_DOWNWARDS_ID,
		SoundEvent.of(MUSIC_DOWNWARDS_ID)
	);

	public static final Identifier MUSIC_ABSOLUTE_ID = Identifier.of(MineCuMod.MOD_ID, "music.absolute");
	public static final SoundEvent MUSIC_ABSOLUTE = Registry.register(
		Registries.SOUND_EVENT,
		MUSIC_ABSOLUTE_ID,
		SoundEvent.of(MUSIC_ABSOLUTE_ID)
	);

	public static final Identifier MUSIC_HYDRAULICS_ID = Identifier.of(MineCuMod.MOD_ID, "music.hydraulics");
	public static final SoundEvent MUSIC_HYDRAULICS = Registry.register(
		Registries.SOUND_EVENT,
		MUSIC_HYDRAULICS_ID,
		SoundEvent.of(MUSIC_HYDRAULICS_ID)
	);

	public static void register() {
		MineCuMod.LOGGER.debug("Registered sounds for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/BodyHealthSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import com.minecu.health.BodyPart;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record BodyHealthSyncPayload(
	float[] hp,
	int[] bleedLevel,
	int[] bleedTicks,
	float condition,
	int[] legTraumaType,
	int[] legTraumaTicks,
	boolean[] legSplinted,
	float immunity,
	float[] infection,
	float[] blockedMaxHp
) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "body_health_sync");
	public static final CustomPayload.Id<BodyHealthSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, BodyHealthSyncPayload> CODEC = PacketCodec.of(
		BodyHealthSyncPayload::write,
		BodyHealthSyncPayload::read
	);

	private void write(RegistryByteBuf buf) {
		for (int i = 0; i < BodyPart.COUNT; i++) {
			buf.writeFloat(i < this.hp.length ? this.hp[i] : BodyPart.MAX_HP);
			buf.writeVarInt(i < this.bleedLevel.length ? this.bleedLevel[i] : 0);
			buf.writeVarInt(i < this.bleedTicks.length ? this.bleedTicks[i] : 0);
		}
		buf.writeFloat(this.condition);
		for (int i = 0; i < 2; i++) {
			buf.writeVarInt(this.legTraumaType != null && i < this.legTraumaType.length ? this.legTraumaType[i] : 0);
			buf.writeVarInt(this.legTraumaTicks != null && i < this.legTraumaTicks.length ? this.legTraumaTicks[i] : 0);
			buf.writeBoolean(this.legSplinted != null && i < this.legSplinted.length && this.legSplinted[i]);
		}
		buf.writeFloat(this.immunity);
		for (int i = 0; i < BodyPart.COUNT; i++) {
			buf.writeFloat(this.infection != null && i < this.infection.length ? this.infection[i] : 0.0F);
			buf.writeFloat(this.blockedMaxHp != null && i < this.blockedMaxHp.length ? this.blockedMaxHp[i] : 0.0F);
		}
	}

	private static BodyHealthSyncPayload read(RegistryByteBuf buf) {
		float[] hp = new float[BodyPart.COUNT];
		int[] bleedLevel = new int[BodyPart.COUNT];
		int[] bleedTicks = new int[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			hp[i] = buf.readFloat();
			bleedLevel[i] = buf.readVarInt();
			bleedTicks[i] = buf.readVarInt();
		}
		float condition = buf.readFloat();
		int[] legType = new int[2];
		int[] legTicks = new int[2];
		boolean[] legSplinted = new boolean[2];
		for (int i = 0; i < 2; i++) {
			legType[i] = buf.readVarInt();
			legTicks[i] = buf.readVarInt();
			legSplinted[i] = buf.readBoolean();
		}
		float immunity = buf.readFloat();
		float[] infection = new float[BodyPart.COUNT];
		float[] blockedMaxHp = new float[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			infection[i] = buf.readFloat();
			blockedMaxHp[i] = buf.readFloat();
		}
		return new BodyHealthSyncPayload(hp, bleedLevel, bleedTicks, condition, legType, legTicks, legSplinted, immunity, infection, blockedMaxHp);
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/OpenSplintScreenPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record OpenSplintScreenPayload(int handIndex, boolean medical) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "open_splint_screen");
	public static final CustomPayload.Id<OpenSplintScreenPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, OpenSplintScreenPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		OpenSplintScreenPayload::handIndex,
		PacketCodecs.BOOL,
		OpenSplintScreenPayload::medical,
		OpenSplintScreenPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/LegTraumaActionC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record LegTraumaActionC2SPayload(int actionType, int handIndex, int legIndex, boolean medical) implements CustomPayload {
	public static final int ACTION_FINISH_REDUCTION = 0;
	public static final int ACTION_FINISH_SPLINT = 1;
	public static final int ACTION_OVERTIGHT_PENALTY = 2;

	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "leg_trauma_action");
	public static final CustomPayload.Id<LegTraumaActionC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, LegTraumaActionC2SPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		LegTraumaActionC2SPayload::actionType,
		PacketCodecs.VAR_INT,
		LegTraumaActionC2SPayload::handIndex,
		PacketCodecs.VAR_INT,
		LegTraumaActionC2SPayload::legIndex,
		PacketCodecs.BOOL,
		LegTraumaActionC2SPayload::medical,
		LegTraumaActionC2SPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/OpenBandageScreenPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record OpenBandageScreenPayload(int handIndex) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "open_bandage_screen");
	public static final CustomPayload.Id<OpenBandageScreenPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, OpenBandageScreenPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		OpenBandageScreenPayload::handIndex,
		OpenBandageScreenPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/OpenMp3PlayerPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record OpenMp3PlayerPayload(String selectedTrackId, boolean isPlaying, String activeTrackId) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "open_mp3_player");
	public static final CustomPayload.Id<OpenMp3PlayerPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, OpenMp3PlayerPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.STRING,
		OpenMp3PlayerPayload::selectedTrackId,
		PacketCodecs.BOOL,
		OpenMp3PlayerPayload::isPlaying,
		PacketCodecs.STRING,
		OpenMp3PlayerPayload::activeTrackId,
		OpenMp3PlayerPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/Mp3PlayerActionC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record Mp3PlayerActionC2SPayload(int action, String trackId) implements CustomPayload {
	public static final int ACTION_START = 1;
	public static final int ACTION_STOP = 2;

	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "mp3_player_action");
	public static final CustomPayload.Id<Mp3PlayerActionC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, Mp3PlayerActionC2SPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		Mp3PlayerActionC2SPayload::action,
		PacketCodecs.STRING,
		Mp3PlayerActionC2SPayload::trackId,
		Mp3PlayerActionC2SPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/Mp3BroadcastSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;
import net.minecraft.util.Uuids;

import java.util.UUID;

public record Mp3BroadcastSyncPayload(UUID carrierUuid, String trackId, boolean playing) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "mp3_broadcast_sync");
	public static final CustomPayload.Id<Mp3BroadcastSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, Mp3BroadcastSyncPayload> CODEC = PacketCodec.tuple(
		Uuids.PACKET_CODEC,
		Mp3BroadcastSyncPayload::carrierUuid,
		PacketCodecs.STRING,
		Mp3BroadcastSyncPayload::trackId,
		PacketCodecs.BOOL,
		Mp3BroadcastSyncPayload::playing,
		Mp3BroadcastSyncPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/OpenBearTrapScreenPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;

public record OpenBearTrapScreenPayload(BlockPos pos) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "open_bear_trap_screen");
	public static final CustomPayload.Id<OpenBearTrapScreenPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, OpenBearTrapScreenPayload> CODEC = PacketCodec.of(
		OpenBearTrapScreenPayload::write,
		OpenBearTrapScreenPayload::read
	);

	private void write(RegistryByteBuf buf) {
		buf.writeBlockPos(this.pos);
	}

	private static OpenBearTrapScreenPayload read(RegistryByteBuf buf) {
		return new OpenBearTrapScreenPayload(buf.readBlockPos());
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/BearTrapActionC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;

public record BearTrapActionC2SPayload(BlockPos pos) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "bear_trap_action");
	public static final CustomPayload.Id<BearTrapActionC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, BearTrapActionC2SPayload> CODEC = PacketCodec.of(
		BearTrapActionC2SPayload::write,
		BearTrapActionC2SPayload::read
	);

	private void write(RegistryByteBuf buf) {
		buf.writeBlockPos(this.pos);
	}

	private static BearTrapActionC2SPayload read(RegistryByteBuf buf) {
		return new BearTrapActionC2SPayload(buf.readBlockPos());
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/audio/Mp3TrackCatalog.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.audio;

import java.util.List;

public final class Mp3TrackCatalog {
	public record TrackEntry(String id, String soundId, String title, String categoryLabel, boolean isModTrack) {
	}

	public static final List<TrackEntry> TRACKS = List.of(
		new TrackEntry("mod_downwards", "mine_cu:music.downwards", "Downwards (Mine:CU)", "МОД", true),
		new TrackEntry("mod_absolute", "mine_cu:music.absolute", "Absolute (Mine:CU)", "МОД", true),
		new TrackEntry("mod_hydraulics", "mine_cu:music.hydraulics", "Hydraulics (Mine:CU)", "МОД", true),
		new TrackEntry("mc_game", "minecraft:music.game", "Minecraft — Overworld", "MC", false),
		new TrackEntry("mc_caves", "minecraft:music.overworld.dripstone_caves", "Minecraft — Dripstone Caves", "MC", false),
		new TrackEntry("mc_cat", "minecraft:music_disc.cat", "C418 — Cat", "MC", false),
		new TrackEntry("mc_blocks", "minecraft:music_disc.blocks", "C418 — Blocks", "MC", false),
		new TrackEntry("mc_stal", "minecraft:music_disc.stal", "C418 — Stal", "MC", false),
		new TrackEntry("mc_wait", "minecraft:music_disc.wait", "C418 — Wait", "MC", false),
		new TrackEntry("mc_pigstep", "minecraft:music_disc.pigstep", "Lena Raine — Pigstep", "MC", false),
		new TrackEntry("mc_otherside", "minecraft:music_disc.otherside", "Lena Raine — Otherside", "MC", false),
		new TrackEntry("mc_relic", "minecraft:music_disc.relic", "Aaron Cherof — Relic", "MC", false),
		new TrackEntry("mc_creator", "minecraft:music_disc.creator", "Lena Raine — Creator", "MC", false),
		new TrackEntry("mc_precipice", "minecraft:music_disc.precipice", "Aaron Cherof — Precipice", "MC", false)
	);

	private Mp3TrackCatalog() {
	}

	public static TrackEntry byId(String id) {
		if (id == null || id.isEmpty()) {
			return null;
		}
		for (TrackEntry entry : TRACKS) {
			if (entry.id().equals(id)) {
				return entry;
			}
		}
		return null;
	}

	public static TrackEntry defaultTrack() {
		return TRACKS.get(0);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/audio/Mp3PlayerManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.audio;

import com.minecu.network.Mp3BroadcastSyncPayload;
import com.minecu.network.Mp3PlayerActionC2SPayload;
import com.minecu.network.OpenMp3PlayerPayload;
import com.minecu.registry.ModItems;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;

import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class Mp3PlayerManager {
	private static final Map<UUID, String> ACTIVE_TRACKS = new ConcurrentHashMap<>();
	private static final Map<UUID, String> LAST_SELECTED = new ConcurrentHashMap<>();
	private static int tickCounter = 0;

	private Mp3PlayerManager() {
	}

	public static void openMenu(ServerPlayerEntity player) {
		UUID uuid = player.getUuid();
		String active = ACTIVE_TRACKS.getOrDefault(uuid, "");
		boolean isPlaying = !active.isEmpty();
		String selected = isPlaying ? active : LAST_SELECTED.getOrDefault(uuid, Mp3TrackCatalog.defaultTrack().id());
		ServerPlayNetworking.send(player, new OpenMp3PlayerPayload(selected, isPlaying, active));
	}

	public static void handleAction(MinecraftServer server, ServerPlayerEntity player, Mp3PlayerActionC2SPayload payload) {
		UUID uuid = player.getUuid();
		if (payload.action() == Mp3PlayerActionC2SPayload.ACTION_STOP) {
			stopBroadcast(server, uuid);
			return;
		}
		if (payload.action() == Mp3PlayerActionC2SPayload.ACTION_START) {
			if (!hasMp3Player(player)) {
				stopBroadcast(server, uuid);
				return;
			}
			Mp3TrackCatalog.TrackEntry entry = Mp3TrackCatalog.byId(payload.trackId());
			if (entry == null) {
				return;
			}
			ACTIVE_TRACKS.put(uuid, entry.id());
			LAST_SELECTED.put(uuid, entry.id());
			Mp3BroadcastSyncPayload packet = new Mp3BroadcastSyncPayload(uuid, entry.id(), true);
			for (ServerPlayerEntity online : server.getPlayerManager().getPlayerList()) {
				ServerPlayNetworking.send(online, packet);
			}
		}
	}

	public static void stopBroadcast(MinecraftServer server, UUID carrierUuid) {
		if (ACTIVE_TRACKS.remove(carrierUuid) != null && server != null) {
			Mp3BroadcastSyncPayload stopPacket = new Mp3BroadcastSyncPayload(carrierUuid, "", false);
			for (ServerPlayerEntity online : server.getPlayerManager().getPlayerList()) {
				ServerPlayNetworking.send(online, stopPacket);
			}
		}
	}

	public static void syncAllTo(MinecraftServer server, ServerPlayerEntity receiver) {
		for (Map.Entry<UUID, String> entry : ACTIVE_TRACKS.entrySet()) {
			ServerPlayNetworking.send(receiver, new Mp3BroadcastSyncPayload(entry.getKey(), entry.getValue(), true));
		}
	}

	public static void onDisconnect(MinecraftServer server, UUID uuid) {
		LAST_SELECTED.remove(uuid);
		stopBroadcast(server, uuid);
	}

	public static void clearAll() {
		ACTIVE_TRACKS.clear();
		LAST_SELECTED.clear();
		tickCounter = 0;
	}

	public static void tickServer(MinecraftServer server) {
		tickCounter++;
		if (tickCounter % 10 != 0 || ACTIVE_TRACKS.isEmpty()) {
			return;
		}
		Iterator<Map.Entry<UUID, String>> it = ACTIVE_TRACKS.entrySet().iterator();
		while (it.hasNext()) {
			Map.Entry<UUID, String> entry = it.next();
			UUID uuid = entry.getKey();
			ServerPlayerEntity carrier = server.getPlayerManager().getPlayer(uuid);
			if (carrier == null || !carrier.isAlive() || !hasMp3Player(carrier)) {
				it.remove();
				Mp3BroadcastSyncPayload stopPacket = new Mp3BroadcastSyncPayload(uuid, "", false);
				for (ServerPlayerEntity online : server.getPlayerManager().getPlayerList()) {
					ServerPlayNetworking.send(online, stopPacket);
				}
			}
		}
	}

	private static boolean hasMp3Player(ServerPlayerEntity player) {
		PlayerInventory inv = player.getInventory();
		for (int i = 0; i < inv.size(); i++) {
			ItemStack stack = inv.getStack(i);
			if (!stack.isEmpty() && stack.isOf(ModItems.AUDIO_CASSETTE)) {
				return true;
			}
		}
		return false;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/BandageWrapC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record BandageWrapC2SPayload(int handIndex, int partIndex, int durabilityCost, boolean fullWrap) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "bandage_wrap_apply");
	public static final CustomPayload.Id<BandageWrapC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, BandageWrapC2SPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		BandageWrapC2SPayload::handIndex,
		PacketCodecs.VAR_INT,
		BandageWrapC2SPayload::partIndex,
		PacketCodecs.VAR_INT,
		BandageWrapC2SPayload::durabilityCost,
		PacketCodecs.BOOL,
		BandageWrapC2SPayload::fullWrap,
		BandageWrapC2SPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/TraumaDebuffPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record TraumaDebuffPayload(int stumbleTicks, int confusedTicks, int confusionMode) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "trauma_debuff");
	public static final CustomPayload.Id<TraumaDebuffPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, TraumaDebuffPayload> CODEC = PacketCodec.of(
		TraumaDebuffPayload::write,
		TraumaDebuffPayload::read
	);

	private void write(RegistryByteBuf buf) {
		buf.writeVarInt(this.stumbleTicks);
		buf.writeVarInt(this.confusedTicks);
		buf.writeVarInt(this.confusionMode);
	}

	private static TraumaDebuffPayload read(RegistryByteBuf buf) {
		int stumble = buf.readVarInt();
		int confused = buf.readVarInt();
		int mode = buf.readVarInt();
		return new TraumaDebuffPayload(stumble, confused, mode);
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/RequestPlayerSyncC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record RequestPlayerSyncC2SPayload() implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "request_player_sync");
	public static final CustomPayload.Id<RequestPlayerSyncC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, RequestPlayerSyncC2SPayload> CODEC = PacketCodec.unit(new RequestPlayerSyncC2SPayload());

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/PlayerStumbleSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;
import net.minecraft.util.Uuids;

import java.util.UUID;

public record PlayerStumbleSyncPayload(UUID playerUuid, int stumbleTicks) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "player_stumble_sync");
	public static final CustomPayload.Id<PlayerStumbleSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, PlayerStumbleSyncPayload> CODEC = PacketCodec.tuple(
		Uuids.PACKET_CODEC,
		PlayerStumbleSyncPayload::playerUuid,
		PacketCodecs.VAR_INT,
		PlayerStumbleSyncPayload::stumbleTicks,
		PlayerStumbleSyncPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/TargetMedicalSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import com.minecu.health.BodyPart;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public record TargetMedicalSyncPayload(
	UUID targetUuid,
	String targetName,
	String characterId,
	float[] hp,
	int[] bleedLevel,
	int[] bleedTicks,
	float condition,
	int[] legTraumaType,
	int[] legTraumaTicks,
	boolean[] legSplinted,
	float immunity,
	float[] infection,
	float[] blockedMaxHp,
	float thirst,
	float foodLevel,
	List<EffectEntry> effects,
	boolean openScreen,
	boolean closeNotice
) implements CustomPayload {
	public record EffectEntry(String effectId, int amplifier, int durationTicks, boolean infinite) {
	}

	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "target_medical_sync");
	public static final CustomPayload.Id<TargetMedicalSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, TargetMedicalSyncPayload> CODEC = PacketCodec.of(
		TargetMedicalSyncPayload::write,
		TargetMedicalSyncPayload::read
	);

	private void write(RegistryByteBuf buf) {
		buf.writeUuid(this.targetUuid);
		buf.writeString(this.targetName == null ? "" : this.targetName);
		buf.writeString(this.characterId == null ? "" : this.characterId);
		for (int i = 0; i < BodyPart.COUNT; i++) {
			buf.writeFloat(i < this.hp.length ? this.hp[i] : BodyPart.MAX_HP);
			buf.writeVarInt(i < this.bleedLevel.length ? this.bleedLevel[i] : 0);
			buf.writeVarInt(i < this.bleedTicks.length ? this.bleedTicks[i] : 0);
		}
		buf.writeFloat(this.condition);
		for (int i = 0; i < 2; i++) {
			buf.writeVarInt(this.legTraumaType != null && i < this.legTraumaType.length ? this.legTraumaType[i] : 0);
			buf.writeVarInt(this.legTraumaTicks != null && i < this.legTraumaTicks.length ? this.legTraumaTicks[i] : 0);
			buf.writeBoolean(this.legSplinted != null && i < this.legSplinted.length && this.legSplinted[i]);
		}
		buf.writeFloat(this.immunity);
		for (int i = 0; i < BodyPart.COUNT; i++) {
			buf.writeFloat(this.infection != null && i < this.infection.length ? this.infection[i] : 0.0F);
			buf.writeFloat(this.blockedMaxHp != null && i < this.blockedMaxHp.length ? this.blockedMaxHp[i] : 0.0F);
		}
		buf.writeFloat(this.thirst);
		buf.writeFloat(this.foodLevel);
		int count = this.effects == null ? 0 : this.effects.size();
		buf.writeVarInt(count);
		if (this.effects != null) {
			for (EffectEntry e : this.effects) {
				buf.writeString(e.effectId() == null ? "" : e.effectId());
				buf.writeVarInt(e.amplifier());
				buf.writeVarInt(e.durationTicks());
				buf.writeBoolean(e.infinite());
			}
		}
		buf.writeBoolean(this.openScreen);
		buf.writeBoolean(this.closeNotice);
	}

	private static TargetMedicalSyncPayload read(RegistryByteBuf buf) {
		UUID uuid = buf.readUuid();
		String name = buf.readString();
		String charId = buf.readString();
		float[] hp = new float[BodyPart.COUNT];
		int[] bleedLevel = new int[BodyPart.COUNT];
		int[] bleedTicks = new int[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			hp[i] = buf.readFloat();
			bleedLevel[i] = buf.readVarInt();
			bleedTicks[i] = buf.readVarInt();
		}
		float condition = buf.readFloat();
		int[] legType = new int[2];
		int[] legTicks = new int[2];
		boolean[] legSplinted = new boolean[2];
		for (int i = 0; i < 2; i++) {
			legType[i] = buf.readVarInt();
			legTicks[i] = buf.readVarInt();
			legSplinted[i] = buf.readBoolean();
		}
		float immunity = buf.readFloat();
		float[] infection = new float[BodyPart.COUNT];
		float[] blockedMaxHp = new float[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			infection[i] = buf.readFloat();
			blockedMaxHp[i] = buf.readFloat();
		}
		float thirst = buf.readFloat();
		float food = buf.readFloat();
		int count = Math.max(0, Math.min(64, buf.readVarInt()));
		List<EffectEntry> effects = new ArrayList<>(count);
		for (int i = 0; i < count; i++) {
			String effId = buf.readString();
			int amp = buf.readVarInt();
			int dur = buf.readVarInt();
			boolean inf = buf.readBoolean();
			effects.add(new EffectEntry(effId, amp, dur, inf));
		}
		boolean open = buf.readBoolean();
		boolean close = buf.readBoolean();
		return new TargetMedicalSyncPayload(uuid, name, charId, hp, bleedLevel, bleedTicks, condition, legType, legTicks, legSplinted, immunity, infection, blockedMaxHp, thirst, food, effects, open, close);
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/CloseMedicalInspectC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record CloseMedicalInspectC2SPayload() implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "close_medical_inspect");
	public static final CustomPayload.Id<CloseMedicalInspectC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, CloseMedicalInspectC2SPayload> CODEC = PacketCodec.unit(new CloseMedicalInspectC2SPayload());

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/TargetMedicalActionC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

import java.util.UUID;

public record TargetMedicalActionC2SPayload(
	UUID targetUuid,
	int slotIndex,
	int partIndex,
	int actionType,
	int durabilityCost,
	boolean fullWrap
) implements CustomPayload {
	public static final int ACTION_START_BANDAGE = 0;
	public static final int ACTION_FINISH_BANDAGE = 1;
	public static final int ACTION_APPLY_ITEM = 2;
	public static final int ACTION_FINISH_SPLINT = 3;
	public static final int ACTION_OVERTIGHT_SPLINT = 4;

	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "target_medical_action");
	public static final CustomPayload.Id<TargetMedicalActionC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, TargetMedicalActionC2SPayload> CODEC = PacketCodec.of(
		TargetMedicalActionC2SPayload::write,
		TargetMedicalActionC2SPayload::read
	);

	private void write(RegistryByteBuf buf) {
		buf.writeUuid(this.targetUuid);
		buf.writeVarInt(this.slotIndex);
		buf.writeVarInt(this.partIndex);
		buf.writeVarInt(this.actionType);
		buf.writeVarInt(this.durabilityCost);
		buf.writeBoolean(this.fullWrap);
	}

	private static TargetMedicalActionC2SPayload read(RegistryByteBuf buf) {
		UUID targetUuid = buf.readUuid();
		int slotIndex = buf.readVarInt();
		int partIndex = buf.readVarInt();
		int actionType = buf.readVarInt();
		int durabilityCost = buf.readVarInt();
		boolean fullWrap = buf.readBoolean();
		return new TargetMedicalActionC2SPayload(targetUuid, slotIndex, partIndex, actionType, durabilityCost, fullWrap);
	}

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/health/BodyHealthState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.health;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.math.MathHelper;
import net.minecraft.world.PersistentState;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

public class BodyHealthState extends PersistentState {
	private static final String STATE_KEY = "mine_cu_body_health_state";
	private final Map<UUID, PlayerBodyData> byPlayer = new HashMap<>();

	public static final Type<BodyHealthState> TYPE = new Type<>(
		BodyHealthState::new,
		BodyHealthState::fromNbt,
		null
	);

	public static final int TRAUMA_NONE = 0;
	public static final int TRAUMA_DISPLACEMENT = 1;
	public static final int TRAUMA_FRACTURE = 2;

	public static class PlayerBodyData {
		public final float[] hp = new float[BodyPart.COUNT];
		public final int[] bleedLevel = new int[BodyPart.COUNT];
		public final int[] bleedTicks = new int[BodyPart.COUNT];
		public float condition = 100.0F;
		public final int[] legTraumaType = new int[2];
		public final int[] legTraumaTicks = new int[2];
		public final boolean[] legSplinted = new boolean[2];
		public float immunity = BodyPart.START_IMMUNITY;
		public final float[] infection = new float[BodyPart.COUNT];
		public final float[] blockedMaxHp = new float[BodyPart.COUNT];

		public PlayerBodyData() {
			resetFull();
		}

		public void resetFull() {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				this.hp[i] = BodyPart.MAX_HP;
				this.bleedLevel[i] = 0;
				this.bleedTicks[i] = 0;
				this.infection[i] = 0.0F;
				this.blockedMaxHp[i] = 0.0F;
			}
			this.condition = 100.0F;
			this.immunity = BodyPart.START_IMMUNITY;
			for (int i = 0; i < 2; i++) {
				this.legTraumaType[i] = TRAUMA_NONE;
				this.legTraumaTicks[i] = 0;
				this.legSplinted[i] = false;
			}
		}

		public float getEffectiveMaxHp(int partIdx) {
			if (partIdx < 0 || partIdx >= BodyPart.COUNT) {
				return BodyPart.MAX_HP;
			}
			return MathHelper.clamp(BodyPart.MAX_HP - this.blockedMaxHp[partIdx], 0.0F, BodyPart.MAX_HP);
		}

		public boolean hasAnyInfection() {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				if (this.infection[i] > 0.05F) {
					return true;
				}
			}
			return false;
		}

		public boolean hasAnyBlockedMaxHp() {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				if (this.blockedMaxHp[i] > 0.05F) {
					return true;
				}
			}
			return false;
		}

		public boolean hasAnyBleeding() {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				if (this.bleedLevel[i] > 0 && this.bleedTicks[i] > 0) {
					return true;
				}
			}
			return false;
		}

		public boolean hasAnyLegTrauma() {
			for (int i = 0; i < 2; i++) {
				if (this.legTraumaType[i] != TRAUMA_NONE && this.legTraumaTicks[i] > 0) {
					return true;
				}
			}
			return false;
		}

		public static int legIndexForPart(BodyPart part) {
			if (part == BodyPart.LEFT_LEG) return 0;
			if (part == BodyPart.RIGHT_LEG) return 1;
			return -1;
		}

		public static BodyPart partForLegIndex(int legIdx) {
			return legIdx == 0 ? BodyPart.LEFT_LEG : BodyPart.RIGHT_LEG;
		}
	}

	public PlayerBodyData getOrCreate(UUID uuid) {
		return this.byPlayer.computeIfAbsent(uuid, k -> {
			this.markDirty();
			return new PlayerBodyData();
		});
	}

	@Override
	public NbtCompound writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		NbtCompound players = new NbtCompound();
		for (Map.Entry<UUID, PlayerBodyData> entry : this.byPlayer.entrySet()) {
			NbtCompound tag = new NbtCompound();
			PlayerBodyData d = entry.getValue();
			for (int i = 0; i < BodyPart.COUNT; i++) {
				tag.putFloat("hp_" + i, d.hp[i]);
				tag.putInt("lvl_" + i, d.bleedLevel[i]);
				tag.putInt("ticks_" + i, d.bleedTicks[i]);
				tag.putFloat("inf_" + i, d.infection[i]);
				tag.putFloat("blk_" + i, d.blockedMaxHp[i]);
			}
			tag.putFloat("condition", d.condition);
			tag.putFloat("immunity", d.immunity);
			for (int i = 0; i < 2; i++) {
				tag.putInt("leg_type_" + i, d.legTraumaType[i]);
				tag.putInt("leg_ticks_" + i, d.legTraumaTicks[i]);
				tag.putBoolean("leg_splint_" + i, d.legSplinted[i]);
			}
			players.put(entry.getKey().toString(), tag);
		}
		nbt.put("players", players);
		return nbt;
	}

	public static BodyHealthState fromNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		BodyHealthState state = new BodyHealthState();
		NbtCompound players = nbt.getCompound("players");
		for (String key : players.getKeys()) {
			try {
				UUID uuid = UUID.fromString(key);
				NbtCompound tag = players.getCompound(key);
				PlayerBodyData d = new PlayerBodyData();
				for (int i = 0; i < BodyPart.COUNT; i++) {
					d.infection[i] = tag.contains("inf_" + i)
						? MathHelper.clamp(tag.getFloat("inf_" + i), 0.0F, 100.0F)
						: 0.0F;
					d.blockedMaxHp[i] = tag.contains("blk_" + i)
						? MathHelper.clamp(tag.getFloat("blk_" + i), 0.0F, BodyPart.MAX_HP)
						: 0.0F;
					float effMax = d.getEffectiveMaxHp(i);
					d.hp[i] = tag.contains("hp_" + i)
						? MathHelper.clamp(tag.getFloat("hp_" + i), 0.0F, effMax)
						: effMax;
					d.bleedLevel[i] = MathHelper.clamp(tag.getInt("lvl_" + i), 0, BodyPart.MAX_BLEED_LEVEL);
					d.bleedTicks[i] = Math.max(0, tag.getInt("ticks_" + i));
				}
				d.condition = tag.contains("condition")
					? MathHelper.clamp(tag.getFloat("condition"), 0.0F, 100.0F)
					: 100.0F;
				d.immunity = tag.contains("immunity")
					? MathHelper.clamp(tag.getFloat("immunity"), 0.0F, BodyPart.MAX_IMMUNITY)
					: BodyPart.START_IMMUNITY;
				for (int i = 0; i < 2; i++) {
					d.legTraumaType[i] = MathHelper.clamp(tag.getInt("leg_type_" + i), 0, TRAUMA_FRACTURE);
					d.legTraumaTicks[i] = Math.max(0, tag.getInt("leg_ticks_" + i));
					d.legSplinted[i] = tag.getBoolean("leg_splint_" + i);
					if (d.legTraumaType[i] == TRAUMA_NONE || d.legTraumaTicks[i] <= 0) {
						d.legTraumaType[i] = TRAUMA_NONE;
						d.legTraumaTicks[i] = 0;
						d.legSplinted[i] = false;
					}
				}
				state.byPlayer.put(uuid, d);
			} catch (IllegalArgumentException ignored) {
			}
		}
		return state;
	}

	public static BodyHealthState get(MinecraftServer server) {
		return server.getOverworld().getPersistentStateManager().getOrCreate(TYPE, STATE_KEY);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/health/BodyHealthManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.health;

import com.minecu.block.BearTrapBlock;
import com.minecu.item.CrudeBandageItem;
import com.minecu.item.SplintItem;
import com.minecu.network.BandageWrapC2SPayload;
import com.minecu.network.BodyHealthSyncPayload;
import com.minecu.network.LegTraumaActionC2SPayload;
import com.minecu.network.PlayerStumbleSyncPayload;
import com.minecu.network.TraumaDebuffPayload;
import com.minecu.registry.ModBlocks;
import com.minecu.registry.ModItems;
import com.minecu.registry.ModStatusEffects;
import com.minecu.survival.ThirstManager;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.block.BlockState;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.damage.DamageTypes;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.AxeItem;
import net.minecraft.item.ItemStack;
import net.minecraft.item.SwordItem;
import net.minecraft.item.TridentItem;
import net.minecraft.particle.DustParticleEffect;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.registry.tag.DamageTypeTags;
import net.minecraft.registry.tag.ItemTags;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.math.random.Random;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class BodyHealthManager {
	private static final float[] PART_WEIGHTS = {1.35F, 1.45F, 0.80F, 0.80F, 0.80F, 0.80F};
	private static final float TOTAL_WEIGHT = 6.00F;
	private static final float VANILLA_TO_BODY_SCALE = BodyPart.MAX_HP / 20.0F;
	private static final int TRAUMA_CHECK_INTERVAL_TICKS = 100; // Кожні 5 секунд
	private static final int MAX_DISPLACEMENT_TICKS = 7200; // 6 хвилин
	private static final int MIN_FRACTURE_TICKS = 9600;     // 8 хвилин
	private static final int MAX_FRACTURE_TICKS = 24000;    // 20 хвилин
	private static final ThreadLocal<Boolean> INTERNAL_HEALTH_OP = ThreadLocal.withInitial(() -> false);
	private static final Map<UUID, Float> LAST_SYNCED_VANILLA_HP = new ConcurrentHashMap<>();
	private static final Map<UUID, Float> LAST_SYNCED_CONDITION = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> SYNC_TICK_COUNTER = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> TRAUMA_TICK_COUNTER = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> PAINKILLER_TRACKER = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> ANTISEPTIC_REGEN_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> ANTISEPTIC_REGEN_MASK = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> ADRENALINE_CRASH_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Long> LAST_FRACTURE_JUMP_TICK = new ConcurrentHashMap<>();
	private static final Map<UUID, Float> CONDITION_SHOCK_PENALTY = new ConcurrentHashMap<>();
	private static final Map<UUID, BlockPos> TRAPPED_IN_BEAR_TRAP = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> STERILE_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> VITAMIN_RECOVERY_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Vec3d> LAST_IMMUNITY_POS = new ConcurrentHashMap<>();
	private static final Map<UUID, Float> LAST_SYNCED_IMMUNITY = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> IMMUNITY_SEC_COUNTER = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> NECROSIS_WARN_COOLDOWN = new ConcurrentHashMap<>();
	private static final DustParticleEffect BLOOD_PARTICLE = new DustParticleEffect(new Vector3f(0.75F, 0.05F, 0.08F), 0.9F);

	public static float bleedRatePerTick(int level) {
		return BodyPart.bleedDamagePerSecond(level) / 20.0F;
	}

	public static int defaultBleedSeconds(int level) {
		int clamped = MathHelper.clamp(level, 1, BodyPart.MAX_BLEED_LEVEL);
		return 25 + clamped * 8;
	}

	public static int computePainLevel(float condition) {
		if (condition > 90.0F) {
			return 0;
		}
		return MathHelper.clamp((int) Math.floor((90.0F - condition) / 10.0F) + 1, 1, 10);
	}

	public static float computeOverallHp(BodyHealthState.PlayerBodyData data) {
		if (data.hp[BodyPart.HEAD.ordinal()] <= 0.0F || data.hp[BodyPart.TORSO.ordinal()] <= 0.0F) {
			return 0.0F;
		}
		float weighted = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			weighted += data.hp[i] * PART_WEIGHTS[i];
		}
		float avgPartHp = weighted / TOTAL_WEIGHT;
		float result = avgPartHp * (20.0F / BodyPart.MAX_HP);
		return MathHelper.clamp(result, 0.5F, 20.0F);
	}

	public static void sync(ServerPlayerEntity player) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState.PlayerBodyData data = BodyHealthState.get(server).getOrCreate(player.getUuid());
		LAST_SYNCED_CONDITION.put(player.getUuid(), data.condition);
		LAST_SYNCED_IMMUNITY.put(player.getUuid(), data.immunity);
		ServerPlayNetworking.send(
			player,
			new BodyHealthSyncPayload(
				data.hp.clone(),
				data.bleedLevel.clone(),
				data.bleedTicks.clone(),
				data.condition,
				data.legTraumaType.clone(),
				data.legTraumaTicks.clone(),
				data.legSplinted.clone(),
				data.immunity,
				data.infection.clone(),
				data.blockedMaxHp.clone()
			)
		);
	}

	public static void onDisconnect(UUID uuid) {
		LAST_SYNCED_VANILLA_HP.remove(uuid);
		LAST_SYNCED_CONDITION.remove(uuid);
		SYNC_TICK_COUNTER.remove(uuid);
		TRAUMA_TICK_COUNTER.remove(uuid);
		PAINKILLER_TRACKER.remove(uuid);
		ANTISEPTIC_REGEN_TICKS.remove(uuid);
		ANTISEPTIC_REGEN_MASK.remove(uuid);
		ADRENALINE_CRASH_TICKS.remove(uuid);
		LAST_FRACTURE_JUMP_TICK.remove(uuid);
		CONDITION_SHOCK_PENALTY.remove(uuid);
		TRAPPED_IN_BEAR_TRAP.remove(uuid);
		STERILE_TICKS.remove(uuid);
		VITAMIN_RECOVERY_TICKS.remove(uuid);
		LAST_IMMUNITY_POS.remove(uuid);
		LAST_SYNCED_IMMUNITY.remove(uuid);
		IMMUNITY_SEC_COUNTER.remove(uuid);
		NECROSIS_WARN_COOLDOWN.remove(uuid);
	}

	public static void clearCaches() {
		LAST_SYNCED_VANILLA_HP.clear();
		LAST_SYNCED_CONDITION.clear();
		SYNC_TICK_COUNTER.clear();
		TRAUMA_TICK_COUNTER.clear();
		PAINKILLER_TRACKER.clear();
		ANTISEPTIC_REGEN_TICKS.clear();
		ANTISEPTIC_REGEN_MASK.clear();
		ADRENALINE_CRASH_TICKS.clear();
		LAST_FRACTURE_JUMP_TICK.clear();
		CONDITION_SHOCK_PENALTY.clear();
		TRAPPED_IN_BEAR_TRAP.clear();
		STERILE_TICKS.clear();
		VITAMIN_RECOVERY_TICKS.clear();
		LAST_IMMUNITY_POS.clear();
		LAST_SYNCED_IMMUNITY.clear();
		IMMUNITY_SEC_COUNTER.clear();
		NECROSIS_WARN_COOLDOWN.clear();
	}

	public static void addConditionShock(ServerPlayerEntity player, float amount) {
		if (player == null || amount <= 0.0F) {
			return;
		}
		UUID uuid = player.getUuid();
		float next = Math.min(35.0F, CONDITION_SHOCK_PENALTY.getOrDefault(uuid, 0.0F) + amount);
		CONDITION_SHOCK_PENALTY.put(uuid, next);
	}

	public static void healAll(ServerPlayerEntity player) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		data.resetFull();
		state.markDirty();

		PAINKILLER_TRACKER.remove(player.getUuid());
		ANTISEPTIC_REGEN_TICKS.remove(player.getUuid());
		ANTISEPTIC_REGEN_MASK.remove(player.getUuid());
		ADRENALINE_CRASH_TICKS.remove(player.getUuid());
		LAST_FRACTURE_JUMP_TICK.remove(player.getUuid());
		CONDITION_SHOCK_PENALTY.remove(player.getUuid());
		TRAPPED_IN_BEAR_TRAP.remove(player.getUuid());
		STERILE_TICKS.remove(player.getUuid());
		VITAMIN_RECOVERY_TICKS.remove(player.getUuid());
		LAST_IMMUNITY_POS.remove(player.getUuid());
		IMMUNITY_SEC_COUNTER.remove(player.getUuid());
		NECROSIS_WARN_COOLDOWN.remove(player.getUuid());
		INTERNAL_HEALTH_OP.set(true);
		try {
			player.setHealth(player.getMaxHealth());
			player.removeStatusEffect(ModStatusEffects.BLEEDING);
			player.removeStatusEffect(ModStatusEffects.STUMBLE);
			player.removeStatusEffect(ModStatusEffects.DISORIENTATION);
			player.removeStatusEffect(ModStatusEffects.AFTERIMAGE);
			player.removeStatusEffect(ModStatusEffects.PAINKILLER);
			player.removeStatusEffect(ModStatusEffects.NUMBNESS);
			player.removeStatusEffect(ModStatusEffects.PAIN);
			player.removeStatusEffect(ModStatusEffects.BONE_DISPLACEMENT);
			player.removeStatusEffect(ModStatusEffects.FRACTURE);
			player.removeStatusEffect(ModStatusEffects.INFECTION);
			player.removeStatusEffect(ModStatusEffects.ANTIBIOTICS);
			player.removeStatusEffect(ModStatusEffects.IMMUNE_BOOST);
		} finally {
			INTERNAL_HEALTH_OP.set(false);
		}
		if (player instanceof TraumaStumbleAccess access) {
			access.minecu$setStumbleTicks(0);
		}
		TRAUMA_TICK_COUNTER.remove(player.getUuid());
		ServerPlayNetworking.send(player, new TraumaDebuffPayload(0, 0, 0));
		syncStumbleToTrackers(player, 0);
		LAST_SYNCED_VANILLA_HP.put(player.getUuid(), player.getHealth());
		sync(player);
	}

	public static void applyPainkillers(ServerPlayerEntity player) {
		if (player == null) {
			return;
		}
		List<RegistryEntry<StatusEffect>> toRemove = new ArrayList<>();
		for (StatusEffectInstance inst : player.getStatusEffects()) {
			RegistryEntry<StatusEffect> type = inst.getEffectType();
			if (type.value().getCategory() == StatusEffectCategory.HARMFUL
				&& !type.equals(ModStatusEffects.BLEEDING)
				&& !type.equals(ModStatusEffects.AFTERIMAGE)) {
				toRemove.add(type);
			}
		}
		for (RegistryEntry<StatusEffect> type : toRemove) {
			player.removeStatusEffect(type);
		}
		if (player instanceof TraumaStumbleAccess access && access.minecu$getStumbleTicks() > 0) {
			access.minecu$setStumbleTicks(0);
			syncStumbleToTrackers(player, 0);
		}
		ServerPlayNetworking.send(player, new TraumaDebuffPayload(0, 0, 0));

		// Знеболення 2 хв (2400 тіків), маскування стану кінцівок 1 хв (1200 тіків)
		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.PAINKILLER, 2400, 0, false, false, true));
		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.NUMBNESS, 1200, 0, false, false, true));
		PAINKILLER_TRACKER.put(player.getUuid(), 2400);

		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.ENTITY_GENERIC_DRINK,
			SoundCategory.PLAYERS,
			0.75F,
			1.25F
		);
	}

	private static void applyPainkillerWithdrawal(ServerPlayerEntity player) {
		Random rng = player.getRandom();
		int nauseaTicks = 200 + rng.nextInt(401); // 10..30с
		int weakTicks = 200 + rng.nextInt(401);   // 10..30с
		int slowTicks = 200 + rng.nextInt(401);   // 10..30с
		int nauseaAmp = rng.nextInt(3);           // I..III рівень
		int weakAmp = rng.nextInt(4);             // I..IV рівень
		int slowAmp = rng.nextInt(4);             // I..IV рівень
		player.addStatusEffect(new StatusEffectInstance(StatusEffects.NAUSEA, nauseaTicks, nauseaAmp, false, false, true));
		player.addStatusEffect(new StatusEffectInstance(StatusEffects.WEAKNESS, weakTicks, weakAmp, false, false, true));
		player.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOWNESS, slowTicks, slowAmp, false, false, true));
	}

	private static void syncStumbleToTrackers(ServerPlayerEntity player, int ticks) {
		PlayerStumbleSyncPayload packet = new PlayerStumbleSyncPayload(player.getUuid(), Math.max(0, ticks));
		ServerPlayNetworking.send(player, packet);
		for (ServerPlayerEntity tracker : PlayerLookup.tracking(player)) {
			if (tracker != player) {
				ServerPlayNetworking.send(tracker, packet);
			}
		}
	}

	public static void applyBleed(ServerPlayerEntity player, BodyPart part, int level, int ticks) {
		MinecraftServer server = player.getServer();
		if (server == null || part == null || level <= 0 || ticks <= 0) {
			return;
		}
		int clampedLevel = MathHelper.clamp(level, 1, BodyPart.MAX_BLEED_LEVEL);
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		int idx = part.ordinal();
		data.bleedLevel[idx] = Math.max(data.bleedLevel[idx], clampedLevel);
		data.bleedTicks[idx] = Math.max(data.bleedTicks[idx], ticks);
		state.markDirty();
		syncStatusEffect(player, data);
		sync(player);
	}

	public static void applyPartDamageCommand(ServerPlayerEntity player, BodyPart part, float amount) {
		MinecraftServer server = player.getServer();
		if (server == null || part == null || amount <= 0.0F) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		applyDamageToPart(data, part, amount);
		state.markDirty();
		applyOverallToVanilla(player, data);
		sync(player);
	}

	public static void setConditionCommand(ServerPlayerEntity player, float value) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		data.condition = MathHelper.clamp(value, 0.0F, 100.0F);
		state.markDirty();
		syncPainEffect(player, data.condition);
		sync(player);
	}

	public static void setLegTraumaCommand(ServerPlayerEntity player, int legIdx, int type, int ticks) {
		MinecraftServer server = player.getServer();
		if (server == null || legIdx < 0 || legIdx > 1) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		if (type <= BodyHealthState.TRAUMA_NONE) {
			data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_NONE;
			data.legTraumaTicks[legIdx] = 0;
			data.legSplinted[legIdx] = false;
		} else {
			int clampedTicks = type == BodyHealthState.TRAUMA_DISPLACEMENT
				? MathHelper.clamp(ticks, 20, MAX_DISPLACEMENT_TICKS)
				: Math.max(20, ticks);
			data.legTraumaType[legIdx] = type;
			data.legTraumaTicks[legIdx] = clampedTicks;
			data.legSplinted[legIdx] = false;
		}
		state.markDirty();
		syncLegTraumaEffects(player, data);
		sync(player);
	}

	public static void setImmunityCommand(ServerPlayerEntity player, float value) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		data.immunity = MathHelper.clamp(value, 0.0F, BodyPart.MAX_IMMUNITY);
		state.markDirty();
		sync(player);
	}

	public static void setInfectionCommand(ServerPlayerEntity player, BodyPart part, float value) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		float clamped = MathHelper.clamp(value, 0.0F, BodyPart.MAX_HP);
		if (part == null) {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				data.infection[i] = clamped;
				if (clamped <= 0.0F) {
					data.blockedMaxHp[i] = 0.0F;
				}
			}
		} else {
			int idx = part.ordinal();
			data.infection[idx] = clamped;
			if (clamped <= 0.0F) {
				data.blockedMaxHp[idx] = 0.0F;
			}
		}
		state.markDirty();
		syncInfectionEffect(player, data);
		sync(player);
	}

	public static void onFractureJump(ServerPlayerEntity player) {
		MinecraftServer server = player.getServer();
		if (server == null || player.isCreative() || player.isSpectator() || !player.isAlive()) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		boolean leftFrac = data.legTraumaType[0] == BodyHealthState.TRAUMA_FRACTURE && data.legTraumaTicks[0] > 0;
		boolean rightFrac = data.legTraumaType[1] == BodyHealthState.TRAUMA_FRACTURE && data.legTraumaTicks[1] > 0;
		if (!leftFrac && !rightFrac) {
			return;
		}
		long now = player.getWorld().getTime();
		Long prev = LAST_FRACTURE_JUMP_TICK.get(player.getUuid());
		if (prev != null && now - prev < 10L) {
			return;
		}
		LAST_FRACTURE_JUMP_TICK.put(player.getUuid(), now);

		if (leftFrac) {
			applyDamageToPart(data, BodyPart.LEFT_LEG, 7.5F);
		}
		if (rightFrac) {
			applyDamageToPart(data, BodyPart.RIGHT_LEG, 7.5F);
		}
		addConditionShock(player, 6.0F);
		state.markDirty();

		player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_SKELETON_HURT, SoundCategory.PLAYERS, 0.85F, 0.8F);
		player.sendMessage(Text.literal("§c[Mine:CU] Перелом! Стрибок завдає болю й шкоди нозі."), true);
		syncPainEffect(player, data.condition);
		applyOverallToVanilla(player, data);
		sync(player);
	}

	public static void onLegTraumaAction(ServerPlayerEntity player, LegTraumaActionC2SPayload payload) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		int legIdx = payload.legIndex();
		if (legIdx < 0 || legIdx > 1) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());

		switch (payload.actionType()) {
			case LegTraumaActionC2SPayload.ACTION_FINISH_REDUCTION -> {
				if (data.legTraumaType[legIdx] == BodyHealthState.TRAUMA_DISPLACEMENT && data.legTraumaTicks[legIdx] > 0) {
					data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_NONE;
					data.legTraumaTicks[legIdx] = 0;
					data.legSplinted[legIdx] = false;
					state.markDirty();
					player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_SKELETON_STEP, SoundCategory.PLAYERS, 0.9F, 1.3F);
					player.sendMessage(
						Text.literal("§a[Mine:CU] Кістку вправлено: " + BodyHealthState.PlayerBodyData.partForLegIndex(legIdx).displayNameUk),
						true
					);
					syncLegTraumaEffects(player, data);
					sync(player);
				} else {
					sync(player);
				}
			}
			case LegTraumaActionC2SPayload.ACTION_OVERTIGHT_PENALTY -> {
				addConditionShock(player, 9.0F);
				state.markDirty();
				player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_PLAYER_HURT, SoundCategory.PLAYERS, 0.65F, 1.25F);
				player.sendMessage(Text.literal("§c[Mine:CU] Пережато ганчірку! Стан персонажа погіршився."), true);
				syncPainEffect(player, data.condition);
				sync(player);
			}
			case LegTraumaActionC2SPayload.ACTION_FINISH_SPLINT -> {
				Hand hand = payload.handIndex() == 1 ? Hand.OFF_HAND : Hand.MAIN_HAND;
				ItemStack stack = player.getStackInHand(hand);
				if (!(stack.getItem() instanceof SplintItem splint) || splint.isMedical() != payload.medical()) {
					return;
				}
				if (applySplintToPlayer(player, player, legIdx, splint.isMedical(), stack, -1, hand)) {
					state.markDirty();
				}
			}
			default -> {
			}
		}
	}

	public static boolean applySplintToPlayer(
		ServerPlayerEntity applier,
		ServerPlayerEntity target,
		int legIdx,
		boolean medical,
		ItemStack stack,
		int slotIndex,
		Hand hand
	) {
		MinecraftServer server = target.getServer();
		if (server == null || legIdx < 0 || legIdx > 1 || stack.isEmpty()) {
			return false;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(target.getUuid());
		if (data.legTraumaType[legIdx] == BodyHealthState.TRAUMA_NONE || data.legTraumaTicks[legIdx] <= 0) {
			sync(target);
			return false;
		}
		if (data.legSplinted[legIdx]) {
			applier.sendMessage(Text.literal("§e[Mine:CU] На цю травму шину вже накладено! Чекайте кінця таймера."), true);
			sync(target);
			return false;
		}

		BodyPart legPart = BodyHealthState.PlayerBodyData.partForLegIndex(legIdx);
		int remaining = data.legTraumaTicks[legIdx];
		int instantThreshold = medical ? 7200 : 3600; // <= 6 хв для медичної, <= 3 хв для саморобної
		int divisor = medical ? 6 : 4;

		boolean instantClear = remaining <= instantThreshold;
		if (instantClear) {
			data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_NONE;
			data.legTraumaTicks[legIdx] = 0;
			data.legSplinted[legIdx] = false;
		} else {
			data.legTraumaTicks[legIdx] = Math.max(1, remaining / divisor);
			data.legSplinted[legIdx] = true;
		}

		if (!applier.isCreative()) {
			stack.decrement(1);
			if (slotIndex >= 0) {
				applier.getInventory().markDirty();
				applier.currentScreenHandler.sendContentUpdates();
				applier.playerScreenHandler.syncState();
			} else if (hand != null) {
				applier.getInventory().markDirty();
			}
		}

		state.markDirty();
		target.getWorld().playSound(
			null,
			target.getBlockPos(),
			medical ? SoundEvents.ITEM_ARMOR_EQUIP_LEATHER.value() : SoundEvents.BLOCK_WOOL_PLACE,
			SoundCategory.PLAYERS,
			0.9F,
			medical ? 1.15F : 1.0F
		);

		String splintName = medical ? "медичну шину" : "саморобну шину";
		if (instantClear) {
			applier.sendMessage(Text.literal("§a[Mine:CU] Накладено " + splintName + " — травму знято: " + legPart.displayNameUk), true);
			if (applier != target) {
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + applier.getName().getString() + " §aнаклав вам " + splintName + " — травму знято (" + legPart.displayNameUk + ")"), false);
			}
		} else {
			int leftSec = Math.max(1, data.legTraumaTicks[legIdx] / 20);
			applier.sendMessage(Text.literal(String.format("§a[Mine:CU] Шину накладено (%s): час скорочено до %dс", legPart.displayNameUk, leftSec)), true);
			if (applier != target) {
				target.sendMessage(Text.literal(String.format("§6[Mine:CU] §f%s §aнаклав вам %s (%s): лишилось %dс", applier.getName().getString(), splintName, legPart.displayNameUk, leftSec)), false);
			}
		}

		syncLegTraumaEffects(target, data);
		sync(target);
		return true;
	}

	public static void onAfterDamage(LivingEntity entity, DamageSource source, float damageTaken) {
		if (INTERNAL_HEALTH_OP.get() || !(entity instanceof ServerPlayerEntity player)) {
			return;
		}
		if (damageTaken <= 0.0F || player.isCreative() || player.isSpectator()) {
			return;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}

		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		Random random = player.getRandom();
		float bodyDamage = damageTaken * VANILLA_TO_BODY_SCALE;

		if (source.isIn(DamageTypeTags.IS_FALL)) {
			float legDmg = bodyDamage * 0.55F;
			applyDamageToPart(data, BodyPart.LEFT_LEG, legDmg);
			applyDamageToPart(data, BodyPart.RIGHT_LEG, legDmg);
			// Невелика висота (~5 блоків ≈ <= 2.6 шкоди) НЕ викликає кровотечі
			if (damageTaken > 2.6F) {
				float excess = damageTaken - 2.6F;
				float chance = MathHelper.clamp(0.18F + excess * 0.08F, 0.18F, 0.92F);
				if (random.nextFloat() < chance) {
					BodyPart leg = random.nextBoolean() ? BodyPart.LEFT_LEG : BodyPart.RIGHT_LEG;
					int lvl = MathHelper.clamp(Math.round(1.0F + excess * 0.55F), 1, 7);
					int sec = MathHelper.clamp(22 + Math.round(excess * 7.5F), 25, 110);
					upgradeBleedData(data, leg, lvl, sec * 20);
					if (damageTaken >= 9.0F && random.nextFloat() < 0.45F) {
						BodyPart otherLeg = leg == BodyPart.LEFT_LEG ? BodyPart.RIGHT_LEG : BodyPart.LEFT_LEG;
						upgradeBleedData(data, otherLeg, Math.max(1, lvl - 2), Math.max(20, sec - 20) * 20);
					}
				}
			}
			// Високе падіння (~13+ блоків ≈ fallDistance >= 12.5 або damageTaken >= 9.0): зміщення кістки або перелом
			if (player.fallDistance >= 12.5F || damageTaken >= 9.0F) {
				int firstLeg = random.nextBoolean() ? 0 : 1;
				applyFallTraumaToLeg(player, data, firstLeg, damageTaken, random);
				if ((damageTaken >= 14.5F || player.fallDistance >= 18.0F) && random.nextFloat() < 0.45F) {
					applyFallTraumaToLeg(player, data, 1 - firstLeg, damageTaken, random);
				}
			}
		} else if (source.isOf(DamageTypes.STARVE) || source.isIn(DamageTypeTags.IS_DROWNING)
			|| source.isOf(DamageTypes.MAGIC) || source.isOf(DamageTypes.WITHER) || source.isOf(DamageTypes.OUT_OF_WORLD)) {
			applyDamageToPart(data, BodyPart.TORSO, bodyDamage * 0.85F);
		} else if (source.isOf(DamageTypes.IN_WALL) || source.isOf(DamageTypes.FLY_INTO_WALL)) {
			applyDamageToPart(data, BodyPart.HEAD, bodyDamage * 0.90F);
		} else if (source.isIn(DamageTypeTags.IS_FIRE)) {
			applyDamageToPart(data, BodyPart.TORSO, bodyDamage * 0.35F);
			applyDamageToPart(data, BodyPart.LEFT_LEG, bodyDamage * 0.25F);
			applyDamageToPart(data, BodyPart.RIGHT_LEG, bodyDamage * 0.25F);
			applyDamageToPart(data, BodyPart.LEFT_ARM, bodyDamage * 0.15F);
		} else if (source.isIn(DamageTypeTags.IS_EXPLOSION)) {
			applyDamageToPart(data, BodyPart.TORSO, bodyDamage * 0.55F);
			BodyPart limb1 = pickRandomLimb(random);
			BodyPart limb2 = pickRandomLimb(random);
			applyDamageToPart(data, limb1, bodyDamage * 0.35F);
			applyDamageToPart(data, limb2, bodyDamage * 0.25F);
			float chance = MathHelper.clamp(0.45F + damageTaken * 0.05F, 0.45F, 0.95F);
			if (random.nextFloat() < chance) {
				int lvl = MathHelper.clamp(Math.round(1.5F + damageTaken * 0.65F), 2, 10);
				int sec = MathHelper.clamp(45 + Math.round(damageTaken * 6.5F), 45, 135);
				upgradeBleedData(data, limb1, lvl, sec * 20);
			}
		} else if (source.isIn(DamageTypeTags.IS_PROJECTILE)) {
			BodyPart target = pickHitPart(random);
			applyDamageToPart(data, target, bodyDamage);
			// Стріли / тризуби / арбалет: хвилина (60с) і більше залежно від урону
			if (damageTaken >= 1.0F) {
				float chance = MathHelper.clamp(0.68F + damageTaken * 0.05F, 0.68F, 0.98F);
				if (random.nextFloat() < chance) {
					int lvl = MathHelper.clamp(Math.round(1.2F + damageTaken * 0.65F), 2, 10);
					int sec = MathHelper.clamp(58 + Math.round(damageTaken * 7.5F), 60, 165);
					upgradeBleedData(data, target, lvl, sec * 20);
				}
			}
		} else if (source.isOf(DamageTypes.CACTUS) || source.isOf(DamageTypes.SWEET_BERRY_BUSH) || source.isOf(DamageTypes.THORNS)) {
			BodyPart target = pickRandomLimb(random);
			applyDamageToPart(data, target, bodyDamage);
			if (random.nextFloat() < MathHelper.clamp(0.20F + damageTaken * 0.08F, 0.20F, 0.55F)) {
				int lvl = damageTaken >= 3.0F ? 2 : 1;
				int sec = MathHelper.clamp(16 + Math.round(damageTaken * 5.0F), 18, 40);
				upgradeBleedData(data, target, lvl, sec * 20);
			}
		} else if (source.isOf(DamageTypes.STALAGMITE)) {
			BodyPart target = pickHitPart(random);
			applyDamageToPart(data, target, bodyDamage);
			if (damageTaken >= 1.5F && random.nextFloat() < MathHelper.clamp(0.55F + damageTaken * 0.06F, 0.55F, 0.95F)) {
				int lvl = MathHelper.clamp(Math.round(damageTaken * 0.65F), 2, 8);
				int sec = MathHelper.clamp(45 + Math.round(damageTaken * 6.5F), 50, 120);
				upgradeBleedData(data, target, lvl, sec * 20);
			}
			if (random.nextFloat() < 0.55F) {
				seedInfection(player, data, target, 2.0F, 10.0F, false);
			}
		} else {
			BodyPart target = pickHitPart(random);
			applyDamageToPart(data, target, bodyDamage);
			applyMeleeOrGenericBleed(player, data, target, source, damageTaken, random);
		}

		state.markDirty();
		syncStatusEffect(player, data);
		syncInfectionEffect(player, data);
		applyOverallToVanilla(player, data);
		sync(player);
	}

	private static void applyMeleeOrGenericBleed(
		ServerPlayerEntity player,
		BodyHealthState.PlayerBodyData data,
		BodyPart target,
		DamageSource source,
		float damageTaken,
		Random random
	) {
		Entity attackerEntity = source.getAttacker();
		if (attackerEntity instanceof LivingEntity attacker) {
			ItemStack weapon = attacker.getMainHandStack();
			// Пуста рука гравця — БЕЗ кровотечі
			if (attacker instanceof PlayerEntity && weapon.isEmpty()) {
				return;
			}
			boolean isBlade = !weapon.isEmpty() && (
				weapon.getItem() instanceof SwordItem
					|| weapon.getItem() instanceof AxeItem
					|| weapon.getItem() instanceof TridentItem
					|| weapon.isIn(ItemTags.SWORDS)
					|| weapon.isIn(ItemTags.AXES)
			);
			if (isBlade) {
				// Меч / сокира / тризуб: хвилина+ кровотечі залежно від шкоди
				if (damageTaken >= 1.0F) {
					float chance = MathHelper.clamp(0.75F + damageTaken * 0.04F, 0.75F, 1.0F);
					if (random.nextFloat() < chance) {
						int lvl = MathHelper.clamp(Math.round(1.4F + damageTaken * 0.68F), 2, 10);
						int sec = MathHelper.clamp(58 + Math.round(damageTaken * 8.0F), 60, 180);
						upgradeBleedData(data, target, lvl, sec * 20);
					}
					if (random.nextFloat() < 0.22F) {
						seedInfection(player, data, target, 1.0F, 7.0F, false);
					}
				}
				return;
			}
			if (!weapon.isEmpty()) {
				// Тупий інструмент або інший предмет: кровотеча лише від сильного удару
				if (damageTaken >= 3.0F) {
					float chance = MathHelper.clamp(0.15F + (damageTaken - 3.0F) * 0.06F, 0.15F, 0.45F);
					if (random.nextFloat() < chance) {
						int lvl = MathHelper.clamp(Math.round(damageTaken * 0.35F), 1, 4);
						int sec = MathHelper.clamp(22 + Math.round(damageTaken * 4.5F), 25, 65);
						upgradeBleedData(data, target, lvl, sec * 20);
					}
				}
				return;
			}
			// Моби без зброї (кігті/укус — високий шанс приховано занести заразу)
			if (damageTaken >= 2.0F) {
				float chance = MathHelper.clamp(0.25F + (damageTaken - 2.0F) * 0.065F, 0.25F, 0.65F);
				if (random.nextFloat() < chance) {
					int lvl = MathHelper.clamp(Math.round(0.8F + damageTaken * 0.50F), 1, 6);
					int sec = MathHelper.clamp(28 + Math.round(damageTaken * 5.5F), 30, 85);
					upgradeBleedData(data, target, lvl, sec * 20);
				}
			}
			if (damageTaken >= 1.0F && random.nextFloat() < 0.38F) {
				seedInfection(player, data, target, 1.5F, 9.5F, false);
			}
			return;
		}

		// Інша фізична шкода без конкретного нападника
		if (damageTaken >= 2.5F && random.nextFloat() < 0.25F) {
			int lvl = MathHelper.clamp(Math.round(damageTaken * 0.45F), 1, 5);
			int sec = MathHelper.clamp(24 + Math.round(damageTaken * 4.5F), 25, 65);
			upgradeBleedData(data, target, lvl, sec * 20);
		}
	}

	public static void onBandageWrap(ServerPlayerEntity player, BandageWrapC2SPayload payload) {
		Hand hand = payload.handIndex() == 1 ? Hand.OFF_HAND : Hand.MAIN_HAND;
		ItemStack stack = player.getStackInHand(hand);
		if (!(stack.getItem() instanceof CrudeBandageItem)) {
			return;
		}
		BodyPart part = BodyPart.byIndex(payload.partIndex());
		MinecraftServer server = player.getServer();
		if (part == null || server == null) {
			return;
		}

		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		int idx = part.ordinal();
		if (data.bleedLevel[idx] <= 0 || data.bleedTicks[idx] <= 0) {
			sync(player);
			return;
		}

		int remainingDurability = Math.max(1, stack.getMaxDamage() - stack.getDamage());
		int requestedCost = Math.max(1, payload.durabilityCost());
		int actualCost = Math.min(remainingDurability, requestedCost);

		if (payload.fullWrap() && remainingDurability >= requestedCost) {
			data.bleedLevel[idx] = 0;
			data.bleedTicks[idx] = 0;
			player.sendMessage(Text.literal("[Mine:CU] Кровотечу зупинено: " + part.displayNameUk), true);
		} else {
			float ratio = (float) actualCost / (float) requestedCost;
			int reducedTicks = Math.max(0, Math.round(data.bleedTicks[idx] * (1.0F - ratio)));
			if (reducedTicks <= 20) {
				data.bleedLevel[idx] = 0;
				data.bleedTicks[idx] = 0;
			} else {
				data.bleedTicks[idx] = reducedTicks;
				data.bleedLevel[idx] = Math.max(1, data.bleedLevel[idx] - 1);
			}
			player.sendMessage(Text.literal("[Mine:CU] Бинт закінчився — рану частково стягнуто."), true);
		}

		// Нестерильна перев'язка без антисептика/антибіотиків інколи непомітно заносить слабке зараження (Стадія 1)
		float infChance = stack.isOf(ModItems.LEATHER_BANDAGE) ? 0.22F : 0.16F;
		if (player.getRandom().nextFloat() < infChance) {
			seedInfection(player, data, part, 1.0F, 6.0F, false);
		}

		state.markDirty();

		if (!player.isCreative()) {
			EquipmentSlot slot = hand == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND;
			stack.damage(actualCost, player, slot);
		}

		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.BLOCK_WOOL_PLACE,
			SoundCategory.PLAYERS,
			0.9F,
			1.15F
		);

		syncStatusEffect(player, data);
		sync(player);
	}

	public static boolean onTargetBandageWrap(
		ServerPlayerEntity inspector,
		ServerPlayerEntity target,
		int slotIndex,
		ItemStack stack,
		int partIndex,
		int durabilityCost,
		boolean fullWrap
	) {
		if (!(stack.getItem() instanceof CrudeBandageItem)) {
			return false;
		}
		BodyPart part = BodyPart.byIndex(partIndex);
		MinecraftServer server = target.getServer();
		if (part == null || server == null) {
			return false;
		}

		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(target.getUuid());
		int idx = part.ordinal();
		if (data.bleedLevel[idx] <= 0 || data.bleedTicks[idx] <= 0) {
			sync(target);
			return false;
		}

		int remainingDurability = Math.max(1, stack.getMaxDamage() - stack.getDamage());
		int requestedCost = Math.max(1, durabilityCost);
		int actualCost = Math.min(remainingDurability, requestedCost);

		String inspectorName = inspector.getName().getString();
		String targetName = target.getName().getString();

		if (fullWrap && remainingDurability >= requestedCost) {
			data.bleedLevel[idx] = 0;
			data.bleedTicks[idx] = 0;
			target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aзупинив кровотечу: §f" + part.displayNameUk), false);
			inspector.sendMessage(Text.literal("[Mine:CU] Зупинено кровотечу (" + targetName + "): " + part.displayNameUk), true);
		} else {
			float ratio = (float) actualCost / (float) requestedCost;
			int reducedTicks = Math.max(0, Math.round(data.bleedTicks[idx] * (1.0F - ratio)));
			if (reducedTicks <= 20) {
				data.bleedLevel[idx] = 0;
				data.bleedTicks[idx] = 0;
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aзупинив кровотечу: §f" + part.displayNameUk), false);
			} else {
				data.bleedTicks[idx] = reducedTicks;
				data.bleedLevel[idx] = Math.max(1, data.bleedLevel[idx] - 1);
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §eчастково стягнув рану: §f" + part.displayNameUk), false);
			}
			inspector.sendMessage(Text.literal("[Mine:CU] Бинт закінчився — рану частково стягнуто."), true);
		}

		float infChance = stack.isOf(ModItems.LEATHER_BANDAGE) ? 0.22F : 0.16F;
		if (target.getRandom().nextFloat() < infChance) {
			seedInfection(target, data, part, 1.0F, 6.0F, false);
		}

		state.markDirty();

		if (!inspector.isCreative()) {
			EquipmentSlot eqSlot = slotIndex == 40 ? EquipmentSlot.OFFHAND : EquipmentSlot.MAINHAND;
			stack.damage(actualCost, inspector, eqSlot);
			inspector.getInventory().markDirty();
			inspector.currentScreenHandler.sendContentUpdates();
			inspector.playerScreenHandler.syncState();
		}

		target.getWorld().playSound(
			null,
			target.getBlockPos(),
			SoundEvents.BLOCK_WOOL_PLACE,
			SoundCategory.PLAYERS,
			0.9F,
			1.15F
		);

		syncStatusEffect(target, data);
		sync(target);
		return true;
	}

	public static void tickServer(MinecraftServer server) {
		BodyHealthState state = BodyHealthState.get(server);

		for (ServerPlayerEntity player : server.getPlayerManager().getPlayerList()) {
			UUID uuid = player.getUuid();
			BodyHealthState.PlayerBodyData data = state.getOrCreate(uuid);

			if (player.isCreative() || player.isSpectator()) {
				PAINKILLER_TRACKER.remove(uuid);
				ANTISEPTIC_REGEN_TICKS.remove(uuid);
				ANTISEPTIC_REGEN_MASK.remove(uuid);
				ADRENALINE_CRASH_TICKS.remove(uuid);
				TRAPPED_IN_BEAR_TRAP.remove(uuid);
				STERILE_TICKS.remove(uuid);
				VITAMIN_RECOVERY_TICKS.remove(uuid);
				LAST_IMMUNITY_POS.remove(uuid);
				IMMUNITY_SEC_COUNTER.remove(uuid);
				NECROSIS_WARN_COOLDOWN.remove(uuid);
				boolean clearedAny = false;
				if (data.hasAnyBleeding()) {
					for (int i = 0; i < BodyPart.COUNT; i++) {
						data.bleedLevel[i] = 0;
						data.bleedTicks[i] = 0;
					}
					clearedAny = true;
				}
				if (data.hasAnyLegTrauma()) {
					for (int i = 0; i < 2; i++) {
						data.legTraumaType[i] = BodyHealthState.TRAUMA_NONE;
						data.legTraumaTicks[i] = 0;
						data.legSplinted[i] = false;
					}
					clearedAny = true;
				}
				if (data.hasAnyInfection() || data.hasAnyBlockedMaxHp()) {
					for (int i = 0; i < BodyPart.COUNT; i++) {
						data.infection[i] = 0.0F;
						data.blockedMaxHp[i] = 0.0F;
					}
					clearedAny = true;
				}
				if (Math.abs(data.immunity - BodyPart.START_IMMUNITY) > 0.1F && data.immunity < BodyPart.START_IMMUNITY) {
					data.immunity = BodyPart.START_IMMUNITY;
					clearedAny = true;
				}
				if (data.condition < 99.9F) {
					data.condition = 100.0F;
					clearedAny = true;
				}
				if (clearedAny) {
					state.markDirty();
					sync(player);
				}
				if (player.hasStatusEffect(ModStatusEffects.BLEEDING)) {
					player.removeStatusEffect(ModStatusEffects.BLEEDING);
				}
				if (player.hasStatusEffect(ModStatusEffects.STUMBLE)) {
					player.removeStatusEffect(ModStatusEffects.STUMBLE);
				}
				if (player.hasStatusEffect(ModStatusEffects.DISORIENTATION)) {
					player.removeStatusEffect(ModStatusEffects.DISORIENTATION);
				}
				if (player.hasStatusEffect(ModStatusEffects.PAINKILLER)) {
					player.removeStatusEffect(ModStatusEffects.PAINKILLER);
				}
				if (player.hasStatusEffect(ModStatusEffects.NUMBNESS)) {
					player.removeStatusEffect(ModStatusEffects.NUMBNESS);
				}
				if (player.hasStatusEffect(ModStatusEffects.PAIN)) {
					player.removeStatusEffect(ModStatusEffects.PAIN);
				}
				if (player.hasStatusEffect(ModStatusEffects.BONE_DISPLACEMENT)) {
					player.removeStatusEffect(ModStatusEffects.BONE_DISPLACEMENT);
				}
				if (player.hasStatusEffect(ModStatusEffects.FRACTURE)) {
					player.removeStatusEffect(ModStatusEffects.FRACTURE);
				}
				if (player.hasStatusEffect(ModStatusEffects.INFECTION)) {
					player.removeStatusEffect(ModStatusEffects.INFECTION);
				}
				if (player.hasStatusEffect(ModStatusEffects.ANTIBIOTICS)) {
					player.removeStatusEffect(ModStatusEffects.ANTIBIOTICS);
				}
				if (player.hasStatusEffect(ModStatusEffects.IMMUNE_BOOST)) {
					player.removeStatusEffect(ModStatusEffects.IMMUNE_BOOST);
				}
				if (player instanceof TraumaStumbleAccess access && access.minecu$getStumbleTicks() > 0) {
					access.minecu$setStumbleTicks(0);
					syncStumbleToTrackers(player, 0);
				}
				LAST_SYNCED_VANILLA_HP.put(uuid, player.getHealth());
				continue;
			}

			if (!player.isAlive()) {
				PAINKILLER_TRACKER.remove(uuid);
				ANTISEPTIC_REGEN_TICKS.remove(uuid);
				ANTISEPTIC_REGEN_MASK.remove(uuid);
				ADRENALINE_CRASH_TICKS.remove(uuid);
				TRAPPED_IN_BEAR_TRAP.remove(uuid);
				STERILE_TICKS.remove(uuid);
				VITAMIN_RECOVERY_TICKS.remove(uuid);
				LAST_IMMUNITY_POS.remove(uuid);
				IMMUNITY_SEC_COUNTER.remove(uuid);
				NECROSIS_WARN_COOLDOWN.remove(uuid);
				continue;
			}

			// Утримання гравця в замкненому капкані до проходження міні-гри
			BlockPos trapPos = TRAPPED_IN_BEAR_TRAP.get(uuid);
			if (trapPos != null) {
				BlockState trapState = player.getWorld().getBlockState(trapPos);
				if (!trapState.isOf(ModBlocks.BEAR_TRAP) || trapState.get(BearTrapBlock.OPEN)) {
					TRAPPED_IN_BEAR_TRAP.remove(uuid);
				} else {
					double tx = trapPos.getX() + 0.5;
					double ty = trapPos.getY();
					double tz = trapPos.getZ() + 0.5;
					double dx = player.getX() - tx;
					double dz = player.getZ() - tz;
					if (dx * dx + dz * dz > 0.09 || Math.abs(player.getY() - ty) > 0.65) {
						player.requestTeleport(tx, ty, tz);
					}
					Vec3d vel = player.getVelocity();
					if (vel.y > 0.0 || vel.x * vel.x + vel.z * vel.z > 0.002) {
						player.setVelocity(0.0, Math.min(0.0, vel.y), 0.0);
						player.velocityModified = true;
					}
					player.setSprinting(false);
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOWNESS, 10, 6, false, false, false));
				}
			}

			boolean changed = false;
			boolean legTraumaChanged = false;

			// Підтримка ручного /effect give @p mine_cu:bleeding
			StatusEffectInstance activeEffect = player.getStatusEffect(ModStatusEffects.BLEEDING);
			if (activeEffect != null && !data.hasAnyBleeding()) {
				int lvl = MathHelper.clamp(activeEffect.getAmplifier() + 1, 1, BodyPart.MAX_BLEED_LEVEL);
				int ticks = Math.max(100, activeEffect.getDuration());
				BodyPart target = pickHitPart(player.getRandom());
				data.bleedLevel[target.ordinal()] = lvl;
				data.bleedTicks[target.ordinal()] = ticks;
				changed = true;
			}

			// Якщо гравця вилікували зовнішнім зіллям/яблуком — розподіляємо приріст HP на травмовані частини
			float currentVanillaHp = player.getHealth();
			Float prevVanillaHp = LAST_SYNCED_VANILLA_HP.get(uuid);
			if (prevVanillaHp != null && currentVanillaHp > prevVanillaHp + 0.05F) {
				float healed = currentVanillaHp - prevVanillaHp;
				distributeHeal(data, healed * 6.0F);
				changed = true;
			}

			// Відстеження знеболювального (50% ослаблення кровотечі + 3 дебафи після завершення)
			StatusEffectInstance painkillerEff = player.getStatusEffect(ModStatusEffects.PAINKILLER);
			boolean hasPainkiller = painkillerEff != null && painkillerEff.getDuration() > 0;
			if (hasPainkiller) {
				PAINKILLER_TRACKER.put(uuid, painkillerEff.getDuration());
			} else if (PAINKILLER_TRACKER.remove(uuid) != null) {
				applyPainkillerWithdrawal(player);
			}

			// Відкладений відкат після автоінжектора адреналіну (через 60с: Сповільнення I + Слабкість I на 10с)
			Integer crashTicks = ADRENALINE_CRASH_TICKS.get(uuid);
			if (crashTicks != null) {
				if (crashTicks <= 1) {
					ADRENALINE_CRASH_TICKS.remove(uuid);
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOWNESS, 200, 0, false, false, true));
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.WEAKNESS, 200, 0, false, false, true));
					player.sendMessage(Text.literal("§c[Адреналін] §fВідкат адреналіну: Сповільнення I та Слабкість I (10с)."), true);
				} else {
					ADRENALINE_CRASH_TICKS.put(uuid, crashTicks - 1);
				}
			}

			// Тікаємо таймери травм ніг (зміщення кістки / перелом)
			for (int legIdx = 0; legIdx < 2; legIdx++) {
				int tType = data.legTraumaType[legIdx];
				int tTicks = data.legTraumaTicks[legIdx];
				if (tType != BodyHealthState.TRAUMA_NONE && tTicks > 0) {
					tTicks--;
					if (tTicks <= 0) {
						BodyPart finishedLeg = BodyHealthState.PlayerBodyData.partForLegIndex(legIdx);
						data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_NONE;
						data.legTraumaTicks[legIdx] = 0;
						data.legSplinted[legIdx] = false;
						legTraumaChanged = true;
						player.sendMessage(
							Text.literal("§a[Mine:CU] " + (tType == BodyHealthState.TRAUMA_FRACTURE ? "Перелом зрісся: " : "Зміщення минуло: ") + finishedLeg.displayNameUk),
							true
						);
					} else {
						data.legTraumaTicks[legIdx] = tTicks;
					}
					changed = true;
				}
			}

			int maxBleedLevel = 0;
			int maxBleedTicks = 0;
			for (int i = 0; i < BodyPart.COUNT; i++) {
				int lvl = data.bleedLevel[i];
				int ticks = data.bleedTicks[i];
				if (lvl > 0 && ticks > 0) {
					float drain = bleedRatePerTick(lvl) * (hasPainkiller ? 0.5F : 1.0F);
					if (drain > 0.0F) {
						applyDamageToPart(data, BodyPart.byIndex(i), drain);
					}
					ticks--;
					if (ticks <= 0) {
						data.bleedLevel[i] = 0;
						data.bleedTicks[i] = 0;
					} else {
						data.bleedTicks[i] = ticks;
						if (lvl > maxBleedLevel) {
							maxBleedLevel = lvl;
						}
						if (ticks > maxBleedTicks) {
							maxBleedTicks = ticks;
						}
					}
					changed = true;
				}
			}

			int antiTicks = ANTISEPTIC_REGEN_TICKS.getOrDefault(uuid, 0);
			int antiMask = antiTicks > 0 ? ANTISEPTIC_REGEN_MASK.getOrDefault(uuid, 0) : 0;

			int sterileTicks = STERILE_TICKS.getOrDefault(uuid, 0);
			if (sterileTicks > 1) {
				STERILE_TICKS.put(uuid, sterileTicks - 1);
			} else if (sterileTicks > 0) {
				STERILE_TICKS.remove(uuid);
			}
			int vitaminTicks = VITAMIN_RECOVERY_TICKS.getOrDefault(uuid, 0);
			if (vitaminTicks > 1) {
				VITAMIN_RECOVERY_TICKS.put(uuid, vitaminTicks - 1);
			} else if (vitaminTicks > 0) {
				VITAMIN_RECOVERY_TICKS.remove(uuid);
			}
			int necrosisWarnCd = NECROSIS_WARN_COOLDOWN.getOrDefault(uuid, 0);
			if (necrosisWarnCd > 1) {
				NECROSIS_WARN_COOLDOWN.put(uuid, necrosisWarnCd - 1);
			} else if (necrosisWarnCd > 0) {
				NECROSIS_WARN_COOLDOWN.remove(uuid);
			}

			int traumaTick = TRAUMA_TICK_COUNTER.getOrDefault(uuid, 0) + 1;
			boolean fiveSecCycle = traumaTick >= TRAUMA_CHECK_INTERVAL_TICKS;
			if (fiveSecCycle) {
				TRAUMA_TICK_COUNTER.put(uuid, 0);
				// Повільна природна регенерація (+1 HP / 5с, або +3 HP / 5с для реанімованих антисептиком), обмежена effectiveMaxHp
				boolean regenApplied = false;
				for (int i = 0; i < BodyPart.COUNT; i++) {
					boolean hasLimbBleed = data.bleedLevel[i] > 0 && data.bleedTicks[i] > 0;
					float effMax = data.getEffectiveMaxHp(i);
					if (data.hp[i] > 0.0F && data.hp[i] < effMax && !hasLimbBleed) {
						float regenStep = (antiTicks > 0 && (antiMask & (1 << i)) != 0) ? 3.0F : 1.0F;
						data.hp[i] = Math.min(effMax, data.hp[i] + regenStep);
						regenApplied = true;
					}
				}
				if (regenApplied) {
					changed = true;
					SYNC_TICK_COUNTER.put(uuid, 8);
				}
			} else {
				TRAUMA_TICK_COUNTER.put(uuid, traumaTick);
			}

			int immSecTick = IMMUNITY_SEC_COUNTER.getOrDefault(uuid, 0) + 1;
			if (immSecTick >= 20) {
				IMMUNITY_SEC_COUNTER.put(uuid, 0);
				if (tickImmunityAndInfection(player, data, fiveSecCycle, sterileTicks > 0, vitaminTicks > 0)) {
					changed = true;
				}
			} else {
				IMMUNITY_SEC_COUNTER.put(uuid, immSecTick);
			}

			if (antiTicks > 0) {
				if (antiTicks <= 1) {
					ANTISEPTIC_REGEN_TICKS.remove(uuid);
					ANTISEPTIC_REGEN_MASK.remove(uuid);
				} else {
					ANTISEPTIC_REGEN_TICKS.put(uuid, antiTicks - 1);
				}
			}

			// Плавний, але відчутно швидший розрахунок стану персонажа (0..100%) та рівня статус-ефекту Біль
			float curShock = CONDITION_SHOCK_PENALTY.getOrDefault(uuid, 0.0F);
			if (curShock > 0.0F) {
				float nextShock = Math.max(0.0F, curShock - 0.04F);
				if (nextShock <= 0.001F) {
					CONDITION_SHOCK_PENALTY.remove(uuid);
				} else {
					CONDITION_SHOCK_PENALTY.put(uuid, nextShock);
				}
			}
			float targetCond = computeTargetCondition(player, data, hasPainkiller, curShock);
			float prevCond = data.condition;
			float condDiff = targetCond - prevCond;
			if (Math.abs(condDiff) <= 0.02F) {
				if (Math.abs(condDiff) > 1.0E-4F) {
					data.condition = MathHelper.clamp(targetCond, 0.0F, 100.0F);
					changed = true;
				}
			} else {
				float speed = condDiff < 0.0F
					? MathHelper.clamp(0.42F + Math.abs(condDiff) * 0.065F, 0.42F, 2.40F)
					: MathHelper.clamp(0.30F + Math.abs(condDiff) * 0.050F, 0.30F, 1.80F);
				float step = MathHelper.clamp(condDiff, -speed, speed);
				data.condition = MathHelper.clamp(prevCond + step, 0.0F, 100.0F);
				if (Math.abs(data.condition - prevCond) > 1.0E-4F) {
					changed = true;
				}
			}
			syncPainEffect(player, data.condition);
			syncLegTraumaEffects(player, data);
			syncInfectionEffect(player, data);

			if (changed) {
				state.markDirty();
			}

			if (maxBleedLevel > 0) {
				syncStatusEffect(player, data);
				if (player.age % 12 == 0 && player.getWorld() instanceof ServerWorld sw) {
					sw.spawnParticles(
						BLOOD_PARTICLE,
						player.getX(),
						player.getY() + 0.9,
						player.getZ(),
						maxBleedLevel * 2,
						0.22,
						0.35,
						0.22,
						0.01
					);
				}
			} else if (player.hasStatusEffect(ModStatusEffects.BLEEDING)) {
				player.removeStatusEffect(ModStatusEffects.BLEEDING);
			}

			if (changed) {
				applyOverallToVanilla(player, data);
			} else {
				LAST_SYNCED_VANILLA_HP.put(uuid, player.getHealth());
			}

			int syncTick = SYNC_TICK_COUNTER.getOrDefault(uuid, 0) + 1;
			Float lastCondSynced = LAST_SYNCED_CONDITION.get(uuid);
			Float lastImmSynced = LAST_SYNCED_IMMUNITY.get(uuid);
			boolean condDeltaTrigger = lastCondSynced == null || Math.abs(lastCondSynced - data.condition) >= 0.45F;
			boolean immDeltaTrigger = lastImmSynced == null || Math.abs(lastImmSynced - data.immunity) >= 0.75F;
			if ((changed && (syncTick >= 6 || maxBleedLevel == 0 || legTraumaChanged)) || condDeltaTrigger || immDeltaTrigger) {
				SYNC_TICK_COUNTER.put(uuid, 0);
				sync(player);
			} else {
				SYNC_TICK_COUNTER.put(uuid, syncTick);
			}

			StatusEffectInstance stumbleEff = player.getStatusEffect(ModStatusEffects.STUMBLE);
			if (player instanceof TraumaStumbleAccess access) {
				int curStumble = access.minecu$getStumbleTicks();
				if (stumbleEff != null && stumbleEff.getDuration() > 0) {
					if (curStumble <= 0) {
						int dur = stumbleEff.getDuration();
						access.minecu$setStumbleTicks(dur);
						syncStumbleToTrackers(player, dur);
					}
				} else if (curStumble > 0) {
					access.minecu$setStumbleTicks(0);
					syncStumbleToTrackers(player, 0);
				}
			}

			if (fiveSecCycle) {
				processTraumaDebuffs(player, data, hasPainkiller);
			}
		}
	}

	private static void processTraumaDebuffs(ServerPlayerEntity player, BodyHealthState.PlayerBodyData data, boolean hasPainkiller) {
		Random random = player.getRandom();
		int stumbleOut = -1;
		int confusedOut = -1;
		int modeOut = 0;

		if (!hasPainkiller) {
			// 1. Ноги (кожен ефект незалежно кидає свій шанс раз на 5с)
			for (BodyPart leg : new BodyPart[]{BodyPart.LEFT_LEG, BodyPart.RIGHT_LEG}) {
				float hp = data.hp[leg.ordinal()];
				float chance = BodyPart.traumaChanceForHp(hp);
				if (chance <= 0.0F) {
					continue;
				}
				if (random.nextFloat() < chance * 0.65F) {
					int dur = 80 + random.nextInt(41); // 4..6с
					int amp = hp <= 15.0F ? 1 : 0;
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOWNESS, dur, amp, false, false, true));
				}
				if (random.nextFloat() < chance * 0.55F) {
					int sTicks = triggerStumble(player, random);
					stumbleOut = Math.max(stumbleOut, sTicks);
				}
			}

			// 2. Руки (кожен ефект незалежно кидає свій шанс раз на 5с)
			for (BodyPart arm : new BodyPart[]{BodyPart.LEFT_ARM, BodyPart.RIGHT_ARM}) {
				float hp = data.hp[arm.ordinal()];
				float chance = BodyPart.traumaChanceForHp(hp);
				if (chance <= 0.0F) {
					continue;
				}
				if (random.nextFloat() < chance) {
					int dur = 80 + random.nextInt(41); // 4..6с
					int amp = hp <= 15.0F ? 1 : 0;
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.WEAKNESS, dur, amp, false, false, true));
				}
				if (hp <= 30.0F && random.nextFloat() < chance * 0.85F) {
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.MINING_FATIGUE, 70 + random.nextInt(31), 0, false, false, true));
				}
			}
		}

		// 3. Голова (кожен ефект кидає шанс незалежно — може прокнути кілька одразу)
		float headHp = data.hp[BodyPart.HEAD.ordinal()];
		float headChance = BodyPart.traumaChanceForHp(headHp);
		if (headChance > 0.0F) {
			float perEffect = headChance * 0.50F;
			if (!hasPainkiller) {
				if (random.nextFloat() < perEffect) {
					int dur = 120 + random.nextInt(41); // 6..8с нудоти
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.NAUSEA, dur, 0, false, false, true));
				}
				if (random.nextFloat() < perEffect) {
					int sTicks = triggerStumble(player, random);
					stumbleOut = Math.max(stumbleOut, sTicks);
				}
				if (random.nextFloat() < perEffect) {
					confusedOut = 80 + random.nextInt(41); // 4..6с дезорієнтації керування
					modeOut = random.nextInt(3);
					player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.DISORIENTATION, confusedOut, 0, false, false, true));
				}
				if (random.nextFloat() < perEffect) {
					shuffleHotbarExceptActive(player, random);
				}
				if (random.nextFloat() < perEffect) {
					int blindDur = 60 + random.nextInt(41); // 3..5с сліпоти
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.BLINDNESS, blindDur, 0, false, false, true));
				}
			}
			// Контузія зору не блокується знеболювальним
			if (!player.hasStatusEffect(ModStatusEffects.AFTERIMAGE) && random.nextFloat() < perEffect) {
				int afterDur = 100 + random.nextInt(301); // 5..20с контузії зору
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.AFTERIMAGE, afterDur, 0, false, false, true));
			}
		}

		// 4. Караюча зараза: Стадія 2 і Стадія 3 (Стадія 1 <25% жодних бойових дебафів не дає)
		boolean anyVisibleInfection = false;
		int maxInfStage = 0;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float inf = data.infection[i];
			int stage = BodyPart.infectionStage(inf);
			if (stage < 2) {
				continue;
			}
			anyVisibleInfection = true;
			maxInfStage = Math.max(maxInfStage, stage);
			BodyPart part = BodyPart.byIndex(i);
			float chance = stage == 3 ? 0.62F : 0.34F;

			if (part == BodyPart.LEFT_LEG || part == BodyPart.RIGHT_LEG) {
				if (random.nextFloat() < chance) {
					player.addStatusEffect(new StatusEffectInstance(
						StatusEffects.SLOWNESS,
						stage == 3 ? 110 : 75,
						stage == 3 ? 1 : 0,
						false, false, true
					));
				}
			} else if (part == BodyPart.LEFT_ARM || part == BodyPart.RIGHT_ARM) {
				if (random.nextFloat() < chance) {
					player.addStatusEffect(new StatusEffectInstance(
						StatusEffects.MINING_FATIGUE,
						stage == 3 ? 110 : 75,
						stage == 3 ? 1 : 0,
						false, false, true
					));
				}
				if (stage == 3 && random.nextFloat() < 0.45F) {
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.WEAKNESS, 90, 0, false, false, true));
				}
			} else if (part == BodyPart.TORSO) {
				if (random.nextFloat() < chance) {
					player.addStatusEffect(new StatusEffectInstance(
						StatusEffects.WEAKNESS,
						stage == 3 ? 110 : 75,
						stage == 3 ? 1 : 0,
						false, false, true
					));
				}
			} else if (part == BodyPart.HEAD) {
				if (random.nextFloat() < chance * 0.85F) {
					player.addStatusEffect(new StatusEffectInstance(
						StatusEffects.WEAKNESS,
						stage == 3 ? 100 : 70,
						0,
						false, false, true
					));
				}
				if (stage == 3 && random.nextFloat() < 0.35F) {
					player.addStatusEffect(new StatusEffectInstance(StatusEffects.BLINDNESS, 55, 0, false, false, true));
				}
			}
		}
		if (anyVisibleInfection) {
			float nauseaChance = maxInfStage == 3 ? 0.52F : 0.28F;
			if (random.nextFloat() < nauseaChance) {
				int dur = maxInfStage == 3 ? (90 + random.nextInt(51)) : (60 + random.nextInt(41));
				player.addStatusEffect(new StatusEffectInstance(StatusEffects.NAUSEA, dur, maxInfStage == 3 ? 1 : 0, false, false, true));
			}
			if (maxInfStage == 3 && random.nextFloat() < 0.30F) {
				player.addStatusEffect(new StatusEffectInstance(StatusEffects.HUNGER, 90, 0, false, false, true));
			}
		}

		if (stumbleOut > 0 || confusedOut > 0) {
			ServerPlayNetworking.send(player, new TraumaDebuffPayload(stumbleOut, confusedOut, modeOut));
			if (stumbleOut > 0) {
				syncStumbleToTrackers(player, stumbleOut);
			}
		}
	}

	private static int triggerStumble(ServerPlayerEntity player, Random random) {
		int ticks = 40 + random.nextInt(21); // 2..3 секунди
		if (player instanceof TraumaStumbleAccess access) {
			access.minecu$setStumbleTicks(Math.max(access.minecu$getStumbleTicks(), ticks));
		}
		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.STUMBLE, ticks, 0, false, false, true));
		player.setSprinting(false);
		player.addVelocity(
			(random.nextDouble() - 0.5) * 0.16,
			-0.08,
			(random.nextDouble() - 0.5) * 0.16
		);
		player.velocityModified = true;
		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.ENTITY_PLAYER_SMALL_FALL,
			SoundCategory.PLAYERS,
			0.7F,
			0.9F
		);
		return ticks;
	}

	private static boolean shuffleHotbarExceptActive(ServerPlayerEntity player, Random random) {
		PlayerInventory inv = player.getInventory();
		int maxSlot = (!player.isCreative() && !player.isSpectator()) ? 6 : 36;
		List<Integer> slots = new ArrayList<>();
		int nonEmpty = 0;
		for (int i = 0; i < maxSlot; i++) {
			if (i == inv.selectedSlot) {
				continue;
			}
			slots.add(i);
			if (!inv.getStack(i).isEmpty()) {
				nonEmpty++;
			}
		}
		if (nonEmpty == 0 || slots.size() < 2) {
			return false;
		}
		List<ItemStack> copies = new ArrayList<>(slots.size());
		for (int idx : slots) {
			copies.add(inv.getStack(idx).copy());
		}
		boolean changed = false;
		java.util.Random utilRng = new java.util.Random(random.nextLong());
		for (int attempt = 0; attempt < 5 && !changed; attempt++) {
			Collections.shuffle(copies, utilRng);
			for (int k = 0; k < slots.size(); k++) {
				if (!ItemStack.areEqual(inv.getStack(slots.get(k)), copies.get(k))) {
					changed = true;
					break;
				}
			}
		}
		if (!changed) {
			return false;
		}
		for (int k = 0; k < slots.size(); k++) {
			inv.setStack(slots.get(k), copies.get(k));
		}
		inv.markDirty();
		player.currentScreenHandler.sendContentUpdates();
		player.playerScreenHandler.syncState();
		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.ENTITY_ITEM_PICKUP,
			SoundCategory.PLAYERS,
			0.6F,
			0.75F
		);
		return true;
	}

	private static void applyDamageToPart(BodyHealthState.PlayerBodyData data, BodyPart part, float amount) {
		if (part == null || amount <= 0.0F) {
			return;
		}
		int idx = part.ordinal();
		float next = data.hp[idx] - amount;
		if (next < 0.0F) {
			float overflow = -next;
			data.hp[idx] = 0.0F;
			if (!part.vital) {
				data.hp[BodyPart.TORSO.ordinal()] = Math.max(0.0F, data.hp[BodyPart.TORSO.ordinal()] - overflow * 0.5F);
			}
		} else {
			data.hp[idx] = MathHelper.clamp(next, 0.0F, BodyPart.MAX_HP);
		}
	}

	private static void upgradeBleedData(BodyHealthState.PlayerBodyData data, BodyPart part, int level, int ticks) {
		int idx = part.ordinal();
		data.bleedLevel[idx] = Math.max(data.bleedLevel[idx], MathHelper.clamp(level, 1, BodyPart.MAX_BLEED_LEVEL));
		data.bleedTicks[idx] = Math.max(data.bleedTicks[idx], ticks);
	}

	private static void distributeHeal(BodyHealthState.PlayerBodyData data, float totalHeal) {
		float missingSum = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float effMax = data.getEffectiveMaxHp(i);
			missingSum += Math.max(0.0F, effMax - data.hp[i]);
		}
		if (missingSum <= 0.001F) {
			return;
		}
		float factor = Math.min(1.0F, totalHeal / missingSum);
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float effMax = data.getEffectiveMaxHp(i);
			float missing = Math.max(0.0F, effMax - data.hp[i]);
			data.hp[i] = MathHelper.clamp(data.hp[i] + missing * factor, 0.0F, effMax);
		}
	}

	private static void applyOverallToVanilla(ServerPlayerEntity player, BodyHealthState.PlayerBodyData data) {
		float overall = computeOverallHp(data);
		INTERNAL_HEALTH_OP.set(true);
		try {
			if (overall <= 0.0F) {
				if (player.isAlive() && player.getWorld() instanceof ServerWorld sw) {
					player.damage(sw.getDamageSources().generic(), 1000.0F);
				} else {
					player.setHealth(0.0F);
				}
			} else if (player.isAlive()) {
				player.setHealth(overall);
			}
		} finally {
			INTERNAL_HEALTH_OP.set(false);
		}
		LAST_SYNCED_VANILLA_HP.put(player.getUuid(), player.getHealth());
	}

	private static void applyFallTraumaToLeg(
		ServerPlayerEntity player,
		BodyHealthState.PlayerBodyData data,
		int legIdx,
		float damageTaken,
		Random random
	) {
		float fractureChance = MathHelper.clamp(0.35F + (damageTaken - 9.0F) * 0.05F, 0.35F, 0.85F);
		boolean makeFracture = random.nextFloat() < fractureChance;
		int existingType = data.legTraumaType[legIdx];
		BodyPart legPart = BodyHealthState.PlayerBodyData.partForLegIndex(legIdx);

		if (makeFracture) {
			int ticks = MIN_FRACTURE_TICKS + random.nextInt(MAX_FRACTURE_TICKS - MIN_FRACTURE_TICKS + 1); // 8..20 хв
			if (existingType == BodyHealthState.TRAUMA_FRACTURE && data.legTraumaTicks[legIdx] > ticks) {
				ticks = data.legTraumaTicks[legIdx];
			}
			data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_FRACTURE;
			data.legTraumaTicks[legIdx] = ticks;
			data.legSplinted[legIdx] = false;
			player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_SKELETON_HURT, SoundCategory.PLAYERS, 1.0F, 0.72F);
			player.sendMessage(
				Text.literal("§c[Mine:CU] Перелом ноги (" + legPart.displayNameUk + ")! Стрибки шкодять — потрібна шина."),
				false
			);
		} else {
			int ticks = 4800 + random.nextInt(MAX_DISPLACEMENT_TICKS - 4800 + 1); // 4..6 хв (<= 6 хв)
			if (existingType == BodyHealthState.TRAUMA_FRACTURE && data.legTraumaTicks[legIdx] > 0) {
				// Не перетираємо активний перелом слабшим зміщенням
				return;
			}
			data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_DISPLACEMENT;
			data.legTraumaTicks[legIdx] = ticks;
			data.legSplinted[legIdx] = false;
			player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_SKELETON_STEP, SoundCategory.PLAYERS, 0.95F, 0.85F);
			player.sendMessage(
				Text.literal("§e[Mine:CU] Зміщення кістки (" + legPart.displayNameUk + ")! Натисни [E] щоб вправити або наклади шину."),
				false
			);
		}
		syncLegTraumaEffects(player, data);
	}

	private static float computeTargetCondition(
		ServerPlayerEntity player,
		BodyHealthState.PlayerBodyData data,
		boolean hasPainkiller,
		float shockPenalty
	) {
		float hpSum = 0.0F;
		float minHp = BodyPart.MAX_HP;
		int zeroParts = 0;
		int critParts = 0;
		float bleedPenalty = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float partHp = data.hp[i];
			hpSum += partHp;
			if (partHp < minHp) {
				minHp = partHp;
			}
			if (partHp <= 0.01F) {
				zeroParts++;
			}
			if (partHp <= 25.0F) {
				critParts++;
			}
			if (data.bleedLevel[i] > 0 && data.bleedTicks[i] > 0) {
				bleedPenalty += data.bleedLevel[i] * 3.0F;
			}
		}
		float missingTotalRatio = (BodyPart.COUNT * BodyPart.MAX_HP - hpSum) / (BodyPart.COUNT * BodyPart.MAX_HP);
		float lowestLimbRatio = (BodyPart.MAX_HP - minHp) / BodyPart.MAX_HP;
		float vitalLowBonus = 0.0F;
		if (data.hp[BodyPart.HEAD.ordinal()] < 50.0F) {
			vitalLowBonus += ((50.0F - data.hp[BodyPart.HEAD.ordinal()]) / 50.0F) * 12.0F;
		}
		if (data.hp[BodyPart.TORSO.ordinal()] < 50.0F) {
			vitalLowBonus += ((50.0F - data.hp[BodyPart.TORSO.ordinal()]) / 50.0F) * 12.0F;
		}
		float hpPenalty = missingTotalRatio * 74.0F
			+ lowestLimbRatio * 18.0F
			+ zeroParts * 4.5F
			+ critParts * 2.0F
			+ vitalLowBonus;
		bleedPenalty = Math.min(40.0F, bleedPenalty);
		if (hasPainkiller) {
			bleedPenalty *= 0.5F;
		}

		float legPenalty = 0.0F;
		for (int i = 0; i < 2; i++) {
			if (data.legTraumaTicks[i] <= 0) {
				continue;
			}
			if (data.legTraumaType[i] == BodyHealthState.TRAUMA_DISPLACEMENT) {
				legPenalty += data.legSplinted[i] ? 4.0F : 10.0F;
			} else if (data.legTraumaType[i] == BodyHealthState.TRAUMA_FRACTURE) {
				legPenalty += data.legSplinted[i] ? 8.0F : 18.0F;
			}
		}

		float effectPenalty = 0.0F;
		int harmfulCount = 0;
		for (StatusEffectInstance inst : player.getStatusEffects()) {
			RegistryEntry<StatusEffect> type = inst.getEffectType();
			if (type.value().getCategory() != StatusEffectCategory.HARMFUL) {
				continue;
			}
			if (type.equals(ModStatusEffects.PAIN)
				|| type.equals(ModStatusEffects.BLEEDING)
				|| type.equals(ModStatusEffects.BONE_DISPLACEMENT)
				|| type.equals(ModStatusEffects.FRACTURE)
				|| type.equals(ModStatusEffects.NUMBNESS)) {
				continue;
			}
			harmfulCount++;
			effectPenalty += 5.0F + 2.5F * Math.min(4, inst.getAmplifier());
		}
		if (harmfulCount >= 3) {
			effectPenalty += (harmfulCount - 2) * 3.0F;
		}

		float hunger = ThirstManager.getFood(player);
		float thirst = ThirstManager.getThirst(player);
		float vitalPenalty = 0.0F;
		if (hunger < 8.0F) {
			vitalPenalty += (8.0F - hunger) * 1.8F;
		}
		if (thirst < 8.0F) {
			vitalPenalty += (8.0F - thirst) * 1.8F;
		}

		float infectionPenalty = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float inf = data.infection[i];
			if (inf > 0.0F) {
				// Навіть непомітна Стадія 1 (1..24%) зменшує загальний відсоток стану персонажа
				infectionPenalty += inf < BodyPart.INFECTION_STAGE2_MIN ? (inf * 0.25F) : (inf * 0.36F);
			}
		}
		infectionPenalty = Math.min(48.0F, infectionPenalty);

		float bonus = hasPainkiller ? 20.0F : 0.0F;
		return MathHelper.clamp(
			100.0F - hpPenalty - bleedPenalty - legPenalty - effectPenalty - vitalPenalty - shockPenalty - infectionPenalty + bonus,
			0.0F,
			100.0F
		);
	}

	private static void syncPainEffect(ServerPlayerEntity player, float condition) {
		int painLevel = computePainLevel(condition);
		if (painLevel > 0) {
			int desiredAmp = painLevel - 1;
			StatusEffectInstance cur = player.getStatusEffect(ModStatusEffects.PAIN);
			if (cur == null || cur.getAmplifier() != desiredAmp || cur.getDuration() < 40) {
				if (cur != null && cur.getAmplifier() > desiredAmp) {
					player.removeStatusEffect(ModStatusEffects.PAIN);
				}
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.PAIN, 100, desiredAmp, false, false, true));
			}
		} else if (player.hasStatusEffect(ModStatusEffects.PAIN)) {
			player.removeStatusEffect(ModStatusEffects.PAIN);
		}
	}

	private static void syncLegTraumaEffects(ServerPlayerEntity player, BodyHealthState.PlayerBodyData data) {
		int maxDispTicks = 0;
		int maxFracTicks = 0;
		for (int i = 0; i < 2; i++) {
			int t = data.legTraumaType[i];
			int dur = data.legTraumaTicks[i];
			if (t == BodyHealthState.TRAUMA_DISPLACEMENT && dur > maxDispTicks) {
				maxDispTicks = dur;
			} else if (t == BodyHealthState.TRAUMA_FRACTURE && dur > maxFracTicks) {
				maxFracTicks = dur;
			}
		}

		if (maxFracTicks > 0) {
			StatusEffectInstance cur = player.getStatusEffect(ModStatusEffects.FRACTURE);
			if (cur == null || Math.abs(cur.getDuration() - maxFracTicks) > 10) {
				if (cur != null && cur.getDuration() > maxFracTicks) {
					player.removeStatusEffect(ModStatusEffects.FRACTURE);
				}
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.FRACTURE, maxFracTicks, 0, false, false, true));
			}
		} else if (player.hasStatusEffect(ModStatusEffects.FRACTURE)) {
			player.removeStatusEffect(ModStatusEffects.FRACTURE);
		}

		if (maxDispTicks > 0) {
			StatusEffectInstance cur = player.getStatusEffect(ModStatusEffects.BONE_DISPLACEMENT);
			if (cur == null || Math.abs(cur.getDuration() - maxDispTicks) > 10) {
				if (cur != null && cur.getDuration() > maxDispTicks) {
					player.removeStatusEffect(ModStatusEffects.BONE_DISPLACEMENT);
				}
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.BONE_DISPLACEMENT, maxDispTicks, 0, false, false, true));
			}
		} else if (player.hasStatusEffect(ModStatusEffects.BONE_DISPLACEMENT)) {
			player.removeStatusEffect(ModStatusEffects.BONE_DISPLACEMENT);
		}
	}

	private static void syncStatusEffect(ServerPlayerEntity player, BodyHealthState.PlayerBodyData data) {
		int maxLvl = 0;
		int maxTicks = 0;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (data.bleedLevel[i] > 0 && data.bleedTicks[i] > 0) {
				maxLvl = Math.max(maxLvl, data.bleedLevel[i]);
				maxTicks = Math.max(maxTicks, data.bleedTicks[i]);
			}
		}
		if (maxLvl > 0 && maxTicks > 0) {
			StatusEffectInstance current = player.getStatusEffect(ModStatusEffects.BLEEDING);
			if (current == null || current.getAmplifier() != maxLvl - 1 || Math.abs(current.getDuration() - maxTicks) > 15) {
				if (current != null && (current.getAmplifier() > maxLvl - 1 || current.getDuration() > maxTicks)) {
					player.removeStatusEffect(ModStatusEffects.BLEEDING);
				}
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.BLEEDING, maxTicks, maxLvl - 1, false, false, true));
			}
		} else {
			player.removeStatusEffect(ModStatusEffects.BLEEDING);
		}
	}

	private static void syncInfectionEffect(ServerPlayerEntity player, BodyHealthState.PlayerBodyData data) {
		float maxInf = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (data.infection[i] > maxInf) {
				maxInf = data.infection[i];
			}
		}
		int stage = BodyPart.infectionStage(maxInf);
		if (stage >= 2) {
			int amp = maxInf >= 90.0F ? 2 : (stage == 3 ? 1 : 0);
			StatusEffectInstance cur = player.getStatusEffect(ModStatusEffects.INFECTION);
			if (cur == null || cur.getAmplifier() != amp || cur.getDuration() < 60) {
				if (cur != null && cur.getAmplifier() > amp) {
					player.removeStatusEffect(ModStatusEffects.INFECTION);
				}
				player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.INFECTION, 140, amp, false, false, true));
			}
		} else if (player.hasStatusEffect(ModStatusEffects.INFECTION)) {
			// На Стадії 1 (<25%) статус-ефект ЗАВЖДИ прихований
			player.removeStatusEffect(ModStatusEffects.INFECTION);
		}
	}

	private static boolean tickImmunityAndInfection(
		ServerPlayerEntity player,
		BodyHealthState.PlayerBodyData data,
		boolean fiveSecCycle,
		boolean isSterile,
		boolean hasVitamins
	) {
		boolean changed = false;
		UUID uuid = player.getUuid();
		Random rng = player.getRandom();

		Vec3d curPos = player.getPos();
		Vec3d prevPos = LAST_IMMUNITY_POS.put(uuid, curPos);
		boolean isResting = prevPos != null
			&& prevPos.squaredDistanceTo(curPos) < 0.004
			&& !player.isSprinting()
			&& !player.handSwinging;

		float food = ThirstManager.getFood(player);
		float thirst = ThirstManager.getThirst(player);
		boolean wellFed = food >= 14.0F && thirst >= 10.0F;
		boolean starving = food < 6.0F || thirst < 6.0F;

		boolean hasAntibiotics = player.hasStatusEffect(ModStatusEffects.ANTIBIOTICS);
		boolean hasImmuneBoost = player.hasStatusEffect(ModStatusEffects.IMMUNE_BOOST);

		// Сила імунітету залежить від поточного стану тіла, кінцівок та рівня самого імунітету
		float hpRatioSum = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			hpRatioSum += data.hp[i] / BodyPart.MAX_HP;
		}
		float avgLimbRatio = hpRatioSum / BodyPart.COUNT;
		float conditionRatio = MathHelper.clamp(data.condition / 100.0F, 0.1F, 1.0F);
		float immunePower = 0.35F + 0.40F * conditionRatio + 0.25F * avgLimbRatio;
		if (wellFed) {
			immunePower *= 1.30F;
		} else if (starving) {
			immunePower *= 0.62F;
		}
		if (isResting) {
			immunePower *= 1.50F;
		}
		if (hasImmuneBoost) {
			immunePower *= 1.45F;
		}

		// Відкриті сильні кровотечі (рівень >= 3) раз на 5с без стерильності мають шанс непомітно занести заразу
		if (fiveSecCycle && !isSterile && !hasAntibiotics) {
			for (int i = 0; i < BodyPart.COUNT; i++) {
				if (data.bleedLevel[i] >= 3 && data.bleedTicks[i] > 0 && rng.nextFloat() < 0.12F) {
					if (seedInfection(player, data, BodyPart.byIndex(i), 1.0F, 5.0F, false)) {
						changed = true;
					}
					break;
				}
			}
		}

		int infectedParts = 0;
		float totalImmunityDrain = 0.0F;
		boolean goodBodyForRegen = data.condition >= 68.0F && !data.hasAnyBleeding() && !starving;

		// Окремо обробляємо зараження по кожній із 6 частин тіла
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float inf = data.infection[i];
			float effMaxBefore = data.getEffectiveMaxHp(i);

			if (inf > 0.001F) {
				infectedParts++;
				int stage = BodyPart.infectionStage(inf);

				// Імунітет витрачає себе заради боротьби з заразою (Стадія 1 витрачає швидко/помітно лише на шкалі імунітету)
				float baseDrain = stage == 1 ? 1.15F : (stage == 2 ? 0.90F : 0.70F);
				float actualDrain = Math.min(data.immunity, baseDrain * (hasAntibiotics ? 0.45F : 1.0F));
				totalImmunityDrain += actualDrain;

				float fightStrength = (actualDrain > 0.15F ? (0.45F + data.immunity / 145.0F) : 0.05F) * immunePower;
				if (hasAntibiotics) {
					fightStrength = fightStrength * 1.65F + 0.55F;
				}
				// Прогрес зарази: Стадія 1 легко гаситься сильним імунітетом; Стадії 2-3 складніші
				float virusGrowth = stage == 1 ? 0.55F : (stage == 2 ? 0.85F : 1.08F);
				if (hasAntibiotics) {
					virusGrowth *= 0.35F;
				}
				if (data.bleedLevel[i] > 0 && data.bleedTicks[i] > 0) {
					virusGrowth += 0.22F;
				}

				float deltaInf;
				if (fightStrength >= virusGrowth) {
					// Імунітет перемагає -> зараза не росте і спадає
					deltaInf = -(0.35F + (fightStrength - virusGrowth) * 0.72F);
				} else {
					deltaInf = (virusGrowth - fightStrength) * 0.65F;
				}

				float nextInf = MathHelper.clamp(inf + deltaInf, 0.0F, BodyPart.MAX_HP);
				if (Math.abs(nextInf - inf) > 1.0E-4F) {
					data.infection[i] = nextInf;
					changed = true;
				}
				inf = nextInf;
				stage = BodyPart.infectionStage(inf);

				// Стадія 3 при >= 80%: може поширитися на сусідню частину тіла
				if (fiveSecCycle && inf >= BodyPart.INFECTION_SPREAD_MIN) {
					float spreadChance = hasAntibiotics ? 0.06F : 0.24F;
					if (rng.nextFloat() < spreadChance) {
						BodyPart neighbor = BodyPart.adjacentPart(BodyPart.byIndex(i), rng);
						int nIdx = neighbor.ordinal();
						if (data.infection[nIdx] < 13.0F) {
							float add = 2.0F + rng.nextFloat() * 6.5F;
							data.infection[nIdx] = Math.min(BodyPart.MAX_HP, data.infection[nIdx] + add);
							changed = true;
							player.sendMessage(
								Text.literal("§c[Зараження] §eІнфекція поширюється на: §f" + neighbor.displayNameUk),
								true
							);
						}
					}
				}

				// Стадія 3 при 100%: кінцівка стає 0/0 HP і повільно б'є по сусідній частині тіла (напр. нога -> торс)
				if (inf >= 99.9F) {
					data.blockedMaxHp[i] = BodyPart.MAX_HP;
					data.hp[i] = 0.0F;
					BodyPart curPart = BodyPart.byIndex(i);
					BodyPart targetNeighbor = curPart.vital ? BodyPart.adjacentPart(curPart, rng) : BodyPart.TORSO;
					float bleedOverDmg = hasAntibiotics ? 0.18F : 0.38F;
					applyDamageToPart(data, targetNeighbor, bleedOverDmg);
					changed = true;
					if (!NECROSIS_WARN_COOLDOWN.containsKey(uuid)) {
						NECROSIS_WARN_COOLDOWN.put(uuid, 200);
						player.sendMessage(
							Text.literal("§4[Критична зараза] §c" + curPart.displayNameUk + " повністю вражена (0 HP) — інфекція роз'їдає " + targetNeighbor.displayNameUk + "!"),
							true
						);
					}
				}
			}

			// Механіка червоної смуги втраченого max HP (blockedMaxHp[i]):
			// Стадія 2 і 3 повільно підіймають blockedMaxHp (швидше якщо hp < effMax, але не вище поточного % зарази);
			// Коли зараза ослабла чи зникла (blockedMaxHp > inf) — max HP поступово відновлюється.
			float curBlk = data.blockedMaxHp[i];
			float cap = inf >= BodyPart.INFECTION_STAGE2_MIN ? inf : 0.0F;
			if (curBlk < cap - 0.01F) {
				int stage = BodyPart.infectionStage(inf);
				boolean limbDamaged = data.hp[i] < effMaxBefore - 0.5F;
				float erodeSpeed;
				if (stage >= 3) {
					erodeSpeed = limbDamaged ? 0.72F : 0.24F;
				} else {
					erodeSpeed = limbDamaged ? 0.36F : 0.085F;
				}
				if (hasAntibiotics) {
					erodeSpeed *= 0.45F;
				}
				data.blockedMaxHp[i] = Math.min(cap, curBlk + erodeSpeed);
				changed = true;
			} else if (curBlk > inf + 0.01F) {
				float healCapSpeed = 0.16F;
				if (wellFed) {
					healCapSpeed *= 1.5F;
				}
				if (isResting) {
					healCapSpeed *= 1.8F;
				}
				if (hasVitamins || hasImmuneBoost) {
					healCapSpeed *= 2.4F;
				}
				data.blockedMaxHp[i] = Math.max(inf, curBlk - healCapSpeed);
				if (data.blockedMaxHp[i] < 0.05F && inf <= 0.01F) {
					data.blockedMaxHp[i] = 0.0F;
				}
				changed = true;
			}

			float newEffMax = data.getEffectiveMaxHp(i);
			if (data.hp[i] > newEffMax) {
				data.hp[i] = newEffMax;
				changed = true;
			}
		}

		// Оновлення видимого Імунітету (0..200)
		if (totalImmunityDrain > 0.0F) {
			data.immunity = Math.max(0.0F, data.immunity - totalImmunityDrain);
			changed = true;
		} else if (infectedParts == 0) {
			if (goodBodyForRegen && data.immunity < BodyPart.MAX_IMMUNITY) {
				float regen = wellFed ? 0.42F : 0.16F;
				if (isResting) {
					regen *= 2.4F;
				}
				if (hasImmuneBoost) {
					regen *= 1.8F;
				}
				data.immunity = Math.min(BodyPart.MAX_IMMUNITY, data.immunity + regen);
				changed = true;
			} else if (!goodBodyForRegen && (data.condition < 45.0F || starving || data.hasAnyBleeding()) && data.immunity > 10.0F) {
				float drain = (data.hasAnyBleeding() ? 0.22F : 0.10F) * (isResting ? 0.5F : 1.0F);
				data.immunity = Math.max(0.0F, data.immunity - drain);
				changed = true;
			}
		}

		// Навіть при активному зараженні, якщо гравець ситий та стоїть на місці з підсиленням імунітету — часткова підтримка
		if (infectedParts > 0 && isResting && wellFed && data.immunity < BodyPart.MAX_IMMUNITY && (hasAntibiotics || hasImmuneBoost)) {
			float support = hasImmuneBoost ? 0.45F : 0.20F;
			data.immunity = Math.min(BodyPart.MAX_IMMUNITY, data.immunity + support);
			changed = true;
		}

		return changed;
	}

	public static boolean seedInfection(
		ServerPlayerEntity player,
		BodyHealthState.PlayerBodyData data,
		BodyPart preferredHint,
		float minPct,
		float maxPct,
		boolean force
	) {
		if (player == null || data == null || player.isCreative() || player.isSpectator()) {
			return false;
		}
		if (!force && (STERILE_TICKS.getOrDefault(player.getUuid(), 0) > 0 || player.hasStatusEffect(ModStatusEffects.ANTIBIOTICS))) {
			return false;
		}

		// Вибираємо найбільш вразливу до зараження кінцівку (або уражену частину, якщо вона поранена)
		int chosenIdx = preferredHint != null ? preferredHint.ordinal() : 1;
		float bestScore = -9999.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			float score = (BodyPart.MAX_HP - data.hp[i]) * 1.3F + data.bleedLevel[i] * 8.0F;
			if (preferredHint != null && i == preferredHint.ordinal()) {
				score += 22.0F;
			}
			if (data.infection[i] >= 95.0F) {
				score -= 200.0F;
			}
			if (score > bestScore) {
				bestScore = score;
				chosenIdx = i;
			}
		}

		Random rng = player.getRandom();
		float startPct = minPct + rng.nextFloat() * Math.max(0.0F, maxPct - minPct);
		if (data.infection[chosenIdx] <= 0.05F) {
			data.infection[chosenIdx] = MathHelper.clamp(startPct, 1.0F, 13.0F);
		} else {
			data.infection[chosenIdx] = Math.min(BodyPart.MAX_HP, data.infection[chosenIdx] + startPct * 0.5F);
		}
		return true;
	}

	public static void triggerRustGrateScrape(ServerPlayerEntity player) {
		if (player == null || player.isCreative() || player.isSpectator() || !player.isAlive()) {
			return;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		Random rng = player.getRandom();
		BodyPart leg = rng.nextBoolean() ? BodyPart.LEFT_LEG : BodyPart.RIGHT_LEG;
		applyDamageToPart(data, leg, 3.5F + rng.nextFloat() * 4.5F);
		if (rng.nextFloat() < 0.70F) {
			upgradeBleedData(data, leg, 1, 300);
		}
		if (rng.nextFloat() < 0.65F) {
			seedInfection(player, data, leg, 2.0F, 8.5F, false);
		}
		state.markDirty();
		syncStatusEffect(player, data);
		syncInfectionEffect(player, data);
		applyOverallToVanilla(player, data);
		sync(player);
	}

	private static BodyPart pickHitPart(Random random) {
		float r = random.nextFloat();
		if (r < 0.30F) return BodyPart.TORSO;
		if (r < 0.45F) return BodyPart.LEFT_ARM;
		if (r < 0.60F) return BodyPart.RIGHT_ARM;
		if (r < 0.74F) return BodyPart.LEFT_LEG;
		if (r < 0.88F) return BodyPart.RIGHT_LEG;
		return BodyPart.HEAD;
	}

	private static BodyPart pickRandomLimb(Random random) {
		return switch (random.nextInt(4)) {
			case 0 -> BodyPart.LEFT_ARM;
			case 1 -> BodyPart.RIGHT_ARM;
			case 2 -> BodyPart.LEFT_LEG;
			default -> BodyPart.RIGHT_LEG;
		};
	}

	private static boolean hasActiveLimbDebuff(BodyHealthState.PlayerBodyData data, int partIdx) {
		if (data.bleedLevel[partIdx] > 0 && data.bleedTicks[partIdx] > 0) {
			return true;
		}
		int legIdx = partIdx == BodyPart.LEFT_LEG.ordinal() ? 0 : (partIdx == BodyPart.RIGHT_LEG.ordinal() ? 1 : -1);
		return legIdx >= 0 && data.legTraumaType[legIdx] != BodyHealthState.TRAUMA_NONE && data.legTraumaTicks[legIdx] > 0;
	}

	public static void applyRationHeal(ServerPlayerEntity player, float amount) {
		if (player == null || amount <= 0.0F) {
			return;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());

		// Сухпайок лікує лише не вибиті в 0 HP кінцівки, без активних дебафів та не вище effectiveMaxHp
		float remaining = amount;
		while (remaining > 0.001F) {
			List<Integer> eligible = new ArrayList<>();
			for (int i = 0; i < BodyPart.COUNT; i++) {
				float effMax = data.getEffectiveMaxHp(i);
				if (data.hp[i] > 0.001F && data.hp[i] < effMax && !hasActiveLimbDebuff(data, i)) {
					eligible.add(i);
				}
			}
			if (eligible.isEmpty()) {
				break;
			}
			float share = remaining / eligible.size();
			float applied = 0.0F;
			for (int idx : eligible) {
				float effMax = data.getEffectiveMaxHp(idx);
				float add = Math.min(share, effMax - data.hp[idx]);
				data.hp[idx] += add;
				applied += add;
			}
			if (applied <= 0.001F) {
				break;
			}
			remaining -= applied;
		}

		state.markDirty();
		applyOverallToVanilla(player, data);
		sync(player);
	}

	public static boolean applyAntiseptic(ServerPlayerEntity player) {
		if (player == null) {
			return false;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return false;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());

		List<Integer> zeroLimbs = new ArrayList<>();
		int disinfectedParts = 0;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (data.hp[i] <= 0.001F && data.getEffectiveMaxHp(i) > 1.0F) {
				zeroLimbs.add(i);
			}
			if (data.infection[i] > 0.01F) {
				if (data.infection[i] < BodyPart.INFECTION_STAGE2_MIN) {
					data.infection[i] = 0.0F;
				} else {
					data.infection[i] = Math.max(0.0F, data.infection[i] - 12.0F);
				}
				disinfectedParts++;
			}
		}

		boolean alreadySterile = STERILE_TICKS.getOrDefault(player.getUuid(), 0) >= 1200;
		if (zeroLimbs.isEmpty() && disinfectedParts == 0 && alreadySterile) {
			player.sendMessage(Text.literal("§7[Антисептик] Немає вибитих в 0 HP кінцівок чи свіжих ран — дозу збережено."), true);
			return false;
		}

		if (!zeroLimbs.isEmpty()) {
			float perLimb = Math.min(BodyPart.MAX_HP, 15.0F / zeroLimbs.size());
			int mask = ANTISEPTIC_REGEN_MASK.getOrDefault(player.getUuid(), 0);
			for (int idx : zeroLimbs) {
				float effMax = data.getEffectiveMaxHp(idx);
				data.hp[idx] = Math.min(effMax, data.hp[idx] + perLimb);
				mask |= (1 << idx);
			}
			ANTISEPTIC_REGEN_MASK.put(player.getUuid(), mask);
			ANTISEPTIC_REGEN_TICKS.put(player.getUuid(), 600); // 30 секунд прискореного регену (3 HP / 5с)
		}

		STERILE_TICKS.put(player.getUuid(), 1800); // 90 секунд стерильності ран проти зараження
		state.markDirty();

		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.ENTITY_GENERIC_DRINK,
			SoundCategory.PLAYERS,
			0.7F,
			1.35F
		);
		syncStatusEffect(player, data);
		syncInfectionEffect(player, data);
		applyOverallToVanilla(player, data);
		sync(player);

		if (!zeroLimbs.isEmpty()) {
			player.sendMessage(
				Text.literal("§b[Антисептик] §fКінцівки піднято (+15 HP, реген 3 HP/5с) + рани продезінфіковано (90с)."),
				true
			);
		} else {
			player.sendMessage(
				Text.literal("§b[Антисептик] §fРани продезінфіковано (захист 90с, приховане зараження придушено)."),
				true
			);
		}
		return true;
	}

	public static boolean applyAntibiotics(ServerPlayerEntity player) {
		if (player == null) {
			return false;
		}
		StatusEffectInstance cur = player.getStatusEffect(ModStatusEffects.ANTIBIOTICS);
		if (cur != null && cur.getDuration() >= 3000) {
			player.sendMessage(Text.literal("§7[Антибіотики] Препарат уже активно діє — дозу збережено."), true);
			return false;
		}
		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.ANTIBIOTICS, 3600, 0, false, false, true)); // 3 хв
		player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_GENERIC_DRINK, SoundCategory.PLAYERS, 0.7F, 1.25F);
		player.sendMessage(Text.literal("§b[Антибіотики] §fГальмує ріст і поширення зарази, береже імунітет на 3 хв."), true);
		return true;
	}

	public static boolean applyImmunityPills(ServerPlayerEntity player) {
		if (player == null) {
			return false;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return false;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		data.immunity = Math.min(BodyPart.MAX_IMMUNITY, data.immunity + 45.0F);
		state.markDirty();

		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.IMMUNE_BOOST, 2400, 0, false, false, true)); // 2 хв
		player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_PLAYER_LEVELUP, SoundCategory.PLAYERS, 0.45F, 1.45F);
		sync(player);
		player.sendMessage(Text.literal("§a[Імунні таблетки] §fІмунітет +45 (" + Math.round(data.immunity) + "/200) та посилення імунної відповіді!"), true);
		return true;
	}

	public static boolean applyVitaminComplex(ServerPlayerEntity player) {
		if (player == null) {
			return false;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return false;
		}
		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		data.immunity = Math.min(BodyPart.MAX_IMMUNITY, data.immunity + 22.0F);
		ThirstManager.addFood(player, 2.0F);
		ThirstManager.addThirst(player, 2.0F);
		VITAMIN_RECOVERY_TICKS.put(player.getUuid(), 1800); // 90с прискореного відновлення макс. HP кінцівок
		state.markDirty();

		player.addStatusEffect(new StatusEffectInstance(ModStatusEffects.IMMUNE_BOOST, 1800, 0, false, false, true)); // 90с
		player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_GENERIC_EAT, SoundCategory.PLAYERS, 0.75F, 1.25F);
		sync(player);
		player.sendMessage(Text.literal("§2[Вітаміни] §fІмунітет +22, +2 їжа/вода та прискорене відновлення макс. HP!"), true);
		return true;
	}

	public static void applyAdrenaline(ServerPlayerEntity player) {
		if (player == null) {
			return;
		}
		player.removeStatusEffect(StatusEffects.SLOWNESS);
		player.addStatusEffect(new StatusEffectInstance(StatusEffects.SPEED, 400, 0, false, false, true));
		player.addStatusEffect(new StatusEffectInstance(StatusEffects.STRENGTH, 400, 1, false, false, true));
		ThirstManager.addThirst(player, -6.0F);
		ADRENALINE_CRASH_TICKS.put(player.getUuid(), 1200); // Через 60с: Сповільнення I + Слабкість I на 10с

		player.getWorld().playSound(
			null,
			player.getBlockPos(),
			SoundEvents.ENTITY_PLAYER_LEVELUP,
			SoundCategory.PLAYERS,
			0.45F,
			1.6F
		);
		player.sendMessage(Text.literal("§6[Адреналін] §fШвидкість I та Сила II на 20с! (-6.0 спраги, відкат через 60с)"), true);
	}

	public static void applyBearTrapHit(ServerPlayerEntity player, BlockPos trapPos) {
		if (player == null || trapPos == null || player.isCreative() || player.isSpectator() || !player.isAlive()) {
			return;
		}
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}

		BodyHealthState state = BodyHealthState.get(server);
		BodyHealthState.PlayerBodyData data = state.getOrCreate(player.getUuid());
		Random random = player.getRandom();
		int legIdx = random.nextBoolean() ? 0 : 1;
		BodyPart legPart = BodyHealthState.PlayerBodyData.partForLegIndex(legIdx);

		// Потужний укус щелеп: сильна точкова шкода по нозі + шок по торсу
		applyDamageToPart(data, legPart, 42.0F);
		applyDamageToPart(data, BodyPart.TORSO, 8.0F);

		// Гарантований перелом ноги (8..20 хв)
		int fracTicks = MIN_FRACTURE_TICKS + random.nextInt(MAX_FRACTURE_TICKS - MIN_FRACTURE_TICKS + 1);
		if (data.legTraumaType[legIdx] == BodyHealthState.TRAUMA_FRACTURE && data.legTraumaTicks[legIdx] > fracTicks) {
			fracTicks = data.legTraumaTicks[legIdx];
		}
		data.legTraumaType[legIdx] = BodyHealthState.TRAUMA_FRACTURE;
		data.legTraumaTicks[legIdx] = fracTicks;
		data.legSplinted[legIdx] = false;

		// Велика кровотеча рівня VII на 80 секунд + ризик зараження від іржавих щелеп
		upgradeBleedData(data, legPart, 7, 1600);
		if (random.nextFloat() < 0.72F) {
			seedInfection(player, data, legPart, 4.0F, 13.0F, false);
		}
		addConditionShock(player, 18.0F);

		state.markDirty();
		TRAPPED_IN_BEAR_TRAP.put(player.getUuid(), trapPos.toImmutable());
		player.requestTeleport(trapPos.getX() + 0.5, trapPos.getY(), trapPos.getZ() + 0.5);
		player.setVelocity(Vec3d.ZERO);
		player.velocityModified = true;
		player.setSprinting(false);

		if (player.getWorld() instanceof ServerWorld sw) {
			sw.spawnParticles(BLOOD_PARTICLE, player.getX(), player.getY() + 0.35, player.getZ(), 18, 0.25, 0.2, 0.25, 0.04);
			sw.playSound(null, trapPos, SoundEvents.ENTITY_SKELETON_HURT, SoundCategory.PLAYERS, 1.0F, 0.65F);
		}
		player.animateDamage(0.0F);

		syncLegTraumaEffects(player, data);
		syncStatusEffect(player, data);
		syncInfectionEffect(player, data);
		applyOverallToVanilla(player, data);
		sync(player);

		player.sendMessage(
			Text.literal("§c[Mine:CU] КАПКАН! Перелом (" + legPart.displayNameUk + ") та сильна кровотеча! Наведіть приціл → ПКМ по капкану та спамте ЛКМ!"),
			false
		);
	}

	public static void releaseBearTrapAt(MinecraftServer server, BlockPos pos) {
		if (pos == null) {
			return;
		}
		TRAPPED_IN_BEAR_TRAP.entrySet().removeIf(entry -> {
			if (pos.equals(entry.getValue())) {
				if (server != null) {
					ServerPlayerEntity trapped = server.getPlayerManager().getPlayer(entry.getKey());
					if (trapped != null) {
						StatusEffectInstance slow = trapped.getStatusEffect(StatusEffects.SLOWNESS);
						if (slow != null && slow.getAmplifier() >= 6) {
							trapped.removeStatusEffect(StatusEffects.SLOWNESS);
						}
						trapped.sendMessage(Text.literal("§a[Mine:CU] Щелепи капкана розтиснуто! Обробіть рану та накладіть шину."), true);
					}
				}
				return true;
			}
			return false;
		});
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/health/MedicalInspectManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.health;

import com.minecu.character.CharacterState;
import com.minecu.item.CrudeBandageItem;
import com.minecu.item.SplintItem;
import com.minecu.network.TargetMedicalActionC2SPayload;
import com.minecu.network.TargetMedicalSyncPayload;
import com.minecu.registry.ModItems;
import com.minecu.survival.ThirstManager;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.component.type.PotionContentsComponent;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.potion.Potions;
import net.minecraft.registry.Registries;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class MedicalInspectManager {
	private static final Map<UUID, UUID> ACTIVE_SESSIONS = new ConcurrentHashMap<>();
	private static int syncTicker = 0;

	public static void openInspection(ServerPlayerEntity inspector, ServerPlayerEntity target) {
		MinecraftServer server = inspector.getServer();
		if (server == null) {
			return;
		}
		ACTIVE_SESSIONS.put(inspector.getUuid(), target.getUuid());
		ServerPlayNetworking.send(inspector, buildPayload(server, target, true, false));
		target.sendMessage(
			Text.literal("§6[Mine:CU] §f" + inspector.getName().getString() + " §7оглядає ваш стан."),
			false
		);
	}

	public static void closeSession(UUID inspectorUuid) {
		ACTIVE_SESSIONS.remove(inspectorUuid);
	}

	public static void onPlayerDisconnect(MinecraftServer server, UUID uuid) {
		ACTIVE_SESSIONS.remove(uuid);
		Iterator<Map.Entry<UUID, UUID>> it = ACTIVE_SESSIONS.entrySet().iterator();
		while (it.hasNext()) {
			Map.Entry<UUID, UUID> entry = it.next();
			if (entry.getValue().equals(uuid)) {
				ServerPlayerEntity inspector = server.getPlayerManager().getPlayer(entry.getKey());
				if (inspector != null) {
					ServerPlayNetworking.send(inspector, buildClosePayload(uuid));
				}
				it.remove();
			}
		}
	}

	public static void clear() {
		ACTIVE_SESSIONS.clear();
		syncTicker = 0;
	}

	public static void tickServer(MinecraftServer server) {
		if (ACTIVE_SESSIONS.isEmpty()) {
			return;
		}
		syncTicker++;
		if (syncTicker < 5) {
			return;
		}
		syncTicker = 0;

		Iterator<Map.Entry<UUID, UUID>> it = ACTIVE_SESSIONS.entrySet().iterator();
		while (it.hasNext()) {
			Map.Entry<UUID, UUID> entry = it.next();
			ServerPlayerEntity inspector = server.getPlayerManager().getPlayer(entry.getKey());
			ServerPlayerEntity target = server.getPlayerManager().getPlayer(entry.getValue());
			if (inspector == null || target == null || !target.isAlive() || target.isSpectator()
				|| inspector.getWorld() != target.getWorld() || inspector.squaredDistanceTo(target) > 42.25) {
				if (inspector != null) {
					ServerPlayNetworking.send(inspector, buildClosePayload(entry.getValue()));
				}
				it.remove();
				continue;
			}
			ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
		}
	}

	public static void handleAction(ServerPlayerEntity inspector, TargetMedicalActionC2SPayload payload) {
		MinecraftServer server = inspector.getServer();
		if (server == null) {
			return;
		}
		ServerPlayerEntity target = server.getPlayerManager().getPlayer(payload.targetUuid());
		if (target == null || target == inspector || !target.isAlive() || target.isSpectator() || inspector.isSpectator()
			|| inspector.getWorld() != target.getWorld() || inspector.squaredDistanceTo(target) > 42.25) {
			closeSession(inspector.getUuid());
			ServerPlayNetworking.send(inspector, buildClosePayload(payload.targetUuid()));
			return;
		}

		int slotIndex = payload.slotIndex();
		ItemStack stack = getInspectorSlot(inspector, slotIndex);
		if (stack.isEmpty()) {
			ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
			return;
		}

		String inspectorName = inspector.getName().getString();
		switch (payload.actionType()) {
			case TargetMedicalActionC2SPayload.ACTION_START_BANDAGE -> {
				BodyPart part = BodyPart.byIndex(payload.partIndex());
				if (part == null || !(stack.getItem() instanceof CrudeBandageItem)) {
					return;
				}
				BodyHealthState.PlayerBodyData data = BodyHealthState.get(server).getOrCreate(target.getUuid());
				if (data.bleedLevel[part.ordinal()] > 0 && data.bleedTicks[part.ordinal()] > 0) {
					target.sendMessage(
						Text.literal("§6[Mine:CU] §f" + inspectorName + " §eперебинтовує вам: §f" + part.displayNameUk),
						false
					);
				}
				ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
			}
			case TargetMedicalActionC2SPayload.ACTION_FINISH_BANDAGE -> {
				BodyHealthManager.onTargetBandageWrap(
					inspector,
					target,
					slotIndex,
					stack,
					payload.partIndex(),
					payload.durabilityCost(),
					payload.fullWrap()
				);
				ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
			}
			case TargetMedicalActionC2SPayload.ACTION_APPLY_ITEM -> {
				applyItemToTarget(inspector, target, slotIndex, stack);
				ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
			}
			case TargetMedicalActionC2SPayload.ACTION_FINISH_SPLINT -> {
				if (stack.getItem() instanceof SplintItem splint) {
					int legIdx = payload.partIndex() == BodyPart.RIGHT_LEG.ordinal() ? 1 : 0;
					BodyHealthManager.applySplintToPlayer(
						inspector,
						target,
						legIdx,
						splint.isMedical(),
						stack,
						slotIndex,
						null
					);
				}
				ServerPlayNetworking.send(inspector, buildPayload(server, target, false, false));
			}
			case TargetMedicalActionC2SPayload.ACTION_OVERTIGHT_SPLINT -> {
				BodyHealthManager.addConditionShock(inspector, 9.0F);
				inspector.getWorld().playSound(null, inspector.getBlockPos(), SoundEvents.ENTITY_PLAYER_HURT, SoundCategory.PLAYERS, 0.65F, 1.25F);
				inspector.sendMessage(Text.literal("§c[Mine:CU] Пережато ганчірку! Стан персонажа погіршився."), true);
				BodyHealthManager.sync(inspector);
			}
			default -> {
			}
		}
	}

	private static void applyItemToTarget(
		ServerPlayerEntity inspector,
		ServerPlayerEntity target,
		int slotIndex,
		ItemStack stack
	) {
		String inspectorName = inspector.getName().getString();
		String itemName = stack.getName().getString();

		if (stack.isOf(ModItems.GEOFRUIT)) {
			ThirstManager.addFood(target, 2.0F);
			ThirstManager.addThirst(target, 6.0F);
			consumeSingle(inspector, slotIndex, stack, ItemStack.EMPTY);
			target.getWorld().playSound(null, target.getBlockPos(), SoundEvents.ENTITY_GENERIC_EAT, SoundCategory.PLAYERS, 0.85F, 1.0F);
			target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aдає вам: §f" + itemName), false);
			inspector.sendMessage(Text.literal("[Mine:CU] Передано (" + target.getName().getString() + "): " + itemName), true);
			return;
		}

		PotionContentsComponent potions = stack.get(DataComponentTypes.POTION_CONTENTS);
		if (potions != null && stack.isOf(Items.POTION)) {
			float restore = potions.matches(Potions.WATER) ? 8.0F : 4.0F;
			ThirstManager.addThirst(target, restore);
			for (StatusEffectInstance effect : potions.getEffects()) {
				target.addStatusEffect(new StatusEffectInstance(effect));
			}
			consumeSingle(inspector, slotIndex, stack, new ItemStack(Items.GLASS_BOTTLE));
			target.getWorld().playSound(null, target.getBlockPos(), SoundEvents.ENTITY_GENERIC_DRINK, SoundCategory.PLAYERS, 0.85F, 1.0F);
			target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §bдає вам випити: §f" + itemName), false);
			inspector.sendMessage(Text.literal("[Mine:CU] Використано на " + target.getName().getString() + ": " + itemName), true);
			return;
		}

		if (stack.isOf(Items.MILK_BUCKET)) {
			target.clearStatusEffects();
			consumeSingle(inspector, slotIndex, stack, new ItemStack(Items.BUCKET));
			target.getWorld().playSound(null, target.getBlockPos(), SoundEvents.ENTITY_GENERIC_DRINK, SoundCategory.PLAYERS, 0.85F, 1.0F);
			target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aдає вам: §f" + itemName), false);
			inspector.sendMessage(Text.literal("[Mine:CU] Використано на " + target.getName().getString() + ": " + itemName), true);
			return;
		}

		if (stack.isOf(ModItems.ANTISEPTIC)) {
			if (BodyHealthManager.applyAntiseptic(target)) {
				consumeDamageableDose(inspector, slotIndex, stack);
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §bобробив вам рани антисептиком."), false);
				inspector.sendMessage(Text.literal("[Mine:CU] Антисептик застосовано (" + target.getName().getString() + ")."), true);
			}
			return;
		}

		if (stack.isOf(ModItems.ANTIBIOTICS)) {
			if (BodyHealthManager.applyAntibiotics(target)) {
				consumeDamageableDose(inspector, slotIndex, stack);
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §bдав вам антибіотик."), false);
				inspector.sendMessage(Text.literal("[Mine:CU] Антибіотик видано (" + target.getName().getString() + ")."), true);
			}
			return;
		}

		if (stack.isOf(ModItems.IMMUNITY_PILLS)) {
			if (BodyHealthManager.applyImmunityPills(target)) {
				consumeDamageableDose(inspector, slotIndex, stack);
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aдав вам імунні таблетки."), false);
				inspector.sendMessage(Text.literal("[Mine:CU] Імунні таблетки видано (" + target.getName().getString() + ")."), true);
			}
			return;
		}

		if (stack.isOf(ModItems.VITAMIN_COMPLEX)) {
			if (BodyHealthManager.applyVitaminComplex(target)) {
				consumeSingle(inspector, slotIndex, stack, ItemStack.EMPTY);
				target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §2дав вам вітамінний комплекс."), false);
				inspector.sendMessage(Text.literal("[Mine:CU] Вітамінний комплекс видано (" + target.getName().getString() + ")."), true);
			}
			return;
		}

		FoodComponent food = stack.get(DataComponentTypes.FOOD);
		if (food != null && (ThirstManager.getFood(target) < ThirstManager.OVERFILL_MAX || food.canAlwaysEat())) {
			ThirstManager.addFood(target, food.nutrition());
			for (FoodComponent.StatusEffectEntry entry : food.effects()) {
				if (target.getRandom().nextFloat() < entry.probability()) {
					target.addStatusEffect(new StatusEffectInstance(entry.effect()));
				}
			}
			consumeSingle(inspector, slotIndex, stack, ItemStack.EMPTY);
			target.getWorld().playSound(null, target.getBlockPos(), SoundEvents.ENTITY_GENERIC_EAT, SoundCategory.PLAYERS, 0.85F, 1.0F);
			target.sendMessage(Text.literal("§6[Mine:CU] §f" + inspectorName + " §aгодує вас: §f" + itemName), false);
			inspector.sendMessage(Text.literal("[Mine:CU] Нагодовано (" + target.getName().getString() + "): " + itemName), true);
		}
	}

	private static void consumeDamageableDose(ServerPlayerEntity inspector, int slotIndex, ItemStack stack) {
		if (inspector.isCreative()) {
			return;
		}
		EquipmentSlot eqSlot = slotIndex == 40 ? EquipmentSlot.OFFHAND : EquipmentSlot.MAINHAND;
		stack.damage(1, inspector, eqSlot);
		inspector.getInventory().markDirty();
		inspector.currentScreenHandler.sendContentUpdates();
		inspector.playerScreenHandler.syncState();
	}

	private static void consumeSingle(ServerPlayerEntity inspector, int slotIndex, ItemStack stack, ItemStack replacement) {
		if (inspector.isCreative()) {
			return;
		}
		if (stack.getCount() <= 1 && !replacement.isEmpty()) {
			setInspectorSlot(inspector, slotIndex, replacement);
		} else {
			stack.decrement(1);
			if (!replacement.isEmpty()) {
				if (!inspector.getInventory().insertStack(replacement)) {
					inspector.dropItem(replacement, false);
				}
			}
		}
		inspector.getInventory().markDirty();
		inspector.currentScreenHandler.sendContentUpdates();
		inspector.playerScreenHandler.syncState();
	}

	private static ItemStack getInspectorSlot(ServerPlayerEntity player, int slotIndex) {
		if (slotIndex == 40) {
			return player.getOffHandStack();
		}
		if (slotIndex >= 0 && slotIndex < 6) {
			return player.getInventory().getStack(slotIndex);
		}
		return ItemStack.EMPTY;
	}

	private static void setInspectorSlot(ServerPlayerEntity player, int slotIndex, ItemStack next) {
		if (slotIndex == 40) {
			player.getInventory().offHand.set(0, next);
		} else if (slotIndex >= 0 && slotIndex < 6) {
			player.getInventory().setStack(slotIndex, next);
		}
	}

	private static TargetMedicalSyncPayload buildPayload(
		MinecraftServer server,
		ServerPlayerEntity target,
		boolean openScreen,
		boolean closeNotice
	) {
		BodyHealthState.PlayerBodyData data = BodyHealthState.get(server).getOrCreate(target.getUuid());
		String charId = CharacterState.get(server).resolveCharacterId(server, target);
		float thirst = ThirstManager.getThirst(target);
		float food = ThirstManager.getFood(target);

		List<TargetMedicalSyncPayload.EffectEntry> effects = new ArrayList<>();
		for (StatusEffectInstance inst : target.getStatusEffects()) {
			Identifier id = Registries.STATUS_EFFECT.getId(inst.getEffectType().value());
			if (id != null) {
				effects.add(new TargetMedicalSyncPayload.EffectEntry(
					id.toString(),
					inst.getAmplifier(),
					inst.getDuration(),
					inst.isInfinite()
				));
			}
		}

		// Приховану Стадію 1 (<25%) інший гравець при огляді також не бачить
		float[] visibleInfection = new float[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			visibleInfection[i] = data.infection[i] >= BodyPart.INFECTION_STAGE2_MIN ? data.infection[i] : 0.0F;
		}

		return new TargetMedicalSyncPayload(
			target.getUuid(),
			target.getName().getString(),
			charId == null ? "" : charId,
			data.hp.clone(),
			data.bleedLevel.clone(),
			data.bleedTicks.clone(),
			data.condition,
			data.legTraumaType.clone(),
			data.legTraumaTicks.clone(),
			data.legSplinted.clone(),
			data.immunity,
			visibleInfection,
			data.blockedMaxHp.clone(),
			thirst,
			food,
			effects,
			openScreen,
			closeNotice
		);
	}

	private static TargetMedicalSyncPayload buildClosePayload(UUID targetUuid) {
		return new TargetMedicalSyncPayload(
			targetUuid,
			"",
			"",
			new float[BodyPart.COUNT],
			new int[BodyPart.COUNT],
			new int[BodyPart.COUNT],
			100.0F,
			new int[2],
			new int[2],
			new boolean[2],
			BodyPart.START_IMMUNITY,
			new float[BodyPart.COUNT],
			new float[BodyPart.COUNT],
			0.0F,
			0.0F,
			List.of(),
			false,
			true
		);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/ThirstSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record ThirstSyncPayload(float thirst, float food) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "thirst_sync");
	public static final CustomPayload.Id<ThirstSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, ThirstSyncPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.FLOAT,
		ThirstSyncPayload::thirst,
		PacketCodecs.FLOAT,
		ThirstSyncPayload::food,
		ThirstSyncPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/character/CharacterPreset.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.character;

import com.minecu.MineCuMod;
import net.minecraft.util.Identifier;

public enum CharacterPreset {
	DUNE("dune", "Dune", "SUBJ-01", true, "Пустельний піддослідний"),
	EXPERIMENT("experiment", "Experiment", "SUBJ-02", false, "Експериментальний зразок"),
	MILKY("milky", "Milky", "SUBJ-03", true, "Білий піддослідний");

	public final String id;
	public final String displayName;
	public final String codename;
	public final boolean slimArms;
	public final String subtitleUk;
	public final Identifier texture;

	CharacterPreset(String id, String displayName, String codename, boolean slimArms, String subtitleUk) {
		this.id = id;
		this.displayName = displayName;
		this.codename = codename;
		this.slimArms = slimArms;
		this.subtitleUk = subtitleUk;
		this.texture = Identifier.of(MineCuMod.MOD_ID, "textures/entity/character/" + id + ".png");
	}

	public static CharacterPreset byId(String id) {
		if (id == null || id.isEmpty()) {
			return null;
		}
		for (CharacterPreset preset : values()) {
			if (preset.id.equalsIgnoreCase(id)) {
				return preset;
			}
		}
		return null;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/character/CharacterState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.character;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.world.PersistentState;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public class CharacterState extends PersistentState {
	private static final String STATE_KEY = "mine_cu_character_state";
	private final Map<UUID, String> characterByPlayer = new HashMap<>();
	private final Map<String, String> characterByName = new HashMap<>();
	private String singleplayerHostCharacter = "";

	public static final Type<CharacterState> TYPE = new Type<>(
		CharacterState::new,
		CharacterState::fromNbt,
		null
	);

	public String getCharacterId(UUID uuid) {
		return this.characterByPlayer.getOrDefault(uuid, "");
	}

	public String resolveCharacterId(MinecraftServer server, ServerPlayerEntity player) {
		if (player == null) {
			return "";
		}
		UUID uuid = player.getUuid();
		String direct = this.characterByPlayer.getOrDefault(uuid, "");
		if (!direct.isEmpty()) {
			return direct;
		}
		String nameKey = player.getGameProfile().getName().toLowerCase(Locale.ROOT);
		String byName = this.characterByName.getOrDefault(nameKey, "");
		if (!byName.isEmpty()) {
			this.characterByPlayer.put(uuid, byName);
			this.markDirty();
			return byName;
		}
		if (server != null && server.isSingleplayer() && server.getHostProfile() != null
			&& uuid.equals(server.getHostProfile().getId()) && !this.singleplayerHostCharacter.isEmpty()) {
			this.characterByPlayer.put(uuid, this.singleplayerHostCharacter);
			this.characterByName.put(nameKey, this.singleplayerHostCharacter);
			this.markDirty();
			return this.singleplayerHostCharacter;
		}
		return "";
	}

	public void setCharacter(UUID uuid, String characterId) {
		this.characterByPlayer.put(uuid, characterId == null ? "" : characterId);
		this.markDirty();
	}

	public void setCharacter(MinecraftServer server, ServerPlayerEntity player, String characterId) {
		String normalized = characterId == null ? "" : characterId;
		UUID uuid = player.getUuid();
		String nameKey = player.getGameProfile().getName().toLowerCase(Locale.ROOT);
		this.characterByPlayer.put(uuid, normalized);
		this.characterByName.put(nameKey, normalized);
		if (server != null && server.isSingleplayer() && server.getHostProfile() != null
			&& uuid.equals(server.getHostProfile().getId())) {
			this.singleplayerHostCharacter = normalized;
		}
		this.markDirty();
	}

	@Override
	public NbtCompound writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		NbtCompound players = new NbtCompound();
		for (Map.Entry<UUID, String> entry : this.characterByPlayer.entrySet()) {
			players.putString(entry.getKey().toString(), entry.getValue());
		}
		nbt.put("players", players);

		NbtCompound byName = new NbtCompound();
		for (Map.Entry<String, String> entry : this.characterByName.entrySet()) {
			byName.putString(entry.getKey(), entry.getValue());
		}
		nbt.put("by_name", byName);

		if (!this.singleplayerHostCharacter.isEmpty()) {
			nbt.putString("sp_host_char", this.singleplayerHostCharacter);
		}
		return nbt;
	}

	public static CharacterState fromNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		CharacterState state = new CharacterState();
		NbtCompound players = nbt.getCompound("players");
		for (String key : players.getKeys()) {
			try {
				state.characterByPlayer.put(UUID.fromString(key), players.getString(key));
			} catch (IllegalArgumentException ignored) {
			}
		}
		NbtCompound byName = nbt.getCompound("by_name");
		for (String key : byName.getKeys()) {
			String val = byName.getString(key);
			if (!val.isEmpty()) {
				state.characterByName.put(key.toLowerCase(Locale.ROOT), val);
			}
		}
		state.singleplayerHostCharacter = nbt.getString("sp_host_char");
		return state;
	}

	public static CharacterState get(MinecraftServer server) {
		return server.getOverworld().getPersistentStateManager().getOrCreate(TYPE, STATE_KEY);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/CharacterSyncPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;
import net.minecraft.util.Uuids;

import java.util.UUID;

public record CharacterSyncPayload(UUID playerUuid, String characterId, boolean openScreen) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "character_sync");
	public static final CustomPayload.Id<CharacterSyncPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, CharacterSyncPayload> CODEC = PacketCodec.tuple(
		Uuids.PACKET_CODEC,
		CharacterSyncPayload::playerUuid,
		PacketCodecs.STRING,
		CharacterSyncPayload::characterId,
		PacketCodecs.BOOL,
		CharacterSyncPayload::openScreen,
		CharacterSyncPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/CharacterSelectC2SPayload.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import com.minecu.MineCuMod;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.Identifier;

public record CharacterSelectC2SPayload(String characterId) implements CustomPayload {
	public static final Identifier PACKET_ID = Identifier.of(MineCuMod.MOD_ID, "character_select");
	public static final CustomPayload.Id<CharacterSelectC2SPayload> ID = new CustomPayload.Id<>(PACKET_ID);
	public static final PacketCodec<RegistryByteBuf, CharacterSelectC2SPayload> CODEC = PacketCodec.tuple(
		PacketCodecs.STRING,
		CharacterSelectC2SPayload::characterId,
		CharacterSelectC2SPayload::new
	);

	@Override
	public CustomPayload.Id<? extends CustomPayload> getId() {
		return ID;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/survival/SurvivalHungerAccess.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.survival;

public interface SurvivalHungerAccess {
	float minecu$getPreciseFood();
	void minecu$setPreciseFood(float food);
	float minecu$consumePendingFoodGain();
	float minecu$consumeExhaustion();
	void minecu$syncVanillaLevel(float food);
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/mixin/HungerManagerMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin;

import com.minecu.survival.SurvivalHungerAccess;
import com.minecu.survival.ThirstManager;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.entity.player.HungerManager;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.MathHelper;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(HungerManager.class)
public class HungerManagerMixin implements SurvivalHungerAccess {
	@Shadow
	private int foodLevel;
	@Shadow
	private float saturationLevel;
	@Shadow
	private float exhaustion;
	@Shadow
	private int prevFoodLevel;

	@Unique
	private float minecu$preciseFood = ThirstManager.BASE_MAX;
	@Unique
	private float minecu$pendingFoodGain = 0.0F;
	@Unique
	private boolean minecu$inEat = false;

	@Override
	public float minecu$getPreciseFood() {
		return this.minecu$preciseFood;
	}

	@Override
	public void minecu$setPreciseFood(float food) {
		this.minecu$preciseFood = MathHelper.clamp(food, 0.0F, ThirstManager.OVERFILL_MAX);
	}

	@Override
	public float minecu$consumePendingFoodGain() {
		float gain = this.minecu$pendingFoodGain;
		this.minecu$pendingFoodGain = 0.0F;
		return gain;
	}

	@Override
	public float minecu$consumeExhaustion() {
		float ex = Math.max(0.0F, this.exhaustion);
		this.exhaustion = 0.0F;
		return ex;
	}

	@Override
	public void minecu$syncVanillaLevel(float food) {
		float clamped = MathHelper.clamp(food, 0.0F, ThirstManager.OVERFILL_MAX);
		this.minecu$preciseFood = clamped;
		int vanilla = MathHelper.clamp(Math.round(Math.min(ThirstManager.BASE_MAX, clamped)), 0, 20);
		this.foodLevel = vanilla;
		this.prevFoodLevel = vanilla;
		this.saturationLevel = 0.0F;
	}

	@Inject(method = "eat(Lnet/minecraft/component/type/FoodComponent;)V", at = @At("HEAD"))
	private void minecu$onEatHead(FoodComponent foodComponent, CallbackInfo ci) {
		this.minecu$inEat = true;
		if (foodComponent != null && foodComponent.nutrition() > 0) {
			this.minecu$pendingFoodGain += foodComponent.nutrition();
		}
	}

	@Inject(method = "eat(Lnet/minecraft/component/type/FoodComponent;)V", at = @At("RETURN"))
	private void minecu$onEatReturn(FoodComponent foodComponent, CallbackInfo ci) {
		this.minecu$inEat = false;
	}

	@Inject(method = "add(IF)V", at = @At("HEAD"))
	private void minecu$onAdd(int food, float saturationModifier, CallbackInfo ci) {
		if (!this.minecu$inEat && food > 0) {
			this.minecu$pendingFoodGain += food;
		}
	}

	@Inject(method = "isNotFull()Z", at = @At("HEAD"), cancellable = true)
	private void minecu$allowEatUpToOverfill(CallbackInfoReturnable<Boolean> cir) {
		cir.setReturnValue(this.minecu$preciseFood < ThirstManager.OVERFILL_MAX);
	}

	@Inject(method = "update(Lnet/minecraft/entity/player/PlayerEntity;)V", at = @At("HEAD"), cancellable = true)
	private void minecu$cancelVanillaUpdate(PlayerEntity player, CallbackInfo ci) {
		if (player != null && !player.getWorld().isClient && !player.isCreative() && !player.isSpectator()) {
			ci.cancel();
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/survival/ThirstState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.survival;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.PersistentState;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

public class ThirstState extends PersistentState {
	private static final String STATE_KEY = "mine_cu_thirst_state";
	private final Map<UUID, Float> thirstByPlayer = new HashMap<>();
	private final Map<UUID, Float> foodByPlayer = new HashMap<>();

	public static final Type<ThirstState> TYPE = new Type<>(
		ThirstState::new,
		ThirstState::fromNbt,
		null
	);

	public float getThirst(UUID uuid) {
		return this.thirstByPlayer.getOrDefault(uuid, ThirstManager.BASE_MAX);
	}

	public void setThirst(UUID uuid, float value) {
		float clamped = Math.max(0.0F, Math.min(ThirstManager.OVERFILL_MAX, value));
		this.thirstByPlayer.put(uuid, clamped);
		this.markDirty();
	}

	public float getFood(UUID uuid) {
		return this.foodByPlayer.getOrDefault(uuid, ThirstManager.BASE_MAX);
	}

	public void setFood(UUID uuid, float value) {
		float clamped = Math.max(0.0F, Math.min(ThirstManager.OVERFILL_MAX, value));
		this.foodByPlayer.put(uuid, clamped);
		this.markDirty();
	}

	@Override
	public NbtCompound writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		NbtCompound players = new NbtCompound();
		for (Map.Entry<UUID, Float> entry : this.thirstByPlayer.entrySet()) {
			players.putFloat(entry.getKey().toString(), entry.getValue());
		}
		nbt.put("players", players);

		NbtCompound foodPlayers = new NbtCompound();
		for (Map.Entry<UUID, Float> entry : this.foodByPlayer.entrySet()) {
			foodPlayers.putFloat(entry.getKey().toString(), entry.getValue());
		}
		nbt.put("food_players", foodPlayers);
		return nbt;
	}

	public static ThirstState fromNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		ThirstState state = new ThirstState();
		NbtCompound players = nbt.getCompound("players");
		for (String key : players.getKeys()) {
			try {
				state.thirstByPlayer.put(UUID.fromString(key), players.getFloat(key));
			} catch (IllegalArgumentException ignored) {
			}
		}
		NbtCompound foodPlayers = nbt.getCompound("food_players");
		for (String key : foodPlayers.getKeys()) {
			try {
				state.foodByPlayer.put(UUID.fromString(key), foodPlayers.getFloat(key));
			} catch (IllegalArgumentException ignored) {
			}
		}
		return state;
	}

	public static ThirstState get(MinecraftServer server) {
		return server.getOverworld().getPersistentStateManager().getOrCreate(TYPE, STATE_KEY);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/survival/ThirstManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.survival;

import com.minecu.network.ThirstSyncPayload;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.registry.tag.FluidTags;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.hit.HitResult;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.RaycastContext;
import net.minecraft.world.World;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class ThirstManager {
	public static final float BASE_MAX = 20.0F;
	public static final float MAX_THIRST = BASE_MAX;
	public static final float OVERFILL_MAX = 30.0F;

	private static final int OVERFILL_CHECK_INTERVAL_TICKS = 200; // 10 секунд
	private static final float EXCESS_NAUSEA_CHANCE_PER_POINT = 0.008F; // +0.8% за кожний 1 надлишок

	private static final Map<UUID, Float> LAST_SYNCED_THIRST = new ConcurrentHashMap<>();
	private static final Map<UUID, Float> LAST_SYNCED_FOOD = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> DEHYDRATION_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> STARVATION_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> OVERFILL_CHECK_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Integer> VOMIT_DELAY_TICKS = new ConcurrentHashMap<>();
	private static final Map<UUID, Long> DRINK_COOLDOWNS = new ConcurrentHashMap<>();

	public static float getThirst(ServerPlayerEntity player) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return BASE_MAX;
		}
		return ThirstState.get(server).getThirst(player.getUuid());
	}

	public static float getFood(ServerPlayerEntity player) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return BASE_MAX;
		}
		return ThirstState.get(server).getFood(player.getUuid());
	}

	public static void setThirst(ServerPlayerEntity player, float value) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		ThirstState state = ThirstState.get(server);
		float clamped = MathHelper.clamp(value, 0.0F, OVERFILL_MAX);
		state.setThirst(player.getUuid(), clamped);
		syncValues(player, clamped, state.getFood(player.getUuid()), true);
	}

	public static void addThirst(ServerPlayerEntity player, float delta) {
		setThirst(player, getThirst(player) + delta);
	}

	public static void setFood(ServerPlayerEntity player, float value) {
		MinecraftServer server = player.getServer();
		if (server == null) {
			return;
		}
		ThirstState state = ThirstState.get(server);
		float clamped = MathHelper.clamp(value, 0.0F, OVERFILL_MAX);
		state.setFood(player.getUuid(), clamped);
		if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
			access.minecu$consumePendingFoodGain();
			access.minecu$syncVanillaLevel(clamped);
		}
		syncValues(player, state.getThirst(player.getUuid()), clamped, true);
	}

	public static void addFood(ServerPlayerEntity player, float delta) {
		setFood(player, getFood(player) + delta);
	}

	public static void sync(ServerPlayerEntity player) {
		float thirst = getThirst(player);
		float food = getFood(player);
		if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
			access.minecu$syncVanillaLevel(food);
		}
		syncValues(player, thirst, food, true);
	}

	public static void onDisconnect(UUID uuid) {
		LAST_SYNCED_THIRST.remove(uuid);
		LAST_SYNCED_FOOD.remove(uuid);
		DEHYDRATION_TICKS.remove(uuid);
		STARVATION_TICKS.remove(uuid);
		OVERFILL_CHECK_TICKS.remove(uuid);
		VOMIT_DELAY_TICKS.remove(uuid);
		DRINK_COOLDOWNS.remove(uuid);
	}

	public static void clearCaches() {
		LAST_SYNCED_THIRST.clear();
		LAST_SYNCED_FOOD.clear();
		DEHYDRATION_TICKS.clear();
		STARVATION_TICKS.clear();
		OVERFILL_CHECK_TICKS.clear();
		VOMIT_DELAY_TICKS.clear();
		DRINK_COOLDOWNS.clear();
	}

	public static TypedActionResult<ItemStack> onEmptyHandUseWater(PlayerEntity player, World world, Hand hand) {
		ItemStack stack = player.getStackInHand(hand);
		if (hand != Hand.MAIN_HAND || !stack.isEmpty()) {
			return TypedActionResult.pass(stack);
		}

		Vec3d start = player.getEyePos();
		Vec3d end = start.add(player.getRotationVec(1.0F).multiply(4.5));
		BlockHitResult hit = world.raycast(new RaycastContext(
			start,
			end,
			RaycastContext.ShapeType.OUTLINE,
			RaycastContext.FluidHandling.SOURCE_ONLY,
			player
		));

		if (hit.getType() != HitResult.Type.BLOCK || !world.getFluidState(hit.getBlockPos()).isIn(FluidTags.WATER)) {
			return TypedActionResult.pass(stack);
		}

		if (world.isClient) {
			return TypedActionResult.success(stack, true);
		}

		if (player instanceof ServerPlayerEntity serverPlayer) {
			long now = world.getTime();
			Long nextAllowed = DRINK_COOLDOWNS.get(serverPlayer.getUuid());
			if (nextAllowed != null && now < nextAllowed) {
				return TypedActionResult.pass(stack);
			}

			if (getThirst(serverPlayer) < OVERFILL_MAX) {
				DRINK_COOLDOWNS.put(serverPlayer.getUuid(), now + 15L);
				addThirst(serverPlayer, 4.0F);
				world.playSound(
					null,
					serverPlayer.getBlockPos(),
					SoundEvents.ENTITY_GENERIC_DRINK,
					SoundCategory.PLAYERS,
					0.7F,
					0.95F + world.random.nextFloat() * 0.1F
				);
				return TypedActionResult.success(stack, false);
			}
		}

		return TypedActionResult.pass(stack);
	}

	public static void tickServer(MinecraftServer server) {
		ThirstState state = ThirstState.get(server);

		for (ServerPlayerEntity player : server.getPlayerManager().getPlayerList()) {
			UUID uuid = player.getUuid();
			if (player.isCreative() || player.isSpectator() || !player.isAlive()) {
				if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
					access.minecu$consumePendingFoodGain();
					access.minecu$consumeExhaustion();
				}
				DEHYDRATION_TICKS.remove(uuid);
				STARVATION_TICKS.remove(uuid);
				OVERFILL_CHECK_TICKS.remove(uuid);
				VOMIT_DELAY_TICKS.remove(uuid);
				continue;
			}

			// 1. Спрага (0..30)
			float currentThirst = state.getThirst(uuid);
			float thirstDrain = 0.0012F; // ~13.9 хв у спокої за 20 од.
			if (player.isSprinting()) {
				thirstDrain += 0.0022F;
			}
			if (player.isSwimming()) {
				thirstDrain += 0.0008F;
			}
			if (player.getWorld().getDimension().ultrawarm()) {
				thirstDrain += 0.0025F;
			}

			float nextThirst = MathHelper.clamp(currentThirst - thirstDrain, 0.0F, OVERFILL_MAX);
			if (Math.abs(nextThirst - currentThirst) > 1.0E-5F) {
				state.setThirst(uuid, nextThirst);
			}

			if (nextThirst < 5.0F && player.isSprinting()) {
				player.setSprinting(false);
			}

			if (nextThirst <= 0.0F) {
				int ticks = DEHYDRATION_TICKS.getOrDefault(uuid, 0) + 1;
				if (ticks >= 80) {
					ticks = 0;
					player.damage(player.getWorld().getDamageSources().starve(), 1.0F);
				}
				DEHYDRATION_TICKS.put(uuid, ticks);
			} else {
				DEHYDRATION_TICKS.remove(uuid);
			}

			// 2. Голод (0..30): їжа від предметів + пасивна витрата + витрата від дій
			float currentFood = state.getFood(uuid);
			float pendingFoodGain = 0.0F;
			float actionExhaustion = 0.0F;
			if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
				pendingFoodGain = access.minecu$consumePendingFoodGain();
				actionExhaustion = access.minecu$consumeExhaustion();
			}

			float foodDrain = 0.0009F; // ~18.5 хв у спокої за 20 од.
			if (player.isSprinting()) {
				foodDrain += 0.0012F;
			}
			if (player.isSwimming()) {
				foodDrain += 0.0005F;
			}
			foodDrain += Math.min(2.0F, actionExhaustion * 0.15F);

			float nextFood = MathHelper.clamp(currentFood + pendingFoodGain - foodDrain, 0.0F, OVERFILL_MAX);
			if (Math.abs(nextFood - currentFood) > 1.0E-5F) {
				state.setFood(uuid, nextFood);
			}

			if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
				access.minecu$syncVanillaLevel(nextFood);
			}

			if (nextFood <= 0.0F) {
				int sTicks = STARVATION_TICKS.getOrDefault(uuid, 0) + 1;
				if (sTicks >= 80) {
					sTicks = 0;
					player.damage(player.getWorld().getDamageSources().starve(), 1.0F);
				}
				STARVATION_TICKS.put(uuid, sTicks);
			} else {
				STARVATION_TICKS.remove(uuid);
			}

			// 3. Надлишок (> 20): кожні 10с шанс 0.8% за кожний 1 надлишок -> Нудота + туман зору + блювання 4-8 їжі
			float thirstExcess = Math.max(0.0F, nextThirst - BASE_MAX);
			float foodExcess = Math.max(0.0F, nextFood - BASE_MAX);
			float totalExcess = thirstExcess + foodExcess;

			Integer pendingVomit = VOMIT_DELAY_TICKS.get(uuid);
			if (pendingVomit != null) {
				int rem = pendingVomit - 1;
				if (rem <= 0) {
					VOMIT_DELAY_TICKS.remove(uuid);
					float foodLoss = 4.0F + player.getRandom().nextFloat() * 4.0F; // 4..8 одиниць
					nextFood = MathHelper.clamp(nextFood - foodLoss, 0.0F, OVERFILL_MAX);
					if (nextThirst > BASE_MAX) {
						float waterLoss = Math.min(nextThirst - 18.0F, 3.0F + player.getRandom().nextFloat() * 3.0F);
						nextThirst = MathHelper.clamp(nextThirst - waterLoss, 0.0F, OVERFILL_MAX);
						state.setThirst(uuid, nextThirst);
					}
					state.setFood(uuid, nextFood);
					if (player.getHungerManager() instanceof SurvivalHungerAccess access) {
						access.minecu$syncVanillaLevel(nextFood);
					}

					ServerWorld sw = player.getServerWorld();
					Vec3d eye = player.getEyePos();
					Vec3d look = player.getRotationVec(1.0F);
					Vec3d mouth = eye.add(look.multiply(0.45)).add(0.0, -0.18, 0.0);
					sw.spawnParticles(ParticleTypes.ITEM_SLIME, mouth.x, mouth.y, mouth.z, 18, 0.16, 0.12, 0.16, 0.06);
					sw.playSound(null, player.getBlockPos(), SoundEvents.ENTITY_PLAYER_BURP, SoundCategory.PLAYERS, 0.9F, 0.72F + player.getRandom().nextFloat() * 0.15F);
					sw.playSound(null, player.getBlockPos(), SoundEvents.ENTITY_SLIME_SQUISH, SoundCategory.PLAYERS, 0.6F, 0.85F);
					player.sendMessage(Text.literal("§e[Mine:CU] Вас вивернуло від перенасичення..."), true);
				} else {
					VOMIT_DELAY_TICKS.put(uuid, rem);
				}
			} else if (totalExcess > 0.05F) {
				int checkTicks = OVERFILL_CHECK_TICKS.getOrDefault(uuid, 0) + 1;
				if (checkTicks >= OVERFILL_CHECK_INTERVAL_TICKS) {
					checkTicks = 0;
					float chance = MathHelper.clamp(totalExcess * EXCESS_NAUSEA_CHANCE_PER_POINT, 0.0F, 0.95F);
					if (player.getRandom().nextFloat() < chance) {
						player.addStatusEffect(new StatusEffectInstance(StatusEffects.NAUSEA, 160, 0, false, false, true));
						player.addStatusEffect(new StatusEffectInstance(StatusEffects.BLINDNESS, 100, 0, false, false, true));
						int delay = 45 + player.getRandom().nextInt(21); // 2.25..3.25 секунди
						VOMIT_DELAY_TICKS.put(uuid, delay);
						player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_PLAYER_BURP, SoundCategory.PLAYERS, 0.45F, 0.55F);
					}
				}
				OVERFILL_CHECK_TICKS.put(uuid, checkTicks);
			} else {
				OVERFILL_CHECK_TICKS.remove(uuid);
			}

			syncValues(player, nextThirst, nextFood, false);
		}
	}

	private static void syncValues(ServerPlayerEntity player, float thirst, float food, boolean force) {
		UUID uuid = player.getUuid();
		Float prevThirst = LAST_SYNCED_THIRST.get(uuid);
		Float prevFood = LAST_SYNCED_FOOD.get(uuid);
		boolean thirstDiff = prevThirst == null
			|| Math.abs(prevThirst - thirst) >= 0.05F
			|| (thirst <= 0.0F && prevThirst > 0.0F)
			|| (thirst >= BASE_MAX && prevThirst < BASE_MAX)
			|| (thirst > BASE_MAX && prevThirst <= BASE_MAX)
			|| (thirst <= BASE_MAX && prevThirst > BASE_MAX);
		boolean foodDiff = prevFood == null
			|| Math.abs(prevFood - food) >= 0.05F
			|| (food <= 0.0F && prevFood > 0.0F)
			|| (food >= BASE_MAX && prevFood < BASE_MAX)
			|| (food > BASE_MAX && prevFood <= BASE_MAX)
			|| (food <= BASE_MAX && prevFood > BASE_MAX);
		if (force || thirstDiff || foodDiff) {
			LAST_SYNCED_THIRST.put(uuid, thirst);
			LAST_SYNCED_FOOD.put(uuid, food);
			ServerPlayNetworking.send(player, new ThirstSyncPayload(thirst, food));
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/mixin/PotionItemMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin;

import com.minecu.survival.ThirstManager;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.PotionContentsComponent;
import net.minecraft.entity.LivingEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.item.PotionItem;
import net.minecraft.potion.Potions;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.world.World;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(PotionItem.class)
public class PotionItemMixin {
	@Inject(method = "finishUsing", at = @At("HEAD"))
	private void minecu$restoreThirstFromDrink(
		ItemStack stack,
		World world,
		LivingEntity user,
		CallbackInfoReturnable<ItemStack> cir
	) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			PotionContentsComponent contents = stack.get(DataComponentTypes.POTION_CONTENTS);
			if (contents != null) {
				float restore = contents.matches(Potions.WATER) ? 8.0F : 4.0F;
				ThirstManager.addThirst(player, restore);
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/mixin/SlotMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin;

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.inventory.Inventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.slot.Slot;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Slot.class)
public abstract class SlotMixin {
	@Shadow @Final public Inventory inventory;
	@Shadow public abstract int getIndex();

	@Unique
	private boolean minecu$isLockedPlayerSlot() {
		if (this.inventory instanceof PlayerInventory playerInv) {
			PlayerEntity player = playerInv.player;
			if (!player.isCreative() && !player.isSpectator()) {
				int idx = this.getIndex();
				return idx >= 6 && idx < 36;
			}
		}
		return false;
	}

	@Inject(method = "isEnabled", at = @At("HEAD"), cancellable = true)
	private void minecu$disableLockedSlots(CallbackInfoReturnable<Boolean> cir) {
		if (minecu$isLockedPlayerSlot()) {
			cir.setReturnValue(false);
		}
	}

	@Inject(method = "canInsert", at = @At("HEAD"), cancellable = true)
	private void minecu$blockLockedInsert(ItemStack stack, CallbackInfoReturnable<Boolean> cir) {
		if (minecu$isLockedPlayerSlot()) {
			cir.setReturnValue(false);
		}
	}

	@Inject(method = "canTakeItems", at = @At("HEAD"), cancellable = true)
	private void minecu$blockLockedTake(PlayerEntity playerEntity, CallbackInfoReturnable<Boolean> cir) {
		if (minecu$isLockedPlayerSlot()) {
			cir.setReturnValue(false);
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/mixin/PlayerInventoryMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin;

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.util.collection.DefaultedList;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(PlayerInventory.class)
public abstract class PlayerInventoryMixin {
	@Shadow @Final public PlayerEntity player;
	@Shadow @Final public DefaultedList<ItemStack> main;
	@Shadow @Final public DefaultedList<ItemStack> offHand;
	@Shadow public int selectedSlot;

	@Unique
	private static boolean minecu$canStackInto(ItemStack existing, ItemStack incoming) {
		return !existing.isEmpty()
			&& ItemStack.areItemsAndComponentsEqual(existing, incoming)
			&& existing.isStackable()
			&& existing.getCount() < existing.getMaxCount()
			&& existing.getCount() < 64;
	}

	@Inject(method = "getEmptySlot", at = @At("HEAD"), cancellable = true)
	private void minecu$onlySixHotbarEmpty(CallbackInfoReturnable<Integer> cir) {
		if (!this.player.isCreative() && !this.player.isSpectator()) {
			for (int i = 0; i < 6; i++) {
				if (this.main.get(i).isEmpty()) {
					cir.setReturnValue(i);
					return;
				}
			}
			cir.setReturnValue(-1);
		}
	}

	@Inject(method = "getOccupiedSlotWithRoomForStack", at = @At("HEAD"), cancellable = true)
	private void minecu$onlySixHotbarMerge(ItemStack stack, CallbackInfoReturnable<Integer> cir) {
		if (!this.player.isCreative() && !this.player.isSpectator()) {
			if (this.selectedSlot >= 0 && this.selectedSlot < 6 && minecu$canStackInto(this.main.get(this.selectedSlot), stack)) {
				cir.setReturnValue(this.selectedSlot);
				return;
			}
			if (minecu$canStackInto(this.offHand.get(0), stack)) {
				cir.setReturnValue(40);
				return;
			}
			for (int i = 0; i < 6; i++) {
				if (minecu$canStackInto(this.main.get(i), stack)) {
					cir.setReturnValue(i);
					return;
				}
			}
			cir.setReturnValue(-1);
		}
	}

	@Inject(method = "scrollInHotbar", at = @At("HEAD"), cancellable = true)
	private void minecu$scrollSixHotbar(double scrollAmount, CallbackInfo ci) {
		if (!this.player.isCreative() && !this.player.isSpectator()) {
			int dir = (int) Math.signum(scrollAmount);
			this.selectedSlot = Math.floorMod(this.selectedSlot - dir, 6);
			ci.cancel();
		}
	}

	@Inject(method = "insertStack(ILnet/minecraft/item/ItemStack;)Z", at = @At("RETURN"))
	private void minecu$syncInventoryAfterInsert(int slot, ItemStack stack, CallbackInfoReturnable<Boolean> cir) {
		if (cir.getReturnValueZ()
			&& this.player instanceof ServerPlayerEntity serverPlayer
			&& serverPlayer.networkHandler != null) {
			((PlayerInventory) (Object) this).markDirty();
			serverPlayer.currentScreenHandler.syncState();
			if (serverPlayer.currentScreenHandler != serverPlayer.playerScreenHandler) {
				serverPlayer.playerScreenHandler.sendContentUpdates();
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/mixin/PlayerEntityMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin;

import com.minecu.health.BodyHealthManager;
import com.minecu.health.TraumaStumbleAccess;
import com.minecu.registry.ModStatusEffects;
import net.minecraft.entity.EntityPose;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.util.math.Vec3d;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(PlayerEntity.class)
public abstract class PlayerEntityMixin implements TraumaStumbleAccess {
	@Unique
	private int minecu$stumbleTicks = 0;

	@Override
	public int minecu$getStumbleTicks() {
		return this.minecu$stumbleTicks;
	}

	@Override
	public void minecu$setStumbleTicks(int ticks) {
		this.minecu$stumbleTicks = Math.max(0, ticks);
	}

	@Inject(method = "tick", at = @At("TAIL"))
	private void minecu$tickStumble(CallbackInfo ci) {
		if (this.minecu$stumbleTicks > 0) {
			this.minecu$stumbleTicks--;
		}
		PlayerEntity self = (PlayerEntity) (Object) this;
		if (this.minecu$stumbleTicks > 0
			|| self.hasStatusEffect(ModStatusEffects.STUMBLE)
			|| self.hasStatusEffect(ModStatusEffects.FRACTURE)
			|| self.hasStatusEffect(ModStatusEffects.BONE_DISPLACEMENT)) {
			self.setSprinting(false);
		}
	}

	@Inject(method = "jump", at = @At("TAIL"))
	private void minecu$applyLegTraumaJump(CallbackInfo ci) {
		PlayerEntity self = (PlayerEntity) (Object) this;
		if (self.isCreative() || self.isSpectator()) {
			return;
		}
		if (self.hasStatusEffect(ModStatusEffects.FRACTURE)) {
			Vec3d vel = self.getVelocity();
			self.setVelocity(vel.x, vel.y * 0.58, vel.z);
			if (!self.getWorld().isClient && self instanceof ServerPlayerEntity sp) {
				BodyHealthManager.onFractureJump(sp);
			}
		} else if (self.hasStatusEffect(ModStatusEffects.BONE_DISPLACEMENT)) {
			Vec3d vel = self.getVelocity();
			self.setVelocity(vel.x, vel.y * 0.82, vel.z);
		}
	}

	@Inject(method = "updatePose", at = @At("HEAD"), cancellable = true)
	private void minecu$forceStumblePose(CallbackInfo ci) {
		PlayerEntity self = (PlayerEntity) (Object) this;
		if (this.minecu$stumbleTicks > 0 || self.hasStatusEffect(ModStatusEffects.STUMBLE)) {
			if (!self.isSpectator() && !self.isSleeping() && !self.hasVehicle()) {
				self.setPose(EntityPose.SWIMMING);
				ci.cancel();
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/survival/FlashlightManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.survival;

import com.minecu.item.FlashlightItem;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.LightBlock;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.RegistryKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.text.Text;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.hit.HitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.RaycastContext;
import net.minecraft.world.World;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class FlashlightManager {
	private record LightPlacement(RegistryKey<World> dim, BlockPos pos) {}

	private static final Map<UUID, Map<LightPlacement, Integer>> ACTIVE_LIGHTS = new ConcurrentHashMap<>();

	public static void tickServer(MinecraftServer server) {
		int tick = server.getTicks();
		boolean drainTick = (tick % 20) == 0;
		boolean beamTick = (tick % 2) == 0;
		if (!drainTick && !beamTick) {
			return;
		}

		for (ServerPlayerEntity player : server.getPlayerManager().getPlayerList()) {
			UUID uuid = player.getUuid();
			if (player.isSpectator() || !player.isAlive()) {
				clearPlayer(server, uuid);
				continue;
			}

			ItemStack activeStack = findHeldActiveFlashlight(player);
			if (activeStack.isEmpty()) {
				if (ACTIVE_LIGHTS.containsKey(uuid)) {
					clearPlayer(server, uuid);
				}
				continue;
			}

			if (drainTick && !player.isCreative()) {
				int nextDamage = Math.min(FlashlightItem.MAX_CHARGE, activeStack.getDamage() + 1);
				activeStack.setDamage(nextDamage);
				if (nextDamage >= FlashlightItem.MAX_CHARGE) {
					FlashlightItem.setTurnedOn(activeStack, false);
					player.sendMessage(Text.literal("§c[Ліхтарик] §fБатарея розрядилась!"), true);
					clearPlayer(server, uuid);
					continue;
				}
			}

			if (beamTick && player.getWorld() instanceof ServerWorld world) {
				updateBeamLights(server, world, player);
			}
		}
	}

	private static ItemStack findHeldActiveFlashlight(ServerPlayerEntity player) {
		ItemStack main = player.getMainHandStack();
		if (FlashlightItem.isLitAndPowered(main)) {
			return main;
		}
		ItemStack off = player.getOffHandStack();
		if (FlashlightItem.isLitAndPowered(off)) {
			return off;
		}
		return ItemStack.EMPTY;
	}

	private static void updateBeamLights(MinecraftServer server, ServerWorld world, ServerPlayerEntity player) {
		UUID uuid = player.getUuid();
		RegistryKey<World> dim = world.getRegistryKey();
		Map<LightPlacement, Integer> desired = new LinkedHashMap<>();

		Vec3d eyes = player.getEyePos();
		Vec3d dir = player.getRotationVec(1.0F).normalize();
		double maxDist = 20.0;
		Vec3d rayEnd = eyes.add(dir.multiply(maxDist));

		BlockHitResult hit = world.raycast(new RaycastContext(
			eyes,
			rayEnd,
			RaycastContext.ShapeType.OUTLINE,
			RaycastContext.FluidHandling.NONE,
			player
		));

		double hitDist = maxDist;
		BlockPos targetAir = null;
		if (hit.getType() == HitResult.Type.BLOCK) {
			hitDist = hit.getPos().distanceTo(eyes);
			BlockPos front = hit.getBlockPos().offset(hit.getSide());
			targetAir = findNearbyAir(world, front);
			if (targetAir == null) {
				targetAir = findNearbyAir(world, BlockPos.ofFloored(hit.getPos().subtract(dir.multiply(0.4))));
			}
		} else {
			BlockPos far = BlockPos.ofFloored(eyes.add(dir.multiply(13.5)));
			targetAir = findNearbyAir(world, far);
		}

		// Ближнє підсвічування перед гравцем
		if (hitDist > 2.4) {
			BlockPos nearPos = findNearbyAir(world, BlockPos.ofFloored(eyes.add(dir.multiply(2.0))));
			if (nearPos != null) {
				desired.put(new LightPlacement(dim, nearPos), 11);
			}
		}

		// Проміжне світло променя
		if (hitDist >= 6.5) {
			BlockPos midPos = findNearbyAir(world, BlockPos.ofFloored(eyes.add(dir.multiply(Math.min(8.5, hitDist * 0.52)))));
			if (midPos != null) {
				LightPlacement key = new LightPlacement(dim, midPos);
				desired.merge(key, 13, Math::max);
			}
		}

		// Основна яскрава пляма в точці наведення
		if (targetAir != null) {
			LightPlacement key = new LightPlacement(dim, targetAir);
			desired.merge(key, 15, Math::max);
		}

		Map<LightPlacement, Integer> prev = ACTIVE_LIGHTS.get(uuid);
		if (prev != null) {
			for (LightPlacement oldKey : prev.keySet()) {
				if (!desired.containsKey(oldKey)) {
					ServerWorld oldWorld = server.getWorld(oldKey.dim());
					if (oldWorld != null && oldWorld.getBlockState(oldKey.pos()).isOf(Blocks.LIGHT)) {
						oldWorld.setBlockState(oldKey.pos(), Blocks.AIR.getDefaultState(), Block.NOTIFY_ALL);
					}
				}
			}
		}

		Map<LightPlacement, Integer> placedNow = new LinkedHashMap<>();
		for (Map.Entry<LightPlacement, Integer> entry : desired.entrySet()) {
			LightPlacement key = entry.getKey();
			int level = entry.getValue();
			BlockState existing = world.getBlockState(key.pos());
			boolean alreadyOurs = prev != null && prev.containsKey(key) && existing.isOf(Blocks.LIGHT);
			if (existing.isAir() || alreadyOurs) {
				if (!existing.isOf(Blocks.LIGHT) || existing.get(LightBlock.LEVEL_15) != level) {
					world.setBlockState(
						key.pos(),
						Blocks.LIGHT.getDefaultState().with(LightBlock.LEVEL_15, level),
						Block.NOTIFY_ALL
					);
				}
				placedNow.put(key, level);
			}
		}

		if (placedNow.isEmpty()) {
			ACTIVE_LIGHTS.remove(uuid);
		} else {
			ACTIVE_LIGHTS.put(uuid, placedNow);
		}
	}

	private static BlockPos findNearbyAir(ServerWorld world, BlockPos center) {
		if (!world.isInBuildLimit(center)) {
			return null;
		}
		if (world.getBlockState(center).isAir()) {
			return center.toImmutable();
		}
		BlockPos up = center.up();
		if (world.isInBuildLimit(up) && world.getBlockState(up).isAir()) {
			return up.toImmutable();
		}
		BlockPos down = center.down();
		if (world.isInBuildLimit(down) && world.getBlockState(down).isAir()) {
			return down.toImmutable();
		}
		return null;
	}

	public static void clearPlayer(MinecraftServer server, UUID uuid) {
		Map<LightPlacement, Integer> prev = ACTIVE_LIGHTS.remove(uuid);
		if (prev == null || server == null) {
			return;
		}
		for (LightPlacement key : prev.keySet()) {
			ServerWorld w = server.getWorld(key.dim());
			if (w != null && w.getBlockState(key.pos()).isOf(Blocks.LIGHT)) {
				w.setBlockState(key.pos(), Blocks.AIR.getDefaultState(), Block.NOTIFY_ALL);
			}
		}
	}

	public static void clearAll(MinecraftServer server) {
		for (UUID uuid : ACTIVE_LIGHTS.keySet().toArray(new UUID[0])) {
			clearPlayer(server, uuid);
		}
		ACTIVE_LIGHTS.clear();
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/world/LabSpawnState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.world;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.nbt.NbtString;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.PersistentState;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public class LabSpawnState extends PersistentState {
	private static final String STATE_KEY = "mine_cu_layer_zero_state";
	private boolean generated = false;
	private boolean customTemplateUsed = false;
	private int spawnX = 0;
	private int spawnY = 65;
	private int spawnZ = 0;
	private final Set<String> spawnedPlayers = new HashSet<>();
	private final Map<String, BlockPos> triggerPositions = new HashMap<>();
	private final Map<String, Set<String>> playerTriggered = new HashMap<>();
	private final Map<String, Integer> bandageTutorialTimers = new HashMap<>();
	private int capsuleCountdownTicks = -1;
	private boolean hasLayerOneDrop = false;
	private int layerOneX = 0;
	private int layerOneY = 44;
	private int layerOneZ = 0;

	public static final Type<LabSpawnState> TYPE = new Type<>(
		LabSpawnState::new,
		LabSpawnState::fromNbt,
		null
	);

	public boolean isGenerated() {
		return this.generated;
	}

	public boolean usedCustomTemplate() {
		return this.customTemplateUsed;
	}

	public BlockPos getSpawnPos() {
		return new BlockPos(this.spawnX, this.spawnY, this.spawnZ);
	}

	public void markGenerated(BlockPos spawnPos, boolean customTemplateUsed) {
		this.generated = true;
		this.customTemplateUsed = customTemplateUsed;
		this.spawnX = spawnPos.getX();
		this.spawnY = spawnPos.getY();
		this.spawnZ = spawnPos.getZ();
		this.markDirty();
	}

	public boolean hasPlayerSpawned(UUID uuid) {
		return this.spawnedPlayers.contains(uuid.toString());
	}

	public void recordSpawnedPlayer(UUID uuid) {
		this.spawnedPlayers.add(uuid.toString());
		this.markDirty();
	}

	public void setTriggerPos(String key, BlockPos pos) {
		this.triggerPositions.put(key, pos.toImmutable());
		this.markDirty();
	}

	public BlockPos getTriggerPos(String key) {
		return this.triggerPositions.get(key);
	}

	public boolean hasPlayerTriggered(UUID uuid, String triggerKey) {
		Set<String> set = this.playerTriggered.get(uuid.toString());
		return set != null && set.contains(triggerKey);
	}

	public void markPlayerTriggered(UUID uuid, String triggerKey) {
		this.playerTriggered.computeIfAbsent(uuid.toString(), k -> new HashSet<>()).add(triggerKey);
		this.markDirty();
	}

	public Integer getBandageTutorialTimer(UUID uuid) {
		return this.bandageTutorialTimers.get(uuid.toString());
	}

	public void setBandageTutorialTimer(UUID uuid, int ticks) {
		this.bandageTutorialTimers.put(uuid.toString(), ticks);
		this.markDirty();
	}

	public void clearBandageTutorial(UUID uuid) {
		if (this.bandageTutorialTimers.remove(uuid.toString()) != null) {
			this.markDirty();
		}
	}

	public int getCapsuleCountdownTicks() {
		return this.capsuleCountdownTicks;
	}

	public void setCapsuleCountdownTicks(int ticks) {
		this.capsuleCountdownTicks = ticks;
		this.markDirty();
	}

	public BlockPos getLayerOneDropPos() {
		return this.hasLayerOneDrop ? new BlockPos(this.layerOneX, this.layerOneY, this.layerOneZ) : null;
	}

	public void setLayerOneDropPos(BlockPos pos) {
		this.hasLayerOneDrop = true;
		this.layerOneX = pos.getX();
		this.layerOneY = pos.getY();
		this.layerOneZ = pos.getZ();
		this.markDirty();
	}

	@Override
	public NbtCompound writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		nbt.putBoolean("generated", this.generated);
		nbt.putBoolean("custom_template_used", this.customTemplateUsed);
		nbt.putInt("spawn_x", this.spawnX);
		nbt.putInt("spawn_y", this.spawnY);
		nbt.putInt("spawn_z", this.spawnZ);
		nbt.putInt("capsule_countdown", this.capsuleCountdownTicks);
		nbt.putBoolean("has_layer_one_drop", this.hasLayerOneDrop);
		nbt.putInt("layer_one_x", this.layerOneX);
		nbt.putInt("layer_one_y", this.layerOneY);
		nbt.putInt("layer_one_z", this.layerOneZ);

		NbtList players = new NbtList();
		for (String id : this.spawnedPlayers) {
			players.add(NbtString.of(id));
		}
		nbt.put("spawned_players", players);

		NbtCompound triggersTag = new NbtCompound();
		for (Map.Entry<String, BlockPos> entry : this.triggerPositions.entrySet()) {
			BlockPos p = entry.getValue();
			triggersTag.putIntArray(entry.getKey(), new int[]{p.getX(), p.getY(), p.getZ()});
		}
		nbt.put("trigger_positions", triggersTag);

		NbtCompound playerTriggersTag = new NbtCompound();
		for (Map.Entry<String, Set<String>> entry : this.playerTriggered.entrySet()) {
			NbtList list = new NbtList();
			for (String trig : entry.getValue()) {
				list.add(NbtString.of(trig));
			}
			playerTriggersTag.put(entry.getKey(), list);
		}
		nbt.put("player_triggered", playerTriggersTag);

		NbtCompound bandageTag = new NbtCompound();
		for (Map.Entry<String, Integer> entry : this.bandageTutorialTimers.entrySet()) {
			bandageTag.putInt(entry.getKey(), entry.getValue());
		}
		nbt.put("bandage_timers", bandageTag);
		return nbt;
	}

	public static LabSpawnState fromNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
		LabSpawnState state = new LabSpawnState();
		state.generated = nbt.getBoolean("generated");
		state.customTemplateUsed = nbt.getBoolean("custom_template_used");
		state.spawnX = nbt.getInt("spawn_x");
		state.spawnY = nbt.contains("spawn_y") ? nbt.getInt("spawn_y") : 65;
		state.spawnZ = nbt.getInt("spawn_z");
		state.capsuleCountdownTicks = nbt.contains("capsule_countdown") ? nbt.getInt("capsule_countdown") : -1;
		state.hasLayerOneDrop = nbt.getBoolean("has_layer_one_drop");
		state.layerOneX = nbt.getInt("layer_one_x");
		state.layerOneY = nbt.contains("layer_one_y") ? nbt.getInt("layer_one_y") : 44;
		state.layerOneZ = nbt.getInt("layer_one_z");

		NbtList players = nbt.getList("spawned_players", NbtElement.STRING_TYPE);
		for (int i = 0; i < players.size(); i++) {
			state.spawnedPlayers.add(players.getString(i));
		}

		if (nbt.contains("trigger_positions", NbtElement.COMPOUND_TYPE)) {
			NbtCompound triggersTag = nbt.getCompound("trigger_positions");
			for (String key : triggersTag.getKeys()) {
				int[] coords = triggersTag.getIntArray(key);
				if (coords.length == 3) {
					state.triggerPositions.put(key, new BlockPos(coords[0], coords[1], coords[2]));
				}
			}
		}

		if (nbt.contains("player_triggered", NbtElement.COMPOUND_TYPE)) {
			NbtCompound ptTag = nbt.getCompound("player_triggered");
			for (String uuidKey : ptTag.getKeys()) {
				NbtList list = ptTag.getList(uuidKey, NbtElement.STRING_TYPE);
				Set<String> set = new HashSet<>();
				for (int i = 0; i < list.size(); i++) {
					set.add(list.getString(i));
				}
				state.playerTriggered.put(uuidKey, set);
			}
		}

		if (nbt.contains("bandage_timers", NbtElement.COMPOUND_TYPE)) {
			NbtCompound bTag = nbt.getCompound("bandage_timers");
			for (String uuidKey : bTag.getKeys()) {
				state.bandageTutorialTimers.put(uuidKey, bTag.getInt(uuidKey));
			}
		}
		return state;
	}

	public static LabSpawnState get(ServerWorld world) {
		return world.getPersistentStateManager().getOrCreate(TYPE, STATE_KEY);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/world/LayerZeroLabBuilder.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.world;

import com.minecu.MineCuMod;
import com.minecu.health.BodyHealthManager;
import com.minecu.health.BodyPart;
import com.minecu.item.CrudeBandageItem;
import com.minecu.registry.ModBlocks;
import com.minecu.registry.ModItems;
import com.minecu.survival.ThirstManager;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.entity.StructureBlockBlockEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.structure.StructurePlacementData;
import net.minecraft.structure.StructureTemplate;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.math.Vec3i;
import net.minecraft.world.World;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

public class LayerZeroLabBuilder {
	public static final Identifier LAYER_ZERO_ID = Identifier.of(MineCuMod.MOD_ID, "layer_zero");
	public static final RegistryKey<World> LAYER_ZERO_KEY = RegistryKey.of(RegistryKeys.WORLD, LAYER_ZERO_ID);

	public static final Identifier LAYER_ONE_ID = Identifier.of(MineCuMod.MOD_ID, "layer_one");
	public static final RegistryKey<World> LAYER_ONE_KEY = RegistryKey.of(RegistryKeys.WORLD, LAYER_ONE_ID);

	public static final Identifier LAB_TEMPLATE_ID = Identifier.of(MineCuMod.MOD_ID, "layer_zero_lab");
	public static final BlockPos ORIGIN = new BlockPos(0, 64, 0);

	public static BlockPos ensureGenerated(ServerWorld layerZeroWorld) {
		LabSpawnState state = LabSpawnState.get(layerZeroWorld);
		if (state.isGenerated()) {
			return state.getSpawnPos();
		}

		Optional<StructureTemplate> optionalTemplate = layerZeroWorld
			.getStructureTemplateManager()
			.getTemplate(LAB_TEMPLATE_ID);

		if (optionalTemplate.isPresent()) {
			StructureTemplate template = optionalTemplate.get();
			Vec3i size = template.getSize();
			preloadChunks(layerZeroWorld, ORIGIN, size);

			template.place(
				layerZeroWorld,
				ORIGIN,
				ORIGIN,
				new StructurePlacementData(),
				layerZeroWorld.getRandom(),
				Block.NOTIFY_LISTENERS
			);

			BlockPos spawnPos = extractMarkersAndFindSpawn(layerZeroWorld, ORIGIN, size, state);
			state.markGenerated(spawnPos, true);
			MineCuMod.LOGGER.info("Placed unique custom structure {} at {} (spawn={})", LAB_TEMPLATE_ID, ORIGIN, spawnPos);
			return spawnPos;
		}

		// Якщо гравець ще не додав власний layer_zero_lab.nbt — ставимо акуратну 5x5 платформу в порожнечі
		layerZeroWorld.getChunk(0, 0);
		BlockPos.Mutable pos = new BlockPos.Mutable();
		for (int x = -2; x <= 2; x++) {
			for (int z = -2; z <= 2; z++) {
				boolean border = Math.abs(x) == 2 || Math.abs(z) == 2;
				layerZeroWorld.setBlockState(
					pos.set(x, ORIGIN.getY(), z),
					(border ? ModBlocks.LAB_HAZARD_TRIM : ModBlocks.LAB_TILE).getDefaultState(),
					Block.NOTIFY_LISTENERS
				);
			}
		}

		BlockPos fallbackSpawn = ORIGIN.up();
		state.markGenerated(fallbackSpawn, false);
		MineCuMod.LOGGER.warn("Custom structure {} not found; placed fallback platform at {}", LAB_TEMPLATE_ID, ORIGIN);
		return fallbackSpawn;
	}

	private static void preloadChunks(ServerWorld world, BlockPos origin, Vec3i size) {
		int minCx = Math.floorDiv(origin.getX(), 16);
		int maxCx = Math.floorDiv(origin.getX() + Math.max(1, size.getX()), 16);
		int minCz = Math.floorDiv(origin.getZ(), 16);
		int maxCz = Math.floorDiv(origin.getZ() + Math.max(1, size.getZ()), 16);
		for (int cx = minCx; cx <= maxCx; cx++) {
			for (int cz = minCz; cz <= maxCz; cz++) {
				world.getChunk(cx, cz);
			}
		}
	}

	private static BlockPos extractMarkersAndFindSpawn(ServerWorld world, BlockPos origin, Vec3i size, LabSpawnState state) {
		int sx = Math.max(1, size.getX());
		int sy = Math.max(1, size.getY());
		int sz = Math.max(1, size.getZ());
		BlockPos.Mutable check = new BlockPos.Mutable();

		BlockPos spawnMarker = null;
		BlockPos firstAnyStructure = null;

		for (int x = 0; x < sx; x++) {
			for (int y = 0; y < sy; y++) {
				for (int z = 0; z < sz; z++) {
					check.set(origin.getX() + x, origin.getY() + y, origin.getZ() + z);
					if (world.getBlockState(check).isOf(Blocks.STRUCTURE_BLOCK)) {
						BlockPos immutable = check.toImmutable();
						if (firstAnyStructure == null) {
							firstAnyStructure = immutable;
						}
						if (world.getBlockEntity(check) instanceof StructureBlockBlockEntity sb) {
							String rawMeta = sb.getMetadata();
							String tag = rawMeta == null ? "" : rawMeta.trim().toLowerCase(Locale.ROOT);
							if ("spawn".equals(tag)) {
								spawnMarker = immutable;
							} else if (!tag.isEmpty()) {
								state.setTriggerPos(tag, immutable);
								MineCuMod.LOGGER.info("Registered lab trigger '{}' at {}", tag, immutable);
							}
						}
						world.setBlockState(check, Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
					}
				}
			}
		}

		if (spawnMarker != null) {
			return spawnMarker;
		}
		if (firstAnyStructure != null) {
			return firstAnyStructure;
		}

		// Фолбек: шукаємо безпечне вільне місце над підлогою ближче до центру структури
		int centerX = sx / 2;
		int centerZ = sz / 2;
		BlockPos best = null;
		double bestDist = Double.MAX_VALUE;

		for (int x = 0; x < sx; x++) {
			for (int z = 0; z < sz; z++) {
				for (int y = 0; y < sy - 2; y++) {
					BlockPos floorPos = origin.add(x, y, z);
					BlockState floor = world.getBlockState(floorPos);
					if (!floor.isAir() && floor.isSolidBlock(world, floorPos)) {
						BlockPos feet = floorPos.up();
						BlockPos head = feet.up();
						if (world.getBlockState(feet).isAir() && world.getBlockState(head).isAir()) {
							double dist = Math.hypot(x - centerX, z - centerZ);
							if (dist < bestDist) {
								bestDist = dist;
								best = feet;
							}
						}
					}
				}
			}
		}

		return best != null ? best : origin.add(centerX, 1, centerZ);
	}

	public static void tickLabTriggers(MinecraftServer server) {
		ServerWorld layerZero = server.getWorld(LAYER_ZERO_KEY);
		if (layerZero == null) {
			return;
		}
		LabSpawnState state = LabSpawnState.get(layerZero);
		if (!state.isGenerated()) {
			return;
		}

		List<ServerPlayerEntity> labPlayers = new ArrayList<>();
		for (ServerPlayerEntity p : server.getPlayerManager().getPlayerList()) {
			if (!p.isSpectator() && p.isAlive() && p.getWorld() == layerZero) {
				labPlayers.add(p);
			}
		}

		BlockPos dialog1Pos = state.getTriggerPos("dialog1");
		BlockPos dialog2Pos = state.getTriggerPos("dialog2");
		BlockPos dialog3Pos = state.getTriggerPos("dialog3");
		BlockPos heal1Pos = state.getTriggerPos("heal1");
		BlockPos clearIn1Pos = state.getTriggerPos("clearin1");
		BlockPos dialog4Pos = state.getTriggerPos("dialog4");
		BlockPos start1Pos = state.getTriggerPos("start1");

		// 1. Зони 3x3 і логіка навчання на Шар 0
		for (ServerPlayerEntity player : labPlayers) {
			UUID uuid = player.getUuid();

			if (dialog1Pos != null && !state.hasPlayerTriggered(uuid, "dialog1") && isInTriggerZone(player, dialog1Pos)) {
				state.markPlayerTriggered(uuid, "dialog1");
				player.sendMessage(
					Text.literal("§e[Лабораторія] §fПройдіть далі по коридору і зайдіть в кімнату, де вас навчать як бинтуватись."),
					false
				);
			}

			if (dialog2Pos != null && !state.hasPlayerTriggered(uuid, "dialog2") && isInTriggerZone(player, dialog2Pos)) {
				state.markPlayerTriggered(uuid, "dialog2");
				state.setBandageTutorialTimer(uuid, -1);
				player.sendMessage(
					Text.literal("§e[Лабораторія] §fВізьміть бинт зі скрині та перебинтуйте свою ліву руку."),
					false
				);
			}

			if (heal1Pos != null && !state.hasPlayerTriggered(uuid, "heal1") && isInTriggerZone(player, heal1Pos)) {
				state.markPlayerTriggered(uuid, "heal1");
				BodyHealthManager.healAll(player);
				player.getWorld().playSound(null, player.getBlockPos(), SoundEvents.ENTITY_EXPERIENCE_ORB_PICKUP, SoundCategory.PLAYERS, 0.5F, 1.35F);
				player.sendMessage(Text.literal("§a[Лабораторія] §fУсі кінцівки вилікувано."), true);
			}

			if (dialog3Pos != null && !state.hasPlayerTriggered(uuid, "dialog3") && isInTriggerZone(player, dialog3Pos)) {
				state.markPlayerTriggered(uuid, "dialog3");
				// З кімнати можна вийти навіть під час навчання — скасовуємо очікування бинта/кровотечі
				state.clearBandageTutorial(uuid);
				player.sendMessage(
					Text.literal("§e[Лабораторія] §fПройдіть далі до спускової капсули."),
					false
				);
			}

			if (clearIn1Pos != null && !state.hasPlayerTriggered(uuid, "clearin1") && isInTriggerZone(player, clearIn1Pos)) {
				state.markPlayerTriggered(uuid, "clearin1");
				player.getInventory().clear();
				player.currentScreenHandler.setCursorStack(ItemStack.EMPTY);
				player.currentScreenHandler.sendContentUpdates();
				player.playerScreenHandler.syncState();
				player.sendMessage(Text.literal("§7[Лабораторія] Інвентар очищено перед спуском."), true);
			}

			if (dialog4Pos != null && !state.hasPlayerTriggered(uuid, "dialog4") && isInTriggerZone(player, dialog4Pos)) {
				state.markPlayerTriggered(uuid, "dialog4");
				player.sendMessage(
					Text.literal("§e[Лабораторія] §fЗайдіть в капсулу."),
					false
				);
			}

			if (start1Pos != null && isInTriggerZone(player, start1Pos) && state.getCapsuleCountdownTicks() < 0) {
				state.setCapsuleCountdownTicks(100); // 5 секунд (100 тіків)
				layerZero.playSound(null, start1Pos, SoundEvents.BLOCK_PISTON_EXTEND, SoundCategory.BLOCKS, 0.8F, 0.85F);
				for (ServerPlayerEntity p : labPlayers) {
					if (p.squaredDistanceTo(start1Pos.getX() + 0.5, start1Pos.getY() + 0.5, start1Pos.getZ() + 0.5) <= 64.0) {
						p.sendMessage(
							Text.literal("§b[Капсула] §fЗапуск спуску на Шар 1 через §e5 секунд§f! Залишайтесь усередині."),
							false
						);
					}
				}
			}

			// Перевірка наявності бинта після dialog2 (+3 секунди -> кровотеча 5 рівня на 90с на ліву руку)
			Integer bandageTimer = state.getBandageTutorialTimer(uuid);
			if (bandageTimer != null) {
				if (bandageTimer < 0) {
					if (hasAnyBandageInInventory(player)) {
						state.setBandageTutorialTimer(uuid, 0);
					}
				} else {
					int next = bandageTimer + 1;
					if (next >= 60) {
						state.clearBandageTutorial(uuid);
						BodyHealthManager.applyBleed(player, BodyPart.LEFT_ARM, 5, 90 * 20);
						player.sendMessage(
							Text.literal("§c[Навчання] §fУ вас кровотеча §e5 рівня (90с)§f на §eлівій руці§f!"),
							false
						);
						player.sendMessage(
							Text.literal("§e[Підказка] §fВізьміть бинт у руку → §bПКМ§f → оберіть §bЛіву руку§f → затисніть §bЛКМ§f і крутіть по колу."),
							false
						);
					} else {
						state.setBandageTutorialTimer(uuid, next);
					}
				}
			}
		}

		// 2. Таймер запуску спускової капсули (start1)
		int countdown = state.getCapsuleCountdownTicks();
		if (countdown >= 0) {
			ServerWorld layerOne = server.getWorld(LAYER_ONE_KEY);
			countdown--;
			if (countdown > 0) {
				state.setCapsuleCountdownTicks(countdown);

				// Завчасно знаходимо точку висадки та підвантажуємо 3x3 чанки на Шарі 1, щоб телепорт при 0 був миттєвим
				if (layerOne != null) {
					if (countdown == 98) {
						getOrComputeLayerOneDropPos(state, layerOne);
					} else if (countdown % 10 == 0 && countdown >= 10 && countdown <= 90) {
						BlockPos preDrop = getOrComputeLayerOneDropPos(state, layerOne);
						int slot = (90 - countdown) / 10; // 0..8
						int cx = Math.floorDiv(preDrop.getX(), 16) + ((slot % 3) - 1);
						int cz = Math.floorDiv(preDrop.getZ(), 16) + ((slot / 3) - 1);
						layerOne.getChunk(cx, cz);
					}
				}

				if (start1Pos != null && countdown % 20 == 0) {
					int sec = countdown / 20;
					layerZero.playSound(null, start1Pos, SoundEvents.BLOCK_LEVER_CLICK, SoundCategory.BLOCKS, 0.7F, 1.15F + (5 - sec) * 0.1F);
					for (ServerPlayerEntity p : labPlayers) {
						if (isInsideCapsule(p, start1Pos)
							|| p.squaredDistanceTo(start1Pos.getX() + 0.5, start1Pos.getY() + 0.5, start1Pos.getZ() + 0.5) <= 49.0) {
							p.sendMessage(Text.literal("§b[Капсула] §fСпуск через §e" + sec + "с..."), true);
						}
					}
				}
				return;
			}

			// Таймер дійшов до 0: відправляємо всіх, хто в капсулі, на Шар 1 миттєво
			state.setCapsuleCountdownTicks(-1);
			if (start1Pos == null || layerOne == null) {
				return;
			}

			List<ServerPlayerEntity> capsulePlayers = new ArrayList<>();
			for (ServerPlayerEntity p : labPlayers) {
				if (isInsideCapsule(p, start1Pos)) {
					capsulePlayers.add(p);
				}
			}
			if (capsulePlayers.isEmpty()) {
				return;
			}

			BlockPos dropPos = getOrComputeLayerOneDropPos(state, layerOne);
			for (ServerPlayerEntity p : capsulePlayers) {
				// На всякий випадок ще раз повністю лікуємо перед висадкою
				BodyHealthManager.healAll(p);

				// Стартовий набір: ліхтарик, 2 шкіряні бинти, пакет
				giveOrDrop(p, new ItemStack(ModItems.FLASHLIGHT));
				giveOrDrop(p, new ItemStack(ModItems.LEATHER_BANDAGE));
				giveOrDrop(p, new ItemStack(ModItems.LEATHER_BANDAGE));
				giveOrDrop(p, new ItemStack(ModItems.PLASTIC_BAG));
				p.currentScreenHandler.sendContentUpdates();
				p.playerScreenHandler.syncState();

				p.setSpawnPoint(LAYER_ONE_KEY, dropPos, 0.0F, true, false);
				p.setVelocity(Vec3d.ZERO);
				p.fallDistance = 0.0F;
				p.teleport(layerOne, dropPos.getX() + 0.5, dropPos.getY(), dropPos.getZ() + 0.5, p.getYaw(), 0.0F);

				ThirstManager.sync(p);
				BodyHealthManager.sync(p);

				layerOne.playSound(null, dropPos, SoundEvents.BLOCK_PISTON_EXTEND, SoundCategory.PLAYERS, 0.85F, 0.75F);
				layerOne.playSound(null, dropPos, SoundEvents.ENTITY_PLAYER_LEVELUP, SoundCategory.PLAYERS, 0.65F, 1.1F);
				p.sendMessage(
					Text.literal("§a[Шар 1] §fВи прибули на Перший шар! Видано: ліхтарик, 2 шкіряні бинти та пакет."),
					false
				);
			}
		}
	}

	public static BlockPos getOrComputeLayerOneDropPos(LabSpawnState state, ServerWorld layerOne) {
		BlockPos cached = state.getLayerOneDropPos();
		if (cached != null) {
			return cached;
		}
		BlockPos computed = findSafeLayerOnePos(layerOne);
		state.setLayerOneDropPos(computed);
		return computed;
	}

	private static boolean isInTriggerZone(ServerPlayerEntity player, BlockPos pos) {
		double dx = Math.abs(player.getX() - (pos.getX() + 0.5));
		double dz = Math.abs(player.getZ() - (pos.getZ() + 0.5));
		return dx <= 1.52 && dz <= 1.52 && player.getY() >= pos.getY() - 1.5 && player.getY() <= pos.getY() + 2.5;
	}

	private static boolean isInsideCapsule(ServerPlayerEntity player, BlockPos startPos) {
		double dx = Math.abs(player.getX() - (startPos.getX() + 0.5));
		double dz = Math.abs(player.getZ() - (startPos.getZ() + 0.5));
		return dx <= 2.35 && dz <= 2.35 && player.getY() >= startPos.getY() - 1.5 && player.getY() <= startPos.getY() + 3.0;
	}

	private static boolean hasAnyBandageInInventory(ServerPlayerEntity player) {
		PlayerInventory inv = player.getInventory();
		for (int i = 0; i < inv.main.size(); i++) {
			if (inv.main.get(i).getItem() instanceof CrudeBandageItem) {
				return true;
			}
		}
		for (int i = 0; i < inv.offHand.size(); i++) {
			if (inv.offHand.get(i).getItem() instanceof CrudeBandageItem) {
				return true;
			}
		}
		return player.currentScreenHandler.getCursorStack().getItem() instanceof CrudeBandageItem;
	}

	private static void giveOrDrop(ServerPlayerEntity player, ItemStack stack) {
		if (!player.getInventory().insertStack(stack)) {
			player.dropItem(stack, false);
		}
	}

	private static boolean isSafeStandPos(ServerWorld layerOne, BlockPos feet) {
		BlockPos head = feet.up();
		BlockPos floor = feet.down();
		BlockState floorState = layerOne.getBlockState(floor);
		BlockState feetState = layerOne.getBlockState(feet);
		BlockState headState = layerOne.getBlockState(head);
		return !floorState.isAir()
			&& floorState.getFluidState().isEmpty()
			&& floorState.isSideSolidFullSquare(layerOne, floor, Direction.UP)
			&& !floorState.isOf(ModBlocks.RUST_GRATE_TRAP)
			&& !floorState.isOf(ModBlocks.JUMP_PAD)
			&& !floorState.isOf(ModBlocks.BEAR_TRAP)
			&& !floorState.isOf(ModBlocks.CAVERN_STALAGMITE)
			&& !floorState.isOf(ModBlocks.SCAVENGE_CRATE)
			&& feetState.isAir()
			&& feetState.getFluidState().isEmpty()
			&& headState.isAir()
			&& headState.getFluidState().isEmpty();
	}

	private static BlockPos finalizeSafePos(ServerWorld layerOne, BlockPos feet) {
		// Гарантуємо, що безпосередньо поруч із точкою прибуття капсули немає пасток
		for (int dx = -2; dx <= 2; dx++) {
			for (int dz = -2; dz <= 2; dz++) {
				for (int dy = -1; dy <= 1; dy++) {
					BlockPos check = feet.add(dx, dy, dz);
					BlockState st = layerOne.getBlockState(check);
					if (st.isOf(ModBlocks.BEAR_TRAP) || st.isOf(ModBlocks.CAVERN_STALAGMITE)) {
						layerOne.setBlockState(check, Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
					} else if (st.isOf(ModBlocks.RUST_GRATE_TRAP)) {
						layerOne.setBlockState(check, ModBlocks.CAVERN_SLATE.getDefaultState(), Block.NOTIFY_LISTENERS);
					}
				}
			}
		}
		return feet;
	}

	private static int measureOpennessScore(ServerWorld layerOne, BlockPos feet) {
		if (!isSafeStandPos(layerOne, feet)) {
			return -1;
		}
		// Перевіряємо надійний майданчик під ногами (хоча б 3 із 4 сусідніх блоків мають тверду опору)
		int solidEdges = 0;
		for (int[] dir : new int[][]{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) {
			BlockPos sideFloor = feet.add(dir[0], -1, dir[1]);
			BlockPos sideLower = feet.add(dir[0], -2, dir[1]);
			if (layerOne.getBlockState(sideFloor).isSideSolidFullSquare(layerOne, sideFloor, Direction.UP)
				|| layerOne.getBlockState(sideLower).isSideSolidFullSquare(layerOne, sideLower, Direction.UP)) {
				solidEdges++;
			}
		}
		if (solidEdges < 3) {
			return -1;
		}

		// Мінімальна висота стелі — від 4 блоків над головою
		int ceiling = 0;
		for (int dy = 2; dy <= 18; dy++) {
			BlockState st = layerOne.getBlockState(feet.up(dy));
			if (!st.isAir() || !st.getFluidState().isEmpty()) {
				break;
			}
			ceiling++;
		}
		if (ceiling < 4) {
			return -1;
		}

		// Перевіряємо відкритість 7x7 навколо гравця
		int innerAir = 0;
		for (int dx : new int[]{-3, 0, 3}) {
			for (int dz : new int[]{-3, 0, 3}) {
				if (dx == 0 && dz == 0) {
					continue;
				}
				for (int dy : new int[]{1, 2, 4}) {
					BlockState st = layerOne.getBlockState(feet.add(dx, dy, dz));
					if (st.isAir() && st.getFluidState().isEmpty()) {
						innerAir++;
					}
				}
			}
		}
		if (innerAir < 10) {
			return -1;
		}

		// Додаткові бали за широкий огляд на відстані 6 блоків
		int outerAir = 0;
		for (int dx : new int[]{-6, 0, 6}) {
			for (int dz : new int[]{-6, 0, 6}) {
				if (dx == 0 && dz == 0) {
					continue;
				}
				for (int dy : new int[]{1, 3}) {
					BlockState st = layerOne.getBlockState(feet.add(dx, dy, dz));
					if (st.isAir() && st.getFluidState().isEmpty()) {
						outerAir++;
					}
				}
			}
		}

		return ceiling * 2 + innerAir + outerAir;
	}

	public static BlockPos findSafeLayerOnePos(ServerWorld layerOne) {
		BlockPos bestPos = null;
		int bestScore = -1;

		// 1. Шукаємо зручну й безпечну залу у верхній частині Шару 1 (Y=272 вниз до Y=120)
		for (int radius = 0; radius <= 56; radius += 4) {
			for (int x = -radius; x <= radius; x += 4) {
				for (int z = -radius; z <= radius; z += 4) {
					if (radius > 0 && Math.abs(x) < radius && Math.abs(z) < radius) {
						continue;
					}
					layerOne.getChunk(Math.floorDiv(x, 16), Math.floorDiv(z, 16));
					for (int y = 272; y >= 120; y -= 2) {
						BlockPos feet = new BlockPos(x, y, z);
						int score = measureOpennessScore(layerOne, feet);
						if (score > bestScore) {
							bestScore = score;
							bestPos = feet;
							if (score >= 48) {
								return finalizeSafePos(layerOne, bestPos);
							}
						}
					}
				}
			}
		}

		if (bestPos != null) {
			return finalizeSafePos(layerOne, bestPos);
		}

		// 2. Запасний пошук на будь-якій безпечній висоті без прискіпливого радіусу
		for (int x = -24; x <= 24; x += 4) {
			for (int z = -24; z <= 24; z += 4) {
				layerOne.getChunk(Math.floorDiv(x, 16), Math.floorDiv(z, 16));
				for (int y = 276; y >= 64; y--) {
					BlockPos feet = new BlockPos(x, y, z);
					if (isSafeStandPos(layerOne, feet)) {
						return finalizeSafePos(layerOne, feet);
					}
				}
			}
		}

		// 3. Фолбек: відкритий зал 7x5x7 на (0, 240, 0)
		BlockPos center = new BlockPos(0, 240, 0);
		for (int dx = -3; dx <= 3; dx++) {
			for (int dz = -3; dz <= 3; dz++) {
				layerOne.setBlockState(center.add(dx, -1, dz), ModBlocks.BUNKER_CONCRETE.getDefaultState(), Block.NOTIFY_LISTENERS);
				for (int dy = 0; dy <= 4; dy++) {
					layerOne.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
			}
		}
		return center;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/world/LayerOneWorldManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.world;

import com.minecu.world.feature.LayerOneFeatures;
import net.minecraft.block.Blocks;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.math.BlockPos;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class LayerOneWorldManager {
	private static final Map<UUID, Long> LAST_ACTIONBAR_TICK = new ConcurrentHashMap<>();
	private static final Map<UUID, Long> LAST_CHAT_TICK = new ConcurrentHashMap<>();
	private static final Map<UUID, Long> LAST_ON_PAD_TICK = new ConcurrentHashMap<>();
	private static long serverTickCounter = 0L;

	public static void tickServer(MinecraftServer server) {
		serverTickCounter++;
		if (serverTickCounter % 5L != 0L) {
			return;
		}

		ServerWorld layerOne = server.getWorld(LayerZeroLabBuilder.LAYER_ONE_KEY);
		if (layerOne == null) {
			return;
		}

		long now = layerOne.getTime();
		for (ServerPlayerEntity player : server.getPlayerManager().getPlayerList()) {
			if (player.isSpectator() || !player.isAlive() || player.getWorld() != layerOne) {
				continue;
			}
			if (!isOnBedrockTransitionPlatform(layerOne, player)) {
				continue;
			}

			UUID uuid = player.getUuid();
			Long prevSeen = LAST_ON_PAD_TICK.get(uuid);
			boolean freshEntry = prevSeen == null || (now - prevSeen) > 40L;
			LAST_ON_PAD_TICK.put(uuid, now);

			Long lastBar = LAST_ACTIONBAR_TICK.get(uuid);
			if (freshEntry || lastBar == null || (now - lastBar) >= 50L) {
				LAST_ACTIONBAR_TICK.put(uuid, now);
				player.sendMessage(
					Text.literal("§8[Шар 1 → Шар 2] §7Бедрокова платформа переходу · §cШлюз поки що запечатано"),
					true
				);
			}

			Long lastChat = LAST_CHAT_TICK.get(uuid);
			if (freshEntry || lastChat == null || (now - lastChat) >= 320L) {
				LAST_CHAT_TICK.put(uuid, now);
				layerOne.playSound(null, player.getBlockPos(), SoundEvents.BLOCK_RESPAWN_ANCHOR_CHARGE, SoundCategory.BLOCKS, 0.7F, 0.55F);
				layerOne.spawnParticles(
					ParticleTypes.REVERSE_PORTAL,
					player.getX(),
					player.getY() + 0.35,
					player.getZ(),
					14,
					0.45,
					0.25,
					0.45,
					0.04
				);
				player.sendMessage(
					Text.literal("§8[Шар 1 → Шар 2] §7Ви спустилися на бедрокову платформу. Перехід на §eДругий шар §7поки що неактивний (буде доданий пізніше)."),
					false
				);
			}
		}
	}

	private static boolean isOnBedrockTransitionPlatform(ServerWorld world, ServerPlayerEntity player) {
		if (player.getY() < -63.0 || player.getY() > -56.5) {
			return false;
		}
		BlockPos feet = player.getBlockPos();
		BlockPos below = BlockPos.ofFloored(player.getX(), player.getY() - 0.15, player.getZ());
		if (!world.getBlockState(below).isOf(Blocks.BEDROCK)) {
			// Перевіряємо також трохи нижче на випадок напівкроку
			BlockPos oneLower = feet.down();
			if (!world.getBlockState(oneLower).isOf(Blocks.BEDROCK)) {
				return false;
			}
			below = oneLower;
		}

		// Платформа має суцільний бедроковий майданчик під ногами та відкрите повітря зверху
		if (!world.getBlockState(below.up()).isAir() || !world.getBlockState(below.up(2)).isAir()) {
			return false;
		}
		int bedrockNeighbors = 0;
		for (int dx = -1; dx <= 1; dx++) {
			for (int dz = -1; dz <= 1; dz++) {
				if (dx == 0 && dz == 0) {
					continue;
				}
				if (world.getBlockState(below.add(dx, 0, dz)).isOf(Blocks.BEDROCK)) {
					bedrockNeighbors++;
				}
			}
		}
		return bedrockNeighbors >= 6;
	}

	public static BlockPos ensureNearestBedrockPlatform(ServerWorld layerOne, BlockPos nearPos) {
		int gridCx = Math.round(Math.floorDiv(nearPos.getX(), 16) / 5.0F) * 5;
		int gridCz = Math.round(Math.floorDiv(nearPos.getZ(), 16) / 5.0F) * 5;
		layerOne.getChunk(gridCx, gridCz);
		int px = gridCx * 16 + 8;
		int pz = gridCz * 16 + 8;
		if (!layerOne.getBlockState(new BlockPos(px, -61, pz)).isOf(Blocks.BEDROCK)
			|| !layerOne.getBlockState(new BlockPos(px, -60, pz)).isAir()) {
			LayerOneFeatures.placeBedrockPlatform(layerOne, layerOne.getRandom(), px, pz);
		}
		return new BlockPos(px, -60, pz);
	}

	public static void onDisconnect(UUID uuid) {
		LAST_ACTIONBAR_TICK.remove(uuid);
		LAST_CHAT_TICK.remove(uuid);
		LAST_ON_PAD_TICK.remove(uuid);
	}

	public static void clearCaches() {
		LAST_ACTIONBAR_TICK.clear();
		LAST_CHAT_TICK.clear();
		LAST_ON_PAD_TICK.clear();
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/world/feature/LayerOneFeatures.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.world.feature;

import com.minecu.block.BearTrapBlock;
import com.minecu.block.ContainmentBarricadeBlock;
import com.minecu.block.GeotreeBlock;
import com.minecu.block.LabEmergencyLightBlock;
import com.minecu.block.RustGrateTrapBlock;
import com.minecu.block.ScavengeCrateBlock;
import com.minecu.registry.ModBlocks;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.PillarBlock;
import net.minecraft.block.TrapdoorBlock;
import net.minecraft.block.enums.BlockHalf;
import net.minecraft.block.enums.DoubleBlockHalf;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.random.Random;
import net.minecraft.world.StructureWorldAccess;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.gen.feature.DefaultFeatureConfig;
import net.minecraft.world.gen.feature.Feature;
import net.minecraft.world.gen.feature.util.FeatureContext;

import java.util.ArrayList;
import java.util.List;

public class LayerOneFeatures {
	private static final Direction[] HORIZONTALS = new Direction[]{
		Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST
	};

	private static boolean isBaseStoneFloor(BlockState state) {
		return state.isOf(ModBlocks.CAVERN_SLATE)
			|| state.isOf(ModBlocks.CRACKED_CAVERN_SLATE)
			|| state.isOf(ModBlocks.OVERGROWN_SLATE)
			|| state.isOf(ModBlocks.BUNKER_CONCRETE)
			|| state.isOf(ModBlocks.MOSSY_BUNKER_CONCRETE)
			|| state.isOf(ModBlocks.MOSSY_SLATE_BRICKS)
			|| state.isOf(Blocks.DIRT)
			|| state.isOf(Blocks.COARSE_DIRT)
			|| state.isOf(Blocks.CLAY)
			|| state.isOf(Blocks.GRAVEL)
			|| state.isOf(Blocks.TUFF);
	}

	private static boolean isHazardOrProtected(BlockState state) {
		return state.isOf(Blocks.BEDROCK)
			|| state.isOf(ModBlocks.BEAR_TRAP)
			|| state.isOf(ModBlocks.JUMP_PAD)
			|| state.isOf(ModBlocks.RUST_GRATE_TRAP)
			|| state.isOf(ModBlocks.CAVERN_STALAGMITE)
			|| state.isOf(ModBlocks.SCAVENGE_CRATE)
			|| state.isOf(ModBlocks.GEOTREE);
	}

	private static List<BlockPos> findCaveFloors(StructureWorldAccess world, int x, int z, int minY, int maxY, int requiredAirHeight) {
		List<BlockPos> floors = new ArrayList<>();
		BlockPos.Mutable m = new BlockPos.Mutable();
		for (int y = minY; y <= maxY; y++) {
			m.set(x, y - 1, z);
			BlockState below = world.getBlockState(m);
			if (!isBaseStoneFloor(below) || !below.isSideSolidFullSquare(world, m, Direction.UP)) {
				continue;
			}
			boolean ok = true;
			for (int dy = 0; dy < requiredAirHeight; dy++) {
				m.set(x, y + dy, z);
				BlockState air = world.getBlockState(m);
				if (!air.isAir() || !air.getFluidState().isEmpty()) {
					ok = false;
					break;
				}
			}
			if (ok) {
				floors.add(new BlockPos(x, y, z));
			}
		}
		return floors;
	}

	private static List<BlockPos> findCaveCeilings(StructureWorldAccess world, int x, int z, int minY, int maxY, int requiredAirBelow) {
		List<BlockPos> ceilings = new ArrayList<>();
		BlockPos.Mutable m = new BlockPos.Mutable();
		for (int y = minY; y <= maxY; y++) {
			m.set(x, y + 1, z);
			BlockState above = world.getBlockState(m);
			if (!isBaseStoneFloor(above) || !above.isSideSolidFullSquare(world, m, Direction.DOWN)) {
				continue;
			}
			boolean ok = true;
			for (int dy = 0; dy < requiredAirBelow; dy++) {
				m.set(x, y - dy, z);
				BlockState air = world.getBlockState(m);
				if (!air.isAir() || !air.getFluidState().isEmpty()) {
					ok = false;
					break;
				}
			}
			if (ok) {
				ceilings.add(new BlockPos(x, y, z));
			}
		}
		return ceilings;
	}

	private static BlockPos pickRandom(List<BlockPos> list, Random random) {
		if (list.isEmpty()) {
			return null;
		}
		return list.get(random.nextInt(list.size()));
	}

	// 1. Гео-дерево (обов'язково обидві половини LOWER + UPPER з FRUITS=true)
	public static class GeotreeFeature extends Feature<DefaultFeatureConfig> {
		public GeotreeFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos pos = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -42, 294, 3), random);
			if (pos == null) {
				return false;
			}
			// Не ставимо дерево впритул до інших дерев або пасток
			for (int dx = -2; dx <= 2; dx++) {
				for (int dz = -2; dz <= 2; dz++) {
					BlockState near = world.getBlockState(pos.add(dx, 0, dz));
					if (near.isOf(ModBlocks.GEOTREE) || isHazardOrProtected(near)) {
						return false;
					}
				}
			}

			world.setBlockState(pos.down(), ModBlocks.OVERGROWN_SLATE.getDefaultState(), Block.NOTIFY_LISTENERS);
			world.setBlockState(
				pos,
				ModBlocks.GEOTREE.getDefaultState().with(GeotreeBlock.HALF, DoubleBlockHalf.LOWER).with(GeotreeBlock.FRUITS, true),
				Block.NOTIFY_LISTENERS
			);
			world.setBlockState(
				pos.up(),
				ModBlocks.GEOTREE.getDefaultState().with(GeotreeBlock.HALF, DoubleBlockHalf.UPPER).with(GeotreeBlock.FRUITS, true),
				Block.NOTIFY_LISTENERS
			);
			return true;
		}
	}

	// 2. Печерна флора, спори, завали та звисаючі кабелі (стримано, без надмірної кількості зелені)
	public static class CavernFloraFeature extends Feature<DefaultFeatureConfig> {
		public CavernFloraFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();
			boolean placed = false;

			List<BlockPos> floors = findCaveFloors(world, origin.getX(), origin.getZ(), -48, 300, 2);
			if (!floors.isEmpty()) {
				BlockPos base = pickRandom(floors, random);
				int roll = random.nextInt(100);
				if (roll < 52) {
					world.setBlockState(base, ModBlocks.RUBBLE_PILE.getDefaultState(), Block.NOTIFY_LISTENERS);
				} else if (roll < 74) {
					world.setBlockState(base, ModBlocks.PALE_LICHEN_CLUSTER.getDefaultState(), Block.NOTIFY_LISTENERS);
				} else if (roll < 89) {
					world.setBlockState(base, ModBlocks.GLOW_PLANT.getDefaultState(), Block.NOTIFY_LISTENERS);
				} else {
					world.setBlockState(base, ModBlocks.CAVE_SPORE_BULB.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
				placed = true;
			}

			if (random.nextInt(3) == 0) {
				List<BlockPos> ceilings = findCaveCeilings(world, origin.getX(), origin.getZ(), -36, 305, 3);
				BlockPos ceil = pickRandom(ceilings, random);
				if (ceil != null) {
					world.setBlockState(ceil, ModBlocks.HANGING_CABLES.getDefaultState(), Block.NOTIFY_LISTENERS);
					placed = true;
				}
			}
			return placed;
		}
	}

	// 3. Поклади мінеральних кристалів
	public static class CrystalClusterFeature extends Feature<DefaultFeatureConfig> {
		public CrystalClusterFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos center = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -54, 260, 2), random);
			if (center == null) {
				return false;
			}
			int placed = 0;
			int attempts = 3 + random.nextInt(4);
			for (int i = 0; i < attempts; i++) {
				BlockPos p = i == 0 ? center : center.add(random.nextInt(5) - 2, random.nextInt(3) - 1, random.nextInt(5) - 2);
				if (p.getY() < -56 || p.getY() > 296) continue;
				if (world.getBlockState(p).isAir()
					&& world.getBlockState(p).getFluidState().isEmpty()
					&& isBaseStoneFloor(world.getBlockState(p.down()))
					&& !isHazardOrProtected(world.getBlockState(p.down()))) {
					Block block = (i == 0 || random.nextInt(4) != 0)
						? ModBlocks.MINERAL_CRYSTAL_CLUSTER
						: ModBlocks.CAVE_SPORE_BULB;
					world.setBlockState(p, block.getDefaultState(), Block.NOTIFY_LISTENERS);
					placed++;
				}
			}
			return placed > 0;
		}
	}

	// 4. Сланцеві сталагміти та потріскані опори
	public static class SlateColumnAndStalagmiteFeature extends Feature<DefaultFeatureConfig> {
		public SlateColumnAndStalagmiteFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos floor = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -52, 296, 3), random);
			if (floor == null) {
				return false;
			}

			// Перевіряємо відстань до стелі: якщо невисоко (4..12 блоків), іноді ставимо давню опорну колону
			int ceilingDist = -1;
			for (int dy = 3; dy <= 12; dy++) {
				BlockState st = world.getBlockState(floor.up(dy));
				if (!st.isAir()) {
					if (isBaseStoneFloor(st)) {
						ceilingDist = dy;
					}
					break;
				}
			}

			if (ceilingDist >= 4 && random.nextInt(4) == 0) {
				world.setBlockState(floor.down(), ModBlocks.MOSSY_SLATE_BRICKS.getDefaultState(), Block.NOTIFY_LISTENERS);
				for (int dy = 0; dy < ceilingDist; dy++) {
					BlockState pillarBlock = (dy == 0 || dy == ceilingDist - 1)
						? ModBlocks.MOSSY_SLATE_BRICKS.getDefaultState()
						: ModBlocks.CRACKED_SLATE_PILLAR.getDefaultState().with(PillarBlock.AXIS, Direction.Axis.Y);
					world.setBlockState(floor.up(dy), pillarBlock, Block.NOTIFY_LISTENERS);
				}
				return true;
			}

			// Група гострих сталагмітів
			int placed = 0;
			int spikes = 1 + random.nextInt(3);
			for (int i = 0; i < spikes; i++) {
				BlockPos p = i == 0 ? floor : floor.add(random.nextInt(3) - 1, 0, random.nextInt(3) - 1);
				if (world.getBlockState(p).isAir()
					&& world.getBlockState(p).getFluidState().isEmpty()
					&& world.getBlockState(p.up()).isAir()
					&& world.getBlockState(p.down()).isSideSolidFullSquare(world, p.down(), Direction.UP)
					&& !isHazardOrProtected(world.getBlockState(p.down()))) {
					world.setBlockState(p, ModBlocks.CAVERN_STALAGMITE.getDefaultState(), Block.NOTIFY_LISTENERS);
					placed++;
				}
			}
			return placed > 0;
		}
	}

	// 5. Пастки та джам-пади Першого шару (капкан, джам пад, прогнила решітка)
	public static class CavernTrapPatchFeature extends Feature<DefaultFeatureConfig> {
		public CavernTrapPatchFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos pos = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -46, 294, 3), random);
			if (pos == null) {
				return false;
			}

			// Перевіряємо, щоб не спавнились поруч дві однакові пастки
			for (int dx = -2; dx <= 2; dx++) {
				for (int dz = -2; dz <= 2; dz++) {
					if (isHazardOrProtected(world.getBlockState(pos.add(dx, 0, dz)))
						|| isHazardOrProtected(world.getBlockState(pos.add(dx, -1, dz)))) {
						return false;
					}
				}
			}

			int choice = random.nextInt(100);
			if (choice < 44) {
				// Капкан (Bear Trap) на підлозі, іноді поруч із бочкою/ящиком
				world.setBlockState(pos, ModBlocks.BEAR_TRAP.getDefaultState().with(BearTrapBlock.OPEN, true), Block.NOTIFY_LISTENERS);
				if (random.nextInt(4) == 0) {
					Direction dir = HORIZONTALS[random.nextInt(4)];
					BlockPos bait = pos.offset(dir);
					if (world.getBlockState(bait).isAir() && isBaseStoneFloor(world.getBlockState(bait.down()))) {
						BlockState baitState = random.nextBoolean()
							? ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, dir.getOpposite())
							: ModBlocks.RUSTY_BARREL.getDefaultState();
						world.setBlockState(bait, baitState, Block.NOTIFY_LISTENERS);
					}
				}
				return true;
			} else if (choice < 74) {
				// Джам пад — перевіряємо запас висоти ≥ 9 блоків, щоб стрибок 5–10 блоків мав сенс
				for (int dy = 0; dy <= 9; dy++) {
					if (!world.getBlockState(pos.up(dy)).isAir()) {
						return false;
					}
				}
				world.setBlockState(pos, ModBlocks.JUMP_PAD.getDefaultState(), Block.NOTIFY_LISTENERS);
				return true;
			} else {
				// Прогнила решітка-пастка над невеликою вибитою ямою (глибина 3..4 блоки)
				boolean solidUnderneath = true;
				for (int depth = 1; depth <= 4; depth++) {
					BlockPos below = pos.down(depth);
					if (below.getY() <= -56 || !isBaseStoneFloor(world.getBlockState(below))) {
						solidUnderneath = false;
						break;
					}
				}
				if (!solidUnderneath) {
					return false;
				}
				// Проломлюємо кишеню під 1x2 або 2x2 прогнилою решіткою
				int maxDx = random.nextBoolean() ? 1 : 0;
				int maxDz = 1;
				for (int dx = 0; dx <= maxDx; dx++) {
					for (int dz = 0; dz <= maxDz; dz++) {
						BlockPos top = pos.add(dx, -1, dz);
						if (!isBaseStoneFloor(world.getBlockState(top)) || !world.getBlockState(top.up()).isAir()) {
							continue;
						}
						world.setBlockState(
							top,
							ModBlocks.RUST_GRATE_TRAP.getDefaultState().with(RustGrateTrapBlock.CRACKED, false),
							Block.NOTIFY_LISTENERS
						);
						for (int depth = 1; depth <= 3; depth++) {
							world.setBlockState(top.down(depth), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
						}
						if (random.nextInt(3) == 0) {
							world.setBlockState(top.down(3), ModBlocks.CAVERN_STALAGMITE.getDefaultState(), Block.NOTIFY_LISTENERS);
						}
					}
				}
				return true;
			}
		}
	}

	// 6. Підземні руїни бункера зі скринями (scavenge_crate), балками, бетоном та пастками
	public static class BunkerRuinsFeature extends Feature<DefaultFeatureConfig> {
		public BunkerRuinsFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			int chunkMinX = origin.getX() & ~15;
			int chunkMinZ = origin.getZ() & ~15;
			int cx = chunkMinX + 8;
			int cz = chunkMinZ + 8;

			BlockPos center = pickRandom(findCaveFloors(world, cx, cz, -40, 288, 4), random);
			if (center == null) {
				return false;
			}

			int variant = random.nextInt(4);
			if (variant == 0) {
				// Варіант А: блокпост / склад 5x5
				for (int dx = -2; dx <= 2; dx++) {
					for (int dz = -2; dz <= 2; dz++) {
						BlockPos floor = center.add(dx, -1, dz);
						BlockState floorBlock = random.nextInt(4) == 0
							? ModBlocks.MOSSY_BUNKER_CONCRETE.getDefaultState()
							: ModBlocks.BUNKER_CONCRETE.getDefaultState();
						world.setBlockState(floor, floorBlock, Block.NOTIFY_LISTENERS);
						for (int dy = 0; dy <= 3; dy++) {
							world.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
						}
					}
				}
				// Кутові опори та часткові стіни
				for (int sx : new int[]{-2, 2}) {
					for (int sz : new int[]{-2, 2}) {
						int height = 2 + random.nextInt(2);
						for (int dy = 0; dy < height; dy++) {
							BlockState wall = dy == 0
								? ModBlocks.LAB_WALL_PANEL.getDefaultState()
								: ModBlocks.RUSTY_METAL_BEAM.getDefaultState().with(PillarBlock.AXIS, Direction.Axis.Y);
							world.setBlockState(center.add(sx, dy, sz), wall, Block.NOTIFY_LISTENERS);
						}
					}
				}
				// Поперечні балки + звисаючі кабелі
				for (int dx = -1; dx <= 1; dx++) {
					world.setBlockState(
						center.add(dx, 3, 0),
						ModBlocks.RUSTY_METAL_BEAM.getDefaultState().with(PillarBlock.AXIS, Direction.Axis.X),
						Block.NOTIFY_LISTENERS
					);
				}
				if (world.getBlockState(center.add(0, 2, 0)).isAir()) {
					world.setBlockState(center.add(0, 2, 0), ModBlocks.HANGING_CABLES.getDefaultState(), Block.NOTIFY_LISTENERS);
				}

				// Наповнення: 1–2 ящики припасів, бочка, барикада
				Direction crateFace = HORIZONTALS[random.nextInt(4)];
				world.setBlockState(
					center.add(-1, 0, -1),
					ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, crateFace),
					Block.NOTIFY_LISTENERS
				);
				if (random.nextInt(10) < 6) {
					world.setBlockState(
						center.add(1, 0, -1),
						ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, HORIZONTALS[random.nextInt(4)]),
						Block.NOTIFY_LISTENERS
					);
				} else {
					world.setBlockState(center.add(1, 0, -1), ModBlocks.RUSTY_BARREL.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
				world.setBlockState(
					center.add(0, 0, 2),
					ModBlocks.CONTAINMENT_BARRICADE.getDefaultState().with(ContainmentBarricadeBlock.FACING, Direction.NORTH),
					Block.NOTIFY_LISTENERS
				);
				if (random.nextInt(3) == 0) {
					world.setBlockState(
						center.add(1, 0, 1),
						ModBlocks.BEAR_TRAP.getDefaultState().with(BearTrapBlock.OPEN, true),
						Block.NOTIFY_LISTENERS
					);
				}
			} else if (variant == 1) {
				// Варіант Б: розбитий технічний місток із решіткою та джам-падом
				for (int dx = -2; dx <= 2; dx++) {
					for (int dz = -2; dz <= 2; dz++) {
						world.setBlockState(center.add(dx, -1, dz), ModBlocks.BUNKER_CONCRETE.getDefaultState(), Block.NOTIFY_LISTENERS);
						for (int dy = 0; dy <= 3; dy++) {
							world.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
						}
					}
				}
				for (int dx = -1; dx <= 1; dx++) {
					world.setBlockState(
						center.add(dx, 0, 0),
						ModBlocks.CORRODED_GRATE.getDefaultState()
							.with(TrapdoorBlock.HALF, BlockHalf.TOP)
							.with(TrapdoorBlock.OPEN, false),
						Block.NOTIFY_LISTENERS
					);
				}
				world.setBlockState(
					center.add(2, 0, -1),
					ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, Direction.WEST),
					Block.NOTIFY_LISTENERS
				);
				world.setBlockState(center.add(-2, 0, 1), ModBlocks.RUSTY_BARREL.getDefaultState(), Block.NOTIFY_LISTENERS);
				world.setBlockState(center.add(0, 0, 2), ModBlocks.JUMP_PAD.getDefaultState(), Block.NOTIFY_LISTENERS);
			} else if (variant == 2) {
				// Варіант В: старий відсік сховища
				for (int dx = -1; dx <= 2; dx++) {
					for (int dz = -1; dz <= 2; dz++) {
						world.setBlockState(center.add(dx, -1, dz), ModBlocks.BUNKER_CONCRETE.getDefaultState(), Block.NOTIFY_LISTENERS);
						for (int dy = 0; dy <= 2; dy++) {
							world.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
						}
					}
				}
				world.setBlockState(
					center.add(0, 0, 0),
					ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, HORIZONTALS[random.nextInt(4)]),
					Block.NOTIFY_LISTENERS
				);
				world.setBlockState(center.add(1, 0, 1), ModBlocks.RUSTY_BARREL.getDefaultState(), Block.NOTIFY_LISTENERS);
				world.setBlockState(center.add(2, 0, 0), ModBlocks.RUBBLE_PILE.getDefaultState(), Block.NOTIFY_LISTENERS);
			} else {
				// Варіант Г: пошкоджена металева капсула/відсік (як на MAP 1)
				for (int dx = -2; dx <= 2; dx++) {
					for (int dz = -2; dz <= 2; dz++) {
						world.setBlockState(center.add(dx, -1, dz), ModBlocks.LAB_WALL_PANEL.getDefaultState(), Block.NOTIFY_LISTENERS);
						world.setBlockState(center.add(dx, 3, dz), ModBlocks.BUNKER_CONCRETE.getDefaultState(), Block.NOTIFY_LISTENERS);
						for (int dy = 0; dy <= 2; dy++) {
							boolean edge = Math.abs(dx) == 2 || Math.abs(dz) == 2;
							if (!edge) {
								world.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
							} else if (dy == 1 && (dx == 0 || dz == 0)) {
								world.setBlockState(
									center.add(dx, dy, dz),
									(random.nextBoolean() ? ModBlocks.CRACKED_LAB_GLASS : Blocks.AIR).getDefaultState(),
									Block.NOTIFY_LISTENERS
								);
							} else if (!(dx == 0 && dz == 2 && dy <= 1)) {
								world.setBlockState(center.add(dx, dy, dz), ModBlocks.LAB_WALL_PANEL.getDefaultState(), Block.NOTIFY_LISTENERS);
							} else {
								world.setBlockState(center.add(dx, dy, dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
							}
						}
					}
				}
				world.setBlockState(
					center.add(0, 0, 0),
					ModBlocks.SCAVENGE_CRATE.getDefaultState().with(ScavengeCrateBlock.FACING, Direction.SOUTH),
					Block.NOTIFY_LISTENERS
				);
				world.setBlockState(
					center.add(1, 1, -1),
					ModBlocks.LAB_EMERGENCY_LIGHT.getDefaultState().with(LabEmergencyLightBlock.FACING, Direction.SOUTH),
					Block.NOTIFY_LISTENERS
				);
			}
			return true;
		}
	}

	// 7. Підземні питні озерця (джерельна вода + моховитий сланець)
	public static class WaterSpringPoolFeature extends Feature<DefaultFeatureConfig> {
		public WaterSpringPoolFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos center = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -40, 286, 2), random);
			if (center == null) {
				return false;
			}

			// Перевіряємо, щоб під озерцем був суцільний камінь
			for (int dx = -2; dx <= 2; dx++) {
				for (int dz = -2; dz <= 2; dz++) {
					if (!isBaseStoneFloor(world.getBlockState(center.add(dx, -2, dz)))
						|| !isBaseStoneFloor(world.getBlockState(center.add(dx, -1, dz)))) {
						return false;
					}
				}
			}

			for (int dx = -1; dx <= 1; dx++) {
				for (int dz = -1; dz <= 1; dz++) {
					BlockPos pool = center.add(dx, -1, dz);
					world.setBlockState(pool, Blocks.WATER.getDefaultState(), Block.NOTIFY_LISTENERS);
					world.setBlockState(pool.up(), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
			}
			// Моховита кромка і 1 світноцвіт як маячок води
			for (Direction dir : HORIZONTALS) {
				BlockPos rim = center.offset(dir, 2).down();
				if (isBaseStoneFloor(world.getBlockState(rim))) {
					world.setBlockState(rim, ModBlocks.OVERGROWN_SLATE.getDefaultState(), Block.NOTIFY_LISTENERS);
					if (dir == Direction.NORTH && world.getBlockState(rim.up()).isAir()) {
						world.setBlockState(rim.up(), ModBlocks.GLOW_PLANT.getDefaultState(), Block.NOTIFY_LISTENERS);
					}
				}
			}
			return true;
		}
	}

	// 8. Бедрокова платформа переходу на Другий шар у самому низу Шару 1
	public static class BedrockLayerPlatformFeature extends Feature<DefaultFeatureConfig> {
		public BedrockLayerPlatformFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			int chunkX = origin.getX() >> 4;
			int chunkZ = origin.getZ() >> 4;

			// Генеруємо стабільно на сітці 5x5 чанків (у т.ч. в чанку 0,0 -> X=8, Z=8)
			if (Math.floorMod(chunkX, 5) != 0 || Math.floorMod(chunkZ, 5) != 0) {
				return false;
			}

			int px = (chunkX << 4) + 8;
			int pz = (chunkZ << 4) + 8;
			return placeBedrockPlatform(world, context.getRandom(), px, pz);
		}
	}

	public static boolean placeBedrockPlatform(WorldAccess world, Random random, int px, int pz) {
		BlockPos base = new BlockPos(px, -62, pz);

		// 1. Міцний бедроковий фундамент (Y=-64..-62) і чистий купол повітря (Y=-61..-55)
		for (int dx = -4; dx <= 4; dx++) {
			for (int dz = -4; dz <= 4; dz++) {
				int distSq = dx * dx + dz * dz;
				world.setBlockState(new BlockPos(px + dx, -64, pz + dz), Blocks.BEDROCK.getDefaultState(), Block.NOTIFY_LISTENERS);
				world.setBlockState(new BlockPos(px + dx, -63, pz + dz), Blocks.BEDROCK.getDefaultState(), Block.NOTIFY_LISTENERS);

				if (distSq <= 18) {
					world.setBlockState(new BlockPos(px + dx, -62, pz + dz), Blocks.BEDROCK.getDefaultState(), Block.NOTIFY_LISTENERS);
					for (int y = -61; y <= -55; y++) {
						world.setBlockState(new BlockPos(px + dx, y, pz + dz), Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
					}
				}
			}
		}

		// 2. Сама бедрокова платформа переходу на Y=-61 (центр 5x5) + сходинковий обідок
		for (int dx = -3; dx <= 3; dx++) {
			for (int dz = -3; dz <= 3; dz++) {
				boolean inCenterPad = Math.abs(dx) <= 2 && Math.abs(dz) <= 2;
				boolean isCorner = Math.abs(dx) == 3 && Math.abs(dz) == 3;
				if (inCenterPad || (!isCorner && (Math.abs(dx) == 3 || Math.abs(dz) == 3) && (dx == 0 || dz == 0 || random.nextInt(3) > 0))) {
					world.setBlockState(base.add(dx, 1, dz), Blocks.BEDROCK.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
			}
		}

		// 3. 4 бедрокові пілони по кутах платформи з кристалами та аварійними лампами
		for (int sx : new int[]{-3, 3}) {
			for (int sz : new int[]{-3, 3}) {
				for (int dy = 1; dy <= 4; dy++) {
					world.setBlockState(base.add(sx, dy, sz), Blocks.BEDROCK.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
				world.setBlockState(base.add(sx, 5, sz), ModBlocks.MINERAL_CRYSTAL_CLUSTER.getDefaultState(), Block.NOTIFY_LISTENERS);
			}
		}
		world.setBlockState(
			base.add(0, 3, -3),
			Blocks.BEDROCK.getDefaultState(),
			Block.NOTIFY_LISTENERS
		);
		world.setBlockState(
			base.add(0, 3, -2),
			ModBlocks.LAB_EMERGENCY_LIGHT.getDefaultState().with(LabEmergencyLightBlock.FACING, Direction.SOUTH),
			Block.NOTIFY_LISTENERS
		);
		world.setBlockState(
			base.add(0, 3, 3),
			Blocks.BEDROCK.getDefaultState(),
			Block.NOTIFY_LISTENERS
		);
		world.setBlockState(
			base.add(0, 3, 2),
			ModBlocks.LAB_EMERGENCY_LIGHT.getDefaultState().with(LabEmergencyLightBlock.FACING, Direction.NORTH),
			Block.NOTIFY_LISTENERS
		);

		// 4. Спіральний проріз-шахта вгору до Y=-24 (у межах цього ж чанка), щоб печери зверху сходились до платформи
		Direction[] spiral = new Direction[]{Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST};
		for (int y = -60; y <= -24; y++) {
			Direction dir = spiral[Math.floorDiv(y - (-64), 5) % 4];
			int ox = dir.getOffsetX() * 4;
			int oz = dir.getOffsetZ() * 4;
			for (int dx = -1; dx <= 1; dx++) {
				for (int dz = -1; dz <= 1; dz++) {
					int tx = px + ox + dx;
					int tz = pz + oz + dz;
					// Залишаємось строго в межах поточного чанка [px-8..px+7]
					if (tx < px - 7 || tx > px + 6 || tz < pz - 7 || tz > pz + 6) {
						continue;
					}
					BlockPos shaftPos = new BlockPos(tx, y, tz);
					if (!world.getBlockState(shaftPos).isOf(Blocks.BEDROCK)) {
						world.setBlockState(shaftPos, Blocks.AIR.getDefaultState(), Block.NOTIFY_LISTENERS);
					}
				}
			}
			if (Math.floorMod(y, 4) == 0) {
				BlockPos step = new BlockPos(px + ox, y - 1, pz + oz);
				if (step.getY() >= -60 && world.getBlockState(step).isAir()) {
					world.setBlockState(step, ModBlocks.MOSSY_SLATE_BRICKS.getDefaultState(), Block.NOTIFY_LISTENERS);
				}
			}
		}

		return true;
	}

	// 9. Геологічні поклади в породах (земля, глина, гравій, потрісканий сланець — як на MAP 1)
	public static class CavernGeologyPatchFeature extends Feature<DefaultFeatureConfig> {
		public CavernGeologyPatchFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			int chunkMinX = origin.getX() & ~15;
			int chunkMinZ = origin.getZ() & ~15;
			int px = chunkMinX + random.nextInt(16);
			int pz = chunkMinZ + random.nextInt(16);
			int py = -44 + random.nextInt(328);

			BlockPos center = new BlockPos(px, py, pz);
			if (!isBaseStoneFloor(world.getBlockState(center))) {
				return false;
			}

			int roll = random.nextInt(100);
			BlockState primary;
			BlockState secondary;
			if (roll < 36) {
				primary = Blocks.COARSE_DIRT.getDefaultState();
				secondary = Blocks.DIRT.getDefaultState();
			} else if (roll < 62) {
				primary = Blocks.GRAVEL.getDefaultState();
				secondary = ModBlocks.CRACKED_CAVERN_SLATE.getDefaultState();
			} else if (roll < 82) {
				primary = Blocks.CLAY.getDefaultState();
				secondary = Blocks.TUFF.getDefaultState();
			} else {
				primary = ModBlocks.CRACKED_CAVERN_SLATE.getDefaultState();
				secondary = ModBlocks.BUNKER_CONCRETE.getDefaultState();
			}

			int rx = 2 + random.nextInt(3);
			int ry = 1 + random.nextInt(2);
			int rz = 2 + random.nextInt(3);
			int replaced = 0;
			BlockPos.Mutable m = new BlockPos.Mutable();
			for (int dx = -rx; dx <= rx; dx++) {
				for (int dy = -ry; dy <= ry; dy++) {
					for (int dz = -rz; dz <= rz; dz++) {
						double norm = (dx * dx) / (double) (rx * rx + 0.5)
							+ (dy * dy) / (double) (ry * ry + 0.5)
							+ (dz * dz) / (double) (rz * rz + 0.5);
						if (norm > 1.05) {
							continue;
						}
						m.set(px + dx, py + dy, pz + dz);
						if (m.getY() < -56 || m.getY() > 304) {
							continue;
						}
						BlockState existing = world.getBlockState(m);
						if (isBaseStoneFloor(existing) && !isHazardOrProtected(existing)) {
							world.setBlockState(m, random.nextInt(4) == 0 ? secondary : primary, Block.NOTIFY_LISTENERS);
							replaced++;
						}
					}
				}
			}
			return replaced > 0;
		}
	}

	// 10. Дерев'яні риштування, містки та спускні драбини між ярусами печери (безпечний спуск)
	public static class WoodenScaffoldingFeature extends Feature<DefaultFeatureConfig> {
		public WoodenScaffoldingFeature() {
			super(DefaultFeatureConfig.CODEC);
		}

		@Override
		public boolean generate(FeatureContext<DefaultFeatureConfig> context) {
			StructureWorldAccess world = context.getWorld();
			BlockPos origin = context.getOrigin();
			Random random = context.getRandom();

			BlockPos floor = pickRandom(findCaveFloors(world, origin.getX(), origin.getZ(), -40, 290, 3), random);
			if (floor == null) {
				return false;
			}

			// Варіант А: горизонтальний дерев'яний місток від краю уступу через провалля
			Direction bestEdgeDir = null;
			for (Direction dir : HORIZONTALS) {
				BlockPos ahead = floor.offset(dir);
				if (world.getBlockState(ahead).isAir()
					&& world.getBlockState(ahead.down()).isAir()
					&& world.getBlockState(ahead.down(2)).isAir()) {
					bestEdgeDir = dir;
					break;
				}
			}

			if (bestEdgeDir != null) {
				int length = 3 + random.nextInt(5);
				BlockState planks = Blocks.SPRUCE_PLANKS.getDefaultState();
				BlockState post = Blocks.SPRUCE_FENCE.getDefaultState();

				int placed = 0;
				for (int step = 0; step <= length; step++) {
					BlockPos p = floor.offset(bestEdgeDir, step).down();
					BlockState current = world.getBlockState(p);
					if (step > 1 && !current.isAir() && current.isSideSolidFullSquare(world, p, Direction.UP)) {
						break;
					}
					if (!isHazardOrProtected(current)) {
						world.setBlockState(p, step % 4 == 0 ? Blocks.OAK_PLANKS.getDefaultState() : planks, Block.NOTIFY_LISTENERS);
						if (world.getBlockState(p.up()).isAir() && world.getBlockState(p.up(2)).isAir()) {
							placed++;
						}
						if (step == 0 || step == length || step % 3 == 0) {
							// Ставимо опору вниз, якщо під ногами є неглибока підлога
							for (int down = 1; down <= 8; down++) {
								BlockPos leg = p.down(down);
								if (leg.getY() <= -58) break;
								BlockState legState = world.getBlockState(leg);
								if (!legState.isAir()) break;
								world.setBlockState(leg, post, Block.NOTIFY_LISTENERS);
							}
						}
					}
				}
				return placed > 0;
			}

			// Варіант Б: невелика дерев'яна вежа/стійка з драбиною в залі (до 7 блоків угору)
			int clearHeight = 0;
			for (int dy = 0; dy <= 8; dy++) {
				if (world.getBlockState(floor.up(dy)).isAir()) {
					clearHeight++;
				} else {
					break;
				}
			}
			if (clearHeight < 5) {
				return false;
			}

			Direction ladderDir = HORIZONTALS[random.nextInt(4)];
			int towerH = Math.min(clearHeight - 2, 4 + random.nextInt(4));
			BlockState pole = Blocks.SPRUCE_LOG.getDefaultState();
			BlockState platform = Blocks.SPRUCE_PLANKS.getDefaultState();

			for (int dy = 0; dy < towerH; dy++) {
				BlockPos col = floor.up(dy);
				world.setBlockState(col, pole, Block.NOTIFY_LISTENERS);
				BlockPos lad = col.offset(ladderDir);
				if (world.getBlockState(lad).isAir()) {
					world.setBlockState(
						lad,
						Blocks.LADDER.getDefaultState().with(net.minecraft.block.LadderBlock.FACING, ladderDir),
						Block.NOTIFY_LISTENERS
					);
				}
			}
			for (int dx = -1; dx <= 1; dx++) {
				for (int dz = -1; dz <= 1; dz++) {
					BlockPos top = floor.add(dx, towerH - 1, dz);
					if (world.getBlockState(top).isAir()) {
						world.setBlockState(top, platform, Block.NOTIFY_LISTENERS);
					}
				}
			}
			return true;
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModFeatures.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import com.minecu.world.feature.LayerOneFeatures;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;
import net.minecraft.world.gen.feature.DefaultFeatureConfig;
import net.minecraft.world.gen.feature.Feature;

public class ModFeatures {
	public static final Feature<DefaultFeatureConfig> GEOTREE_FEATURE = register(
		"geotree_feature",
		new LayerOneFeatures.GeotreeFeature()
	);
	public static final Feature<DefaultFeatureConfig> CAVERN_FLORA_FEATURE = register(
		"cavern_flora_feature",
		new LayerOneFeatures.CavernFloraFeature()
	);
	public static final Feature<DefaultFeatureConfig> CRYSTAL_CLUSTER_FEATURE = register(
		"crystal_cluster_feature",
		new LayerOneFeatures.CrystalClusterFeature()
	);
	public static final Feature<DefaultFeatureConfig> SLATE_STALAGMITE_FEATURE = register(
		"slate_stalagmite_feature",
		new LayerOneFeatures.SlateColumnAndStalagmiteFeature()
	);
	public static final Feature<DefaultFeatureConfig> CAVERN_TRAP_PATCH_FEATURE = register(
		"cavern_trap_patch_feature",
		new LayerOneFeatures.CavernTrapPatchFeature()
	);
	public static final Feature<DefaultFeatureConfig> BUNKER_RUINS_FEATURE = register(
		"bunker_ruins_feature",
		new LayerOneFeatures.BunkerRuinsFeature()
	);
	public static final Feature<DefaultFeatureConfig> WATER_POOL_FEATURE = register(
		"water_pool_feature",
		new LayerOneFeatures.WaterSpringPoolFeature()
	);
	public static final Feature<DefaultFeatureConfig> BEDROCK_PLATFORM_FEATURE = register(
		"bedrock_platform_feature",
		new LayerOneFeatures.BedrockLayerPlatformFeature()
	);
	public static final Feature<DefaultFeatureConfig> CAVERN_GEOLOGY_PATCH_FEATURE = register(
		"cavern_geology_patch_feature",
		new LayerOneFeatures.CavernGeologyPatchFeature()
	);
	public static final Feature<DefaultFeatureConfig> WOODEN_SCAFFOLDING_FEATURE = register(
		"wooden_scaffolding_feature",
		new LayerOneFeatures.WoodenScaffoldingFeature()
	);

	private static Feature<DefaultFeatureConfig> register(String name, Feature<DefaultFeatureConfig> feature) {
		return Registry.register(Registries.FEATURE, Identifier.of(MineCuMod.MOD_ID, name), feature);
	}

	public static void register() {
		MineCuMod.LOGGER.debug("Registered Layer 1 worldgen features for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/MineCuClient.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu;

import com.minecu.character.CharacterPreset;
import com.minecu.client.AfterimageOverlayRenderer;
import com.minecu.client.BackpackScreen;
import com.minecu.client.BandageWrapScreen;
import com.minecu.client.BearTrapMinigameScreen;
import com.minecu.client.CharacterSelectScreen;
import com.minecu.client.ClientBodyHealthState;
import com.minecu.client.ClientCharacterState;
import com.minecu.client.ClientMedicalInspectState;
import com.minecu.client.ClientThirstState;
import com.minecu.client.ModUpdater;
import com.minecu.client.Mp3ClientAudioManager;
import com.minecu.client.Mp3PlayerScreen;
import com.minecu.client.PainOverlayRenderer;
import com.minecu.client.PlayerMedicalInspectScreen;
import com.minecu.client.SplintApplyScreen;
import com.minecu.health.TraumaStumbleAccess;
import com.minecu.item.FlashlightItem;
import com.minecu.network.BodyHealthSyncPayload;
import com.minecu.network.CharacterSyncPayload;
import com.minecu.network.Mp3BroadcastSyncPayload;
import com.minecu.network.OpenBandageScreenPayload;
import com.minecu.network.OpenBearTrapScreenPayload;
import com.minecu.network.OpenMp3PlayerPayload;
import com.minecu.network.OpenSplintScreenPayload;
import com.minecu.network.PlayerStumbleSyncPayload;
import com.minecu.network.RequestPlayerSyncC2SPayload;
import com.minecu.network.TargetMedicalSyncPayload;
import com.minecu.network.ThirstSyncPayload;
import com.minecu.network.TraumaDebuffPayload;
import com.minecu.registry.ModBlocks;
import com.minecu.registry.ModItems;
import com.minecu.registry.ModScreenHandlers;
import com.minecu.survival.SurvivalHungerAccess;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.blockrenderlayer.v1.BlockRenderLayerMap;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.event.player.UseItemCallback;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.ingame.HandledScreens;
import net.minecraft.client.item.ModelPredicateProviderRegistry;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.hit.EntityHitResult;

public class MineCuClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		ModUpdater.init();
		HandledScreens.register(ModScreenHandlers.BACKPACK, BackpackScreen::new);
		ModelPredicateProviderRegistry.register(
			ModItems.FLASHLIGHT,
			Identifier.of(MineCuMod.MOD_ID, "on"),
			(stack, world, entity, seed) -> FlashlightItem.isLitAndPowered(stack) ? 1.0F : 0.0F
		);

		ClientPlayNetworking.registerGlobalReceiver(ThirstSyncPayload.ID, (payload, context) -> {
			float thirst = payload.thirst();
			float food = payload.food();
			context.client().execute(() -> {
				ClientThirstState.setVitals(thirst, food);
				if (context.client().player != null
					&& context.client().player.getHungerManager() instanceof SurvivalHungerAccess access) {
					access.minecu$setPreciseFood(food);
				}
			});
		});

		ClientPlayNetworking.registerGlobalReceiver(BodyHealthSyncPayload.ID, (payload, context) -> {
			context.client().execute(() -> ClientBodyHealthState.update(
				payload.hp(),
				payload.bleedLevel(),
				payload.bleedTicks(),
				payload.condition(),
				payload.legTraumaType(),
				payload.legTraumaTicks(),
				payload.legSplinted(),
				payload.immunity(),
				payload.infection(),
				payload.blockedMaxHp()
			));
		});

		ClientPlayNetworking.registerGlobalReceiver(TraumaDebuffPayload.ID, (payload, context) -> {
			context.client().execute(() -> {
				if (payload.stumbleTicks() >= 0 && context.client().player instanceof TraumaStumbleAccess access) {
					access.minecu$setStumbleTicks(payload.stumbleTicks());
				}
				ClientBodyHealthState.applyTraumaEvent(
					payload.stumbleTicks(),
					payload.confusedTicks(),
					payload.confusionMode()
				);
			});
		});

		ClientPlayNetworking.registerGlobalReceiver(PlayerStumbleSyncPayload.ID, (payload, context) -> {
			context.client().execute(() -> {
				if (context.client().world == null) {
					return;
				}
				PlayerEntity target = context.client().world.getPlayerByUuid(payload.playerUuid());
				if (target instanceof TraumaStumbleAccess access) {
					access.minecu$setStumbleTicks(payload.stumbleTicks());
				}
			});
		});

		ClientPlayNetworking.registerGlobalReceiver(OpenBandageScreenPayload.ID, (payload, context) -> {
			int handIdx = payload.handIndex();
			context.client().execute(() -> context.client().setScreen(new BandageWrapScreen(handIdx)));
		});

		ClientPlayNetworking.registerGlobalReceiver(OpenSplintScreenPayload.ID, (payload, context) -> {
			int handIdx = payload.handIndex();
			boolean medical = payload.medical();
			context.client().execute(() -> context.client().setScreen(new SplintApplyScreen(handIdx, medical)));
		});

		ClientPlayNetworking.registerGlobalReceiver(OpenMp3PlayerPayload.ID, (payload, context) -> {
			String selected = payload.selectedTrackId();
			boolean playing = payload.isPlaying();
			String active = payload.activeTrackId();
			context.client().execute(() -> context.client().setScreen(new Mp3PlayerScreen(selected, playing, active)));
		});

		ClientPlayNetworking.registerGlobalReceiver(Mp3BroadcastSyncPayload.ID, (payload, context) -> {
			context.client().execute(() -> Mp3ClientAudioManager.onBroadcastSync(context.client(), payload));
		});

		ClientPlayNetworking.registerGlobalReceiver(OpenBearTrapScreenPayload.ID, (payload, context) -> {
			context.client().execute(() -> context.client().setScreen(new BearTrapMinigameScreen(payload.pos())));
		});

		ClientPlayNetworking.registerGlobalReceiver(TargetMedicalSyncPayload.ID, (payload, context) -> {
			context.client().execute(() -> {
				MinecraftClient client = context.client();
				if (payload.closeNotice()) {
					if (client.currentScreen instanceof PlayerMedicalInspectScreen
						|| (client.currentScreen instanceof BandageWrapScreen wrap && wrap.isTargetMode())
						|| (client.currentScreen instanceof SplintApplyScreen splint && splint.isTargetMode())) {
						client.setScreen(null);
						if (client.player != null) {
							client.player.sendMessage(Text.literal("[Mine:CU] Ціль поза досяжністю або вийшла з гри"), true);
						}
					}
					ClientMedicalInspectState.clear();
					return;
				}
				ClientMedicalInspectState.update(payload);
				if (payload.openScreen()) {
					client.setScreen(new PlayerMedicalInspectScreen());
				}
			});
		});

		ClientPlayNetworking.registerGlobalReceiver(CharacterSyncPayload.ID, (payload, context) -> {
			context.client().execute(() -> {
				CharacterPreset preset = CharacterPreset.byId(payload.characterId());
				ClientCharacterState.setCharacter(payload.playerUuid(), preset);
				if (payload.openScreen()) {
					boolean canClose = preset != null;
					context.client().setScreen(new CharacterSelectScreen(preset, canClose));
				}
			});
		});

		// Якщо гравець затиснув Shift і дивиться на іншого гравця — ПКМ відкриває огляд гравця, а не бинт/рюкзак у руці
		UseItemCallback.EVENT.register((player, world, hand) -> {
			if (world.isClient() && player.isSneaking()) {
				MinecraftClient client = MinecraftClient.getInstance();
				if (client.crosshairTarget instanceof EntityHitResult ehr
					&& ehr.getEntity() instanceof PlayerEntity target
					&& target != player
					&& !target.isSpectator()) {
					return TypedActionResult.fail(player.getStackInHand(hand));
				}
			}
			return TypedActionResult.pass(player.getStackInHand(hand));
		});

		ClientTickEvents.END_CLIENT_TICK.register(client -> {
			ClientBodyHealthState.tickClient(client);
			AfterimageOverlayRenderer.tickAudioDuck(client);
			Mp3ClientAudioManager.tick(client);
			if (client.player != null && client.player.getHungerManager() instanceof SurvivalHungerAccess access) {
				access.minecu$setPreciseFood(ClientThirstState.getFood());
			}
		});

		ClientPlayConnectionEvents.JOIN.register((handler, sender, client) -> {
			ClientPlayNetworking.send(new RequestPlayerSyncC2SPayload());
			client.execute(() -> ModUpdater.onJoinWorld(client));
		});

		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> {
			ClientCharacterState.clear();
			ClientBodyHealthState.reset();
			ClientMedicalInspectState.clear();
			ClientThirstState.reset();
			AfterimageOverlayRenderer.reset();
			PainOverlayRenderer.reset();
			Mp3ClientAudioManager.reset(client);
		});

		BlockRenderLayerMap.INSTANCE.putBlocks(
			RenderLayer.getCutout(),
			ModBlocks.GEOTREE,
			ModBlocks.CORRODED_GRATE,
			ModBlocks.VENT_DUCT,
			ModBlocks.PALE_LICHEN_CLUSTER,
			ModBlocks.LAB_CONSOLE,
			ModBlocks.LAB_CEILING_LAMP,
			ModBlocks.LAB_PIPE,
			ModBlocks.LAB_EMERGENCY_LIGHT,
			ModBlocks.CONTAINMENT_BARRICADE,
			ModBlocks.RUSTY_METAL_BEAM,
			ModBlocks.CAVE_SPORE_BULB,
			ModBlocks.RUSTY_BARREL,
			ModBlocks.LAB_SERVER_RACK,
			ModBlocks.LAB_WALL_MONITOR,
			ModBlocks.LAB_STEEL_TABLE,
			ModBlocks.MINERAL_CRYSTAL_CLUSTER,
			ModBlocks.HANGING_CABLES,
			ModBlocks.RUBBLE_PILE,
			ModBlocks.GLOW_PLANT,
			ModBlocks.BEAR_TRAP,
			ModBlocks.JUMP_PAD,
			ModBlocks.CAVERN_STALAGMITE,
			ModBlocks.RUST_GRATE_TRAP
		);

		BlockRenderLayerMap.INSTANCE.putBlocks(
			RenderLayer.getTranslucent(),
			ModBlocks.LAB_GLASS,
			ModBlocks.CRACKED_LAB_GLASS,
			ModBlocks.LAB_BIO_TUBE
		);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/Mp3PlayerSoundInstance.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.sound.MovingSoundInstance;
import net.minecraft.client.sound.SoundInstance;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.registry.Registries;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvent;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;

import java.util.UUID;

public class Mp3PlayerSoundInstance extends MovingSoundInstance {
	public static final double HEAR_RADIUS = 28.0;

	private final UUID carrierUuid;
	private final String trackId;

	public Mp3PlayerSoundInstance(UUID carrierUuid, String trackId, String soundId) {
		super(resolveSoundEvent(soundId), SoundCategory.RECORDS, SoundInstance.createRandom());
		this.carrierUuid = carrierUuid;
		this.trackId = trackId;
		this.repeat = false;
		this.repeatDelay = 0;
		this.attenuationType = AttenuationType.NONE;
		this.pitch = 1.0F;
		this.volume = 0.0001F;
		updatePositionAndVolume();
	}

	private static SoundEvent resolveSoundEvent(String soundId) {
		Identifier id = Identifier.of(soundId);
		return Registries.SOUND_EVENT.getOrEmpty(id).orElseGet(() -> SoundEvent.of(id));
	}

	public UUID getCarrierUuid() {
		return this.carrierUuid;
	}

	public String getTrackId() {
		return this.trackId;
	}

	public void stopBroadcast() {
		this.setDone();
	}

	@Override
	public boolean shouldAlwaysPlay() {
		return true;
	}

	@Override
	public boolean canPlay() {
		return !this.isDone();
	}

	@Override
	public void tick() {
		updatePositionAndVolume();
	}

	private void updatePositionAndVolume() {
		MinecraftClient client = MinecraftClient.getInstance();
		if (client == null || client.world == null || client.player == null) {
			this.volume = 0.0F;
			return;
		}
		PlayerEntity carrier = client.world.getPlayerByUuid(this.carrierUuid);
		if (carrier == null || !carrier.isAlive()) {
			this.volume = 0.0F;
			return;
		}
		this.x = carrier.getX();
		this.y = carrier.getY() + 1.0;
		this.z = carrier.getZ();

		double dist = Math.sqrt(client.player.squaredDistanceTo(this.x, this.y, this.z));
		if (dist >= HEAR_RADIUS) {
			this.volume = 0.0F;
		} else {
			float norm = (float) (1.0 - dist / HEAR_RADIUS);
			this.volume = MathHelper.clamp(norm * norm * 0.90F, 0.0F, 0.90F);
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/Mp3ClientAudioManager.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.audio.Mp3TrackCatalog;
import com.minecu.network.Mp3BroadcastSyncPayload;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.sound.PositionedSoundInstance;
import net.minecraft.client.sound.SoundInstance;
import net.minecraft.registry.Registries;
import net.minecraft.sound.SoundEvent;
import net.minecraft.util.Identifier;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class Mp3ClientAudioManager {
	private static final long PREVIEW_DURATION_MS = 7000L;

	private static final Map<UUID, String> ACTIVE_TRACK_IDS = new ConcurrentHashMap<>();
	private static final Map<UUID, Mp3PlayerSoundInstance> ACTIVE_SOUNDS = new ConcurrentHashMap<>();
	private static final Map<UUID, Long> LAST_SPAWN_MS = new ConcurrentHashMap<>();

	private static SoundInstance previewSound = null;
	private static String previewTrackId = null;
	private static long previewEndsAtMs = 0L;

	private Mp3ClientAudioManager() {
	}

	private static SoundEvent resolveSoundEvent(String soundId) {
		Identifier id = Identifier.of(soundId);
		return Registries.SOUND_EVENT.getOrEmpty(id).orElseGet(() -> SoundEvent.of(id));
	}

	public static void startPreview(MinecraftClient client, String trackId) {
		if (client == null) {
			return;
		}
		stopPreview(client);
		Mp3TrackCatalog.TrackEntry entry = Mp3TrackCatalog.byId(trackId);
		if (entry == null) {
			return;
		}
		previewSound = PositionedSoundInstance.master(resolveSoundEvent(entry.soundId()), 1.0F, 0.85F);
		client.getSoundManager().play(previewSound);
		previewTrackId = trackId;
		previewEndsAtMs = System.currentTimeMillis() + PREVIEW_DURATION_MS;
	}

	public static void stopPreview(MinecraftClient client) {
		if (client != null && previewSound != null) {
			client.getSoundManager().stop(previewSound);
		}
		previewSound = null;
		previewTrackId = null;
		previewEndsAtMs = 0L;
	}

	public static boolean isPreviewing() {
		return previewSound != null && previewTrackId != null && System.currentTimeMillis() < previewEndsAtMs;
	}

	public static boolean isPreviewingTrack(String trackId) {
		return isPreviewing() && trackId != null && trackId.equals(previewTrackId);
	}

	public static int getPreviewRemainingSeconds() {
		if (!isPreviewing()) {
			return 0;
		}
		long leftMs = Math.max(0L, previewEndsAtMs - System.currentTimeMillis());
		return (int) Math.max(1L, (leftMs + 999L) / 1000L);
	}

	public static void onBroadcastSync(MinecraftClient client, Mp3BroadcastSyncPayload payload) {
		if (payload == null) {
			return;
		}
		UUID carrier = payload.carrierUuid();
		if (!payload.playing() || payload.trackId() == null || payload.trackId().isEmpty()) {
			ACTIVE_TRACK_IDS.remove(carrier);
			LAST_SPAWN_MS.remove(carrier);
			stopCarrierSound(client, carrier);
			return;
		}
		ACTIVE_TRACK_IDS.put(carrier, payload.trackId());
		Mp3PlayerSoundInstance existing = ACTIVE_SOUNDS.get(carrier);
		if (existing != null
			&& !existing.isDone()
			&& payload.trackId().equals(existing.getTrackId())
			&& client != null
			&& client.getSoundManager().isPlaying(existing)) {
			return;
		}
		stopCarrierSound(client, carrier);
		spawnCarrierSound(client, carrier, payload.trackId());
	}

	private static void stopCarrierSound(MinecraftClient client, UUID carrier) {
		Mp3PlayerSoundInstance prev = ACTIVE_SOUNDS.remove(carrier);
		if (prev != null) {
			prev.stopBroadcast();
			if (client != null) {
				client.getSoundManager().stop(prev);
			}
		}
	}

	private static void spawnCarrierSound(MinecraftClient client, UUID carrier, String trackId) {
		if (client == null || client.world == null) {
			return;
		}
		Mp3TrackCatalog.TrackEntry entry = Mp3TrackCatalog.byId(trackId);
		if (entry == null) {
			return;
		}
		long now = System.currentTimeMillis();
		LAST_SPAWN_MS.put(carrier, now);
		Mp3PlayerSoundInstance inst = new Mp3PlayerSoundInstance(carrier, entry.id(), entry.soundId());
		ACTIVE_SOUNDS.put(carrier, inst);
		client.getSoundManager().play(inst);
	}

	public static String getLocalActiveTrackId(MinecraftClient client) {
		if (client == null || client.player == null) {
			return "";
		}
		return ACTIVE_TRACK_IDS.getOrDefault(client.player.getUuid(), "");
	}

	public static void tick(MinecraftClient client) {
		if (client == null) {
			return;
		}
		if (previewSound != null) {
			long now = System.currentTimeMillis();
			if (now >= previewEndsAtMs || !client.getSoundManager().isPlaying(previewSound)) {
				stopPreview(client);
			}
		}

		if (isPreviewing() || !ACTIVE_TRACK_IDS.isEmpty()) {
			if (client.getMusicTracker() != null) {
				client.getMusicTracker().stop();
			}
		}

		if (client.world == null || client.player == null || ACTIVE_TRACK_IDS.isEmpty()) {
			return;
		}
		long now = System.currentTimeMillis();
		for (Map.Entry<UUID, String> entry : ACTIVE_TRACK_IDS.entrySet()) {
			UUID carrier = entry.getKey();
			String trackId = entry.getValue();
			Mp3PlayerSoundInstance inst = ACTIVE_SOUNDS.get(carrier);
			if (inst == null || inst.isDone() || !client.getSoundManager().isPlaying(inst)) {
				long last = LAST_SPAWN_MS.getOrDefault(carrier, 0L);
				if (now - last >= 600L) {
					spawnCarrierSound(client, carrier, trackId);
				}
			}
		}
	}

	public static void reset(MinecraftClient client) {
		stopPreview(client);
		for (Mp3PlayerSoundInstance inst : ACTIVE_SOUNDS.values()) {
			inst.stopBroadcast();
			if (client != null) {
				client.getSoundManager().stop(inst);
			}
		}
		ACTIVE_SOUNDS.clear();
		ACTIVE_TRACK_IDS.clear();
		LAST_SPAWN_MS.clear();
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/BearTrapMinigameScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.block.BearTrapBlock;
import com.minecu.network.BearTrapActionC2SPayload;
import com.minecu.registry.ModBlocks;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.block.BlockState;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.MathHelper;

public class BearTrapMinigameScreen extends Screen {
	private static final int PANEL_W = 340;
	private static final int PANEL_H = 210;
	private static final int BTN_W = 86;
	private static final int BTN_H = 20;

	private final BlockPos trapPos;
	private float progress = 0.0F; // 0..100
	private float shakeIntensity = 0.0F;
	private int clickCount = 0;
	private boolean completed = false;
	private long completedAtMs = 0L;
	private long lastFrameMs = 0L;

	public BearTrapMinigameScreen(BlockPos trapPos) {
		super(Text.translatable("gui.mine_cu.bear_trap.title"));
		this.trapPos = trapPos.toImmutable();
		this.lastFrameMs = System.currentTimeMillis();
	}

	@Override
	public boolean shouldPause() {
		return false;
	}

	@Override
	public void tick() {
		super.tick();
		if (this.completed && System.currentTimeMillis() - this.completedAtMs >= 260L) {
			close();
			return;
		}
		if (this.client != null && this.client.world != null && !this.completed) {
			BlockState state = this.client.world.getBlockState(this.trapPos);
			if (!state.isOf(ModBlocks.BEAR_TRAP) || state.get(BearTrapBlock.OPEN)) {
				close();
			}
		}
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		super.render(context, mouseX, mouseY, delta);

		long now = System.currentTimeMillis();
		float dtSec = Math.min(0.1F, Math.max(0.0F, (now - this.lastFrameMs) / 1000.0F));
		this.lastFrameMs = now;

		if (!this.completed && this.progress > 0.0F) {
			// Пружина капкана злегка стягується назад, якщо зупинитись
			this.progress = Math.max(0.0F, this.progress - 11.0F * dtSec);
		}
		this.shakeIntensity = Math.max(0.0F, this.shakeIntensity - 18.0F * dtSec);

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;

		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF313942);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, this.completed ? 0xFF22C55E : 0xFFDC2626);
		context.fill(px + 2, py + 4, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);

		context.drawText(this.textRenderer, "КАПКАН — РОЗТИСНЕННЯ ЩЕЛЕП", px + 14, py + 11, 0xFFE6EDF3, false);
		String pctTxt = Math.round(this.progress) + "%";
		context.drawText(
			this.textRenderer,
			pctTxt,
			px + PANEL_W - 14 - this.textRenderer.getWidth(pctTxt),
			py + 11,
			this.completed ? 0xFF4ADE80 : 0xFFF59E0B,
			false
		);
		context.fill(px + 12, py + 25, px + PANEL_W - 12, py + 26, 0xFF222A33);

		String hint = this.completed
			? "Щелепи відкрито! Капкан випав як предмет."
			: "Швидко спамте ЛКМ (ліва кнопка миші), щоб розкрити капкан!";
		context.drawCenteredTextWithShadow(
			this.textRenderer,
			hint,
			px + PANEL_W / 2,
			py + 33,
			this.completed ? 0xFF4ADE80 : 0xFFCBD5E1
		);

		// Зона візуалізації щелеп капкана
		int boxX = px + 16;
		int boxY = py + 48;
		int boxW = PANEL_W - 32;
		int boxH = 104;
		context.fill(boxX, boxY, boxX + boxW, boxY + boxH, 0xFF262D35);
		context.fill(boxX + 1, boxY + 1, boxX + boxW - 1, boxY + boxH - 1, 0xFF0C1015);

		float openRatio = MathHelper.clamp(this.progress / 100.0F, 0.0F, 1.0F);
		int shakeX = this.shakeIntensity > 0.05F ? Math.round((float) Math.sin(now * 0.14) * this.shakeIntensity) : 0;
		int shakeY = this.shakeIntensity > 0.05F ? Math.round((float) Math.cos(now * 0.17) * this.shakeIntensity * 0.6F) : 0;
		int cx = boxX + boxW / 2 + shakeX;
		int cy = boxY + boxH / 2 + 8 + shakeY;

		// Основа-кільце та педаль
		context.fill(cx - 56, cy - 12, cx + 56, cy + 16, 0xFF1E242B);
		context.fill(cx - 52, cy - 8, cx + 52, cy + 12, 0xFF333C46);
		context.fill(cx - 22, cy - 4, cx + 22, cy + 8, 0xFF5A2E2E);

		// Ліва та права зубчасті щелепи розходяться назовні при наборі прогресу
		int spread = Math.round(openRatio * 42.0F);
		int jawW = 24;
		int jawH = 44;
		int leftJawX = cx - 26 - spread;
		int rightJawX = cx + 2 + spread;

		// Ліва щелепа
		context.fill(leftJawX, cy - jawH + 8, leftJawX + jawW, cy + 6, 0xFF475569);
		context.fill(leftJawX + 2, cy - jawH + 10, leftJawX + jawW - 2, cy + 4, 0xFF64748B);
		// Зуби лівої щелепи
		for (int t = 0; t < 4; t++) {
			int ty = cy - jawH + 12 + t * 9;
			context.fill(leftJawX + jawW, ty, leftJawX + jawW + 7, ty + 4, 0xFFE2E8F0);
			context.fill(leftJawX + jawW + 5, ty + 1, leftJawX + jawW + 8, ty + 3, 0xFFDC2626);
		}

		// Права щелепа
		context.fill(rightJawX, cy - jawH + 8, rightJawX + jawW, cy + 6, 0xFF475569);
		context.fill(rightJawX + 2, cy - jawH + 10, rightJawX + jawW - 2, cy + 4, 0xFF64748B);
		// Зуби правої щелепи
		for (int t = 0; t < 4; t++) {
			int ty = cy - jawH + 12 + t * 9;
			context.fill(rightJawX - 7, ty, rightJawX, ty + 4, 0xFFE2E8F0);
			context.fill(rightJawX - 8, ty + 1, rightJawX - 5, ty + 3, 0xFFDC2626);
		}

		// Напис у центрі зони
		String clickBadge = this.completed ? "РОЗТИСНУТО!" : "[ КЛІКАЙ ЛКМ ]";
		int badgeCol = this.completed ? 0xFF4ADE80 : 0xFFFBBF24;
		context.drawCenteredTextWithShadow(this.textRenderer, clickBadge, boxX + boxW / 2, boxY + 9, badgeCol);

		// Смужка прогресу відкриття
		int barX = px + 16;
		int barY = py + 160;
		int barW = PANEL_W - 32;
		int barH = 12;
		context.fill(barX, barY, barX + barW, barY + barH, 0xFF1F2730);
		context.fill(barX + 1, barY + 1, barX + barW - 1, barY + barH - 1, 0xFF0B0E12);
		int fillW = Math.round((barW - 4) * openRatio);
		int fillCol = this.completed ? 0xFF22C55E : (openRatio > 0.65F ? 0xFFF59E0B : 0xFFDC2626);
		if (fillW > 0) {
			context.fill(barX + 2, barY + 2, barX + 2 + fillW, barY + barH - 2, fillCol);
		}

		context.drawText(
			this.textRenderer,
			"Кліків: " + this.clickCount,
			px + 16,
			py + PANEL_H - 22,
			0xFF9AA5B1,
			false
		);

		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;
		boolean hoverClose = mouseX >= closeX && mouseX <= closeX + BTN_W && mouseY >= btnY && mouseY <= btnY + BTN_H;
		context.fill(closeX, btnY, closeX + BTN_W, btnY + BTN_H, hoverClose ? 0xFFDC2626 : 0xFF2F3A46);
		context.fill(closeX + 1, btnY + 1, closeX + BTN_W - 1, btnY + BTN_H - 1, hoverClose ? 0xFF1F2730 : 0xFF12171D);
		context.drawCenteredTextWithShadow(this.textRenderer, "Закрити", closeX + BTN_W / 2, btnY + (BTN_H - 8) / 2, hoverClose ? 0xFFFFFFFF : 0xFFCBD5E1);
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}
		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;
		if (mouseX >= closeX && mouseX <= closeX + BTN_W && mouseY >= btnY && mouseY <= btnY + BTN_H) {
			close();
			return true;
		}
		if (this.completed) {
			return true;
		}

		this.clickCount++;
		this.progress = Math.min(100.0F, this.progress + 15.0F);
		this.shakeIntensity = 3.2F;

		if (this.client != null && this.client.player != null) {
			float pitch = 0.78F + (this.progress / 100.0F) * 0.62F;
			this.client.player.playSound(SoundEvents.BLOCK_COPPER_GRATE_HIT, 0.85F, pitch);
		}

		if (this.progress >= 100.0F) {
			this.completed = true;
			this.completedAtMs = System.currentTimeMillis();
			if (this.client != null && this.client.player != null) {
				this.client.player.playSound(SoundEvents.BLOCK_IRON_TRAPDOOR_OPEN, 1.0F, 1.15F);
			}
			ClientPlayNetworking.send(new BearTrapActionC2SPayload(this.trapPos));
		}
		return true;
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/Mp3PlayerScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.audio.Mp3TrackCatalog;
import com.minecu.network.Mp3PlayerActionC2SPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;

import java.util.List;

public class Mp3PlayerScreen extends Screen {
	private static final int PANEL_W = 342;
	private static final int PANEL_H = 238;
	private static final int LIST_X_OFF = 14;
	private static final int LIST_Y_OFF = 38;
	private static final int LIST_W = 296;
	private static final int ROW_H = 19;
	private static final int VISIBLE_ROWS = 7;

	private String selectedTrackId;
	private boolean playingBroadcast;
	private String activeTrackId;
	private int scrollOffset = 0;
	private long pendingSyncUntilMs = 0L;

	public Mp3PlayerScreen(String selectedTrackId, boolean isPlaying, String activeTrackId) {
		super(Text.translatable("gui.mine_cu.mp3.title"));
		Mp3TrackCatalog.TrackEntry fallback = Mp3TrackCatalog.defaultTrack();
		Mp3TrackCatalog.TrackEntry resolved = Mp3TrackCatalog.byId(selectedTrackId);
		this.selectedTrackId = resolved != null ? resolved.id() : fallback.id();
		this.playingBroadcast = isPlaying;
		this.activeTrackId = activeTrackId == null ? "" : activeTrackId;
		ensureSelectedVisible();
	}

	@Override
	public boolean shouldPause() {
		return false;
	}

	private void ensureSelectedVisible() {
		List<Mp3TrackCatalog.TrackEntry> tracks = Mp3TrackCatalog.TRACKS;
		int idx = 0;
		for (int i = 0; i < tracks.size(); i++) {
			if (tracks.get(i).id().equals(this.selectedTrackId)) {
				idx = i;
				break;
			}
		}
		int maxScroll = Math.max(0, tracks.size() - VISIBLE_ROWS);
		if (idx < this.scrollOffset) {
			this.scrollOffset = idx;
		} else if (idx >= this.scrollOffset + VISIBLE_ROWS) {
			this.scrollOffset = idx - VISIBLE_ROWS + 1;
		}
		this.scrollOffset = MathHelper.clamp(this.scrollOffset, 0, maxScroll);
	}

	private void syncBroadcastStateFromClient() {
		if (this.client == null || System.currentTimeMillis() < this.pendingSyncUntilMs) {
			return;
		}
		String live = Mp3ClientAudioManager.getLocalActiveTrackId(this.client);
		this.playingBroadcast = !live.isEmpty();
		this.activeTrackId = live;
	}

	@Override
	public void close() {
		Mp3ClientAudioManager.stopPreview(this.client);
		super.close();
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		syncBroadcastStateFromClient();
		super.render(context, mouseX, mouseY, delta);

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;

		// Корпус МП3-плеєра
		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF2B3540);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, 0xFF06B6D4);

		// Заголовок
		context.drawText(this.textRenderer, "МП3-ПЛЕЄР • БЕЗЛІМІТНЕ ЖИВЛЕННЯ", px + 14, py + 12, 0xFFE6EDF3, false);
		String radiusBadge = "Радіус: 28 м";
		context.drawText(
			this.textRenderer,
			radiusBadge,
			px + PANEL_W - 14 - this.textRenderer.getWidth(radiusBadge),
			py + 12,
			0xFF38BDF8,
			false
		);

		context.fill(px + 12, py + 27, px + PANEL_W - 12, py + 28, 0xFF222A33);

		// Контейнер списку треків
		int listX = px + LIST_X_OFF;
		int listY = py + LIST_Y_OFF;
		int listH = VISIBLE_ROWS * ROW_H + 4;
		context.fill(listX, listY, listX + LIST_W, listY + listH, 0xFF1E2630);
		context.fill(listX + 1, listY + 1, listX + LIST_W - 1, listY + listH - 1, 0xFF0B0F14);

		List<Mp3TrackCatalog.TrackEntry> tracks = Mp3TrackCatalog.TRACKS;
		int maxScroll = Math.max(0, tracks.size() - VISIBLE_ROWS);
		this.scrollOffset = MathHelper.clamp(this.scrollOffset, 0, maxScroll);

		for (int i = 0; i < VISIBLE_ROWS; i++) {
			int idx = this.scrollOffset + i;
			if (idx >= tracks.size()) {
				break;
			}
			Mp3TrackCatalog.TrackEntry track = tracks.get(idx);
			int rx = listX + 3;
			int ry = listY + 2 + i * ROW_H;
			int rw = LIST_W - 6;
			int rh = ROW_H - 2;

			boolean selected = track.id().equals(this.selectedTrackId);
			boolean livePlaying = this.playingBroadcast && track.id().equals(this.activeTrackId);
			boolean previewing = Mp3ClientAudioManager.isPreviewingTrack(track.id());
			boolean hover = isInside(mouseX, mouseY, rx, ry, rw, rh);

			int bg = selected ? 0xFF152936 : (hover ? 0xFF161D25 : 0xFF10151B);
			int border = selected ? 0xFF06B6D4 : (livePlaying ? 0xFF22C55E : 0xFF1E2732);
			context.fill(rx, ry, rx + rw, ry + rh, border);
			context.fill(rx + 1, ry + 1, rx + rw - 1, ry + rh - 1, bg);

			// Бейдж джерела [МОД] / [MC]
			int tagColor = track.isModTrack() ? 0xFFF59E0B : 0xFF38BDF8;
			String tag = "[" + track.categoryLabel() + "]";
			context.drawText(this.textRenderer, tag, rx + 6, ry + 5, tagColor, false);

			int titleColor = selected ? 0xFFFFFFFF : 0xFFCBD5E1;
			context.drawText(this.textRenderer, track.title(), rx + 42, ry + 5, titleColor, false);

			if (livePlaying) {
				String badge = "▶ ГРАЄ";
				context.drawText(this.textRenderer, badge, rx + rw - 6 - this.textRenderer.getWidth(badge), ry + 5, 0xFF4ADE80, false);
			} else if (previewing) {
				String badge = "ПРЕВ'Ю " + Mp3ClientAudioManager.getPreviewRemainingSeconds() + "с";
				context.drawText(this.textRenderer, badge, rx + rw - 6 - this.textRenderer.getWidth(badge), ry + 5, 0xFF22D3EE, false);
			}
		}

		// Кнопки прокрутки справа від списку
		int scrollX = listX + LIST_W + 4;
		int scrollW = 16;
		drawTacticalButton(context, scrollX, listY, scrollW, 20, "▲", mouseX, mouseY, 0xFF38BDF8);
		drawTacticalButton(context, scrollX, listY + listH - 20, scrollW, 20, "▼", mouseX, mouseY, 0xFF38BDF8);

		// Смужка індикатора позиції прокрутки
		int trackBarY = listY + 24;
		int trackBarH = Math.max(12, listH - 48);
		context.fill(scrollX + 6, trackBarY, scrollX + 10, trackBarY + trackBarH, 0xFF1B232D);
		if (maxScroll > 0) {
			int thumbH = Math.max(14, (trackBarH * VISIBLE_ROWS) / tracks.size());
			int thumbY = trackBarY + Math.round(((float) this.scrollOffset / maxScroll) * (trackBarH - thumbH));
			context.fill(scrollX + 5, thumbY, scrollX + 11, thumbY + thumbH, 0xFF06B6D4);
		}

		// Рядок стану під списком
		int statusY = listY + listH + 8;
		Mp3TrackCatalog.TrackEntry selectedEntry = Mp3TrackCatalog.byId(this.selectedTrackId);
		String selectedName = selectedEntry != null ? selectedEntry.title() : "—";
		context.drawText(this.textRenderer, "Обрано: " + selectedName, px + 14, statusY, 0xFF94A3B8, false);

		String liveStatus;
		int liveStatusColor;
		if (Mp3ClientAudioManager.isPreviewing()) {
			liveStatus = "Прев'ю (" + Mp3ClientAudioManager.getPreviewRemainingSeconds() + " с) — чуєте тільки ви";
			liveStatusColor = 0xFF22D3EE;
		} else if (this.playingBroadcast) {
			Mp3TrackCatalog.TrackEntry activeEntry = Mp3TrackCatalog.byId(this.activeTrackId);
			String activeTitle = activeEntry != null ? activeEntry.title() : this.activeTrackId;
			liveStatus = "Трансляція активна: " + activeTitle + " (чують усі в 28 м)";
			liveStatusColor = 0xFF4ADE80;
		} else {
			liveStatus = "Оберіть трек, прослухайте уривок та натисніть «Старт»";
			liveStatusColor = 0xFF64748B;
		}
		context.drawText(this.textRenderer, liveStatus, px + 14, statusY + 12, liveStatusColor, false);

		// Кнопки керування внизу
		int btnY = py + PANEL_H - 28;
		String previewLabel = Mp3ClientAudioManager.isPreviewingTrack(this.selectedTrackId) ? "Стоп прев'ю" : "Прев'ю (7с)";
		drawTacticalButton(context, px + 14, btnY, 84, 18, previewLabel, mouseX, mouseY, 0xFF06B6D4);
		drawTacticalButton(context, px + 104, btnY, 76, 18, "▶ Старт", mouseX, mouseY, 0xFF22C55E);
		drawTacticalButton(context, px + 186, btnY, 70, 18, "■ Стоп", mouseX, mouseY, 0xFFF59E0B);
		drawTacticalButton(context, px + PANEL_W - 76, btnY, 62, 18, "Закрити", mouseX, mouseY, 0xFFDC2626);
	}

	private void drawTacticalButton(
		DrawContext context,
		int bx,
		int by,
		int bw,
		int bh,
		String label,
		int mouseX,
		int mouseY,
		int accentColor
	) {
		boolean hover = isInside(mouseX, mouseY, bx, by, bw, bh);
		int border = hover ? accentColor : 0xFF2F3A46;
		int bg = hover ? 0xFF1F2730 : 0xFF12171D;
		int textCol = hover ? 0xFFFFFFFF : 0xFFCBD5E1;

		context.fill(bx, by, bx + bw, by + bh, border);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, bg);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + 2, hover ? accentColor : 0xFF222B35);
		int tw = this.textRenderer.getWidth(label);
		context.drawText(this.textRenderer, label, bx + (bw - tw) / 2, by + (bh - 8) / 2, textCol, false);
	}

	private static boolean isInside(double mx, double my, int x, int y, int w, int h) {
		return mx >= x && mx <= x + w && my >= y && my <= y + h;
	}

	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
		int maxScroll = Math.max(0, Mp3TrackCatalog.TRACKS.size() - VISIBLE_ROWS);
		if (verticalAmount > 0) {
			this.scrollOffset = MathHelper.clamp(this.scrollOffset - 1, 0, maxScroll);
			return true;
		}
		if (verticalAmount < 0) {
			this.scrollOffset = MathHelper.clamp(this.scrollOffset + 1, 0, maxScroll);
			return true;
		}
		return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}
		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int listX = px + LIST_X_OFF;
		int listY = py + LIST_Y_OFF;
		int listH = VISIBLE_ROWS * ROW_H + 4;
		int maxScroll = Math.max(0, Mp3TrackCatalog.TRACKS.size() - VISIBLE_ROWS);

		// Клік по списку треків
		List<Mp3TrackCatalog.TrackEntry> tracks = Mp3TrackCatalog.TRACKS;
		for (int i = 0; i < VISIBLE_ROWS; i++) {
			int idx = this.scrollOffset + i;
			if (idx >= tracks.size()) {
				break;
			}
			int rx = listX + 3;
			int ry = listY + 2 + i * ROW_H;
			int rw = LIST_W - 6;
			int rh = ROW_H - 2;
			if (isInside(mouseX, mouseY, rx, ry, rw, rh)) {
				this.selectedTrackId = tracks.get(idx).id();
				return true;
			}
		}

		// Кнопки прокрутки ▲ / ▼
		int scrollX = listX + LIST_W + 4;
		if (isInside(mouseX, mouseY, scrollX, listY, 16, 20)) {
			this.scrollOffset = MathHelper.clamp(this.scrollOffset - 1, 0, maxScroll);
			return true;
		}
		if (isInside(mouseX, mouseY, scrollX, listY + listH - 20, 16, 20)) {
			this.scrollOffset = MathHelper.clamp(this.scrollOffset + 1, 0, maxScroll);
			return true;
		}

		int btnY = py + PANEL_H - 28;
		// Прев'ю (7с)
		if (isInside(mouseX, mouseY, px + 14, btnY, 84, 18)) {
			if (Mp3ClientAudioManager.isPreviewingTrack(this.selectedTrackId)) {
				Mp3ClientAudioManager.stopPreview(this.client);
			} else {
				Mp3ClientAudioManager.startPreview(this.client, this.selectedTrackId);
			}
			return true;
		}
		// Старт
		if (isInside(mouseX, mouseY, px + 104, btnY, 76, 18)) {
			Mp3ClientAudioManager.stopPreview(this.client);
			this.playingBroadcast = true;
			this.activeTrackId = this.selectedTrackId;
			this.pendingSyncUntilMs = System.currentTimeMillis() + 300L;
			ClientPlayNetworking.send(new Mp3PlayerActionC2SPayload(Mp3PlayerActionC2SPayload.ACTION_START, this.selectedTrackId));
			return true;
		}
		// Стоп
		if (isInside(mouseX, mouseY, px + 186, btnY, 70, 18)) {
			Mp3ClientAudioManager.stopPreview(this.client);
			this.playingBroadcast = false;
			this.activeTrackId = "";
			this.pendingSyncUntilMs = System.currentTimeMillis() + 300L;
			ClientPlayNetworking.send(new Mp3PlayerActionC2SPayload(Mp3PlayerActionC2SPayload.ACTION_STOP, ""));
			return true;
		}
		// Закрити
		if (isInside(mouseX, mouseY, px + PANEL_W - 76, btnY, 62, 18)) {
			this.close();
			return true;
		}

		return super.mouseClicked(mouseX, mouseY, button);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/ClientBodyHealthState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyHealthState;
import com.minecu.health.BodyPart;
import com.minecu.registry.ModStatusEffects;
import net.minecraft.client.MinecraftClient;
import net.minecraft.util.math.MathHelper;

public class ClientBodyHealthState {
	private static final float[] HP = new float[BodyPart.COUNT];
	private static final int[] BLEED_LEVEL = new int[BodyPart.COUNT];
	private static final int[] BLEED_TICKS = new int[BodyPart.COUNT];
	private static float condition = 100.0F;
	private static final int[] LEG_TRAUMA_TYPE = new int[2];
	private static final int[] LEG_TRAUMA_TICKS = new int[2];
	private static final boolean[] LEG_SPLINTED = new boolean[2];
	private static float immunity = BodyPart.START_IMMUNITY;
	private static final float[] INFECTION = new float[BodyPart.COUNT];
	private static final float[] BLOCKED_MAX_HP = new float[BodyPart.COUNT];
	private static int confusedTicks = 0;
	private static int confusionMode = 0;
	private static boolean disorientationSynced = false;

	static {
		reset();
	}

	public static synchronized void reset() {
		for (int i = 0; i < BodyPart.COUNT; i++) {
			HP[i] = BodyPart.MAX_HP;
			BLEED_LEVEL[i] = 0;
			BLEED_TICKS[i] = 0;
			INFECTION[i] = 0.0F;
			BLOCKED_MAX_HP[i] = 0.0F;
		}
		condition = 100.0F;
		immunity = BodyPart.START_IMMUNITY;
		for (int i = 0; i < 2; i++) {
			LEG_TRAUMA_TYPE[i] = BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[i] = 0;
			LEG_SPLINTED[i] = false;
		}
		confusedTicks = 0;
		confusionMode = 0;
		disorientationSynced = false;
	}

	public static synchronized void applyTraumaEvent(int stumbleTicks, int newConfusedTicks, int mode) {
		if (stumbleTicks == 0 && newConfusedTicks == 0) {
			confusedTicks = 0;
			disorientationSynced = false;
			return;
		}
		if (newConfusedTicks > 0) {
			confusedTicks = Math.max(confusedTicks, newConfusedTicks);
			confusionMode = mode;
			disorientationSynced = false;
		}
	}

	public static synchronized void tickClient(MinecraftClient client) {
		if (client != null && client.player != null) {
			boolean hasEffect = client.player.hasStatusEffect(ModStatusEffects.DISORIENTATION);
			if (hasEffect) {
				disorientationSynced = true;
			} else if (disorientationSynced) {
				confusedTicks = 0;
				disorientationSynced = false;
			}
		}
		if (confusedTicks > 0) {
			confusedTicks--;
		}
	}

	public static synchronized boolean isControlsConfused() {
		return confusedTicks > 0;
	}

	public static synchronized int getConfusionMode() {
		return confusionMode;
	}

	public static synchronized void update(
		float[] hp,
		int[] bleedLevel,
		int[] bleedTicks,
		float nextCondition,
		int[] legTraumaType,
		int[] legTraumaTicks,
		boolean[] legSplinted,
		float nextImmunity,
		float[] infection,
		float[] blockedMaxHp
	) {
		for (int i = 0; i < BodyPart.COUNT; i++) {
			HP[i] = i < hp.length ? MathHelper.clamp(hp[i], 0.0F, BodyPart.MAX_HP) : BodyPart.MAX_HP;
			BLEED_LEVEL[i] = i < bleedLevel.length ? MathHelper.clamp(bleedLevel[i], 0, BodyPart.MAX_BLEED_LEVEL) : 0;
			BLEED_TICKS[i] = i < bleedTicks.length ? Math.max(0, bleedTicks[i]) : 0;
			INFECTION[i] = (infection != null && i < infection.length) ? MathHelper.clamp(infection[i], 0.0F, BodyPart.MAX_HP) : 0.0F;
			BLOCKED_MAX_HP[i] = (blockedMaxHp != null && i < blockedMaxHp.length) ? MathHelper.clamp(blockedMaxHp[i], 0.0F, BodyPart.MAX_HP) : 0.0F;
		}
		condition = MathHelper.clamp(nextCondition, 0.0F, 100.0F);
		immunity = MathHelper.clamp(nextImmunity, 0.0F, BodyPart.MAX_IMMUNITY);
		for (int i = 0; i < 2; i++) {
			LEG_TRAUMA_TYPE[i] = (legTraumaType != null && i < legTraumaType.length) ? legTraumaType[i] : BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[i] = (legTraumaTicks != null && i < legTraumaTicks.length) ? Math.max(0, legTraumaTicks[i]) : 0;
			LEG_SPLINTED[i] = legSplinted != null && i < legSplinted.length && legSplinted[i];
		}
	}

	public static synchronized void clearDisplacementOptimistic(int legIndex) {
		if (legIndex >= 0 && legIndex < 2 && LEG_TRAUMA_TYPE[legIndex] == BodyHealthState.TRAUMA_DISPLACEMENT) {
			LEG_TRAUMA_TYPE[legIndex] = BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[legIndex] = 0;
			LEG_SPLINTED[legIndex] = false;
		}
	}

	public static synchronized void applySplintOptimistic(int legIndex, boolean medical) {
		if (legIndex < 0 || legIndex > 1 || LEG_TRAUMA_TYPE[legIndex] == BodyHealthState.TRAUMA_NONE) {
			return;
		}
		int instantThreshold = medical ? 7200 : 3600;
		int divisor = medical ? 6 : 4;
		if (LEG_TRAUMA_TICKS[legIndex] <= instantThreshold) {
			LEG_TRAUMA_TYPE[legIndex] = BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[legIndex] = 0;
			LEG_SPLINTED[legIndex] = false;
		} else {
			LEG_TRAUMA_TICKS[legIndex] = Math.max(1, LEG_TRAUMA_TICKS[legIndex] / divisor);
			LEG_SPLINTED[legIndex] = true;
		}
	}

	public static synchronized float[] copyHp() {
		return HP.clone();
	}

	public static synchronized int[] copyBleedLevel() {
		return BLEED_LEVEL.clone();
	}

	public static synchronized int[] copyBleedTicks() {
		return BLEED_TICKS.clone();
	}

	public static synchronized float getCondition() {
		return condition;
	}

	public static synchronized int getLegTraumaType(int legIndex) {
		return (legIndex >= 0 && legIndex < 2) ? LEG_TRAUMA_TYPE[legIndex] : BodyHealthState.TRAUMA_NONE;
	}

	public static synchronized int getLegTraumaTicks(int legIndex) {
		return (legIndex >= 0 && legIndex < 2) ? LEG_TRAUMA_TICKS[legIndex] : 0;
	}

	public static synchronized boolean isLegSplinted(int legIndex) {
		return legIndex >= 0 && legIndex < 2 && LEG_SPLINTED[legIndex];
	}

	public static synchronized int getLegTraumaType(BodyPart part) {
		int idx = legIndexForPart(part);
		return idx >= 0 ? LEG_TRAUMA_TYPE[idx] : BodyHealthState.TRAUMA_NONE;
	}

	public static synchronized int getLegTraumaTicks(BodyPart part) {
		int idx = legIndexForPart(part);
		return idx >= 0 ? LEG_TRAUMA_TICKS[idx] : 0;
	}

	public static synchronized boolean isLegSplinted(BodyPart part) {
		int idx = legIndexForPart(part);
		return idx >= 0 && LEG_SPLINTED[idx];
	}

	public static int legIndexForPart(BodyPart part) {
		if (part == BodyPart.LEFT_LEG) return 0;
		if (part == BodyPart.RIGHT_LEG) return 1;
		return -1;
	}

	public static synchronized float getHp(BodyPart part) {
		return part == null ? BodyPart.MAX_HP : HP[part.ordinal()];
	}

	public static synchronized int getBleedLevel(BodyPart part) {
		return part == null ? 0 : BLEED_LEVEL[part.ordinal()];
	}

	public static synchronized int getBleedTicks(BodyPart part) {
		return part == null ? 0 : BLEED_TICKS[part.ordinal()];
	}

	public static synchronized float getOverallConditionRatio() {
		if (HP[BodyPart.HEAD.ordinal()] <= 0.0F || HP[BodyPart.TORSO.ordinal()] <= 0.0F) {
			return 0.0F;
		}
		float sum = 0.0F;
		for (float v : HP) {
			sum += v;
		}
		return MathHelper.clamp(sum / (BodyPart.COUNT * BodyPart.MAX_HP), 0.0F, 1.0F);
	}

	public static synchronized int getTotalPercent() {
		return Math.round(getOverallConditionRatio() * 100.0F);
	}

	public static synchronized int getBleedingPartCount() {
		int count = 0;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (BLEED_LEVEL[i] > 0 && BLEED_TICKS[i] > 0) {
				count++;
			}
		}
		return count;
	}

	public static synchronized float getImmunity() {
		return immunity;
	}

	public static synchronized float[] copyBlockedMaxHp() {
		return BLOCKED_MAX_HP.clone();
	}

	public static synchronized float getBlockedMaxHp(BodyPart part) {
		return part == null ? 0.0F : BLOCKED_MAX_HP[part.ordinal()];
	}

	public static synchronized float getEffectiveMaxHp(BodyPart part) {
		return part == null ? BodyPart.MAX_HP : Math.max(0.0F, BodyPart.MAX_HP - BLOCKED_MAX_HP[part.ordinal()]);
	}

	// Стадія 1 (<25%) ЗАВЖДИ прихована на клієнтському UI
	public static synchronized float[] copyVisibleInfection() {
		float[] out = new float[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			out[i] = INFECTION[i] >= BodyPart.INFECTION_STAGE2_MIN ? INFECTION[i] : 0.0F;
		}
		return out;
	}

	public static synchronized float getVisibleInfection(BodyPart part) {
		if (part == null) {
			return 0.0F;
		}
		float val = INFECTION[part.ordinal()];
		return val >= BodyPart.INFECTION_STAGE2_MIN ? val : 0.0F;
	}

	public static synchronized int getVisibleInfectedPartCount() {
		int count = 0;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (INFECTION[i] >= BodyPart.INFECTION_STAGE2_MIN) {
				count++;
			}
		}
		return count;
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/BodySilhouetteRenderer.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyPart;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.util.math.MathHelper;

public class BodySilhouetteRenderer {
	public record PartBox(BodyPart part, int x, int y, int w, int h) {
		public boolean contains(double mx, double my) {
			return mx >= this.x && mx <= this.x + this.w && my >= this.y && my <= this.y + this.h;
		}
	}

	public static PartBox[] getBoxes(int centerX, int topY, float scale) {
		return new PartBox[]{
			new PartBox(BodyPart.HEAD, centerX - Math.round(9 * scale), topY, Math.round(18 * scale), Math.round(18 * scale)),
			new PartBox(BodyPart.TORSO, centerX - Math.round(10 * scale), topY + Math.round(20 * scale), Math.round(20 * scale), Math.round(32 * scale)),
			new PartBox(BodyPart.RIGHT_ARM, centerX - Math.round(20 * scale), topY + Math.round(20 * scale), Math.round(8 * scale), Math.round(30 * scale)),
			new PartBox(BodyPart.LEFT_ARM, centerX + Math.round(12 * scale), topY + Math.round(20 * scale), Math.round(8 * scale), Math.round(30 * scale)),
			new PartBox(BodyPart.RIGHT_LEG, centerX - Math.round(10 * scale), topY + Math.round(54 * scale), Math.round(9 * scale), Math.round(34 * scale)),
			new PartBox(BodyPart.LEFT_LEG, centerX + Math.round(1 * scale), topY + Math.round(54 * scale), Math.round(9 * scale), Math.round(34 * scale))
		};
	}

	public static BodyPart hitTest(double mouseX, double mouseY, int centerX, int topY, float scale) {
		for (PartBox box : getBoxes(centerX, topY, scale)) {
			if (box.contains(mouseX, mouseY)) {
				return box.part();
			}
		}
		return null;
	}

	public static void draw(
		DrawContext context,
		int centerX,
		int topY,
		float scale,
		float[] hp,
		int[] bleedLevel,
		BodyPart selected,
		BodyPart hovered,
		long timeMs
	) {
		draw(context, centerX, topY, scale, hp, bleedLevel, selected, hovered, timeMs, false);
	}

	public static void draw(
		DrawContext context,
		int centerX,
		int topY,
		float scale,
		float[] hp,
		int[] bleedLevel,
		BodyPart selected,
		BodyPart hovered,
		long timeMs,
		boolean masked
	) {
		draw(context, centerX, topY, scale, hp, bleedLevel, selected, hovered, timeMs, masked, null, null);
	}

	public static void draw(
		DrawContext context,
		int centerX,
		int topY,
		float scale,
		float[] hp,
		int[] bleedLevel,
		BodyPart selected,
		BodyPart hovered,
		long timeMs,
		boolean masked,
		int[] legTraumaType,
		boolean[] legSplinted
	) {
		draw(context, centerX, topY, scale, hp, bleedLevel, selected, hovered, timeMs, masked, legTraumaType, legSplinted, null, null);
	}

	public static void draw(
		DrawContext context,
		int centerX,
		int topY,
		float scale,
		float[] hp,
		int[] bleedLevel,
		BodyPart selected,
		BodyPart hovered,
		long timeMs,
		boolean masked,
		int[] legTraumaType,
		boolean[] legSplinted,
		float[] blockedMaxHp,
		float[] visibleInfection
	) {
		boolean pulse = ((timeMs / 280L) % 2L) == 0L;
		for (PartBox box : getBoxes(centerX, topY, scale)) {
			int idx = box.part().ordinal();
			float partHp = idx < hp.length ? hp[idx] : BodyPart.MAX_HP;
			int bleed = idx < bleedLevel.length ? bleedLevel[idx] : 0;
			int legIdx = ClientBodyHealthState.legIndexForPart(box.part());
			int legTrauma = (legIdx >= 0 && legTraumaType != null && legIdx < legTraumaType.length) ? legTraumaType[legIdx] : 0;
			boolean splinted = legIdx >= 0 && legSplinted != null && legIdx < legSplinted.length && legSplinted[legIdx];
			float blocked = (blockedMaxHp != null && idx < blockedMaxHp.length) ? blockedMaxHp[idx] : 0.0F;
			float visInf = (visibleInfection != null && idx < visibleInfection.length) ? visibleInfection[idx] : 0.0F;
			int infStage = BodyPart.infectionStage(visInf);
			boolean isSelected = box.part() == selected;
			boolean isHovered = box.part() == hovered;

			int borderColor;
			if (isSelected) {
				borderColor = 0xFFF59E0B;
			} else if (!masked && bleed > 0) {
				borderColor = pulse ? 0xFFEF4444 : 0xFF991B1B;
			} else if (!masked && infStage >= 3) {
				borderColor = pulse ? 0xFFA3E635 : 0xFF4D7C0F;
			} else if (!masked && infStage == 2) {
				borderColor = pulse ? 0xFF84CC16 : 0xFF3F6212;
			} else if (!masked && legTrauma == 2) {
				borderColor = splinted ? 0xFF14B8A6 : (pulse ? 0xFFEF4444 : 0xFFB91C1C);
			} else if (!masked && legTrauma == 1) {
				borderColor = splinted ? 0xFF14B8A6 : (pulse ? 0xFFF59E0B : 0xFFB45309);
			} else if (isHovered) {
				borderColor = 0xFFCBD5E1;
			} else {
				borderColor = masked ? 0xFF475569 : 0xFF2B3540;
			}

			context.fill(box.x(), box.y(), box.x() + box.w(), box.y() + box.h(), borderColor);
			context.fill(box.x() + 1, box.y() + 1, box.x() + box.w() - 1, box.y() + box.h() - 1, 0xFF101419);

			int innerH = Math.max(1, box.h() - 2);
			if (masked) {
				context.fill(box.x() + 1, box.y() + 1, box.x() + box.w() - 1, box.y() + box.h() - 1, 0xFF2A3441);
				continue;
			}
			float ratio = MathHelper.clamp(partHp / BodyPart.MAX_HP, 0.0F, 1.0F);
			int fillH = Math.round(innerH * ratio);
			int fillColor = colorForRatio(ratio);

			if (fillH > 0) {
				int fy1 = box.y() + box.h() - 1 - fillH;
				int fy2 = box.y() + box.h() - 1;
				context.fill(box.x() + 1, fy1, box.x() + box.w() - 1, fy2, fillColor);
				context.fill(box.x() + 1, fy1, box.x() + box.w() - 1, fy1 + 1, 0x33FFFFFF);
			}

			// Червона полоска втраченого максимального HP (згори вниз)
			if (blocked > 0.5F) {
				float blkRatio = MathHelper.clamp(blocked / BodyPart.MAX_HP, 0.0F, 1.0F);
				int blkH = Math.max(1, Math.round(innerH * blkRatio));
				int by1 = box.y() + 1;
				int by2 = Math.min(box.y() + box.h() - 1, by1 + blkH);
				context.fill(box.x() + 1, by1, box.x() + box.w() - 1, by2, 0xFF7F1D1D);
				context.fill(box.x() + 1, by2 - 1, box.x() + box.w() - 1, by2, 0xFFDC2626);
			}

			if (legTrauma > 0) {
				int midY = box.y() + box.h() / 2;
				int crackCol = legTrauma == 2 ? 0xFFEF4444 : 0xFFF59E0B;
				context.fill(box.x() + 1, midY - 1, box.x() + box.w() - 1, midY + 1, crackCol);
				if (splinted) {
					context.fill(box.x() + 1, box.y() + 3, box.x() + 2, box.y() + box.h() - 3, 0xFF2DD4BF);
					context.fill(box.x() + box.w() - 2, box.y() + 3, box.x() + box.w() - 1, box.y() + box.h() - 3, 0xFF2DD4BF);
				}
			}

			if (infStage >= 2) {
				int ix = box.x() + Math.max(2, box.w() - 4);
				int iy = box.y() + 3;
				fillCircle(context, ix, iy, Math.max(1.4F, 1.2F * scale), 0xFF1A2E05);
				fillCircle(context, ix, iy, Math.max(0.9F, 0.85F * scale), pulse ? 0xFFA3E635 : 0xFF65A30D);
			}

			if (bleed > 0) {
				int cx = box.x() + box.w() / 2;
				int cy = box.y() + box.h() / 2;
				int dotR = Math.max(2, Math.round(1.6F * scale + bleed * 0.4F));
				fillCircle(context, cx, cy, dotR + 1, 0xFF450A0A);
				fillCircle(context, cx, cy, dotR, pulse ? 0xFFF87171 : 0xFFDC2626);
			}
		}
	}

	public static int colorForRatio(float ratio) {
		if (ratio <= 0.001F) {
			return 0xFF3A1D22;
		}
		if (ratio >= 0.75F) {
			return 0xFF22C55E;
		}
		if (ratio >= 0.45F) {
			return 0xFFEAB308;
		}
		if (ratio >= 0.20F) {
			return 0xFFF97316;
		}
		return 0xFFDC2626;
	}

	public static void fillCircle(DrawContext context, int cx, int cy, float radius, int color) {
		if (radius <= 0.4F) {
			return;
		}
		int r = Math.round(radius);
		float rSq = radius * radius;
		for (int dy = -r; dy <= r; dy++) {
			float rem = rSq - dy * dy;
			if (rem < 0.0F) {
				continue;
			}
			int dx = (int) Math.floor(Math.sqrt(rem));
			context.fill(cx - dx, cy + dy, cx + dx + 1, cy + dy + 1, color);
		}
	}

	public static void drawRing(DrawContext context, int cx, int cy, float radius, float thickness, int color, int segments) {
		double step = (Math.PI * 2.0) / Math.max(12, segments);
		for (int i = 0; i < segments; i++) {
			double a = i * step;
			int px = cx + (int) Math.round(Math.cos(a) * radius);
			int py = cy + (int) Math.round(Math.sin(a) * radius);
			int half = Math.max(0, Math.round(thickness * 0.5F));
			context.fill(px - half, py - half, px + half + 1, py + half + 1, color);
		}
	}

	public static void drawArc(DrawContext context, int cx, int cy, float radius, float startAngle, float sweepAngle, float thickness, int color) {
		int steps = Math.max(6, (int) Math.ceil(Math.abs(sweepAngle) * radius * 0.45F));
		for (int i = 0; i <= steps; i++) {
			float t = (float) i / (float) steps;
			double a = startAngle + sweepAngle * t;
			int px = cx + (int) Math.round(Math.cos(a) * radius);
			int py = cy + (int) Math.round(Math.sin(a) * radius);
			int half = Math.max(1, Math.round(thickness * 0.5F));
			context.fill(px - half, py - half, px + half + 1, py + half + 1, color);
		}
	}

	public static void drawBloodDrop(DrawContext context, int cx, int cy, float radius, long timeMs) {
		if (radius <= 0.6F) {
			return;
		}
		float pulse = 1.0F + 0.05F * (float) Math.sin(timeMs * 0.008);
		float r = radius * pulse;
		int bulbCy = cy + Math.round(r * 0.25F);
		float bulbR = r * 0.68F;

		// Темна обводка краплі
		fillCircle(context, cx, bulbCy, bulbR + 1.5F, 0xFF450A0A);
		int tipHeight = Math.max(3, Math.round(r * 1.15F));
		int tipTop = bulbCy - tipHeight;
		for (int y = tipTop; y <= bulbCy; y++) {
			float p = (float) (y - tipTop) / Math.max(1.0F, (float) tipHeight);
			int hw = Math.max(0, Math.round(p * (bulbR + 1.0F)));
			context.fill(cx - hw, y, cx + hw + 1, y + 1, 0xFF450A0A);
		}

		// Основний насичено-червоний об'єм краплі
		fillCircle(context, cx, bulbCy, bulbR, 0xFFDC2626);
		for (int y = tipTop + 1; y <= bulbCy; y++) {
			float p = (float) (y - tipTop) / Math.max(1.0F, (float) tipHeight);
			int hw = Math.max(0, Math.round(p * Math.max(0.0F, bulbR - 0.6F)));
			context.fill(cx - hw, y, cx + hw + 1, y + 1, 0xFFDC2626);
		}

		// Блік зверху зліва
		int hlX = cx - Math.max(1, Math.round(bulbR * 0.35F));
		int hlY = bulbCy - Math.max(1, Math.round(bulbR * 0.15F));
		fillCircle(context, hlX, hlY, Math.max(1.0F, bulbR * 0.25F), 0xFFFCA5A5);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/BandageWrapScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyPart;
import com.minecu.item.CrudeBandageItem;
import com.minecu.network.BandageWrapC2SPayload;
import com.minecu.network.CloseMedicalInspectC2SPayload;
import com.minecu.network.TargetMedicalActionC2SPayload;
import com.minecu.registry.ModStatusEffects;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.item.ItemStack;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Hand;
import net.minecraft.util.math.MathHelper;

import java.util.UUID;

public class BandageWrapScreen extends Screen {
	private enum Stage {
		SELECT_LIMB,
		WRAP_MINIGAME
	}

	private static final int PANEL_W = 344;
	private static final int PANEL_H = 224;
	private static final int BTN_W = 68;
	private static final int BTN_H = 16;

	private final int handIndex;
	private final UUID targetUuid;
	private final String targetName;
	private final int slotIndex;
	private final Screen returnScreen;
	private Stage stage = Stage.SELECT_LIMB;
	private BodyPart selectedPart = BodyPart.TORSO;
	private BodyPart hoveredPart = null;

	// Стан міні-гри намотування
	private float orbitAngle = (float) (-Math.PI / 2.0);
	private float lastPointerAngle = 0.0F;
	private boolean dragging = false;
	private float accumulatedRadians = 0.0F;
	private float requiredRadians = (float) (Math.PI * 5.0);
	private int estimatedCost = 18;
	private float lastSoundRadians = 0.0F;
	private int initialBleedLevel = 1;
	private int initialBleedTicks = 600;

	public BandageWrapScreen(int handIndex) {
		super(Text.translatable("gui.mine_cu.bandage.title"));
		this.handIndex = handIndex;
		this.targetUuid = null;
		this.targetName = "";
		this.slotIndex = -1;
		this.returnScreen = null;
	}

	public BandageWrapScreen(UUID targetUuid, String targetName, int slotIndex, BodyPart initialPart, Screen returnScreen) {
		super(Text.translatable("gui.mine_cu.bandage.title"));
		this.handIndex = 0;
		this.targetUuid = targetUuid;
		this.targetName = targetName == null ? "" : targetName;
		this.slotIndex = slotIndex;
		this.returnScreen = returnScreen;
		if (initialPart != null) {
			startMinigameFor(initialPart);
		}
	}

	public boolean isTargetMode() {
		return this.targetUuid != null;
	}

	private int getBleedLevelFor(BodyPart part) {
		return this.targetUuid != null
			? ClientMedicalInspectState.getBleedLevel(part)
			: ClientBodyHealthState.getBleedLevel(part);
	}

	private int getBleedTicksFor(BodyPart part) {
		return this.targetUuid != null
			? ClientMedicalInspectState.getBleedTicks(part)
			: ClientBodyHealthState.getBleedTicks(part);
	}

	private float[] copyHpForDisplay() {
		return this.targetUuid != null ? ClientMedicalInspectState.copyHp() : ClientBodyHealthState.copyHp();
	}

	private int[] copyBleedLevelForDisplay() {
		return this.targetUuid != null ? ClientMedicalInspectState.copyBleedLevel() : ClientBodyHealthState.copyBleedLevel();
	}

	private int[] copyBleedTicksForDisplay() {
		return this.targetUuid != null ? ClientMedicalInspectState.copyBleedTicks() : ClientBodyHealthState.copyBleedTicks();
	}

	private ItemStack getBandageStack() {
		MinecraftClient mc = this.client != null ? this.client : MinecraftClient.getInstance();
		if (mc == null || mc.player == null) {
			return ItemStack.EMPTY;
		}
		ItemStack stack;
		if (this.targetUuid != null) {
			if (this.slotIndex == 40) {
				stack = mc.player.getOffHandStack();
			} else if (this.slotIndex >= 0 && this.slotIndex < 6) {
				stack = mc.player.getInventory().getStack(this.slotIndex);
			} else {
				stack = ItemStack.EMPTY;
			}
		} else {
			Hand hand = this.handIndex == 1 ? Hand.OFF_HAND : Hand.MAIN_HAND;
			stack = mc.player.getStackInHand(hand);
		}
		return stack.getItem() instanceof CrudeBandageItem ? stack : ItemStack.EMPTY;
	}

	private int getRemainingDurability() {
		ItemStack stack = getBandageStack();
		if (stack.isEmpty()) {
			return 0;
		}
		return Math.max(0, stack.getMaxDamage() - stack.getDamage());
	}

	private int getMaxDurability() {
		ItemStack stack = getBandageStack();
		if (stack.isEmpty()) {
			return 100;
		}
		return Math.max(1, stack.getMaxDamage());
	}

	private boolean isLeatherBandage() {
		ItemStack stack = getBandageStack();
		return stack.getItem() instanceof CrudeBandageItem bandage && bandage.isLeather();
	}

	private void startMinigameFor(BodyPart part) {
		int bleedLevel = getBleedLevelFor(part);
		int bleedTicks = getBleedTicksFor(part);
		if (bleedLevel <= 0 || bleedTicks <= 0) {
			return;
		}
		ItemStack stack = getBandageStack();
		float wrapMult = stack.getItem() instanceof CrudeBandageItem bandage ? bandage.getWrapMultiplier() : 1.0F;
		float costMult = stack.getItem() instanceof CrudeBandageItem bandage ? bandage.getCostMultiplier() : 1.0F;

		this.selectedPart = part;
		this.initialBleedLevel = bleedLevel;
		this.initialBleedTicks = bleedTicks;
		float timeFactor = MathHelper.clamp(bleedTicks / 2400.0F, 0.25F, 1.0F);
		this.requiredRadians = (1.8F + bleedLevel * 0.42F) * (0.80F + 0.30F * timeFactor) * (float) (Math.PI * 2.0) * wrapMult;
		int baseCost = MathHelper.clamp(8 + bleedLevel * 3 + Math.round(timeFactor * 8.0F), 10, 46);
		this.estimatedCost = Math.max(10, Math.round(baseCost * costMult));
		this.accumulatedRadians = 0.0F;
		this.lastSoundRadians = 0.0F;
		this.orbitAngle = (float) (-Math.PI / 2.0);
		this.dragging = false;
		this.stage = Stage.WRAP_MINIGAME;
	}

	@Override
	public void close() {
		if (this.targetUuid != null) {
			ClientPlayNetworking.send(new CloseMedicalInspectC2SPayload());
		}
		super.close();
	}

	private void returnToInspectOrSelector() {
		this.dragging = false;
		if (this.returnScreen != null && this.client != null) {
			if (this.returnScreen instanceof PlayerMedicalInspectScreen inspectScreen) {
				inspectScreen.onResumeFromBandage();
			}
			this.client.setScreen(this.returnScreen);
			return;
		}
		this.stage = Stage.SELECT_LIMB;
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		// У 1.21.1 super.render викликає renderBackground, тому спершу фон, а потім наша панель!
		super.render(context, mouseX, mouseY, delta);

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		long now = System.currentTimeMillis();
		int remainingDurability = getRemainingDurability();

		// Темний тактичний корпус
		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF2B3540);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, 0xFFDC2626);

		// Заголовок + індикатор міцності бинта
		String title;
		if (this.stage == Stage.SELECT_LIMB) {
			title = "МЕДИЧНИЙ ОГЛЯД: ОБЕРІТЬ ЧАСТИНУ ТІЛА";
		} else if (this.targetUuid != null && !this.targetName.isEmpty()) {
			title = "ПЕРЕБИНТУВАННЯ (" + this.targetName + "): " + this.selectedPart.displayNameUk.toUpperCase();
		} else {
			title = "ПЕРЕБИНТУВАННЯ: " + this.selectedPart.displayNameUk.toUpperCase();
		}
		context.drawText(this.textRenderer, title, px + 14, py + 12, 0xFFE6EDF3, false);

		int maxDurability = getMaxDurability();
		boolean leather = isLeatherBandage();
		String durText = String.format("%s: %d / %d", leather ? "Шкір. бинт" : "Бинт", remainingDurability, maxDurability);
		int durColor = remainingDurability > Math.round(maxDurability * 0.30F)
			? 0xFFCBD5E1
			: (remainingDurability > Math.round(maxDurability * 0.12F) ? 0xFFF59E0B : 0xFFEF4444);
		context.drawText(this.textRenderer, durText, px + PANEL_W - 14 - this.textRenderer.getWidth(durText), py + 12, durColor, false);

		context.fill(px + 12, py + 26, px + PANEL_W - 12, py + 27, 0xFF222A33);

		if (this.stage == Stage.SELECT_LIMB) {
			renderLimbSelector(context, px, py, mouseX, mouseY, now);
		} else {
			renderWrapMinigame(context, px, py, mouseX, mouseY, now, remainingDurability);
		}

		// Кастомні тактичні кнопки (без ванільної сірої ButtonWidget)
		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;
		drawTacticalButton(context, closeX, btnY, BTN_W, BTN_H, "Закрити", mouseX, mouseY, 0xFFDC2626);

		if (this.stage == Stage.WRAP_MINIGAME) {
			int backX = px + 12;
			drawTacticalButton(context, backX, btnY, BTN_W, BTN_H, "← Назад", mouseX, mouseY, 0xFFD97706);
		}
	}

	private void drawTacticalButton(
		DrawContext context,
		int bx,
		int by,
		int bw,
		int bh,
		String label,
		int mouseX,
		int mouseY,
		int accentColor
	) {
		boolean hover = isInside(mouseX, mouseY, bx, by, bw, bh);
		int border = hover ? accentColor : 0xFF2F3A46;
		int bg = hover ? 0xFF1F2730 : 0xFF12171D;
		int textCol = hover ? 0xFFFFFFFF : 0xFFCBD5E1;

		context.fill(bx, by, bx + bw, by + bh, border);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, bg);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + 2, hover ? accentColor : 0xFF222B35);
		int tw = this.textRenderer.getWidth(label);
		context.drawText(this.textRenderer, label, bx + (bw - tw) / 2, by + (bh - 8) / 2, textCol, false);
	}

	private static boolean isInside(double mx, double my, int x, int y, int w, int h) {
		return mx >= x && mx <= x + w && my >= y && my <= y + h;
	}

	private void renderLimbSelector(DrawContext context, int px, int py, int mouseX, int mouseY, long now) {
		float[] hp = copyHpForDisplay();
		int[] bleedLevel = copyBleedLevelForDisplay();
		int[] bleedTicks = copyBleedTicksForDisplay();

		// Ліва зона з силуетом
		int silBoxX = px + 12;
		int silBoxY = py + 34;
		int silBoxW = 114;
		int silBoxH = 154;
		context.fill(silBoxX, silBoxY, silBoxX + silBoxW, silBoxY + silBoxH, 0xFF202730);
		context.fill(silBoxX + 1, silBoxY + 1, silBoxX + silBoxW - 1, silBoxY + silBoxH - 1, 0xFF0C1014);

		boolean masked = !this.isTargetMode() && this.client != null && this.client.player != null
			&& this.client.player.hasStatusEffect(ModStatusEffects.NUMBNESS);

		int silCenterX = silBoxX + silBoxW / 2;
		int silTopY = silBoxY + 12;
		float silScale = 1.38F;
		this.hoveredPart = BodySilhouetteRenderer.hitTest(mouseX, mouseY, silCenterX, silTopY, silScale);

		BodySilhouetteRenderer.draw(context, silCenterX, silTopY, silScale, hp, bleedLevel, null, this.hoveredPart, now, masked);
		context.drawCenteredTextWithShadow(this.textRenderer, "Клік по тілу", silCenterX, silBoxY + silBoxH - 13, 0xFF7D8792);

		// Права зона: 6 карток частин тіла
		int listX = px + 134;
		int listW = PANEL_W - 146;
		int rowH = 24;
		int gap = 2;

		boolean anyBleeding = false;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			BodyPart part = BodyPart.byIndex(i);
			int ry = py + 34 + i * (rowH + gap);
			boolean hover = mouseX >= listX && mouseX <= listX + listW && mouseY >= ry && mouseY <= ry + rowH;
			int lvl = bleedLevel[i];
			int ticks = bleedTicks[i];
			boolean bleeding = lvl > 0 && ticks > 0;
			if (bleeding) {
				anyBleeding = true;
			}

			int border = (!masked && bleeding) ? (hover ? 0xFFF87171 : 0xFF991B1B) : (hover ? 0xFF475569 : 0xFF202730);
			int bg = (!masked && bleeding) ? (hover ? 0xFF2B1215 : 0xFF1E0E10) : 0xFF0E1216;
			context.fill(listX, ry, listX + listW, ry + rowH, border);
			context.fill(listX + 1, ry + 1, listX + listW - 1, ry + rowH - 1, bg);

			context.drawText(this.textRenderer, part.displayNameUk, listX + 7, ry + 4, 0xFFE6EDF3, false);

			String hpTxt = masked ? "?? / 100" : String.format("%.0f / 100", hp[i]);
			context.drawText(this.textRenderer, hpTxt, listX + 7, ry + 14, masked ? 0xFF64748B : 0xFF9AA5B1, false);

			// Міні-смужка HP
			int barX = listX + 68;
			int barY = ry + 15;
			int barW = 54;
			context.fill(barX, barY, barX + barW, barY + 4, 0xFF1A2026);
			if (masked) {
				context.fill(barX, barY, barX + barW, barY + 4, 0xFF2B3540);
			} else {
				int fillW = Math.round(barW * MathHelper.clamp(hp[i] / BodyPart.MAX_HP, 0.0F, 1.0F));
				if (fillW > 0) {
					context.fill(barX, barY, barX + fillW, barY + 4, BodySilhouetteRenderer.colorForRatio(hp[i] / BodyPart.MAX_HP));
				}
			}

			// Статус кровотечі справа
			if (masked) {
				String unk = "Приховано";
				int uw = this.textRenderer.getWidth(unk);
				context.drawText(this.textRenderer, unk, listX + listW - uw - 7, ry + 8, 0xFF64748B, false);
			} else if (bleeding) {
				String badge = String.format("КРОВ %s (%dс)", roman(lvl), Math.max(1, ticks / 20));
				int bw = this.textRenderer.getWidth(badge);
				context.drawText(this.textRenderer, badge, listX + listW - bw - 7, ry + 8, 0xFFFCA5A5, false);
			} else {
				String ok = "Норма";
				int ow = this.textRenderer.getWidth(ok);
				context.drawText(this.textRenderer, ok, listX + listW - ow - 7, ry + 8, 0xFF64748B, false);
			}
		}

		String hint = masked
			? "Оніміння: стан кінцівок приховано (перевіряй кліком)"
			: (anyBleeding
				? "Обери частину з кровотечею для перебинтування"
				: "Кровотеч немає — перебинтування не потрібне");
		int hintColor = masked ? 0xFF94A3B8 : (anyBleeding ? 0xFFF59E0B : 0xFF8B949E);
		context.drawText(this.textRenderer, hint, px + 14, py + PANEL_H - 22, hintColor, false);
	}

	private void renderWrapMinigame(DrawContext context, int px, int py, int mouseX, int mouseY, long now, int remainingDurability) {
		int cx = px + PANEL_W / 2;
		int cy = py + 114;
		int limbR = 42;
		int orbitR = 72;

		float wrapProgress = MathHelper.clamp(this.accumulatedRadians / Math.max(0.1F, this.requiredRadians), 0.0F, 1.0F);
		int liveLevel = Math.max(1, getBleedLevelFor(this.selectedPart));
		int liveTicks = getBleedTicksFor(this.selectedPart);
		int displayLevel = liveTicks > 0 ? liveLevel : this.initialBleedLevel;
		int displayTicks = liveTicks > 0 ? liveTicks : this.initialBleedTicks;

		// Інструкція зверху
		String guide = "Затисни ЛКМ на бинті та обертай по колу навколо кінцівки";
		context.drawCenteredTextWithShadow(this.textRenderer, guide, cx, py + 32, 0xFFCBD5E1);

		// Орбітальна напрямна доріжка
		BodySilhouetteRenderer.drawRing(context, cx, cy, orbitR, 1.2F, this.dragging ? 0xFF475569 : 0xFF28323D, 52);

		// Напрямні стрілки обертання
		context.drawText(this.textRenderer, "↻", cx + orbitR + 8, cy - 4, 0xFF64748B, false);
		context.drawText(this.textRenderer, "↺", cx - orbitR - 16, cy - 4, 0xFF64748B, false);

		// Центральне коло кінцівки
		BodySilhouetteRenderer.fillCircle(context, cx, cy, limbR + 2, 0xFF2A343E);
		BodySilhouetteRenderer.fillCircle(context, cx, cy, limbR, 0xFF11161C);

		boolean leather = isLeatherBandage();
		int wrapOuterCol = leather ? 0xFF9E5D34 : 0xFFE2E8F0;
		int wrapInnerCol = leather ? 0xFF7A4423 : 0xFFCBD5E1;

		// Намотана стрічка навколо кінцівки по мірі прогресу
		if (wrapProgress > 0.01F) {
			float sweep = wrapProgress * (float) (Math.PI * 2.0) * 1.15F;
			BodySilhouetteRenderer.drawArc(context, cx, cy, limbR - 3, -1.57F, sweep, 4.0F, wrapOuterCol);
			if (wrapProgress > 0.45F) {
				BodySilhouetteRenderer.drawArc(context, cx, cy, limbR - 8, 0.4F, (wrapProgress - 0.45F) * 6.28F, 3.0F, wrapInnerCol);
			}
		}

		// Назва кінцівки у верхній частині кола
		context.drawCenteredTextWithShadow(this.textRenderer, this.selectedPart.shortNameUk, cx, cy - limbR + 10, 0xFF94A3B8);

		// Крапля крові по центру: розмір залежить від часу + рівня кровотечі (1..10) і зменшується при намотуванні
		float timeFactor = MathHelper.clamp(displayTicks / 2400.0F, 0.25F, 1.0F);
		float maxDropR = (7.5F + displayLevel * 2.1F) * (0.60F + 0.40F * timeFactor);
		float currentDropR = maxDropR * Math.max(0.0F, 1.0F - wrapProgress);
		BodySilhouetteRenderer.drawBloodDrop(context, cx, cy + 4, currentDropR, now);

		// Орбітальний моток бинта: розмір пропорційний залишку міцності!
		int maxDurability = getMaxDurability();
		float projectedDurability = Math.max(2.0F, remainingDurability - wrapProgress * this.estimatedCost);
		float durRatio = MathHelper.clamp(projectedDurability / (float) maxDurability, 0.04F, 1.0F);
		float bandageR = MathHelper.lerp(durRatio, 8.5F, leather ? 18.5F : 21.0F);

		int bx = cx + (int) Math.round(Math.cos(this.orbitAngle) * orbitR);
		int by = cy + (int) Math.round(Math.sin(this.orbitAngle) * orbitR);

		// Стрічка бинта від мотка до центру під час затиску
		if (this.dragging) {
			int steps = 14;
			int strapCol = leather ? 0xFF8C4F28 : 0xFFD8E0E8;
			for (int s = 0; s <= steps; s++) {
				float t = (float) s / steps;
				int lx = Math.round(MathHelper.lerp(t, cx + (float) Math.cos(this.orbitAngle) * (limbR - 4), bx));
				int ly = Math.round(MathHelper.lerp(t, cy + (float) Math.sin(this.orbitAngle) * (limbR - 4), by));
				context.fill(lx - 1, ly - 1, lx + 2, ly + 2, strapCol);
			}
		}

		boolean hoverBandage = Math.hypot(mouseX - bx, mouseY - by) <= bandageR + 8.0F;
		int rollOutline = this.dragging ? 0xFFF59E0B : (hoverBandage ? 0xFFFFFFFF : (leather ? 0xFF542E16 : 0xFF64748B));
		BodySilhouetteRenderer.fillCircle(context, bx, by, bandageR + 1.5F, rollOutline);
		BodySilhouetteRenderer.fillCircle(context, bx, by, bandageR, leather ? 0xFFB87344 : 0xFFE8EEF5);
		BodySilhouetteRenderer.fillCircle(context, bx, by, Math.max(3.0F, bandageR * 0.62F), leather ? 0xFF8C4F28 : 0xFFCBD5E1);
		BodySilhouetteRenderer.fillCircle(context, bx, by, Math.max(1.8F, bandageR * 0.28F), leather ? 0xFF542E16 : 0xFF94A3B8);

		// Помітна мітка на бинті
		int crossHalf = Math.max(2, Math.round(bandageR * 0.25F));
		context.fill(bx - crossHalf, by - 1, bx + crossHalf + 1, by + 2, leather ? 0xFFD6C29D : 0xFFDC2626);

		// Нижня смуга прогресу
		int barX = px + 88;
		int barY = py + PANEL_H - BTN_H - 10;
		int barW = PANEL_W - 176;
		context.fill(barX, barY, barX + barW, barY + BTN_H, 0xFF222A33);
		context.fill(barX + 1, barY + 1, barX + barW - 1, barY + BTN_H - 1, 0xFF0C1014);
		int fillW = Math.round((barW - 2) * wrapProgress);
		if (fillW > 0) {
			context.fill(barX + 1, barY + 1, barX + 1 + fillW, barY + BTN_H - 1, 0xFF22C55E);
		}
		String pct = String.format("%d%% · Рів. %s (%dс)", Math.round(wrapProgress * 100.0F), roman(displayLevel), Math.max(1, displayTicks / 20));
		context.drawCenteredTextWithShadow(this.textRenderer, pct, cx, barY + 4, 0xFFE6EDF3);
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int btnY = py + PANEL_H - BTN_H - 10;
		int closeX = px + PANEL_W - BTN_W - 12;

		if (isInside(mouseX, mouseY, closeX, btnY, BTN_W, BTN_H)) {
			this.close();
			return true;
		}

		if (this.stage == Stage.WRAP_MINIGAME) {
			int backX = px + 12;
			if (isInside(mouseX, mouseY, backX, btnY, BTN_W, BTN_H)) {
				returnToInspectOrSelector();
				return true;
			}
		}

		if (this.stage == Stage.SELECT_LIMB) {
			boolean masked = !this.isTargetMode() && this.client != null && this.client.player != null
				&& this.client.player.hasStatusEffect(ModStatusEffects.NUMBNESS);
			int silCenterX = px + 12 + 57;
			int silTopY = py + 34 + 12;
			BodyPart silHit = BodySilhouetteRenderer.hitTest(mouseX, mouseY, silCenterX, silTopY, 1.38F);
			if (silHit != null) {
				if (getBleedLevelFor(silHit) > 0) {
					startMinigameFor(silHit);
					return true;
				}
				if (masked && this.client != null && this.client.player != null) {
					this.client.player.sendMessage(Text.literal("[Mine:CU] На цій частині тіла кровотечі не відчувається"), true);
				}
				return false;
			}

			int listX = px + 134;
			int listW = PANEL_W - 146;
			int rowH = 24;
			int gap = 2;
			for (int i = 0; i < BodyPart.COUNT; i++) {
				int ry = py + 34 + i * (rowH + gap);
				if (mouseX >= listX && mouseX <= listX + listW && mouseY >= ry && mouseY <= ry + rowH) {
					BodyPart clicked = BodyPart.byIndex(i);
					if (clicked != null && getBleedLevelFor(clicked) > 0) {
						startMinigameFor(clicked);
						return true;
					}
					if (masked && this.client != null && this.client.player != null) {
						this.client.player.sendMessage(Text.literal("[Mine:CU] На цій частині тіла кровотечі не відчувається"), true);
					}
					return false;
				}
			}
			return false;
		}

		// Stage.WRAP_MINIGAME
		int cx = px + PANEL_W / 2;
		int cy = py + 114;
		double dist = Math.hypot(mouseX - cx, mouseY - cy);
		if (dist >= 22.0 && dist <= 112.0) {
			this.dragging = true;
			this.lastPointerAngle = (float) Math.atan2(mouseY - cy, mouseX - cx);
			this.orbitAngle = this.lastPointerAngle;
			return true;
		}
		return super.mouseClicked(mouseX, mouseY, button);
	}

	@Override
	public boolean mouseDragged(double mouseX, double mouseY, int button, double deltaX, double deltaY) {
		if (this.stage == Stage.WRAP_MINIGAME && this.dragging && button == 0) {
			int px = (this.width - PANEL_W) / 2;
			int py = (this.height - PANEL_H) / 2;
			int cx = px + PANEL_W / 2;
			int cy = py + 114;

			float newAngle = (float) Math.atan2(mouseY - cy, mouseX - cx);
			float deltaAngle = wrapDeltaAngle(newAngle - this.lastPointerAngle);
			this.lastPointerAngle = newAngle;
			this.orbitAngle = newAngle;
			this.accumulatedRadians += Math.abs(deltaAngle);

			if (this.accumulatedRadians - this.lastSoundRadians >= 1.65F) {
				this.lastSoundRadians = this.accumulatedRadians;
				if (this.client != null && this.client.player != null) {
					this.client.player.playSound(SoundEvents.BLOCK_WOOL_STEP, 0.45F, 1.15F);
				}
			}

			if (this.accumulatedRadians >= this.requiredRadians) {
				this.dragging = false;
				if (this.targetUuid != null) {
					ClientPlayNetworking.send(new TargetMedicalActionC2SPayload(
						this.targetUuid,
						this.slotIndex,
						this.selectedPart.ordinal(),
						TargetMedicalActionC2SPayload.ACTION_FINISH_BANDAGE,
						this.estimatedCost,
						true
					));
					ClientMedicalInspectState.clearBleedOptimistic(this.selectedPart);
				} else {
					ClientPlayNetworking.send(new BandageWrapC2SPayload(
						this.handIndex,
						this.selectedPart.ordinal(),
						this.estimatedCost,
						true
					));
				}
				if (this.client != null && this.client.player != null) {
					this.client.player.playSound(SoundEvents.BLOCK_WOOL_PLACE, 0.9F, 1.2F);
				}
				returnToInspectOrSelector();
			}
			return true;
		}
		return super.mouseDragged(mouseX, mouseY, button, deltaX, deltaY);
	}

	@Override
	public boolean mouseReleased(double mouseX, double mouseY, int button) {
		if (button == 0) {
			this.dragging = false;
		}
		return super.mouseReleased(mouseX, mouseY, button);
	}

	private static float wrapDeltaAngle(float angle) {
		while (angle > Math.PI) angle -= (float) (Math.PI * 2.0);
		while (angle < -Math.PI) angle += (float) (Math.PI * 2.0);
		return angle;
	}

	private static String roman(int level) {
		return switch (level) {
			case 1 -> "I";
			case 2 -> "II";
			case 3 -> "III";
			case 4 -> "IV";
			case 5 -> "V";
			case 6 -> "VI";
			case 7 -> "VII";
			case 8 -> "VIII";
			case 9 -> "IX";
			case 10 -> "X";
			default -> "";
		};
	}

	@Override
	public boolean shouldPause() {
		return false;
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/ClientMedicalInspectState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyHealthState;
import com.minecu.health.BodyPart;
import com.minecu.network.TargetMedicalSyncPayload;
import net.minecraft.util.math.MathHelper;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class ClientMedicalInspectState {
	private static UUID targetUuid = null;
	private static String targetName = "";
	private static String characterId = "";
	private static final float[] HP = new float[BodyPart.COUNT];
	private static final int[] BLEED_LEVEL = new int[BodyPart.COUNT];
	private static final int[] BLEED_TICKS = new int[BodyPart.COUNT];
	private static float condition = 100.0F;
	private static final int[] LEG_TRAUMA_TYPE = new int[2];
	private static final int[] LEG_TRAUMA_TICKS = new int[2];
	private static final boolean[] LEG_SPLINTED = new boolean[2];
	private static float immunity = BodyPart.START_IMMUNITY;
	private static final float[] INFECTION = new float[BodyPart.COUNT];
	private static final float[] BLOCKED_MAX_HP = new float[BodyPart.COUNT];
	private static float thirst = 20.0F;
	private static float foodLevel = 20.0F;
	private static List<TargetMedicalSyncPayload.EffectEntry> effects = List.of();

	static {
		clear();
	}

	public static synchronized void clear() {
		targetUuid = null;
		targetName = "";
		characterId = "";
		for (int i = 0; i < BodyPart.COUNT; i++) {
			HP[i] = BodyPart.MAX_HP;
			BLEED_LEVEL[i] = 0;
			BLEED_TICKS[i] = 0;
			INFECTION[i] = 0.0F;
			BLOCKED_MAX_HP[i] = 0.0F;
		}
		condition = 100.0F;
		immunity = BodyPart.START_IMMUNITY;
		for (int i = 0; i < 2; i++) {
			LEG_TRAUMA_TYPE[i] = BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[i] = 0;
			LEG_SPLINTED[i] = false;
		}
		thirst = 20.0F;
		foodLevel = 20.0F;
		effects = List.of();
	}

	public static synchronized void update(TargetMedicalSyncPayload payload) {
		targetUuid = payload.targetUuid();
		targetName = payload.targetName() == null ? "" : payload.targetName();
		characterId = payload.characterId() == null ? "" : payload.characterId();
		float[] nextHp = payload.hp();
		int[] nextLvl = payload.bleedLevel();
		int[] nextTicks = payload.bleedTicks();
		float[] nextInf = payload.infection();
		float[] nextBlk = payload.blockedMaxHp();
		for (int i = 0; i < BodyPart.COUNT; i++) {
			HP[i] = i < nextHp.length ? MathHelper.clamp(nextHp[i], 0.0F, BodyPart.MAX_HP) : BodyPart.MAX_HP;
			BLEED_LEVEL[i] = i < nextLvl.length ? MathHelper.clamp(nextLvl[i], 0, BodyPart.MAX_BLEED_LEVEL) : 0;
			BLEED_TICKS[i] = i < nextTicks.length ? Math.max(0, nextTicks[i]) : 0;
			INFECTION[i] = (nextInf != null && i < nextInf.length) ? MathHelper.clamp(nextInf[i], 0.0F, BodyPart.MAX_HP) : 0.0F;
			BLOCKED_MAX_HP[i] = (nextBlk != null && i < nextBlk.length) ? MathHelper.clamp(nextBlk[i], 0.0F, BodyPart.MAX_HP) : 0.0F;
		}
		condition = MathHelper.clamp(payload.condition(), 0.0F, 100.0F);
		immunity = MathHelper.clamp(payload.immunity(), 0.0F, BodyPart.MAX_IMMUNITY);
		int[] lType = payload.legTraumaType();
		int[] lTicks = payload.legTraumaTicks();
		boolean[] lSplint = payload.legSplinted();
		for (int i = 0; i < 2; i++) {
			LEG_TRAUMA_TYPE[i] = (lType != null && i < lType.length) ? lType[i] : BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[i] = (lTicks != null && i < lTicks.length) ? Math.max(0, lTicks[i]) : 0;
			LEG_SPLINTED[i] = lSplint != null && i < lSplint.length && lSplint[i];
		}
		thirst = payload.thirst();
		foodLevel = payload.foodLevel();
		effects = payload.effects() == null ? List.of() : new ArrayList<>(payload.effects());
	}

	public static synchronized void clearBleedOptimistic(BodyPart part) {
		if (part != null) {
			BLEED_LEVEL[part.ordinal()] = 0;
			BLEED_TICKS[part.ordinal()] = 0;
		}
	}

	public static synchronized void applySplintOptimistic(int legIndex, boolean medical) {
		if (legIndex < 0 || legIndex > 1 || LEG_TRAUMA_TYPE[legIndex] == BodyHealthState.TRAUMA_NONE) {
			return;
		}
		int instantThreshold = medical ? 7200 : 3600;
		int divisor = medical ? 6 : 4;
		if (LEG_TRAUMA_TICKS[legIndex] <= instantThreshold) {
			LEG_TRAUMA_TYPE[legIndex] = BodyHealthState.TRAUMA_NONE;
			LEG_TRAUMA_TICKS[legIndex] = 0;
			LEG_SPLINTED[legIndex] = false;
		} else {
			LEG_TRAUMA_TICKS[legIndex] = Math.max(1, LEG_TRAUMA_TICKS[legIndex] / divisor);
			LEG_SPLINTED[legIndex] = true;
		}
	}

	public static synchronized UUID getTargetUuid() {
		return targetUuid;
	}

	public static synchronized String getTargetName() {
		return targetName;
	}

	public static synchronized String getCharacterId() {
		return characterId;
	}

	public static synchronized float[] copyHp() {
		return HP.clone();
	}

	public static synchronized int[] copyBleedLevel() {
		return BLEED_LEVEL.clone();
	}

	public static synchronized int[] copyBleedTicks() {
		return BLEED_TICKS.clone();
	}

	public static synchronized float getCondition() {
		return condition;
	}

	public static synchronized int getLegTraumaType(int legIndex) {
		return (legIndex >= 0 && legIndex < 2) ? LEG_TRAUMA_TYPE[legIndex] : BodyHealthState.TRAUMA_NONE;
	}

	public static synchronized int getLegTraumaTicks(int legIndex) {
		return (legIndex >= 0 && legIndex < 2) ? LEG_TRAUMA_TICKS[legIndex] : 0;
	}

	public static synchronized boolean isLegSplinted(int legIndex) {
		return legIndex >= 0 && legIndex < 2 && LEG_SPLINTED[legIndex];
	}

	public static synchronized int getBleedLevel(BodyPart part) {
		return BLEED_LEVEL[part.ordinal()];
	}

	public static synchronized int getBleedTicks(BodyPart part) {
		return BLEED_TICKS[part.ordinal()];
	}

	public static synchronized float getThirst() {
		return thirst;
	}

	public static synchronized float getFoodLevel() {
		return foodLevel;
	}

	public static synchronized List<TargetMedicalSyncPayload.EffectEntry> getEffects() {
		return new ArrayList<>(effects);
	}

	public static synchronized int getTotalPercent() {
		if (HP[BodyPart.HEAD.ordinal()] <= 0.0F || HP[BodyPart.TORSO.ordinal()] <= 0.0F) {
			return 0;
		}
		float sum = 0.0F;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			sum += HP[i];
		}
		return Math.round((sum / (BodyPart.COUNT * BodyPart.MAX_HP)) * 100.0F);
	}

	public static synchronized float getImmunity() {
		return immunity;
	}

	public static synchronized float[] copyBlockedMaxHp() {
		return BLOCKED_MAX_HP.clone();
	}

	public static synchronized float[] copyVisibleInfection() {
		float[] out = new float[BodyPart.COUNT];
		for (int i = 0; i < BodyPart.COUNT; i++) {
			out[i] = INFECTION[i] >= BodyPart.INFECTION_STAGE2_MIN ? INFECTION[i] : 0.0F;
		}
		return out;
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/PlayerMedicalInspectScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.character.CharacterPreset;
import com.minecu.health.BodyHealthState;
import com.minecu.health.BodyPart;
import com.minecu.item.CrudeBandageItem;
import com.minecu.item.SplintItem;
import com.minecu.network.CloseMedicalInspectC2SPayload;
import com.minecu.network.TargetMedicalActionC2SPayload;
import com.minecu.network.TargetMedicalSyncPayload;
import com.minecu.registry.ModItems;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.texture.Sprite;
import net.minecraft.client.texture.StatusEffectSpriteManager;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.registry.Registries;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;

import java.util.List;
import java.util.UUID;

public class PlayerMedicalInspectScreen extends Screen {
	private static final int PANEL_W = 374;
	private static final int PANEL_H = 248;
	private static final int BTN_W = 66;
	private static final int BTN_H = 16;

	private int armedSlot = -1;
	private BodyPart hoveredPart = null;
	private boolean transitioningToBandage = false;

	public PlayerMedicalInspectScreen() {
		super(Text.literal("Медичний огляд гравця"));
	}

	public void onResumeFromBandage() {
		this.transitioningToBandage = false;
	}

	@Override
	public void removed() {
		if (!this.transitioningToBandage) {
			ClientPlayNetworking.send(new CloseMedicalInspectC2SPayload());
		}
		super.removed();
	}

	@Override
	public boolean shouldPause() {
		return false;
	}

	private ItemStack getPlayerSlotStack(int slotIndex) {
		if (this.client == null || this.client.player == null) {
			return ItemStack.EMPTY;
		}
		if (slotIndex == 40) {
			return this.client.player.getOffHandStack();
		}
		if (slotIndex >= 0 && slotIndex < 6) {
			return this.client.player.getInventory().getStack(slotIndex);
		}
		return ItemStack.EMPTY;
	}

	private boolean isUsableMedicalItem(ItemStack stack) {
		if (stack.isEmpty()) {
			return false;
		}
		if (stack.getItem() instanceof CrudeBandageItem
			|| stack.getItem() instanceof SplintItem
			|| stack.isOf(ModItems.GEOFRUIT)
			|| stack.isOf(ModItems.ANTISEPTIC)
			|| stack.isOf(ModItems.ANTIBIOTICS)
			|| stack.isOf(ModItems.IMMUNITY_PILLS)
			|| stack.isOf(ModItems.VITAMIN_COMPLEX)
			|| stack.isOf(Items.MILK_BUCKET)) {
			return true;
		}
		if (stack.isOf(Items.POTION) && stack.get(DataComponentTypes.POTION_CONTENTS) != null) {
			return true;
		}
		return stack.get(DataComponentTypes.FOOD) != null;
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		super.render(context, mouseX, mouseY, delta);

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		long now = System.currentTimeMillis();

		// Валідація озброєного слота (якщо предмет закінчився)
		ItemStack armedStack = this.armedSlot >= 0 ? getPlayerSlotStack(this.armedSlot) : ItemStack.EMPTY;
		if (!isUsableMedicalItem(armedStack)) {
			this.armedSlot = -1;
			armedStack = ItemStack.EMPTY;
		}
		boolean bandageArmed = !armedStack.isEmpty() && armedStack.getItem() instanceof CrudeBandageItem;
		boolean splintArmed = !armedStack.isEmpty() && armedStack.getItem() instanceof SplintItem;

		// Тактичний темний корпус
		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF2B3540);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, 0xFFD97706);

		String targetName = ClientMedicalInspectState.getTargetName();
		CharacterPreset targetPreset = CharacterPreset.byId(ClientMedicalInspectState.getCharacterId());
		String header = "ОГЛЯД ГРАВЦЯ: " + (targetName.isEmpty() ? "Невідомий" : targetName);
		context.drawText(this.textRenderer, header, px + 12, py + 10, 0xFFE6EDF3, false);

		if (targetPreset != null) {
			String charTag = targetPreset.displayName;
			context.drawText(
				this.textRenderer,
				charTag,
				px + PANEL_W - 12 - this.textRenderer.getWidth(charTag),
				py + 10,
				0xFFF59E0B,
				false
			);
		}

		// Підказка поточного режиму
		String subHint;
		int subColor;
		if (bandageArmed) {
			boolean leather = armedStack.getItem() instanceof CrudeBandageItem b && b.isLeather();
			subHint = (leather ? "ШКІРЯНИЙ БИНТ ОБРАНО" : "БИНТ ОБРАНО") + ": наведіться на кровоточиву кінцівку і натисніть ЛКМ";
			subColor = 0xFFFCA5A5;
		} else if (splintArmed) {
			boolean med = armedStack.getItem() instanceof SplintItem s && s.isMedical();
			subHint = (med ? "МЕД. ШИНА ОБРАНА" : "ШИНА ОБРАНА") + ": натисніть ЛКМ по травмованій нозі без шини";
			subColor = 0xFF5EEAD4;
		} else if (!armedStack.isEmpty()) {
			subHint = "ОБРАНО (" + armedStack.getName().getString() + "): клік ЛКМ по силуету пацієнта";
			subColor = 0xFF86EFAC;
		} else {
			subHint = "ЛКМ по бинту/шині/предмету внизу -> ЛКМ по кінцівці або тілу";
			subColor = 0xFF9AA5B1;
		}
		context.drawText(this.textRenderer, subHint, px + 12, py + 22, subColor, false);
		context.fill(px + 12, py + 34, px + PANEL_W - 12, py + 35, 0xFF222A33);

		float[] hp = ClientMedicalInspectState.copyHp();
		int[] bleedLevel = ClientMedicalInspectState.copyBleedLevel();
		int[] bleedTicks = ClientMedicalInspectState.copyBleedTicks();
		float[] blockedMaxHp = ClientMedicalInspectState.copyBlockedMaxHp();
		float[] visibleInfection = ClientMedicalInspectState.copyVisibleInfection();
		int[] legTypes = new int[]{
			ClientMedicalInspectState.getLegTraumaType(0),
			ClientMedicalInspectState.getLegTraumaType(1)
		};
		boolean[] legSplinted = new boolean[]{
			ClientMedicalInspectState.isLegSplinted(0),
			ClientMedicalInspectState.isLegSplinted(1)
		};

		// 1. Ліва панель: силует + загальний стан + імунітет + спрага/їжа
		int silBoxX = px + 12;
		int silBoxY = py + 40;
		int silBoxW = 104;
		int silBoxH = 150;
		boolean hoverSilBox = isInside(mouseX, mouseY, silBoxX, silBoxY, silBoxW, silBoxH);
		context.fill(silBoxX, silBoxY, silBoxX + silBoxW, silBoxY + silBoxH, (!armedStack.isEmpty() && !bandageArmed && !splintArmed && hoverSilBox) ? 0xFF22C55E : 0xFF202730);
		context.fill(silBoxX + 1, silBoxY + 1, silBoxX + silBoxW - 1, silBoxY + silBoxH - 1, 0xFF0C1014);

		int silCenterX = silBoxX + silBoxW / 2;
		int silTopY = silBoxY + 5;
		float silScale = 1.16F;
		BodyPart silHover = BodySilhouetteRenderer.hitTest(mouseX, mouseY, silCenterX, silTopY, silScale);

		// 2. Середня панель: 6 частин тіла
		int listX = px + 122;
		int listY = py + 40;
		int listW = 134;
		int rowH = 23;
		int gap = 2;

		BodyPart cardHover = null;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			int ry = listY + i * (rowH + gap);
			if (isInside(mouseX, mouseY, listX, ry, listW, rowH)) {
				cardHover = BodyPart.byIndex(i);
			}
		}
		this.hoveredPart = silHover != null ? silHover : cardHover;

		BodySilhouetteRenderer.draw(
			context,
			silCenterX,
			silTopY,
			silScale,
			hp,
			bleedLevel,
			null,
			this.hoveredPart,
			now,
			false,
			legTypes,
			legSplinted,
			blockedMaxHp,
			visibleInfection
		);

		String totalTxt = String.format("Тіло %d%% · Стан %.0f%%", ClientMedicalInspectState.getTotalPercent(), ClientMedicalInspectState.getCondition());
		context.drawCenteredTextWithShadow(this.textRenderer, totalTxt, silCenterX, silBoxY + 114, 0xFFE6EDF3);
		String vitalsTxt = String.format("Вода %.0f · Їжа %.0f", ClientMedicalInspectState.getThirst(), ClientMedicalInspectState.getFoodLevel());
		context.drawCenteredTextWithShadow(this.textRenderer, vitalsTxt, silCenterX, silBoxY + 125, 0xFF9AA5B1);
		float tImm = ClientMedicalInspectState.getImmunity();
		int immCol = tImm >= 100.0F ? 0xFF22D3EE : (tImm >= 45.0F ? 0xFFF59E0B : 0xFFEF4444);
		String immTxt = String.format("Імун. %.0f/200", tImm);
		context.drawCenteredTextWithShadow(this.textRenderer, immTxt, silCenterX, silBoxY + 136, immCol);

		for (int i = 0; i < BodyPart.COUNT; i++) {
			BodyPart part = BodyPart.byIndex(i);
			int ry = listY + i * (rowH + gap);
			boolean hover = this.hoveredPart == part;
			int lvl = bleedLevel[i];
			int ticks = bleedTicks[i];
			boolean bleeding = lvl > 0 && ticks > 0;
			float visInf = visibleInfection[i];
			int infStage = BodyPart.infectionStage(visInf);
			float blocked = blockedMaxHp[i];
			int legIdx = ClientBodyHealthState.legIndexForPart(part);
			int legTrauma = legIdx >= 0 ? legTypes[legIdx] : BodyHealthState.TRAUMA_NONE;
			int legTicks = legIdx >= 0 ? ClientMedicalInspectState.getLegTraumaTicks(legIdx) : 0;
			boolean isSplinted = legIdx >= 0 && legSplinted[legIdx];
			boolean canSplintLeg = legTrauma != BodyHealthState.TRAUMA_NONE && legTicks > 0 && !isSplinted;

			int border;
			if (bandageArmed && bleeding && hover) {
				border = 0xFFF59E0B;
			} else if (splintArmed && canSplintLeg && hover) {
				border = 0xFF2DD4BF;
			} else if (bleeding) {
				border = hover ? 0xFFF87171 : 0xFF991B1B;
			} else if (infStage >= 2) {
				border = hover ? 0xFFA3E635 : 0xFF4D7C0F;
			} else if (legTrauma == BodyHealthState.TRAUMA_FRACTURE) {
				border = isSplinted ? 0xFF14B8A6 : (hover ? 0xFFF87171 : 0xFF991B1B);
			} else if (legTrauma == BodyHealthState.TRAUMA_DISPLACEMENT) {
				border = isSplinted ? 0xFF14B8A6 : (hover ? 0xFFFBBF24 : 0xFFD97706);
			} else {
				border = hover ? 0xFF475569 : 0xFF202730;
			}
			int bg = bleeding ? (hover ? 0xFF2B1215 : 0xFF1E0E10) : (infStage >= 2 ? 0xFF131B0E : (legTrauma > 0 ? 0xFF191512 : 0xFF0E1216));
			context.fill(listX, ry, listX + listW, ry + rowH, border);
			context.fill(listX + 1, ry + 1, listX + listW - 1, ry + rowH - 1, bg);

			context.drawText(this.textRenderer, part.shortNameUk, listX + 5, ry + 4, 0xFFE6EDF3, false);
			String hpStr = blocked >= 1.0F
				? String.format("%.0f/%.0f", hp[i], Math.max(0.0F, BodyPart.MAX_HP - blocked))
				: String.format("%.0f", hp[i]);
			int hpCol = bleeding ? 0xFFFCA5A5 : BodySilhouetteRenderer.colorForRatio(hp[i] / BodyPart.MAX_HP);
			context.drawText(this.textRenderer, hpStr, listX + 42, ry + 4, hpCol, false);

			if (bleeding) {
				String bStr = String.format("КР.%s %dс", roman(lvl), Math.max(1, ticks / 20));
				int bw = this.textRenderer.getWidth(bStr);
				context.drawText(this.textRenderer, bStr, listX + listW - bw - 5, ry + 4, 0xFFFCA5A5, false);
			} else if (infStage >= 2) {
				String iStr = String.format("ЗАР.%d%%", Math.round(visInf));
				int bw = this.textRenderer.getWidth(iStr);
				context.drawText(this.textRenderer, iStr, listX + listW - bw - 5, ry + 4, infStage >= 3 ? 0xFFA3E635 : 0xFF84CC16, false);
			} else if (legTrauma != BodyHealthState.TRAUMA_NONE && legTicks > 0) {
				int minLeft = Math.max(1, (legTicks + 1199) / 1200);
				String tTag = (legTrauma == BodyHealthState.TRAUMA_FRACTURE ? "ПЕР." : "ЗМ.")
					+ " " + minLeft + "м" + (isSplinted ? " [Ш]" : "");
				int tCol = isSplinted ? 0xFF5EEAD4 : (legTrauma == BodyHealthState.TRAUMA_FRACTURE ? 0xFFFCA5A5 : 0xFFFCD34D);
				int bw = this.textRenderer.getWidth(tTag);
				context.drawText(this.textRenderer, tTag, listX + listW - bw - 5, ry + 4, tCol, false);
			} else {
				String ok = "Норма";
				int ow = this.textRenderer.getWidth(ok);
				context.drawText(this.textRenderer, ok, listX + listW - ow - 5, ry + 4, 0xFF64748B, false);
			}

			int barX = listX + 5;
			int barY = ry + rowH - 6;
			int barW = listW - 10;
			context.fill(barX, barY, barX + barW, barY + 3, 0xFF1A2026);
			int fillW = Math.round(barW * MathHelper.clamp(hp[i] / BodyPart.MAX_HP, 0.0F, 1.0F));
			if (fillW > 0) {
				context.fill(barX, barY, barX + fillW, barY + 3, BodySilhouetteRenderer.colorForRatio(hp[i] / BodyPart.MAX_HP));
			}
			if (blocked > 0.5F) {
				int blkW = Math.max(1, Math.round(barW * MathHelper.clamp(blocked / BodyPart.MAX_HP, 0.0F, 1.0F)));
				context.fill(barX + barW - blkW, barY, barX + barW, barY + 3, 0xFF991B1B);
			}
		}

		// 3. Права панель: Поточні статус-ефекти цільового гравця
		int effX = px + 262;
		int effY = py + 40;
		int effW = 100;
		int effH = 150;
		context.fill(effX, effY, effX + effW, effY + effH, 0xFF202730);
		context.fill(effX + 1, effY + 1, effX + effW - 1, effY + effH - 1, 0xFF0C1014);
		context.drawText(this.textRenderer, "ЕФЕКТИ", effX + 6, effY + 5, 0xFFE6EDF3, false);
		context.fill(effX + 5, effY + 16, effX + effW - 5, effY + 17, 0xFF222A33);

		List<TargetMedicalSyncPayload.EffectEntry> effects = ClientMedicalInspectState.getEffects();
		List<Text> hoveredEffectTooltip = null;
		if (effects.isEmpty()) {
			context.drawText(this.textRenderer, "Ефектів немає", effX + 7, effY + 24, 0xFF64748B, false);
		} else {
			StatusEffectSpriteManager spriteMgr = this.client != null ? this.client.getStatusEffectSpriteManager() : null;
			int cardH = 22;
			int maxShow = Math.min(5, effects.size());
			for (int i = 0; i < maxShow; i++) {
				TargetMedicalSyncPayload.EffectEntry entry = effects.get(i);
				int cy = effY + 20 + i * (cardH + 3);
				Identifier id = Identifier.tryParse(entry.effectId());
				RegistryEntry<StatusEffect> regEntry = id != null ? Registries.STATUS_EFFECT.getEntry(id).orElse(null) : null;

				int accent = 0xFFD97706;
				MutableText name = Text.literal(id != null ? id.getPath() : "?");
				if (regEntry != null) {
					StatusEffectCategory cat = regEntry.value().getCategory();
					accent = switch (cat) {
						case HARMFUL -> 0xFFDC2626;
						case BENEFICIAL -> 0xFF22C55E;
						case NEUTRAL -> 0xFFD97706;
					};
					name = regEntry.value().getName().copy();
				}
				if (entry.amplifier() > 0 && entry.amplifier() <= 9) {
					name.append(" ").append(Text.translatable("enchantment.level." + (entry.amplifier() + 1)));
				}

				boolean eHover = isInside(mouseX, mouseY, effX + 4, cy, effW - 8, cardH);
				context.fill(effX + 4, cy, effX + effW - 4, cy + cardH, eHover ? accent : 0xFF26303B);
				context.fill(effX + 5, cy + 1, effX + effW - 5, cy + cardH - 1, 0xFF12171D);
				context.fill(effX + 5, cy + 1, effX + 7, cy + cardH - 1, accent);

				if (spriteMgr != null && regEntry != null) {
					Sprite sprite = spriteMgr.getSprite(regEntry);
					context.drawSprite(effX + 9, cy + 3, 0, 16, 16, sprite);
				}

				int sec = (Math.max(0, entry.durationTicks()) + 19) / 20;
				String durText = entry.infinite() ? "∞" : String.format("%d:%02d", sec / 60, sec % 60);
				String trimmedName = this.textRenderer.trimToWidth(name.getString(), effW - 34);
				context.drawText(this.textRenderer, trimmedName, effX + 27, cy + 3, 0xFFE6EDF3, false);
				context.drawText(this.textRenderer, durText, effX + 27, cy + 12, sec <= 5 && !entry.infinite() ? 0xFFFCA5A5 : 0xFF9AA5B1, false);

				if (eHover) {
					hoveredEffectTooltip = List.of(name, Text.literal(durText));
				}
			}
			if (effects.size() > maxShow) {
				context.drawText(this.textRenderer, "+" + (effects.size() - maxShow) + " ще...", effX + 7, effY + effH - 12, 0xFF9AA5B1, false);
			}
		}

		// 4. Нижня панель: Ваші швидкі слоти 0..5 + 2-га рука (ЛКМ вибір предмета)
		int dockX = px + 12;
		int dockY = py + 196;
		context.drawText(this.textRenderer, "ВАШІ ПРЕДМЕТИ (ЛКМ):", dockX, dockY, 0xFF9AA5B1, false);

		int slotStartY = dockY + 11;
		ItemStack hoveredDockStack = ItemStack.EMPTY;
		for (int i = 0; i < 6; i++) {
			int sx = dockX + i * 24;
			ItemStack st = getPlayerSlotStack(i);
			if (renderDockSlot(context, sx, slotStartY, i, st, mouseX, mouseY)) {
				hoveredDockStack = st;
			}
		}

		// Розділювач + друга рука
		int offX = dockX + 6 * 24 + 10;
		context.drawText(this.textRenderer, "2-га", offX - 1, dockY, 0xFF64748B, false);
		ItemStack offStack = getPlayerSlotStack(40);
		if (renderDockSlot(context, offX, slotStartY, 40, offStack, mouseX, mouseY)) {
			hoveredDockStack = offStack;
		}

		// Кнопка Закрити
		int closeX = px + PANEL_W - BTN_W - 12;
		int closeY = py + PANEL_H - BTN_H - 12;
		drawTacticalButton(context, closeX, closeY, BTN_W, BTN_H, "Закрити", mouseX, mouseY, 0xFFDC2626);

		// Підсвічуємо обраний предмет біля курсора над зоною огляду
		if (!armedStack.isEmpty() && isInside(mouseX, mouseY, px + 10, py + 36, 250, 156)) {
			context.drawItem(armedStack, mouseX + 7, mouseY + 7);
		}

		if (hoveredEffectTooltip != null) {
			context.drawTooltip(this.textRenderer, hoveredEffectTooltip, mouseX, mouseY);
		} else if (!hoveredDockStack.isEmpty()) {
			context.drawItemTooltip(this.textRenderer, hoveredDockStack, mouseX, mouseY);
		} else if (bandageArmed && this.hoveredPart != null && bleedLevel[this.hoveredPart.ordinal()] > 0) {
			context.drawTooltip(
				this.textRenderer,
				Text.literal("ЛКМ — перебинтувати: " + this.hoveredPart.displayNameUk),
				mouseX,
				mouseY
			);
		} else if (splintArmed && this.hoveredPart != null) {
			int legIdx = ClientBodyHealthState.legIndexForPart(this.hoveredPart);
			if (legIdx >= 0 && legTypes[legIdx] > 0) {
				String tip = legSplinted[legIdx]
					? "На цю травму шину вже накладено"
					: "ЛКМ — накласти шину: " + this.hoveredPart.displayNameUk;
				context.drawTooltip(this.textRenderer, Text.literal(tip), mouseX, mouseY);
			}
		}
	}

	private boolean renderDockSlot(DrawContext context, int sx, int sy, int slotId, ItemStack stack, int mouseX, int mouseY) {
		int size = 20;
		boolean hover = isInside(mouseX, mouseY, sx, sy, size, size);
		boolean armed = this.armedSlot == slotId;
		boolean usable = isUsableMedicalItem(stack);

		int border = armed ? 0xFFF59E0B : (hover && usable ? 0xFFE2E8F0 : (usable ? 0xFF3B4856 : 0xFF1F262E));
		int bg = armed ? 0xFF282012 : (usable ? 0xFF141A21 : 0xFF0C1014);
		context.fill(sx, sy, sx + size, sy + size, border);
		context.fill(sx + 1, sy + 1, sx + size - 1, sy + size - 1, bg);

		if (!stack.isEmpty()) {
			context.drawItem(stack, sx + 2, sy + 2);
			context.drawItemInSlot(this.textRenderer, stack, sx + 2, sy + 2);
		}
		return hover;
	}

	private void drawTacticalButton(
		DrawContext context,
		int bx,
		int by,
		int bw,
		int bh,
		String label,
		int mouseX,
		int mouseY,
		int accentColor
	) {
		boolean hover = isInside(mouseX, mouseY, bx, by, bw, bh);
		int border = hover ? accentColor : 0xFF2F3A46;
		int bg = hover ? 0xFF1F2730 : 0xFF12171D;
		int textCol = hover ? 0xFFFFFFFF : 0xFFCBD5E1;

		context.fill(bx, by, bx + bw, by + bh, border);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, bg);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + 2, hover ? accentColor : 0xFF222B35);
		int tw = this.textRenderer.getWidth(label);
		context.drawText(this.textRenderer, label, bx + (bw - tw) / 2, by + (bh - 8) / 2, textCol, false);
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int closeX = px + PANEL_W - BTN_W - 12;
		int closeY = py + PANEL_H - BTN_H - 12;

		if (isInside(mouseX, mouseY, closeX, closeY, BTN_W, BTN_H)) {
			this.close();
			return true;
		}

		// Клік по нижній панелі предметів (слоти 0..5 або 40)
		int dockX = px + 12;
		int slotStartY = py + 196 + 11;
		for (int i = 0; i < 6; i++) {
			int sx = dockX + i * 24;
			if (isInside(mouseX, mouseY, sx, slotStartY, 20, 20)) {
				toggleArmedSlot(i);
				return true;
			}
		}
		int offX = dockX + 6 * 24 + 10;
		if (isInside(mouseX, mouseY, offX, slotStartY, 20, 20)) {
			toggleArmedSlot(40);
			return true;
		}

		if (this.armedSlot < 0) {
			return false;
		}
		ItemStack armedStack = getPlayerSlotStack(this.armedSlot);
		if (!isUsableMedicalItem(armedStack)) {
			this.armedSlot = -1;
			return false;
		}

		UUID targetUuid = ClientMedicalInspectState.getTargetUuid();
		if (targetUuid == null) {
			return false;
		}

		if (armedStack.getItem() instanceof CrudeBandageItem) {
			BodyPart clickedPart = hitTestLimbOrCard(mouseX, mouseY, px, py);
			if (clickedPart != null && ClientMedicalInspectState.getBleedLevel(clickedPart) > 0) {
				ClientPlayNetworking.send(new TargetMedicalActionC2SPayload(
					targetUuid,
					this.armedSlot,
					clickedPart.ordinal(),
					TargetMedicalActionC2SPayload.ACTION_START_BANDAGE,
					0,
					false
				));
				this.transitioningToBandage = true;
				if (this.client != null) {
					this.client.setScreen(new BandageWrapScreen(
						targetUuid,
						ClientMedicalInspectState.getTargetName(),
						this.armedSlot,
						clickedPart,
						this
					));
				}
				return true;
			}
			return false;
		}

		if (armedStack.getItem() instanceof SplintItem splintItem) {
			BodyPart clickedPart = hitTestLimbOrCard(mouseX, mouseY, px, py);
			int legIdx = ClientBodyHealthState.legIndexForPart(clickedPart);
			if (legIdx >= 0 && ClientMedicalInspectState.getLegTraumaType(legIdx) != BodyHealthState.TRAUMA_NONE
				&& ClientMedicalInspectState.getLegTraumaTicks(legIdx) > 0) {
				if (ClientMedicalInspectState.isLegSplinted(legIdx)) {
					if (this.client != null && this.client.player != null) {
						this.client.player.sendMessage(Text.literal("§e[Mine:CU] На цю травму шину вже накладено."), true);
					}
					return true;
				}
				this.transitioningToBandage = true;
				if (this.client != null) {
					this.client.setScreen(new SplintApplyScreen(
						targetUuid,
						ClientMedicalInspectState.getTargetName(),
						this.armedSlot,
						legIdx,
						splintItem.isMedical(),
						this
					));
				}
				return true;
			}
			return false;
		}

		// Застосування їжі / води / зілля / молока кліком по пацієнту
		if (isInside(mouseX, mouseY, px + 12, py + 40, 244, 150)) {
			ClientPlayNetworking.send(new TargetMedicalActionC2SPayload(
				targetUuid,
				this.armedSlot,
				0,
				TargetMedicalActionC2SPayload.ACTION_APPLY_ITEM,
				0,
				false
			));
			return true;
		}

		return super.mouseClicked(mouseX, mouseY, button);
	}

	private void toggleArmedSlot(int slotId) {
		ItemStack stack = getPlayerSlotStack(slotId);
		if (!isUsableMedicalItem(stack)) {
			return;
		}
		this.armedSlot = (this.armedSlot == slotId) ? -1 : slotId;
	}

	private BodyPart hitTestLimbOrCard(double mouseX, double mouseY, int px, int py) {
		int silCenterX = px + 12 + 52;
		int silTopY = py + 40 + 8;
		BodyPart silHit = BodySilhouetteRenderer.hitTest(mouseX, mouseY, silCenterX, silTopY, 1.24F);
		if (silHit != null) {
			return silHit;
		}
		int listX = px + 122;
		int listY = py + 40;
		int listW = 134;
		int rowH = 23;
		int gap = 2;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			int ry = listY + i * (rowH + gap);
			if (isInside(mouseX, mouseY, listX, ry, listW, rowH)) {
				return BodyPart.byIndex(i);
			}
		}
		return null;
	}

	private static boolean isInside(double mx, double my, int x, int y, int w, int h) {
		return mx >= x && mx <= x + w && my >= y && my <= y + h;
	}

	private static String roman(int level) {
		return switch (level) {
			case 1 -> "I";
			case 2 -> "II";
			case 3 -> "III";
			case 4 -> "IV";
			case 5 -> "V";
			case 6 -> "VI";
			case 7 -> "VII";
			case 8 -> "VIII";
			case 9 -> "IX";
			case 10 -> "X";
			default -> "";
		};
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/ClientCharacterState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.character.CharacterPreset;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class ClientCharacterState {
	private static final Map<UUID, CharacterPreset> SELECTED = new ConcurrentHashMap<>();

	public static CharacterPreset getCharacter(UUID uuid) {
		return uuid == null ? null : SELECTED.get(uuid);
	}

	public static void setCharacter(UUID uuid, CharacterPreset preset) {
		if (uuid == null) {
			return;
		}
		if (preset == null) {
			SELECTED.remove(uuid);
		} else {
			SELECTED.put(uuid, preset);
		}
	}

	public static void clear() {
		SELECTED.clear();
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/CharacterSelectScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.character.CharacterPreset;
import com.minecu.network.CharacterSelectC2SPayload;
import com.mojang.blaze3d.systems.RenderSystem;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.client.render.DiffuseLighting;
import net.minecraft.client.render.LightmapTextureManager;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.client.render.entity.model.EntityModelLayers;
import net.minecraft.client.render.entity.model.PlayerEntityModel;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;

public class CharacterSelectScreen extends Screen {
	private final CharacterPreset[] presets = CharacterPreset.values();
	private final boolean canClose;
	private int selectedIndex = 0;
	private PlayerEntityModel<PlayerEntity> wideModel;
	private PlayerEntityModel<PlayerEntity> slimModel;

	public CharacterSelectScreen(CharacterPreset initialPreset, boolean canClose) {
		super(Text.translatable("gui.mine_cu.character.title"));
		this.canClose = canClose;
		if (initialPreset != null) {
			for (int i = 0; i < this.presets.length; i++) {
				if (this.presets[i] == initialPreset) {
					this.selectedIndex = i;
					break;
				}
			}
		}
	}

	@Override
	protected void init() {
		super.init();
		if (this.client != null) {
			this.wideModel = new PlayerEntityModel<>(
				this.client.getEntityModelLoader().getModelPart(EntityModelLayers.PLAYER),
				false
			);
			this.slimModel = new PlayerEntityModel<>(
				this.client.getEntityModelLoader().getModelPart(EntityModelLayers.PLAYER_SLIM),
				true
			);
		}

		int panelW = 366;
		int panelH = 224;
		int panelX = (this.width - panelW) / 2;
		int panelY = (this.height - panelH) / 2;

		this.addDrawableChild(
			ButtonWidget.builder(Text.translatable("gui.mine_cu.character.confirm"), button -> confirmSelection())
				.dimensions(panelX + panelW / 2 - 75, panelY + panelH - 28, 150, 20)
				.build()
		);
	}

	private void confirmSelection() {
		CharacterPreset chosen = this.presets[this.selectedIndex];
		if (this.client != null && this.client.player != null) {
			ClientCharacterState.setCharacter(this.client.player.getUuid(), chosen);
		}
		ClientPlayNetworking.send(new CharacterSelectC2SPayload(chosen.id));
		this.close();
	}

	@Override
	public boolean shouldPause() {
		return true;
	}

	@Override
	public boolean shouldCloseOnEsc() {
		return this.canClose;
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button == 0) {
			int panelW = 366;
			int panelH = 224;
			int panelX = (this.width - panelW) / 2;
			int panelY = (this.height - panelH) / 2;
			int cardW = 108;
			int cardH = 148;
			int gap = 10;
			int startX = panelX + 11;
			int cardY = panelY + 38;

			for (int i = 0; i < this.presets.length; i++) {
				int cx = startX + i * (cardW + gap);
				if (mouseX >= cx && mouseX <= cx + cardW && mouseY >= cardY && mouseY <= cardY + cardH) {
					this.selectedIndex = i;
					return true;
				}
			}
		}
		return super.mouseClicked(mouseX, mouseY, button);
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fill(0, 0, this.width, this.height, 0xD2080A0D);

		int panelW = 366;
		int panelH = 224;
		int panelX = (this.width - panelW) / 2;
		int panelY = (this.height - panelH) / 2;

		// Корпус вікна
		context.fill(panelX, panelY, panelX + panelW, panelY + panelH, 0xFF0B0E12);
		context.fill(panelX + 1, panelY + 1, panelX + panelW - 1, panelY + panelH - 1, 0xFF2B343E);
		context.fill(panelX + 2, panelY + 2, panelX + panelW - 2, panelY + panelH - 2, 0xFF14181D);
		context.fill(panelX + 2, panelY + 2, panelX + panelW - 2, panelY + 4, 0xFFD97706);

		// Заголовок
		Text titleText = Text.translatable("gui.mine_cu.character.title");
		context.drawText(this.textRenderer, titleText, panelX + 12, panelY + 11, 0xFFE6EDF3, false);

		Text noteText = Text.translatable("gui.mine_cu.character.subtitle");
		context.drawText(this.textRenderer, noteText, panelX + 12, panelY + 23, 0xFF8B949E, false);

		int cardW = 108;
		int cardH = 148;
		int gap = 10;
		int startX = panelX + 11;
		int cardY = panelY + 38;

		for (int i = 0; i < this.presets.length; i++) {
			CharacterPreset preset = this.presets[i];
			int cx = startX + i * (cardW + gap);
			boolean selected = i == this.selectedIndex;
			boolean hovered = mouseX >= cx && mouseX <= cx + cardW && mouseY >= cardY && mouseY <= cardY + cardH;

			int border = selected ? 0xFFD97706 : (hovered ? 0xFF475464 : 0xFF242C35);
			int bg = selected ? 0xFF1B2129 : 0xFF11151A;
			context.fill(cx, cardY, cx + cardW, cardY + cardH, border);
			context.fill(cx + 1, cardY + 1, cx + cardW - 1, cardY + cardH - 1, bg);

			// Темне віконце під 3D прев'ю персонажа з усіма зовнішніми шарами
			context.fill(cx + 8, cardY + 8, cx + cardW - 8, cardY + 114, 0xFF0B0E12);
			context.enableScissor(cx + 8, cardY + 8, cx + cardW - 8, cardY + 114);
			drawSkinPreview3D(context, preset, cx + cardW / 2, cardY + 62, mouseX, mouseY, selected);
			context.disableScissor();

			// Назва і код піддослідного
			int nameW = this.textRenderer.getWidth(preset.displayName);
			context.drawText(
				this.textRenderer,
				preset.displayName,
				cx + (cardW - nameW) / 2,
				cardY + 120,
				selected ? 0xFFF59E0B : 0xFFE6EDF3,
				false
			);

			int codeW = this.textRenderer.getWidth(preset.codename);
			context.drawText(
				this.textRenderer,
				preset.codename,
				cx + (cardW - codeW) / 2,
				cardY + 132,
				0xFF7D8792,
				false
			);
		}
	}

	private void drawSkinPreview3D(
		DrawContext context,
		CharacterPreset preset,
		int centerX,
		int centerY,
		int mouseX,
		int mouseY,
		boolean selected
	) {
		PlayerEntityModel<PlayerEntity> model = preset.slimArms ? this.slimModel : this.wideModel;
		if (model == null) {
			return;
		}

		// Увімкнути всі основні та зовнішні шари скіна (hat, jacket, sleeves, pants) без плаща/вух deadmau5
		model.setVisible(false);
		model.head.visible = true;
		model.hat.visible = true;
		model.body.visible = true;
		model.jacket.visible = true;
		model.rightArm.visible = true;
		model.rightSleeve.visible = true;
		model.leftArm.visible = true;
		model.leftSleeve.visible = true;
		model.rightLeg.visible = true;
		model.rightPants.visible = true;
		model.leftLeg.visible = true;
		model.leftPants.visible = true;
		model.child = false;
		model.sneaking = false;
		model.leftArmPose = BipedEntityModel.ArmPose.EMPTY;
		model.rightArmPose = BipedEntityModel.ArmPose.EMPTY;

		float timeSec = (System.currentTimeMillis() % 120000L) / 1000.0F;
		float bodyYaw = selected ? (float) Math.sin(timeSec * 1.4F) * 28.0F : -22.0F;
		float lookX = MathHelper.clamp((float) (mouseX - centerX) / 85.0F, -0.45F, 0.45F);
		float lookY = MathHelper.clamp((float) (mouseY - centerY) / 85.0F, -0.25F, 0.25F);

		model.head.setAngles(lookY * 0.35F, lookX * 0.45F, 0.0F);
		model.hat.copyTransform(model.head);
		model.body.setAngles(0.0F, 0.0F, 0.0F);
		model.jacket.copyTransform(model.body);
		model.rightArm.setAngles(0.06F, 0.0F, 0.05F);
		model.rightSleeve.copyTransform(model.rightArm);
		model.leftArm.setAngles(-0.06F, 0.0F, -0.05F);
		model.leftSleeve.copyTransform(model.leftArm);
		model.rightLeg.setAngles(0.0F, 0.0F, 0.0F);
		model.rightPants.copyTransform(model.rightLeg);
		model.leftLeg.setAngles(0.0F, 0.0F, 0.0F);
		model.leftPants.copyTransform(model.leftLeg);

		RenderSystem.enableDepthTest();
		DiffuseLighting.disableGuiDepthLighting();

		MatrixStack matrices = context.getMatrices();
		matrices.push();
		matrices.translate((float) centerX, (float) centerY, 80.0F);
		float scale = 42.0F;
		matrices.scale(scale, scale, -scale);
		matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(10.0F));
		matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(bodyYaw));
		matrices.translate(0.0F, -0.50F, 0.0F);

		VertexConsumer vc = context.getVertexConsumers().getBuffer(RenderLayer.getEntityTranslucent(preset.texture));
		model.render(matrices, vc, LightmapTextureManager.MAX_LIGHT_COORDINATE, OverlayTexture.DEFAULT_UV);
		context.draw();

		matrices.pop();
		DiffuseLighting.enableGuiDepthLighting();
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/ClientThirstState.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.survival.ThirstManager;
import net.minecraft.util.math.MathHelper;

public class ClientThirstState {
	private static float thirst = ThirstManager.BASE_MAX;
	private static float food = ThirstManager.BASE_MAX;

	public static void reset() {
		thirst = ThirstManager.BASE_MAX;
		food = ThirstManager.BASE_MAX;
	}

	public static float getThirst() {
		return thirst;
	}

	public static float getFood() {
		return food;
	}

	public static float getThirstExcess() {
		return Math.max(0.0F, thirst - ThirstManager.BASE_MAX);
	}

	public static float getFoodExcess() {
		return Math.max(0.0F, food - ThirstManager.BASE_MAX);
	}

	public static float getTotalExcess() {
		return getThirstExcess() + getFoodExcess();
	}

	public static void setThirst(float value) {
		thirst = MathHelper.clamp(value, 0.0F, ThirstManager.OVERFILL_MAX);
	}

	public static void setVitals(float nextThirst, float nextFood) {
		thirst = MathHelper.clamp(nextThirst, 0.0F, ThirstManager.OVERFILL_MAX);
		food = MathHelper.clamp(nextFood, 0.0F, ThirstManager.OVERFILL_MAX);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/HudBarAnimator.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.util.math.MathHelper;

public class HudBarAnimator {
	public static final class BarState {
		public float lastTarget = -1.0F;
		public float target = 1.0F;
		public float display = 1.0F;
		public float dropTrail = 1.0F;
		private long dropHoldUntilNs = 0L;

		public void update(float rawTarget, float dtSeconds, long nowNs, boolean reset) {
			float clamped = MathHelper.clamp(rawTarget, 0.0F, 1.0F);
			this.target = clamped;

			if (reset || this.lastTarget < 0.0F) {
				this.lastTarget = clamped;
				this.display = clamped;
				this.dropTrail = clamped;
				this.dropHoldUntilNs = 0L;
				return;
			}

			if (clamped < this.lastTarget - 0.0005F) {
				// Втрата: основна лінія падає одразу, додаткова лінія плавно її наздоганяє
				this.dropTrail = Math.max(this.dropTrail, Math.max(this.display, this.lastTarget));
				this.display = clamped;
				if (this.dropTrail - clamped >= 0.02F) {
					this.dropHoldUntilNs = nowNs + 160_000_000L;
				}
			}
			this.lastTarget = clamped;

			// Відновлення: основна лінія плавно наздоганяє зелену лінію target
			if (this.display < clamped) {
				float healSpeed = 5.5F;
				this.display += (clamped - this.display) * Math.min(1.0F, dtSeconds * healSpeed);
				if (Math.abs(clamped - this.display) < 0.002F) {
					this.display = clamped;
				}
			} else if (this.display > clamped) {
				this.display = clamped;
			}

			// Шлейф втрати плавно зменшується до нового значення
			if (this.dropTrail > clamped) {
				if (nowNs >= this.dropHoldUntilNs) {
					float dropSpeed = 4.2F;
					this.dropTrail += (clamped - this.dropTrail) * Math.min(1.0F, dtSeconds * dropSpeed);
					if (Math.abs(this.dropTrail - clamped) < 0.002F) {
						this.dropTrail = clamped;
					}
				}
			} else {
				this.dropTrail = clamped;
			}
		}
	}

	public final BarState hp = new BarState();
	public final BarState immunity = new BarState();
	public final BarState food = new BarState();
	public final BarState thirst = new BarState();

	private int lastPlayerId = Integer.MIN_VALUE;
	private long lastFrameNs = 0L;

	public void tickAndUpdate(int playerId, float hpRatio, float foodRatio, float thirstRatio) {
		tickAndUpdate(playerId, hpRatio, foodRatio, thirstRatio, 0.75F);
	}

	public void tickAndUpdate(int playerId, float hpRatio, float foodRatio, float thirstRatio, float immunityRatio) {
		long nowNs = System.nanoTime();
		float dtSeconds = this.lastFrameNs == 0L
			? 0.016F
			: MathHelper.clamp((nowNs - this.lastFrameNs) / 1_000_000_000.0F, 0.001F, 0.1F);
		this.lastFrameNs = nowNs;

		boolean reset = this.lastPlayerId != playerId;
		this.lastPlayerId = playerId;

		this.hp.update(hpRatio, dtSeconds, nowNs, reset);
		this.immunity.update(immunityRatio, dtSeconds, nowNs, reset);
		this.food.update(foodRatio, dtSeconds, nowNs, reset);
		this.thirst.update(thirstRatio, dtSeconds, nowNs, reset);
	}

	public static void drawAnimatedLineBar(
		DrawContext context,
		int x,
		int y,
		int width,
		int height,
		BarState state,
		int mainColor,
		int dropTrailColor,
		int healColor
	) {
		// Темна рамка + фон треку
		context.fill(x, y, x + width, y + height, 0xD80A0D10);
		context.fill(x + 1, y + 1, x + width - 1, y + height - 1, 0xBB1A2026);

		int innerMax = width - 2;
		int displayW = Math.round(innerMax * MathHelper.clamp(state.display, 0.0F, 1.0F));
		int targetW = Math.round(innerMax * MathHelper.clamp(state.target, 0.0F, 1.0F));
		int dropW = Math.round(innerMax * MathHelper.clamp(state.dropTrail, 0.0F, 1.0F));

		int baseRight = Math.max(displayW, targetW);
		if (dropW > baseRight) {
			context.fill(x + 1 + baseRight, y + 1, x + 1 + dropW, y + height - 1, dropTrailColor);
			context.fill(x + 1 + baseRight, y + 1, x + 1 + dropW, y + 2, 0x33FFFFFF);
		}

		if (targetW > displayW) {
			context.fill(x + 1 + displayW, y + 1, x + 1 + targetW, y + height - 1, healColor);
			context.fill(x + 1 + displayW, y + 1, x + 1 + targetW, y + 2, 0x33FFFFFF);
		}

		if (displayW > 0) {
			context.fill(x + 1, y + 1, x + 1 + displayW, y + height - 1, mainColor);
			context.fill(x + 1, y + 1, x + 1 + displayW, y + 2, 0x2EFFFFFF);
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/AfterimageOverlayRenderer.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.MineCuMod;
import com.minecu.registry.ModSounds;
import com.minecu.registry.ModStatusEffects;
import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.client.sound.PositionedSoundInstance;
import net.minecraft.client.sound.SoundInstance;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.client.util.ScreenshotRecorder;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.sound.SoundCategory;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;

public class AfterimageOverlayRenderer {
	private static final Identifier TEXTURE_ID = Identifier.of(MineCuMod.MOD_ID, "dynamic_afterimage");
	private static NativeImageBackedTexture uploadedTexture = null;
	private static SoundInstance activeSound = null;
	private static int trackedTotalDuration = 0;
	private static int lastSeenDuration = -1;
	private static boolean pendingClear = false;
	private static int captureSeed = 1;
	private static float externalSoundMultiplier = 1.0F;
	private static float lastPushedMultiplier = 1.0F;

	public static float getExternalSoundMultiplier() {
		return externalSoundMultiplier;
	}

	public static void reset() {
		trackedTotalDuration = 0;
		lastSeenDuration = -1;
		pendingClear = true;
		externalSoundMultiplier = 1.0F;
		lastPushedMultiplier = 1.0F;
	}

	public static void tickAudioDuck(MinecraftClient client) {
		if (client == null) {
			externalSoundMultiplier = 1.0F;
			lastPushedMultiplier = 1.0F;
			return;
		}
		float target = 1.0F;
		if (client.getCameraEntity() instanceof PlayerEntity player && player.isAlive()) {
			StatusEffectInstance effect = player.getStatusEffect(ModStatusEffects.AFTERIMAGE);
			if (effect != null && effect.getDuration() > 0) {
				if (effect.isInfinite()) {
					target = 0.04F;
				} else {
					int denom = Math.max(20, Math.max(trackedTotalDuration, effect.getDuration()));
					float ratio = MathHelper.clamp(effect.getDuration() / (float) denom, 0.0F, 1.0F);
					target = 0.04F + 0.14F * (1.0F - ratio);
				}
			}
		}

		if (externalSoundMultiplier > target) {
			externalSoundMultiplier = Math.max(target, externalSoundMultiplier - 0.30F);
		} else if (externalSoundMultiplier < target) {
			externalSoundMultiplier = Math.min(target, externalSoundMultiplier + 0.05F);
		}

		boolean snappedToFull = externalSoundMultiplier >= 0.999F && lastPushedMultiplier < 0.999F;
		if (snappedToFull || Math.abs(externalSoundMultiplier - lastPushedMultiplier) >= 0.015F) {
			lastPushedMultiplier = externalSoundMultiplier;
			if (client.getSoundManager() != null && client.options != null) {
				client.getSoundManager().updateSoundVolume(
					SoundCategory.MASTER,
					client.options.getSoundVolume(SoundCategory.MASTER)
				);
			}
		}
	}

	private static void stopActiveSound(MinecraftClient client) {
		if (activeSound != null && client != null && client.getSoundManager() != null) {
			client.getSoundManager().stop(activeSound);
		}
		activeSound = null;
	}

	private static void releaseTexture(MinecraftClient client, boolean stopSound) {
		if (uploadedTexture != null && client != null && client.getTextureManager() != null) {
			client.getTextureManager().destroyTexture(TEXTURE_ID);
			uploadedTexture = null;
		}
		if (stopSound) {
			stopActiveSound(client);
		}
		trackedTotalDuration = 0;
		lastSeenDuration = -1;
		pendingClear = false;
	}

	public static void render(DrawContext context, RenderTickCounter tickCounter) {
		MinecraftClient client = MinecraftClient.getInstance();
		if (client == null) {
			return;
		}
		if (pendingClear) {
			releaseTexture(client, true);
		}
		if (!(client.getCameraEntity() instanceof PlayerEntity player) || !player.isAlive()) {
			if (uploadedTexture != null || activeSound != null) {
				releaseTexture(client, true);
			}
			return;
		}

		StatusEffectInstance effect = player.getStatusEffect(ModStatusEffects.AFTERIMAGE);
		if (effect == null || effect.getDuration() <= 0) {
			if (uploadedTexture != null) {
				releaseTexture(client, false);
			}
			return;
		}

		int duration = effect.getDuration();
		boolean retriggered = uploadedTexture == null || (!effect.isInfinite() && duration > lastSeenDuration + 4);
		if (retriggered) {
			captureSeed = Math.max(1, player.age + duration * 17);
			if (!captureDistortedFrame(client)) {
				return;
			}
			stopActiveSound(client);
			activeSound = PositionedSoundInstance.master(ModSounds.AFTERIMAGE_LOBOTOMY, 1.0F, 0.95F);
			if (client.getSoundManager() != null) {
				client.getSoundManager().play(activeSound);
			}
			trackedTotalDuration = effect.isInfinite() ? 200 : Math.max(20, duration);
		}
		lastSeenDuration = duration;

		if (uploadedTexture == null) {
			return;
		}

		float alpha;
		if (effect.isInfinite()) {
			alpha = 0.65F;
		} else {
			float exactRemaining = Math.max(0.0F, duration - tickCounter.getTickDelta(true));
			float ratio = MathHelper.clamp(exactRemaining / (float) Math.max(1, trackedTotalDuration), 0.0F, 1.0F);
			alpha = 0.90F * (float) Math.pow(ratio, 1.35);
		}
		if (alpha <= 0.008F) {
			return;
		}

		int sw = context.getScaledWindowWidth();
		int sh = context.getScaledWindowHeight();

		RenderSystem.disableDepthTest();
		RenderSystem.depthMask(false);
		RenderSystem.enableBlend();
		RenderSystem.defaultBlendFunc();
		RenderSystem.setShaderColor(1.0F, 1.0F, 1.0F, alpha);
		context.drawTexture(TEXTURE_ID, 0, 0, 0.0F, 0.0F, sw, sh, sw, sh);
		RenderSystem.setShaderColor(1.0F, 1.0F, 1.0F, 1.0F);
		RenderSystem.disableBlend();
		RenderSystem.depthMask(true);
		RenderSystem.enableDepthTest();
	}

	private static boolean captureDistortedFrame(MinecraftClient client) {
		NativeImage distorted = null;
		boolean ownershipTransferred = false;
		try (NativeImage raw = ScreenshotRecorder.takeScreenshot(client.getFramebuffer())) {
			int srcW = raw.getWidth();
			int srcH = raw.getHeight();
			if (srcW <= 0 || srcH <= 0) {
				return false;
			}

			int dstW = Math.min(384, Math.max(64, srcW));
			int dstH = Math.max(36, Math.round((float) srcH * dstW / (float) srcW));
			distorted = new NativeImage(dstW, dstH, false);

			for (int y = 0; y < dstH; y++) {
				int bandHash = ((y / 7) * 1103515245 + captureSeed * 12345) >>> 16;
				float glitchShift = ((bandHash & 7) == 0) ? ((bandHash % 15) - 7) : 0.0F;
				float wave = (float) Math.sin(y * 0.17F + captureSeed * 0.3F) * 1.8F;
				float ny = (y + 0.5F) / dstH - 0.5F;

				for (int x = 0; x < dstW; x++) {
					float nx = (x + 0.5F) / dstW - 0.5F;
					float zoomX = 0.5F + nx * 0.94F;
					float zoomY = 0.5F + ny * 0.94F;

					int sx = Math.round(zoomX * srcW + (wave + glitchShift) * (srcW / (float) dstW));
					int sy = Math.round(zoomY * srcH);
					int split = Math.max(1, Math.round((1.5F + Math.abs(nx) * 6.5F) * (srcW / (float) dstW)));

					int cR = sampleColor(raw, sx + split, sy, srcW, srcH);
					int cG = sampleColor(raw, sx, sy, srcW, srcH);
					int cB = sampleColor(raw, sx - split, sy, srcW, srcH);

					int r = cR & 0xFF;
					int g = (cG >>> 8) & 0xFF;
					int b = (cB >>> 16) & 0xFF;

					int lum = (r * 299 + g * 587 + b * 114) / 1000;
					int outR;
					int outG;
					int outB;

					if (lum > 142) {
						// Пересвіт та сліпучий ореол у світлих зонах
						float boost = (lum - 142) / 113.0F;
						outR = clampByte(r + 80 + Math.round(boost * 115));
						outG = clampByte(g + 72 + Math.round(boost * 105));
						outB = clampByte(b + 55 + Math.round(boost * 90));
					} else {
						// Часткова інверсія та соляризація темних/середніх ділянок
						int invR = 255 - r;
						int invG = 255 - g;
						int invB = 255 - b;
						outR = clampByte(Math.round(r * 0.20F + invR * 0.80F + (lum > 105 ? 26 : 0)));
						outG = clampByte(Math.round(g * 0.24F + invG * 0.76F));
						outB = clampByte(Math.round(b * 0.20F + invB * 0.80F + (lum < 45 ? 18 : 0)));
					}

					if ((y & 1) == 0) {
						outR = clampByte(Math.round(outR * 0.92F));
						outG = clampByte(Math.round(outG * 0.92F));
						outB = clampByte(Math.round(outB * 0.92F));
					}

					distorted.setColor(x, y, 0xFF000000 | (outB << 16) | (outG << 8) | outR);
				}
			}

			releaseTexture(client, false);
			uploadedTexture = new NativeImageBackedTexture(distorted);
			ownershipTransferred = true;
			client.getTextureManager().registerTexture(TEXTURE_ID, uploadedTexture);
			return true;
		} catch (Throwable t) {
			MineCuMod.LOGGER.warn("Failed to capture distorted afterimage frame", t);
			return false;
		} finally {
			if (!ownershipTransferred && distorted != null) {
				distorted.close();
			}
		}
	}

	private static int sampleColor(NativeImage img, int x, int y, int w, int h) {
		int cx = MathHelper.clamp(x, 0, w - 1);
		int cy = MathHelper.clamp(y, 0, h - 1);
		return img.getColor(cx, cy);
	}

	private static int clampByte(int value) {
		return MathHelper.clamp(value, 0, 255);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/PainOverlayRenderer.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.MineCuMod;
import com.minecu.registry.ModStatusEffects;
import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;

public class PainOverlayRenderer {
	private static final Identifier TEXTURE_ID = Identifier.of(MineCuMod.MOD_ID, "dynamic_pain_vignette");
	private static final int TEX_W = 160;
	private static final int TEX_H = 90;
	private static NativeImageBackedTexture uploadedTexture = null;
	private static int lastPainLevel = -1;
	private static boolean pendingClear = false;

	public static void reset() {
		lastPainLevel = -1;
		pendingClear = true;
	}

	private static void releaseTexture(MinecraftClient client) {
		if (uploadedTexture != null && client != null && client.getTextureManager() != null) {
			client.getTextureManager().destroyTexture(TEXTURE_ID);
			uploadedTexture = null;
		}
		lastPainLevel = -1;
		pendingClear = false;
	}

	public static void render(DrawContext context, RenderTickCounter tickCounter) {
		MinecraftClient client = MinecraftClient.getInstance();
		if (client == null) {
			return;
		}
		if (pendingClear) {
			releaseTexture(client);
		}
		if (!(client.getCameraEntity() instanceof PlayerEntity player) || !player.isAlive() || player.isSpectator()) {
			if (uploadedTexture != null) {
				releaseTexture(client);
			}
			return;
		}

		StatusEffectInstance effect = player.getStatusEffect(ModStatusEffects.PAIN);
		if (effect == null || effect.getDuration() == 0) {
			if (uploadedTexture != null) {
				releaseTexture(client);
			}
			return;
		}

		int painLevel = MathHelper.clamp(effect.getAmplifier() + 1, 1, 10);
		if (uploadedTexture == null || lastPainLevel != painLevel) {
			if (!rebuildTexture(client, painLevel)) {
				return;
			}
			lastPainLevel = painLevel;
		}

		float pulse = 1.0F;
		if (painLevel >= 4) {
			float timeSec = (System.currentTimeMillis() % 60000L) / 1000.0F;
			float speed = 2.6F + painLevel * 0.45F;
			pulse = 0.88F + 0.12F * (float) Math.sin(timeSec * speed);
		}

		int sw = context.getScaledWindowWidth();
		int sh = context.getScaledWindowHeight();

		RenderSystem.disableDepthTest();
		RenderSystem.depthMask(false);
		RenderSystem.enableBlend();
		RenderSystem.defaultBlendFunc();
		RenderSystem.setShaderColor(1.0F, 1.0F, 1.0F, pulse);
		context.drawTexture(TEXTURE_ID, 0, 0, 0.0F, 0.0F, sw, sh, sw, sh);
		RenderSystem.setShaderColor(1.0F, 1.0F, 1.0F, 1.0F);
		RenderSystem.disableBlend();
		RenderSystem.depthMask(true);
		RenderSystem.enableDepthTest();
	}

	private static boolean rebuildTexture(MinecraftClient client, int painLevel) {
		NativeImage img = null;
		boolean transferred = false;
		try {
			img = new NativeImage(TEX_W, TEX_H, false);
			float strength = MathHelper.clamp(painLevel / 10.0F, 0.10F, 1.0F);
			float innerStart = MathHelper.lerp(strength, 0.78F, 0.24F);
			float maxAlpha = MathHelper.lerp(strength, 0.28F, 0.88F);
			float ramp = Math.max(0.18F, 1.12F - innerStart);

			for (int y = 0; y < TEX_H; y++) {
				float ny = ((y + 0.5F) / TEX_H) * 2.0F - 1.0F;
				for (int x = 0; x < TEX_W; x++) {
					float nx = ((x + 0.5F) / TEX_W) * 2.0F - 1.0F;
					float radial = (float) Math.sqrt(nx * nx * 0.82F + ny * ny);
					float box = Math.max(Math.abs(nx), Math.abs(ny));
					float veinNoise = 0.035F * (float) Math.sin(nx * 14.0F + ny * 9.0F)
						+ 0.025F * (float) Math.cos(nx * 23.0F - ny * 17.0F);
					float dist = radial * 0.62F + box * 0.38F + veinNoise;

					float t = MathHelper.clamp((dist - innerStart) / ramp, 0.0F, 1.0F);
					t = t * t * (3.0F - 2.0F * t);

					int a = MathHelper.clamp(Math.round(t * maxAlpha * 255.0F), 0, 240);
					int r = MathHelper.clamp(Math.round(MathHelper.lerp(t, 196.0F, 132.0F)), 0, 255);
					int g = MathHelper.clamp(Math.round(MathHelper.lerp(t, 18.0F, 6.0F)), 0, 255);
					int b = MathHelper.clamp(Math.round(MathHelper.lerp(t, 22.0F, 10.0F)), 0, 255);

					img.setColor(x, y, (a << 24) | (b << 16) | (g << 8) | r);
				}
			}

			releaseTexture(client);
			uploadedTexture = new NativeImageBackedTexture(img);
			transferred = true;
			client.getTextureManager().registerTexture(TEXTURE_ID, uploadedTexture);
			return true;
		} catch (Throwable t) {
			MineCuMod.LOGGER.warn("Failed to build pain vignette texture", t);
			return false;
		} finally {
			if (!transferred && img != null) {
				img.close();
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/BoneReductionScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyHealthState;
import com.minecu.network.LegTraumaActionC2SPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;

public class BoneReductionScreen extends Screen {
	private static final int PANEL_W = 336;
	private static final int PANEL_H = 216;
	private static final int BTN_W = 70;
	private static final int BTN_H = 16;
	private static final float SNAP_RADIUS = 13.0F;

	private final int legIndex;
	private final Screen returnScreen;
	private final float startOffsetX;
	private final float startOffsetY;
	private final float startAngleRad;
	private final float startDist;

	private float boneOffsetX;
	private float boneOffsetY;
	private boolean dragging = false;
	private double dragGrabDx = 0.0;
	private double dragGrabDy = 0.0;
	private boolean completed = false;
	private long completedAtMs = 0L;

	public BoneReductionScreen(int legIndex, Screen returnScreen) {
		super(Text.translatable("gui.mine_cu.reduction.title"));
		this.legIndex = MathHelper.clamp(legIndex, 0, 1);
		this.returnScreen = returnScreen;
		this.startOffsetX = this.legIndex == 0 ? -36.0F : 36.0F;
		this.startOffsetY = 22.0F;
		this.startAngleRad = this.legIndex == 0 ? -0.34F : 0.34F;
		this.startDist = (float) Math.hypot(this.startOffsetX, this.startOffsetY);
		this.boneOffsetX = this.startOffsetX;
		this.boneOffsetY = this.startOffsetY;
	}

	@Override
	public boolean shouldPause() {
		return false;
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void tick() {
		super.tick();
		if (this.completed && System.currentTimeMillis() - this.completedAtMs >= 320L) {
			finishAndReturn();
			return;
		}
		if (!this.completed && ClientBodyHealthState.getLegTraumaType(this.legIndex) != BodyHealthState.TRAUMA_DISPLACEMENT) {
			finishAndReturn();
		}
	}

	private void finishAndReturn() {
		if (this.client != null) {
			this.client.setScreen(this.returnScreen);
		}
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		super.render(context, mouseX, mouseY, delta);

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;

		// Темний тактичний корпус
		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF2B3540);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, 0xFFF59E0B);
		context.fill(px + 2, py + 4, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);

		String legLabel = this.legIndex == 0 ? "ЛІВА НОГА" : "ПРАВА НОГА";
		context.drawText(this.textRenderer, "ВПРАВЛЕННЯ КІСТКИ: " + legLabel, px + 14, py + 11, 0xFFE6EDF3, false);

		float dist = (float) Math.hypot(this.boneOffsetX, this.boneOffsetY);
		int matchPct = this.completed ? 100 : MathHelper.clamp(Math.round((1.0F - dist / Math.max(1.0F, this.startDist)) * 100.0F), 0, 99);
		String pctStr = "Збіг: " + matchPct + "%";
		int pctCol = (dist <= SNAP_RADIUS || this.completed) ? 0xFF4ADE80 : 0xFFF59E0B;
		context.drawText(this.textRenderer, pctStr, px + PANEL_W - 14 - this.textRenderer.getWidth(pctStr), py + 11, pctCol, false);

		context.drawText(this.textRenderer, "Ліворуч: норма · Справа: перетягніть кістку в контур", px + 14, py + 23, 0xFF9AA5B1, false);
		context.fill(px + 12, py + 34, px + PANEL_W - 12, py + 35, 0xFF222A33);

		// Ліва область: зразок нормальної кістки
		int leftBoxX = px + 12;
		int leftBoxY = py + 40;
		int leftBoxW = 112;
		int leftBoxH = 142;
		context.fill(leftBoxX, leftBoxY, leftBoxX + leftBoxW, leftBoxY + leftBoxH, 0xFF202730);
		context.fill(leftBoxX + 1, leftBoxY + 1, leftBoxX + leftBoxW - 1, leftBoxY + leftBoxH - 1, 0xFF0C1014);
		context.drawCenteredTextWithShadow(this.textRenderer, "НОРМА", leftBoxX + leftBoxW / 2, leftBoxY + 6, 0xFF94A3B8);
		drawBone(context, leftBoxX + leftBoxW / 2, leftBoxY + 78, 0.0F, 1.0F, 0xFFE2E8F0, 0xFF475569);

		// Права область: зона (контур кістки) + зміщена кістка
		int rightBoxX = px + 132;
		int rightBoxY = py + 40;
		int rightBoxW = PANEL_W - 144;
		int rightBoxH = 142;
		context.fill(rightBoxX, rightBoxY, rightBoxX + rightBoxW, rightBoxY + rightBoxH, 0xFF202730);
		context.fill(rightBoxX + 1, rightBoxY + 1, rightBoxX + rightBoxW - 1, rightBoxY + rightBoxH - 1, 0xFF0C1014);
		context.drawCenteredTextWithShadow(this.textRenderer, "ВСТАВИТИ В ЗОНУ", rightBoxX + rightBoxW / 2, rightBoxY + 6, 0xFFF59E0B);

		int targetX = rightBoxX + rightBoxW / 2;
		int targetY = rightBoxY + 78;

		boolean aligned = dist <= SNAP_RADIUS || this.completed;
		int slotFill = aligned ? 0x4422C55E : 0x26F59E0B;
		int slotOutline = aligned ? 0xFF22C55E : 0xFFD97706;
		drawBone(context, targetX, targetY, 0.0F, 1.12F, slotFill, slotOutline);

		// Поточна позиція та кут зміщеної кістки
		float curX = targetX + this.boneOffsetX;
		float curY = targetY + this.boneOffsetY;
		float angleFactor = MathHelper.clamp(dist / Math.max(1.0F, this.startDist), 0.0F, 1.0F);
		float curAngle = this.completed ? 0.0F : this.startAngleRad * angleFactor;

		boolean hoverBone = !this.completed && Math.abs(mouseX - curX) <= 20 && Math.abs(mouseY - curY) <= 44;
		int boneMain = this.completed ? 0xFF86EFAC : (aligned ? 0xFFBBF7D0 : 0xFFE2E8F0);
		int boneEdge = this.completed ? 0xFF16A34A : (this.dragging ? 0xFFF59E0B : (hoverBone ? 0xFFFFFFFF : 0xFF64748B));
		drawBone(context, curX, curY, curAngle, 1.0F, boneMain, boneEdge);

		String footHint = this.completed
			? "Кістку успішно вправлено!"
			: (aligned
				? "Відпустіть ЛКМ, щоб зафіксувати кістку на місці"
				: "Затисніть ЛКМ на зміщеній кістці і перетягніть у контур");
		int footCol = (this.completed || aligned) ? 0xFF4ADE80 : 0xFF9AA5B1;
		context.drawText(this.textRenderer, footHint, px + 14, py + PANEL_H - 22, footCol, false);

		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;
		drawTacticalButton(context, closeX, btnY, BTN_W, BTN_H, "Назад", mouseX, mouseY, 0xFFDC2626);
	}

	private static void drawBone(
		DrawContext context,
		float cx,
		float cy,
		float angleRad,
		float scale,
		int fillColor,
		int borderColor
	) {
		context.getMatrices().push();
		context.getMatrices().translate(cx, cy, 0.0F);
		if (Math.abs(angleRad) > 0.001F) {
			context.getMatrices().multiply(RotationAxis.POSITIVE_Z.rotation(angleRad));
		}
		context.getMatrices().scale(scale, scale, 1.0F);

		// Контур кістки (діафіз + верхні та нижні виростки)
		drawBonePass(context, 7, 36, 9, 4, borderColor);
		// Внутрішня частина кістки
		drawBonePass(context, 5, 34, 7, 2, fillColor);

		context.getMatrices().pop();
	}

	private static void drawBonePass(DrawContext context, int shaftHalfW, int shaftHalfH, int knobR, int knobSpread, int color) {
		// Стрижень кістки
		context.fill(-shaftHalfW, -shaftHalfH, shaftHalfW, shaftHalfH, color);
		// Верхні 2 суглобові головки
		BodySilhouetteRenderer.fillCircle(context, -knobSpread, -shaftHalfH, knobR, color);
		BodySilhouetteRenderer.fillCircle(context, knobSpread, -shaftHalfH, knobR, color);
		// Нижні 2 суглобові головки
		BodySilhouetteRenderer.fillCircle(context, -knobSpread, shaftHalfH, knobR, color);
		BodySilhouetteRenderer.fillCircle(context, knobSpread, shaftHalfH, knobR, color);
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}
		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;

		if (mouseX >= closeX && mouseX <= closeX + BTN_W && mouseY >= btnY && mouseY <= btnY + BTN_H) {
			finishAndReturn();
			return true;
		}
		if (this.completed) {
			return true;
		}

		int rightBoxX = px + 132;
		int rightBoxW = PANEL_W - 144;
		int targetX = rightBoxX + rightBoxW / 2;
		int targetY = py + 40 + 78;
		float curX = targetX + this.boneOffsetX;
		float curY = targetY + this.boneOffsetY;

		if (Math.abs(mouseX - curX) <= 24 && Math.abs(mouseY - curY) <= 46) {
			this.dragging = true;
			this.dragGrabDx = mouseX - curX;
			this.dragGrabDy = mouseY - curY;
			return true;
		}
		return super.mouseClicked(mouseX, mouseY, button);
	}

	@Override
	public boolean mouseDragged(double mouseX, double mouseY, int button, double deltaX, double deltaY) {
		if (this.dragging && button == 0 && !this.completed) {
			int px = (this.width - PANEL_W) / 2;
			int py = (this.height - PANEL_H) / 2;
			int rightBoxX = px + 132;
			int rightBoxW = PANEL_W - 144;
			int targetX = rightBoxX + rightBoxW / 2;
			int targetY = py + 40 + 78;

			float nextX = (float) (mouseX - this.dragGrabDx) - targetX;
			float nextY = (float) (mouseY - this.dragGrabDy) - targetY;
			this.boneOffsetX = MathHelper.clamp(nextX, -76.0F, 76.0F);
			this.boneOffsetY = MathHelper.clamp(nextY, -34.0F, 34.0F);

			if (Math.hypot(this.boneOffsetX, this.boneOffsetY) <= 5.5F) {
				completeReduction();
			}
			return true;
		}
		return super.mouseDragged(mouseX, mouseY, button, deltaX, deltaY);
	}

	@Override
	public boolean mouseReleased(double mouseX, double mouseY, int button) {
		if (button == 0 && this.dragging) {
			this.dragging = false;
			if (!this.completed && Math.hypot(this.boneOffsetX, this.boneOffsetY) <= SNAP_RADIUS) {
				completeReduction();
			}
			return true;
		}
		return super.mouseReleased(mouseX, mouseY, button);
	}

	private void completeReduction() {
		this.completed = true;
		this.dragging = false;
		this.boneOffsetX = 0.0F;
		this.boneOffsetY = 0.0F;
		this.completedAtMs = System.currentTimeMillis();

		ClientPlayNetworking.send(new LegTraumaActionC2SPayload(
			LegTraumaActionC2SPayload.ACTION_FINISH_REDUCTION,
			0,
			this.legIndex,
			false
		));
		ClientBodyHealthState.clearDisplacementOptimistic(this.legIndex);
		if (this.client != null && this.client.player != null) {
			this.client.player.playSound(SoundEvents.ENTITY_SKELETON_STEP, 0.9F, 1.3F);
		}
	}

	private void drawTacticalButton(
		DrawContext context,
		int bx,
		int by,
		int bw,
		int bh,
		String label,
		int mouseX,
		int mouseY,
		int accentColor
	) {
		boolean hover = mouseX >= bx && mouseX <= bx + bw && mouseY >= by && mouseY <= by + bh;
		int border = hover ? accentColor : 0xFF2F3A46;
		int bg = hover ? 0xFF1F2730 : 0xFF12171D;
		int textCol = hover ? 0xFFFFFFFF : 0xFFCBD5E1;

		context.fill(bx, by, bx + bw, by + bh, border);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, bg);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + 2, hover ? accentColor : 0xFF222B35);
		int tw = this.textRenderer.getWidth(label);
		context.drawText(this.textRenderer, label, bx + (bw - tw) / 2, by + (bh - 8) / 2, textCol, false);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/SplintApplyScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.health.BodyHealthState;
import com.minecu.health.BodyPart;
import com.minecu.item.SplintItem;
import com.minecu.network.CloseMedicalInspectC2SPayload;
import com.minecu.network.LegTraumaActionC2SPayload;
import com.minecu.network.TargetMedicalActionC2SPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.item.ItemStack;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Hand;
import net.minecraft.util.math.MathHelper;

import java.util.UUID;

public class SplintApplyScreen extends Screen {
	private enum Stage {
		SELECT_LEG,
		MINIGAME
	}

	private static final int PANEL_W = 356;
	private static final int PANEL_H = 228;
	private static final int BTN_W = 68;
	private static final int BTN_H = 16;

	private final int handIndex;
	private final boolean medical;
	private final UUID targetUuid;
	private final String targetName;
	private final int slotIndex;
	private final Screen returnScreen;

	private Stage stage = Stage.SELECT_LEG;
	private int legIndex = 0;

	private final int wrapCount;
	private final boolean[] locked;
	private final float[] pull;
	private final float[] targetPull;
	private int activeStrap = -1;
	private float dragStartAnchorX = 0.0F;
	private boolean completed = false;
	private long completedAtMs = 0L;

	private String feedbackMsg = "";
	private int feedbackColor = 0xFFF59E0B;
	private long feedbackUntilMs = 0L;

	public SplintApplyScreen(int handIndex, boolean medical) {
		super(Text.translatable("gui.mine_cu.splint.title"));
		this.handIndex = handIndex;
		this.medical = medical;
		this.targetUuid = null;
		this.targetName = "";
		this.slotIndex = -1;
		this.returnScreen = null;
		this.wrapCount = medical ? 3 : 2;
		this.locked = new boolean[this.wrapCount];
		this.pull = new float[this.wrapCount];
		this.targetPull = new float[this.wrapCount];

		boolean leftEligible = isLegEligible(0);
		boolean rightEligible = isLegEligible(1);
		if (leftEligible && !rightEligible) {
			this.legIndex = 0;
			this.stage = Stage.MINIGAME;
		} else if (rightEligible && !leftEligible) {
			this.legIndex = 1;
			this.stage = Stage.MINIGAME;
		} else {
			this.stage = Stage.SELECT_LEG;
		}
	}

	public SplintApplyScreen(
		UUID targetUuid,
		String targetName,
		int slotIndex,
		int legIndex,
		boolean medical,
		Screen returnScreen
	) {
		super(Text.translatable("gui.mine_cu.splint.title"));
		this.handIndex = 0;
		this.medical = medical;
		this.targetUuid = targetUuid;
		this.targetName = targetName == null ? "" : targetName;
		this.slotIndex = slotIndex;
		this.legIndex = MathHelper.clamp(legIndex, 0, 1);
		this.returnScreen = returnScreen;
		this.wrapCount = medical ? 3 : 2;
		this.locked = new boolean[this.wrapCount];
		this.pull = new float[this.wrapCount];
		this.targetPull = new float[this.wrapCount];
		this.stage = Stage.MINIGAME;
	}

	public boolean isTargetMode() {
		return this.targetUuid != null;
	}

	@Override
	public boolean shouldPause() {
		return false;
	}

	@Override
	public void close() {
		if (this.targetUuid != null && this.returnScreen == null) {
			ClientPlayNetworking.send(new CloseMedicalInspectC2SPayload());
		}
		if (this.returnScreen != null && this.client != null) {
			if (this.returnScreen instanceof PlayerMedicalInspectScreen inspectScreen) {
				inspectScreen.onResumeFromBandage();
			}
			this.client.setScreen(this.returnScreen);
			return;
		}
		super.close();
	}

	@Override
	public void tick() {
		super.tick();
		if (this.completed && System.currentTimeMillis() - this.completedAtMs >= 280L) {
			close();
		}
	}

	private boolean isLegEligible(int leg) {
		int t = this.targetUuid != null ? ClientMedicalInspectState.getLegTraumaType(leg) : ClientBodyHealthState.getLegTraumaType(leg);
		int ticks = this.targetUuid != null ? ClientMedicalInspectState.getLegTraumaTicks(leg) : ClientBodyHealthState.getLegTraumaTicks(leg);
		boolean splinted = this.targetUuid != null ? ClientMedicalInspectState.isLegSplinted(leg) : ClientBodyHealthState.isLegSplinted(leg);
		return t != BodyHealthState.TRAUMA_NONE && ticks > 0 && !splinted;
	}

	private int getTraumaType(int leg) {
		return this.targetUuid != null ? ClientMedicalInspectState.getLegTraumaType(leg) : ClientBodyHealthState.getLegTraumaType(leg);
	}

	private int getTraumaTicks(int leg) {
		return this.targetUuid != null ? ClientMedicalInspectState.getLegTraumaTicks(leg) : ClientBodyHealthState.getLegTraumaTicks(leg);
	}

	private ItemStack getSplintStack() {
		MinecraftClient mc = this.client != null ? this.client : MinecraftClient.getInstance();
		if (mc == null || mc.player == null) {
			return ItemStack.EMPTY;
		}
		if (this.targetUuid != null) {
			if (this.slotIndex == 40) return mc.player.getOffHandStack();
			if (this.slotIndex >= 0 && this.slotIndex < 6) return mc.player.getInventory().getStack(this.slotIndex);
			return ItemStack.EMPTY;
		}
		return mc.player.getStackInHand(this.handIndex == 1 ? Hand.OFF_HAND : Hand.MAIN_HAND);
	}

	private float optimalMin() {
		return this.medical ? 0.45F : 0.56F;
	}

	private float optimalMax() {
		return this.medical ? 0.82F : 0.77F;
	}

	private float dragSpanPx() {
		return this.medical ? 128.0F : 110.0F;
	}

	@Override
	public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
		context.fillGradient(0, 0, this.width, this.height, 0xA807090C, 0xBD040608);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		super.render(context, mouseX, mouseY, delta);

		// Плавна інтерполяція ремінців для медичної шини (і швидка реакція для саморобної)
		float lerpRate = this.medical ? Math.min(1.0F, delta * 0.42F) : 1.0F;
		for (int i = 0; i < this.wrapCount; i++) {
			this.pull[i] += (this.targetPull[i] - this.pull[i]) * lerpRate;
			if (Math.abs(this.targetPull[i] - this.pull[i]) < 0.004F) {
				this.pull[i] = this.targetPull[i];
			}
		}

		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		long now = System.currentTimeMillis();

		context.fill(px, py, px + PANEL_W, py + PANEL_H, 0xFF0A0D11);
		context.fill(px + 1, py + 1, px + PANEL_W - 1, py + PANEL_H - 1, 0xFF2B3540);
		context.fill(px + 2, py + 2, px + PANEL_W - 2, py + 4, this.medical ? 0xFF14B8A6 : 0xFFD97706);
		context.fill(px + 2, py + 4, px + PANEL_W - 2, py + PANEL_H - 2, 0xFF13181E);

		String title = (this.medical ? "МЕДИЧНА ШИНА" : "САМОРОБНА ШИНА")
			+ (this.targetUuid != null && !this.targetName.isEmpty() ? " (" + this.targetName + ")" : "");
		context.drawText(this.textRenderer, title, px + 14, py + 11, 0xFFE6EDF3, false);

		if (this.stage == Stage.MINIGAME) {
			String legTag = this.legIndex == 0 ? "Ліва нога" : "Права нога";
			context.drawText(this.textRenderer, legTag, px + PANEL_W - 14 - this.textRenderer.getWidth(legTag), py + 11, this.medical ? 0xFF5EEAD4 : 0xFFF59E0B, false);
		}
		context.fill(px + 12, py + 25, px + PANEL_W - 12, py + 26, 0xFF222A33);

		if (this.stage == Stage.SELECT_LEG) {
			renderLegSelector(context, px, py, mouseX, mouseY);
		} else {
			renderMinigame(context, px, py, mouseX, mouseY, now);
		}

		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;
		drawTacticalButton(context, closeX, btnY, BTN_W, BTN_H, "Закрити", mouseX, mouseY, 0xFFDC2626);
	}

	private void renderLegSelector(DrawContext context, int px, int py, int mouseX, int mouseY) {
		context.drawCenteredTextWithShadow(this.textRenderer, "Оберіть ногу для накладання шини:", px + PANEL_W / 2, py + 38, 0xFFCBD5E1);

		for (int i = 0; i < 2; i++) {
			int cardW = 148;
			int cardH = 110;
			int cx = px + 22 + i * (cardW + 16);
			int cy = py + 58;
			boolean eligible = isLegEligible(i);
			boolean hover = eligible && mouseX >= cx && mouseX <= cx + cardW && mouseY >= cy && mouseY <= cy + cardH;

			int border = eligible ? (hover ? 0xFFF59E0B : 0xFF3B4856) : 0xFF1F262E;
			int bg = eligible ? (hover ? 0xFF1B232C : 0xFF0E1318) : 0xFF0B0E12;
			context.fill(cx, cy, cx + cardW, cy + cardH, border);
			context.fill(cx + 1, cy + 1, cx + cardW - 1, cy + cardH - 1, bg);

			String legName = i == 0 ? BodyPart.LEFT_LEG.displayNameUk : BodyPart.RIGHT_LEG.displayNameUk;
			context.drawCenteredTextWithShadow(this.textRenderer, legName, cx + cardW / 2, cy + 14, 0xFFE6EDF3);

			int type = getTraumaType(i);
			int ticks = getTraumaTicks(i);
			if (type == BodyHealthState.TRAUMA_NONE || ticks <= 0) {
				context.drawCenteredTextWithShadow(this.textRenderer, "Травм немає", cx + cardW / 2, cy + 52, 0xFF64748B);
			} else {
				String tLabel = type == BodyHealthState.TRAUMA_FRACTURE ? "ПЕРЕЛОМ" : "ЗМІЩЕННЯ КІСТКИ";
				int tCol = type == BodyHealthState.TRAUMA_FRACTURE ? 0xFFEF4444 : 0xFFF59E0B;
				context.drawCenteredTextWithShadow(this.textRenderer, tLabel, cx + cardW / 2, cy + 44, tCol);
				int sec = Math.max(1, ticks / 20);
				context.drawCenteredTextWithShadow(this.textRenderer, String.format("Час: %d:%02d", sec / 60, sec % 60), cx + cardW / 2, cy + 60, 0xFFCBD5E1);
				boolean splinted = this.targetUuid != null ? ClientMedicalInspectState.isLegSplinted(i) : ClientBodyHealthState.isLegSplinted(i);
				context.drawCenteredTextWithShadow(
					this.textRenderer,
					splinted ? "Шина вже накладена" : "ЛКМ — накласти шину",
					cx + cardW / 2,
					cy + 82,
					splinted ? 0xFF5EEAD4 : 0xFF4ADE80
				);
			}
		}
	}

	private void renderMinigame(DrawContext context, int px, int py, int mouseX, int mouseY, long now) {
		int cx = px + 128;
		int cy = py + 114;

		String guide = this.medical
			? "Затисніть ЛКМ по краю ремінця і тягніть вправо до зеленої зони"
			: "Затисніть ЛКМ по краю ганчірки і тягніть вправо до зеленої зони";
		context.drawText(this.textRenderer, guide, px + 14, py + 31, 0xFFCBD5E1, false);

		// Область схеми кінцівки + ремінців
		int boxX = px + 14;
		int boxY = py + 43;
		int boxW = PANEL_W - 28;
		int boxH = 148;
		context.fill(boxX, boxY, boxX + boxW, boxY + boxH, 0xFF202730);
		context.fill(boxX + 1, boxY + 1, boxX + boxW - 1, boxY + boxH - 1, 0xFF0C1014);

		// Пошкоджена кінцівка (коліно -> гомілка -> стопа)
		int limbHalfW = 19;
		int limbHalfH = 54;
		context.fill(cx - limbHalfW - 1, cy - limbHalfH, cx + limbHalfW + 1, cy + limbHalfH, 0xFF334155);
		context.fill(cx - limbHalfW, cy - limbHalfH + 1, cx + limbHalfW, cy + limbHalfH - 1, 0xFF1E293B);
		// Мітка травми по центру ноги
		int breakCol = getTraumaType(this.legIndex) == BodyHealthState.TRAUMA_FRACTURE ? 0xFFDC2626 : 0xFFD97706;
		context.fill(cx - limbHalfW + 2, cy - 2, cx + limbHalfW - 2, cy + 2, breakCol);
		context.fill(cx - 8, cy - 4, cx + 6, cy + 4, 0x66EF4444);

		if (this.medical) {
			// Корпус сучасної медичної шини збоку та позаду ноги
			context.fill(cx - limbHalfW - 6, cy - limbHalfH + 4, cx - limbHalfW, cy + limbHalfH - 4, 0xFF0F766E);
			context.fill(cx - limbHalfW - 5, cy - limbHalfH + 5, cx - limbHalfW - 1, cy + limbHalfH - 5, 0xFF14B8A6);
			context.fill(cx + limbHalfW, cy - limbHalfH + 4, cx + limbHalfW + 6, cy + limbHalfH - 4, 0xFF0F766E);
			context.fill(cx + limbHalfW + 1, cy - limbHalfH + 5, cx + limbHalfW + 5, cy + limbHalfH - 5, 0xFF14B8A6);
		} else {
			// Дві прикладені дерев'яні палки з обох боків ноги
			context.fill(cx - limbHalfW - 7, cy - limbHalfH - 2, cx - limbHalfW - 1, cy + limbHalfH + 2, 0xFF5C3A21);
			context.fill(cx - limbHalfW - 6, cy - limbHalfH - 1, cx - limbHalfW - 2, cy + limbHalfH + 1, 0xFF9C6838);
			context.fill(cx + limbHalfW + 1, cy - limbHalfH - 2, cx + limbHalfW + 7, cy + limbHalfH + 2, 0xFF5C3A21);
			context.fill(cx + limbHalfW + 2, cy - limbHalfH - 1, cx + limbHalfW + 6, cy + limbHalfH + 1, 0xFF9C6838);
		}

		// Малюємо 2 ганчірки (саморобна) або 3 ремінці на липучках (медична)
		int fixedCount = 0;
		for (int i = 0; i < this.wrapCount; i++) {
			if (this.locked[i]) {
				fixedCount++;
			}
			int sy = strapCenterY(i, cy);
			float p = this.pull[i];
			boolean isOver = p > optimalMax();
			boolean isGreen = p >= optimalMin() && p <= optimalMax();

			int shakeX = 0;
			int shakeY = 0;
			if (!this.medical && isOver && !this.locked[i]) {
				shakeX = (int) Math.round(Math.sin(now * 0.065 + i * 1.9) * 1.8);
				shakeY = (int) Math.round(Math.cos(now * 0.08 + i) * 1.2);
			}

			int wrapLeft = cx - limbHalfW - 8;
			int wrapRight = cx + limbHalfW + 8;
			int wrapThick = this.medical ? 12 : 14;
			int looseSlack = this.locked[i] ? 0 : Math.round((1.0F - MathHelper.clamp(p / optimalMin(), 0.0F, 1.0F)) * 4.0F);

			int strapFill;
			int strapBorder;
			if (this.locked[i]) {
				strapFill = 0xFF22C55E;
				strapBorder = 0xFF166534;
			} else if (isOver) {
				strapFill = 0xFFEF4444;
				strapBorder = 0xFF7F1D1D;
			} else if (isGreen) {
				strapFill = 0xFF4ADE80;
				strapBorder = 0xFF15803D;
			} else {
				strapFill = this.medical ? 0xFFE2E8F0 : 0xFFD6CFC2;
				strapBorder = this.medical ? 0xFF475569 : 0xFF7A7367;
			}

			// Пов'язка/ремінець, що обхоплює палки/шину спереду
			int wy1 = sy - wrapThick / 2 - looseSlack / 2 + shakeY;
			int wy2 = sy + wrapThick / 2 + looseSlack / 2 + shakeY;
			context.fill(wrapLeft + shakeX, wy1, wrapRight + shakeX, wy2, strapBorder);
			context.fill(wrapLeft + 1 + shakeX, wy1 + 1, wrapRight - 1 + shakeX, wy2 - 1, strapFill);

			if (this.medical) {
				// Накладка липучки
				context.fill(cx + 4 + shakeX, wy1 + 2, wrapRight - 2 + shakeX, wy2 - 2, 0xFF334155);
			}

			// Смужка натягу справа від ноги для цього ремінця
			int trackX = cx + limbHalfW + 22;
			int trackW = Math.round(dragSpanPx());
			int trackY = sy - 5;
			context.fill(trackX, trackY, trackX + trackW, trackY + 10, 0xFF1A222C);

			// Зелена оптимальна зона на шкалі
			int g1 = trackX + Math.round(trackW * optimalMin());
			int g2 = trackX + Math.round(trackW * optimalMax());
			context.fill(g1, trackY + 1, g2, trackY + 9, 0x4422C55E);
			context.fill(g1, trackY + 1, g1 + 1, trackY + 9, 0xFF22C55E);
			context.fill(g2 - 1, trackY + 1, g2, trackY + 9, 0xFF22C55E);

			// Червона зона пережаття на шкалі
			context.fill(g2, trackY + 1, trackX + trackW - 1, trackY + 9, 0x33EF4444);

			// Вільний край (ручка, за яку тягнемо вправо)
			int handleX = trackX + Math.round(p * (trackW - 8)) + shakeX;
			int handleY = sy - 7 + shakeY;
			boolean hoverHandle = !this.locked[i] && mouseX >= handleX - 6 && mouseX <= handleX + 16 && mouseY >= handleY - 4 && mouseY <= handleY + 18;
			int hBorder = this.locked[i] ? 0xFF16A34A : (this.activeStrap == i ? 0xFFF59E0B : (hoverHandle ? 0xFFFFFFFF : strapBorder));
			context.fill(handleX, handleY, handleX + 10, handleY + 14, hBorder);
			context.fill(handleX + 1, handleY + 1, handleX + 9, handleY + 13, strapFill);

			// Стрілка-підказка або статус поруч
			String tag = this.locked[i] ? "ОК" : (isOver ? "ПЕРЕЖАТО!" : (isGreen ? "ВІДПУСТИ!" : "»"));
			int tagCol = this.locked[i] ? 0xFF4ADE80 : (isOver ? 0xFFEF4444 : (isGreen ? 0xFF4ADE80 : 0xFF94A3B8));
			context.drawText(this.textRenderer, tag, trackX + trackW + 8, sy - 4, tagCol, false);
		}

		// Нижній прогрес та сповіщення
		String statusTxt;
		int statusCol;
		if (this.completed) {
			statusTxt = "Шину успішно зафіксовано!";
			statusCol = 0xFF4ADE80;
		} else if (!this.feedbackMsg.isEmpty() && now < this.feedbackUntilMs) {
			statusTxt = this.feedbackMsg;
			statusCol = this.feedbackColor;
		} else {
			statusTxt = String.format("Зафіксовано: %d / %d", fixedCount, this.wrapCount);
			statusCol = 0xFF9AA5B1;
		}
		context.drawText(this.textRenderer, statusTxt, px + 14, py + PANEL_H - 22, statusCol, false);
	}

	private int strapCenterY(int idx, int cy) {
		if (this.wrapCount == 2) {
			return idx == 0 ? cy - 28 : cy + 28;
		}
		return switch (idx) {
			case 0 -> cy - 36;
			case 1 -> cy;
			default -> cy + 36;
		};
	}

	@Override
	public boolean mouseClicked(double mouseX, double mouseY, int button) {
		if (button != 0) {
			return super.mouseClicked(mouseX, mouseY, button);
		}
		int px = (this.width - PANEL_W) / 2;
		int py = (this.height - PANEL_H) / 2;
		int closeX = px + PANEL_W - BTN_W - 12;
		int btnY = py + PANEL_H - BTN_H - 10;

		if (mouseX >= closeX && mouseX <= closeX + BTN_W && mouseY >= btnY && mouseY <= btnY + BTN_H) {
			close();
			return true;
		}
		if (this.completed) {
			return true;
		}

		if (this.stage == Stage.SELECT_LEG) {
			for (int i = 0; i < 2; i++) {
				int cx = px + 22 + i * (148 + 16);
				int cy = py + 58;
				if (isLegEligible(i) && mouseX >= cx && mouseX <= cx + 148 && mouseY >= cy && mouseY <= cy + 110) {
					this.legIndex = i;
					this.stage = Stage.MINIGAME;
					return true;
				}
			}
			return false;
		}

		int cx = px + 128;
		int cy = py + 114;
		int trackX = cx + 19 + 22;
		int trackW = Math.round(dragSpanPx());
		for (int i = 0; i < this.wrapCount; i++) {
			if (this.locked[i]) {
				continue;
			}
			int sy = strapCenterY(i, cy);
			int handleX = trackX + Math.round(this.pull[i] * (trackW - 8));
			// Дозволяємо хапати за вільний край або правий край ремінця
			if (mouseX >= handleX - 18 && mouseX <= handleX + 24 && mouseY >= sy - 14 && mouseY <= sy + 14) {
				this.activeStrap = i;
				this.dragStartAnchorX = (float) mouseX - this.pull[i] * dragSpanPx();
				return true;
			}
		}
		return super.mouseClicked(mouseX, mouseY, button);
	}

	@Override
	public boolean mouseDragged(double mouseX, double mouseY, int button, double deltaX, double deltaY) {
		if (this.stage == Stage.MINIGAME && this.activeStrap >= 0 && button == 0 && !this.completed) {
			float raw = ((float) mouseX - this.dragStartAnchorX) / dragSpanPx();
			this.targetPull[this.activeStrap] = MathHelper.clamp(raw, 0.0F, 1.0F);
			if (!this.medical) {
				this.pull[this.activeStrap] = this.targetPull[this.activeStrap];
			}
			return true;
		}
		return super.mouseDragged(mouseX, mouseY, button, deltaX, deltaY);
	}

	@Override
	public boolean mouseReleased(double mouseX, double mouseY, int button) {
		if (button == 0 && this.stage == Stage.MINIGAME && this.activeStrap >= 0 && !this.completed) {
			int idx = this.activeStrap;
			this.activeStrap = -1;
			float finalPull = this.targetPull[idx];

			if (finalPull >= optimalMin() && finalPull <= optimalMax()) {
				// Фіксація в оптимальній зеленій зоні!
				this.locked[idx] = true;
				float mid = (optimalMin() + optimalMax()) * 0.5F;
				this.targetPull[idx] = mid;
				this.pull[idx] = mid;

				if (this.client != null && this.client.player != null) {
					if (this.medical) {
						this.client.player.playSound(SoundEvents.ITEM_ARMOR_EQUIP_LEATHER.value(), 0.85F, 1.55F);
						this.client.player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.40F, 1.75F);
					} else {
						this.client.player.playSound(SoundEvents.BLOCK_WOOL_PLACE, 0.85F, 1.15F);
					}
				}

				if (allLocked()) {
					finishMinigame();
				}
			} else if (finalPull > optimalMax()) {
				// Пережаття!
				this.targetPull[idx] = 0.0F;
				this.pull[idx] = 0.0F;
				if (!this.medical) {
					// Саморобна шина: мінус до стану персонажа + повернення у початковий розслаблений стан
					this.feedbackMsg = "Пережато ганчірку! Отримано штраф до стану персонажа";
					this.feedbackColor = 0xFFEF4444;
					this.feedbackUntilMs = System.currentTimeMillis() + 2200L;
					if (this.client != null && this.client.player != null) {
						this.client.player.playSound(SoundEvents.ENTITY_PLAYER_HURT, 0.70F, 1.25F);
					}
					if (this.targetUuid != null) {
						ClientPlayNetworking.send(new TargetMedicalActionC2SPayload(
							this.targetUuid,
							this.slotIndex,
							idx,
							TargetMedicalActionC2SPayload.ACTION_OVERTIGHT_SPLINT,
							0,
							false
						));
					} else {
						ClientPlayNetworking.send(new LegTraumaActionC2SPayload(
							LegTraumaActionC2SPayload.ACTION_OVERTIGHT_PENALTY,
							this.handIndex,
							this.legIndex,
							false
						));
					}
				} else {
					// Медична шина: без штрафу, просто повернення у початкове положення
					this.feedbackMsg = "Занадто туго — поверніть ремінець у зелену зону";
					this.feedbackColor = 0xFFF59E0B;
					this.feedbackUntilMs = System.currentTimeMillis() + 1800L;
					if (this.client != null && this.client.player != null) {
						this.client.player.playSound(SoundEvents.ITEM_ARMOR_EQUIP_LEATHER.value(), 0.55F, 0.75F);
					}
				}
			} else {
				// Слабкий натяг — повертається у початковий розслаблений стан
				this.targetPull[idx] = 0.0F;
				if (!this.medical) {
					this.pull[idx] = 0.0F;
				}
			}
			return true;
		}
		return super.mouseReleased(mouseX, mouseY, button);
	}

	private boolean allLocked() {
		for (boolean b : this.locked) {
			if (!b) return false;
		}
		return true;
	}

	private void finishMinigame() {
		this.completed = true;
		this.completedAtMs = System.currentTimeMillis();

		ItemStack stack = getSplintStack();
		if (!(stack.getItem() instanceof SplintItem)) {
			close();
			return;
		}

		if (this.targetUuid != null) {
			int partOrd = this.legIndex == 1 ? BodyPart.RIGHT_LEG.ordinal() : BodyPart.LEFT_LEG.ordinal();
			ClientPlayNetworking.send(new TargetMedicalActionC2SPayload(
				this.targetUuid,
				this.slotIndex,
				partOrd,
				TargetMedicalActionC2SPayload.ACTION_FINISH_SPLINT,
				0,
				this.medical
			));
			ClientMedicalInspectState.applySplintOptimistic(this.legIndex, this.medical);
		} else {
			ClientPlayNetworking.send(new LegTraumaActionC2SPayload(
				LegTraumaActionC2SPayload.ACTION_FINISH_SPLINT,
				this.handIndex,
				this.legIndex,
				this.medical
			));
			ClientBodyHealthState.applySplintOptimistic(this.legIndex, this.medical);
		}
	}

	private void drawTacticalButton(
		DrawContext context,
		int bx,
		int by,
		int bw,
		int bh,
		String label,
		int mouseX,
		int mouseY,
		int accentColor
	) {
		boolean hover = mouseX >= bx && mouseX <= bx + bw && mouseY >= by && mouseY <= by + bh;
		int border = hover ? accentColor : 0xFF2F3A46;
		int bg = hover ? 0xFF1F2730 : 0xFF12171D;
		int textCol = hover ? 0xFFFFFFFF : 0xFFCBD5E1;

		context.fill(bx, by, bx + bw, by + bh, border);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, bg);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + 2, hover ? accentColor : 0xFF222B35);
		int tw = this.textRenderer.getWidth(label);
		context.drawText(this.textRenderer, label, bx + (bw - tw) / 2, by + (bh - 8) / 2, textCol, false);
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/InGameHudMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.client.AfterimageOverlayRenderer;
import com.minecu.client.BodySilhouetteRenderer;
import com.minecu.client.ClientBodyHealthState;
import com.minecu.client.ClientThirstState;
import com.minecu.client.HudBarAnimator;
import com.minecu.client.PainOverlayRenderer;
import com.minecu.health.BodyPart;
import com.minecu.registry.ModStatusEffects;
import com.minecu.survival.ThirstManager;
import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.InGameHud;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.client.texture.Sprite;
import net.minecraft.client.texture.StatusEffectSpriteManager;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.util.math.MathHelper;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Mixin(InGameHud.class)
public class InGameHudMixin {
	@Unique
	private final HudBarAnimator minecu$barAnimator = new HudBarAnimator();

	@Inject(method = "render", at = @At("HEAD"))
	private void minecu$renderAfterimage(DrawContext context, RenderTickCounter tickCounter, CallbackInfo ci) {
		AfterimageOverlayRenderer.render(context, tickCounter);
		PainOverlayRenderer.render(context, tickCounter);
	}

	@Inject(method = "renderHotbar", at = @At("HEAD"), cancellable = true)
	private void minecu$renderSixSlotHotbar(DrawContext context, RenderTickCounter tickCounter, CallbackInfo ci) {
		MinecraftClient client = MinecraftClient.getInstance();
		if (client == null || !(client.getCameraEntity() instanceof PlayerEntity player)) {
			return;
		}
		if (player.isCreative() || player.isSpectator()) {
			return;
		}

		ci.cancel();

		int sw = context.getScaledWindowWidth();
		int sh = context.getScaledWindowHeight();
		int slotCount = 6;
		int hotbarW = slotCount * 20 + 2; // 122px (точні координати слотів 1..6 ванільного хотбару)
		int hotbarX = sw / 2 - 91;
		int hotbarY = sh - 22;

		// Темна рамка 6-слотового хотбару на стандартній позиції зліва
		context.fill(hotbarX, hotbarY, hotbarX + hotbarW, hotbarY + 22, 0xE00A0D10);
		context.fill(hotbarX + 1, hotbarY + 1, hotbarX + hotbarW - 1, hotbarY + 21, 0xCC14191E);

		int selected = MathHelper.clamp(player.getInventory().selectedSlot, 0, slotCount - 1);

		for (int i = 0; i < slotCount; i++) {
			int cellX = hotbarX + 1 + i * 20;
			int cellY = hotbarY + 1;
			if (i > 0) {
				context.fill(cellX, cellY + 1, cellX + 1, cellY + 19, 0x6629323C);
			}
			if (i == selected) {
				context.fill(cellX, cellY, cellX + 20, cellY + 20, 0x28FFFFFF);
				context.fill(cellX, cellY, cellX + 20, cellY + 1, 0xFFE6EDF3);
				context.fill(cellX, cellY + 19, cellX + 20, cellY + 20, 0xFFE6EDF3);
				context.fill(cellX, cellY, cellX + 1, cellY + 20, 0xFFE6EDF3);
				context.fill(cellX + 19, cellY, cellX + 20, cellY + 20, 0xFFE6EDF3);
			}

			ItemStack stack = player.getInventory().main.get(i);
			if (!stack.isEmpty()) {
				int itemX = cellX + 2;
				int itemY = cellY + 2;
				context.drawItem(player, stack, itemX, itemY, i + 1);
				context.drawItemInSlot(client.textRenderer, stack, itemX, itemY);
			}
		}

		// Правий тактичний блок (57x22, врівень зі смужками їжі/спраги до sw/2 + 91):
		// показує мініатюри активних ефектів або монітор стану тіла/спраги
		int dockX = hotbarX + hotbarW + 3; // sw / 2 + 34
		int dockW = 57;
		minecu$renderRightTacticalDock(context, client, player, dockX, hotbarY, dockW, 22);

		// Друга рука (зліва від хотбару, якщо не пуста)
		ItemStack offhand = player.getOffHandStack();
		if (!offhand.isEmpty()) {
			int offX = hotbarX - 28;
			context.fill(offX, hotbarY, offX + 22, hotbarY + 22, 0xE00A0D10);
			context.fill(offX + 1, hotbarY + 1, offX + 21, hotbarY + 21, 0xCC14191E);
			context.drawItem(player, offhand, offX + 3, hotbarY + 3, 41);
			context.drawItemInSlot(client.textRenderer, offhand, offX + 3, hotbarY + 3);
		}
	}

	@Unique
	private static void minecu$renderRightTacticalDock(
		DrawContext context,
		MinecraftClient client,
		PlayerEntity player,
		int dockX,
		int dockY,
		int dockW,
		int dockH
	) {
		List<StatusEffectInstance> effects = new ArrayList<>();
		boolean hasHarmful = false;
		for (StatusEffectInstance inst : player.getStatusEffects()) {
			if (inst.shouldShowIcon()) {
				effects.add(inst);
				if (inst.getEffectType().value().getCategory() == StatusEffectCategory.HARMFUL) {
					hasHarmful = true;
				}
			}
		}

		int bleedCount = ClientBodyHealthState.getBleedingPartCount();
		float thirst = ClientThirstState.getThirst();
		int topAccent;
		if (bleedCount > 0) {
			topAccent = ((player.age / 6) % 2 == 0) ? 0xFFEF4444 : 0xFF991B1B;
		} else if (hasHarmful) {
			topAccent = 0xFFDC2626;
		} else if (thirst <= 5.0F) {
			topAccent = 0xFF32AEE0;
		} else {
			topAccent = 0xFFD97706;
		}

		context.fill(dockX, dockY, dockX + dockW, dockY + dockH, 0xE00A0D10);
		context.fill(dockX + 1, dockY + 1, dockX + dockW - 1, dockY + dockH - 1, 0xCC14191E);
		context.fill(dockX + 1, dockY + 1, dockX + dockW - 1, dockY + 2, topAccent);

		if (!effects.isEmpty()) {
			effects.sort(
				Comparator
					.comparingInt((StatusEffectInstance e) -> switch (e.getEffectType().value().getCategory()) {
						case HARMFUL -> 0;
						case NEUTRAL -> 1;
						case BENEFICIAL -> 2;
					})
					.thenComparingInt(StatusEffectInstance::getDuration)
			);

			StatusEffectSpriteManager spriteMgr = client.getStatusEffectSpriteManager();
			int visibleCount = Math.min(3, effects.size());
			for (int i = 0; i < visibleCount; i++) {
				int cx = dockX + 2 + i * 18;
				int cy = dockY + 3;
				context.fill(cx, cy, cx + 17, cy + 18, 0xB00C1014);

				if (i == 2 && effects.size() > 3) {
					context.fill(cx, cy, cx + 17, cy + 1, 0xFFD97706);
					String more = "+" + (effects.size() - 2);
					float s = 0.72F;
					int mw = Math.round(client.textRenderer.getWidth(more) * s);
					context.getMatrices().push();
					context.getMatrices().translate(cx + (17 - mw) / 2.0F, cy + 6.0F, 0.0F);
					context.getMatrices().scale(s, s, 1.0F);
					context.drawText(client.textRenderer, more, 0, 0, 0xFFF59E0B, false);
					context.getMatrices().pop();
					continue;
				}

				StatusEffectInstance inst = effects.get(i);
				int catColor = switch (inst.getEffectType().value().getCategory()) {
					case HARMFUL -> 0xFFDC2626;
					case BENEFICIAL -> 0xFF22C55E;
					case NEUTRAL -> 0xFFD97706;
				};
				context.fill(cx, cy, cx + 17, cy + 1, catColor);

				Sprite sprite = spriteMgr.getSprite(inst.getEffectType());
				RenderSystem.enableBlend();
				context.drawSprite(cx + 3, cy + 2, 0, 11, 11, sprite);

				if (inst.getAmplifier() > 0) {
					String lvlTxt = String.valueOf(inst.getAmplifier() + 1);
					float ls = 0.50F;
					context.getMatrices().push();
					context.getMatrices().translate(cx + 12.0F, cy + 2.0F, 0.0F);
					context.getMatrices().scale(ls, ls, 1.0F);
					context.drawText(client.textRenderer, lvlTxt, 0, 0, 0xFFF59E0B, true);
					context.getMatrices().pop();
				}

				int sec = (Math.max(0, inst.getDuration()) + 19) / 20;
				String durTxt;
				if (inst.isInfinite()) {
					durTxt = "∞";
				} else if (sec >= 3600) {
					durTxt = (sec / 3600) + "г";
				} else if (sec >= 60) {
					durTxt = (sec / 60) + "м";
				} else {
					durTxt = sec + "с";
				}

				int durColor = (!inst.isInfinite() && sec <= 5 && ((player.age / 6) % 2 == 0))
					? 0xFFFCA5A5
					: 0xFFCBD5E1;
				float ds = 0.54F;
				int tw = Math.round(client.textRenderer.getWidth(durTxt) * ds);
				context.getMatrices().push();
				context.getMatrices().translate(cx + (17 - tw) / 2.0F, cy + 13.0F, 0.0F);
				context.getMatrices().scale(ds, ds, 1.0F);
				context.drawText(client.textRenderer, durTxt, 0, 0, durColor, false);
				context.getMatrices().pop();
			}
			return;
		}

		// Коли активних ефектів немає: показуємо найпошкодженішу частину тіла або статус норми
		boolean masked = player.hasStatusEffect(ModStatusEffects.NUMBNESS);
		float[] hp = ClientBodyHealthState.copyHp();
		int minIdx = 1;
		float minHp = BodyPart.MAX_HP;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			if (hp[i] < minHp) {
				minHp = hp[i];
				minIdx = i;
			}
		}

		if (thirst <= 5.0F) {
			int col = ((player.age / 8) % 2 == 0) ? 0xFF66DBFF : 0xFF32AEE0;
			context.getMatrices().push();
			context.getMatrices().translate(dockX + 5.0F, dockY + 4.5F, 0.0F);
			context.getMatrices().scale(0.62F, 0.62F, 1.0F);
			context.drawText(client.textRenderer, "СПРАГА!", 0, 0, col, false);
			context.getMatrices().pop();

			String tVal = String.format("%.1f / 20", thirst);
			context.getMatrices().push();
			context.getMatrices().translate(dockX + 5.0F, dockY + 13.0F, 0.0F);
			context.getMatrices().scale(0.58F, 0.58F, 1.0F);
			context.drawText(client.textRenderer, tVal, 0, 0, 0xFF9AA5B1, false);
			context.getMatrices().pop();
			return;
		}

		if (!masked && minHp < 99.5F) {
			BodyPart injured = BodyPart.byIndex(minIdx);
			String label = (injured != null ? injured.shortNameUk : "Тіло") + " " + Math.round(minHp);
			float ratio = MathHelper.clamp(minHp / BodyPart.MAX_HP, 0.0F, 1.0F);
			int col = BodySilhouetteRenderer.colorForRatio(ratio);

			context.getMatrices().push();
			context.getMatrices().translate(dockX + 4.5F, dockY + 5.0F, 0.0F);
			context.getMatrices().scale(0.58F, 0.58F, 1.0F);
			context.drawText(client.textRenderer, label, 0, 0, col, false);
			context.getMatrices().pop();

			minecu$drawLineBar(context, dockX + 4, dockY + 14, dockW - 8, 4, ratio, col);
			return;
		}

		context.getMatrices().push();
		context.getMatrices().translate(dockX + 5.0F, dockY + 4.5F, 0.0F);
		context.getMatrices().scale(0.56F, 0.56F, 1.0F);
		context.drawText(client.textRenderer, "СТАН", 0, 0, 0xFF8B949E, false);
		context.getMatrices().pop();

		int pulseCol = ((player.age / 12) % 2 == 0) ? 0xFF3FD66F : 0xFF22A06B;
		context.fill(dockX + dockW - 8, dockY + 5, dockX + dockW - 5, dockY + 8, pulseCol);

		context.getMatrices().push();
		context.getMatrices().translate(dockX + 5.0F, dockY + 12.5F, 0.0F);
		context.getMatrices().scale(0.66F, 0.66F, 1.0F);
		context.drawText(client.textRenderer, "НОРМА", 0, 0, 0xFF22A06B, false);
		context.getMatrices().pop();
	}

	@Inject(method = "renderStatusBars", at = @At("HEAD"), cancellable = true)
	private void minecu$renderSleekStatusLines(DrawContext context, CallbackInfo ci) {
		MinecraftClient client = MinecraftClient.getInstance();
		if (client == null || !(client.getCameraEntity() instanceof PlayerEntity player)) {
			return;
		}

		ci.cancel();

		int sw = context.getScaledWindowWidth();
		int sh = context.getScaledWindowHeight();
		int barWidth = 81;
		int leftX = sw / 2 - 91;
		int rightX = sw / 2 + 10;
		int bottomY = sh - 39;

		boolean masked = player.hasStatusEffect(ModStatusEffects.NUMBNESS);
		float maxHp = Math.max(1.0F, player.getMaxHealth());
		float bodyRatio = (!player.isAlive() || player.getHealth() <= 0.0F)
			? 0.0F
			: MathHelper.clamp(ClientBodyHealthState.getCondition() / 100.0F, 0.0F, 1.0F);
		float food = ClientThirstState.getFood();
		float foodRatio = MathHelper.clamp(food / ThirstManager.BASE_MAX, 0.0F, 1.0F);
		float thirst = ClientThirstState.getThirst();
		float thirstRatio = MathHelper.clamp(thirst / ThirstManager.BASE_MAX, 0.0F, 1.0F);

		float immVal = ClientBodyHealthState.getImmunity();
		float immunityRatio = MathHelper.clamp(immVal / BodyPart.MAX_IMMUNITY, 0.0F, 1.0F);
		this.minecu$barAnimator.tickAndUpdate(player.getId(), masked ? 0.5F : bodyRatio, foodRatio, thirstRatio, immunityRatio);

		// 1. Полоска загального стану тіла (6 частин, шлейф втрати + зелена лінія відновлення)
		int bodyColor;
		if (masked) {
			bodyColor = 0xFF64748B;
		} else if (player.hasStatusEffect(StatusEffects.WITHER)) {
			bodyColor = 0xFF6B4C7A;
		} else if (player.hasStatusEffect(StatusEffects.POISON)) {
			bodyColor = 0xFF6BA836;
		} else if (player.isFrozen()) {
			bodyColor = 0xFF5EC4EB;
		} else if (bodyRatio >= 0.75F) {
			bodyColor = 0xFF22A06B;
		} else if (bodyRatio >= 0.45F) {
			bodyColor = 0xFFEAB308;
		} else if (bodyRatio >= 0.25F) {
			bodyColor = 0xFFF97316;
		} else {
			bodyColor = ((player.age / 6) % 2 == 0) ? 0xFFF04848 : 0xFFCC2E2E;
		}

		HudBarAnimator.drawAnimatedLineBar(
			context,
			leftX,
			bottomY - 1,
			barWidth,
			6,
			this.minecu$barAnimator.hp,
			bodyColor,
			masked ? 0xFF475569 : 0xFFFF5959,
			masked ? 0xFF64748B : 0xFF3FD66F
		);

		// Поділки 6 частин тіла вздовж нижнього краю полоски
		for (int i = 1; i < 6; i++) {
			int tickX = leftX + 1 + Math.round(((barWidth - 2) * i) / 6.0F);
			context.fill(tickX, bottomY + 2, tickX + 1, bottomY + 4, 0x880A0D10);
		}

		// Золота смуга поглинання поверх полоски стану тіла (якщо є)
		float absorption = player.getAbsorptionAmount();
		if (absorption > 0.0F) {
			float absRatio = MathHelper.clamp(absorption / maxHp, 0.0F, 1.0F);
			int innerW = Math.max(1, Math.round((barWidth - 2) * absRatio));
			context.fill(leftX + 1, bottomY, leftX + 1 + innerW, bottomY + 1, 0xFFE8BE38);
		}

		// Міні-силует 6 частин тіла зліва від полоски
		minecu$drawMiniBodySilhouette(context, leftX - 15, bottomY - 9, player.age, masked);

		// Підпис загального стану тіла + індикатор кровотечі та видимої зарази (тільки Стадія 2+)
		int bodyPct = Math.round(bodyRatio * 100.0F);
		int bleedCount = ClientBodyHealthState.getBleedingPartCount();
		int infCount = ClientBodyHealthState.getVisibleInfectedPartCount();
		String statusLabel = masked ? "ТІЛО ???%" : String.format("ТІЛО %d%%", bodyPct);
		context.getMatrices().push();
		context.getMatrices().translate(leftX, bottomY - 8, 0.0F);
		context.getMatrices().scale(0.68F, 0.68F, 1.0F);
		context.drawText(client.textRenderer, statusLabel, 0, 0, bodyColor, true);
		int afterLabelX = client.textRenderer.getWidth(statusLabel);
		if (!masked && bleedCount > 0) {
			int bleedColor = ((player.age / 6) % 2 == 0) ? 0xFFF87171 : 0xFFDC2626;
			String bTxt = " · КРОВ x" + bleedCount;
			context.drawText(client.textRenderer, bTxt, afterLabelX, 0, bleedColor, true);
			afterLabelX += client.textRenderer.getWidth(bTxt);
		}
		if (!masked && infCount > 0) {
			int infColor = ((player.age / 8) % 2 == 0) ? 0xFFA3E635 : 0xFF65A30D;
			context.drawText(client.textRenderer, " · ЗАР x" + infCount, afterLabelX, 0, infColor, true);
		}
		context.getMatrices().pop();

		// 2. Лінія броні (зліва над підписом стану тіла, лише якщо є броня)
		int armor = player.getArmor();
		if (armor > 0) {
			float armorRatio = MathHelper.clamp(armor / 20.0F, 0.0F, 1.0F);
			minecu$drawLineBar(context, leftX, bottomY - 14, barWidth, 4, armorRatio, 0xFF93A5B5);
		}

		// 2b. Видима шкала Імунітету (0..200)
		int immBarY = armor > 0 ? (bottomY - 20) : (bottomY - 14);
		int immColor;
		if (player.hasStatusEffect(ModStatusEffects.IMMUNE_BOOST)) {
			immColor = 0xFF34D399;
		} else if (immVal >= 95.0F) {
			immColor = 0xFF22D3EE;
		} else if (immVal >= 45.0F) {
			immColor = 0xFFF59E0B;
		} else {
			immColor = ((player.age / 6) % 2 == 0) ? 0xFFF87171 : 0xFFDC2626;
		}
		HudBarAnimator.drawAnimatedLineBar(
			context,
			leftX,
			immBarY,
			barWidth,
			4,
			this.minecu$barAnimator.immunity,
			immColor,
			0xFFF59E0B,
			0xFF4ADE80
		);
		String immLabel = String.format("ІМУН %.0f/200", immVal);
		context.getMatrices().push();
		context.getMatrices().translate(leftX, immBarY - 6.0F, 0.0F);
		context.getMatrices().scale(0.60F, 0.60F, 1.0F);
		context.drawText(client.textRenderer, immLabel, 0, 0, immColor, true);
		context.getMatrices().pop();

		// 3. Лінія голоду (жовтий шлейф втрати, зелена лінія відновлення) + надлишок > 20
		int foodColor = player.hasStatusEffect(StatusEffects.HUNGER) ? 0xFF88A336 : 0xFFD98A26;
		HudBarAnimator.drawAnimatedLineBar(
			context,
			rightX,
			bottomY,
			barWidth,
			5,
			this.minecu$barAnimator.food,
			foodColor,
			0xFFF2C94C,
			0xFF3FD66F
		);
		float foodExcess = Math.max(0.0F, food - ThirstManager.BASE_MAX);
		if (foodExcess > 0.01F) {
			float overRatio = MathHelper.clamp(foodExcess / (ThirstManager.OVERFILL_MAX - ThirstManager.BASE_MAX), 0.0F, 1.0F);
			int overW = Math.max(1, Math.round((barWidth - 2) * overRatio));
			context.fill(rightX + 1, bottomY + 1, rightX + 1 + overW, bottomY + 4, 0xFFFACC15);
			context.fill(rightX + 1, bottomY + 1, rightX + 1 + overW, bottomY + 2, 0x66FFFFFF);
		}

		// 4. Лінія спраги (жовтий шлейф втрати, зелена лінія відновлення) + надлишок > 20
		int thirstColor = 0xFF32AEE0;
		if (thirst <= 5.0F && (player.age / 8) % 2 == 0) {
			thirstColor = 0xFF66DBFF;
		}
		HudBarAnimator.drawAnimatedLineBar(
			context,
			rightX,
			bottomY - 7,
			barWidth,
			5,
			this.minecu$barAnimator.thirst,
			thirstColor,
			0xFFF2C94C,
			0xFF3FD66F
		);
		float thirstExcess = Math.max(0.0F, thirst - ThirstManager.BASE_MAX);
		if (thirstExcess > 0.01F) {
			float overRatio = MathHelper.clamp(thirstExcess / (ThirstManager.OVERFILL_MAX - ThirstManager.BASE_MAX), 0.0F, 1.0F);
			int overW = Math.max(1, Math.round((barWidth - 2) * overRatio));
			context.fill(rightX + 1, bottomY - 6, rightX + 1 + overW, bottomY - 3, 0xFF7DD3FC);
			context.fill(rightX + 1, bottomY - 6, rightX + 1 + overW, bottomY - 5, 0x66FFFFFF);
		}

		// 5. Лінія кисню (справа над спрагою, лише під водою або при відновленні)
		boolean hasAirBar = player.getAir() < player.getMaxAir();
		if (hasAirBar) {
			float airRatio = MathHelper.clamp((float) player.getAir() / Math.max(1, player.getMaxAir()), 0.0F, 1.0F);
			minecu$drawLineBar(context, rightX, bottomY - 13, barWidth, 4, airRatio, 0xFFA5E6FF);
		}

		// 6. Підпис надлишку та шансу нудоти (якщо вода або їжа > 20)
		float totalExcess = thirstExcess + foodExcess;
		if (totalExcess > 0.05F) {
			int pct = Math.min(100, Math.round(totalExcess * 2.0F));
			int labelY = hasAirBar ? (bottomY - 21) : (bottomY - 15);
			int excColor = (player.hasStatusEffect(StatusEffects.NAUSEA) || pct >= 20)
				? (((player.age / 6) % 2 == 0) ? 0xFFF97316 : 0xFFFACC15)
				: 0xFFFBBF24;
			String excLabel = String.format("НАДЛИШОК +%.1f (%d%%)", totalExcess, pct);
			context.getMatrices().push();
			context.getMatrices().translate(rightX, labelY, 0.0F);
			context.getMatrices().scale(0.64F, 0.64F, 1.0F);
			context.drawText(client.textRenderer, excLabel, 0, 0, excColor, true);
			context.getMatrices().pop();
		}
	}

	@Unique
	private static void minecu$drawMiniBodySilhouette(DrawContext context, int x, int y, int age, boolean masked) {
		float[] hp = ClientBodyHealthState.copyHp();
		int[] bleed = ClientBodyHealthState.copyBleedLevel();
		float[] visInf = ClientBodyHealthState.copyVisibleInfection();
		float[] blocked = ClientBodyHealthState.copyBlockedMaxHp();
		boolean pulse = ((age / 6) % 2) == 0;

		// Фон 12x15 для компактного силуету
		context.fill(x - 1, y - 1, x + 11, y + 14, 0xC80A0D10);
		context.fill(x, y, x + 10, y + 13, 0x99141A21);

		minecu$drawMiniPart(context, x + 3, y + 1, 4, 3, hp[BodyPart.HEAD.ordinal()], bleed[BodyPart.HEAD.ordinal()], visInf[BodyPart.HEAD.ordinal()], blocked[BodyPart.HEAD.ordinal()], pulse, masked);
		minecu$drawMiniPart(context, x + 3, y + 5, 4, 4, hp[BodyPart.TORSO.ordinal()], bleed[BodyPart.TORSO.ordinal()], visInf[BodyPart.TORSO.ordinal()], blocked[BodyPart.TORSO.ordinal()], pulse, masked);
		minecu$drawMiniPart(context, x + 1, y + 5, 2, 4, hp[BodyPart.RIGHT_ARM.ordinal()], bleed[BodyPart.RIGHT_ARM.ordinal()], visInf[BodyPart.RIGHT_ARM.ordinal()], blocked[BodyPart.RIGHT_ARM.ordinal()], pulse, masked);
		minecu$drawMiniPart(context, x + 7, y + 5, 2, 4, hp[BodyPart.LEFT_ARM.ordinal()], bleed[BodyPart.LEFT_ARM.ordinal()], visInf[BodyPart.LEFT_ARM.ordinal()], blocked[BodyPart.LEFT_ARM.ordinal()], pulse, masked);
		minecu$drawMiniPart(context, x + 3, y + 9, 2, 4, hp[BodyPart.RIGHT_LEG.ordinal()], bleed[BodyPart.RIGHT_LEG.ordinal()], visInf[BodyPart.RIGHT_LEG.ordinal()], blocked[BodyPart.RIGHT_LEG.ordinal()], pulse, masked);
		minecu$drawMiniPart(context, x + 5, y + 9, 2, 4, hp[BodyPart.LEFT_LEG.ordinal()], bleed[BodyPart.LEFT_LEG.ordinal()], visInf[BodyPart.LEFT_LEG.ordinal()], blocked[BodyPart.LEFT_LEG.ordinal()], pulse, masked);
	}

	@Unique
	private static void minecu$drawMiniPart(
		DrawContext context,
		int px,
		int py,
		int pw,
		int ph,
		float hp,
		int bleedLevel,
		float visInf,
		float blocked,
		boolean pulse,
		boolean masked
	) {
		int color;
		if (masked) {
			color = 0xFF475569;
		} else if (bleedLevel > 0 && pulse) {
			color = 0xFFEF4444;
		} else if (visInf >= BodyPart.INFECTION_STAGE2_MIN && pulse) {
			color = 0xFF84CC16;
		} else {
			color = BodySilhouetteRenderer.colorForRatio(MathHelper.clamp(hp / BodyPart.MAX_HP, 0.0F, 1.0F));
		}
		context.fill(px, py, px + pw, py + ph, color);
		if (!masked && blocked >= 15.0F) {
			int capRows = Math.max(1, Math.min(ph, Math.round(ph * (blocked / BodyPart.MAX_HP))));
			context.fill(px, py, px + pw, py + capRows, 0xFF7F1D1D);
		}
	}

	@Unique
	private static void minecu$drawLineBar(
		DrawContext context,
		int x,
		int y,
		int width,
		int height,
		float ratio,
		int fillColor
	) {
		context.fill(x, y, x + width, y + height, 0xD80A0D10);
		context.fill(x + 1, y + 1, x + width - 1, y + height - 1, 0xBB1A2026);

		int innerMax = width - 2;
		int fillW = Math.round(innerMax * MathHelper.clamp(ratio, 0.0F, 1.0F));
		if (fillW > 0) {
			context.fill(x + 1, y + 1, x + 1 + fillW, y + height - 1, fillColor);
			context.fill(x + 1, y + 1, x + 1 + fillW, y + 2, 0x2EFFFFFF);
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/KeyboardInputMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.client.ClientBodyHealthState;
import com.minecu.registry.ModStatusEffects;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.input.Input;
import net.minecraft.client.input.KeyboardInput;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(KeyboardInput.class)
public abstract class KeyboardInputMixin extends Input {
	@Inject(method = "tick", at = @At("TAIL"))
	private void minecu$scrambleMovementKeys(boolean slowDown, float slowDownFactor, CallbackInfo ci) {
		MinecraftClient mc = MinecraftClient.getInstance();
		boolean hasEffect = mc != null && mc.player != null && mc.player.hasStatusEffect(ModStatusEffects.DISORIENTATION);
		if (!hasEffect && !ClientBodyHealthState.isControlsConfused()) {
			return;
		}
		float fwd = this.movementForward;
		float side = this.movementSideways;
		switch (ClientBodyHealthState.getConfusionMode()) {
			case 0 -> {
				// Повна інверсія ходьби (W<->S, A<->D)
				this.movementForward = -fwd;
				this.movementSideways = -side;
			}
			case 1 -> {
				// Зсув напрямків на 90°
				this.movementForward = side;
				this.movementSideways = -fwd;
			}
			default -> {
				// Перехрест (W<->A, S<->D)
				this.movementForward = side;
				this.movementSideways = fwd;
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/MinecraftClientMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.registry.ModSounds;
import com.minecu.world.LayerZeroLabBuilder;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.option.GameOptions;
import net.minecraft.client.world.ClientWorld;
import net.minecraft.sound.MusicSound;
import net.minecraft.util.Identifier;
import org.jetbrains.annotations.Nullable;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(MinecraftClient.class)
public class MinecraftClientMixin {
	@Shadow @Nullable public ClientPlayerEntity player;
	@Shadow @Nullable public ClientWorld world;
	@Shadow @Final public GameOptions options;
	@Unique private static MusicSound minecu$layerMusic;

	@Inject(method = "handleInputEvents", at = @At("HEAD"))
	private void minecu$blockExtraHotbarKeys(CallbackInfo ci) {
		if (this.player != null && !this.player.isCreative() && !this.player.isSpectator()) {
			for (int i = 6; i < this.options.hotbarKeys.length; i++) {
				while (this.options.hotbarKeys[i].wasPressed()) {
					// Блокуємо перемикання на 7-9 слоти у виживанні
				}
			}
			if (this.player.getInventory().selectedSlot >= 6) {
				this.player.getInventory().selectedSlot = 0;
			}
		}
	}

	@Inject(method = "getMusicType", at = @At("HEAD"), cancellable = true)
	private void minecu$overrideLayerMusic(CallbackInfoReturnable<MusicSound> cir) {
		if (this.world != null) {
			Identifier dimId = this.world.getRegistryKey().getValue();
			if (LayerZeroLabBuilder.LAYER_ZERO_ID.equals(dimId) || LayerZeroLabBuilder.LAYER_ONE_ID.equals(dimId)) {
				if (minecu$layerMusic == null) {
					minecu$layerMusic = new MusicSound(ModSounds.LAYER_MUSIC, 40, 200, true);
				}
				cir.setReturnValue(minecu$layerMusic);
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/ModUpdater.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.minecu.MineCuMod;
import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.loader.api.ModContainer;
import net.fabricmc.loader.api.metadata.CustomValue;
import net.fabricmc.loader.api.metadata.ModOrigin;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.text.Text;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Properties;

public final class ModUpdater {
	public enum Status {
		IDLE,
		CHECKING,
		UP_TO_DATE,
		DOWNLOADING,
		READY,
		JUST_UPDATED,
		ERROR
	}

	private static final DateTimeFormatter LOG_TIME = DateTimeFormatter.ofPattern("HH:mm:ss");

	private static volatile Status status = Status.IDLE;
	private static volatile String currentVersion = "1.0.0";
	private static volatile String latestVersion = "";
	private static volatile String errorNote = "";
	private static volatile int downloadPercent = -1;
	private static volatile Path stagedJarPath;
	private static volatile Path currentJarPath;
	private static volatile Path updatesDir;
	private static volatile boolean started = false;
	private static volatile boolean hookRegistered = false;
	private static volatile boolean joinMessageShown = false;
	private static volatile boolean mobileEnvironment = false;
	private static volatile boolean mobileApplying = false;
	private static volatile boolean mobileApplied = false;
	private static volatile long bannerUntilMs = 0L;

	private ModUpdater() {
	}

	public static void init() {
		if (started) {
			return;
		}
		started = true;

		Optional<ModContainer> containerOpt = FabricLoader.getInstance().getModContainer(MineCuMod.MOD_ID);
		if (containerOpt.isEmpty()) {
			return;
		}
		ModContainer container = containerOpt.get();
		currentVersion = container.getMetadata().getVersion().getFriendlyString();

		String mobileSignal = detectMobileSignal();
		mobileEnvironment = !mobileSignal.isEmpty();

		updatesDir = FabricLoader.getInstance().getConfigDir().resolve("mine_cu_updates");
		try {
			Files.createDirectories(updatesDir);
		} catch (Exception ignored) {
		}
		cleanupTempArtifacts();
		checkJustUpdatedMarker();

		log("Init ModUpdater: currentVersion=" + currentVersion + ", dev=" + FabricLoader.getInstance().isDevelopmentEnvironment() + ", mobile=" + mobileEnvironment + (mobileSignal.isEmpty() ? "" : " (" + mobileSignal + ")"));

		if (currentVersion.contains("\${")) {
			log("Skipped: unexpanded dev version.");
			return;
		}

		currentJarPath = resolveModJarPath(container);
		log("Resolved currentJarPath=" + currentJarPath);

		UpdaterConfig cfg = loadOrInitConfig(container);
		log("Config: autoUpdate=" + cfg.autoUpdate + ", githubRepo=" + cfg.githubRepo);

		if (!cfg.autoUpdate) {
			log("Disabled via config/mine_cu_updater.properties.");
			return;
		}
		if (cfg.githubRepo.isEmpty()) {
			errorNote = "не вказано github_repo у конфігу";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 18_000L;
			log("Skipped: github_repo is empty.");
			return;
		}
		if (currentJarPath == null) {
			if (!FabricLoader.getInstance().isDevelopmentEnvironment()) {
				errorNote = "не знайдено .jar у mods/";
				status = Status.ERROR;
				bannerUntilMs = System.currentTimeMillis() + 18_000L;
			}
			log("Skipped: currentJarPath is null.");
			return;
		}

		if (status != Status.JUST_UPDATED) {
			status = Status.CHECKING;
		}
		Thread thread = new Thread(() -> checkAndDownload(cfg.githubRepo), "MineCU-AutoUpdater");
		thread.setDaemon(true);
		thread.start();
	}

	public static void onJoinWorld(MinecraftClient client) {
		if (joinMessageShown || client == null || client.player == null) {
			return;
		}
		if (status == Status.READY && !latestVersion.isEmpty()) {
			client.player.sendMessage(
				Text.literal("§6[Mine:CU] §aЗавантажено оновлення §fv" + latestVersion + "§a! Перезапустіть Minecraft, щоб воно встановилось."),
				false
			);
			joinMessageShown = true;
		} else if (status == Status.JUST_UPDATED) {
			client.player.sendMessage(
				Text.literal("§6[Mine:CU] §aМод успішно оновлено до версії §fv" + currentVersion + "§a!"),
				false
			);
			joinMessageShown = true;
		} else if (status == Status.ERROR && !errorNote.isEmpty()) {
			client.player.sendMessage(
				Text.literal("§6[Mine:CU] §eАвтооновлення: §7" + errorNote),
				false
			);
			joinMessageShown = true;
		}
	}

	public static void renderTitleBanner(DrawContext context, int screenWidth, int screenHeight, TextRenderer textRenderer) {
		if (context == null || textRenderer == null) {
			return;
		}
		Status s = status;
		long now = System.currentTimeMillis();
		String label = null;
		int accent = 0xFFE5A030;
		int textColor = 0xFFE6EDF3;

		if (s == Status.CHECKING) {
			label = "Mine:CU v" + currentVersion + " · перевірка оновлень...";
			accent = 0xFF60A5FA;
		} else if (s == Status.DOWNLOADING && !latestVersion.isEmpty()) {
			String pct = downloadPercent >= 0 ? (" " + downloadPercent + "%") : "...";
			label = "Mine:CU v" + latestVersion + " · завантаження" + pct;
			accent = 0xFFE5A030;
		} else if (s == Status.READY && !latestVersion.isEmpty()) {
			label = mobileEnvironment
				? ("Mine:CU v" + latestVersion + " готово · натисніть кнопку")
				: ("Mine:CU v" + latestVersion + " готово · перезапустіть гру");
			accent = 0xFF3FB950;
		} else if (s == Status.JUST_UPDATED && now < bannerUntilMs) {
			label = "Mine:CU оновлено до v" + currentVersion;
			accent = 0xFF3FB950;
		} else if (s == Status.UP_TO_DATE && now < bannerUntilMs) {
			label = "Mine:CU v" + currentVersion + " · актуальна версія";
			accent = 0xFF3FB950;
		} else if (s == Status.ERROR && now < bannerUntilMs && !errorNote.isEmpty()) {
			label = "Mine:CU v" + currentVersion + " · " + errorNote;
			accent = 0xFFEF4444;
		}

		if (label == null) {
			return;
		}

		int textW = textRenderer.getWidth(label);
		int boxW = textW + 14;
		int boxH = 18;
		int x = Math.max(6, screenWidth - boxW - 8);
		int y = 8;

		context.fill(x, y, x + boxW, y + boxH, 0xCC11161B);
		context.fill(x, y, x + 2, y + boxH, accent);
		context.drawBorder(x, y, boxW, boxH, 0x99303B47);
		context.drawTextWithShadow(textRenderer, label, x + 7, y + 5, textColor);
	}

	public static boolean isMobileEnvironment() {
		return mobileEnvironment;
	}

	public static boolean shouldShowMobileUpdateButton() {
		return mobileEnvironment && status == Status.READY && stagedJarPath != null && !latestVersion.isEmpty();
	}

	public static boolean isMobileButtonActive() {
		return shouldShowMobileUpdateButton() && !mobileApplying && !mobileApplied;
	}

	public static String getMobileButtonLabel() {
		if (mobileApplying || mobileApplied) {
			return "Оновлення... вихід";
		}
		if (!latestVersion.isEmpty()) {
			return "Оновити v" + latestVersion + " (вихід)";
		}
		return "Оновити і вийти";
	}

	public static void applyMobileUpdateAndExit() {
		if (!mobileEnvironment || mobileApplying || mobileApplied) {
			return;
		}
		if (status != Status.READY || stagedJarPath == null) {
			return;
		}
		mobileApplying = true;
		boolean ok = applyUpdatePureJava();
		if (ok) {
			MinecraftClient client = MinecraftClient.getInstance();
			if (client != null) {
				client.scheduleStop();
			}
		} else {
			mobileApplying = false;
			errorNote = "не вдалося замінити .jar";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 25_000L;
		}
	}

	private static void checkAndDownload(String repo) {
		try {
			ReleaseInfo releaseInfo = fetchLatestRelease(repo);
			if (releaseInfo == null) {
				return;
			}

			String cleanRemote = normalizeVersionLabel(releaseInfo.tagName);
			log("Latest release tag=" + releaseInfo.tagName + ", cleanRemote=" + cleanRemote + ", current=" + currentVersion);
			if (compareVersions(cleanRemote, currentVersion) <= 0) {
				if (status != Status.JUST_UPDATED) {
					status = Status.UP_TO_DATE;
					bannerUntilMs = System.currentTimeMillis() + 9_000L;
				}
				return;
			}

			Files.createDirectories(updatesDir);
			cleanStaleStagedJars(releaseInfo.assetName);

			latestVersion = cleanRemote;
			Path finalStaged = updatesDir.resolve(releaseInfo.assetName);
			if (Files.isRegularFile(finalStaged) && isValidJar(finalStaged)) {
				stagedJarPath = finalStaged;
				status = Status.READY;
				registerShutdownApplyHook();
				log("Staged jar already cached: " + finalStaged);
				return;
			}

			downloadPercent = 0;
			status = Status.DOWNLOADING;
			Path partFile = updatesDir.resolve(releaseInfo.assetName + ".part");
			log("Downloading " + releaseInfo.downloadUrl + " -> " + partFile);

			HttpURLConnection conn = openWithRedirects(releaseInfo.downloadUrl, "application/octet-stream", 15000, 60000);
			int code = conn.getResponseCode();
			if (code < 200 || code >= 300) {
				conn.disconnect();
				errorNote = "помилка скачування (HTTP " + code + ")";
				status = Status.ERROR;
				bannerUntilMs = System.currentTimeMillis() + 25_000L;
				log("Download failed: HTTP " + code);
				return;
			}

			long totalBytes = conn.getContentLengthLong();
			long downloaded = 0L;
			try (InputStream in = conn.getInputStream(); OutputStream out = Files.newOutputStream(partFile)) {
				byte[] buf = new byte[16384];
				int read;
				while ((read = in.read(buf)) != -1) {
					out.write(buf, 0, read);
					downloaded += read;
					if (totalBytes > 0) {
						downloadPercent = (int) Math.min(99L, (downloaded * 100L) / totalBytes);
					}
				}
			} finally {
				conn.disconnect();
			}
			downloadPercent = 100;
			log("Downloaded bytes=" + downloaded);

			if (!isValidJar(partFile)) {
				Files.deleteIfExists(partFile);
				errorNote = "пошкоджений .jar при скачуванні";
				status = Status.ERROR;
				bannerUntilMs = System.currentTimeMillis() + 25_000L;
				log("Downloaded file failed JAR validation.");
				return;
			}

			Files.move(partFile, finalStaged, StandardCopyOption.REPLACE_EXISTING);
			stagedJarPath = finalStaged;
			status = Status.READY;
			registerShutdownApplyHook();
			log("Ready to apply on exit: " + finalStaged);
		} catch (Exception e) {
			log("Updater exception: " + e.getClass().getSimpleName() + ": " + e.getMessage());
			MineCuMod.LOGGER.warn("[Mine:CU Updater] Помилка оновлення: {}", e.getMessage());
			errorNote = "немає зв'язку з GitHub";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 20_000L;
		}
	}

	private static ReleaseInfo fetchLatestRelease(String repo) throws Exception {
		String apiUrl = "https://api.github.com/repos/" + repo + "/releases/latest";
		HttpURLConnection conn = openSimple(apiUrl, "application/vnd.github+json", 10000, 12000);
		int code = conn.getResponseCode();
		if (code == 403 || code == 429) {
			conn.disconnect();
			log("GitHub API rate-limited (HTTP " + code + "), falling back to releases/latest redirect.");
			return fetchLatestViaRedirect(repo);
		}
		if (code == 404) {
			conn.disconnect();
			errorNote = "релізи не знайдено (HTTP 404 — перевірте, чи репо публічний)";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 25_000L;
			log("GitHub API returned 404 for " + repo);
			return null;
		}
		if (code < 200 || code >= 300) {
			conn.disconnect();
			errorNote = "GitHub HTTP " + code;
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 20_000L;
			log("GitHub API returned HTTP " + code);
			return null;
		}

		String body;
		try (InputStream in = conn.getInputStream()) {
			body = new String(in.readAllBytes(), StandardCharsets.UTF_8);
		} finally {
			conn.disconnect();
		}

		JsonObject release = JsonParser.parseString(body).getAsJsonObject();
		if (!release.has("tag_name") || release.get("tag_name").isJsonNull()) {
			return null;
		}
		String rawTag = release.get("tag_name").getAsString().trim();
		if (rawTag.isEmpty() || rawTag.equalsIgnoreCase("latest")) {
			if (status != Status.JUST_UPDATED) {
				status = Status.UP_TO_DATE;
				bannerUntilMs = System.currentTimeMillis() + 8_000L;
			}
			return null;
		}

		JsonArray assets = release.has("assets") && release.get("assets").isJsonArray()
			? release.getAsJsonArray("assets")
			: null;
		if (assets == null || assets.isEmpty()) {
			errorNote = "у релізі " + rawTag + " ще немає .jar файлу";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 20_000L;
			log("Release " + rawTag + " has no assets yet.");
			return null;
		}

		String downloadUrl = null;
		String assetName = null;
		for (JsonElement el : assets) {
			if (!el.isJsonObject()) {
				continue;
			}
			JsonObject asset = el.getAsJsonObject();
			String name = asset.has("name") ? asset.get("name").getAsString() : "";
			String url = asset.has("browser_download_url") ? asset.get("browser_download_url").getAsString() : "";
			String lower = name.toLowerCase(Locale.ROOT);
			if (url.isEmpty() || !lower.endsWith(".jar")
				|| lower.endsWith("-sources.jar")
				|| lower.endsWith("-dev.jar")
				|| lower.endsWith("-javadoc.jar")) {
				continue;
			}
			if (lower.startsWith("mine_cu") || downloadUrl == null) {
				downloadUrl = url;
				assetName = sanitizeFileName(name);
				if (lower.startsWith("mine_cu")) {
					break;
				}
			}
		}

		if (downloadUrl == null || assetName == null) {
			errorNote = "у релізі " + rawTag + " немає .jar мода";
			status = Status.ERROR;
			bannerUntilMs = System.currentTimeMillis() + 20_000L;
			log("No suitable jar asset found in " + rawTag);
			return null;
		}

		return new ReleaseInfo(rawTag, assetName, downloadUrl);
	}

	private static ReleaseInfo fetchLatestViaRedirect(String repo) throws Exception {
		String latestPage = "https://github.com/" + repo + "/releases/latest";
		HttpURLConnection conn = openSimple(latestPage, "text/html", 10000, 12000);
		conn.setInstanceFollowRedirects(false);
		int code = conn.getResponseCode();
		String loc = conn.getHeaderField("Location");
		conn.disconnect();
		if ((code == 301 || code == 302 || code == 307 || code == 308) && loc != null) {
			int idx = loc.lastIndexOf("/releases/tag/");
			if (idx >= 0) {
				String tag = loc.substring(idx + "/releases/tag/".length()).trim();
				if (!tag.isEmpty() && !tag.equalsIgnoreCase("latest")) {
					String ver = normalizeVersionLabel(tag);
					String assetName = "mine_cu-" + ver + ".jar";
					String dlUrl = "https://github.com/" + repo + "/releases/download/" + tag + "/" + assetName;
					return new ReleaseInfo(tag, assetName, dlUrl);
				}
			}
		}
		errorNote = "GitHub ліміт API (HTTP " + code + ")";
		status = Status.ERROR;
		bannerUntilMs = System.currentTimeMillis() + 20_000L;
		return null;
	}

	private static HttpURLConnection openSimple(String urlStr, String accept, int connectMs, int readMs) throws IOException {
		HttpURLConnection conn = (HttpURLConnection) URI.create(urlStr).toURL().openConnection();
		conn.setRequestMethod("GET");
		conn.setConnectTimeout(connectMs);
		conn.setReadTimeout(readMs);
		conn.setRequestProperty("Accept", accept);
		conn.setRequestProperty("User-Agent", "MineCU-Mod-Updater");
		return conn;
	}

	private static HttpURLConnection openWithRedirects(String urlStr, String accept, int connectMs, int readMs) throws IOException {
		String current = urlStr;
		for (int hop = 0; hop < 8; hop++) {
			HttpURLConnection conn = openSimple(current, accept, connectMs, readMs);
			conn.setInstanceFollowRedirects(false);
			int code = conn.getResponseCode();
			if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
				String loc = conn.getHeaderField("Location");
				conn.disconnect();
				if (loc == null || loc.isEmpty()) {
					throw new IOException("Empty redirect location");
				}
				current = URI.create(current).resolve(loc).toString();
				continue;
			}
			return conn;
		}
		throw new IOException("Too many HTTP redirects");
	}

	private static synchronized void registerShutdownApplyHook() {
		if (hookRegistered) {
			return;
		}
		hookRegistered = true;
		Runtime.getRuntime().addShutdownHook(new Thread(() -> {
			try {
				if (mobileApplied) {
					log("Shutdown hook skipped: mobile update already applied.");
					return;
				}
				if (mobileEnvironment) {
					log("Shutdown hook executing pure-Java mobile update.");
					applyUpdatePureJava();
					return;
				}
				Path staged = stagedJarPath;
				Path oldJar = currentJarPath;
				if (staged == null || oldJar == null || !Files.isRegularFile(staged)) {
					log("Shutdown hook skipped: staged=" + staged + ", oldJar=" + oldJar);
					return;
				}
				Path modsDir = oldJar.toAbsolutePath().normalize().getParent();
				if (modsDir == null || !Files.isDirectory(modsDir)) {
					log("Shutdown hook skipped: invalid modsDir=" + modsDir);
					return;
				}
				Path targetJar = modsDir.resolve(staged.getFileName().toString());

				if (updatesDir != null) {
					Files.createDirectories(updatesDir);
					Files.writeString(updatesDir.resolve(".just_updated"), latestVersion, StandardCharsets.UTF_8);
				}

				long pid = ProcessHandle.current().pid();
				String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
				log("Shutdown hook executing updater script: pid=" + pid + ", os=" + os + ", old=" + oldJar + ", target=" + targetJar);
				if (os.contains("win")) {
					launchWindowsUpdater(pid, oldJar, staged, targetJar, modsDir);
				} else {
					launchPosixUpdater(pid, oldJar, staged, targetJar);
				}
			} catch (Exception e) {
				log("Shutdown hook error: " + e.getMessage());
				MineCuMod.LOGGER.error("[Mine:CU Updater] Не вдалося запустити скрипт заміни .jar при виході", e);
			}
		}, "MineCU-ApplyUpdate"));
	}

	private static synchronized boolean applyUpdatePureJava() {
		if (mobileApplied) {
			return true;
		}
		try {
			Path staged = stagedJarPath;
			Path oldJar = currentJarPath;
			if (staged == null || oldJar == null || !Files.isRegularFile(staged)) {
				log("Pure-Java apply skipped: staged=" + staged + ", oldJar=" + oldJar);
				return false;
			}
			Path modsDir = oldJar.toAbsolutePath().normalize().getParent();
			if (modsDir == null || !Files.isDirectory(modsDir)) {
				log("Pure-Java apply failed: invalid modsDir=" + modsDir);
				return false;
			}
			Path normalizedOld = oldJar.toAbsolutePath().normalize();
			Path normalizedTarget = modsDir.resolve(staged.getFileName().toString()).toAbsolutePath().normalize();

			if (updatesDir != null) {
				Files.createDirectories(updatesDir);
				Files.writeString(updatesDir.resolve(".just_updated"), latestVersion, StandardCharsets.UTF_8);
			}

			log("Pure-Java apply starting: old=" + normalizedOld + ", staged=" + staged + ", target=" + normalizedTarget);
			if (!normalizedOld.equals(normalizedTarget)) {
				Files.deleteIfExists(normalizedOld);
			}

			try {
				Files.move(staged, normalizedTarget, StandardCopyOption.REPLACE_EXISTING);
			} catch (IOException moveErr) {
				log("Pure-Java move failed (" + moveErr.getMessage() + "), trying copy fallback.");
				Files.copy(staged, normalizedTarget, StandardCopyOption.REPLACE_EXISTING);
				Files.deleteIfExists(staged);
			}

			try (DirectoryStream<Path> stream = Files.newDirectoryStream(modsDir, "*.jar")) {
				for (Path entry : stream) {
					Path normEntry = entry.toAbsolutePath().normalize();
					if (normEntry.equals(normalizedTarget)) {
						continue;
					}
					String lower = entry.getFileName().toString().toLowerCase(Locale.ROOT);
					if (lower.startsWith("mine_cu")
						&& !lower.endsWith("-sources.jar")
						&& !lower.endsWith("-dev.jar")) {
						Files.deleteIfExists(normEntry);
						log("Removed duplicate jar: " + normEntry);
					}
				}
			} catch (Exception cleanupErr) {
				log("Pure-Java duplicate cleanup warning: " + cleanupErr.getMessage());
			}

			mobileApplied = true;
			log("Pure-Java apply succeeded: " + normalizedTarget);
			return true;
		} catch (Exception e) {
			log("Pure-Java apply failed: " + e.getClass().getSimpleName() + ": " + e.getMessage());
			MineCuMod.LOGGER.error("[Mine:CU Updater] Помилка мобільного оновлення .jar", e);
			return false;
		}
	}

	private static void launchWindowsUpdater(long pid, Path oldJar, Path staged, Path targetJar, Path modsDir) throws Exception {
		Path scriptPath = updatesDir.resolve("apply_update.bat");
		Path applyLog = updatesDir.resolve("apply_update.log");
		StringBuilder bat = new StringBuilder();
		bat.append("@echo off\\r\\n");
		bat.append("chcp 65001 >nul\\r\\n");
		bat.append("setlocal\\r\\n");
		bat.append("set \\"TARGET_PID=").append(pid).append("\\"\\r\\n");
		bat.append("set \\"OLD_JAR=").append(escapeBat(oldJar.toAbsolutePath().toString())).append("\\"\\r\\n");
		bat.append("set \\"STAGED_JAR=").append(escapeBat(staged.toAbsolutePath().toString())).append("\\"\\r\\n");
		bat.append("set \\"DEST_JAR=").append(escapeBat(targetJar.toAbsolutePath().toString())).append("\\"\\r\\n");
		bat.append("set \\"MODS_DIR=").append(escapeBat(modsDir.toAbsolutePath().toString())).append("\\"\\r\\n");
		bat.append("set \\"LOG_FILE=").append(escapeBat(applyLog.toAbsolutePath().toString())).append("\\"\\r\\n");
		bat.append("echo Starting update apply for PID %TARGET_PID% > \\"%LOG_FILE%\\"\\r\\n");
		bat.append("for /L %%i in (1,1,120) do (\\r\\n");
		bat.append("  tasklist /FI \\"PID eq %TARGET_PID%\\" 2>nul | find \\"%TARGET_PID%\\" >nul\\r\\n");
		bat.append("  if errorlevel 1 goto :do_swap\\r\\n");
		bat.append("  ping 127.0.0.1 -n 2 >nul\\r\\n");
		bat.append(")\\r\\n");
		bat.append(":do_swap\\r\\n");
		bat.append("ping 127.0.0.1 -n 2 >nul\\r\\n");
		bat.append("for /L %%i in (1,1,20) do (\\r\\n");
		bat.append("  if exist \\"%OLD_JAR%\\" del /F /Q \\"%OLD_JAR%\\" >> \\"%LOG_FILE%\\" 2>&1\\r\\n");
		bat.append("  move /Y \\"%STAGED_JAR%\\" \\"%DEST_JAR%\\" >> \\"%LOG_FILE%\\" 2>&1\\r\\n");
		bat.append("  if not exist \\"%STAGED_JAR%\\" if exist \\"%DEST_JAR%\\" goto :cleanup_dups\\r\\n");
		bat.append("  ping 127.0.0.1 -n 2 >nul\\r\\n");
		bat.append(")\\r\\n");
		bat.append(":cleanup_dups\\r\\n");
		bat.append("for %%F in (\\"%MODS_DIR%\\\\mine_cu-*.jar\\") do (\\r\\n");
		bat.append("  if /I not \\"%%~fF\\"==\\"%DEST_JAR%\\" (\\r\\n");
		bat.append("    echo \\"%%~nxF\\" | findstr /I /C:\\"-sources.jar\\" /C:\\"-dev.jar\\" >nul || del /F /Q \\"%%~fF\\" >> \\"%LOG_FILE%\\" 2>&1\\r\\n");
		bat.append("  )\\r\\n");
		bat.append(")\\r\\n");
		bat.append("echo Done. >> \\"%LOG_FILE%\\"\\r\\n");
		bat.append("del /F /Q \\"%~f0\\" >nul 2>&1\\r\\n");

		Files.writeString(scriptPath, bat.toString(), StandardCharsets.UTF_8);

		ProcessBuilder pb = new ProcessBuilder(
			"cmd.exe", "/c", "start", "", "/min", "cmd.exe", "/c", "apply_update.bat"
		);
		pb.directory(updatesDir.toFile());
		pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
		pb.redirectError(ProcessBuilder.Redirect.DISCARD);
		Process proc = pb.start();
		try {
			proc.getOutputStream().close();
		} catch (Exception ignored) {
		}
		log("Spawned detached apply_update.bat in " + updatesDir);
	}

	private static void launchPosixUpdater(long pid, Path oldJar, Path staged, Path targetJar) throws Exception {
		Path scriptPath = updatesDir.resolve("apply_update.sh");
		StringBuilder sh = new StringBuilder();
		sh.append("#!/bin/sh\\n");
		sh.append("PID=").append(pid).append("\\n");
		sh.append("i=0\\n");
		sh.append("while [ $i -lt 150 ] && kill -0 $PID 2>/dev/null; do\\n");
		sh.append("  sleep 0.3\\n");
		sh.append("  i=$((i + 1))\\n");
		sh.append("done\\n");
		sh.append("sleep 0.4\\n");
		sh.append("OLD_JAR='").append(escapeSh(oldJar.toAbsolutePath().toString())).append("'\\n");
		sh.append("STAGED_JAR='").append(escapeSh(staged.toAbsolutePath().toString())).append("'\\n");
		sh.append("DEST_JAR='").append(escapeSh(targetJar.toAbsolutePath().toString())).append("'\\n");
		sh.append("rm -f \\"$OLD_JAR\\"\\n");
		sh.append("if [ -f \\"$STAGED_JAR\\" ]; then mv -f \\"$STAGED_JAR\\" \\"$DEST_JAR\\"; fi\\n");
		sh.append("rm -f \\"$0\\"\\n");

		Files.writeString(scriptPath, sh.toString(), StandardCharsets.UTF_8);
		scriptPath.toFile().setExecutable(true);

		ProcessBuilder pb = new ProcessBuilder("/bin/sh", scriptPath.toAbsolutePath().toString());
		pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
		pb.redirectError(ProcessBuilder.Redirect.DISCARD);
		Process proc = pb.start();
		try {
			proc.getOutputStream().close();
		} catch (Exception ignored) {
		}
		log("Spawned apply_update.sh");
	}

	private static String escapeBat(String value) {
		return value.replace("%", "%%");
	}

	private static String escapeSh(String value) {
		return value.replace("'", "'\\"'\\"'");
	}

	private static void cleanupTempArtifacts() {
		if (updatesDir == null || !Files.isDirectory(updatesDir)) {
			return;
		}
		try (DirectoryStream<Path> stream = Files.newDirectoryStream(updatesDir)) {
			for (Path entry : stream) {
				String name = entry.getFileName().toString().toLowerCase(Locale.ROOT);
				if (name.endsWith(".part")
					|| name.equals("apply_update.ps1")
					|| name.equals("apply_update.bat")
					|| name.equals("apply_update.sh")) {
					Files.deleteIfExists(entry);
				}
			}
		} catch (Exception ignored) {
		}
	}

	private static void cleanStaleStagedJars(String keepName) {
		if (updatesDir == null || !Files.isDirectory(updatesDir)) {
			return;
		}
		try (DirectoryStream<Path> stream = Files.newDirectoryStream(updatesDir)) {
			for (Path entry : stream) {
				String name = entry.getFileName().toString();
				if (name.endsWith(".jar") && !name.equals(keepName)) {
					Files.deleteIfExists(entry);
				}
			}
		} catch (Exception ignored) {
		}
	}

	private static void checkJustUpdatedMarker() {
		if (updatesDir == null) {
			return;
		}
		Path marker = updatesDir.resolve(".just_updated");
		if (!Files.isRegularFile(marker)) {
			return;
		}
		try {
			String expectedVer = Files.readString(marker, StandardCharsets.UTF_8).trim();
			Files.deleteIfExists(marker);
			cleanStaleStagedJars("");
			if (!expectedVer.isEmpty() && compareVersions(currentVersion, expectedVer) >= 0) {
				status = Status.JUST_UPDATED;
				bannerUntilMs = System.currentTimeMillis() + 15_000L;
				log("Detected completed update to v" + currentVersion);
			}
		} catch (Exception ignored) {
		}
	}

	private static Path resolveModJarPath(ModContainer container) {
		ModOrigin origin = container.getOrigin();
		if (origin.getKind() == ModOrigin.Kind.PATH) {
			for (Path p : origin.getPaths()) {
				if (p != null
					&& p.getFileSystem().equals(FileSystems.getDefault())
					&& Files.isRegularFile(p)
					&& p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".jar")) {
					return p.toAbsolutePath().normalize();
				}
			}
		}

		// Фолбек для нестандартних лаунчерів: шукаємо .jar у mods/
		if (!FabricLoader.getInstance().isDevelopmentEnvironment()) {
			Path modsDir = FabricLoader.getInstance().getGameDir().resolve("mods");
			if (Files.isDirectory(modsDir)) {
				try (DirectoryStream<Path> stream = Files.newDirectoryStream(modsDir, "*.jar")) {
					for (Path entry : stream) {
						String lower = entry.getFileName().toString().toLowerCase(Locale.ROOT);
						if (lower.startsWith("mine_cu")
							&& !lower.endsWith("-sources.jar")
							&& !lower.endsWith("-dev.jar")
							&& Files.isRegularFile(entry)) {
							return entry.toAbsolutePath().normalize();
						}
					}
				} catch (Exception ignored) {
				}
			}
		}
		return null;
	}

	private static UpdaterConfig loadOrInitConfig(ModContainer container) {
		String bakedRepo = "";
		CustomValue cv = container.getMetadata().getCustomValue("mine_cu:github_repo");
		if (cv != null && cv.getType() == CustomValue.CvType.STRING) {
			bakedRepo = normalizeRepoSlug(cv.getAsString());
		}
		if (bakedRepo.isEmpty()) {
			bakedRepo = "larinartom0-pixel/mcu";
		}

		Path cfgPath = FabricLoader.getInstance().getConfigDir().resolve("mine_cu_updater.properties");
		Properties props = new Properties();
		if (Files.isRegularFile(cfgPath)) {
			try (InputStream in = Files.newInputStream(cfgPath)) {
				props.load(in);
			} catch (Exception ignored) {
			}
		}

		String configuredRepo = normalizeRepoSlug(props.getProperty("github_repo", ""));
		boolean customOverride = Boolean.parseBoolean(props.getProperty("custom_repo_override", "false").trim());
		String effectiveRepo = (customOverride && !configuredRepo.isEmpty()) ? configuredRepo : bakedRepo;
		boolean autoUpdate = Boolean.parseBoolean(props.getProperty("auto_update", "true").trim());

		boolean needsWrite = !Files.isRegularFile(cfgPath) || (!customOverride && !effectiveRepo.equalsIgnoreCase(configuredRepo));
		if (needsWrite && !effectiveRepo.isEmpty()) {
			try {
				Files.createDirectories(cfgPath.getParent());
				String content =
					"# Налаштування автооновлення Mine:CU з GitHub Releases\\n"
					+ "github_repo=" + effectiveRepo + "\\n"
					+ "auto_update=" + autoUpdate + "\\n"
					+ "custom_repo_override=" + customOverride + "\\n";
				Files.writeString(cfgPath, content, StandardCharsets.UTF_8);
			} catch (Exception ignored) {
			}
		}

		return new UpdaterConfig(effectiveRepo, autoUpdate);
	}

	private static String normalizeRepoSlug(String raw) {
		if (raw == null) {
			return "";
		}
		String s = raw.trim();
		if (s.contains("\${")) {
			return "";
		}
		if (s.startsWith("https://github.com/")) {
			s = s.substring("https://github.com/".length());
		} else if (s.startsWith("http://github.com/")) {
			s = s.substring("http://github.com/".length());
		}
		while (s.endsWith("/")) {
			s = s.substring(0, s.length() - 1);
		}
		if (s.endsWith(".git")) {
			s = s.substring(0, s.length() - 4);
		}
		int slash = s.indexOf('/');
		if (slash <= 0 || slash >= s.length() - 1 || s.indexOf('/', slash + 1) != -1) {
			return "";
		}
		return s;
	}

	private static String sanitizeFileName(String name) {
		String base = Path.of(name).getFileName().toString();
		return base.replaceAll("[^A-Za-z0-9._-]", "_");
	}

	private static boolean isValidJar(Path path) {
		try {
			if (!Files.isRegularFile(path) || Files.size(path) < 50_000L) {
				return false;
			}
			try (InputStream in = Files.newInputStream(path)) {
				byte[] header = new byte[2];
				return in.read(header) == 2 && header[0] == 0x50 && header[1] == 0x4B;
			}
		} catch (Exception e) {
			return false;
		}
	}

	private static String normalizeVersionLabel(String raw) {
		String s = raw.trim();
		if (s.startsWith("v") || s.startsWith("V")) {
			s = s.substring(1).trim();
		}
		return s;
	}

	public static int compareVersions(String a, String b) {
		int[] pa = parseVersionParts(a);
		int[] pb = parseVersionParts(b);
		if (pa.length == 0) {
			return -1;
		}
		if (pb.length == 0) {
			return 1;
		}
		int len = Math.max(pa.length, pb.length);
		for (int i = 0; i < len; i++) {
			int va = i < pa.length ? pa[i] : 0;
			int vb = i < pb.length ? pb[i] : 0;
			if (va != vb) {
				return Integer.compare(va, vb);
			}
		}
		return 0;
	}

	private static int[] parseVersionParts(String version) {
		if (version == null || version.isEmpty()) {
			return new int[0];
		}
		String s = normalizeVersionLabel(version);
		int plus = s.indexOf('+');
		if (plus >= 0) {
			s = s.substring(0, plus);
		}
		String[] tokens = s.split("[^0-9]+");
		List<Integer> nums = new ArrayList<>();
		for (String token : tokens) {
			if (!token.isEmpty()) {
				try {
					nums.add(Integer.parseInt(token));
				} catch (NumberFormatException ignored) {
				}
			}
		}
		int[] res = new int[nums.size()];
		for (int i = 0; i < nums.size(); i++) {
			res[i] = nums.get(i);
		}
		return res;
	}

	private static String detectMobileSignal() {
		String[] envKeys = {
			"ANDROID_ROOT", "ANDROID_DATA", "POJAV_ENVIRON", "POJAV_RENDERER",
			"POJAV_NATIVEDIR", "FCL_VERSION_CODE", "ZALITH_VERSION", "ZALITH_NATIVEDIR",
			"MOJO_RENDERER", "FOLD_CRAFT_LAUNCHER"
		};
		for (String key : envKeys) {
			try {
				String val = System.getenv(key);
				if (val != null && !val.isBlank()) {
					return "env:" + key;
				}
			} catch (Exception ignored) {
			}
		}
		try {
			if (Files.exists(Path.of("/system/build.prop"))) {
				return "file:/system/build.prop";
			}
		} catch (Exception ignored) {
		}
		String[] propKeys = {"os.name", "java.vendor", "java.vm.name", "java.specification.vendor"};
		for (String key : propKeys) {
			String val = System.getProperty(key, "").toLowerCase(Locale.ROOT);
			if (val.contains("android") || val.contains("dalvik")) {
				return "prop:" + key;
			}
		}
		try {
			Path gameDir = FabricLoader.getInstance().getGameDir();
			if (gameDir != null) {
				String pathLower = gameDir.toAbsolutePath().toString().toLowerCase(Locale.ROOT);
				if (pathLower.contains("/android/data/")
					|| pathLower.contains("pojav")
					|| pathLower.contains("zalith")
					|| pathLower.contains("foldcraft")
					|| pathLower.contains("net.kdt.pojavlaunch")
					|| pathLower.contains("com.tungsten.fcl")
					|| pathLower.contains("movtery.zalith")) {
					return "path:gameDir";
				}
			}
		} catch (Exception ignored) {
		}
		return "";
	}

	private static synchronized void log(String message) {
		if (updatesDir == null) {
			return;
		}
		try {
			Files.createDirectories(updatesDir);
			String line = "[" + LOG_TIME.format(LocalTime.now()) + "] " + message + "\\n";
			Files.writeString(
				updatesDir.resolve("updater.log"),
				line,
				StandardCharsets.UTF_8,
				StandardOpenOption.CREATE,
				StandardOpenOption.APPEND
			);
		} catch (Exception ignored) {
		}
	}

	private record ReleaseInfo(String tagName, String assetName, String downloadUrl) {
	}

	private record UpdaterConfig(String githubRepo, boolean autoUpdate) {
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/TitleScreenMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.client.ModUpdater;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.TitleScreen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(TitleScreen.class)
public abstract class TitleScreenMixin extends Screen {
	@Unique
	private ButtonWidget minecu$mobileUpdateButton;

	@Unique
	private String minecu$lastMobileButtonLabel = "";

	protected TitleScreenMixin(Text title) {
		super(title);
	}

	@Inject(method = "init", at = @At("TAIL"))
	private void minecu$initMobileUpdaterButton(CallbackInfo ci) {
		if (!ModUpdater.isMobileEnvironment()) {
			this.minecu$mobileUpdateButton = null;
			return;
		}
		int btnW = Math.min(184, Math.max(110, this.width - 16));
		int btnH = 20;
		int x = Math.max(6, this.width - btnW - 8);
		int y = 29;
		String label = ModUpdater.getMobileButtonLabel();
		this.minecu$lastMobileButtonLabel = label;
		this.minecu$mobileUpdateButton = this.addDrawableChild(
			ButtonWidget.builder(Text.literal(label), button -> {
				button.active = false;
				ModUpdater.applyMobileUpdateAndExit();
			}).dimensions(x, y, btnW, btnH).build()
		);
		this.minecu$syncMobileUpdaterButton();
	}

	@Inject(method = "render", at = @At("HEAD"))
	private void minecu$syncMobileUpdaterBeforeRender(DrawContext context, int mouseX, int mouseY, float delta, CallbackInfo ci) {
		this.minecu$syncMobileUpdaterButton();
	}

	@Inject(method = "render", at = @At("TAIL"))
	private void minecu$renderUpdaterBanner(DrawContext context, int mouseX, int mouseY, float delta, CallbackInfo ci) {
		ModUpdater.renderTitleBanner(context, this.width, this.height, this.textRenderer);
	}

	@Unique
	private void minecu$syncMobileUpdaterButton() {
		if (this.minecu$mobileUpdateButton == null) {
			return;
		}
		boolean show = ModUpdater.shouldShowMobileUpdateButton();
		this.minecu$mobileUpdateButton.visible = show;
		this.minecu$mobileUpdateButton.active = ModUpdater.isMobileButtonActive();
		if (show) {
			String label = ModUpdater.getMobileButtonLabel();
			if (!label.equals(this.minecu$lastMobileButtonLabel)) {
				this.minecu$lastMobileButtonLabel = label;
				this.minecu$mobileUpdateButton.setMessage(Text.literal(label));
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/SoundSystemMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.client.AfterimageOverlayRenderer;
import com.minecu.registry.ModSounds;
import net.minecraft.client.sound.SoundInstance;
import net.minecraft.client.sound.SoundSystem;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(SoundSystem.class)
public class SoundSystemMixin {
	@Inject(method = "getAdjustedVolume(Lnet/minecraft/client/sound/SoundInstance;)F", at = @At("RETURN"), cancellable = true)
	private void minecu$duckExternalSoundsDuringAfterimage(SoundInstance sound, CallbackInfoReturnable<Float> cir) {
		if (sound == null || ModSounds.AFTERIMAGE_LOBOTOMY_ID.equals(sound.getId())) {
			return;
		}
		float factor = AfterimageOverlayRenderer.getExternalSoundMultiplier();
		if (factor < 0.999F) {
			float adjusted = cir.getReturnValueF();
			if (adjusted > 0.0F) {
				// Лишаємо гучність > 0, щоб музика не обривалася, а різко стишувалася на час контузії
				cir.setReturnValue(Math.max(0.002F, adjusted * factor));
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/HandledScreenMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.client.BackpackScreen;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.gui.screen.ingame.InventoryScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.screen.slot.Slot;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(HandledScreen.class)
public abstract class HandledScreenMixin {
	@Shadow @Final protected ScreenHandler handler;

	@Inject(
		method = "render",
		at = @At(
			value = "INVOKE",
			target = "Lnet/minecraft/client/gui/screen/ingame/HandledScreen;drawForeground(Lnet/minecraft/client/gui/DrawContext;II)V"
		)
	)
	private void minecu$maskDisabledPlayerSlots(DrawContext context, int mouseX, int mouseY, float delta, CallbackInfo ci) {
		if ((Object) this instanceof BackpackScreen || (Object) this instanceof InventoryScreen) {
			return;
		}
		for (Slot slot : this.handler.slots) {
			if (!slot.isEnabled() && slot.inventory instanceof PlayerInventory) {
				context.fill(slot.x - 1, slot.y - 1, slot.x + 17, slot.y + 17, 0xFFC6C6C6);
			}
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/AbstractClientPlayerEntityMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.character.CharacterPreset;
import com.minecu.client.ClientCharacterState;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.util.SkinTextures;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(AbstractClientPlayerEntity.class)
public class AbstractClientPlayerEntityMixin {
	@Inject(method = "getSkinTextures", at = @At("RETURN"), cancellable = true)
	private void minecu$applyChosenCharacterSkin(CallbackInfoReturnable<SkinTextures> cir) {
		AbstractClientPlayerEntity self = (AbstractClientPlayerEntity) (Object) this;
		CharacterPreset preset = ClientCharacterState.getCharacter(self.getUuid());
		if (preset != null) {
			SkinTextures base = cir.getReturnValue();
			cir.setReturnValue(new SkinTextures(
				preset.texture,
				null,
				base.capeTexture(),
				base.elytraTexture(),
				preset.slimArms ? SkinTextures.Model.SLIM : SkinTextures.Model.WIDE,
				true
			));
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/AbstractInventoryScreenMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.AbstractInventoryScreen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.gui.screen.ingame.InventoryScreen;
import net.minecraft.client.texture.Sprite;
import net.minecraft.client.texture.StatusEffectSpriteManager;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;

@Mixin(AbstractInventoryScreen.class)
public abstract class AbstractInventoryScreenMixin<T extends ScreenHandler> extends HandledScreen<T> {
	protected AbstractInventoryScreenMixin(T handler, PlayerInventory inventory, Text title) {
		super(handler, inventory, title);
	}

	@Inject(method = "drawStatusEffects", at = @At("HEAD"), cancellable = true)
	private void minecu$renderEffectsWithoutOverlap(DrawContext context, int mouseX, int mouseY, CallbackInfo ci) {
		if (!((Object) this instanceof InventoryScreen invScreen)) {
			return;
		}
		if (this.client == null || this.client.player == null) {
			return;
		}
		PlayerEntity player = this.client.player;
		if (player.isCreative() || player.isSpectator()) {
			return;
		}

		// Скасовуємо ванільне малювання ефектів поверх правої панелі "ЗДОРОВ'Я ТІЛА"
		ci.cancel();

		Collection<StatusEffectInstance> rawEffects = player.getStatusEffects();
		if (rawEffects.isEmpty()) {
			return;
		}

		List<StatusEffectInstance> effects = new ArrayList<>(rawEffects);
		effects.sort(Comparator.comparingInt(StatusEffectInstance::getDuration).reversed());

		boolean recipeOpen = invScreen.getRecipeBookWidget().isOpen();
		boolean placeLeft = !recipeOpen && this.x >= 114;

		int cardH = 24;
		int gap = 3;
		int maxRows = Math.max(1, (this.backgroundHeight + 8) / (cardH + gap));
		boolean compact = !placeLeft && (this.width - (this.x + this.backgroundWidth + 160) < 96);
		int cardW = compact ? 28 : 108;

		int baseX;
		int baseY = this.y;
		boolean horizontalTop = false;

		if (placeLeft) {
			baseX = this.x - cardW - 6;
		} else {
			int rightX = this.x + this.backgroundWidth + 160;
			if (rightX + cardW <= this.width - 4) {
				baseX = rightX;
			} else {
				horizontalTop = true;
				cardW = 28;
				cardH = 24;
				baseX = this.x;
				baseY = Math.max(4, this.y - 28);
			}
		}

		StatusEffectSpriteManager spriteMgr = this.client.getStatusEffectSpriteManager();
		List<Text> hoveredTooltip = null;

		for (int i = 0; i < effects.size(); i++) {
			StatusEffectInstance inst = effects.get(i);
			int cx;
			int cy;
			if (horizontalTop) {
				cx = baseX + i * (cardW + 3);
				cy = baseY;
			} else {
				int col = i / maxRows;
				int row = i % maxRows;
				cx = placeLeft ? (baseX - col * (cardW + 3)) : (baseX + col * (cardW + 3));
				cy = baseY + row * (cardH + gap);
			}

			StatusEffectCategory cat = inst.getEffectType().value().getCategory();
			int accent = switch (cat) {
				case HARMFUL -> 0xFFDC2626;
				case BENEFICIAL -> 0xFF22C55E;
				case NEUTRAL -> 0xFFD97706;
			};

			boolean hover = mouseX >= cx && mouseX <= cx + cardW && mouseY >= cy && mouseY <= cy + cardH;
			int border = hover ? accent : 0xFF2B343E;

			context.fill(cx, cy, cx + cardW, cy + cardH, 0xFF0A0D11);
			context.fill(cx + 1, cy + 1, cx + cardW - 1, cy + cardH - 1, border);
			context.fill(cx + 2, cy + 2, cx + cardW - 2, cy + cardH - 2, 0xFF13181E);
			context.fill(cx + 2, cy + 2, cx + 4, cy + cardH - 2, accent);

			Sprite sprite = spriteMgr.getSprite(inst.getEffectType());
			context.drawSprite(cx + 6, cy + 3, 0, 18, 18, sprite);

			MutableText name = inst.getEffectType().value().getName().copy();
			if (inst.getAmplifier() > 0 && inst.getAmplifier() <= 9) {
				name.append(" ").append(Text.translatable("enchantment.level." + (inst.getAmplifier() + 1)));
			}

			int sec = (Math.max(0, inst.getDuration()) + 19) / 20;
			String durText = inst.isInfinite() ? "∞" : String.format("%d:%02d", sec / 60, sec % 60);

			if (!compact) {
				int maxNameW = cardW - 31;
				String trimmedName = this.textRenderer.trimToWidth(name.getString(), maxNameW);
				context.drawText(this.textRenderer, trimmedName, cx + 27, cy + 4, 0xFFE6EDF3, false);
				int durColor = sec <= 5 && !inst.isInfinite() ? 0xFFFCA5A5 : 0xFF9AA5B1;
				context.drawText(this.textRenderer, durText, cx + 27, cy + 14, durColor, false);
			}

			if (hover) {
				hoveredTooltip = List.of(name, Text.literal(durText));
			}
		}

		if (hoveredTooltip != null) {
			context.drawTooltip(this.textRenderer, hoveredTooltip, mouseX, mouseY);
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/mixin/client/InventoryScreenMixin.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.mixin.client;

import com.minecu.character.CharacterPreset;
import com.minecu.client.BodySilhouetteRenderer;
import com.minecu.client.BoneReductionScreen;
import com.minecu.client.ClientBodyHealthState;
import com.minecu.client.ClientCharacterState;
import com.minecu.client.ClientThirstState;
import com.minecu.health.BodyHealthState;
import com.minecu.health.BodyPart;
import com.minecu.registry.ModStatusEffects;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.AbstractInventoryScreen;
import net.minecraft.client.gui.screen.ingame.InventoryScreen;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.screen.PlayerScreenHandler;
import net.minecraft.screen.slot.Slot;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(InventoryScreen.class)
public abstract class InventoryScreenMixin extends AbstractInventoryScreen<PlayerScreenHandler> {
	@Shadow private float mouseX;
	@Shadow private float mouseY;

	@Unique
	private BodyPart minecu$selectedPart = BodyPart.TORSO;

	protected InventoryScreenMixin(PlayerScreenHandler screenHandler, PlayerInventory playerInventory, Text text) {
		super(screenHandler, playerInventory, text);
	}

	@Inject(method = "drawBackground", at = @At("HEAD"), cancellable = true)
	private void minecu$renderDarkTacticalInventory(DrawContext context, float delta, int mouseX, int mouseY, CallbackInfo ci) {
		if (this.client == null || this.client.player == null) {
			return;
		}
		PlayerEntity player = this.client.player;
		if (player.isCreative() || player.isSpectator()) {
			return;
		}

		ci.cancel();

		int x = this.x;
		int y = this.y;
		int w = this.backgroundWidth;
		int h = this.backgroundHeight;

		// Індустріальний темний корпус меню інвентарю
		context.fill(x, y, x + w, y + h, 0xFF0B0E12);
		context.fill(x + 1, y + 1, x + w - 1, y + h - 1, 0xFF2B343E);
		context.fill(x + 2, y + 2, x + w - 2, y + h - 2, 0xFF14181D);
		context.fill(x + 2, y + 2, x + w - 2, y + 4, 0xFFD97706);

		// Темне 3D-вікно персонажа
		context.fill(x + 26, y + 8, x + 76, y + 79, 0xFF242C35);
		context.fill(x + 27, y + 9, x + 75, y + 78, 0xFF0A0D11);

		// Стрілка крафта
		context.fill(x + 137, y + 35, x + 147, y + 37, 0xFF5A6572);
		context.fill(x + 145, y + 33, x + 147, y + 39, 0xFF5A6572);
		context.fill(x + 147, y + 35, x + 149, y + 37, 0xFFD97706);

		// Слоти (тільки увімкнені: броня, крафт, друга рука, 6 швидких слотів)
		for (Slot slot : this.handler.slots) {
			if (!slot.isEnabled()) {
				continue;
			}
			int sx = x + slot.x - 1;
			int sy = y + slot.y - 1;
			boolean isCraftOut = slot.id == 0;
			int border = isCraftOut ? 0xFF5E4318 : 0xFF0A0D10;
			int bevel = isCraftOut ? 0xFFD97706 : 0xFF2A333D;
			context.fill(sx, sy, sx + 18, sy + 18, border);
			context.fill(sx + 1, sy + 1, sx + 18, sy + 18, bevel);
			context.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFF1B2128);
		}

		// Панель статусу замість заблокованих 27 слотів
		int panelX1 = x + 7;
		int panelY1 = y + 83;
		int panelX2 = x + 169;
		int panelY2 = y + 128;
		context.fill(panelX1, panelY1, panelX2, panelY2, 0xFF222A33);
		context.fill(panelX1 + 1, panelY1 + 1, panelX2 - 1, panelY2 - 1, 0xFF101419);

		boolean masked = player.hasStatusEffect(ModStatusEffects.NUMBNESS);
		CharacterPreset preset = ClientCharacterState.getCharacter(player.getUuid());
		String charName = preset != null ? preset.displayName : "Стандарт";
		int condPct = Math.round(ClientBodyHealthState.getCondition());
		String topLine = masked ? ("Персонаж: " + charName) : String.format("%s · Стан %d%%", charName, condPct);
		context.drawText(this.textRenderer, topLine, panelX1 + 6, panelY1 + 6, 0xFFE6EDF3, false);

		float immNow = ClientBodyHealthState.getImmunity();
		String immBadge = String.format("ІМН %.0f", immNow);
		int immCol = immNow >= 95.0F ? 0xFF22D3EE : (immNow >= 45.0F ? 0xFFF59E0B : 0xFFEF4444);
		context.drawText(this.textRenderer, immBadge, panelX2 - 6 - this.textRenderer.getWidth(immBadge), panelY1 + 6, immCol, false);

		String statsLine = String.format(
			"Тіло %s%% | Вода %.1f | Їжа %.1f",
			masked ? "??" : String.valueOf(ClientBodyHealthState.getTotalPercent()),
			ClientThirstState.getThirst(),
			ClientThirstState.getFood()
		);
		context.drawText(this.textRenderer, statsLine, panelX1 + 6, panelY1 + 18, 0xFF9AA5B1, false);

		int bleedCount = ClientBodyHealthState.getBleedingPartCount();
		int infCount = ClientBodyHealthState.getVisibleInfectedPartCount();
		boolean anyLegTrauma = !masked && (
			(ClientBodyHealthState.getLegTraumaType(0) != BodyHealthState.TRAUMA_NONE && ClientBodyHealthState.getLegTraumaTicks(0) > 0)
			|| (ClientBodyHealthState.getLegTraumaType(1) != BodyHealthState.TRAUMA_NONE && ClientBodyHealthState.getLegTraumaTicks(1) > 0)
		);
		if (bleedCount > 0) {
			context.drawText(
				this.textRenderer,
				String.format("Кровотеча (%d) — візьми бинт!", bleedCount),
				panelX1 + 6,
				panelY1 + 31,
				0xFFEF4444,
				false
			);
		} else if (!masked && infCount > 0) {
			context.drawText(
				this.textRenderer,
				String.format("Зараження (%d) — прийми антибіотик!", infCount),
				panelX1 + 6,
				panelY1 + 31,
				0xFFA3E635,
				false
			);
		} else if (anyLegTrauma) {
			context.drawText(this.textRenderer, "Травма ноги — обери її справа", panelX1 + 6, panelY1 + 31, 0xFFF59E0B, false);
		} else {
			context.drawText(this.textRenderer, "ПКМ рюкзаком/бинтом/шиною у руці", panelX1 + 6, panelY1 + 31, 0xFFD97706, false);
		}

		// Підпис і лічильник слотів біля хотбару
		context.drawText(this.textRenderer, "Швидкі слоти", x + 8, y + 131, 0xFF8B949E, false);
		context.fill(x + 120, y + 141, x + 169, y + 159, 0xFF222A33);
		context.fill(x + 121, y + 142, x + 168, y + 158, 0xFF101419);
		context.drawText(this.textRenderer, "6 / 6", x + 134, y + 146, 0xFF8B949E, false);

		// 3D модель гравця з вибраним скіном
		InventoryScreen.drawEntity(context, x + 26, y + 8, x + 75, y + 78, 30, 0.0625F, this.mouseX, this.mouseY, player);

		// === Прикріплена справа панель здоров'я 6 частин тіла ===
		minecu$renderBodyHealthPanel(context, x + w + 4, y, mouseX, mouseY);
	}

	@Unique
	private void minecu$renderBodyHealthPanel(DrawContext context, int bx, int by, int mouseX, int mouseY) {
		int bw = 152;
		int bh = 176;
		long now = System.currentTimeMillis();

		float[] hp = ClientBodyHealthState.copyHp();
		int[] bleedLevel = ClientBodyHealthState.copyBleedLevel();
		int[] bleedTicks = ClientBodyHealthState.copyBleedTicks();
		float[] blockedMaxHp = ClientBodyHealthState.copyBlockedMaxHp();
		float[] visibleInfection = ClientBodyHealthState.copyVisibleInfection();
		int[] legTypes = new int[]{
			ClientBodyHealthState.getLegTraumaType(0),
			ClientBodyHealthState.getLegTraumaType(1)
		};
		boolean[] legSplinted = new boolean[]{
			ClientBodyHealthState.isLegSplinted(0),
			ClientBodyHealthState.isLegSplinted(1)
		};

		boolean masked = this.client != null && this.client.player != null
			&& this.client.player.hasStatusEffect(ModStatusEffects.NUMBNESS);

		context.fill(bx, by, bx + bw, by + bh, 0xFF0B0E12);
		context.fill(bx + 1, by + 1, bx + bw - 1, by + bh - 1, 0xFF2B343E);
		context.fill(bx + 2, by + 2, bx + bw - 2, by + bh - 2, 0xFF14181D);
		context.fill(bx + 2, by + 2, bx + bw - 2, by + 4, masked ? 0xFF64748B : 0xFFDC2626);

		context.drawText(this.textRenderer, "ЗДОРОВ'Я ТІЛА", bx + 8, by + 8, 0xFFE6EDF3, false);
		float immVal = ClientBodyHealthState.getImmunity();
		String immHdr = String.format("І:%d", Math.round(immVal));
		int immHdrCol = immVal >= 95.0F ? 0xFF22D3EE : (immVal >= 45.0F ? 0xFFF59E0B : 0xFFEF4444);
		context.drawText(this.textRenderer, immHdr, bx + bw - 8 - this.textRenderer.getWidth(immHdr), by + 8, immHdrCol, false);

		// Моделька чоловічка зліва
		int silCenterX = bx + 32;
		int silTopY = by + 22;
		float silScale = 0.96F;
		BodyPart hoveredSil = BodySilhouetteRenderer.hitTest(mouseX, mouseY, silCenterX, silTopY, silScale);
		BodySilhouetteRenderer.draw(
			context,
			silCenterX,
			silTopY,
			silScale,
			hp,
			bleedLevel,
			this.minecu$selectedPart,
			hoveredSil,
			now,
			masked,
			legTypes,
			legSplinted,
			blockedMaxHp,
			visibleInfection
		);

		// Список усіх 6 частин тіла справа від модельки
		int listX = bx + 62;
		int listW = 84;
		int rowH = 14;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			BodyPart part = BodyPart.byIndex(i);
			int ry = by + 21 + i * (rowH + 1);
			boolean isSel = part == this.minecu$selectedPart;
			boolean isHover = mouseX >= listX && mouseX <= listX + listW && mouseY >= ry && mouseY <= ry + rowH;
			boolean bleeding = bleedLevel[i] > 0 && bleedTicks[i] > 0;
			float visInf = visibleInfection[i];
			int infStage = BodyPart.infectionStage(visInf);
			float blocked = blockedMaxHp[i];
			int lIdx = ClientBodyHealthState.legIndexForPart(part);
			int lType = lIdx >= 0 ? legTypes[lIdx] : BodyHealthState.TRAUMA_NONE;
			boolean lSplint = lIdx >= 0 && legSplinted[lIdx];

			int rowBorder;
			if (isSel) {
				rowBorder = 0xFFF59E0B;
			} else if (!masked && bleeding) {
				rowBorder = 0xFF991B1B;
			} else if (!masked && infStage >= 2) {
				rowBorder = 0xFF65A30D;
			} else if (!masked && lType == BodyHealthState.TRAUMA_FRACTURE) {
				rowBorder = lSplint ? 0xFF14B8A6 : 0xFFDC2626;
			} else if (!masked && lType == BodyHealthState.TRAUMA_DISPLACEMENT) {
				rowBorder = lSplint ? 0xFF14B8A6 : 0xFFD97706;
			} else {
				rowBorder = isHover ? 0xFF475569 : 0xFF1D242C;
			}
			context.fill(listX, ry, listX + listW, ry + rowH, rowBorder);
			context.fill(listX + 1, ry + 1, listX + listW - 1, ry + rowH - 1, 0xFF0D1116);

			String pLbl = (!masked && infStage >= 2) ? (part.shortNameUk + "!") : part.shortNameUk;
			context.drawText(this.textRenderer, pLbl, listX + 4, ry + 3, (!masked && infStage >= 2) ? 0xFFA3E635 : 0xFFD0D7DE, false);

			String val = masked ? "??" : String.format("%.0f", hp[i]);
			int valColor = masked ? 0xFF64748B : (bleeding ? 0xFFFCA5A5 : BodySilhouetteRenderer.colorForRatio(hp[i] / BodyPart.MAX_HP));
			context.drawText(this.textRenderer, val, listX + listW - this.textRenderer.getWidth(val) - 4, ry + 3, valColor, false);

			// Міні-бар знизу рядка + червона смуга втраченого max HP справа
			int barW = listW - 6;
			context.fill(listX + 3, ry + rowH - 3, listX + 3 + barW, ry + rowH - 2, 0xFF1A2026);
			if (masked) {
				context.fill(listX + 3, ry + rowH - 3, listX + 3 + barW, ry + rowH - 2, 0xFF334155);
			} else {
				int fillW = Math.round(barW * MathHelper.clamp(hp[i] / BodyPart.MAX_HP, 0.0F, 1.0F));
				if (fillW > 0) {
					context.fill(listX + 3, ry + rowH - 3, listX + 3 + fillW, ry + rowH - 2, BodySilhouetteRenderer.colorForRatio(hp[i] / BodyPart.MAX_HP));
				}
				if (blocked > 0.5F) {
					int blkW = Math.max(1, Math.round(barW * MathHelper.clamp(blocked / BodyPart.MAX_HP, 0.0F, 1.0F)));
					context.fill(listX + 3 + barW - blkW, ry + rowH - 3, listX + 3 + barW, ry + rowH - 2, 0xFF991B1B);
				}
			}
		}

		// Детальна картка вибраної частини внизу правої панелі
		int detX = bx + 6;
		int detY = by + 114;
		int detW = bw - 12;
		int detH = 56;
		context.fill(detX, detY, detX + detW, detY + detH, 0xFF222A33);
		context.fill(detX + 1, detY + 1, detX + detW - 1, detY + detH - 1, 0xFF0D1116);

		BodyPart sel = this.minecu$selectedPart;
		int sIdx = sel.ordinal();
		float selHp = hp[sIdx];
		float selBlocked = blockedMaxHp[sIdx];
		float selEffMax = Math.max(0.0F, BodyPart.MAX_HP - selBlocked);
		float selVisInf = visibleInfection[sIdx];
		int selInfStage = BodyPart.infectionStage(selVisInf);
		int selBleed = bleedLevel[sIdx];
		int selTicks = bleedTicks[sIdx];
		int selLegIdx = ClientBodyHealthState.legIndexForPart(sel);
		int selLegTrauma = selLegIdx >= 0 ? legTypes[selLegIdx] : BodyHealthState.TRAUMA_NONE;
		int selLegTicks = selLegIdx >= 0 ? ClientBodyHealthState.getLegTraumaTicks(selLegIdx) : 0;
		boolean selLegSplinted = selLegIdx >= 0 && legSplinted[selLegIdx];

		context.drawText(this.textRenderer, sel.displayNameUk, detX + 5, detY + 4, 0xFFE6EDF3, false);
		String hpStr = masked ? "??/100" : String.format("%.0f/%.0f", selHp, selEffMax);
		int hpStrCol = masked ? 0xFF64748B : (selBlocked >= 1.0F ? 0xFFFCA5A5 : 0xFFCBD5E1);
		context.drawText(this.textRenderer, hpStr, detX + detW - this.textRenderer.getWidth(hpStr) - 5, detY + 4, hpStrCol, false);

		if (masked) {
			context.drawText(this.textRenderer, "Оніміння: стан приховано", detX + 5, detY + 18, 0xFF94A3B8, false);
			context.drawText(this.textRenderer, "Знеболювальне маскує біль", detX + 5, detY + 32, 0xFF64748B, false);
		} else if (selLegTrauma != BodyHealthState.TRAUMA_NONE && selLegTicks > 0) {
			int sec = Math.max(1, selLegTicks / 20);
			String tTitle = (selLegTrauma == BodyHealthState.TRAUMA_FRACTURE ? "Перелом " : "Зміщення ")
				+ String.format("(%d:%02d)", sec / 60, sec % 60)
				+ (selLegSplinted ? " [Ш]" : "");
			int tCol = selLegSplinted ? 0xFF5EEAD4 : (selLegTrauma == BodyHealthState.TRAUMA_FRACTURE ? 0xFFEF4444 : 0xFFF59E0B);
			context.drawText(this.textRenderer, tTitle, detX + 5, detY + 16, tCol, false);

			if (selInfStage >= 2) {
				context.drawText(this.textRenderer, String.format("Зараза %d%% (Ст.%d)", Math.round(selVisInf), selInfStage), detX + 5, detY + 26, 0xFFA3E635, false);
			} else if (selBleed > 0 && selTicks > 0) {
				context.drawText(this.textRenderer, String.format("Кровотеча %d (%dс)", selBleed, Math.max(1, selTicks / 20)), detX + 5, detY + 26, 0xFFFCA5A5, false);
			} else if (selLegSplinted) {
				context.drawText(this.textRenderer, "Шина накладена — чекайте", detX + 5, detY + 26, 0xFF94A3B8, false);
			}

			if (selLegTrauma == BodyHealthState.TRAUMA_DISPLACEMENT) {
				int btnX = detX + 5;
				int btnY = detY + 37;
				int btnW = detW - 10;
				int btnH = 15;
				boolean btnHover = mouseX >= btnX && mouseX <= btnX + btnW && mouseY >= btnY && mouseY <= btnY + btnH;
				context.fill(btnX, btnY, btnX + btnW, btnY + btnH, btnHover ? 0xFF22C55E : 0xFFD97706);
				context.fill(btnX + 1, btnY + 1, btnX + btnW - 1, btnY + btnH - 1, btnHover ? 0xFF17261C : 0xFF181D24);
				String bLabel = "Вправити кістку";
				context.drawText(this.textRenderer, bLabel, btnX + (btnW - this.textRenderer.getWidth(bLabel)) / 2, btnY + 4, 0xFFFFFFFF, false);
			} else {
				context.drawText(this.textRenderer, selLegSplinted ? "Не стрибайте!" : "Потрібна шина (ПКМ у руці)", detX + 5, detY + 40, 0xFFFCA5A5, false);
			}
		} else if (selBleed > 0 && selTicks > 0) {
			float dps = BodyPart.bleedDamagePerSecond(selBleed);
			context.drawText(
				this.textRenderer,
				String.format("Кровотеча %d (-%.2f/с)", selBleed, dps),
				detX + 5,
				detY + 18,
				0xFFEF4444,
				false
			);
			if (selInfStage >= 2) {
				context.drawText(
					this.textRenderer,
					String.format("Зараза %d%% (Ст.%d) · %dс", Math.round(selVisInf), selInfStage, Math.max(1, selTicks / 20)),
					detX + 5,
					detY + 32,
					0xFFA3E635,
					false
				);
			} else {
				context.drawText(
					this.textRenderer,
					String.format("Ще %d с · потрібен бинт", Math.max(1, selTicks / 20)),
					detX + 5,
					detY + 32,
					0xFFFCA5A5,
					false
				);
			}
		} else if (selInfStage >= 2) {
			context.drawText(
				this.textRenderer,
				String.format("Зараза: %d%% (Стадія %d)", Math.round(selVisInf), selInfStage),
				detX + 5,
				detY + 18,
				selInfStage >= 3 ? 0xFFA3E635 : 0xFF84CC16,
				false
			);
			String infSub = selInfStage >= 3
				? "Ризик поширення! Антибіотики"
				: (selBlocked >= 1.0F ? String.format("Макс HP -%.0f · пий антибіотик", selBlocked) : "Шкодить імунітету й макс HP");
			context.drawText(this.textRenderer, infSub, detX + 5, detY + 32, 0xFFCBD5E1, false);
		} else if (selHp <= 0.0F) {
			context.drawText(this.textRenderer, "Критична травма (0 HP)", detX + 5, detY + 18, 0xFFEF4444, false);
			context.drawText(this.textRenderer, sel.vital ? "Небезпечно для життя!" : "Передає шкоду в торс", detX + 5, detY + 32, 0xFF9AA5B1, false);
		} else {
			float risk = BodyPart.traumaChanceForHp(selHp);
			if (selHp <= 30.0F) {
				context.drawText(this.textRenderer, "Стан: Критично", detX + 5, detY + 18, 0xFFEF4444, false);
			} else if (selHp <= 50.0F) {
				context.drawText(this.textRenderer, "Стан: Пошкоджено", detX + 5, detY + 18, 0xFFF59E0B, false);
			} else if (selHp < 85.0F) {
				context.drawText(this.textRenderer, "Стан: Задовільно", detX + 5, detY + 18, 0xFFEAB308, false);
			} else {
				context.drawText(this.textRenderer, "Стан: Стабільно", detX + 5, detY + 18, 0xFF22C55E, false);
			}
			if (selBlocked >= 1.0F) {
				context.drawText(this.textRenderer, String.format("Макс HP обмежено: %.0f/100", selEffMax), detX + 5, detY + 32, 0xFFFCA5A5, false);
			} else if (risk > 0.0F && sel != BodyPart.TORSO) {
				context.drawText(this.textRenderer, String.format("Ризик збоїв: %d%% / 5с", Math.round(risk * 100.0F)), detX + 5, detY + 32, 0xFFFCA5A5, false);
			} else {
				context.drawText(this.textRenderer, "Клік по фігурі — вибір", detX + 5, detY + 32, 0xFF7D8792, false);
			}
		}
	}

	@Inject(method = "mouseClicked", at = @At("HEAD"), cancellable = true)
	private void minecu$onBodyPanelClick(double mouseX, double mouseY, int button, CallbackInfoReturnable<Boolean> cir) {
		if (button != 0 || this.client == null || this.client.player == null) {
			return;
		}
		if (this.client.player.isCreative() || this.client.player.isSpectator()) {
			return;
		}

		int bx = this.x + this.backgroundWidth + 4;
		int by = this.y;
		int bw = 152;
		int bh = 176;
		if (mouseX < bx || mouseX > bx + bw || mouseY < by || mouseY > by + bh) {
			return;
		}

		boolean masked = this.client.player.hasStatusEffect(ModStatusEffects.NUMBNESS);
		int selLegIdx = ClientBodyHealthState.legIndexForPart(this.minecu$selectedPart);
		if (!masked && selLegIdx >= 0
			&& ClientBodyHealthState.getLegTraumaType(selLegIdx) == BodyHealthState.TRAUMA_DISPLACEMENT
			&& ClientBodyHealthState.getLegTraumaTicks(selLegIdx) > 0) {
			int detX = bx + 6;
			int detY = by + 114;
			int detW = bw - 12;
			int btnX = detX + 5;
			int btnY = detY + 37;
			int btnW = detW - 10;
			int btnH = 15;
			if (mouseX >= btnX && mouseX <= btnX + btnW && mouseY >= btnY && mouseY <= btnY + btnH) {
				this.client.setScreen(new BoneReductionScreen(selLegIdx, (InventoryScreen) (Object) this));
				cir.setReturnValue(true);
				return;
			}
		}

		BodyPart silHit = BodySilhouetteRenderer.hitTest(mouseX, mouseY, bx + 32, by + 22, 0.96F);
		if (silHit != null) {
			this.minecu$selectedPart = silHit;
			cir.setReturnValue(true);
			return;
		}

		int listX = bx + 62;
		int listW = 84;
		int rowH = 14;
		for (int i = 0; i < BodyPart.COUNT; i++) {
			int ry = by + 21 + i * (rowH + 1);
			if (mouseX >= listX && mouseX <= listX + listW && mouseY >= ry && mouseY <= ry + rowH) {
				BodyPart clicked = BodyPart.byIndex(i);
				if (clicked != null) {
					this.minecu$selectedPart = clicked;
				}
				cir.setReturnValue(true);
				return;
			}
		}

		cir.setReturnValue(true);
	}

	@Inject(method = "drawForeground", at = @At("HEAD"), cancellable = true)
	private void minecu$renderDarkInventoryTitle(DrawContext context, int mouseX, int mouseY, CallbackInfo ci) {
		if (this.client != null && this.client.player != null && !this.client.player.isCreative() && !this.client.player.isSpectator()) {
			ci.cancel();
			context.drawText(this.textRenderer, this.title, 98, 7, 0xFFE6EDF3, false);
		}
	}
}
`,
  });

  files.push({
    path: 'src/client/java/com/minecu/client/BackpackScreen.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.client;

import com.minecu.screen.BackpackScreenHandler;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.screen.slot.Slot;
import net.minecraft.text.Text;

public class BackpackScreen extends HandledScreen<BackpackScreenHandler> {
	public BackpackScreen(BackpackScreenHandler handler, PlayerInventory inventory, Text title) {
		super(handler, inventory, title);
		this.backgroundWidth = 176;
		this.backgroundHeight = handler.getGuiHeight();
		this.titleX = 10;
		this.titleY = 7;
	}

	@Override
	protected void drawBackground(DrawContext context, float delta, int mouseX, int mouseY) {
		int x = this.x;
		int y = this.y;
		int w = this.backgroundWidth;
		int h = this.backgroundHeight;

		// Індустріальний темний корпус вікна рюкзака
		context.fill(x, y, x + w, y + h, 0xFF0B0E12);
		context.fill(x + 1, y + 1, x + w - 1, y + h - 1, 0xFF2B343E);
		context.fill(x + 2, y + 2, x + w - 2, y + h - 2, 0xFF14181D);
		// Бурштинова лінія акценту зверху
		context.fill(x + 2, y + 2, x + w - 2, y + 4, 0xFFD97706);

		// Малюємо кожну комірку слота
		for (Slot slot : this.handler.slots) {
			int sx = x + slot.x - 1;
			int sy = y + slot.y - 1;
			boolean isLockedHolder = slot.inventory instanceof PlayerInventory
				&& slot.getIndex() == this.handler.getLockedPlayerSlot();

			int border = isLockedHolder ? 0xFFD97706 : 0xFF0A0D10;
			int bevel = isLockedHolder ? 0xFFE58E26 : 0xFF2A333D;
			context.fill(sx, sy, sx + 18, sy + 18, border);
			context.fill(sx + 1, sy + 1, sx + 18, sy + 18, bevel);
			context.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFF1B2128);
		}
	}

	@Override
	protected void drawForeground(DrawContext context, int mouseX, int mouseY) {
		context.drawText(this.textRenderer, this.title, this.titleX, this.titleY, 0xFFE6EDF3, false);
		context.drawText(
			this.textRenderer,
			Text.translatable("container.mine_cu.quick_slots"),
			35,
			this.handler.getHotbarLabelY(),
			0xFF8B949E,
			false
		);
	}

	@Override
	public void render(DrawContext context, int mouseX, int mouseY, float delta) {
		super.render(context, mouseX, mouseY, delta);
		this.drawMouseoverTooltip(context, mouseX, mouseY);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/GeotreeBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.ShapeContext;
import net.minecraft.block.enums.DoubleBlockHalf;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.item.ItemStack;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.state.StateManager;
import net.minecraft.state.property.BooleanProperty;
import net.minecraft.state.property.EnumProperty;
import net.minecraft.state.property.Properties;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.random.Random;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.WorldView;
import net.minecraft.world.event.GameEvent;

public class GeotreeBlock extends Block {
	public static final BooleanProperty FRUITS = BooleanProperty.of("fruits");
	public static final EnumProperty<DoubleBlockHalf> HALF = Properties.DOUBLE_BLOCK_HALF;

	protected static final VoxelShape LOWER_SHAPE = Block.createCuboidShape(2.5, 0.0, 2.5, 13.5, 16.0, 13.5);
	protected static final VoxelShape UPPER_SHAPE = Block.createCuboidShape(1.0, 0.0, 1.0, 15.0, 16.0, 15.0);

	public GeotreeBlock(Settings settings) {
		super(settings);
		this.setDefaultState(
			this.stateManager.getDefaultState()
				.with(FRUITS, true)
				.with(HALF, DoubleBlockHalf.LOWER)
		);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return state.get(HALF) == DoubleBlockHalf.LOWER ? LOWER_SHAPE : UPPER_SHAPE;
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		BlockPos pos = ctx.getBlockPos();
		World world = ctx.getWorld();
		if (pos.getY() < world.getTopY() - 1 && world.getBlockState(pos.up()).canReplace(ctx)) {
			return this.getDefaultState();
		}
		return null;
	}

	@Override
	public void onPlaced(World world, BlockPos pos, BlockState state, LivingEntity placer, ItemStack itemStack) {
		world.setBlockState(pos.up(), state.with(HALF, DoubleBlockHalf.UPPER), Block.NOTIFY_ALL);
	}

	@Override
	protected boolean canPlaceAt(BlockState state, WorldView world, BlockPos pos) {
		if (state.get(HALF) != DoubleBlockHalf.UPPER) {
			return super.canPlaceAt(state, world, pos);
		}
		BlockState below = world.getBlockState(pos.down());
		return below.isOf(this) && below.get(HALF) == DoubleBlockHalf.LOWER;
	}

	@Override
	protected BlockState getStateForNeighborUpdate(
		BlockState state,
		Direction direction,
		BlockState neighborState,
		WorldAccess world,
		BlockPos pos,
		BlockPos neighborPos
	) {
		DoubleBlockHalf half = state.get(HALF);
		if (direction.getAxis() == Direction.Axis.Y && (half == DoubleBlockHalf.LOWER) == (direction == Direction.UP)) {
			if (!neighborState.isOf(this) || neighborState.get(HALF) == half) {
				return Blocks.AIR.getDefaultState();
			}
			return state.with(FRUITS, neighborState.get(FRUITS));
		}
		return super.getStateForNeighborUpdate(state, direction, neighborState, world, pos, neighborPos);
	}

	@Override
	public BlockState onBreak(World world, BlockPos pos, BlockState state, PlayerEntity player) {
		if (!world.isClient && state.get(HALF) == DoubleBlockHalf.UPPER) {
			BlockPos lowerPos = pos.down();
			BlockState lowerState = world.getBlockState(lowerPos);
			if (lowerState.isOf(this) && lowerState.get(HALF) == DoubleBlockHalf.LOWER) {
				if (player.isCreative()) {
					world.setBlockState(lowerPos, Blocks.AIR.getDefaultState(), Block.NOTIFY_ALL | Block.SKIP_DROPS);
				} else {
					world.breakBlock(lowerPos, true, player);
				}
			}
		}
		return super.onBreak(world, pos, state, player);
	}

	@Override
	protected boolean hasRandomTicks(BlockState state) {
		return state.get(HALF) == DoubleBlockHalf.LOWER && !state.get(FRUITS);
	}

	@Override
	protected void randomTick(BlockState state, ServerWorld world, BlockPos pos, Random random) {
		if (state.get(HALF) == DoubleBlockHalf.LOWER && !state.get(FRUITS) && random.nextInt(8) == 0) {
			BlockState updatedLower = state.with(FRUITS, true);
			world.setBlockState(pos, updatedLower, Block.NOTIFY_LISTENERS);
			BlockPos upperPos = pos.up();
			BlockState upper = world.getBlockState(upperPos);
			if (upper.isOf(this) && upper.get(HALF) == DoubleBlockHalf.UPPER) {
				world.setBlockState(upperPos, upper.with(FRUITS, true), Block.NOTIFY_LISTENERS);
			}
			world.emitGameEvent(GameEvent.BLOCK_CHANGE, pos, GameEvent.Emitter.of(updatedLower));
		}
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FRUITS, HALF);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/CorrodedGrateBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.BlockSetType;
import net.minecraft.block.TrapdoorBlock;

public class CorrodedGrateBlock extends TrapdoorBlock {
	public CorrodedGrateBlock(Settings settings) {
		super(BlockSetType.COPPER, settings);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/VentDuctBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.BlockSetType;
import net.minecraft.block.TrapdoorBlock;

public class VentDuctBlock extends TrapdoorBlock {
	public VentDuctBlock(Settings settings) {
		super(BlockSetType.IRON, settings);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/PaleLichenBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class PaleLichenBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.5, 0.0, 1.5, 14.5, 11.5, 14.5);

	public PaleLichenBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/ScavengeCrateBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.minecu.world.LayerZeroLabBuilder;
import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.state.StateManager;
import net.minecraft.util.ActionResult;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;

public class ScavengeCrateBlock extends HorizontalFacingBlock {
	public static final MapCodec<ScavengeCrateBlock> CODEC = createCodec(ScavengeCrateBlock::new);
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.0, 0.0, 1.0, 15.0, 15.0, 15.0);

	public ScavengeCrateBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected ActionResult onUse(BlockState state, World world, BlockPos pos, PlayerEntity player, BlockHitResult hit) {
		if (!player.isCreative() && world.getRegistryKey().equals(LayerZeroLabBuilder.LAYER_ZERO_KEY)) {
			return ActionResult.FAIL;
		}
		if (!world.isClient) {
			world.playSound(null, pos, SoundEvents.BLOCK_CHEST_OPEN, SoundCategory.BLOCKS, 0.7F, 0.85F);
			world.breakBlock(pos, true, player);
		}
		return ActionResult.SUCCESS;
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabConsoleBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.state.StateManager;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabConsoleBlock extends HorizontalFacingBlock {
	public static final MapCodec<LabConsoleBlock> CODEC = createCodec(LabConsoleBlock::new);
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.5, 0.0, 1.5, 14.5, 16.0, 14.5);

	public LabConsoleBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabCeilingLampBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabCeilingLampBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.0, 12.0, 3.0, 15.0, 16.0, 13.0);

	public LabCeilingLampBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabPipeBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.PillarBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabPipeBlock extends PillarBlock {
	public static final MapCodec<LabPipeBlock> CODEC = createCodec(LabPipeBlock::new);
	protected static final VoxelShape Y_SHAPE = Block.createCuboidShape(4.0, 0.0, 4.0, 12.0, 16.0, 12.0);
	protected static final VoxelShape X_SHAPE = Block.createCuboidShape(0.0, 4.0, 4.0, 16.0, 12.0, 12.0);
	protected static final VoxelShape Z_SHAPE = Block.createCuboidShape(4.0, 4.0, 0.0, 12.0, 12.0, 16.0);

	public LabPipeBlock(Settings settings) {
		super(settings);
	}

	@Override
	public MapCodec<LabPipeBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		Direction.Axis axis = state.get(AXIS);
		if (axis == Direction.Axis.X) return X_SHAPE;
		if (axis == Direction.Axis.Z) return Z_SHAPE;
		return Y_SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/RustyMetalBeamBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.PillarBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class RustyMetalBeamBlock extends PillarBlock {
	public static final MapCodec<RustyMetalBeamBlock> CODEC = createCodec(RustyMetalBeamBlock::new);
	protected static final VoxelShape Y_SHAPE = Block.createCuboidShape(3.0, 0.0, 3.0, 13.0, 16.0, 13.0);
	protected static final VoxelShape X_SHAPE = Block.createCuboidShape(0.0, 3.0, 3.0, 16.0, 13.0, 13.0);
	protected static final VoxelShape Z_SHAPE = Block.createCuboidShape(3.0, 3.0, 0.0, 13.0, 13.0, 16.0);

	public RustyMetalBeamBlock(Settings settings) {
		super(settings);
	}

	@Override
	public MapCodec<RustyMetalBeamBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		Direction.Axis axis = state.get(AXIS);
		if (axis == Direction.Axis.X) return X_SHAPE;
		if (axis == Direction.Axis.Z) return Z_SHAPE;
		return Y_SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabEmergencyLightBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.state.StateManager;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabEmergencyLightBlock extends HorizontalFacingBlock {
	public static final MapCodec<LabEmergencyLightBlock> CODEC = createCodec(LabEmergencyLightBlock::new);
	protected static final VoxelShape NORTH_SHAPE = Block.createCuboidShape(4.5, 3.5, 10.2, 11.5, 12.5, 16.0);
	protected static final VoxelShape SOUTH_SHAPE = Block.createCuboidShape(4.5, 3.5, 0.0, 11.5, 12.5, 5.8);
	protected static final VoxelShape EAST_SHAPE = Block.createCuboidShape(0.0, 3.5, 4.5, 5.8, 12.5, 11.5);
	protected static final VoxelShape WEST_SHAPE = Block.createCuboidShape(10.2, 3.5, 4.5, 16.0, 12.5, 11.5);

	public LabEmergencyLightBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return switch (state.get(FACING)) {
			case SOUTH -> SOUTH_SHAPE;
			case EAST -> EAST_SHAPE;
			case WEST -> WEST_SHAPE;
			default -> NORTH_SHAPE;
		};
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		Direction side = ctx.getSide();
		if (side.getAxis().isHorizontal()) {
			return this.getDefaultState().with(FACING, side);
		}
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/ContainmentBarricadeBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.state.StateManager;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class ContainmentBarricadeBlock extends HorizontalFacingBlock {
	public static final MapCodec<ContainmentBarricadeBlock> CODEC = createCodec(ContainmentBarricadeBlock::new);
	protected static final VoxelShape NS_SHAPE = Block.createCuboidShape(0.0, 0.0, 6.0, 16.0, 16.0, 10.0);
	protected static final VoxelShape EW_SHAPE = Block.createCuboidShape(6.0, 0.0, 0.0, 10.0, 16.0, 16.0);

	public ContainmentBarricadeBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return state.get(FACING).getAxis() == Direction.Axis.X ? EW_SHAPE : NS_SHAPE;
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/CaveSporeBulbBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class CaveSporeBulbBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(4.0, 0.0, 4.0, 12.0, 14.0, 12.0);

	public CaveSporeBulbBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/RustyBarrelBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class RustyBarrelBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.5, 0.0, 1.5, 14.5, 16.0, 14.5);

	public RustyBarrelBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabServerRackBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.state.StateManager;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabServerRackBlock extends HorizontalFacingBlock {
	public static final MapCodec<LabServerRackBlock> CODEC = createCodec(LabServerRackBlock::new);
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.0, 0.0, 1.0, 15.0, 16.0, 15.0);

	public LabServerRackBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabBioTubeBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabBioTubeBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(2.0, 0.0, 2.0, 14.0, 16.0, 14.0);

	public LabBioTubeBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabWallMonitorBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.mojang.serialization.MapCodec;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.state.StateManager;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class LabWallMonitorBlock extends HorizontalFacingBlock {
	public static final MapCodec<LabWallMonitorBlock> CODEC = createCodec(LabWallMonitorBlock::new);
	protected static final VoxelShape NORTH_SHAPE = Block.createCuboidShape(1.0, 3.5, 12.0, 15.0, 12.5, 16.0);
	protected static final VoxelShape SOUTH_SHAPE = Block.createCuboidShape(1.0, 3.5, 0.0, 15.0, 12.5, 4.0);
	protected static final VoxelShape EAST_SHAPE = Block.createCuboidShape(0.0, 3.5, 1.0, 4.0, 12.5, 15.0);
	protected static final VoxelShape WEST_SHAPE = Block.createCuboidShape(12.0, 3.5, 1.0, 16.0, 12.5, 15.0);

	public LabWallMonitorBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(FACING, Direction.NORTH));
	}

	@Override
	protected MapCodec<? extends HorizontalFacingBlock> getCodec() {
		return CODEC;
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return switch (state.get(FACING)) {
			case SOUTH -> SOUTH_SHAPE;
			case EAST -> EAST_SHAPE;
			case WEST -> WEST_SHAPE;
			default -> NORTH_SHAPE;
		};
	}

	@Override
	public BlockState getPlacementState(ItemPlacementContext ctx) {
		Direction side = ctx.getSide();
		if (side.getAxis().isHorizontal()) {
			return this.getDefaultState().with(FACING, side);
		}
		return this.getDefaultState().with(FACING, ctx.getHorizontalPlayerFacing().getOpposite());
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(FACING);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/LabSteelTableBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.util.shape.VoxelShapes;
import net.minecraft.world.BlockView;

public class LabSteelTableBlock extends Block {
	protected static final VoxelShape SHAPE = VoxelShapes.union(
		Block.createCuboidShape(0.0, 12.5, 0.0, 16.0, 16.0, 16.0),
		Block.createCuboidShape(1.0, 0.0, 1.0, 3.0, 12.5, 3.0),
		Block.createCuboidShape(13.0, 0.0, 1.0, 15.0, 12.5, 3.0),
		Block.createCuboidShape(1.0, 0.0, 13.0, 3.0, 12.5, 15.0),
		Block.createCuboidShape(13.0, 0.0, 13.0, 15.0, 12.5, 15.0)
	);

	public LabSteelTableBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/MineralCrystalClusterBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class MineralCrystalClusterBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(3.0, 0.0, 3.0, 13.0, 13.0, 13.0);

	public MineralCrystalClusterBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/HangingCablesBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class HangingCablesBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(2.0, 2.0, 2.0, 14.0, 16.0, 14.0);

	public HangingCablesBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/RubblePileBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;

public class RubblePileBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.0, 0.0, 1.0, 15.0, 7.6, 15.0);

	public RubblePileBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/GlowPlantBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.ShapeContext;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.WorldView;

public class GlowPlantBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(1.5, 0.0, 4.0, 14.5, 15.0, 12.0);

	public GlowPlantBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	protected boolean canPlaceAt(BlockState state, WorldView world, BlockPos pos) {
		BlockPos below = pos.down();
		return world.getBlockState(below).isSideSolidFullSquare(world, below, Direction.UP);
	}

	@Override
	protected BlockState getStateForNeighborUpdate(
		BlockState state,
		Direction direction,
		BlockState neighborState,
		WorldAccess world,
		BlockPos pos,
		BlockPos neighborPos
	) {
		if (direction == Direction.DOWN && !state.canPlaceAt(world, pos)) {
			return Blocks.AIR.getDefaultState();
		}
		return super.getStateForNeighborUpdate(state, direction, neighborState, world, pos, neighborPos);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/BearTrapBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.minecu.health.BodyHealthManager;
import com.minecu.network.OpenBearTrapScreenPayload;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.Entity;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.state.StateManager;
import net.minecraft.state.property.BooleanProperty;
import net.minecraft.state.property.Properties;
import net.minecraft.util.ActionResult;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.util.shape.VoxelShapes;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;

public class BearTrapBlock extends Block {
	public static final BooleanProperty OPEN = Properties.OPEN;
	protected static final VoxelShape OPEN_SHAPE = Block.createCuboidShape(2.0, 0.0, 2.0, 14.0, 3.5, 14.0);
	protected static final VoxelShape CLOSED_SHAPE = Block.createCuboidShape(2.5, 0.0, 2.5, 13.5, 8.5, 13.5);

	public BearTrapBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(OPEN, true));
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return state.get(OPEN) ? OPEN_SHAPE : CLOSED_SHAPE;
	}

	@Override
	protected VoxelShape getCollisionShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return VoxelShapes.empty();
	}

	@Override
	protected float calcBlockBreakingDelta(BlockState state, PlayerEntity player, BlockView world, BlockPos pos) {
		if (!state.get(OPEN) && !player.isCreative()) {
			return 0.0F;
		}
		return super.calcBlockBreakingDelta(state, player, world, pos);
	}

	@Override
	protected void onEntityCollision(BlockState state, World world, BlockPos pos, Entity entity) {
		triggerTrap(state, world, pos, entity);
	}

	@Override
	public void onSteppedOn(World world, BlockPos pos, BlockState state, Entity entity) {
		triggerTrap(state, world, pos, entity);
		super.onSteppedOn(world, pos, state, entity);
	}

	private void triggerTrap(BlockState state, World world, BlockPos pos, Entity entity) {
		if (world.isClient || !state.get(OPEN)) {
			return;
		}
		if (entity instanceof PlayerEntity p && (p.isSpectator() || p.isCreative())) {
			return;
		}
		boolean isSupportedTarget = entity instanceof LivingEntity || entity instanceof ItemEntity;
		if (!isSupportedTarget) {
			return;
		}

		// Зачиняємо капкан одразу (одна реакція на все — гравець, моб або предмет)
		world.setBlockState(pos, state.with(OPEN, false), Block.NOTIFY_ALL);
		if (world instanceof ServerWorld sw) {
			sw.playSound(null, pos, SoundEvents.BLOCK_ANVIL_LAND, SoundCategory.BLOCKS, 0.85F, 1.35F);
			sw.spawnParticles(ParticleTypes.CRIT, pos.getX() + 0.5, pos.getY() + 0.25, pos.getZ() + 0.5, 10, 0.2, 0.15, 0.2, 0.08);
		}

		if (entity instanceof ServerPlayerEntity serverPlayer) {
			BodyHealthManager.applyBearTrapHit(serverPlayer, pos);
		} else if (entity instanceof LivingEntity living && world instanceof ServerWorld sw) {
			living.damage(sw.getDamageSources().generic(), 12.0F);
			living.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOWNESS, 140, 4, false, true, true));
			living.setVelocity(0.0, living.getVelocity().y, 0.0);
			living.velocityModified = true;
		} else if (entity instanceof ItemEntity item) {
			item.addVelocity(0.0, 0.18, 0.0);
			item.velocityModified = true;
		}
	}

	@Override
	protected ActionResult onUse(BlockState state, World world, BlockPos pos, PlayerEntity player, BlockHitResult hit) {
		if (!state.get(OPEN)) {
			if (!world.isClient && player instanceof ServerPlayerEntity serverPlayer) {
				ServerPlayNetworking.send(serverPlayer, new OpenBearTrapScreenPayload(pos));
			}
			return ActionResult.SUCCESS;
		}
		return super.onUse(state, world, pos, player, hit);
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(OPEN);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/JumpPadBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class JumpPadBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(0.5, 0.0, 0.5, 15.5, 6.4, 15.5);
	private static final Map<UUID, Long> LAST_LAUNCH_TICK = new ConcurrentHashMap<>();

	public JumpPadBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	public void onLandedUpon(World world, BlockState state, BlockPos pos, Entity entity, float fallDistance) {
		entity.handleFallDamage(fallDistance, 0.0F, world.getDamageSources().fall());
	}

	@Override
	protected void onEntityCollision(BlockState state, World world, BlockPos pos, Entity entity) {
		launchIfReady(world, pos, entity);
	}

	@Override
	public void onSteppedOn(World world, BlockPos pos, BlockState state, Entity entity) {
		launchIfReady(world, pos, entity);
		super.onSteppedOn(world, pos, state, entity);
	}

	private void launchIfReady(World world, BlockPos pos, Entity entity) {
		if (world.isClient || !(entity instanceof LivingEntity) || entity.isSpectator()) {
			return;
		}
		long now = world.getTime();
		UUID uuid = entity.getUuid();
		Long prev = LAST_LAUNCH_TICK.get(uuid);
		if (prev != null && now - prev < 6L) {
			return;
		}
		LAST_LAUNCH_TICK.put(uuid, now);

		// Підкидає на висоту 5–10 блоків (vy ≈ 0.92..1.35 у фізиці Minecraft)
		double vy = 0.92 + world.random.nextDouble() * 0.43;
		Vec3d cur = entity.getVelocity();
		entity.fallDistance = 0.0F;
		entity.setVelocity(cur.x, vy, cur.z);
		entity.velocityModified = true;

		if (world instanceof ServerWorld sw) {
			sw.playSound(null, pos, SoundEvents.BLOCK_PISTON_EXTEND, SoundCategory.BLOCKS, 0.9F, 1.25F);
			sw.spawnParticles(ParticleTypes.CLOUD, pos.getX() + 0.5, pos.getY() + 0.35, pos.getZ() + 0.5, 12, 0.25, 0.08, 0.25, 0.06);
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/CavernStalagmiteBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.Entity;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.WorldView;

public class CavernStalagmiteBlock extends Block {
	protected static final VoxelShape SHAPE = Block.createCuboidShape(3.0, 0.0, 3.0, 13.0, 15.8, 13.0);

	public CavernStalagmiteBlock(Settings settings) {
		super(settings);
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	protected boolean canPlaceAt(BlockState state, WorldView world, BlockPos pos) {
		BlockPos below = pos.down();
		return world.getBlockState(below).isSideSolidFullSquare(world, below, Direction.UP);
	}

	@Override
	protected BlockState getStateForNeighborUpdate(
		BlockState state,
		Direction direction,
		BlockState neighborState,
		WorldAccess world,
		BlockPos pos,
		BlockPos neighborPos
	) {
		if (direction == Direction.DOWN && !state.canPlaceAt(world, pos)) {
			return Blocks.AIR.getDefaultState();
		}
		return super.getStateForNeighborUpdate(state, direction, neighborState, world, pos, neighborPos);
	}

	@Override
	public void onLandedUpon(World world, BlockState state, BlockPos pos, Entity entity, float fallDistance) {
		entity.handleFallDamage(fallDistance + 2.0F, 1.8F, world.getDamageSources().stalagmite());
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/block/RustGrateTrapBlock.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.block;

import com.minecu.health.BodyHealthManager;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ShapeContext;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.state.StateManager;
import net.minecraft.state.property.BooleanProperty;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.random.Random;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;

public class RustGrateTrapBlock extends Block {
	public static final BooleanProperty CRACKED = BooleanProperty.of("cracked");
	protected static final VoxelShape SHAPE = Block.createCuboidShape(0.0, 12.0, 0.0, 16.0, 16.0, 16.0);

	public RustGrateTrapBlock(Settings settings) {
		super(settings);
		this.setDefaultState(this.stateManager.getDefaultState().with(CRACKED, false));
	}

	@Override
	protected VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
		return SHAPE;
	}

	@Override
	public void onSteppedOn(World world, BlockPos pos, BlockState state, Entity entity) {
		if (!world.isClient && !state.get(CRACKED) && entity instanceof LivingEntity) {
			if (entity instanceof PlayerEntity p && (p.isCreative() || p.isSpectator())) {
				return;
			}
			world.setBlockState(pos, state.with(CRACKED, true), Block.NOTIFY_ALL);
			world.playSound(null, pos, SoundEvents.BLOCK_COPPER_GRATE_STEP, SoundCategory.BLOCKS, 1.0F, 0.6F);
			world.scheduleBlockTick(pos, this, 7);
			if (entity instanceof ServerPlayerEntity sp) {
				BodyHealthManager.triggerRustGrateScrape(sp);
			}
		}
		super.onSteppedOn(world, pos, state, entity);
	}

	@Override
	protected void scheduledTick(BlockState state, ServerWorld world, BlockPos pos, Random random) {
		world.breakBlock(pos, true);
	}

	@Override
	protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
		builder.add(CRACKED);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/GeofruitItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.survival.ThirstManager;
import net.minecraft.entity.LivingEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.world.World;

public class GeofruitItem extends Item {
	public GeofruitItem(Settings settings) {
		super(settings);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		ItemStack result = super.finishUsing(stack, world, user);
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			ThirstManager.addThirst(player, 6.0F);
		}
		return result;
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/CrudeBandageItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import com.minecu.network.OpenBandageScreenPayload;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.world.World;

import java.util.List;

public class CrudeBandageItem extends Item {
	private final boolean leather;
	private final float wrapMultiplier;
	private final float costMultiplier;

	public CrudeBandageItem(Settings settings) {
		this(settings, false, 1.0F, 1.0F);
	}

	public CrudeBandageItem(Settings settings, boolean leather, float wrapMultiplier, float costMultiplier) {
		super(settings);
		this.leather = leather;
		this.wrapMultiplier = wrapMultiplier;
		this.costMultiplier = costMultiplier;
	}

	public boolean isLeather() {
		return this.leather;
	}

	public float getWrapMultiplier() {
		return this.wrapMultiplier;
	}

	public float getCostMultiplier() {
		return this.costMultiplier;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (!world.isClient && user instanceof ServerPlayerEntity serverPlayer) {
			BodyHealthManager.sync(serverPlayer);
			ServerPlayNetworking.send(serverPlayer, new OpenBandageScreenPayload(hand == Hand.MAIN_HAND ? 0 : 1));
		}
		return TypedActionResult.success(stack, world.isClient());
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int rem = Math.max(0, stack.getMaxDamage() - stack.getDamage());
		tooltip.add(Text.translatable("tooltip.mine_cu.bandage.durability", rem, stack.getMaxDamage()).formatted(Formatting.GRAY));
		if (this.leather) {
			tooltip.add(Text.translatable("tooltip.mine_cu.bandage.leather_note").formatted(Formatting.RED));
		}
		tooltip.add(Text.translatable("tooltip.mine_cu.bandage.hint").formatted(Formatting.GOLD));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/PainkillerItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class PainkillerItem extends Item {
	public PainkillerItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 20;
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.EAT;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			BodyHealthManager.applyPainkillers(player);
			if (!player.isCreative()) {
				EquipmentSlot slot = user.getActiveHand() == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND;
				stack.damage(1, player, slot);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int rem = Math.max(0, stack.getMaxDamage() - stack.getDamage());
		tooltip.add(Text.translatable("tooltip.mine_cu.painkillers.uses", rem, stack.getMaxDamage()).formatted(Formatting.GRAY));
		tooltip.add(Text.translatable("tooltip.mine_cu.painkillers.effect").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.painkillers.side_effect").formatted(Formatting.DARK_GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/FlashlightItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.NbtComponent;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.math.MathHelper;
import net.minecraft.world.World;

import java.util.List;

public class FlashlightItem extends Item {
	public static final int MAX_CHARGE = 420; // 7 хвилин активного світла (1 одиниця / сек)
	private static final String ON_KEY = "minecu_on";

	public FlashlightItem(Settings settings) {
		super(settings);
	}

	public static int getCharge(ItemStack stack) {
		if (stack.isEmpty() || !(stack.getItem() instanceof FlashlightItem)) {
			return 0;
		}
		return Math.max(0, MAX_CHARGE - stack.getDamage());
	}

	public static boolean isTurnedOn(ItemStack stack) {
		if (stack.isEmpty() || !(stack.getItem() instanceof FlashlightItem)) {
			return false;
		}
		NbtComponent nbt = stack.get(DataComponentTypes.CUSTOM_DATA);
		return nbt != null && nbt.copyNbt().getBoolean(ON_KEY);
	}

	public static boolean isLitAndPowered(ItemStack stack) {
		return isTurnedOn(stack) && getCharge(stack) > 0;
	}

	public static void setTurnedOn(ItemStack stack, boolean on) {
		if (stack.isEmpty()) {
			return;
		}
		NbtComponent.set(DataComponentTypes.CUSTOM_DATA, stack, tag -> tag.putBoolean(ON_KEY, on));
	}

	public static int addCharge(ItemStack stack, int amount) {
		if (stack.isEmpty() || !(stack.getItem() instanceof FlashlightItem) || amount <= 0) {
			return 0;
		}
		int before = getCharge(stack);
		int after = Math.min(MAX_CHARGE, before + amount);
		stack.setDamage(MathHelper.clamp(MAX_CHARGE - after, 0, MAX_CHARGE));
		return after - before;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			int charge = getCharge(stack);
			if (charge <= 0) {
				setTurnedOn(stack, false);
				world.playSound(null, player.getBlockPos(), SoundEvents.BLOCK_LEVER_CLICK, SoundCategory.PLAYERS, 0.55F, 0.65F);
				player.sendMessage(Text.literal("§c[Ліхтарик] §fРозряджений! Потрібна батарейка."), true);
				return TypedActionResult.success(stack, false);
			}

			boolean nextState = !isTurnedOn(stack);
			setTurnedOn(stack, nextState);
			world.playSound(
				null,
				player.getBlockPos(),
				SoundEvents.BLOCK_LEVER_CLICK,
				SoundCategory.PLAYERS,
				0.6F,
				nextState ? 1.35F : 0.95F
			);
			int pct = Math.max(1, Math.round((charge * 100.0F) / MAX_CHARGE));
			player.sendMessage(
				Text.literal(nextState
					? ("§e[Ліхтарик] §aУВІМКНЕНО §7(" + pct + "%)")
					: ("§7[Ліхтарик] ВИМКНЕНО (" + pct + "%)")),
				true
			);
		}
		return TypedActionResult.success(stack, world.isClient());
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int charge = getCharge(stack);
		int pct = Math.round((charge * 100.0F) / MAX_CHARGE);
		boolean on = isLitAndPowered(stack);
		if (charge <= 0) {
			tooltip.add(Text.translatable("tooltip.mine_cu.flashlight.empty").formatted(Formatting.RED));
		} else {
			tooltip.add(
				Text.translatable(
					on ? "tooltip.mine_cu.flashlight.status_on" : "tooltip.mine_cu.flashlight.status_off"
				).formatted(on ? Formatting.YELLOW : Formatting.GRAY)
			);
		}
		tooltip.add(Text.translatable("tooltip.mine_cu.flashlight.charge", charge, MAX_CHARGE, pct).formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.flashlight.hint").formatted(Formatting.DARK_GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/BatteryItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.world.World;

import java.util.List;

public class BatteryItem extends Item {
	public static final int RECHARGE_AMOUNT = 400; // +400 од. заряду ліхтарика

	public BatteryItem(Settings settings) {
		super(settings);
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack batteryStack = user.getStackInHand(hand);
		if (world.isClient) {
			return TypedActionResult.success(batteryStack, true);
		}
		if (!(user instanceof ServerPlayerEntity player)) {
			return TypedActionResult.pass(batteryStack);
		}

		ItemStack targetFlashlight = findMostDischargedFlashlight(player);
		if (targetFlashlight.isEmpty()) {
			player.sendMessage(Text.literal("§7[Батарейка] Немає розрядженого ліхтарика в інвентарі."), true);
			return TypedActionResult.fail(batteryStack);
		}

		FlashlightItem.addCharge(targetFlashlight, RECHARGE_AMOUNT);
		if (!player.isCreative()) {
			batteryStack.decrement(1);
		}
		player.getInventory().markDirty();
		player.currentScreenHandler.sendContentUpdates();
		player.playerScreenHandler.syncState();

		world.playSound(null, player.getBlockPos(), SoundEvents.ENTITY_EXPERIENCE_ORB_PICKUP, SoundCategory.PLAYERS, 0.55F, 1.4F);
		world.playSound(null, player.getBlockPos(), SoundEvents.BLOCK_LEVER_CLICK, SoundCategory.PLAYERS, 0.55F, 1.6F);

		int charge = FlashlightItem.getCharge(targetFlashlight);
		int pct = Math.round((charge * 100.0F) / FlashlightItem.MAX_CHARGE);
		player.sendMessage(Text.literal("§a[Батарейка] §fЛіхтарик заряджено до §e" + pct + "%§f."), true);
		return TypedActionResult.success(batteryStack, false);
	}

	private static ItemStack findMostDischargedFlashlight(ServerPlayerEntity player) {
		ItemStack best = ItemStack.EMPTY;
		int lowestCharge = FlashlightItem.MAX_CHARGE;

		PlayerInventory inv = player.getInventory();
		for (ItemStack s : inv.offHand) {
			if (s.getItem() instanceof FlashlightItem) {
				int c = FlashlightItem.getCharge(s);
				if (c < lowestCharge) {
					lowestCharge = c;
					best = s;
				}
			}
		}
		for (ItemStack s : inv.main) {
			if (s.getItem() instanceof FlashlightItem) {
				int c = FlashlightItem.getCharge(s);
				if (c < lowestCharge) {
					lowestCharge = c;
					best = s;
				}
			}
		}
		return best;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		tooltip.add(Text.translatable("tooltip.mine_cu.battery.effect").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.battery.hint").formatted(Formatting.GOLD));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/RationBarItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import com.minecu.survival.ThirstManager;
import net.minecraft.entity.LivingEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.world.World;

import java.util.List;

public class RationBarItem extends Item {
	public RationBarItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 20;
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		ItemStack result = super.finishUsing(stack, world, user);
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			ThirstManager.addThirst(player, 1.5F);
			BodyHealthManager.applyRationHeal(player, 4.0F);
		}
		return result;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		tooltip.add(Text.translatable("tooltip.mine_cu.ration_bar.effect").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.ration_bar.bonus").formatted(Formatting.GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/AntisepticItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class AntisepticItem extends Item {
	public AntisepticItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 25;
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.DRINK;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			if (BodyHealthManager.applyAntiseptic(player) && !player.isCreative()) {
				EquipmentSlot slot = user.getActiveHand() == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND;
				stack.damage(1, player, slot);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int rem = Math.max(0, stack.getMaxDamage() - stack.getDamage());
		tooltip.add(Text.translatable("tooltip.mine_cu.antiseptic.uses", rem, stack.getMaxDamage()).formatted(Formatting.GRAY));
		tooltip.add(Text.translatable("tooltip.mine_cu.antiseptic.effect").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.antiseptic.bleed").formatted(Formatting.GOLD));
		tooltip.add(Text.translatable("tooltip.mine_cu.antiseptic.sterile").formatted(Formatting.GREEN));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/AntibioticsItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class AntibioticsItem extends Item {
	public AntibioticsItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 24;
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.EAT;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			if (BodyHealthManager.applyAntibiotics(player) && !player.isCreative()) {
				EquipmentSlot slot = user.getActiveHand() == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND;
				stack.damage(1, player, slot);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int rem = Math.max(0, stack.getMaxDamage() - stack.getDamage());
		tooltip.add(Text.translatable("tooltip.mine_cu.antibiotics.uses", rem, stack.getMaxDamage()).formatted(Formatting.GRAY));
		tooltip.add(Text.translatable("tooltip.mine_cu.antibiotics.effect").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.antibiotics.immunity").formatted(Formatting.GREEN));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/ImmunityPillsItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class ImmunityPillsItem extends Item {
	public ImmunityPillsItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 20;
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.EAT;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			if (BodyHealthManager.applyImmunityPills(player) && !player.isCreative()) {
				EquipmentSlot slot = user.getActiveHand() == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND;
				stack.damage(1, player, slot);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		int rem = Math.max(0, stack.getMaxDamage() - stack.getDamage());
		tooltip.add(Text.translatable("tooltip.mine_cu.immunity_pills.uses", rem, stack.getMaxDamage()).formatted(Formatting.GRAY));
		tooltip.add(Text.translatable("tooltip.mine_cu.immunity_pills.effect").formatted(Formatting.GREEN));
		tooltip.add(Text.translatable("tooltip.mine_cu.immunity_pills.boost").formatted(Formatting.AQUA));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/VitaminComplexItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class VitaminComplexItem extends Item {
	public VitaminComplexItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 24;
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.DRINK;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			if (BodyHealthManager.applyVitaminComplex(player) && !player.isCreative()) {
				stack.decrement(1);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		tooltip.add(Text.translatable("tooltip.mine_cu.vitamin_complex.effect").formatted(Formatting.GREEN));
		tooltip.add(Text.translatable("tooltip.mine_cu.vitamin_complex.recovery").formatted(Formatting.GOLD));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/AdrenalineShotItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsage;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.UseAction;
import net.minecraft.world.World;

import java.util.List;

public class AdrenalineShotItem extends Item {
	public AdrenalineShotItem(Settings settings) {
		super(settings);
	}

	@Override
	public int getMaxUseTime(ItemStack stack, LivingEntity user) {
		return 10; // 0.5 секунди
	}

	@Override
	public UseAction getUseAction(ItemStack stack) {
		return UseAction.BOW;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (user.getItemCooldownManager().isCoolingDown(this)) {
			return TypedActionResult.fail(stack);
		}
		return ItemUsage.consumeHeldItem(world, user, hand);
	}

	@Override
	public ItemStack finishUsing(ItemStack stack, World world, LivingEntity user) {
		if (!world.isClient && user instanceof ServerPlayerEntity player) {
			BodyHealthManager.applyAdrenaline(player);
			player.getItemCooldownManager().set(this, 100);
			if (!player.isCreative()) {
				stack.decrement(1);
			}
		}
		return stack;
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		tooltip.add(Text.translatable("tooltip.mine_cu.adrenaline_shot.effect").formatted(Formatting.GOLD));
		tooltip.add(Text.translatable("tooltip.mine_cu.adrenaline_shot.side_effect").formatted(Formatting.DARK_GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/ModToolMaterials.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.registry.ModItems;
import net.minecraft.block.Block;
import net.minecraft.item.ToolMaterial;
import net.minecraft.recipe.Ingredient;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.registry.tag.TagKey;

import java.util.function.Supplier;

public enum ModToolMaterials implements ToolMaterial {
	SLATE_SHARD(BlockTags.INCORRECT_FOR_WOODEN_TOOL, 28, 2.5F, 1.0F, 5, () -> Ingredient.EMPTY),
	MAKESHIFT_KNIFE(BlockTags.INCORRECT_FOR_STONE_TOOL, 165, 5.0F, 1.5F, 10, () -> Ingredient.ofItems(ModItems.SLATE_SHARD));

	private final TagKey<Block> inverseTag;
	private final int durability;
	private final float miningSpeed;
	private final float attackDamage;
	private final int enchantability;
	private final Supplier<Ingredient> repairIngredient;

	ModToolMaterials(
		TagKey<Block> inverseTag,
		int durability,
		float miningSpeed,
		float attackDamage,
		int enchantability,
		Supplier<Ingredient> repairIngredient
	) {
		this.inverseTag = inverseTag;
		this.durability = durability;
		this.miningSpeed = miningSpeed;
		this.attackDamage = attackDamage;
		this.enchantability = enchantability;
		this.repairIngredient = repairIngredient;
	}

	@Override
	public int getDurability() {
		return this.durability;
	}

	@Override
	public float getMiningSpeedMultiplier() {
		return this.miningSpeed;
	}

	@Override
	public float getAttackDamage() {
		return this.attackDamage;
	}

	@Override
	public TagKey<Block> getInverseTag() {
		return this.inverseTag;
	}

	@Override
	public int getEnchantability() {
		return this.enchantability;
	}

	@Override
	public Ingredient getRepairIngredient() {
		return this.repairIngredient.get();
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/Mp3PlayerItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.audio.Mp3PlayerManager;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.world.World;

import java.util.List;

public class Mp3PlayerItem extends Item {
	public Mp3PlayerItem(Settings settings) {
		super(settings);
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (!world.isClient && user instanceof ServerPlayerEntity serverPlayer) {
			Mp3PlayerManager.openMenu(serverPlayer);
		}
		return TypedActionResult.success(stack, world.isClient);
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		tooltip.add(Text.translatable("tooltip.mine_cu.mp3.infinite").formatted(Formatting.AQUA));
		tooltip.add(Text.translatable("tooltip.mine_cu.mp3.hint").formatted(Formatting.DARK_GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/SplintItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.health.BodyHealthManager;
import com.minecu.health.BodyHealthState;
import com.minecu.network.OpenSplintScreenPayload;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.world.World;

import java.util.List;

public class SplintItem extends Item {
	private final boolean medical;

	public SplintItem(Settings settings, boolean medical) {
		super(settings.maxCount(1));
		this.medical = medical;
	}

	public boolean isMedical() {
		return this.medical;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (!world.isClient && user instanceof ServerPlayerEntity serverPlayer) {
			MinecraftServer server = serverPlayer.getServer();
			if (server != null) {
				BodyHealthState.PlayerBodyData data = BodyHealthState.get(server).getOrCreate(serverPlayer.getUuid());
				boolean anyEligible = false;
				for (int i = 0; i < 2; i++) {
					if (data.legTraumaType[i] != BodyHealthState.TRAUMA_NONE && data.legTraumaTicks[i] > 0 && !data.legSplinted[i]) {
						anyEligible = true;
						break;
					}
				}
				if (!anyEligible) {
					boolean hasSplintedOnly = false;
					for (int i = 0; i < 2; i++) {
						if (data.legTraumaType[i] != BodyHealthState.TRAUMA_NONE && data.legTraumaTicks[i] > 0 && data.legSplinted[i]) {
							hasSplintedOnly = true;
						}
					}
					serverPlayer.sendMessage(
						Text.literal(hasSplintedOnly
							? "§e[Mine:CU] На поточну травму шину вже накладено."
							: "§7[Mine:CU] Активних травм ніг для шинування немає."),
						true
					);
					return TypedActionResult.fail(stack);
				}
				BodyHealthManager.sync(serverPlayer);
				ServerPlayNetworking.send(serverPlayer, new OpenSplintScreenPayload(hand == Hand.MAIN_HAND ? 0 : 1, this.medical));
			}
		}
		return TypedActionResult.success(stack, world.isClient());
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		if (this.medical) {
			tooltip.add(Text.translatable("tooltip.mine_cu.medical_splint.effect").formatted(Formatting.AQUA));
			tooltip.add(Text.translatable("tooltip.mine_cu.medical_splint.instant").formatted(Formatting.GREEN));
		} else {
			tooltip.add(Text.translatable("tooltip.mine_cu.improvised_splint.effect").formatted(Formatting.GOLD));
			tooltip.add(Text.translatable("tooltip.mine_cu.improvised_splint.instant").formatted(Formatting.YELLOW));
		}
		tooltip.add(Text.translatable("tooltip.mine_cu.splint.hint").formatted(Formatting.GRAY));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/network/BackpackOpenData.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.network;

import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;

public record BackpackOpenData(int slotCount, int lockedPlayerSlot) {
	public static final PacketCodec<RegistryByteBuf, BackpackOpenData> CODEC = PacketCodec.tuple(
		PacketCodecs.VAR_INT,
		BackpackOpenData::slotCount,
		PacketCodecs.VAR_INT,
		BackpackOpenData::lockedPlayerSlot,
		BackpackOpenData::new
	);
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/screen/BackpackInventory.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.screen;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.ContainerComponent;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.inventory.Inventories;
import net.minecraft.inventory.Inventory;
import net.minecraft.item.ItemStack;
import net.minecraft.util.collection.DefaultedList;

public class BackpackInventory implements Inventory {
	private final ItemStack backpackStack;
	private final DefaultedList<ItemStack> stacks;

	public BackpackInventory(ItemStack backpackStack, int size) {
		this.backpackStack = backpackStack;
		this.stacks = DefaultedList.ofSize(size, ItemStack.EMPTY);
		if (!backpackStack.isEmpty()) {
			ContainerComponent container = backpackStack.getOrDefault(DataComponentTypes.CONTAINER, ContainerComponent.DEFAULT);
			container.copyTo(this.stacks);
		}
	}

	@Override
	public int size() {
		return this.stacks.size();
	}

	@Override
	public boolean isEmpty() {
		for (ItemStack stack : this.stacks) {
			if (!stack.isEmpty()) {
				return false;
			}
		}
		return true;
	}

	@Override
	public ItemStack getStack(int slot) {
		return this.stacks.get(slot);
	}

	@Override
	public ItemStack removeStack(int slot, int amount) {
		ItemStack result = Inventories.splitStack(this.stacks, slot, amount);
		if (!result.isEmpty()) {
			this.markDirty();
		}
		return result;
	}

	@Override
	public ItemStack removeStack(int slot) {
		ItemStack result = Inventories.removeStack(this.stacks, slot);
		if (!result.isEmpty()) {
			this.markDirty();
		}
		return result;
	}

	@Override
	public void setStack(int slot, ItemStack stack) {
		this.stacks.set(slot, stack);
		stack.capCount(this.getMaxCount(stack));
		this.markDirty();
	}

	@Override
	public void markDirty() {
		if (!this.backpackStack.isEmpty()) {
			this.backpackStack.set(DataComponentTypes.CONTAINER, ContainerComponent.fromStacks(this.stacks));
		}
	}

	@Override
	public boolean canPlayerUse(PlayerEntity player) {
		return true;
	}

	@Override
	public void clear() {
		this.stacks.clear();
		this.markDirty();
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/screen/BackpackScreenHandler.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.screen;

import com.minecu.item.BackpackItem;
import com.minecu.network.BackpackOpenData;
import com.minecu.registry.ModScreenHandlers;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.inventory.Inventory;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.screen.slot.Slot;
import net.minecraft.screen.slot.SlotActionType;

public class BackpackScreenHandler extends ScreenHandler {
	private final Inventory backpackInventory;
	private final ItemStack backpackStack;
	private final int backpackSlotCount;
	private final int lockedPlayerSlot;

	// Клієнтський конструктор (отримує розмір і індекс відкритого рюкзака через ExtendedScreenHandlerType)
	public BackpackScreenHandler(int syncId, PlayerInventory playerInventory, BackpackOpenData data) {
		this(syncId, playerInventory, new SimpleInventory(data.slotCount()), ItemStack.EMPTY, data.slotCount(), data.lockedPlayerSlot());
	}

	// Серверний конструктор
	public BackpackScreenHandler(
		int syncId,
		PlayerInventory playerInventory,
		ItemStack backpackStack,
		int slotCount,
		int lockedPlayerSlot
	) {
		this(syncId, playerInventory, new BackpackInventory(backpackStack, slotCount), backpackStack, slotCount, lockedPlayerSlot);
	}

	private BackpackScreenHandler(
		int syncId,
		PlayerInventory playerInventory,
		Inventory backpackInventory,
		ItemStack backpackStack,
		int slotCount,
		int lockedPlayerSlot
	) {
		super(ModScreenHandlers.BACKPACK, syncId);
		this.backpackInventory = backpackInventory;
		this.backpackStack = backpackStack;
		this.backpackSlotCount = slotCount;
		this.lockedPlayerSlot = lockedPlayerSlot;

		checkSize(backpackInventory, slotCount);
		backpackInventory.onOpen(playerInventory.player);

		// Слоти самого рюкзака (4, 11 або 20 слотів)
		if (slotCount == 4) {
			for (int c = 0; c < 4; c++) {
				this.addSlot(new BackpackSlot(backpackInventory, c, 53 + c * 18, 24));
			}
		} else if (slotCount == 11) {
			for (int c = 0; c < 6; c++) {
				this.addSlot(new BackpackSlot(backpackInventory, c, 35 + c * 18, 22));
			}
			for (int c = 0; c < 5; c++) {
				this.addSlot(new BackpackSlot(backpackInventory, 6 + c, 44 + c * 18, 40));
			}
		} else {
			for (int r = 0; r < 4; r++) {
				for (int c = 0; c < 5; c++) {
					this.addSlot(new BackpackSlot(backpackInventory, r * 5 + c, 44 + c * 18, 22 + r * 18));
				}
			}
		}

		// Тільки 6 швидких слотів гравця знизу по центру
		int hotbarY = getHotbarSlotY();
		for (int i = 0; i < 6; i++) {
			final int invIndex = i;
			if (invIndex == this.lockedPlayerSlot) {
				this.addSlot(new Slot(playerInventory, invIndex, 35 + i * 18, hotbarY) {
					@Override
					public boolean canTakeItems(PlayerEntity playerEntity) {
						return false;
					}

					@Override
					public boolean canInsert(ItemStack stack) {
						return false;
					}
				});
			} else {
				this.addSlot(new Slot(playerInventory, invIndex, 35 + i * 18, hotbarY));
			}
		}
	}

	public int getLockedPlayerSlot() {
		return this.lockedPlayerSlot;
	}

	public int getHotbarSlotY() {
		if (this.backpackSlotCount == 4) return 54;
		if (this.backpackSlotCount == 11) return 70;
		return 106;
	}

	public int getHotbarLabelY() {
		return getHotbarSlotY() - 10;
	}

	public int getGuiHeight() {
		return getHotbarSlotY() + 26;
	}

	@Override
	public void onSlotClick(int slotIndex, int button, SlotActionType actionType, PlayerEntity player) {
		if (actionType == SlotActionType.SWAP && (button == this.lockedPlayerSlot || (button == 40 && this.lockedPlayerSlot == 40))) {
			return;
		}
		if (slotIndex >= 0 && slotIndex < this.slots.size()) {
			Slot clicked = this.slots.get(slotIndex);
			if (clicked.inventory == player.getInventory() && clicked.getIndex() == this.lockedPlayerSlot) {
				return;
			}
		}
		super.onSlotClick(slotIndex, button, actionType, player);
	}

	@Override
	public ItemStack quickMove(PlayerEntity player, int slotIndex) {
		Slot slot = this.slots.get(slotIndex);
		if (!slot.hasStack()) {
			return ItemStack.EMPTY;
		}

		ItemStack sourceStack = slot.getStack();
		ItemStack original = sourceStack.copy();

		if (slotIndex < this.backpackSlotCount) {
			if (!this.insertItem(sourceStack, this.backpackSlotCount, this.slots.size(), true)) {
				return ItemStack.EMPTY;
			}
		} else {
			// Забороняємо класти рюкзаки всередину рюкзаків через Shift+Click
			if (sourceStack.getItem() instanceof BackpackItem) {
				return ItemStack.EMPTY;
			}
			if (!this.insertItem(sourceStack, 0, this.backpackSlotCount, false)) {
				return ItemStack.EMPTY;
			}
		}

		if (sourceStack.isEmpty()) {
			slot.setStack(ItemStack.EMPTY);
		} else {
			slot.markDirty();
		}

		if (sourceStack.getCount() == original.getCount()) {
			return ItemStack.EMPTY;
		}

		slot.onTakeItem(player, sourceStack);
		return original;
	}

	@Override
	public boolean canUse(PlayerEntity player) {
		if (this.backpackStack.isEmpty()) {
			return true; // клієнт
		}
		ItemStack held = this.lockedPlayerSlot == 40
			? player.getOffHandStack()
			: player.getInventory().getStack(this.lockedPlayerSlot);
		return held == this.backpackStack;
	}

	@Override
	public void onClosed(PlayerEntity player) {
		this.backpackInventory.markDirty();
		this.backpackInventory.onClose(player);
		super.onClosed(player);
	}

	private static class BackpackSlot extends Slot {
		public BackpackSlot(Inventory inventory, int index, int x, int y) {
			super(inventory, index, x, y);
		}

		@Override
		public boolean canInsert(ItemStack stack) {
			// Не дозволяємо вкладати рюкзаки або пакети один в одного
			return !(stack.getItem() instanceof BackpackItem);
		}
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModScreenHandlers.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import com.minecu.network.BackpackOpenData;
import com.minecu.screen.BackpackScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.screen.ScreenHandlerType;
import net.minecraft.util.Identifier;

public class ModScreenHandlers {
	public static final ScreenHandlerType<BackpackScreenHandler> BACKPACK = Registry.register(
		Registries.SCREEN_HANDLER,
		Identifier.of(MineCuMod.MOD_ID, "backpack"),
		new ExtendedScreenHandlerType<>(BackpackScreenHandler::new, BackpackOpenData.CODEC)
	);

	public static void register() {
		MineCuMod.LOGGER.debug("Registered screen handlers for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/item/BackpackItem.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.item;

import com.minecu.network.BackpackOpenData;
import com.minecu.screen.BackpackScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.ContainerComponent;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.world.World;

import java.util.List;

public class BackpackItem extends Item {
	private final int slotCount;

	public BackpackItem(int slotCount, Settings settings) {
		super(settings.maxCount(1));
		this.slotCount = slotCount;
	}

	public int getSlotCount() {
		return this.slotCount;
	}

	@Override
	public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
		ItemStack stack = user.getStackInHand(hand);
		if (!world.isClient && user instanceof ServerPlayerEntity serverPlayer) {
			int lockedSlot = hand == Hand.MAIN_HAND
				? serverPlayer.getInventory().selectedSlot
				: PlayerInventory.OFF_HAND_SLOT;

			world.playSound(
				null,
				serverPlayer.getBlockPos(),
				SoundEvents.ITEM_ARMOR_EQUIP_LEATHER.value(),
				SoundCategory.PLAYERS,
				0.7F,
				1.1F
			);

			serverPlayer.openHandledScreen(new ExtendedScreenHandlerFactory<BackpackOpenData>() {
				@Override
				public BackpackOpenData getScreenOpeningData(ServerPlayerEntity player) {
					return new BackpackOpenData(BackpackItem.this.slotCount, lockedSlot);
				}

				@Override
				public Text getDisplayName() {
					return stack.getName();
				}

				@Override
				public ScreenHandler createMenu(int syncId, PlayerInventory playerInventory, PlayerEntity player) {
					return new BackpackScreenHandler(syncId, playerInventory, stack, BackpackItem.this.slotCount, lockedSlot);
				}
			});
		}
		return TypedActionResult.success(stack, world.isClient());
	}

	@Override
	public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
		ContainerComponent container = stack.getOrDefault(DataComponentTypes.CONTAINER, ContainerComponent.DEFAULT);
		int used = 0;
		for (ItemStack item : container.iterateNonEmpty()) {
			if (!item.isEmpty()) {
				used++;
			}
		}
		tooltip.add(Text.translatable("tooltip.mine_cu.backpack.capacity", used, this.slotCount).formatted(Formatting.GRAY));
		tooltip.add(Text.translatable("tooltip.mine_cu.backpack.hint").formatted(Formatting.DARK_AQUA));
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModBlocks.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import com.minecu.block.BearTrapBlock;
import com.minecu.block.CaveSporeBulbBlock;
import com.minecu.block.CavernStalagmiteBlock;
import com.minecu.block.ContainmentBarricadeBlock;
import com.minecu.block.CorrodedGrateBlock;
import com.minecu.block.GeotreeBlock;
import com.minecu.block.GlowPlantBlock;
import com.minecu.block.HangingCablesBlock;
import com.minecu.block.JumpPadBlock;
import com.minecu.block.LabBioTubeBlock;
import com.minecu.block.LabCeilingLampBlock;
import com.minecu.block.LabConsoleBlock;
import com.minecu.block.LabEmergencyLightBlock;
import com.minecu.block.LabPipeBlock;
import com.minecu.block.LabServerRackBlock;
import com.minecu.block.LabSteelTableBlock;
import com.minecu.block.LabWallMonitorBlock;
import com.minecu.block.MineralCrystalClusterBlock;
import com.minecu.block.PaleLichenBlock;
import com.minecu.block.RubblePileBlock;
import com.minecu.block.RustGrateTrapBlock;
import com.minecu.block.RustyBarrelBlock;
import com.minecu.block.RustyMetalBeamBlock;
import com.minecu.block.ScavengeCrateBlock;
import com.minecu.block.VentDuctBlock;
import net.minecraft.block.AbstractBlock;
import net.minecraft.block.Block;
import net.minecraft.block.MapColor;
import net.minecraft.block.PillarBlock;
import net.minecraft.block.TransparentBlock;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.sound.BlockSoundGroup;
import net.minecraft.util.Identifier;

public class ModBlocks {
	public static final Block CAVERN_SLATE = registerBlock(
		"cavern_slate",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(1.6F, 6.0F)
			.sounds(BlockSoundGroup.DEEPSLATE))
	);

	public static final Block OVERGROWN_SLATE = registerBlock(
		"overgrown_slate",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(1.6F, 6.0F)
			.sounds(BlockSoundGroup.DEEPSLATE))
	);

	public static final Block BUNKER_CONCRETE = registerBlock(
		"bunker_concrete",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.STONE_GRAY)
			.strength(2.8F, 8.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.STONE))
	);

	public static final Block CORRODED_GRATE = registerBlock(
		"corroded_grate",
		new CorrodedGrateBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(3.0F, 6.0F)
			.requiresTool()
			.nonOpaque()
			.allowsSpawning((state, world, pos, type) -> false)
			.sounds(BlockSoundGroup.COPPER_GRATE))
	);

	public static final Block GEOTREE = registerBlock(
		"geotree",
		new GeotreeBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.EMERALD_GREEN)
			.strength(2.65F)
			.nonOpaque()
			.ticksRandomly()
			.luminance(state -> 3)
			.sounds(BlockSoundGroup.WOOD))
	);

	public static final Block PALE_LICHEN_CLUSTER = registerBlock(
		"pale_lichen_cluster",
		new PaleLichenBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.CYAN)
			.strength(0.3F)
			.nonOpaque()
			.luminance(state -> 5)
			.sounds(BlockSoundGroup.FUNGUS))
	);

	public static final Block SCAVENGE_CRATE = registerBlock(
		"scavenge_crate",
		new ScavengeCrateBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.BROWN)
			.strength(1.5F, 4.0F)
			.nonOpaque()
			.sounds(BlockSoundGroup.WOOD))
	);

	// Laboratory & Layer 0 Tutorial Blocks
	public static final Block LAB_TILE = registerBlock(
		"lab_tile",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.OFF_WHITE)
			.strength(1.8F, 5.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.STONE))
	);

	public static final Block LAB_HAZARD_TRIM = registerBlock(
		"lab_hazard_trim",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.5F, 6.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_GLASS = registerBlock(
		"lab_glass",
		new TransparentBlock(createLabGlassSettings(0.6F))
	);

	public static final Block CRACKED_LAB_GLASS = registerBlock(
		"cracked_lab_glass",
		new TransparentBlock(createLabGlassSettings(0.4F))
	);

	public static final Block LAB_CONSOLE = registerBlock(
		"lab_console",
		new LabConsoleBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.0F, 5.0F)
			.requiresTool()
			.nonOpaque()
			.luminance(state -> 4)
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_CEILING_LAMP = registerBlock(
		"lab_ceiling_lamp",
		new LabCeilingLampBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.WHITE)
			.strength(1.0F, 3.0F)
			.nonOpaque()
			.luminance(state -> 13)
			.sounds(BlockSoundGroup.GLASS))
	);

	public static final Block VENT_DUCT = registerBlock(
		"vent_duct",
		new VentDuctBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.5F, 6.0F)
			.requiresTool()
			.nonOpaque()
			.allowsSpawning((state, world, pos, type) -> false)
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_WALL_PANEL = registerBlock(
		"lab_wall_panel",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.OFF_WHITE)
			.strength(2.2F, 6.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_DARK_FLOOR = registerBlock(
		"lab_dark_floor",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(2.4F, 6.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_PIPE = registerBlock(
		"lab_pipe",
		new LabPipeBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.0F, 5.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_EMERGENCY_LIGHT = registerBlock(
		"lab_emergency_light",
		new LabEmergencyLightBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.RED)
			.strength(1.2F, 3.0F)
			.nonOpaque()
			.luminance(state -> 9)
			.sounds(BlockSoundGroup.LANTERN))
	);

	public static final Block CONTAINMENT_BARRICADE = registerBlock(
		"containment_barricade",
		new ContainmentBarricadeBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.8F, 7.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block CRACKED_CAVERN_SLATE = registerBlock(
		"cracked_cavern_slate",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(1.8F, 5.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.DEEPSLATE))
	);

	public static final Block MOSSY_BUNKER_CONCRETE = registerBlock(
		"mossy_bunker_concrete",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.STONE_GRAY)
			.strength(2.6F, 7.5F)
			.requiresTool()
			.sounds(BlockSoundGroup.STONE))
	);

	public static final Block RUSTY_METAL_BEAM = registerBlock(
		"rusty_metal_beam",
		new RustyMetalBeamBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.TERRACOTTA_BROWN)
			.strength(3.2F, 8.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.COPPER_GRATE))
	);

	public static final Block CAVE_SPORE_BULB = registerBlock(
		"cave_spore_bulb",
		new CaveSporeBulbBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.TEAL)
			.strength(0.4F)
			.nonOpaque()
			.luminance(state -> 8)
			.sounds(BlockSoundGroup.SHROOMLIGHT))
	);

	public static final Block RUSTY_BARREL = registerBlock(
		"rusty_barrel",
		new RustyBarrelBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.TERRACOTTA_BROWN)
			.strength(2.5F, 5.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	// Нові декоративні блоки (Лабораторія 0 + Шар 1)
	public static final Block LAB_SERVER_RACK = registerBlock(
		"lab_server_rack",
		new LabServerRackBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.6F, 6.0F)
			.requiresTool()
			.nonOpaque()
			.luminance(state -> 3)
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_BIO_TUBE = registerBlock(
		"lab_bio_tube",
		new LabBioTubeBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.CYAN)
			.strength(1.8F, 4.0F)
			.nonOpaque()
			.luminance(state -> 6)
			.allowsSpawning((state, world, pos, type) -> false)
			.sounds(BlockSoundGroup.GLASS))
	);

	public static final Block LAB_WALL_MONITOR = registerBlock(
		"lab_wall_monitor",
		new LabWallMonitorBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(1.5F, 4.0F)
			.requiresTool()
			.nonOpaque()
			.luminance(state -> 4)
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block LAB_STEEL_TABLE = registerBlock(
		"lab_steel_table",
		new LabSteelTableBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.4F, 6.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block MINERAL_CRYSTAL_CLUSTER = registerBlock(
		"mineral_crystal_cluster",
		new MineralCrystalClusterBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.LAPIS_BLUE)
			.strength(1.6F, 4.0F)
			.requiresTool()
			.nonOpaque()
			.luminance(state -> 6)
			.sounds(BlockSoundGroup.AMETHYST_CLUSTER))
	);

	public static final Block OVERGROWN_BUNKER_PANEL = registerBlock(
		"overgrown_bunker_panel",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.8F, 7.5F)
			.requiresTool()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block HANGING_CABLES = registerBlock(
		"hanging_cables",
		new HangingCablesBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.GRAY)
			.strength(0.6F)
			.noCollision()
			.nonOpaque()
			.sounds(BlockSoundGroup.COPPER_GRATE))
	);

	public static final Block RUBBLE_PILE = registerBlock(
		"rubble_pile",
		new RubblePileBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(1.4F, 4.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.DEEPSLATE))
	);

	public static final Block GLOW_PLANT = registerBlock(
		"glow_plant",
		new GlowPlantBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.PALE_YELLOW)
			.noCollision()
			.breakInstantly()
			.nonOpaque()
			.luminance(state -> 10)
			.sounds(BlockSoundGroup.GRASS))
	);

	// Пастки та нові блоки Шару 1 для генерації печер
	public static final Block BEAR_TRAP = registerBlock(
		"bear_trap",
		new BearTrapBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.5F, 5.0F)
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block JUMP_PAD = registerBlock(
		"jump_pad",
		new JumpPadBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.IRON_GRAY)
			.strength(2.4F, 6.0F)
			.requiresTool()
			.nonOpaque()
			.sounds(BlockSoundGroup.METAL))
	);

	public static final Block CAVERN_STALAGMITE = registerBlock(
		"cavern_stalagmite",
		new CavernStalagmiteBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(1.5F, 4.0F)
			.nonOpaque()
			.sounds(BlockSoundGroup.DEEPSLATE))
	);

	public static final Block RUST_GRATE_TRAP = registerBlock(
		"rust_grate_trap",
		new RustGrateTrapBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.TERRACOTTA_BROWN)
			.strength(1.4F, 3.0F)
			.nonOpaque()
			.sounds(BlockSoundGroup.COPPER_GRATE))
	);

	public static final Block MOSSY_SLATE_BRICKS = registerBlock(
		"mossy_slate_bricks",
		new Block(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(2.2F, 6.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.DEEPSLATE_BRICKS))
	);

	public static final Block CRACKED_SLATE_PILLAR = registerBlock(
		"cracked_slate_pillar",
		new PillarBlock(AbstractBlock.Settings.create()
			.mapColor(MapColor.DEEPSLATE_GRAY)
			.strength(2.0F, 6.0F)
			.requiresTool()
			.sounds(BlockSoundGroup.DEEPSLATE_BRICKS))
	);

	private static AbstractBlock.Settings createLabGlassSettings(float strength) {
		return AbstractBlock.Settings.create()
			.mapColor(MapColor.LIGHT_BLUE_GRAY)
			.strength(strength)
			.sounds(BlockSoundGroup.GLASS)
			.nonOpaque()
			.allowsSpawning((state, world, pos, type) -> false)
			.solidBlock((state, world, pos) -> false)
			.suffocates((state, world, pos) -> false)
			.blockVision((state, world, pos) -> false);
	}

	private static Block registerBlock(String name, Block block) {
		Identifier id = Identifier.of(MineCuMod.MOD_ID, name);
		Registry.register(Registries.ITEM, id, new BlockItem(block, new Item.Settings()));
		return Registry.register(Registries.BLOCK, id, block);
	}

	public static void register() {
		MineCuMod.LOGGER.debug("Registered Layer 0 & Layer 1 blocks for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModItems.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import com.minecu.item.AdrenalineShotItem;
import com.minecu.item.AntibioticsItem;
import com.minecu.item.AntisepticItem;
import com.minecu.item.BackpackItem;
import com.minecu.item.BatteryItem;
import com.minecu.item.CrudeBandageItem;
import com.minecu.item.FlashlightItem;
import com.minecu.item.GeofruitItem;
import com.minecu.item.ImmunityPillsItem;
import com.minecu.item.ModToolMaterials;
import com.minecu.item.Mp3PlayerItem;
import com.minecu.item.PainkillerItem;
import com.minecu.item.RationBarItem;
import com.minecu.item.SplintItem;
import com.minecu.item.VitaminComplexItem;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.item.Item;
import net.minecraft.item.SwordItem;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModItems {
	public static final Item GEOFRUIT = registerItem(
		"geofruit",
		new GeofruitItem(
			new Item.Settings().maxCount(1).food(
				new FoodComponent.Builder()
					.nutrition(2)
					.saturationModifier(0.25F)
					.alwaysEdible()
					.build()
			)
		)
	);

	public static final Item CLOTH = registerItem(
		"cloth",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item CRUDE_BANDAGE = registerItem(
		"crude_bandage",
		new CrudeBandageItem(new Item.Settings().maxDamage(100), false, 1.0F, 1.0F)
	);

	public static final Item LEATHER_BANDAGE = registerItem(
		"leather_bandage",
		new CrudeBandageItem(new Item.Settings().maxDamage(50), true, 1.40F, 1.25F)
	);

	public static final Item PAINKILLERS = registerItem(
		"painkillers",
		new PainkillerItem(new Item.Settings().maxDamage(3))
	);

	public static final Item IMPROVISED_SPLINT = registerItem(
		"improvised_splint",
		new SplintItem(new Item.Settings(), false)
	);

	public static final Item MEDICAL_SPLINT = registerItem(
		"medical_splint",
		new SplintItem(new Item.Settings(), true)
	);

	public static final Item RUSTY_SCRAP = registerItem(
		"rusty_scrap",
		new Item(new Item.Settings().maxCount(1))
	);

	public static final Item PLASTIC_BAG = registerItem(
		"plastic_bag",
		new BackpackItem(4, new Item.Settings().maxCount(1))
	);

	public static final Item SMALL_BACKPACK = registerItem(
		"small_backpack",
		new BackpackItem(11, new Item.Settings().maxCount(1))
	);

	public static final Item LARGE_BACKPACK = registerItem(
		"large_backpack",
		new BackpackItem(20, new Item.Settings().maxCount(1))
	);

	public static final Item FLASHLIGHT = registerItem(
		"flashlight",
		new FlashlightItem(new Item.Settings().maxDamage(FlashlightItem.MAX_CHARGE))
	);

	public static final Item BATTERY = registerItem(
		"battery",
		new BatteryItem(new Item.Settings().maxCount(16))
	);

	public static final Item RATION_BAR = registerItem(
		"ration_bar",
		new RationBarItem(
			new Item.Settings().maxCount(8).food(
				new FoodComponent.Builder()
					.nutrition(7)
					.saturationModifier(0.6F)
					.alwaysEdible()
					.build()
			)
		)
	);

	public static final Item ANTISEPTIC = registerItem(
		"antiseptic",
		new AntisepticItem(new Item.Settings().maxDamage(2))
	);

	public static final Item ANTIBIOTICS = registerItem(
		"antibiotics",
		new AntibioticsItem(new Item.Settings().maxDamage(3))
	);

	public static final Item IMMUNITY_PILLS = registerItem(
		"immunity_pills",
		new ImmunityPillsItem(new Item.Settings().maxDamage(4))
	);

	public static final Item VITAMIN_COMPLEX = registerItem(
		"vitamin_complex",
		new VitaminComplexItem(new Item.Settings().maxCount(4))
	);

	public static final Item ADRENALINE_SHOT = registerItem(
		"adrenaline_shot",
		new AdrenalineShotItem(new Item.Settings().maxCount(2))
	);

	// 10 декоративних предметів (Лабораторія 0 і Шар 1)
	public static final Item KEYCARD = registerItem(
		"keycard",
		new Item(new Item.Settings().maxCount(16))
	);

	public static final Item RESEARCH_DOSSIER = registerItem(
		"research_dossier",
		new Item(new Item.Settings().maxCount(16))
	);

	public static final Item SAMPLE_VIAL = registerItem(
		"sample_vial",
		new Item(new Item.Settings().maxCount(16))
	);

	public static final Item BROKEN_DOSIMETER = registerItem(
		"broken_dosimeter",
		new Item(new Item.Settings().maxCount(16))
	);

	public static final Item AUDIO_CASSETTE = registerItem(
		"audio_cassette",
		new Mp3PlayerItem(new Item.Settings().maxCount(1))
	);

	public static final Item FUSE_CARTRIDGE = registerItem(
		"fuse_cartridge",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item COPPER_COIL = registerItem(
		"copper_coil",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item SPORE_SAMPLE = registerItem(
		"spore_sample",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item SLATE_SHARD = registerItem(
		"slate_shard",
		new SwordItem(
			ModToolMaterials.SLATE_SHARD,
			new Item.Settings()
				.maxCount(1)
				.attributeModifiers(SwordItem.createAttributeModifiers(ModToolMaterials.SLATE_SHARD, 1, -2.0F))
		)
	);

	public static final Item MAKESHIFT_KNIFE = registerItem(
		"makeshift_knife",
		new SwordItem(
			ModToolMaterials.MAKESHIFT_KNIFE,
			new Item.Settings()
				.maxCount(1)
				.attributeModifiers(SwordItem.createAttributeModifiers(ModToolMaterials.MAKESHIFT_KNIFE, 3, -1.8F))
		)
	);

	public static final Item EMPTY_RATION_TIN = registerItem(
		"empty_ration_tin",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item GLOW_PLANT_FRUIT = registerItem(
		"glow_plant_fruit",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item SCRAP_METAL = registerItem(
		"scrap_metal",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item GEAR = registerItem(
		"gear",
		new Item(new Item.Settings().maxCount(64))
	);

	public static final Item STEEL_PLATE = registerItem(
		"steel_plate",
		new Item(new Item.Settings().maxCount(64))
	);

	private static Item registerItem(String name, Item item) {
		return Registry.register(Registries.ITEM, Identifier.of(MineCuMod.MOD_ID, name), item);
	}

	public static void register() {
		MineCuMod.LOGGER.debug("Registered Layer 1 items for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  files.push({
    path: 'src/main/java/com/minecu/registry/ModItemGroups.java',
    language: 'java',
    category: 'java',
    content: `package com.minecu.registry;

import com.minecu.MineCuMod;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.item.ItemGroup;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

public class ModItemGroups {
	public static final ItemGroup LAYER_ONE_GROUP = Registry.register(
		Registries.ITEM_GROUP,
		Identifier.of(MineCuMod.MOD_ID, "layer_one"),
		FabricItemGroup.builder()
			.icon(() -> new ItemStack(ModBlocks.GEOTREE))
			.displayName(Text.translatable("itemGroup.mine_cu.layer_one"))
			.entries((displayContext, entries) -> {
				entries.add(ModBlocks.CAVERN_SLATE);
				entries.add(ModBlocks.CRACKED_CAVERN_SLATE);
				entries.add(ModBlocks.OVERGROWN_SLATE);
				entries.add(ModBlocks.BUNKER_CONCRETE);
				entries.add(ModBlocks.MOSSY_BUNKER_CONCRETE);
				entries.add(ModBlocks.OVERGROWN_BUNKER_PANEL);
				entries.add(ModBlocks.CORRODED_GRATE);
				entries.add(ModBlocks.RUSTY_METAL_BEAM);
				entries.add(ModBlocks.RUSTY_BARREL);
				entries.add(ModBlocks.HANGING_CABLES);
				entries.add(ModBlocks.RUBBLE_PILE);
				entries.add(ModBlocks.MINERAL_CRYSTAL_CLUSTER);
				entries.add(ModBlocks.GEOTREE);
				entries.add(ModBlocks.PALE_LICHEN_CLUSTER);
				entries.add(ModBlocks.CAVE_SPORE_BULB);
				entries.add(ModBlocks.GLOW_PLANT);
				entries.add(ModBlocks.SCAVENGE_CRATE);
				entries.add(ModBlocks.LAB_TILE);
				entries.add(ModBlocks.LAB_WALL_PANEL);
				entries.add(ModBlocks.LAB_DARK_FLOOR);
				entries.add(ModBlocks.LAB_HAZARD_TRIM);
				entries.add(ModBlocks.LAB_GLASS);
				entries.add(ModBlocks.CRACKED_LAB_GLASS);
				entries.add(ModBlocks.LAB_CONSOLE);
				entries.add(ModBlocks.LAB_SERVER_RACK);
				entries.add(ModBlocks.LAB_WALL_MONITOR);
				entries.add(ModBlocks.LAB_BIO_TUBE);
				entries.add(ModBlocks.LAB_STEEL_TABLE);
				entries.add(ModBlocks.LAB_CEILING_LAMP);
				entries.add(ModBlocks.LAB_EMERGENCY_LIGHT);
				entries.add(ModBlocks.LAB_PIPE);
				entries.add(ModBlocks.CONTAINMENT_BARRICADE);
				entries.add(ModBlocks.VENT_DUCT);
				entries.add(ModBlocks.BEAR_TRAP);
				entries.add(ModBlocks.JUMP_PAD);
				entries.add(ModBlocks.CAVERN_STALAGMITE);
				entries.add(ModBlocks.RUST_GRATE_TRAP);
				entries.add(ModBlocks.MOSSY_SLATE_BRICKS);
				entries.add(ModBlocks.CRACKED_SLATE_PILLAR);
				entries.add(ModItems.GEOFRUIT);
				entries.add(ModItems.CLOTH);
				entries.add(ModItems.CRUDE_BANDAGE);
				entries.add(ModItems.LEATHER_BANDAGE);
				entries.add(ModItems.PAINKILLERS);
				entries.add(ModItems.IMPROVISED_SPLINT);
				entries.add(ModItems.MEDICAL_SPLINT);
				entries.add(ModItems.RUSTY_SCRAP);
				entries.add(ModItems.PLASTIC_BAG);
				entries.add(ModItems.SMALL_BACKPACK);
				entries.add(ModItems.LARGE_BACKPACK);
				entries.add(ModItems.FLASHLIGHT);
				entries.add(ModItems.BATTERY);
				entries.add(ModItems.RATION_BAR);
				entries.add(ModItems.ANTISEPTIC);
				entries.add(ModItems.ANTIBIOTICS);
				entries.add(ModItems.IMMUNITY_PILLS);
				entries.add(ModItems.VITAMIN_COMPLEX);
				entries.add(ModItems.ADRENALINE_SHOT);
				entries.add(ModItems.KEYCARD);
				entries.add(ModItems.RESEARCH_DOSSIER);
				entries.add(ModItems.SAMPLE_VIAL);
				entries.add(ModItems.BROKEN_DOSIMETER);
				entries.add(ModItems.AUDIO_CASSETTE);
				entries.add(ModItems.FUSE_CARTRIDGE);
				entries.add(ModItems.COPPER_COIL);
				entries.add(ModItems.SPORE_SAMPLE);
				entries.add(ModItems.SLATE_SHARD);
				entries.add(ModItems.MAKESHIFT_KNIFE);
				entries.add(ModItems.EMPTY_RATION_TIN);
				entries.add(ModItems.GLOW_PLANT_FRUIT);
				entries.add(ModItems.SCRAP_METAL);
				entries.add(ModItems.GEAR);
				entries.add(ModItems.STEEL_PLATE);
			})
			.build()
	);

	public static void register() {
		MineCuMod.LOGGER.debug("Registered creative tab for " + MineCuMod.MOD_ID);
	}
}
`,
  });

  // 5. Blockstates
  files.push({
    path: 'src/main/resources/assets/mine_cu/blockstates/geotree.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        variants: {
          'fruits=true,half=lower': { model: 'mine_cu:block/geotree_lower' },
          'fruits=false,half=lower': { model: 'mine_cu:block/geotree_lower' },
          'fruits=true,half=upper': { model: 'mine_cu:block/geotree_upper_fruited' },
          'fruits=false,half=upper': { model: 'mine_cu:block/geotree_upper_empty' },
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/assets/mine_cu/blockstates/scavenge_crate.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        variants: {
          'facing=north': { model: 'mine_cu:block/scavenge_crate' },
          'facing=east': { model: 'mine_cu:block/scavenge_crate', y: 90 },
          'facing=south': { model: 'mine_cu:block/scavenge_crate', y: 180 },
          'facing=west': { model: 'mine_cu:block/scavenge_crate', y: 270 },
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/assets/mine_cu/blockstates/lab_console.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        variants: {
          'facing=north': { model: 'mine_cu:block/lab_console' },
          'facing=east': { model: 'mine_cu:block/lab_console', y: 90 },
          'facing=south': { model: 'mine_cu:block/lab_console', y: 180 },
          'facing=west': { model: 'mine_cu:block/lab_console', y: 270 },
        },
      },
      null,
      2
    ),
  });

  for (const trapdoorId of ['corroded_grate', 'vent_duct']) {
    files.push({
      path: `src/main/resources/assets/mine_cu/blockstates/${trapdoorId}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(
        {
          variants: {
            'facing=east,half=bottom,open=false': { model: `mine_cu:block/${trapdoorId}_bottom`, y: 90 },
            'facing=east,half=bottom,open=true': { model: `mine_cu:block/${trapdoorId}_open`, y: 90 },
            'facing=east,half=top,open=false': { model: `mine_cu:block/${trapdoorId}_top`, y: 90 },
            'facing=east,half=top,open=true': { model: `mine_cu:block/${trapdoorId}_open`, x: 180, y: 270 },
            'facing=north,half=bottom,open=false': { model: `mine_cu:block/${trapdoorId}_bottom` },
            'facing=north,half=bottom,open=true': { model: `mine_cu:block/${trapdoorId}_open` },
            'facing=north,half=top,open=false': { model: `mine_cu:block/${trapdoorId}_top` },
            'facing=north,half=top,open=true': { model: `mine_cu:block/${trapdoorId}_open`, x: 180, y: 180 },
            'facing=south,half=bottom,open=false': { model: `mine_cu:block/${trapdoorId}_bottom`, y: 180 },
            'facing=south,half=bottom,open=true': { model: `mine_cu:block/${trapdoorId}_open`, y: 180 },
            'facing=south,half=top,open=false': { model: `mine_cu:block/${trapdoorId}_top`, y: 180 },
            'facing=south,half=top,open=true': { model: `mine_cu:block/${trapdoorId}_open`, x: 180, y: 0 },
            'facing=west,half=bottom,open=false': { model: `mine_cu:block/${trapdoorId}_bottom`, y: 270 },
            'facing=west,half=bottom,open=true': { model: `mine_cu:block/${trapdoorId}_open`, y: 270 },
            'facing=west,half=top,open=false': { model: `mine_cu:block/${trapdoorId}_top`, y: 270 },
            'facing=west,half=top,open=true': { model: `mine_cu:block/${trapdoorId}_open`, x: 180, y: 90 },
          },
        },
        null,
        2
      ),
    });
  }

  files.push({
    path: 'src/main/resources/assets/mine_cu/blockstates/bear_trap.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        variants: {
          'open=true': { model: 'mine_cu:block/bear_trap_open' },
          'open=false': { model: 'mine_cu:block/bear_trap_closed' },
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/assets/mine_cu/blockstates/rust_grate_trap.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        variants: {
          'cracked=false': { model: 'mine_cu:block/rust_grate_trap' },
          'cracked=true': { model: 'mine_cu:block/rust_grate_trap' },
        },
      },
      null,
      2
    ),
  });

  for (const pillarId of ['lab_pipe', 'rusty_metal_beam', 'cracked_slate_pillar']) {
    files.push({
      path: `src/main/resources/assets/mine_cu/blockstates/${pillarId}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(
        {
          variants: {
            'axis=x': { model: `mine_cu:block/${pillarId}`, x: 90, y: 90 },
            'axis=y': { model: `mine_cu:block/${pillarId}` },
            'axis=z': { model: `mine_cu:block/${pillarId}`, x: 90 },
          },
        },
        null,
        2
      ),
    });
  }

  for (const facingId of [
    'lab_emergency_light',
    'containment_barricade',
    'lab_server_rack',
    'lab_wall_monitor',
  ]) {
    files.push({
      path: `src/main/resources/assets/mine_cu/blockstates/${facingId}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(
        {
          variants: {
            'facing=north': { model: `mine_cu:block/${facingId}` },
            'facing=east': { model: `mine_cu:block/${facingId}`, y: 90 },
            'facing=south': { model: `mine_cu:block/${facingId}`, y: 180 },
            'facing=west': { model: `mine_cu:block/${facingId}`, y: 270 },
          },
        },
        null,
        2
      ),
    });
  }

  for (const simpleBlock of [
    'cavern_slate',
    'cracked_cavern_slate',
    'overgrown_slate',
    'bunker_concrete',
    'mossy_bunker_concrete',
    'overgrown_bunker_panel',
    'pale_lichen_cluster',
    'cave_spore_bulb',
    'rusty_barrel',
    'mineral_crystal_cluster',
    'hanging_cables',
    'rubble_pile',
    'lab_tile',
    'lab_wall_panel',
    'lab_dark_floor',
    'lab_hazard_trim',
    'lab_glass',
    'cracked_lab_glass',
    'lab_ceiling_lamp',
    'lab_bio_tube',
    'lab_steel_table',
    'glow_plant',
    'jump_pad',
    'cavern_stalagmite',
    'mossy_slate_bricks',
  ]) {
    files.push({
      path: `src/main/resources/assets/mine_cu/blockstates/${simpleBlock}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(
        {
          variants: {
            '': { model: `mine_cu:block/${simpleBlock}` },
          },
        },
        null,
        2
      ),
    });
  }

  // 6. Block JSON Models (directly from models.ts!)
  const writtenModels = new Set<string>();
  for (const block of LAYER_ONE_BLOCKS) {
    for (const variant of block.variants) {
      if (!writtenModels.has(variant.modelName)) {
        writtenModels.add(variant.modelName);
        files.push({
          path: `src/main/resources/assets/mine_cu/models/block/${variant.modelName}.json`,
          language: 'json',
          category: 'assets',
          content: JSON.stringify(variant.json, null, 2),
        });
      }
      if (variant.upperModelName && variant.upperJson && !writtenModels.has(variant.upperModelName)) {
        writtenModels.add(variant.upperModelName);
        files.push({
          path: `src/main/resources/assets/mine_cu/models/block/${variant.upperModelName}.json`,
          language: 'json',
          category: 'assets',
          content: JSON.stringify(variant.upperJson, null, 2),
        });
      }
    }

    // BlockItem model inherits from primary upper/block model
    const primaryItemModel = block.variants[0].upperModelName ?? block.variants[0].modelName;
    const itemModelJson: Record<string, unknown> = {
      parent: `mine_cu:block/${primaryItemModel}`,
    };
    if (block.id === 'geotree') {
      itemModelJson.display = {
        gui: {
          rotation: [26, 45, 0],
          translation: [0, -3.5, 0],
          scale: [0.42, 0.42, 0.42],
        },
        ground: {
          translation: [0, 2, 0],
          scale: [0.28, 0.28, 0.28],
        },
        fixed: {
          translation: [0, -3, 0],
          scale: [0.45, 0.45, 0.45],
        },
      };
    }
    files.push({
      path: `src/main/resources/assets/mine_cu/models/item/${block.id}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(itemModelJson, null, 2),
    });
  }

  // 7. Standalone Item Models
  for (const itemId of [
    'geofruit',
    'cloth',
    'crude_bandage',
    'leather_bandage',
    'painkillers',
    'improvised_splint',
    'medical_splint',
    'rusty_scrap',
    'plastic_bag',
    'small_backpack',
    'large_backpack',
    'keycard',
    'research_dossier',
    'sample_vial',
    'broken_dosimeter',
    'audio_cassette',
    'fuse_cartridge',
    'copper_coil',
    'spore_sample',
    'slate_shard',
    'makeshift_knife',
    'empty_ration_tin',
    'glow_plant_fruit',
    'scrap_metal',
    'gear',
    'steel_plate',
    'battery',
    'ration_bar',
    'antiseptic',
    'antibiotics',
    'immunity_pills',
    'vitamin_complex',
    'adrenaline_shot',
    'flashlight_on',
  ]) {
    files.push({
      path: `src/main/resources/assets/mine_cu/models/item/${itemId}.json`,
      language: 'json',
      category: 'assets',
      content: JSON.stringify(
        {
          parent:
            itemId === 'slate_shard' || itemId === 'makeshift_knife'
              ? 'minecraft:item/handheld'
              : 'minecraft:item/generated',
          textures: {
            layer0: `mine_cu:item/${itemId}`,
          },
        },
        null,
        2
      ),
    });
  }

  files.push({
    path: 'src/main/resources/assets/mine_cu/models/item/flashlight.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        parent: 'minecraft:item/generated',
        textures: {
          layer0: 'mine_cu:item/flashlight',
        },
        overrides: [
          {
            predicate: {
              'mine_cu:on': 1.0,
            },
            model: 'mine_cu:item/flashlight_on',
          },
        ],
      },
      null,
      2
    ),
  });

  // 8. Lang files (en_us & uk_ua)
  files.push({
    path: 'src/main/resources/assets/mine_cu/lang/en_us.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        'itemGroup.mine_cu.layer_one': 'Mine:CU — Layer 0 & 1',
        'block.mine_cu.cavern_slate': 'Cavern Slate',
        'block.mine_cu.overgrown_slate': 'Overgrown Slate',
        'block.mine_cu.bunker_concrete': 'Bunker Concrete',
        'block.mine_cu.corroded_grate': 'Corroded Grate',
        'block.mine_cu.geotree': 'Geotree',
        'block.mine_cu.pale_lichen_cluster': 'Pale Lichen Cluster',
        'block.mine_cu.scavenge_crate': 'Scavenge Crate',
        'block.mine_cu.lab_tile': 'Laboratory Tile',
        'block.mine_cu.lab_hazard_trim': 'Lab Hazard Trim',
        'block.mine_cu.lab_glass': 'Reinforced Lab Glass',
        'block.mine_cu.cracked_lab_glass': 'Cracked Lab Glass',
        'block.mine_cu.lab_console': 'Lab Terminal Console',
        'block.mine_cu.lab_ceiling_lamp': 'Lab Ceiling Lamp',
        'block.mine_cu.vent_duct': 'Ventilation Hatch',
        'block.mine_cu.lab_wall_panel': 'Lab Wall Panel',
        'block.mine_cu.lab_dark_floor': 'Dark Tech Floor',
        'block.mine_cu.lab_pipe': 'Lab Coolant Pipe',
        'block.mine_cu.lab_emergency_light': 'Emergency Beacon Light',
        'block.mine_cu.containment_barricade': 'Containment Barricade',
        'block.mine_cu.cracked_cavern_slate': 'Cracked Cavern Slate',
        'block.mine_cu.mossy_bunker_concrete': 'Mossy Bunker Concrete',
        'block.mine_cu.rusty_metal_beam': 'Rusty Structural Beam',
        'block.mine_cu.cave_spore_bulb': 'Cave Spore Bulb',
        'block.mine_cu.rusty_barrel': 'Rusty Drum',
        'block.mine_cu.lab_server_rack': 'Lab Server Rack',
        'block.mine_cu.lab_bio_tube': 'Bio-Containment Tube',
        'block.mine_cu.lab_wall_monitor': 'Wall Monitor',
        'block.mine_cu.lab_steel_table': 'Lab Steel Table',
        'block.mine_cu.mineral_crystal_cluster': 'Mineral Crystal Cluster',
        'block.mine_cu.overgrown_bunker_panel': 'Overgrown Bunker Panel',
        'block.mine_cu.hanging_cables': 'Hanging Cables',
        'block.mine_cu.rubble_pile': 'Cavern Rubble Pile',
        'block.mine_cu.glow_plant': 'Glow Plant',
        'block.mine_cu.bear_trap': 'Bear Trap',
        'block.mine_cu.jump_pad': 'Pneumatic Jump Pad',
        'block.mine_cu.cavern_stalagmite': 'Cavern Stalagmite',
        'block.mine_cu.rust_grate_trap': 'Crumbling Rust Grate',
        'block.mine_cu.mossy_slate_bricks': 'Mossy Slate Bricks',
        'block.mine_cu.cracked_slate_pillar': 'Cracked Slate Pillar',
        'item.mine_cu.geofruit': 'Geofruit',
        'item.mine_cu.cloth': 'Cloth',
        'item.mine_cu.crude_bandage': 'Crude Bandage',
        'item.mine_cu.leather_bandage': 'Leather Bandage',
        'item.mine_cu.painkillers': 'Painkiller Tablets',
        'item.mine_cu.improvised_splint': 'Improvised Splint',
        'item.mine_cu.medical_splint': 'Medical Splint',
        'item.mine_cu.rusty_scrap': 'Rusty Scrap',
        'item.mine_cu.plastic_bag': 'Plastic Bag',
        'item.mine_cu.small_backpack': 'Small Backpack',
        'item.mine_cu.large_backpack': 'Large Backpack',
        'item.mine_cu.keycard': 'Access Keycard',
        'item.mine_cu.research_dossier': 'Research Dossier',
        'item.mine_cu.sample_vial': 'Sample Vial',
        'item.mine_cu.broken_dosimeter': 'Broken Dosimeter',
        'item.mine_cu.audio_cassette': 'MP3 Player',
        'item.mine_cu.fuse_cartridge': 'Blown Fuse Cartridge',
        'item.mine_cu.copper_coil': 'Copper Wire Coil',
        'item.mine_cu.spore_sample': 'Cavern Spore Sample',
        'item.mine_cu.slate_shard': 'Slate Shard',
        'item.mine_cu.makeshift_knife': 'Makeshift Knife',
        'item.mine_cu.empty_ration_tin': 'Empty Ration Tin',
        'item.mine_cu.glow_plant_fruit': 'Glow Plant Fruit',
        'item.mine_cu.scrap_metal': 'Scrap Metal',
        'item.mine_cu.gear': 'Gear',
        'item.mine_cu.steel_plate': 'Steel Plate',
        'item.mine_cu.flashlight': 'Flashlight',
        'item.mine_cu.battery': 'Battery',
        'item.mine_cu.ration_bar': 'Ration Bar',
        'item.mine_cu.antiseptic': 'Antiseptic Solution',
        'item.mine_cu.antibiotics': 'Antibiotics',
        'item.mine_cu.immunity_pills': 'Immunity Boost Pills',
        'item.mine_cu.vitamin_complex': 'Vitamin Complex',
        'item.mine_cu.adrenaline_shot': 'Adrenaline Auto-Injector',
        'container.mine_cu.quick_slots': 'Quick Slots',
        'tooltip.mine_cu.backpack.capacity': 'Used: %1$s / %2$s slots',
        'tooltip.mine_cu.backpack.hint': 'Right-click in hand to open',
        'gui.mine_cu.character.title': 'Select Test Subject',
        'gui.mine_cu.character.subtitle': 'Skin choice on spawn (character stats coming later)',
        'gui.mine_cu.character.confirm': 'Confirm Selection',
        'gui.mine_cu.mp3.title': 'MP3 Player',
        'tooltip.mine_cu.mp3.infinite': 'Infinite battery · heard within 28 blocks',
        'tooltip.mine_cu.mp3.hint': 'Right-click to preview & play music',
        'effect.mine_cu.bleeding': 'Bleeding',
        'effect.mine_cu.stumble': 'Stumble',
        'effect.mine_cu.disorientation': 'Disorientation',
        'effect.mine_cu.afterimage': 'Visual Afterimage',
        'effect.mine_cu.painkiller': 'Painkiller',
        'effect.mine_cu.numbness': 'Numbness',
        'effect.mine_cu.pain': 'Pain',
        'effect.mine_cu.bone_displacement': 'Bone Displacement',
        'effect.mine_cu.fracture': 'Fracture',
        'effect.mine_cu.infection': 'Infection',
        'effect.mine_cu.antibiotics': 'Antibiotics',
        'effect.mine_cu.immune_boost': 'Immune Boost',
        'tooltip.mine_cu.bandage.durability': 'Bandage left: %1$s / %2$s',
        'tooltip.mine_cu.bandage.leather_note': 'Coarse & stiff: slower to wrap, wears faster',
        'tooltip.mine_cu.bandage.hint': 'Right-click to choose limb and wrap bleeding',
        'tooltip.mine_cu.painkillers.uses': 'Doses left: %1$s / %2$s',
        'tooltip.mine_cu.painkillers.effect': 'Clears debuffs (except bleeding & afterimage), -50% bleed drain (2m)',
        'tooltip.mine_cu.painkillers.side_effect': 'Hides limb HP/state (1m); causes withdrawal after expiration',
        'tooltip.mine_cu.improvised_splint.effect': 'Cuts bone displacement/fracture timer by 4x',
        'tooltip.mine_cu.improvised_splint.instant': 'Clears immediately if <= 3 min remain',
        'tooltip.mine_cu.medical_splint.effect': 'Cuts bone displacement/fracture timer by 6x',
        'tooltip.mine_cu.medical_splint.instant': 'Clears immediately if <= 6 min remain',
        'tooltip.mine_cu.splint.hint': 'Right-click to start splint minigame',
        'tooltip.mine_cu.flashlight.status_on': 'Status: ON',
        'tooltip.mine_cu.flashlight.status_off': 'Status: OFF',
        'tooltip.mine_cu.flashlight.empty': 'Battery depleted — needs recharge',
        'tooltip.mine_cu.flashlight.charge': 'Charge: %1$s / %2$s (%3$s%%)',
        'tooltip.mine_cu.flashlight.hint': 'Right-click to toggle · shines where aimed',
        'tooltip.mine_cu.battery.effect': 'Restores +400 flashlight charge',
        'tooltip.mine_cu.battery.hint': 'Right-click with flashlight in inventory',
        'tooltip.mine_cu.ration_bar.effect': '+7 Hunger · +1.5 Thirst · +4 HP recovery',
        'tooltip.mine_cu.ration_bar.bonus': 'Heals only >0 HP limbs with no active bleeding or trauma',
        'tooltip.mine_cu.antiseptic.uses': 'Uses left: %1$s / %2$s',
        'tooltip.mine_cu.antiseptic.effect': '+15 HP to 0 HP limbs (revives knocked-out parts)',
        'tooltip.mine_cu.antiseptic.bleed': 'Boosts revived limb regen to 3 HP / 5s for 30s',
        'tooltip.mine_cu.antiseptic.sterile': 'Disinfects Stage 1 wounds & sterilizes for 90s',
        'tooltip.mine_cu.antibiotics.uses': 'Doses left: %1$s / %2$s',
        'tooltip.mine_cu.antibiotics.effect': 'Slows infection growth & >=80% spread for 3m',
        'tooltip.mine_cu.antibiotics.immunity': 'Cuts Immunity drain by 55% and speeds healing',
        'tooltip.mine_cu.immunity_pills.uses': 'Doses left: %1$s / %2$s',
        'tooltip.mine_cu.immunity_pills.effect': '+45 Immunity (up to 200)',
        'tooltip.mine_cu.immunity_pills.boost': 'Grants Immune Boost for 2m to fight infection',
        'tooltip.mine_cu.vitamin_complex.effect': '+22 Immunity · +2 Food · +2 Thirst',
        'tooltip.mine_cu.vitamin_complex.recovery': 'Speeds up recovery of lost max limb HP for 90s',
        'tooltip.mine_cu.adrenaline_shot.effect': '0.5s inject · Speed I & Strength II (20s) · clears Slowness',
        'tooltip.mine_cu.adrenaline_shot.side_effect': '-6.0 Thirst · Slowness I & Weakness I (10s) after 60s',
        'gui.mine_cu.bandage.title': 'Bandage Wound',
        'gui.mine_cu.splint.title': 'Apply Splint',
        'gui.mine_cu.reduction.title': 'Bone Reduction',
        'gui.mine_cu.bear_trap.title': 'Bear Trap — Pry Open',
        'subtitles.mine_cu.afterimage_lobotomy': 'Ringing head trauma',
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/assets/mine_cu/lang/uk_ua.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        'itemGroup.mine_cu.layer_one': 'Mine:CU — Шар 0 і 1',
        'block.mine_cu.cavern_slate': 'Печерний сланець',
        'block.mine_cu.overgrown_slate': 'Зарослий сланець',
        'block.mine_cu.bunker_concrete': 'Бункерний бетон',
        'block.mine_cu.corroded_grate': 'Проржавіла решітка (люк)',
        'block.mine_cu.geotree': 'Гео-дерево',
        'block.mine_cu.pale_lichen_cluster': 'Кластер блідого лишайника',
        'block.mine_cu.scavenge_crate': 'Ящик припасів',
        'block.mine_cu.lab_tile': 'Лабораторна плитка',
        'block.mine_cu.lab_hazard_trim': 'Лабораторна панель із розміткою',
        'block.mine_cu.lab_glass': 'Лабораторне скло',
        'block.mine_cu.cracked_lab_glass': 'Потріскане лабораторне скло',
        'block.mine_cu.lab_console': 'Лабораторний термінал',
        'block.mine_cu.lab_ceiling_lamp': 'Лабораторний світильник',
        'block.mine_cu.vent_duct': 'Вентиляційний люк',
        'block.mine_cu.lab_wall_panel': 'Лабораторна стінова панель',
        'block.mine_cu.lab_dark_floor': 'Темна техпідлога',
        'block.mine_cu.lab_pipe': 'Лабораторна труба',
        'block.mine_cu.lab_emergency_light': 'Аварійна лампа',
        'block.mine_cu.containment_barricade': 'Загородження ізолятора',
        'block.mine_cu.cracked_cavern_slate': 'Потрісканий печерний сланець',
        'block.mine_cu.mossy_bunker_concrete': 'Замшілий бункерний бетон',
        'block.mine_cu.rusty_metal_beam': 'Іржава металева балка',
        'block.mine_cu.cave_spore_bulb': 'Спорова цибулина',
        'block.mine_cu.rusty_barrel': 'Іржава бочка',
        'block.mine_cu.lab_server_rack': 'Серверна стійка',
        'block.mine_cu.lab_bio_tube': 'Біокапсула',
        'block.mine_cu.lab_wall_monitor': 'Настінний монітор',
        'block.mine_cu.lab_steel_table': 'Лабораторний стіл',
        'block.mine_cu.mineral_crystal_cluster': 'Мінеральний кристал',
        'block.mine_cu.overgrown_bunker_panel': 'Заросла панель бункера',
        'block.mine_cu.hanging_cables': 'Звисаючі кабелі',
        'block.mine_cu.rubble_pile': 'Купа уламків',
        'block.mine_cu.glow_plant': 'Світноцвіт',
        'block.mine_cu.bear_trap': 'Капкан',
        'block.mine_cu.jump_pad': 'Пневматичний джамп-пад',
        'block.mine_cu.cavern_stalagmite': 'Сланцевий сталагміт',
        'block.mine_cu.rust_grate_trap': 'Прогнила решітка-пастка',
        'block.mine_cu.mossy_slate_bricks': 'Заросла сланцева цегла',
        'block.mine_cu.cracked_slate_pillar': 'Тріснута сланцева колона',
        'item.mine_cu.geofruit': 'Гео-фрукт',
        'item.mine_cu.cloth': 'Тканина',
        'item.mine_cu.crude_bandage': 'Грубий бинт',
        'item.mine_cu.leather_bandage': 'Шкіряний бинт',
        'item.mine_cu.painkillers': 'Знеболюючі таблетки',
        'item.mine_cu.improvised_splint': 'Саморобна шина',
        'item.mine_cu.medical_splint': 'Медична шина',
        'item.mine_cu.rusty_scrap': 'Іржавий металобрухт',
        'item.mine_cu.plastic_bag': 'Пакет',
        'item.mine_cu.small_backpack': 'Малий рюкзак',
        'item.mine_cu.large_backpack': 'Великий рюкзак',
        'item.mine_cu.keycard': 'Ключ-картка доступу',
        'item.mine_cu.research_dossier': 'Досьє досліджень',
        'item.mine_cu.sample_vial': 'Пробірка зі зразком',
        'item.mine_cu.broken_dosimeter': 'Зламаний дозиметр',
        'item.mine_cu.audio_cassette': 'МП3-плеєр',
        'item.mine_cu.fuse_cartridge': 'Згорілий запобіжник',
        'item.mine_cu.copper_coil': 'Обмотка дроту',
        'item.mine_cu.spore_sample': 'Спора печери',
        'item.mine_cu.slate_shard': 'Уламок сланцю',
        'item.mine_cu.makeshift_knife': 'Саморобний ніж',
        'item.mine_cu.empty_ration_tin': 'Порожня бляшанка',
        'item.mine_cu.glow_plant_fruit': 'Світний фрукт',
        'item.mine_cu.scrap_metal': 'Металолом',
        'item.mine_cu.gear': 'Шестерня',
        'item.mine_cu.steel_plate': 'Пластина сталі',
        'item.mine_cu.flashlight': 'Ліхтарик',
        'item.mine_cu.battery': 'Батарейка',
        'item.mine_cu.ration_bar': 'Енергетичний сухпайок',
        'item.mine_cu.antiseptic': 'Антисептик',
        'item.mine_cu.antibiotics': 'Антибіотики',
        'item.mine_cu.immunity_pills': 'Імунні таблетки',
        'item.mine_cu.vitamin_complex': 'Вітамінний комплекс',
        'item.mine_cu.adrenaline_shot': 'Автоінжектор адреналіну',
        'container.mine_cu.quick_slots': 'Швидкі слоти',
        'tooltip.mine_cu.backpack.capacity': 'Зайнято: %1$s / %2$s слотів',
        'tooltip.mine_cu.backpack.hint': 'ПКМ у руці — відкрити',
        'gui.mine_cu.character.title': 'Вибір персонажа',
        'gui.mine_cu.character.subtitle': 'Поки що це скін; стати додадуться пізніше',
        'gui.mine_cu.character.confirm': 'Обрати персонажа',
        'gui.mine_cu.mp3.title': 'МП3-плеєр',
        'tooltip.mine_cu.mp3.infinite': 'Без заряду · чують усі в радіусі 28 блоків',
        'tooltip.mine_cu.mp3.hint': 'ПКМ — відкрити меню та обрати трек',
        'effect.mine_cu.bleeding': 'Кровотеча',
        'effect.mine_cu.stumble': 'Спотикання',
        'effect.mine_cu.disorientation': 'Дезорієнтація',
        'effect.mine_cu.afterimage': 'Контузія зору',
        'effect.mine_cu.painkiller': 'Знеболення',
        'effect.mine_cu.numbness': 'Оніміння',
        'effect.mine_cu.pain': 'Біль',
        'effect.mine_cu.bone_displacement': 'Зміщення кістки',
        'effect.mine_cu.fracture': 'Перелом',
        'effect.mine_cu.infection': 'Зараження',
        'effect.mine_cu.antibiotics': 'Антибіотики',
        'effect.mine_cu.immune_boost': 'Посилення імунітету',
        'tooltip.mine_cu.bandage.durability': 'Залишок бинта: %1$s / %2$s',
        'tooltip.mine_cu.bandage.leather_note': 'Жорсткий: мотається довше та швидше зношується',
        'tooltip.mine_cu.bandage.hint': 'ПКМ — обрати частину тіла і перебинтувати',
        'tooltip.mine_cu.painkillers.uses': 'Залишок доз: %1$s / %2$s',
        'tooltip.mine_cu.painkillers.effect': 'Знімає дебафи (крім кровотечі й контузії зору), -50% шкоди кровотечі на 2 хв',
        'tooltip.mine_cu.painkillers.side_effect': 'Скриває стан кінцівок на 1 хв; після дії — 3 дебафи на 10–30с',
        'tooltip.mine_cu.improvised_splint.effect': 'Урізає таймер перелому / зміщення у 4 рази',
        'tooltip.mine_cu.improvised_splint.instant': 'Знімає миттєво, якщо залишилось ≤ 3 хв',
        'tooltip.mine_cu.medical_splint.effect': 'Урізає таймер перелому / зміщення у 6 разів',
        'tooltip.mine_cu.medical_splint.instant': 'Знімає миттєво, якщо залишилось ≤ 6 хв',
        'tooltip.mine_cu.splint.hint': 'ПКМ — відкрити міні-гру накладання шини',
        'tooltip.mine_cu.flashlight.status_on': 'Стан: УВІМКНЕНО',
        'tooltip.mine_cu.flashlight.status_off': 'Стан: ВИМКНЕНО',
        'tooltip.mine_cu.flashlight.empty': 'Розряджений — потрібна батарейка',
        'tooltip.mine_cu.flashlight.charge': 'Заряд: %1$s / %2$s (%3$s%%)',
        'tooltip.mine_cu.flashlight.hint': 'ПКМ — увімкнути/вимкнути · світить у бік погляду',
        'tooltip.mine_cu.battery.effect': 'Відновлює +400 од. заряду ліхтарика',
        'tooltip.mine_cu.battery.hint': 'ПКМ із ліхтариком в інвентарі',
        'tooltip.mine_cu.ration_bar.effect': '+7 Їжі · +1.5 Води · +4 HP по неушкоджених частинах',
        'tooltip.mine_cu.ration_bar.bonus': 'Лікує лише кінцівки >0 HP без кровотеч і травм',
        'tooltip.mine_cu.antiseptic.uses': 'Залишок доз: %1$s / %2$s',
        'tooltip.mine_cu.antiseptic.effect': '+15 HP по кінцівках, вибитих в 0 HP',
        'tooltip.mine_cu.antiseptic.bleed': 'Прискорює їх реген до 3 HP / 5с на 30 секунд',
        'tooltip.mine_cu.antiseptic.sterile': 'Дезінфікує рани 1-ї стадії та дає стерильність на 90с',
        'tooltip.mine_cu.antibiotics.uses': 'Залишок доз: %1$s / %2$s',
        'tooltip.mine_cu.antibiotics.effect': 'Гальмує ріст зарази та поширення при >=80% на 3 хв',
        'tooltip.mine_cu.antibiotics.immunity': 'Зменшує витрату імунітету на 55% та прискорює боротьбу',
        'tooltip.mine_cu.immunity_pills.uses': 'Залишок доз: %1$s / %2$s',
        'tooltip.mine_cu.immunity_pills.effect': '+45 до Імунітету (макс. 200)',
        'tooltip.mine_cu.immunity_pills.boost': 'Посилює імунітет і пригнічення зарази на 2 хв',
        'tooltip.mine_cu.vitamin_complex.effect': '+22 Імунітет · +2 Їжа · +2 Вода',
        'tooltip.mine_cu.vitamin_complex.recovery': 'Прискорює відновлення втраченого макс. HP кінцівок на 90с',
        'tooltip.mine_cu.adrenaline_shot.effect': '0.5с · Швидкість I і Сила II (20с) · знімає Сповільнення',
        'tooltip.mine_cu.adrenaline_shot.side_effect': '-6.0 спраги · через 60с Сповільнення I і Слабкість I (10с)',
        'gui.mine_cu.bandage.title': 'Перебинтування рани',
        'gui.mine_cu.splint.title': 'Накладання шини',
        'gui.mine_cu.reduction.title': 'Вправлення кістки',
        'gui.mine_cu.bear_trap.title': 'Капкан — розтиснення',
        'subtitles.mine_cu.afterimage_lobotomy': 'Дзвін контузії',
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/assets/mine_cu/sounds.json',
    language: 'json',
    category: 'assets',
    content: JSON.stringify(
      {
        'effect.afterimage_lobotomy': {
          subtitle: 'subtitles.mine_cu.afterimage_lobotomy',
          sounds: [
            {
              name: 'mine_cu:effect/lobotomy',
              stream: false,
            },
          ],
        },
        'music.layers': {
          sounds: [
            {
              name: 'mine_cu:music/downwards',
              stream: true,
            },
            {
              name: 'mine_cu:music/absolute',
              stream: true,
            },
            {
              name: 'mine_cu:music/hydraulics',
              stream: true,
            },
          ],
        },
        'music.downwards': {
          sounds: [{ name: 'mine_cu:music/downwards', stream: true }],
        },
        'music.absolute': {
          sounds: [{ name: 'mine_cu:music/absolute', stream: true }],
        },
        'music.hydraulics': {
          sounds: [{ name: 'mine_cu:music/hydraulics', stream: true }],
        },
      },
      null,
      2
    ),
  });

  // 9. Loot tables (1.21.1 singular loot_table/)
  for (const simpleDrop of [
    'cracked_cavern_slate',
    'bunker_concrete',
    'mossy_bunker_concrete',
    'corroded_grate',
    'rusty_metal_beam',
    'rusty_barrel',
    'pale_lichen_cluster',
    'cave_spore_bulb',
    'lab_tile',
    'lab_wall_panel',
    'lab_dark_floor',
    'lab_hazard_trim',
    'lab_glass',
    'cracked_lab_glass',
    'lab_console',
    'lab_ceiling_lamp',
    'lab_emergency_light',
    'lab_pipe',
    'containment_barricade',
    'vent_duct',
    'lab_server_rack',
    'lab_bio_tube',
    'lab_wall_monitor',
    'lab_steel_table',
    'mineral_crystal_cluster',
    'overgrown_bunker_panel',
    'hanging_cables',
    'rubble_pile',
    'bear_trap',
    'mossy_slate_bricks',
    'cracked_slate_pillar',
  ]) {
    files.push({
      path: `src/main/resources/data/mine_cu/loot_table/blocks/${simpleDrop}.json`,
      language: 'json',
      category: 'worldgen',
      content: JSON.stringify(
        {
          type: 'minecraft:block',
          pools: [
            {
              rolls: 1,
              bonus_rolls: 0,
              entries: [
                {
                  type: 'minecraft:item',
                  name: `mine_cu:${simpleDrop}`,
                },
              ],
              conditions: [{ condition: 'minecraft:survives_explosion' }],
            },
          ],
        },
        null,
        2
      ),
    });
  }

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/overgrown_slate.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:slate_shard',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: {
                      type: 'minecraft:uniform',
                      min: 0.0,
                      max: 1.0,
                    },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/cavern_slate.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:slate_shard',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: {
                      type: 'minecraft:uniform',
                      min: 1.0,
                      max: 2.0,
                    },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/geotree.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:geofruit',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { min: 1, max: 2 },
                  },
                ],
                conditions: [
                  {
                    condition: 'minecraft:block_state_property',
                    block: 'mine_cu:geotree',
                    properties: { fruits: 'true', half: 'lower' },
                  },
                ],
              },
            ],
        conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/glow_plant.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:glow_plant_fruit',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: {
                      type: 'minecraft:uniform',
                      min: 1,
                      max: 3,
                    },
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/jump_pad.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:scrap_metal',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1.0, max: 2.0 },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:gear',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1.0, max: 2.0 },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:steel_plate',
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/cavern_stalagmite.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:slate_shard',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1.0, max: 2.0 },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/rust_grate_trap.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:scrap_metal',
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 0.0, max: 1.0 },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  // 10. Mining tags (1.21.1 singular tags/block/)
  files.push({
    path: 'src/main/resources/data/minecraft/tags/block/mineable/pickaxe.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        replace: false,
        values: [
          'mine_cu:cavern_slate',
          'mine_cu:cracked_cavern_slate',
          'mine_cu:overgrown_slate',
          'mine_cu:bunker_concrete',
          'mine_cu:mossy_bunker_concrete',
          'mine_cu:corroded_grate',
          'mine_cu:rusty_metal_beam',
          'mine_cu:rusty_barrel',
          'mine_cu:lab_tile',
          'mine_cu:lab_wall_panel',
          'mine_cu:lab_dark_floor',
          'mine_cu:lab_hazard_trim',
          'mine_cu:lab_console',
          'mine_cu:lab_pipe',
          'mine_cu:containment_barricade',
          'mine_cu:vent_duct',
          'mine_cu:lab_server_rack',
          'mine_cu:lab_wall_monitor',
          'mine_cu:lab_steel_table',
          'mine_cu:mineral_crystal_cluster',
          'mine_cu:overgrown_bunker_panel',
          'mine_cu:rubble_pile',
          'mine_cu:bear_trap',
          'mine_cu:jump_pad',
          'mine_cu:cavern_stalagmite',
          'mine_cu:rust_grate_trap',
          'mine_cu:mossy_slate_bricks',
          'mine_cu:cracked_slate_pillar',
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/minecraft/tags/block/mineable/axe.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        replace: false,
        values: ['mine_cu:scavenge_crate', 'mine_cu:geotree'],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/minecraft/tags/block/trapdoors.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        replace: false,
        values: ['mine_cu:corroded_grate', 'mine_cu:vent_duct'],
      },
      null,
      2
    ),
  });

  // 10b. Crafting Recipes (1.21.1 singular recipe/ folder, shapeless so 2x2 inventory crafting works!)
  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/crude_bandage.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'mine_cu:cloth' },
          { item: 'mine_cu:cloth' },
          { item: 'mine_cu:cloth' },
        ],
        result: {
          id: 'mine_cu:crude_bandage',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/leather_bandage.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'minecraft:leather' },
          { item: 'minecraft:leather' },
          { item: 'minecraft:leather' },
        ],
        result: {
          id: 'mine_cu:leather_bandage',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/improvised_splint_cloth.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'minecraft:stick' },
          { item: 'minecraft:stick' },
          { item: 'mine_cu:cloth' },
          { item: 'mine_cu:cloth' },
        ],
        result: {
          id: 'mine_cu:improvised_splint',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/improvised_splint_bandage.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'minecraft:stick' },
          { item: 'minecraft:stick' },
          { item: 'mine_cu:crude_bandage' },
        ],
        result: {
          id: 'mine_cu:improvised_splint',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/makeshift_knife.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'equipment',
        ingredients: [
          { item: 'minecraft:stick' },
          { item: 'mine_cu:copper_coil' },
          { item: 'mine_cu:slate_shard' },
        ],
        result: {
          id: 'mine_cu:makeshift_knife',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/jump_pad.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'mine_cu:steel_plate' },
          { item: 'mine_cu:gear' },
          { item: 'mine_cu:gear' },
          { item: 'mine_cu:scrap_metal' },
        ],
        result: {
          id: 'mine_cu:jump_pad',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/bear_trap.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'mine_cu:steel_plate' },
          { item: 'mine_cu:gear' },
          { item: 'mine_cu:scrap_metal' },
          { item: 'mine_cu:slate_shard' },
        ],
        result: {
          id: 'mine_cu:bear_trap',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/recipe/vitamin_complex.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [
          { item: 'mine_cu:geofruit' },
          { item: 'mine_cu:glow_plant_fruit' },
          { item: 'mine_cu:spore_sample' },
        ],
        result: {
          id: 'mine_cu:vitamin_complex',
          count: 1,
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/loot_table/blocks/scavenge_crate.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:block',
        pools: [
          {
            rolls: { type: 'minecraft:uniform', min: 1, max: 2 },
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:scrap_metal',
                weight: 16,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 3 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:cloth',
                weight: 16,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 3 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:copper_coil',
                weight: 14,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:gear',
                weight: 11,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:steel_plate',
                weight: 7,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:rusty_scrap',
                weight: 9,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:fuse_cartridge',
                weight: 7,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:empty_ration_tin',
                weight: 8,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:glow_plant_fruit',
                weight: 8,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              {
                type: 'minecraft:item',
                name: 'mine_cu:ration_bar',
                weight: 14,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:battery',
                weight: 12,
                functions: [
                  {
                    function: 'minecraft:set_count',
                    count: { type: 'minecraft:uniform', min: 1, max: 2 },
                    add: false,
                  },
                ],
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:crude_bandage',
                weight: 11,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:leather_bandage',
                weight: 7,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:improvised_splint',
                weight: 8,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:painkillers',
                weight: 6,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:plastic_bag',
                weight: 6,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:antiseptic',
                weight: 4,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:antibiotics',
                weight: 4,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:immunity_pills',
                weight: 4,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:vitamin_complex',
                weight: 5,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:medical_splint',
                weight: 3,
              },
              {
                type: 'minecraft:item',
                name: 'mine_cu:adrenaline_shot',
                weight: 3,
              },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
          {
            rolls: 1,
            bonus_rolls: 0,
            entries: [
              { type: 'minecraft:empty', weight: 52 },
              { type: 'minecraft:item', name: 'mine_cu:makeshift_knife', weight: 10 },
              { type: 'minecraft:item', name: 'mine_cu:small_backpack', weight: 8 },
              { type: 'minecraft:item', name: 'mine_cu:spore_sample', weight: 8 },
              { type: 'minecraft:item', name: 'mine_cu:broken_dosimeter', weight: 6 },
              { type: 'minecraft:item', name: 'mine_cu:audio_cassette', weight: 6 },
              { type: 'minecraft:item', name: 'mine_cu:research_dossier', weight: 4 },
              { type: 'minecraft:item', name: 'mine_cu:sample_vial', weight: 4 },
              { type: 'minecraft:item', name: 'mine_cu:keycard', weight: 3 },
              { type: 'minecraft:item', name: 'mine_cu:large_backpack', weight: 2 },
            ],
            conditions: [{ condition: 'minecraft:survives_explosion' }],
          },
        ],
      },
      null,
      2
    ),
  });

  // 11. Layer 1 Dimension, Biomes, Features & Worldgen (1.21.1 format)
  files.push({
    path: 'src/main/resources/data/mine_cu/dimension_type/layer_one.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        ultrawarm: false,
        natural: false,
        piglin_safe: false,
        respawn_anchor_works: false,
        bed_works: false,
        has_raids: false,
        has_skylight: false,
        has_ceiling: true,
        coordinate_scale: 1.0,
        ambient_light: 0.08,
        fixed_time: 18000,
        logical_height: 384,
        effects: 'minecraft:the_nether',
        infiniburn: '#minecraft:infiniburn_overworld',
        min_y: -64,
        height: 384,
        monster_spawn_light_level: 7,
        monster_spawn_block_light_limit: 0,
      },
      null,
      2
    ),
  });

  // Configured features (посилаються на ModFeatures)
  for (const featureId of [
    'geotree_feature',
    'cavern_flora_feature',
    'crystal_cluster_feature',
    'slate_stalagmite_feature',
    'cavern_trap_patch_feature',
    'bunker_ruins_feature',
    'water_pool_feature',
    'bedrock_platform_feature',
    'cavern_geology_patch_feature',
    'wooden_scaffolding_feature',
  ]) {
    files.push({
      path: `src/main/resources/data/mine_cu/worldgen/configured_feature/${featureId}.json`,
      language: 'json',
      category: 'worldgen',
      content: JSON.stringify(
        {
          type: `mine_cu:${featureId}`,
          config: {},
        },
        null,
        2
      ),
    });
  }

  // Placed features
  const placedFeatureDefs: Array<{ id: string; feature: string; placement: Array<Record<string, unknown>> }> = [
    {
      id: 'bedrock_platform',
      feature: 'mine_cu:bedrock_platform_feature',
      placement: [{ type: 'minecraft:biome' }],
    },
    {
      id: 'wooden_scaffolding',
      feature: 'mine_cu:wooden_scaffolding_feature',
      placement: [
        { type: 'minecraft:count', count: 2 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'cavern_geology_patch',
      feature: 'mine_cu:cavern_geology_patch_feature',
      placement: [
        { type: 'minecraft:count', count: 6 },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'bunker_ruins_common',
      feature: 'mine_cu:bunker_ruins_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 3 },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'bunker_ruins_rare',
      feature: 'mine_cu:bunker_ruins_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 6 },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'water_pool',
      feature: 'mine_cu:water_pool_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 6 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'slate_stalagmite',
      feature: 'mine_cu:slate_stalagmite_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 2 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'slate_stalagmite_dense',
      feature: 'mine_cu:slate_stalagmite_feature',
      placement: [
        { type: 'minecraft:count', count: 2 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'crystal_cluster',
      feature: 'mine_cu:crystal_cluster_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 5 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'crystal_cluster_dense',
      feature: 'mine_cu:crystal_cluster_feature',
      placement: [
        { type: 'minecraft:count', count: 2 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'cavern_trap_patch',
      feature: 'mine_cu:cavern_trap_patch_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 4 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'cavern_trap_patch_dense',
      feature: 'mine_cu:cavern_trap_patch_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 2 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'geotree_dense',
      feature: 'mine_cu:geotree_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 6 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'geotree_rare',
      feature: 'mine_cu:geotree_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 14 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'cavern_flora',
      feature: 'mine_cu:cavern_flora_feature',
      placement: [
        { type: 'minecraft:rarity_filter', chance: 3 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
    {
      id: 'cavern_flora_dense',
      feature: 'mine_cu:cavern_flora_feature',
      placement: [
        { type: 'minecraft:count', count: 1 },
        { type: 'minecraft:in_square' },
        { type: 'minecraft:biome' },
      ],
    },
  ];

  for (const pf of placedFeatureDefs) {
    files.push({
      path: `src/main/resources/data/mine_cu/worldgen/placed_feature/${pf.id}.json`,
      language: 'json',
      category: 'worldgen',
      content: JSON.stringify(
        {
          feature: pf.feature,
          placement: pf.placement,
        },
        null,
        2
      ),
    });
  }

  // Custom noise definitions for Layer 1 swiss-cheese pockets, connecting tunnels, horizontal terraces, and subtle wall variation
  const layerOneNoiseDefs: Array<{ id: string; firstOctave: number; amplitudes: number[] }> = [
    { id: 'abyss_chambers', firstOctave: -5, amplitudes: [1.0, 0.45] },
    { id: 'abyss_tunnels_a', firstOctave: -5, amplitudes: [1.0, 0.4] },
    { id: 'abyss_tunnels_b', firstOctave: -5, amplitudes: [1.0, 0.4] },
    { id: 'abyss_strata', firstOctave: -5, amplitudes: [1.0, 0.35] },
    { id: 'abyss_cliffs', firstOctave: -6, amplitudes: [1.0, 0.4] },
  ];

  for (const nd of layerOneNoiseDefs) {
    files.push({
      path: `src/main/resources/data/mine_cu/worldgen/noise/${nd.id}.json`,
      language: 'json',
      category: 'worldgen',
      content: JSON.stringify(
        {
          firstOctave: nd.firstOctave,
          amplitudes: nd.amplitudes,
        },
        null,
        2
      ),
    });
  }

  files.push({
    path: 'src/main/resources/data/mine_cu/tags/block/cavern_replaceable.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        values: [
          'mine_cu:cavern_slate',
          'mine_cu:cracked_cavern_slate',
          'mine_cu:overgrown_slate',
          'mine_cu:bunker_concrete',
          'mine_cu:mossy_bunker_concrete',
          'mine_cu:mossy_slate_bricks',
          'minecraft:dirt',
          'minecraft:coarse_dirt',
          'minecraft:clay',
          'minecraft:gravel',
          'minecraft:tuff',
          'minecraft:stone',
          'minecraft:deepslate',
        ],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/configured_carver/abyss_cave.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:cave',
        config: {
          probability: 0.11,
          replaceable: '#mine_cu:cavern_replaceable',
          y: {
            type: 'minecraft:uniform',
            min_inclusive: { absolute: -50 },
            max_inclusive: { absolute: 295 },
          },
          lava_level: { above_bottom: 0 },
          horizontal_radius_multiplier: {
            type: 'minecraft:uniform',
            min_inclusive: 0.85,
            max_exclusive: 1.35,
          },
          vertical_radius_multiplier: {
            type: 'minecraft:uniform',
            min_inclusive: 0.65,
            max_exclusive: 1.05,
          },
          floor_level: {
            type: 'minecraft:uniform',
            min_inclusive: -0.75,
            max_exclusive: -0.35,
          },
          yScale: {
            type: 'minecraft:uniform',
            min_inclusive: 0.25,
            max_exclusive: 0.55,
          },
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/configured_carver/abyss_cliff_chasm.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'minecraft:canyon',
        config: {
          probability: 0.0,
          y: {
            type: 'minecraft:uniform',
            min_inclusive: { absolute: -46 },
            max_inclusive: { absolute: 292 },
          },
          yScale: 1.0,
          lava_level: { above_bottom: 0 },
          replaceable: '#mine_cu:cavern_replaceable',
          vertical_rotation: {
            type: 'minecraft:uniform',
            min_inclusive: -0.1,
            max_exclusive: 0.1,
          },
          shape: {
            distance_factor: {
              type: 'minecraft:uniform',
              min_inclusive: 0.75,
              max_exclusive: 1.0,
            },
            horizontal_radius_factor: {
              type: 'minecraft:uniform',
              min_inclusive: 0.75,
              max_exclusive: 1.0,
            },
            thickness: {
              type: 'minecraft:trapezoid',
              min: 0.4,
              max: 2.5,
              plateau: 1.0,
            },
            vertical_radius_center_factor: 0.0,
            vertical_radius_default_factor: 0.8,
            width_smoothness: 3,
          },
        },
      },
      null,
      2
    ),
  });

  const createLayerOneBiome = (
    skyColor: number,
    fogColor: number,
    waterColor: number,
    grassColor: number,
    undergroundStructures: string[],
    undergroundDecorations: string[],
    vegetalDecorations: string[]
  ) => ({
    has_precipitation: false,
    temperature: 0.4,
    downfall: 0.6,
    effects: {
      sky_color: skyColor,
      fog_color: fogColor,
      water_color: waterColor,
      water_fog_color: 1252369,
      grass_color: grassColor,
      foliage_color: 3098913,
      music: {
        sound: 'mine_cu:music.layers',
        min_delay: 600,
        max_delay: 2400,
        replace_current_music: false,
      },
    },
    spawners: {
      ambient: [],
      axolotls: [],
      creature: [],
      misc: [],
      monster: [],
      underground_water_creature: [],
      water_ambient: [],
      water_creature: [],
    },
    spawn_costs: {},
    carvers: {
      air: ['mine_cu:abyss_cave'],
    },
    features: [
      [],
      [],
      [],
      undergroundStructures,
      [],
      [],
      ['mine_cu:cavern_geology_patch'],
      undergroundDecorations,
      [],
      vegetalDecorations,
      [],
    ],
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/biome/overgrown_cavern.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      createLayerOneBiome(
        1119507,
        1383191,
        2770224,
        3624744,
        ['mine_cu:bedrock_platform', 'mine_cu:bunker_ruins_rare', 'mine_cu:wooden_scaffolding'],
        ['mine_cu:water_pool', 'mine_cu:slate_stalagmite', 'mine_cu:crystal_cluster', 'mine_cu:cavern_trap_patch'],
        ['mine_cu:geotree_dense', 'mine_cu:cavern_flora_dense']
      ),
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/biome/slate_chasm.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      createLayerOneBiome(
        987155,
        1184276,
        2438448,
        2765352,
        ['mine_cu:bedrock_platform', 'mine_cu:bunker_ruins_rare', 'mine_cu:wooden_scaffolding'],
        ['mine_cu:water_pool', 'mine_cu:slate_stalagmite_dense', 'mine_cu:cavern_trap_patch_dense'],
        ['mine_cu:geotree_rare', 'mine_cu:cavern_flora']
      ),
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/biome/bunker_ruins.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      createLayerOneBiome(
        1250068,
        1513241,
        2635824,
        3160620,
        ['mine_cu:bedrock_platform', 'mine_cu:bunker_ruins_common', 'mine_cu:wooden_scaffolding'],
        ['mine_cu:water_pool', 'mine_cu:cavern_trap_patch'],
        ['mine_cu:geotree_rare', 'mine_cu:cavern_flora']
      ),
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/biome/crystal_depths.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      createLayerOneBiome(
        920346,
        1183526,
        2246218,
        2637878,
        ['mine_cu:bedrock_platform', 'mine_cu:bunker_ruins_rare', 'mine_cu:wooden_scaffolding'],
        ['mine_cu:water_pool', 'mine_cu:slate_stalagmite', 'mine_cu:crystal_cluster_dense', 'mine_cu:cavern_trap_patch'],
        ['mine_cu:geotree_rare', 'mine_cu:cavern_flora']
      ),
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/noise_settings/layer_one_noise.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        sea_level: -46,
        disable_mob_generation: false,
        aquifers_enabled: false,
        ore_veins_enabled: false,
        legacy_random_source: false,
        default_block: {
          Name: 'mine_cu:cavern_slate',
        },
        default_fluid: {
          Name: 'minecraft:water',
          Properties: {
            level: '0',
          },
        },
        noise: {
          min_y: -64,
          height: 384,
          size_horizontal: 1,
          size_vertical: 2,
        },
        noise_router: {
          barrier: 0,
          fluid_level_floodedness: 0,
          fluid_level_spread: 0,
          lava: 0,
          temperature: {
            type: 'minecraft:noise',
            noise: 'minecraft:temperature',
            xz_scale: 0.45,
            y_scale: 0.0,
          },
          vegetation: {
            type: 'minecraft:noise',
            noise: 'minecraft:vegetation',
            xz_scale: 0.45,
            y_scale: 0.0,
          },
          continents: 0,
          erosion: 0,
          depth: 0,
          ridges: 0,
          initial_density_without_jaggedness: 0,
          final_density: {
            type: 'minecraft:add',
            argument1: {
              type: 'minecraft:y_clamped_gradient',
              from_y: -63,
              to_y: -48,
              from_value: 2.5,
              to_value: 0.0,
            },
            argument2: {
              type: 'minecraft:add',
              argument1: {
                type: 'minecraft:y_clamped_gradient',
                from_y: 292,
                to_y: 314,
                from_value: 0.0,
                to_value: 2.5,
              },
              argument2: {
                type: 'minecraft:add',
                argument1: {
                  type: 'minecraft:mul',
                  argument1: 0.22,
                  argument2: {
                    type: 'minecraft:noise',
                    noise: 'mine_cu:abyss_strata',
                    xz_scale: 0.35,
                    y_scale: 1.75,
                  },
                },
                argument2: {
                  type: 'minecraft:add',
                  argument1: {
                    type: 'minecraft:mul',
                    argument1: 0.08,
                    argument2: {
                      type: 'minecraft:noise',
                      noise: 'mine_cu:abyss_cliffs',
                      xz_scale: 1.2,
                      y_scale: 1.2,
                    },
                  },
                  argument2: {
                    type: 'minecraft:min',
                    argument1: {
                      type: 'minecraft:add',
                      argument1: 0.24,
                      argument2: {
                        type: 'minecraft:mul',
                        argument1: 1.25,
                        argument2: {
                          type: 'minecraft:noise',
                          noise: 'mine_cu:abyss_chambers',
                          xz_scale: 1.05,
                          y_scale: 1.55,
                        },
                      },
                    },
                    argument2: {
                      type: 'minecraft:add',
                      argument1: -0.13,
                      argument2: {
                        type: 'minecraft:mul',
                        argument1: 1.45,
                        argument2: {
                          type: 'minecraft:max',
                          argument1: {
                            type: 'minecraft:abs',
                            argument: {
                              type: 'minecraft:noise',
                              noise: 'mine_cu:abyss_tunnels_a',
                              xz_scale: 0.95,
                              y_scale: 1.35,
                            },
                          },
                          argument2: {
                            type: 'minecraft:abs',
                            argument: {
                              type: 'minecraft:noise',
                              noise: 'mine_cu:abyss_tunnels_b',
                              xz_scale: 0.95,
                              y_scale: 1.35,
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          vein_toggle: 0,
          vein_ridged: 0,
          vein_gap: 0,
        },
        spawn_target: [],
        surface_rule: {
          type: 'minecraft:sequence',
          sequence: [
            {
              type: 'minecraft:condition',
              if_true: {
                type: 'minecraft:vertical_gradient',
                random_name: 'minecraft:bedrock_floor',
                true_at_and_below: { above_bottom: 1 },
                false_at_and_above: { above_bottom: 4 },
              },
              then_run: {
                type: 'minecraft:block',
                result_state: { Name: 'minecraft:bedrock' },
              },
            },
            {
              type: 'minecraft:condition',
              if_true: {
                type: 'minecraft:not',
                invert: {
                  type: 'minecraft:vertical_gradient',
                  random_name: 'minecraft:bedrock_roof',
                  true_at_and_below: { below_top: 4 },
                  false_at_and_above: { below_top: 0 },
                },
              },
              then_run: {
                type: 'minecraft:block',
                result_state: { Name: 'minecraft:bedrock' },
              },
            },
            {
              type: 'minecraft:condition',
              if_true: {
                type: 'minecraft:stone_depth',
                offset: 0,
                surface_type: 'floor',
                add_surface_depth: false,
                secondary_depth_range: 0,
              },
              then_run: {
                type: 'minecraft:sequence',
                sequence: [
                  {
                    type: 'minecraft:condition',
                    if_true: {
                      type: 'minecraft:biome',
                      biome_is: ['mine_cu:overgrown_cavern'],
                    },
                    then_run: {
                      type: 'minecraft:condition',
                      if_true: {
                        type: 'minecraft:noise_threshold',
                        noise: 'minecraft:vegetation',
                        min_threshold: 0.28,
                        max_threshold: 2.0,
                      },
                      then_run: {
                        type: 'minecraft:block',
                        result_state: { Name: 'mine_cu:overgrown_slate' },
                      },
                    },
                  },
                  {
                    type: 'minecraft:condition',
                    if_true: {
                      type: 'minecraft:biome',
                      biome_is: ['mine_cu:bunker_ruins'],
                    },
                    then_run: {
                      type: 'minecraft:block',
                      result_state: { Name: 'mine_cu:bunker_concrete' },
                    },
                  },
                  {
                    type: 'minecraft:condition',
                    if_true: {
                      type: 'minecraft:biome',
                      biome_is: ['mine_cu:slate_chasm'],
                    },
                    then_run: {
                      type: 'minecraft:block',
                      result_state: { Name: 'mine_cu:cracked_cavern_slate' },
                    },
                  },
                  {
                    type: 'minecraft:block',
                    result_state: { Name: 'mine_cu:cavern_slate' },
                  },
                ],
              },
            },
            {
              type: 'minecraft:block',
              result_state: { Name: 'mine_cu:cavern_slate' },
            },
          ],
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/dimension/layer_one.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'mine_cu:layer_one',
        generator: {
          type: 'minecraft:noise',
          settings: 'mine_cu:layer_one_noise',
          biome_source: {
            type: 'minecraft:multi_noise',
            biomes: [
              {
                biome: 'mine_cu:overgrown_cavern',
                parameters: {
                  temperature: -0.45,
                  humidity: 0.45,
                  continentalness: 0.0,
                  erosion: 0.0,
                  depth: 0.0,
                  weirdness: 0.0,
                  offset: 0.0,
                },
              },
              {
                biome: 'mine_cu:slate_chasm',
                parameters: {
                  temperature: 0.45,
                  humidity: -0.45,
                  continentalness: 0.0,
                  erosion: 0.0,
                  depth: 0.0,
                  weirdness: 0.0,
                  offset: 0.0,
                },
              },
              {
                biome: 'mine_cu:bunker_ruins',
                parameters: {
                  temperature: -0.45,
                  humidity: -0.45,
                  continentalness: 0.0,
                  erosion: 0.0,
                  depth: 0.0,
                  weirdness: 0.0,
                  offset: 0.0,
                },
              },
              {
                biome: 'mine_cu:crystal_depths',
                parameters: {
                  temperature: 0.45,
                  humidity: 0.45,
                  continentalness: 0.0,
                  erosion: 0.0,
                  depth: 0.0,
                  weirdness: 0.0,
                  offset: 0.0,
                },
              },
            ],
          },
        },
      },
      null,
      2
    ),
  });

  // 12. Layer 0 Void Dimension + Custom Structure Folder (1.21.1 format)
  files.push({
    path: 'src/main/resources/data/mine_cu/dimension_type/layer_zero.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        ultrawarm: false,
        natural: false,
        piglin_safe: false,
        respawn_anchor_works: false,
        bed_works: false,
        has_raids: false,
        has_skylight: false,
        has_ceiling: false,
        coordinate_scale: 1.0,
        ambient_light: 0.12,
        fixed_time: 18000,
        logical_height: 256,
        effects: 'minecraft:the_end',
        infiniburn: '#minecraft:infiniburn_overworld',
        min_y: 0,
        height: 256,
        monster_spawn_light_level: 0,
        monster_spawn_block_light_limit: 0,
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/worldgen/biome/layer_zero_void.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        has_precipitation: false,
        temperature: 0.5,
        downfall: 0.0,
        effects: {
          sky_color: 328968,
          fog_color: 328968,
          water_color: 4159204,
          water_fog_color: 329011,
          music: {
            sound: 'mine_cu:music.layers',
            min_delay: 600,
            max_delay: 2400,
            replace_current_music: false,
          },
        },
        spawners: {
          ambient: [],
          axolotls: [],
          creature: [],
          misc: [],
          monster: [],
          underground_water_creature: [],
          water_ambient: [],
          water_creature: [],
        },
        spawn_costs: {},
        carvers: {},
        features: [[], [], [], [], [], [], [], [], [], [], []],
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/dimension/layer_zero.json',
    language: 'json',
    category: 'worldgen',
    content: JSON.stringify(
      {
        type: 'mine_cu:layer_zero',
        generator: {
          type: 'minecraft:flat',
          settings: {
            biome: 'mine_cu:layer_zero_void',
            lakes: false,
            features: false,
            layers: [],
            structure_overrides: [],
          },
        },
      },
      null,
      2
    ),
  });

  files.push({
    path: 'src/main/resources/data/mine_cu/structure/.gitkeep',
    language: 'properties',
    category: 'worldgen',
    content: `# Put your Structure Block export here as: layer_zero_lab.nbt\n`,
  });

  return files;
}
