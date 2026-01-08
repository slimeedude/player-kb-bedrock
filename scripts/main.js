import { world, Player, EntityHealthComponent } from '@minecraft/server';
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { getPlayerCPS } from "thirdparty/cps";

const defaultKb = 0.37;

const defaultOptions = {
  verticalKbOffset: 0,
  horizontalKb: 0,
  verticalIm: 0.32,
  horizontalIm: 0.24,
  kbMode: 1,
  clearVelocity: true,
  cancelSprintKb: true,
  kbEnabled: true,
  cpsCounter: true,
  hpCounter: true,
};

let options = {};

if (world.getDynamicProperty("knockback_options") === undefined) {
  world.setDynamicProperty("knockback_options", JSON.stringify(defaultOptions));
      options = Object.assign({}, defaultOptions);
} else {
  options = JSON.parse(world.getDynamicProperty("knockback_options"));
};

function saveOptions() {
  world.setDynamicProperty("knockback_options", JSON.stringify(options));
};

function subtitle(msg, player) {
  return player.runCommandAsync(`titleraw @s actionbar {"rawtext":[{"text":"${msg}"}]}`);
};

function message(msg, player) {
  return player.runCommandAsync(`tellraw @s {"rawtext":[{"text":"${msg}"}]}`);
};

world.afterEvents.entityHitEntity.subscribe(({ hitEntity, damagingEntity }) => { // experimental
  if (options.cancelSprintKb) {
    const hitDate = damagingEntity.getDynamicProperty("hit_date");
    if (hitDate > Date.now() - 750 && damagingEntity.isSprinting) {
      const dx = hitEntity.location.x - damagingEntity.location.x;
      const dz = hitEntity.location.z - damagingEntity.location.z;
      const magnitude = Math.sqrt(dx * dx + dz * dz); if (magnitude == 0) return;
      const dirX = dx / magnitude; const dirZ = dz / magnitude;
      hitEntity.applyImpulse({ x: -dirX * 0.22, y: 0, z: -dirZ * 0.22});
    }
  }
});

world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
  damageSource.damagingEntity.setDynamicProperty("hit_date", Date.now()); // experimental
  const damagingEntity = damageSource.damagingEntity;
  if (damagingEntity) {
    let health = hurtEntity.getComponent(EntityHealthComponent.componentId);
    if (options.cpsCounter || options.hpCounter) {
      subtitle(
        (options.cpsCounter ? `§aCPS§e: §b${getPlayerCPS(damagingEntity)}` : '') +
        ((options.hpCounter&&options.cpsCounter) ? '§e, ' : '') +
        (options.hpCounter ? `§dTarget Health§e: §c${health.currentValue.toFixed(1)}` : ''),
        damagingEntity);
    };

    if (options.kbEnabled) {
      const dx = hurtEntity.location.x - damagingEntity.location.x;
      const dz = hurtEntity.location.z - damagingEntity.location.z;
      const magnitude = Math.sqrt(dx * dx + dz * dz); if (magnitude == 0) return;
      const dirX = dx / magnitude; const dirZ = dz / magnitude;

      if (options.kbMode == 0) {
        if (options.clearVelocity) {
          hurtEntity.clearVelocity();
          hurtEntity.applyKnockback(dirX, dirZ, options.horizontalKb, defaultKb + options.verticalKbOffset);
        } else {
          hurtEntity.applyKnockback(dirX, dirZ, options.horizontalKb, defaultKb + options.verticalKbOffset);
        }
      }

      if (options.kbMode == 1) {
        if (options.clearVelocity) {
          hurtEntity.clearVelocity();
          hurtEntity.applyImpulse({ x: dirX * options.horizontalIm, y: options.verticalIm, z: dirZ * options.horizontalIm});
        } else {
          hurtEntity.applyImpulse({ x: dirX * options.horizontalIm, y: options.verticalIm, z: dirZ * options.horizontalIm});
        }
      }

    };
  }
});

function toggleCpsCounter(source) {
    options.cpsCounter = !options.cpsCounter;
  if (options.cpsCounter) {
    message('§e[§cKB§e]§a CPS counter has been enabled§e.§r', source);
  } else {
    message('§e[§cKB§e]§c CPS counter has been disabled§e.§r', source);
  }
};

function toggleHealthCounter(source) {
    options.hpCounter = !options.hpCounter;
  if (options.hpCounter) {
    message('§e[§cKB§e]§a Target health will be shown§e.§r', source);
  } else {
    message('§e[§cKB§e]§c Target health won\'t be shown§e.§r', source);
  }
};

