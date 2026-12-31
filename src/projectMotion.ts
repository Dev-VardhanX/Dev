import Matter from 'matter-js';
import type { LooseLine } from './looseLine';

export interface StagePosition {
  top: number;
  height: number;
  offset: number;
}

export function measureStage(stage: HTMLElement): StagePosition {
  const rect = stage.getBoundingClientRect();
  return {
    top: rect.top + window.scrollY,
    height: rect.height,
    // Only the sticky travel inside the track counts. Ordinary scrolling
    // before and after the carousel moves the stage and track together.
    offset: rect.top - stage.parentElement!.getBoundingClientRect().top,
  };
}

export function insideStage(stage: StagePosition, y: number) {
  return y >= stage.top && y <= stage.top + stage.height;
}

export function carryWithStage(previous: StagePosition, current: StagePosition, bodies: Matter.Body[], line?: LooseLine) {
  const dy = current.offset - previous.offset;
  if (!dy || previous.height !== current.height) return false;
  if (line?.active && insideStage(previous, line.centerY)) line.translateY(dy);
  for (const body of bodies) {
    if (insideStage(previous, body.position.y)) {
      // Translate the previous position too so scrolling adds no velocity.
      Matter.Body.translate(body, { x: 0, y: dy });
    }
  }
  return true;
}
