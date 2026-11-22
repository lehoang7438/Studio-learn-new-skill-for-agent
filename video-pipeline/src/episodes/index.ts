// The registry: one import and one entry per episode.
// `python video.py new <slug>` rewrites this file automatically.
import { chuyenPha } from './chuyen-pha';
import { chuyenPhaSau } from './chuyen-pha-sau';
import { chuyenXe } from './chuyen-xe';
import { onlyYouCanSeeGhosts } from './only-you-can-see-ghosts';
import { refNhanVat } from './ref-nhan-vat';
import { storyboardMau } from './storyboard-mau';
export { HungSheet } from './chuyen-xe/sheet';

export const EPISODES = [chuyenPha, chuyenPhaSau, chuyenXe, onlyYouCanSeeGhosts, refNhanVat, storyboardMau];

