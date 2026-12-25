"use client";

import { CSSProperties, memo, useEffect, useRef } from "react";
import { INNER_SPIN_MS, OUTER_SPIN_MS } from "@/lib/wheel-motion";

export type WheelSegment = {
  number: string;
  title: string;
};

type FutureWheelWebGLProps = {
  segments: WheelSegment[];
  rotation: number;
  /** Second ring, spinning on its own axis inside the first one. */
  innerSegments: string[];
  innerRotation: number;
  spinning: boolean;
  /** Sector to light up (hover preview, pinned or landed); null lights none. */
  highlight?: number | null;
  innerHighlight?: number | null;
  onSelect?: (index: number) => void;
  onSelectInner?: (index: number) => void;
  disabled?: boolean;
};

type RingMotion = { from: number; to: number; startedAt: number; duration: number };

function ringRotation(motion: RingMotion, now: number, reduceMotion: boolean) {
  const progress = Math.min(1, Math.max(0, (now - motion.startedAt) / motion.duration));
  const eased = reduceMotion ? 1 : 1 - Math.pow(1 - progress, 4);
  return { progress, angle: motion.from + (motion.to - motion.from) * eased };
}

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_rotation;
uniform float u_time;
uniform float u_spinning;
uniform float u_highlight;
uniform float u_highlightStrength;
uniform float u_innerRotation;
uniform float u_innerHighlight;
uniform float u_innerHighlightStrength;

const float INNER_EDGE = 0.6;
const float TAU = 6.28318530718;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  float a = hash(cell);
  float b = hash(cell + vec2(1.0, 0.0));
  float c = hash(cell + vec2(0.0, 1.0));
  float d = hash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, local.x), mix(c, d, local.x), local.y);
}

float fbm(vec2 point) {
  float value = 0.0;
  value += noise(point) * 0.5;
  point = point * 2.03 + vec2(13.7, 9.2);
  value += noise(point) * 0.25;
  point = point * 2.01 + vec2(8.3, 17.1);
  value += noise(point) * 0.125;
  point = point * 2.04 + vec2(19.4, 4.7);
  value += noise(point) * 0.0625;
  return value / 0.9375;
}

vec3 sectorColor(float sector) {
  if (sector < 0.5) return vec3(1.0, 0.36, 0.21);
  if (sector < 1.5) return vec3(0.84, 1.0, 0.32);
  if (sector < 2.5) return vec3(0.27, 0.41, 1.0);
  if (sector < 3.5) return vec3(0.95, 0.65, 0.76);
  if (sector < 4.5) return vec3(1.0, 0.79, 0.23);
  return vec3(0.31, 0.78, 0.66);
}

// Inner ring: alternating newsprint and ink, so it never competes with the outer hues.
vec3 innerColor(float sector) {
  return mod(sector, 2.0) < 0.5 ? vec3(0.93, 0.91, 0.84) : vec3(0.15, 0.15, 0.135);
}

