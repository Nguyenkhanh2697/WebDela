/* ============ META (FACEBOOK) PIXEL BASE CODE ============
   File này PHẢI được nạp trong <head>, TRƯỚC toàn bộ nội dung <body>,
   vì các file js/ khác gọi hàm fbq() để bắn sự kiện (ViewContent, AddToCart, Lead...).
   Chỉ dùng 1 Pixel DUY NHẤT cho toàn bộ shop — mọi chiến dịch/tài khoản quảng cáo sau này
   đều dùng chung Pixel này (chia sẻ qua Business Manager → Cài đặt doanh nghiệp → Nguồn dữ
   liệu → Pixel → Chỉ định tài khoản quảng cáo), KHÔNG cần tạo Pixel mới cho từng chiến dịch.
   Nếu sau này thật sự cần đổi sang Pixel khác, sửa đúng dãy số bên dưới VÀ dãy số y hệt
   trong thẻ <noscript> ở file index.html (2 chỗ phải luôn khớp nhau). */
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '2328515591228114');
fbq('track', 'PageView');
