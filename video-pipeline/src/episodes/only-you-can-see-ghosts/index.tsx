import React from 'react';
import { defineEpisode, Timeline } from '../../engine';
import timeline from './timeline.json';
import { S1, S2, S3, S4, S5, S6, S7, S8 } from './shots';

export const onlyYouCanSeeGhosts = defineEpisode('OnlyYouCanSeeGhosts', {
  timeline: timeline as unknown as Timeline,
  shots: { S1, S2, S3, S4, S5, S6, S7, S8 },
  bg: '#03060B',
});
