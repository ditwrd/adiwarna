import type { OverlayTemplate, TemplateCategory } from '../lib/overlay/types';
import { template as ruleOfThirds } from './rule-of-thirds';
import { template as goldenRatioGrid } from './golden-ratio-grid';
import { template as goldenSpiral } from './golden-spiral';
import { template as goldenTriangle } from './golden-triangle';
import { template as diagonalMethod } from './diagonal-method';
import { template as centeredSymmetry } from './centered-symmetry';
import { template as leadingLines } from './leading-lines';
import { template as framing } from './framing';
import { template as fillTheFrame } from './fill-the-frame';
import { template as ruleOfOdds } from './rule-of-odds';
import { template as negativeSpace } from './negative-space';
import { template as balance } from './balance';
import { template as horizonPlacement } from './horizon-placement';
import { template as reelsSafeFrame } from './reels-safe-frame';
import { template as feedCropSafe } from './feed-crop-safe';
import { template as wideSelfie } from './wide-selfie';
import { template as photoDumpBorder } from './photo-dump-border';
import { template as petEyeLevel } from './pet-eye-level';
import { template as sunsetSplit } from './sunset-split';
import { template as food45Plate } from './food-45-plate';
import { template as groupHeadArc } from './group-head-arc';

export const templates: OverlayTemplate[] = [
  ruleOfThirds,
  goldenRatioGrid,
  goldenSpiral,
  goldenTriangle,
  diagonalMethod,
  centeredSymmetry,
  leadingLines,
  framing,
  fillTheFrame,
  ruleOfOdds,
  negativeSpace,
  balance,
  horizonPlacement,
  reelsSafeFrame,
  feedCropSafe,
  wideSelfie,
  photoDumpBorder,
  petEyeLevel,
  sunsetSplit,
  food45Plate,
  groupHeadArc,
];

export function getTemplate(id: string): OverlayTemplate | undefined {
  return templates.find((template) => template.id === id);
}

export function getTemplatesByCategory(category: TemplateCategory): OverlayTemplate[] {
  return templates.filter((template) => template.category === category);
}
