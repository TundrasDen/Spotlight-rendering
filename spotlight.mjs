function spotlight(canvas) {
    if (canvas == null) {
        console.log('Canvas parameter missing, checking HTML file for an existing <canvas> tag...');
        canvas = document.querySelector('canvas');
    }
        if (canvas == null) {
            console.log('No canvas element found in HTML file, creating one and appending to body');
            canvas = document.createElement('canvas');
            canvas.width = 800;
            canvas.height = 600;
            document.body.appendChild(canvas);
        }
    const gl = canvas.getContext('webgl2');
    if (!gl) {
        console.error('WebGL 2 not supported');
        return;
    }
    // 1. Fixed Shaders with full Orthographic Positioning & Tinting support
    const vertexShaderSource = `#version 300 es
    in vec2 a_position;
    uniform vec2 u_translation;
    uniform vec2 u_scale;
    uniform vec2 u_resolution;
    out vec2 v_uv;
    void main() {
        v_uv = a_position; // Coordinates double perfectly as raw UV layouts
        vec2 pixelPos = (a_position * u_scale) + u_translation;
        // Convert screen pixel position to standard -1.0 to 1.0 clip space
        vec2 zeroToOne = pixelPos / u_resolution;
        vec2 zeroToTwo = zeroToOne * 2.0;
        vec2 clipSpace = zeroToTwo - 1.0;
        gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1.0); // Flip Y layout axis
    }`;

    const fragmentColorSource = `#version 300 es
    precision highp float; 
    uniform vec4 u_color;
    out vec4 outColor;
    void main() { outColor = u_color; }`;

    const fragmentTextureSource = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_texture;
    uniform vec4 u_tint;
    out vec4 outColor;
    void main() { outColor = texture(u_texture, v_uv) * u_tint; }`;

    // Shader compiler helper
    function createShaderProg(vs, fs) {
        const p = gl.createProgram();
        const compile = (src, type) => {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
            gl.attachShader(p, s);
        };
        compile(vs, gl.VERTEX_SHADER);
        compile(fs, gl.FRAGMENT_SHADER);
        gl.linkProgram(p);
        return p;
    }

    const colorProgram = createShaderProg(vertexShaderSource, fragmentColorSource);
    const textureProgram = createShaderProg(vertexShaderSource, fragmentTextureSource);

    // Look up location indexes for Uniforms
    const colorLocs = {
        trans: gl.getUniformLocation(colorProgram, "u_translation"),
        scale: gl.getUniformLocation(colorProgram, "u_scale"),
        res: gl.getUniformLocation(colorProgram, "u_resolution"),
        color: gl.getUniformLocation(colorProgram, "u_color")
    };

    const texLocs = {
        trans: gl.getUniformLocation(textureProgram, "u_translation"),
        scale: gl.getUniformLocation(textureProgram, "u_scale"),
        res: gl.getUniformLocation(textureProgram, "u_resolution"),
        tex: gl.getUniformLocation(textureProgram, "u_texture"),
        tint: gl.getUniformLocation(textureProgram, "u_tint")
    };

    // 2. Build the shared quad primitive buffer geometry 
    const unitQuadVAO = gl.createVertexArray();
    gl.bindVertexArray(unitQuadVAO);
    const vertices = new Float32Array([
        0.0, 0.0,
        1.0, 0.0,
        0.0, 1.0,
        1.0, 1.0,
    ]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Framework screen viewport attributes
    let currentWidth = canvas.width;
    let currentHeight = canvas.height;

    // Config default transparency blending context
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    function resize(windowWidth, windowHeight) {
        canvas.width = windowWidth;
        canvas.height = windowHeight;
        currentWidth = windowWidth;
        currentHeight = windowHeight;
        gl.viewport(0, 0, windowWidth, windowHeight);
    }

    function clear(clearColour = [0.0, 0.0, 0.0]) { 
        gl.clearColor(clearColour[0], clearColour[1], clearColour[2], 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function drawCube(x, y, w, h, color = [1.0, 0.0, 0.0, 1.0]) {
        gl.useProgram(colorProgram);
        gl.bindVertexArray(unitQuadVAO);

        gl.uniform2f(colorLocs.trans, x, y);
        gl.uniform2f(colorLocs.scale, w, h);
        gl.uniform2f(colorLocs.res, currentWidth, currentHeight);
        gl.uniform4fv(colorLocs.color, color);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function drawTexture(x, y, w, h, texture, tint = [1.0, 1.0, 1.0, 1.0]) {
        gl.useProgram(textureProgram);
        gl.bindVertexArray(unitQuadVAO);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(texLocs.tex, 0);

        gl.uniform2f(texLocs.trans, x, y);
        gl.uniform2f(texLocs.scale, w, h);
        gl.uniform2f(texLocs.res, currentWidth, currentHeight);
        gl.uniform4fv(texLocs.tint, tint);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    return {
        resize,
        clear,
        drawTexture,
        drawCube
    };
}
export default spotlight;
//you must store the root function in a variable somthing like const renderer = spotlight() and then call the functions like renderer.clear() or renderer.drawCube()