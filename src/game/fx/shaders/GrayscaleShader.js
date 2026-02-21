const frag = `
#define SHADER_NAME GRAYSCALE_POST_FX

#ifdef GL_ES
precision mediump float;
#endif

// coordinate from the vertex shader
varying vec2 outTexCoord;
uniform sampler2D uMainSampler;
uniform float uValue;

void main(void) {
    gl_FragColor = texture2D(uMainSampler, outTexCoord);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.2126 * gl_FragColor.r + 0.7152 * gl_FragColor.g + 0.0722 * gl_FragColor.b), uValue);
}
`;

// En este video explica como funcionan los shaders en Phaser 4:
// https://www.youtube.com/watch?v=Icj0eieReSg

export class GrayscaleShader extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
    constructor(manager) {
        super("grayscale", manager, undefined, frag);
    }

    setupUniforms(controller) {
        const programManager = this.programManager;
        programManager.setUniform("uValue", controller.value);
    }
}

export class GrayscaleShaderController extends Phaser.Filters.Controller {
    constructor(camera) {
        super(camera, "grayscale");

        this.value = 0;
    }
}
