import type { GraphicsConfig, GraphicsPreset } from './types';

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsConfig> = {
  low: {
    preset: 'low',
    resolutionScale: 0.75,
    shadowMapSize: 512,
    shadowsEnabled: false,
    vegetationDensity: 0.35,
    textureSize: 256,
    antialias: false,
    fogEnabled: true,
    particlesEnabled: false,
  },
  medium: {
    preset: 'medium',
    resolutionScale: 1.0,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    vegetationDensity: 0.6,
    textureSize: 512,
    antialias: true,
    fogEnabled: true,
    particlesEnabled: true,
  },
  high: {
    preset: 'high',
    resolutionScale: 1.25,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    vegetationDensity: 0.85,
    textureSize: 512,
    antialias: true,
    fogEnabled: true,
    particlesEnabled: true,
  },
  ultra: {
    preset: 'ultra',
    resolutionScale: 1.75,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    vegetationDensity: 1.0,
    textureSize: 1024,
    antialias: true,
    fogEnabled: true,
    particlesEnabled: true,
  },
};

export function resolveEffectiveGraphics(
  preset: GraphicsPreset,
  isSoftwareGl: boolean,
  deviceCap: number
): GraphicsConfig {
  const base = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.high;
  if (isSoftwareGl) {
    return {
      ...base,
      resolutionScale: 1,
      shadowsEnabled: false,
      antialias: false,
      particlesEnabled: false,
    };
  }
  return {
    ...base,
    resolutionScale: Math.min(base.resolutionScale, Math.min(window.devicePixelRatio || 1, deviceCap)),
  };
}
