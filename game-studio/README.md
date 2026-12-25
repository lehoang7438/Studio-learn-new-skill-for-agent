# Game Studio — skill làm game 3D trên trình duyệt cho agent

Từ một câu mô tả thành game 3D chơi được: **một file HTML, nhấp đúp là chạy**. Mọi hình ảnh và âm thanh đều sinh bằng code,
và một con bot chơi thử từ đầu đến cuối trước khi giao.

![Đổ Đèo](docs/preview/do-deo-t14.jpg)

| Tiêu đề | Ôm cua sát ô tô | Về đích |
|---|---|---|
| ![](docs/preview/do-deo-title.jpg) | ![](docs/preview/do-deo-t26.jpg) | ![](docs/preview/do-deo-over.jpg) |

## Chơi ngay

Tải [`play/do-deo.html`](play/do-deo.html) về rồi nhấp đúp. Đổ hai cây số đèo ven biển, vượt Bảo, né xe.

| Phím | Việc |
|---|---|
| ← → | nghiêng |
| ↑ | cúi, tăng tốc |
| ↓ | hãm |
| Space | trượt ngang, cua gắt hơn nhưng mất tốc |
| R | chạy lại |

Trên điện thoại có nút cảm ứng.

## Làm game mới

```powershell
npm install
node game.mjs new dieu-vinh --title "Diều Vịnh"
node game.mjs dev dieu-vinh
node game.mjs check dieu-vinh
```

Khung khởi đầu đã là một game bay lượn hoàn chỉnh:

![Khung khởi đầu](docs/preview/starter.jpg)

## Cài làm skill cho Claude Code

```powershell
git clone https://github.com/lehoang7438/Studio-learn-new-skill-for-agent
Copy-Item -Recurse Studio-learn-new-skill-for-agent\game-studio "$env:USERPROFILE\.claude\skills\browser-game-3d"
cd "$env:USERPROFILE\.claude\skills\browser-game-3d"; npm install
```

Sau đó chỉ cần nói "làm cho tôi một game đua thuyền thúng". Agent đọc [`SKILL.md`](SKILL.md) trước.

## Có gì trong này

```
SKILL.md        hướng dẫn cho agent
game.mjs        CLI: new / dev / shot / check / build
engine/         trời, biển, địa hình, cỏ, cây, người có xương, xe, hậu kỳ, âm thanh
games/do-deo/   game mẫu: đua đổ dốc
games/_starter/ khung khởi đầu: bay khám phá đảo
tools/          đóng gói + 8 cổng kiểm tra bằng bot
reference/      công thức hình ảnh, cảm giác lái, bài học từ lỗi thật
play/           bản đóng gói chơi được ngay
```

## Kết quả kiểm tra

Đo trên RTX 3060 Laptop, 1280×720, chất lượng cao, máy rảnh.

| | Đổ Đèo | Khung khởi đầu |
|---|---|---|
| Thời gian mỗi khung (p95) | 6,5 ms | 3,3 ms |
| Lệnh vẽ | 383 | 33 |
| Thời gian mở | 2,6 giây | 1,3 giây |
| Cổng PASS | 8/8 | 8/8 |

Chưa thử: điện thoại thật (mới giả lập màn hình và cảm ứng), máy yếu, và âm thanh chưa có người nghe duyệt.

## Nguồn cảm hứng

Học kỹ thuật từ video [Claude Opus 5.6 – 18 More Crazy Things People Are Building](https://www.youtube.com/watch?v=aa6wJacGy48);
phân tích từng demo ở [`reference/video-study.md`](reference/video-study.md). Bối cảnh, nhân vật và mã nguồn ở đây là làm mới.
Dùng [three.js](https://threejs.org) (giấy phép MIT).
