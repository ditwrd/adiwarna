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
import { template as portraitEyeLevel } from './portrait-eye-level';
import { template as portraitLeadRoom } from './portrait-lead-room';
import { template as portraitThreeQuarter } from './portrait-three-quarter';
import { template as portraitHandsPurpose } from './portrait-hands-purpose';
import { template as portraitWeightShift } from './portrait-weight-shift';
import { template as portraitWallLean } from './portrait-wall-lean';
import { template as portraitSeatedLean } from './portrait-seated-lean';
import { template as portraitLookBack } from './portrait-look-back';
import { template as portraitWalkToward } from './portrait-walk-toward';
import { template as portraitWindowLight } from './portrait-window-light';
import { template as portraitGoldenBacklight } from './portrait-golden-backlight';
import { template as portraitCleanHalo } from './portrait-clean-halo';
import { template as portraitStepBackZoom } from './portrait-step-back-zoom';
import { template as portraitJointSafeCrop } from './portrait-joint-safe-crop';
import { template as portraitMiddayShade } from './portrait-midday-shade';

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
  portraitEyeLevel,
  portraitLeadRoom,
  portraitThreeQuarter,
  portraitHandsPurpose,
  portraitWeightShift,
  portraitWallLean,
  portraitSeatedLean,
  portraitLookBack,
  portraitWalkToward,
  portraitWindowLight,
  portraitGoldenBacklight,
  portraitCleanHalo,
  portraitStepBackZoom,
  portraitJointSafeCrop,
  portraitMiddayShade,
];

export function getTemplate(id: string): OverlayTemplate | undefined {
  return templates.find((template) => template.id === id);
}

export function getTemplatesByCategory(category: TemplateCategory): OverlayTemplate[] {
  return templates.filter((template) => template.category === category);
}