void main() {
  vec2 point = (v_uv - 0.5) * 2.0;
  point.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float radius = length(point);
  if (radius > 1.0) discard;

  float flowTime = u_time * (0.18 + u_spinning * 0.82);
  float flowA = fbm(point * 2.35 + vec2(flowTime, -flowTime * 0.54));
  float flowB = fbm(point.yx * 2.7 + vec2(-flowTime * 0.67, flowTime));
  vec2 flow = vec2(flowA - 0.5, flowB - 0.5);
  vec2 liquidPoint = point + flow * (0.04 + u_spinning * 0.19);
  float liquidSwirl = sin(radius * 10.0 - u_time * 3.1 + flowA * 5.0)
    * u_spinning * (0.025 + (1.0 - radius) * 0.055);

  float visualAngle = mod(atan(liquidPoint.x, liquidPoint.y) + TAU + liquidSwirl, TAU);
  float isInner = 1.0 - step(INNER_EDGE, radius);
  float ringRotation = mix(u_rotation, u_innerRotation, isInner);
  float sourceAngle = mod(visualAngle - ringRotation + TAU * 2.0, TAU);
  float sectorSize = TAU / 6.0;
  float sector = floor(sourceAngle / sectorSize);
  float localAngle = fract(sourceAngle / sectorSize);

  vec3 color = mix(sectorColor(sector), innerColor(sector), isInner);
  float ringHighlight = mix(u_highlight, u_innerHighlight, isInner);
  float ringStrength = mix(u_highlightStrength, u_innerHighlightStrength, isInner);
  float isHighlighted = 1.0 - step(0.5, abs(sector - ringHighlight));
  color *= mix(1.0, mix(0.42, 1.08, isHighlighted), ringStrength);
  float paper = hash(floor(gl_FragCoord.xy * 0.58)) - 0.5;
  float pulse = sin(u_time * (0.65 + u_spinning * 1.8) + radius * 14.0 + flowA * 3.0) * 0.018;
  float sweep = pow(max(cos(visualAngle - u_time * (0.22 + u_spinning * 0.9)), 0.0), 18.0);
  float radialLight = 1.0 - smoothstep(0.08, 1.12, radius);
  float liquidRidge = pow(
    max(0.0, 1.0 - abs(sin((flowA * 1.8 + flowB + radius * 1.7 - u_time * 0.42) * 7.0))),
    6.0
  );

  color *= 0.91 + radialLight * 0.12 + pulse;
  color += sweep * (0.035 + u_spinning * 0.08);
  color += vec3(0.72, 0.88, 1.0) * liquidRidge * u_spinning * 0.13;
  color += paper * 0.026;

  float edgeDistance = min(localAngle, 1.0 - localAngle);
  float divider = 1.0 - smoothstep(0.0, 0.012, edgeDistance);
  color = mix(color, vec3(0.067, 0.067, 0.059), divider * 0.92);

  float seam = 1.0 - smoothstep(0.008, 0.016, abs(radius - INNER_EDGE));
  color = mix(color, vec3(0.067, 0.067, 0.059), seam);

  float innerHalo = 1.0 - smoothstep(0.30, 0.39, radius);
  color = mix(color, vec3(0.96, 0.94, 0.88), innerHalo * 0.08);

  float smokeField = fbm(point * 3.25 + vec2(flowTime * 0.42, -flowTime));
  float smokeWisp = smoothstep(
    0.48,
    0.78,
    smokeField + sin(point.y * 7.0 + flowA * 5.0 - u_time * 0.9) * 0.14
  );
  float smokeMask = smokeWisp * u_spinning
    * (1.0 - smoothstep(0.72, 1.02, radius)) * 0.42;
  vec3 smokeTint = mix(
    vec3(0.95, 0.93, 0.86),
    vec3(0.54, 0.66, 0.82),
    flowB
  );
  color = mix(color, smokeTint, smokeMask);

  float alpha = 1.0 - smoothstep(0.985, 1.0, radius);
  gl_FragColor = vec4(color, alpha);
}
`;

function createShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vertex || !fragment) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export const FutureWheelWebGL = memo(function FutureWheelWebGL({
  segments,
  rotation,
  innerSegments,
  innerRotation,
  spinning,
  highlight = null,
  innerHighlight = null,
  onSelect,
  onSelectInner,
  disabled = false,
}: FutureWheelWebGLProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const innerLabelsRef = useRef<HTMLDivElement>(null);
  const displayedRotationRef = useRef(rotation);
  const displayedInnerRef = useRef(innerRotation);
  const animationRef = useRef<RingMotion>({ from: 0, to: 0, startedAt: 0, duration: 1 });
  const innerAnimationRef = useRef<RingMotion>({ from: 0, to: 0, startedAt: 0, duration: 1 });
  const spinningRef = useRef(spinning);
  const highlightRef = useRef<number | null>(highlight);
  const innerHighlightRef = useRef<number | null>(innerHighlight);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    spinningRef.current = spinning;
    requestRenderRef.current?.();
  }, [spinning]);

  useEffect(() => {
    highlightRef.current = highlight;
    innerHighlightRef.current = innerHighlight;
    requestRenderRef.current?.();
  }, [highlight, innerHighlight]);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    animationRef.current = {
      from: displayedRotationRef.current,
      to: rotation,
      startedAt: performance.now(),
      duration: reduceMotion ? 1 : OUTER_SPIN_MS,
    };
    requestRenderRef.current?.();
  }, [rotation]);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    innerAnimationRef.current = {
      from: displayedInnerRef.current,
      to: innerRotation,
      startedAt: performance.now(),
      duration: reduceMotion ? 1 : INNER_SPIN_MS,
    };
    requestRenderRef.current?.();
  }, [innerRotation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const fallback = fallbackRef.current;
    const labelLayer = labelsRef.current;
    const innerLabelLayer = innerLabelsRef.current;
    if (!canvas || !fallback || !labelLayer || !innerLabelLayer) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    const program = gl ? createProgram(gl) : null;
    const buffer = gl?.createBuffer() ?? null;

    if (!gl || !program || !buffer) {
      canvas.style.opacity = "0";
    }

    let frame = 0;
    let isOnScreen = true;
    let isDocumentVisible = !document.hidden;
    let effectStrength = 0;
    let highlightStrength = 0;
    let lastHighlight = -1;
    let innerHighlightStrength = 0;
    let lastInnerHighlight = -1;
    let previousFrame = performance.now();
    let positionLocation = -1;
    let resolutionLocation: WebGLUniformLocation | null = null;
    let rotationLocation: WebGLUniformLocation | null = null;
    let timeLocation: WebGLUniformLocation | null = null;
    let spinningLocation: WebGLUniformLocation | null = null;
    let highlightLocation: WebGLUniformLocation | null = null;
    let highlightStrengthLocation: WebGLUniformLocation | null = null;
    let innerRotationLocation: WebGLUniformLocation | null = null;
    let innerHighlightLocation: WebGLUniformLocation | null = null;
    let innerHighlightStrengthLocation: WebGLUniformLocation | null = null;

    if (gl && program && buffer) {
      positionLocation = gl.getAttribLocation(program, "a_position");
      resolutionLocation = gl.getUniformLocation(program, "u_resolution");
      rotationLocation = gl.getUniformLocation(program, "u_rotation");
      timeLocation = gl.getUniformLocation(program, "u_time");
      spinningLocation = gl.getUniformLocation(program, "u_spinning");
      highlightLocation = gl.getUniformLocation(program, "u_highlight");
      highlightStrengthLocation = gl.getUniformLocation(program, "u_highlightStrength");
      innerRotationLocation = gl.getUniformLocation(program, "u_innerRotation");
      innerHighlightLocation = gl.getUniformLocation(program, "u_innerHighlight");
      innerHighlightStrengthLocation = gl.getUniformLocation(program, "u_innerHighlightStrength");
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      gl.useProgram(program);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
      gl.clearColor(0, 0, 0, 0);
    }

    const handleContextLoss = (event: Event) => {
      event.preventDefault();
      canvas.style.opacity = "0";
    };
    canvas.addEventListener("webglcontextlost", handleContextLoss);

    const render = (now: number) => {
      if (!isOnScreen || !isDocumentVisible) {
        frame = 0;
        return;
      }

      const delta = Math.min(0.05, Math.max(0, (now - previousFrame) / 1000));
      previousFrame = now;
      const effectTarget = reduceMotion ? 0 : spinningRef.current ? 1 : 0;
      const response = effectTarget > effectStrength ? 7.5 : 2.8;
      effectStrength +=
        (effectTarget - effectStrength) * (1 - Math.exp(-response * delta));
      const highlightTarget = highlightRef.current === null ? 0 : 1;
      if (highlightRef.current !== null) lastHighlight = highlightRef.current;
      highlightStrength = reduceMotion
        ? highlightTarget
        : highlightStrength +
          (highlightTarget - highlightStrength) * (1 - Math.exp(-9 * delta));
      const innerHighlightTarget = innerHighlightRef.current === null ? 0 : 1;
      if (innerHighlightRef.current !== null) lastInnerHighlight = innerHighlightRef.current;
      innerHighlightStrength = reduceMotion
        ? innerHighlightTarget
        : innerHighlightStrength +
          (innerHighlightTarget - innerHighlightStrength) * (1 - Math.exp(-9 * delta));
      const outer = ringRotation(animationRef.current, now, reduceMotion);
      const inner = ringRotation(innerAnimationRef.current, now, reduceMotion);
      displayedRotationRef.current = outer.angle;
      displayedInnerRef.current = inner.angle;

      const cssRotation = `rotate(${outer.angle}deg)`;
      fallback.style.transform = cssRotation;
      labelLayer.style.transform = cssRotation;
      innerLabelLayer.style.transform = `rotate(${inner.angle}deg)`;
      // Labels counter-rotate, so they stay readable wherever the ring stops.
      labelLayer.style.setProperty("--ring-angle", `${outer.angle}deg`);
      innerLabelLayer.style.setProperty("--ring-angle", `${inner.angle}deg`);

      if (gl && program && buffer && !gl.isContextLost()) {
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
        const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
        const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          gl.viewport(0, 0, width, height);
        }

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform2f(resolutionLocation, width, height);
        gl.uniform1f(rotationLocation, (outer.angle * Math.PI) / 180);
        gl.uniform1f(innerRotationLocation, (inner.angle * Math.PI) / 180);
        gl.uniform1f(timeLocation, reduceMotion ? 0 : now / 1000);
        gl.uniform1f(spinningLocation, effectStrength);
        gl.uniform1f(highlightLocation, lastHighlight);
        gl.uniform1f(highlightStrengthLocation, highlightStrength);
        gl.uniform1f(innerHighlightLocation, lastInnerHighlight);
        gl.uniform1f(innerHighlightStrengthLocation, innerHighlightStrength);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      const shouldContinue =
        outer.progress < 1 ||
        inner.progress < 1 ||
        Math.abs(innerHighlightStrength - innerHighlightTarget) > 0.002 ||
        Math.abs(effectStrength - effectTarget) > 0.002 ||
        Math.abs(highlightStrength - highlightTarget) > 0.002;
      frame = shouldContinue ? window.requestAnimationFrame(render) : 0;
    };

    const resume = () => {
      if (isOnScreen && isDocumentVisible && frame === 0) {
        previousFrame = performance.now();
        frame = window.requestAnimationFrame(render);
      }
    };
    requestRenderRef.current = resume;
    const observer = new IntersectionObserver(([entry]) => {
      isOnScreen = entry.isIntersecting;
      resume();
    });
    const handleVisibility = () => {
      isDocumentVisible = !document.hidden;
      resume();
    };
    observer.observe(canvas);
    document.addEventListener("visibilitychange", handleVisibility);
    frame = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      canvas.removeEventListener("webglcontextlost", handleContextLoss);
      requestRenderRef.current = null;
      if (gl && program) gl.deleteProgram(program);
      if (gl && buffer) gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    // Decorative duplicate of the territory list: keyboard and screen readers use that list.
    <div
      className="future-wheel"
      aria-hidden="true"
    >
      <div ref={fallbackRef} className="future-wheel-fallback" />
      <canvas ref={canvasRef} className="future-wheel-canvas" />
      <div ref={labelsRef} className="wheel-labels">
        {segments.map((segment, index) => {
          const angle = index * 60 + 30;
          return (
            <button
              key={segment.number}
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onClick={() => onSelect?.(index)}
              className={`wheel-number ${highlight === index ? "is-highlighted" : ""}`}
              style={
                { "--wheel-angle": `${angle}deg` } as CSSProperties
              }
            >
              <span className="wheel-number-index">{segment.number}</span>
              <span className="wheel-number-title">{segment.title}</span>
            </button>
          );
        })}
      </div>
      <div ref={innerLabelsRef} className="wheel-labels wheel-labels-inner">
        {innerSegments.map((title, index) => (
          <button
            key={title}
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => onSelectInner?.(index)}
            className={`wheel-twist ${innerHighlight === index ? "is-highlighted" : ""}`}
            style={{ "--wheel-angle": `${index * 60 + 30}deg` } as CSSProperties}
          >
            {title}
          </button>
        ))}
      </div>
    </div>
  );
});