function toggleClearVelocity(source) {
  options.clearVelocity = !options.clearVelocity;
  if (options.clearVelocity) {
    message('§e[§cKB§e]§a Target entity\'s velocity will be cleared before applying knockback§e.§r', source);
  } else {
    message('§e[§cKB§e]§c Target entity\'s velocity won\'t be cleared before applying knockback§e.§r', source);
  }
};

function toggleKnockback(source) {
  options.kbEnabled = !options.kbEnabled;
  if (options.kbEnabled) {
    message('§e[§cKB§e]§a Knockback has been enabled§e.§r', source);
  } else {
    message('§e[§cKB§e]§c Knockback has been disabled§e.§r', source);
  }
};

function toggleCancelVelocity(source) {
  options.cancelSprintKb = !options.cancelSprintKb;
  if (options.cancelSprintKb) {
    message('§e[§cKB§e]§a Knockback will be decreased while sprinting§e.§r', source);
  } else {
    message('§e[§cKB§e]§c Knockback won\'t be decreased while sprinting§e.§r', source);
  }
};

world.afterEvents.itemUse.subscribe(data => {
  const source = data.source
  if (!(source instanceof Player)) return;

  const optionsGui = new ActionFormData();
  optionsGui.title('§bKnockback Settings');
  optionsGui.body('§fActions:');
  optionsGui.button(`§dKnockback§e:§l ${options.kbEnabled ? '§aenabled' : '§cdisabled'}`);
  optionsGui.button(`§dCPS counter§e:§l ${options.cpsCounter ? '§aenabled' : '§cdisabled'}`);
  optionsGui.button(`§dShow target health§e:§l ${options.hpCounter ? '§ayes' : '§cno'}`);
  optionsGui.button(`§dClear velocity§e:§l ${options.clearVelocity ? '§ayes' : '§cno'}`);
  optionsGui.button(`§dCancel KB while sprinting§e:§l ${options.cancelSprintKb ? '§ayes' : '§cno'}`);
  optionsGui.button('§eChange knockback mode...');
  optionsGui.button('§eConfigure knockback values...');
  optionsGui.button('§cReset to defaults');

  if (data.itemStack.typeId === 'kb:knockback_settings') optionsGui.show(source).then(result => {

    if (result.selection === 0) toggleKnockback(source);

    if (result.selection === 1) toggleCpsCounter(source);

    if (result.selection === 2) toggleHealthCounter(source);

    if (result.selection === 3) toggleClearVelocity(source);

    if (result.selection === 4) toggleCancelVelocity(source);

    if (result.selection === 5) {
      const knockbackGui = new ActionFormData();
      knockbackGui.title('§bKnockback Settings');
      knockbackGui.body('§fModes:');
      knockbackGui.button('§dKnockback');
      knockbackGui.button('§dImpulse');

      knockbackGui.show(source).then(result => {
        if (result.selection === 0) {
          options.kbMode = result.selection;
          message(`§e[§cKB§e]§a Knockback mode§e: §dKnockback§e.§r`, source);
        };
        if (result.selection === 1) {
          options.kbMode = result.selection;
          message(`§e[§cKB§e]§a Knockback mode§e: §dImpulse§e.§r`, source);
        };
        saveOptions();
      });
    };

    if (result.selection === 6) {
      const knockbackGui = new ModalFormData();
      knockbackGui.title('§bKnockback Settings');
      knockbackGui.slider('Vertical Knockback', -10, 100, 1, Math.floor(options.verticalKbOffset*100));
      knockbackGui.slider('Horizontal Knockback', 0, 100, 1, Math.floor(options.horizontalKb*100));
      knockbackGui.slider('Vertical Impulse', 0, 50, 1, Math.floor(options.verticalIm*100));
      knockbackGui.slider('Horizontal Impulse', 0, 50, 1, Math.floor(options.horizontalIm*100));

      knockbackGui.show(source).then(result => {
        if (result.canceled) return;
        options.verticalKbOffset = result.formValues[0] / 100;
        options.horizontalKb = result.formValues[1] / 100;
        options.verticalIm = result.formValues[2] / 100;
        options.horizontalIm = result.formValues[3] / 100;
        saveOptions();
      });
    };

    if (result.selection === 7) {
      options = Object.assign({}, defaultOptions);
      world.setDynamicProperty("knockback_options", JSON.stringify(defaultOptions));
      message('§e[§cKB§e] §cAll options were reset to defaults§e.', source);
    };
  saveOptions();
  });
});

// @slimeedude aka Amin MT. > The code is getting messy :sob:
