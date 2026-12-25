"""Soi MP4 thành phẩm: thông số, khung đen/trắng, đứng hình, khung nhảy, âm lượng, tiếng đòn có khớp hình không."""
import json
import re
import subprocess
import numpy as np

W, H = 90, 160


def run(mp4, info_path, out):
    info = json.load(open(info_path, encoding='utf-8'))
    bad, note = [], []
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(mp4)],
                                   capture_output=True, text=True, check=True).stdout)
    v = next(s for s in pr['streams'] if s['codec_type'] == 'video')
    au = [s for s in pr['streams'] if s['codec_type'] == 'audio']
    if (v['width'], v['height']) != (1080, 1920):
        bad.append(f"cỡ {v['width']}x{v['height']}, cần 1080x1920")
    if not au:
        bad.append('không có tiếng')
    dur = float(pr['format']['duration'])
    if abs(dur - info['seconds']) > .1:
        bad.append(f"dài {dur:.2f}s, kịch bản {info['seconds']:.2f}s")
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp4), '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo',
                          '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    F = np.frombuffer(raw, 'u1').reshape(-1, H, W).astype(float)
    if abs(len(F) - info['frames']) > 1:
        bad.append(f"{len(F)} khung, cần {info['frames']}")
    fps = info['fps']
    mean = F.mean((1, 2))
    for i in np.flatnonzero((mean < 12) | (mean > 225)):
        bad.append(f'khung {i} ({i / fps:.2f}s) gần như đen/trắng')
    d = np.abs(np.diff(F, axis=0)).mean((1, 2))
    still = d < .06
    r = 0
    for i, s in enumerate(still):
        r = r + 1 if s else 0
        if r == 10:
            bad.append(f'đứng hình từ {(i - 9) / fps:.2f}s')
    hits = [e['v'] for e in info['events'] if e['type'] == 'hit']
    # khung nhảy: một khung khác hẳn cả hai bên trong khi hai bên giống nhau
    for i in range(1, len(F) - 1):
        two = np.abs(F[i + 1] - F[i - 1]).mean()
        if min(d[i - 1], d[i]) > 3 * two + 3 and all(abs(i / fps - h) > .12 for h in hits):
            bad.append(f'khung nhảy ở {i / fps:.2f}s')
    lo = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(mp4), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                        capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', lo)[-1]); peak = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', lo)[-1])
    note.append(f'âm lượng {lufs:.1f} LUFS, đỉnh {peak:.1f} dBFS')
    if peak > -.3:
        bad.append(f'tiếng sát ngưỡng vỡ: {peak:.1f} dBFS')
    if not -24 < lufs < -10:
        bad.append(f'âm lượng {lufs:.1f} LUFS ngoài khoảng -24..-10')
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp4), '-ac', '1', '-ar', '48000', '-f', 's16le', '-'],
                                       capture_output=True, check=True).stdout, '<i2') / 32768
    k = 240
    e = np.sqrt((pcm[:len(pcm) // k * k].reshape(-1, k) ** 2).mean(1))
    for h in hits:
        a = int((h - .10) * 200)
        rise = np.diff(e[a:a + 40])
        at = (a + 1 + int(rise.argmax())) / 200
        note.append(f'đòn trúng {h:.2f}s, tiếng nổ {at:.2f}s')
        if abs(at - h) > .05:
            bad.append(f'tiếng đòn lệch hình {1000 * (at - h):.0f} ms ở {h:.2f}s')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(mp4), '-vf', 'fps=4,scale=180:-1:in_color_matrix=bt709:out_color_matrix=bt601,tile=11x4', '-frames:v', '1',
                    str(out / 'review.jpg')], check=True)
    for n in note:
        print('  ', n)
    for w in info['qa']['warn']:
        print('   (chuyển động)', w)
    for b in bad:
        print('  LỖI', b)
    print('REVIEW', 'PASS' if not bad else f'FAIL {len(bad)} lỗi', f'{dur:.2f}s {len(F)} khung ->', out / 'review.jpg')
    return not bad
