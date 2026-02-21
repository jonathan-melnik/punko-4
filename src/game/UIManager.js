import { screenUtils } from "../utils/screen-utils.js";
import { isProductionBuild } from "../config/game-config.js";
import { HealthMeter } from "./ui/HealthMeter.js";
import { PauseButton } from "./ui/PauseButton.js";
import { ManaMeter } from "./ui/ManaMeter.js";
import { TopContainer } from "./ui/TopContainer.js";
import { BottomContainer } from "./ui/BottomContainer.js";
import { SurviveTheZombies } from "./ui/SurviveTheZombies.js";
import { Logo } from "./ui/Logo.js";
import { PlayButton } from "./ui/PlayButton.js";
import { RetryScreen } from "./ui/RetryScreen.js";
import { YouWinScreen } from "./ui/YouWinScreen.js";
import { FailScreen } from "./ui/FailScreen.js";
import { WinScreen } from "./ui/WinScreen.js";
import { RewardsScreen } from "./ui/RewardsScreen.js";

export class UIManager {
    constructor(scene) {
        this.scene = scene;
        this.instructionsText = null;
        this.tapCountText = null;
        this.congratsContainer = null;
        this.congratsOverlay = null;
        this.congratsTitle = null;
        this.congratsSubtitle = null;
        this.baseDepth = 12;
        this.topContainer = null;
        this.bottomContainer = null;
        this.surviveTheZombies = null;
        this.coinsMeter = null;
        this.killsMeter = null;
        this.pauseButton = null;
        this.logo = null;
        this.playButton = null;
        this.timeMeter = null;
        this.retryScreen = null;
        this.youWinScreen = null;
        this.failScreen = null;
        this.winScreen = null;
        this.rewardsScreen = null;
    }

    create() {
        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        this.topContainer = new TopContainer(this.scene, this.baseDepth);
        this.topContainer.create();

        this.bottomContainer = new BottomContainer(this.scene, this.baseDepth + 2);
        this.bottomContainer.create(centerX, centerY);

        // this.coinsMeter = new CoinsMeter(this.scene, centerX + 120, centerY - 330, this.baseDepth);
        // this.coinsMeter.create();

        // this.killsMeter = new KillsMeter(this.scene, centerX - 120, centerY - 329, this.baseDepth);
        // this.killsMeter.create();

        // this.timeMeter = new TimeMeter(this.scene, centerX, centerY - 340, this.baseDepth, 240);
        // this.timeMeter.create();

        this.healthMeter = new HealthMeter(this.scene, centerX, centerY + 320, this.baseDepth);

        this.manaMeter = new ManaMeter(this.scene, centerX, centerY + 347, this.baseDepth);

        // this.levelMeter = new LevelMeter(this.scene, centerX - 42, centerY - 294, this.baseDepth);
        // this.levelMeter.create();

        this.setHealth(1.0, false);

        this.setupMeterTestControls();

        this.logo = new Logo(this.scene);
        this.logo.create();

        this.playButton = new PlayButton(this.scene);
        this.playButton.create();

        this.surviveTheZombies = new SurviveTheZombies(this.scene);
        this.surviveTheZombies.create();

        this.retryScreen = new RetryScreen(this.scene);

        this.youWinScreen = new YouWinScreen(this.scene);

        this.failScreen = new FailScreen(this.scene);
        this.failScreen.create();

        this.winScreen = new WinScreen(this.scene);
        this.winScreen.create();

        this.rewardsScreen = new RewardsScreen(this.scene);
        this.rewardsScreen.create();

        if (!isProductionBuild) {
            this.pauseButton = new PauseButton(this.scene, this.baseDepth);
            this.pauseButton.create();
        }

        this.updateTapCount(0);
    }

    incrementKills() {
        if (this.killsMeter) {
            this.killsMeter.incrementKills();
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

    showYouWinScreen(fadeDuration = 500) {
        if (this.youWinScreen) {
            if (!this.youWinScreen.created) {
                this.youWinScreen.create();
            }
            this.youWinScreen.show(fadeDuration);
        }
    }

    hideYouWinScreen(fadeDuration = 500) {
        if (this.youWinScreen) {
            this.youWinScreen.hide(fadeDuration);
        }
    }

    showRetryScreen(fadeDuration = 500) {
        if (this.retryScreen) {
            if (!this.retryScreen.created) {
                this.retryScreen.create();
            }
            this.retryScreen.show(fadeDuration);
        }
    }

    hideRetryScreen(fadeDuration = 500) {
        if (this.retryScreen) {
            this.retryScreen.hide(fadeDuration);
        }
    }

    showFailScreen(fadeDuration = 300) {
        if (this.failScreen) {
            this.failScreen.show(fadeDuration);
        }
    }

    hideFailScreen(fadeDuration = 300) {
        if (this.failScreen) {
            this.failScreen.hide(fadeDuration);
        }
    }

    showWinScreen(fadeDuration = 300) {
        if (this.winScreen) {
            this.winScreen.show(fadeDuration);
        }
    }

    hideWinScreen(fadeDuration = 300) {
        if (this.winScreen) {
            this.winScreen.hide(fadeDuration);
        }
    }

    showRewardsScreen(fadeDuration = 300) {
        if (this.rewardsScreen) {
            this.rewardsScreen.show(fadeDuration);
        }
    }

    hideRewardsScreen(fadeDuration = 300) {
        if (this.rewardsScreen) {
            this.rewardsScreen.hide(fadeDuration);
        }
    }

    setRewardsScreenOnContinueCallback(callback) {
        if (this.rewardsScreen) {
            this.rewardsScreen.setOnContinueCallback(callback);
        }
    }

    updateTapCount(remaining) {
        if (this.tapCountText) {
            this.tapCountText.setText(`Taps left: ${remaining}`);
        }
    }

    showWinMessage() {
        if (this.tapCountText) {
            this.tapCountText.setText("All taps complete!");
        }
    }

    showVictoryMessage() {
        if (this.tapCountText) {
            this.tapCountText.setText("Enjoy your victory taps!");
        }
    }

    showCongratulations() {
        if (!this.congratsContainer) return;

        this.congratsContainer.setVisible(true);
        this.congratsContainer.setAlpha(0);

        this.scene.tweens.add({
            targets: this.congratsContainer,
            alpha: 1,
            duration: 200,
        });

        const tweenable = { scale: 1 };
        this.scene.tweens.add({
            targets: tweenable,
            scale: 1.1,
            duration: 240,
            yoyo: true,
            repeat: 2,
            onUpdate: (tween, target, key, current, previous, param) => {
                this.congratsTitle.setScale(current);
            },
        });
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

    setLevel(percentage, animate = true) {
        if (this.levelMeter) {
            this.levelMeter.setFill(percentage, animate);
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

        if (this.youWinScreen) {
            this.youWinScreen.layout();
        }

        if (this.retryScreen) {
            this.retryScreen.layout();
        }

        if (this.pauseButton) {
            this.pauseButton.layout();
        }
    }
}
