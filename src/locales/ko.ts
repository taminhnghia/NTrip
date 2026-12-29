import type { TranslationDict } from './vi';
import { koPart1 } from './ko/part1';
import { koPart2 } from './ko/part2';
import { koPart3 } from './ko/part3';
import { koPart4 } from './ko/part4';

export const ko: TranslationDict = {
  ...koPart1,
  ...koPart2,
  ...koPart3,
  ...koPart4,
};
