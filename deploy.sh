#!/bin/bash
# ============================================================
# DEPLOY WEB + TỰ CHỐNG LỖI "DEPLOY RỒI MÀ VẪN THẤY BẢN CŨ"
# Trình duyệt được phép giữ file CSS/JS tới 4 tiếng (cấu hình cache của tên miền), nên
# mỗi lần deploy, script này gắn số phiên bản mới (?v=...) vào mọi đường dẫn css/... và
# js/... trong các trang HTML → trình duyệt buộc phải tải bản mới ngay.
# Cách dùng:  ./deploy.sh
# ============================================================
set -e
cd "$(dirname "$0")"
V=$(date +%Y%m%d%H%M)
for f in index.html admin.html 404.html; do
  [ -f "$f" ] || continue
  # Bỏ ?v=cũ (nếu có) rồi gắn ?v=mới cho src="js/..." và href="css/..."
  perl -pi -e 's#((?:src|href)="(?:css|js)/[^"?]+\.(?:css|js))(\?v=\d+)?"#$1?v='"$V"'"#g' "$f"
done
echo "Đã gắn phiên bản v=$V cho CSS/JS"
# Ghi số phiên bản nhỏ cuối footer trang chủ (ngày.tháng.năm giờ:phút) để biết web đang chạy bản deploy nào
VER=$(date +%d.%m.%Y\ %H:%M)
perl -pi -e 's#(<span id="buildVer">)[^<]*(</span>)#${1}'"$VER"'${2}#' index.html
echo "Phiên bản hiển thị cuối trang: v$VER"
# --branch production: bắt buộc, vì thư mục có git (nhánh main) nên wrangler sẽ tưởng là bản xem trước, không lên tên miền thật
wrangler pages deploy . --project-name dela-web --branch production --commit-dirty=true
