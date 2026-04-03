import { screenUtils } from "../utils/screen-utils.js";
import { isProductionBuild } from "../config/game-config.js";
import { HealthMeter } from "./ui/HealthMeter.js";
import { PauseButton } from "./ui/PauseButton.js";
import { ManaMeter } from "./ui/ManaMeter.js";
import { TopContainer } from "./ui/TopContainer.js";
import { BottomContainer } from "./ui/BottomContainer.js";
import { SideFrameContainer } from "./ui/SideFrameContainer.js";
import { SurviveTheZombies } from "./ui/SurviveTheZombies.js";
import { Logo } from "./ui/Logo.js";
import { PlayButton } from "./ui/PlayButton.js";
import { FailScreen } from "./ui/FailScreen.js";
import { BallsCounter } from "./ui/BallsCounter.js";
import { versionsConfig } from "../config/game-config.js";
import { soundManager } from "../managers/sound-manager.js";
import { RewardsScreen } from "./ui/RewardsScreen.js";
import { eventBus, events } from "./events/eventBus.js";

export class UIManager {
    constructor(scene) {
        this.scene = scene;
        this.instructionsText = null;
        this.baseDepth = 14;
        this.topContainer = null;
        this.bottomContainer = null;
        this.sideFrameContainer = null;
        this.surviveTheZombies = null;
        this.pauseButton = null;
        this.logo = null;
        this.playButton = null;
        this.failScreen = null;
        this.ballsCounter = null;
        this.rewardsScreen = null;
    }

    create() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.sideFrameContainer = new SideFrameContainer(this.scene, this.baseDepth);
        this.sideFrameContainer.create();

        this.topContainer = new TopContainer(this.scene, this.baseDepth);
        this.topContainer.create();

        this.bottomContainer = new BottomContainer(this.scene, this.baseDepth);
        this.bottomContainer.create(centerX, centerY);

        // this.healthMeter = new HealthMeter(this.scene, centerX, centerY + 320, this.baseDepth);

        // this.manaMeter = new ManaMeter(this.scene, centerX, centerY + 347, this.baseDepth);

        this.setHealth(1.0, false);

        if (!versionsConfig.showHealthMeter) {
            this.hideHealthMeter();
        }
        if (!versionsConfig.showManaMeter && this.manaMeter) {
            this.manaMeter.hide();
        }

        this.setupMeterTestControls();

        this.logo = new Logo(this.scene);
        this.logo.create();

        this.playButton = new PlayButton(this.scene, {
            playNowButtonBottomCenter: versionsConfig.playNowButtonBottomCenter,
        });
        this.playButton.create();

        // this.surviveTheZombies = new SurviveTheZombies(this.scene);
        // this.surviveTheZombies.create();

        this.failScreen = new FailScreen(this.scene);
        this.failScreen.create();

        this.rewardsScreen = new RewardsScreen(this.scene);
        this.rewardsScreen.create();

        this.ballsCounter = new BallsCounter(this.scene, this.baseDepth);
        this.ballsCounter.create();

        if (!isProductionBuild) {
            this.pauseButton = new PauseButton(this.scene, this.baseDepth);
            this.pauseButton.create();
        }

    }

    showSurviveTheZombies(fadeDuration = 500) {
        if (this.surviveTheZombies) {
            this.surviveTheZombies.show(fadeDuration);
        }
    }

    hideSurviveTheZombies(fadeDuration = 500) {
        if (this.surviveTheZombies) {
            this.surviveTheZombies.hide(fadeDuration);
        }
    }

    showFailScreen(fadeDuration = 300, options = {}) {
        const { playPunkoDieAnimation = true, playPoofSound = true } = options;
        if (playPunkoDieAnimation) {
            this.scene?.punko?.playDieAnimation?.();
        }
        if (this.failScreen) {
            if (playPoofSound) {
                // soundManager.playSound("sfx/fail/poof-vanish-1");
            }
            this.failScreen.show(fadeDuration);
        }
    }

    hideFailScreen(fadeDuration = 300) {
        if (this.failScreen) {
            this.failScreen.hide(fadeDuration);
        }
    }

    showRewardsScreen(fadeDuration = 300, options = {}) {
        const { pauseGame = true } = options;
        if (pauseGame && this.scene) {
            this.scene.isPaused = true;
            eventBus.emit(events.game.gamePaused);
        }
        this.rewardsScreen?.show?.(fadeDuration);
    }

    hideRewardsScreen(fadeDuration = 300, options = {}) {
        const { resumeGame = false } = options;
        this.rewardsScreen?.hide?.(fadeDuration);
        if (resumeGame && this.scene) {
            this.scene.isPaused = false;
            eventBus.emit(events.game.gameUnpaused);
        }
    }

    setRemainingBalls(count) {
        this.ballsCounter?.setCount?.(count);
    }

    showRemainingBallsGain(amount) {
        this.ballsCounter?.showGain?.(amount);
    }

    setHealth(percentage, animate = true) {
        if (this.healthMeter) {
            this.healthMeter.setFill(percentage, animate);
        }
    }

    showHealthMeter() {
        if (this.healthMeter) {
            this.healthMeter.show();
        }
    }

    hideHealthMeter() {
        if (this.healthMeter) {
            this.healthMeter.hide();
        }
    }

    setMana(percentage, animate = true) {
        if (this.manaMeter) {
            this.manaMeter.setFill(percentage, animate);
        }
    }

    stopManaRecharging() {
        if (this.manaMeter) {
            this.manaMeter.stopAutoFill();
        }
    }

    setupMeterTestControls() {
        return;
    }

    layout() {
        if (this.sideFrameContainer) {
            this.sideFrameContainer.layout();
        }

        if (this.topContainer) {
            this.topContainer.layout();
        }

        if (this.bottomContainer) {
            this.bottomContainer.layout();
        }

        if (this.logo) {
            this.logo.layout();
        }

        if (this.playButton) {
            this.playButton.layout();
        }

        if (this.pauseButton) {
            this.pauseButton.layout();
        }
        this.ballsCounter?.layout?.();
    }
}
