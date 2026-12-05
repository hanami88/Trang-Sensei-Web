Thư mục ảnh minh họa cho ứng dụng Trang Sensei
==============================================

Mặc định ứng dụng sử dụng minh họa SVG vẽ tay phong cách Irasutoya.
Nếu bạn muốn thay bằng ảnh PNG thật (ví dụ ảnh Irasutoya hoặc nhân vật riêng):

1. Đặt file ảnh vào thư mục này (/public/images/) với tên:
   - trang-sensei.png
   - maneki-neko.png
   - daruma.png

2. Mở file src/components/Illustrations.jsx và đổi USE_PNG_IMAGES = true
   (hoặc truyền prop imageSrc="/images/..." trực tiếp vào component).
