# Game Studio — skill làm game 3D trên trình duyệt cho agent

Từ một câu mô tả thành game 3D chơi được: **một file HTML, nhấp đúp là chạy**. Mọi hình ảnh và âm thanh đều sinh bằng code,
và một con bot chơi thử từ đầu đến cuối trước khi giao.

![Đổ Đèo](docs/preview/do-deo-t14.jpg)

| Tiêu đề | Ôm cua sát ô tô | Về đích |
|---|---|---|
| ![](docs/preview/do-deo-title.jpg) | ![](docs/preview/do-deo-t26.jpg) | ![](docs/preview/do-deo-over.jpg) |

![Chạy Biển](docs/preview/chay-bien-title.jpg)

![Về đích](docs/preview/chay-bien-dich.jpg)

| Người vẽ bằng code | Chu kỳ chạy | Ngã và đứng dậy |
|---|---|---|
| ![](docs/preview/nguoi-mat.jpg) | ![](docs/preview/nguoi-chay.jpg) | ![](docs/preview/do-deo-nga.jpg) |

## Chơi ngay

Tải về rồi nhấp đúp:

- [`play/do-deo.html`](play/do-deo.html): đổ hai cây số đèo ven biển, vượt Bảo, né xe.
- [`play/chay-bien.html`](play/chay-bien.html): chạy 500 m trong 95 giây, bám dải cát ẩm sát mép sóng, giữ sức cho đoạn cuối.

Phím của Đổ Đèo:

| Phím | Việc |
|---|---|
| ← → | nghiêng |
| ↑ | cúi, tăng tốc |
| ↓ | hãm |
| Space | trượt ngang, cua gắt hơn nhưng mất tốc |
| R | chạy lại |

Chạy Biển: ← → chạy sang trái, phải, ↑ bứt tốc, ↓ đi bộ lấy sức, C đổi góc nhìn, giữ Space quay chậm để ngắm dáng chạy.
Trên điện thoại có nút cảm ứng.

## Làm game mới

```powershell
npm install
node game.mjs new dieu-vinh --title "Diều Vịnh"
node game.mjs dev dieu-vinh
node game.mjs check dieu-vinh
```

Lệnh `new` chép khung khởi đầu, vốn đã là một game bay lượn hoàn chỉnh:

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
engine/         trời, biển, địa hình, cỏ, cây, người có xương biết chạy, xe, hậu kỳ, âm thanh
games/do-deo/   game mẫu: đua đổ dốc
games/chay-bien/ game mẫu: chạy bộ trên bãi biển
games/_starter/ khung khởi đầu: bay khám phá đảo
tools/          đóng gói, 9 cổng kiểm tra bằng bot, phòng chụp nhân vật, đo bước chạy
reference/      công thức hình ảnh, vẽ người, cảm giác lái, bài học từ lỗi thật
play/           bản đóng gói chơi được ngay
```

## Kết quả kiểm tra

Đo trên RTX 3060 Laptop, 1280×720, chất lượng cao, máy rảnh.

| | Đổ Đèo | Chạy Biển | Khung khởi đầu |
|---|---|---|---|
| Thời gian mỗi khung (p95) | 7–10 ms | 4–7 ms | 3 ms |
| Lệnh vẽ | 390 | 102 | 33 |
| Thời gian mở | 3,8–5,2 giây | 3,1–5,0 giây | 1,6 giây |
| Cổng PASS | 9/9 | 9/9 | 9/9 |
| Người chơi giả lập, 8 đường khác nhau | thắng 5, ngã 0–2 lần | thắng 8 | chưa đo |

`npm test` đo riêng bước chạy, cú ngã và cách giữ sức bằng số, trong khoảng nửa phút.

Chưa thử: điện thoại thật (mới giả lập màn hình và cảm ứng), máy yếu, và âm thanh chưa có người nghe duyệt.

## Nguồn cảm hứng

Học kỹ thuật từ video [Claude Opus 5.6 – 18 More Crazy Things People Are Building](https://www.youtube.com/watch?v=aa6wJacGy48);
phân tích từng demo ở [`reference/video-study.md`](reference/video-study.md). Bối cảnh, nhân vật và mã nguồn ở đây là làm mới.
Dùng [three.js](https://threejs.org) (giấy phép MIT).
