// Vaporwave ambience: a banded sunset sun behind neon-rimmed mountains, over a glowing grid that scrolls toward the reader,
// with the sun mirrored on the ground. One WebGL 2 fragment shader draws it all.
import './ambience.css';
import './vaporwave.css';
import type { StartScene } from './ambience.ts';
import { runScene } from './canvas.ts';

const VERTEX_SHADER = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float time;
out vec4 color;

const vec3 PINK = vec3(1.0, 0.16, 0.62);
const vec3 CYAN = vec3(0.1, 0.85, 1.0);
const vec3 VIOLET = vec3(0.32, 0.06, 0.55);
const float HORIZON = -0.08;

float hash(vec2 cell) { return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453); }

// Jagged ridge from layered triangle waves: low in the middle, so the sun stays clear, high toward the sides.
float ridge(float x) {
	float peaks = abs(fract(x * 1.7) - 0.5) * 0.55 + abs(fract(x * 4.3 + 0.3) - 0.5) * 0.22 + abs(fract(x * 11.0 + 0.7) - 0.5) * 0.07;
	return peaks * smoothstep(0.12, 0.95, abs(x)) * 0.62;
}

// Glow of a line: a sharp core plus a soft halo, measured in screen pixels so it stays crisp at any distance.
float neon(float coordinate, float width) {
	float pixels = abs(fract(coordinate + 0.5) - 0.5) / max(fwidth(coordinate), 1e-4);
	return (smoothstep(width + 1.0, width, pixels) + exp(-pixels * 0.35) * 0.45) * clamp(1.5 - fwidth(coordinate) * 3.0, 0.0, 1.0);
}

void main() {
	vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
	float height = uv.y - HORIZON;
	vec3 scene;
	if (height > 0.0) {
		float sky = clamp(height / (0.5 - HORIZON), 0.0, 1.0);
		scene = mix(mix(vec3(1.0, 0.36, 0.42), PINK * 0.75, smoothstep(0.0, 0.12, sky)), vec3(0.04, 0.0, 0.12), smoothstep(0.08, 0.85, sky));
		vec2 starCell = floor(gl_FragCoord.xy / 2.0);
		scene += step(0.998, hash(starCell)) * smoothstep(0.2, 0.7, sky) * (0.55 + 0.45 * sin(time * 1.7 + hash(starCell + 7.0) * 6.28));
		// Sun: a hot gradient disc whose lower half is cut by bands that thicken toward the horizon and sink slowly.
		vec2 sunCenter = vec2(0.0, HORIZON + 0.2);
		float sunRadius = 0.27;
		float sunDistance = length(uv - sunCenter);
		float sunShare = clamp((uv.y - sunCenter.y + sunRadius) / (2.0 * sunRadius), 0.0, 1.0);
		vec3 sun = mix(vec3(1.0, 0.1, 0.55), vec3(1.0, 0.92, 0.35), smoothstep(0.1, 0.95, sunShare));
		float below = clamp((sunCenter.y + 0.04 - uv.y) / sunRadius, 0.0, 1.0);
		float band = fract(uv.y * 26.0 + time * 0.12);
		float cut = step(band, below * 0.75);
		float disc = smoothstep(sunRadius, sunRadius - 0.004, sunDistance) * (1.0 - cut);
		scene = mix(scene, sun, disc);
		scene += PINK * 0.55 * exp(-max(sunDistance - sunRadius, 0.0) * 9.0) * (1.0 - disc);
		// Mountains in front of the sun: dark violet rock, a neon rim and faint contour lines.
		float top = ridge(uv.x);
		if (height < top) {
			float depthIn = (top - height) / max(top, 1e-3);
			vec3 rock = mix(VIOLET * 0.5, vec3(0.03, 0.0, 0.08), smoothstep(0.0, 0.6, depthIn));
			rock += CYAN * 0.35 * neon(height * 60.0 / max(top, 0.02), 0.2) * (1.0 - depthIn);
			scene = rock;
		}
		float rimPixels = abs(height - top) * resolution.y;
		scene += mix(CYAN, PINK, smoothstep(0.0, 0.25, top)) * (smoothstep(2.0, 0.5, rimPixels) * 0.9 + exp(-rimPixels * 0.12) * 0.25) * smoothstep(0.0, 0.03, top);
	} else {
		// Ground: a grid that scrolls toward the reader; lines glow, fog swallows them near the horizon.
		float depth = -height;
		float groundDistance = 0.18 / depth;
		float across = uv.x * groundDistance * 2.4;
		float along = groundDistance * 1.2 - time * 0.9;
		float grid = max(neon(across, 0.6), neon(along, 0.6));
		float fog = smoothstep(0.0, 0.18, depth);
		vec3 line = mix(PINK, CYAN, smoothstep(0.05, 0.5, depth));
		scene = mix(vec3(0.12, 0.0, 0.2), vec3(0.02, 0.0, 0.06), smoothstep(0.0, 0.5, depth));
		scene += line * grid * (0.25 + 0.75 * fog);
		// The sun mirrored on wet ground: a warm column that breaks up with distance.
		float reflection = exp(-abs(uv.x) * 9.0) * exp(-depth * 6.0) * (0.6 + 0.4 * sin(depth * 140.0 - time * 3.0));
		scene += vec3(1.0, 0.35, 0.5) * reflection * 0.45;
		scene += PINK * exp(-depth * 40.0) * 0.8;
	}
	// The horizon line burns brightest.
	scene += vec3(1.0, 0.55, 0.85) * exp(-abs(height) * resolution.y * 0.25) * 0.9;
	// Screen finish: faint scanlines and a dark rim.
	scene *= 0.9 + 0.1 * sin(gl_FragCoord.y * 3.14159);
	vec2 rim = gl_FragCoord.xy / resolution - 0.5;
	scene *= 1.0 - dot(rim, rim) * 0.9;
	color = vec4(pow(clamp(scene, 0.0, 1.0), vec3(0.95)), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
	const shader = gl.createShader(type)!;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Vaporwave shader: ${gl.getShaderInfoLog(shader)}`);
	return shader;
}

export const start: StartScene = (canvas, animate) => {
	const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
	if (!gl) throw new Error('WebGL 2 is not available');
	const program = gl.createProgram();
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Vaporwave program: ${gl.getProgramInfoLog(program)}`);
	gl.useProgram(program);
	// One triangle larger than the screen covers every pixel without a diagonal seam.
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const position = gl.getAttribLocation(program, 'position');
	gl.enableVertexAttribArray(position);
	gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
	const resolution = gl.getUniformLocation(program, 'resolution');
	const time = gl.getUniformLocation(program, 'time');
	// The shader runs per pixel, so a lower resolution saves battery; the soft look hides it.
	const stop = runScene(canvas, { scale: Math.min(devicePixelRatio, 1.5) * 0.75, framesPerSecond: 30, animate }, (seconds, resized) => {
		if (resized) gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(resolution, canvas.width, canvas.height);
		// Wrapped, so float precision holds over a long session.
		gl.uniform1f(time, animate ? seconds % 1000 : 0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	});
	return () => {
		stop();
		gl.getExtension('WEBGL_lose_context')?.loseContext();
	};
};
