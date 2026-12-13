/* ============================================================
   ĐA NGÔN NGỮ (VI / EN)
   File này PHẢI nạp TRƯỚC các file render khác (home.js, product-card.js...)
   vì chúng gọi hàm t() và biến currentLang khi hiển thị.
   Lưu ý: tên/mô tả 26 sản phẩm mẫu đã có sẵn bản tiếng Anh (xem js/data.js).
   Sản phẩm bạn thêm sau qua trang admin.html cũng có ô nhập tên tiếng Anh riêng.
============================================================ */

let currentLang = 'vi';

const I18N = {
  vi: {
    nav_home:'Trang chủ', nav_women:'Nữ', nav_new:'Mới Về', nav_best:'Bán Chạy', nav_sale:'Sale',
    hotline:'Gọi ngay',
    announce_main:'Bộ sưu tập Thu Đông 2026 | Khám phá ngay',
    announce:'Giao hàng COD toàn quốc, kiểm tra hàng trước khi thanh toán',
    announce_2:'Mua từ 3 sản phẩm: giảm 5% toàn đơn + miễn phí vận chuyển',
    announce_3:'Bộ sưu tập Thu Đông 2026 đã có mặt', announce_4:'Miễn phí đổi size toàn quốc',
    trust_1:'Hàng chuẩn 100%', trust_2:'Giao COD toàn quốc', trust_3:'Miễn phí đổi size toàn quốc', trust_4:'Tư vấn qua Facebook & Hotline', trust_5:'Kiểm tra hàng trước khi thanh toán',
    mega_lookbook_title:'Lookbook Thu Đông', mega_lookbook_desc:'Khám phá câu chuyện thời trang mùa này qua ống kính Déla.',
    mega_all_link:'Tất cả sản phẩm', mega_hot_link:'Tổng hợp tất cả mẫu hot', mega_sale_link:'Giá đặc biệt: Sale',
    hero_eyebrow:'Bộ sưu tập Thu Đông 2026',
    hero_link_dam:'Xem Đầm', hero_link_set:'Xem Set đồ', hero_link_more:'Xem bộ sưu tập',
    hero_title:'Vẻ đẹp tối giản,<br>tinh thần rõ ràng.',
    hero_cta:'Khám phá bộ sưu tập',
    split_collection_title:'Bộ sưu tập Hè', split_new_title:'Bộ sưu tập Đông', split_shop_now:'Khám phá',
    hero2_eyebrow:'Ưu đãi đặc biệt', hero2_title:'Giảm đến 20%<br>cho đơn đầu tiên', hero2_cta:'Khám phá',
    hero3_eyebrow:'Hàng mới về mỗi tuần', hero3_title:'Khám phá thiết kế<br>mới nhất từ Déla',
    promo_dam:'Ưu đãi Đầm', promo_set:'Bộ sưu tập Set đồ', promo_sale:'Giảm giá đến 30%',
    section_picks:'Tuyển chọn cho bạn', tab_new:'Mới Về', tab_best:'Bán Chạy', tab_trend:'Xu Hướng',
    section_colors:'Xem theo màu sắc', section_ig:'Được yêu thích trên Instagram',
    shelf_dam:'Đầm được yêu thích', shelf_set:'Set đồ tiện lợi', shelf_see_all:'Xem tất cả →',
    autoscroll_title:'Sản phẩm nổi bật',
    cat_tiles_title:'Mua sắm theo danh mục',
    promo_popup_pct:'Giảm 5%', promo_popup_text:'Giảm ngay 5% toàn đơn và miễn phí vận chuyển toàn quốc khi mua từ 3 sản phẩm trở lên.', promo_popup_head:'Mua từ 3 sản phẩm, nhận ngay:', promo_popup_ship:'Miễn phí ship toàn quốc',
    promo_popup_cta:'Khám phá ngay', promo_popup_skip:'Để sau', promo_tab:'5% + Freeship',
    lv_eb_dam:'Đầm', lv_t_dam:'Thiết kế nổi bật', lv_b_dam1:'Xem tất cả đầm', lv_b_dam2:'Hàng mới về', lv_eb_set:'Set đồ', lv_t_set:'Set đồ được yêu thích', lv_b_set1:'Xem tất cả set đồ', lv_b_set2:'Chân váy', lv_eb_new:'Mới về', lv_t_new:'Tuyển chọn cho bạn', lv_b_new1:'Xem hàng mới về', lv_b_new2:'Bán chạy nhất',
    coll_tab_all:'Tất cả', coll_tab_new:'Mới về', coll_tab_dam:'Đầm', coll_tab_set:'Set đồ', coll_tab_vay:'Chân váy', coll_tab_ao:'Áo', coll_tab_quan:'Quần', coll_tab_ngan:'Đồ ngắn', coll_tab_dai:'Đồ dài', coll_tab_sale:'Giảm giá', coll_filter_fab:'Bộ lọc &amp; Sắp xếp', coll_hero_sub:'Bộ sưu tập Thu Đông 2026. Những thiết kế tối giản, chất liệu chọn lọc và đường cắt tinh tế, dành cho người phụ nữ hiện đại.', coll_all_title:'Tất cả sản phẩm', coll_new_title:'Hàng mới về', coll_sale_title:'Ưu đãi',
    fest_eyebrow:'Mùa lễ hội', fest_title:'Khám phá những thiết kế<br>dành riêng cho mùa lễ hội', fest_t1:'Đầm dạ tiệc', fest_t2:'Set lụa & sơ mi', fest_t3:'Đồ dài thanh lịch', fest_t4:'Bộ sưu tập Thu Đông', fest_t_ao:'Áo', fest_t_dai:'Đồ dài thanh lịch', fest_t_dong:'Đồ đông', fest_t_new:'Mới về',
    promo_popup_eyebrow:'Ưu đãi dành riêng cho bạn', promo_popup_caption:'Bộ sưu tập Thu Đông 2026', promo_popup_off:'Giảm toàn đơn', promo_perk_1:'Kiểm tra hàng trước khi thanh toán', promo_perk_2:'Miễn phí đổi size toàn quốc', promo_perk_3:'Giao COD toàn quốc',
    home_reviews_title:'Khách hàng nói gì về Déla',
    brand_story_eyebrow:'Câu chuyện Déla', privacy_eyebrow:'Chính sách bảo mật', brand_story_title:'Vẻ đẹp bắt đầu từ sự tối giản',
    brand_story_body:'Déla ra đời từ mong muốn mang đến những thiết kế tối giản, chất liệu bền vững và phù hợp với người phụ nữ hiện đại. Mỗi sản phẩm đều được chọn lọc kỹ lưỡng, chú trọng vào sự thoải mái và tinh tế trong từng đường cắt.',
    breadcrumb_home:'Trang chủ', breadcrumb_all:'Tất cả sản phẩm',
    filter_cat:'Danh mục', filter_collection:'Bộ sưu tập', filter_pattern:'Họa tiết', filter_color:'Màu sắc', filter_size:'Kích cỡ', filter_price:'Khoảng giá', filter_clear:'Xóa bộ lọc', filter_toggle:'Bộ lọc',
    cat_tile_dam:'Váy', cat_tile_set:'Set đồ', cat_tile_vay:'Chân váy', cat_tile_sale:'Giảm giá',
    filter_maxprice:'Tối đa',
    sort_newest:'Mới nhất', sort_price_asc:'Giá: Thấp đến cao', sort_price_desc:'Giá: Cao đến thấp', sort_best:'Bán chạy',
    results_suffix:'sản phẩm', no_results:'Không tìm thấy sản phẩm phù hợp với bộ lọc.',
    quick_view:'Xem nhanh', badge_new:'Mới', badge_low:'Còn', badge_soldout:'Hết hàng', badge_preorder:'Pre-order',
    wishlist_title:'Yêu thích', wishlist_empty:'Danh sách yêu thích của bạn đang trống.', wishlist_cta:'Khám phá sản phẩm', wishlist_back_to_product:'← Quay lại sản phẩm',
    pd_size_guide:'Hướng dẫn chọn size', pd_ask_fb:'Nhắn Facebook tư vấn', pd_call_order:'Gọi đặt hàng', fb_copied:'Đã sao chép — dán (Ctrl/⌘+V) vào khung chat rồi gửi nhé', fbod_title:'Gửi tin đặt hàng cho Déla', fbod_sub:'Bấm nút bên dưới: tin nhắn được sao chép và khung chat Facebook mở ra — bạn chỉ cần dán (Ctrl/⌘+V) rồi gửi.', fbod_go:'Sao chép & mở chat Facebook', fbod_alt:'Hoặc gọi đặt hàng:', qb_ask_fb:'Cần tư vấn thêm? Nhắn Facebook cho Déla', pd_soldout_note:'Sản phẩm tạm hết hàng ở tất cả các size, vui lòng chọn màu khác hoặc quay lại sau.', pd_qty:'Số lượng', pd_buy_now:'Đăng ký mua hàng' /* chế độ chat: 'Nhắn Facebook đặt hàng' */, pd_guarantee:'Chưa cần thanh toán, nhân viên Déla sẽ gọi lại tư vấn size và xác nhận đơn trong ít phút.' /* chế độ chat: 'Tin nhắn có sẵn mẫu, màu, size bạn chọn — Déla tư vấn và chốt đơn ngay trên Messenger. Giao COD, kiểm tra hàng trước khi thanh toán.' */, pd_landing_eyebrow:'Bộ sưu tập giới hạn', pd_buy_now_short:'Đăng ký mua hàng' /* chế độ chat: 'Nhắn đặt hàng' */, pd_add_cart:'+ Thêm vào danh sách',
    pd_stock_note:'Chỉ còn', pd_stock_note2:'sản phẩm, đăng ký sớm để giữ size!',
    pd_reviews:'Đánh giá khách hàng', pd_sold_prefix:'Đã bán', pd_like_suffix:'lượt thích', pd_related:'Có thể bạn cũng thích', pd_color:'Màu sắc', voucher_cod:'Giao COD toàn quốc', voucher_exchange:'Đổi size miễn phí', voucher_defect:'Đổi size trong 5 ngày',
    pd_countdown_label:'Ưu đãi kết thúc trong',
    pd_policy_title:'Chính sách bán hàng',
    pd_policy_warranty_title:'Đổi size', pd_policy_warranty_body:'Miễn phí đổi size trong vòng 5 ngày kể từ khi nhận hàng',
    pd_policy_shipping_title:'Vận chuyển', pd_policy_shipping_body:'Giao COD toàn quốc, nhận hàng trong 2-5 ngày',
    pd_policy_payment_title:'Thanh toán', pd_policy_payment_body:'Kiểm tra hàng, ưng ý mới thanh toán (COD)',
    pd_policy_hotline_title:'Hotline tư vấn', pd_policy_hotline_body:'Gọi hotline {phone} để được tư vấn',
    review_helpful:'Hữu ích', review_like:'Thích', review_reply:'Phản hồi',
    review_sort_label:'Sắp xếp theo', review_sort_newest:'Mới nhất', review_sort_helpful:'Hữu ích nhất',
    pd_fbpage_category:'Thiết kế & Thời trang', pd_fbpage_follow:'Theo dõi', pd_fbpage_message:'Nhắn tin',
    pd_fbpage_desc:'Phong cách hướng đến sự trẻ trung, năng động nhưng vẫn giữ được nét thanh lịch cần có.',
    pd_fbpage_followers:'Người theo dõi', pd_fbpage_posts:'Bài viết', pd_fbpage_verified:'Đã xác minh',
    pd_acc_desc_title:'Mô tả sản phẩm', pd_acc_desc_body:'Thiết kế tối giản với đường cắt tinh tế, tôn dáng và dễ phối đồ. Phù hợp cho môi trường công sở lẫn dạo phố.',
    pd_acc_material_title:'Chất liệu & bảo quản', pd_acc_material_body:'Chất liệu cao cấp, thoáng khí, ít nhăn. Giặt tay hoặc giặt máy ở chế độ nhẹ, không dùng chất tẩy, ủi ở nhiệt độ thấp.',
    pd_acc_order_title:'Quy trình đăng ký & nhận hàng', pd_acc_order_body:'Bấm nút "Đăng ký tư vấn" phía trên và để lại họ tên, số điện thoại, địa chỉ nhận hàng. Nhân viên Déla sẽ <b>gọi lại tư vấn size và xác nhận đơn</b> với bạn, đơn chỉ được giao sau khi bạn đồng ý qua điện thoại. Hàng được giao COD toàn quốc trong 2-5 ngày, bạn kiểm tra sản phẩm rồi mới thanh toán. Website không thu tiền trực tuyến.', pd_acc_return_title:'Đổi trả & bảo hành', pd_acc_return_body:'Déla <b>hỗ trợ đổi size miễn phí trong vòng 5 ngày</b> kể từ khi bạn nhận hàng, với điều kiện sản phẩm còn nguyên tem mác, chưa qua sử dụng (số đo có thể chênh lệch 2-3cm tuỳ form dáng mỗi người). Sau khi đã nhận hàng và thanh toán, shop <b>không nhận đổi/trả lại sản phẩm vì bất kỳ lý do nào</b>, và không hỗ trợ đổi sang mẫu sản phẩm khác. Nếu kiểm tra hàng thấy không ưng ý và từ chối nhận, bạn vui lòng thanh toán phí ship 35.000đ cho đơn vị vận chuyển.', pd_acc_sizechart_title:'Bảng size', size_chart_see_full:'Xem đầy đủ số đo + tìm size phù hợp cho bạn →',
    size_guide_hint:'Nhập chiều cao và cân nặng của bạn để nhận gợi ý size phù hợp:', size_guide_height:'Chiều cao (cm)', size_guide_weight:'Cân nặng (kg)', size_guide_btn:'Gợi ý size cho tôi', size_guide_result:'Size gợi ý cho bạn',
    sg_col_size:'Size', sg_col_weight:'Cân nặng (kg)', sg_col_height:'Chiều cao (cm)', sg_col_bust:'Ngực (cm)', sg_col_waist:'Eo (cm)', sg_col_hip:'Mông (cm)',
    sg_note:'Số đo có thể chênh lệch 2-3cm tùy thuộc vào độ co giãn của vải và form mỗi sản phẩm khác nhau.',
    quickview_detail:'Xem chi tiết sản phẩm',
    cart_title:'Danh sách tư vấn', cart_empty:'Chưa có sản phẩm nào trong danh sách.<br>Chọn sản phẩm và bấm "Thêm vào danh sách tư vấn" để gộp nhiều món trong 1 lần đăng ký tư vấn.',
    cart_subtotal:'Tạm tính', cart_submit:'Gửi đăng ký tư vấn',
    order_discount:'Ưu đãi giảm', order_title:'Đăng ký nhận tư vấn', quickbuy_title:'Đăng ký tư vấn nhanh', quickbuy_step_product:'Sản phẩm', quickbuy_step_shipping:'Thông tin giao hàng', quickbuy_step_confirm:'Gửi đăng ký', order_subtotal:'Tạm tính (dự kiến)', order_shipping:'Phí vận chuyển (dự kiến)', order_total:'Tổng cộng', order_name:'Họ và tên', order_phone:'Số điện thoại',
    order_address:'Địa chỉ chi tiết', order_province:'Tỉnh/Thành phố', order_province_placeholder:'Chọn tỉnh/thành phố', order_ward:'Phường/Xã', order_note:'Ghi chú (tùy chọn)', order_confirm:'Gửi đăng ký tư vấn',
    order_hint:'Chưa cần thanh toán. Sau khi gửi, nhân viên Déla sẽ gọi điện tư vấn size và chốt đơn với bạn; bạn chỉ thanh toán khi nhận hàng (COD). Bằng việc gửi đăng ký, bạn đồng ý với Điều khoản sử dụng và Chính sách bảo mật của Déla.',
    order_success_title:'Đã nhận đăng ký', order_success_body:'Nhân viên Déla sẽ gọi cho bạn trong ít phút để tư vấn và chốt đơn. Nếu muốn được hỗ trợ nhanh hơn, bạn có thể nhắn cho shop qua 1 trong 2 nút bên dưới.',
    order_success_thanks:'Cảm ơn', order_success_thanks_suffix:'đã tin tưởng Déla! 🎉', order_success_subtitle:'Thông tin đăng ký của bạn đã được ghi nhận',
    order_success_thanks_title:'Cảm ơn quý khách đã chọn Déla', order_success_delivery_note:'Chúng tôi đã nhận được thông tin và sẽ sớm gọi lại cho bạn.', order_back_home:'Về trang chủ',
    ty_eyebrow:'Đã nhận đăng ký', ty_order_no_label:'Mã đăng ký',
    ty_step1_title:'Nhân viên gọi tư vấn & chốt đơn', ty_step1_body:'Shop sẽ gọi điện hoặc nhắn tin xác nhận với bạn trong ít phút tới.',
    ty_step2_title:'Đóng gói cẩn thận', ty_step2_body:'Sản phẩm được kiểm tra kỹ và đóng gói trong vòng 24 giờ.',
    ty_step3_title:'Giao hàng & thanh toán', ty_step3_body:'Nhận hàng trong 2-5 ngày, thanh toán khi nhận (COD) trên toàn quốc.',
    order_continue_shopping:'Tiếp tục khám phá thêm →',
    order_open_messenger:'Nhắn Zalo cho Déla', order_close:'Đóng',
    search_placeholder:'Tìm kiếm sản phẩm, danh mục, màu sắc...', search_results_label:'Kết quả tìm kiếm', search_no_results:'Không tìm thấy sản phẩm phù hợp.',
    footer_about_title:'Về Déla', footer_about_desc:'Thời trang nữ tối giản, chất liệu bền vững, thiết kế dành cho phụ nữ hiện đại.',
    footer_support_title:'Hỗ trợ khách hàng',
    footer_link_story:'Câu chuyện thương hiệu', footer_link_fanpage:'Fanpage Facebook', footer_link_store:'Cửa hàng', footer_link_lookbook:'Lookbook',
    footer_link_order_guide:'Quy trình đăng ký & nhận hàng', footer_link_size_guide:'Hướng dẫn chọn size', footer_link_cod_policy:'Chính sách giao hàng COD', footer_link_return_policy:'Miễn phí đổi size trên toàn quốc', footer_link_terms:'Điều khoản sử dụng', footer_link_privacy:'Chính sách bảo mật',
    shipping_eyebrow:'Chính sách vận chuyển', return_eyebrow:'Chính sách đổi trả & bảo hành', terms_eyebrow:'Điều khoản sử dụng',
    footer_newsletter_title:'Nhận ưu đãi mới', footer_newsletter_desc:'Nhắn Zalo để được tư vấn & nhận mã giảm giá riêng.',
    footer_contact_title:'Liên hệ', footer_link_messenger:'Nhắn Zalo',
        footer_bottom:'© 2026 Déla. Đơn hàng được nhân viên gọi xác nhận trước khi giao · Thanh toán khi nhận hàng (COD).', footer_bottom_short:'© 2026 Déla',
        footer_legal_title:'Liên hệ', footer_legal_name:'Hộ Kinh Doanh Thời Trang Déla', footer_legal_address:'Phường Hà Đông, TP Hà Nội', footer_legal_tax:'MST: 8641154502-001', footer_legal_hotline_label:'Hotline:', footer_legal_status:'Đang hoạt động',
    footer_social:'Facebook · Instagram · TikTok',
    admin_title:'Đơn hàng đã ghi nhận (phiên hiện tại)', admin_hint:'Danh sách này chỉ lưu tạm trên trình duyệt đang mở, sẽ mất khi tải lại trang. Dùng để xuất file Excel tổng hợp nhanh.',
    admin_export:'⬇ Tải Excel tất cả đơn trong phiên này',
    toast_wish_add:'Đã thêm vào yêu thích ♥', toast_wish_remove:'Đã xóa khỏi yêu thích',
    toast_size_required:'Vui lòng chọn kích cỡ', toast_added_cart:'Đã thêm vào danh sách tư vấn',
    toast_size_measure:'Vui lòng nhập đủ chiều cao và cân nặng', toast_order_fill:'Vui lòng điền đầy đủ Họ tên, SĐT và Địa chỉ',
    bottom_home:'Trang chủ', bottom_search:'Tìm kiếm', bottom_wish:'Yêu thích', bottom_cart:'Đã chọn', bottom_price_label:'Giá SP',
    admin_link:'Quản trị',
    tt_theme:'Chế độ sáng/tối', xmas_greet:'Giáng Sinh An Lành', mnav_help:'Bạn cần hỗ trợ?', mnav_call:'Gọi cho chúng tôi', mnav_dark:'Giao diện tối', mnav_lang:'Ngôn ngữ', tt_search:'Tìm kiếm', tt_orderlog:'Xem đơn hàng đã ghi nhận (phiên này)', tt_messenger:'Nhắn Zalo',
  },
  en: {
    nav_home:'Home', nav_women:'Women', nav_new:'New In', nav_best:'Best Sellers', nav_sale:'Sale',
    hotline:'Call now',
    announce_main:'Fall Winter 2026 Collection | Explore now',
    announce:'Cash on delivery nationwide, inspect before you pay',
    announce_2:'Buy 3+ items: 5% off your order + free shipping',
    announce_3:'The Fall Winter 2026 Collection is here', announce_4:'Free size exchange nationwide',
    trust_1:'100% Authentic', trust_2:'COD Nationwide', trust_3:'Free Size Exchange', trust_4:'Support via Facebook & Hotline', trust_5:'Inspect Before You Pay',
    mega_lookbook_title:'Fall/Winter Lookbook', mega_lookbook_desc:'Discover this season\'s story through the lens of Déla.',
    mega_all_link:'All Products', mega_hot_link:'All Hot Styles', mega_sale_link:'Special Prices: Sale',
    hero_eyebrow:'Fall Winter 2026 Collection',
    hero_link_dam:'Shop Dresses', hero_link_set:'Shop Sets', hero_link_more:'Shop the collection',
    split_collection_title:'The Summer Collection', split_new_title:'The Winter Collection', split_shop_now:'Discover',
    hero2_eyebrow:'Special Offer', hero2_title:'Save up to 20%<br>on your first order', hero2_cta:'Explore',
    hero3_eyebrow:'New Arrivals Every Week', hero3_title:"Discover Déla's<br>latest designs",
    promo_dam:'Dresses On Sale', promo_set:'Shop the Sets', promo_sale:'Up To 30% Off',
    hero_title:'Beauty in simplicity,<br>a clear spirit.',
    hero_cta:'Explore the collection',
    section_picks:'Curated For You', tab_new:'New In', tab_best:'Best Sellers', tab_trend:'Trending',
    section_colors:'Shop By Color', section_ig:'Loved On Instagram',
    shelf_dam:'Loved Dresses', shelf_set:'Effortless Sets', shelf_see_all:'View all →',
    autoscroll_title:'Trending Now',
    cat_tiles_title:'Shop by Category',
    promo_popup_pct:'5% Off', promo_popup_text:'Get 5% off your entire order and free nationwide shipping when you buy 3 or more items.', promo_popup_head:'Buy 3 or more items and get:', promo_popup_ship:'Free nationwide shipping',
    promo_popup_cta:'Explore Now', promo_popup_skip:'Maybe later', promo_tab:'5% + Free ship',
    lv_eb_dam:'Dresses', lv_t_dam:'Signature Designs', lv_b_dam1:'Discover All Dresses', lv_b_dam2:'New Arrivals', lv_eb_set:'Sets', lv_t_set:'Most-Loved Sets', lv_b_set1:'Discover All Sets', lv_b_set2:'Skirts', lv_eb_new:'New In', lv_t_new:'Curated for You', lv_b_new1:'Explore New Arrivals', lv_b_new2:'Best Sellers',
    coll_tab_all:'View All', coll_tab_new:'New In', coll_tab_dam:'Dresses', coll_tab_set:'Sets', coll_tab_vay:'Skirts', coll_tab_ao:'Tops', coll_tab_quan:'Pants', coll_tab_ngan:'Short', coll_tab_dai:'Long', coll_tab_sale:'Sale', coll_filter_fab:'Filters &amp; Sort', coll_hero_sub:'Fall Winter 2026 Collection. Minimal designs, selected fabrics and refined cuts, for the modern woman.', coll_all_title:'All Products', coll_new_title:'New Arrivals', coll_sale_title:'Offers',
    fest_eyebrow:'The Holiday Season', fest_title:'Discover pieces designed<br>for the festive season', fest_t1:'Evening dresses', fest_t2:'Silk & shirt sets', fest_t3:'Elegant long styles', fest_t4:'Fall Winter Collection', fest_t_ao:'Tops', fest_t_dai:'Elegant long styles', fest_t_dong:'Winter edit', fest_t_new:'New arrivals',
    promo_popup_eyebrow:'An offer just for you', promo_popup_caption:'Fall Winter 2026 Collection', promo_popup_off:'Off your order', promo_perk_1:'Inspect before you pay', promo_perk_2:'Free size exchange nationwide', promo_perk_3:'Cash on delivery nationwide',
    home_reviews_title:'What Our Customers Say',
    brand_story_eyebrow:'The Déla Story', privacy_eyebrow:'Privacy Policy', brand_story_title:'Beauty starts with simplicity',
    brand_story_body:"Déla was born from a desire to bring minimalist designs, sustainable materials, and pieces suited for the modern woman. Every product is carefully curated with comfort and refined cuts in mind.",
    breadcrumb_home:'Home', breadcrumb_all:'All Products',
    filter_cat:'Category', filter_collection:'Collection', filter_pattern:'Pattern', filter_color:'Color', filter_size:'Size', filter_price:'Price Range', filter_clear:'Clear Filters', filter_toggle:'Filters',
    cat_tile_dam:'Dresses', cat_tile_set:'Sets', cat_tile_vay:'Skirts', cat_tile_sale:'Sale',
    sg_col_size:'Size', sg_col_weight:'Weight (kg)', sg_col_height:'Height (cm)', sg_col_bust:'Bust (cm)', sg_col_waist:'Waist (cm)', sg_col_hip:'Hip (cm)',
    sg_note:'Measurements may vary by 2-3cm depending on fabric stretch and the fit of each item.',
    filter_maxprice:'Up to',
    sort_newest:'Newest', sort_price_asc:'Price: Low to High', sort_price_desc:'Price: High to Low', sort_best:'Best Sellers',
    results_suffix:'products', no_results:'No products match your filters.',
    quick_view:'Quick view', badge_new:'New', badge_low:'Only', badge_soldout:'Sold out', badge_preorder:'Pre-order',
    wishlist_title:'Wishlist', wishlist_empty:'Your wishlist is empty.', wishlist_cta:'Discover products', wishlist_back_to_product:'← Back to product',
    pd_size_guide:'Size Guide', pd_ask_fb:'Ask us on Facebook', pd_call_order:'Call to order', fb_copied:'Copied — paste it (Ctrl/⌘+V) into the chat and send', fbod_title:'Send your order to Déla', fbod_sub:'Tap the button below: the message is copied and the Facebook chat opens — just paste (Ctrl/⌘+V) and send.', fbod_go:'Copy & open Facebook chat', fbod_alt:'Or call to order:', qb_ask_fb:'Need advice? Message Déla on Facebook', pd_soldout_note:'This item is currently out of stock in all sizes, please try another color or check back later.', pd_qty:'Quantity', pd_buy_now:'Place an order' /* chat mode: 'Order via Facebook' */, pd_guarantee:'No payment needed now, a Déla stylist will call you to advise on size and confirm your order within minutes.' /* chat mode: 'Your message comes pre-filled with the style, colour and size you picked — Déla will advise and confirm your order on Messenger. Cash on delivery, inspect before you pay.' */, pd_landing_eyebrow:'Limited Collection', pd_buy_now_short:'Place an order' /* chat mode: 'Order now' */, pd_add_cart:'+ Add to list',
    pd_stock_note:'Only', pd_stock_note2:'left, request early to hold your size!',
    pd_reviews:'Customer Reviews', pd_sold_prefix:'Sold', pd_like_suffix:'likes', pd_related:'You May Also Like', pd_color:'Color', voucher_cod:'COD Nationwide', voucher_exchange:'Free Size Exchange', voucher_defect:'5-Day Size Exchange',
    pd_policy_title:'Store Policies',
    pd_policy_warranty_title:'Size Exchange', pd_policy_warranty_body:'Free size exchange within 5 days of receiving your order',
    pd_policy_shipping_title:'Shipping', pd_policy_shipping_body:'COD nationwide, arrives in 2-5 days',
    pd_policy_payment_title:'Payment', pd_policy_payment_body:'Inspect your order, then pay on delivery (COD)',
    pd_policy_hotline_title:'Support Hotline', pd_policy_hotline_body:'Call hotline {phone} for advice',
    review_helpful:'Helpful', review_like:'Like', review_reply:'Reply',
    review_sort_label:'Sort by', review_sort_newest:'Newest', review_sort_helpful:'Most helpful',
    pd_fbpage_category:'Design & Fashion', pd_fbpage_follow:'Follow', pd_fbpage_message:'Message',
    pd_fbpage_desc:'A style that leans young and dynamic, while keeping the elegance you need.',
    pd_fbpage_followers:'Followers', pd_fbpage_posts:'Posts', pd_fbpage_verified:'Verified',
    pd_countdown_label:"Today's offer ends in",
    pd_acc_desc_title:'Product Description', pd_acc_desc_body:'A minimalist design with refined cuts that flatters the figure and pairs easily. Suitable for both office and street wear.',
    pd_acc_material_title:'Material & Care', pd_acc_material_body:'Premium, breathable, low-wrinkle fabric. Hand wash or gentle machine wash, no bleach, iron on low heat.',
    pd_acc_order_title:'How requests & delivery work', pd_acc_order_body:'Tap "Request a consultation" above and leave your name, phone number and delivery address. A Déla staff member will <b>call you to advise on size and confirm the order</b>, nothing ships until you agree by phone. Orders are delivered COD nationwide within 2-5 days, and you inspect the item before paying. No online payment is taken on this website.', pd_acc_return_title:'Exchanges & Warranty', pd_acc_return_body:'Déla offers a <b>free size exchange within 5 days</b> of receiving your order, as long as the item still has its original tags and hasn\'t been worn (measurements may vary 2-3cm depending on individual body shape). Once you have received and paid for your order, we <b>do not accept returns or exchanges for any reason</b>, and we do not support exchanging for a different product. If you inspect the item and decide not to accept it, please pay the 35,000₫ shipping fee to the courier.', pd_acc_sizechart_title:'Size Chart', size_chart_see_full:'See full measurements + find your size →',
    size_guide_hint:'Enter your height and weight to get a size recommendation:', size_guide_height:'Height (cm)', size_guide_weight:'Weight (kg)', size_guide_btn:'Recommend my size', size_guide_result:'Recommended size for you',
    quickview_detail:'View product details',
    cart_title:'Consultation list', cart_empty:'Your consultation list is empty.<br>Pick items and tap "Add to consultation list" to combine several in one request.',
    cart_subtotal:'Subtotal', cart_submit:'Send request',
    order_discount:'Discount', order_title:'Request a consultation', quickbuy_title:'Quick request', quickbuy_step_product:'Product', quickbuy_step_shipping:'Shipping details', quickbuy_step_confirm:'Send request', order_subtotal:'Subtotal (estimated)', order_shipping:'Shipping (estimated)', order_total:'Total', order_name:'Full Name', order_phone:'Phone Number',
    order_address:'Detailed Address', order_province:'Province/City', order_province_placeholder:'Select province/city', order_ward:'Ward/Commune', order_note:'Note (optional)', order_confirm:'Request a consultation',
    order_hint:'No payment needed now. After you send this, a Déla staff member will call to advise on size and confirm your order; you only pay on delivery (COD). By sending this request, you agree to Déla\'s Terms of Service and Privacy Policy.',
    order_success_title:'Request received', order_success_body:'A Déla staff member will call you within minutes to advise and confirm your order. For faster support, you can also message us using one of the buttons below.',
    order_success_thanks:'Thank you', order_success_thanks_suffix:'for trusting Déla! 🎉', order_success_subtitle:'Your request has been received',
    order_success_thanks_title:'Thank you for choosing Déla', order_success_delivery_note:'We have received your details and will call you back shortly.', order_back_home:'Back to homepage',
    ty_eyebrow:'Request received', ty_order_no_label:'Request no.',
    ty_step1_title:'We call to advise & confirm', ty_step1_body:'Our team will call or message you to confirm within a few minutes.',
    ty_step2_title:'Careful packing', ty_step2_body:'Your items are checked and packed within 24 hours.',
    ty_step3_title:'Delivery & payment', ty_step3_body:'Arrives in 2-5 days, cash on delivery (COD) nationwide.',
    order_continue_shopping:'Continue exploring →',
    order_open_messenger:'Message Déla on Zalo', order_close:'Close',
    search_placeholder:'Search products, categories, colors...', search_results_label:'Search Results', search_no_results:'No matching products found.',
    footer_about_title:'About Déla', footer_about_desc:'Minimalist womenswear, sustainable materials, designed for the modern woman.',
    footer_support_title:'Customer support',
    footer_link_story:'Our Story', footer_link_fanpage:'Facebook Fanpage', footer_link_store:'Store', footer_link_lookbook:'Lookbook',
    footer_link_order_guide:'How requests & delivery work', footer_link_size_guide:'Size guide', footer_link_cod_policy:'COD shipping policy', footer_link_return_policy:'Free nationwide size exchange', footer_link_terms:'Terms of Service', footer_link_privacy:'Privacy Policy',
    shipping_eyebrow:'Shipping Policy', return_eyebrow:'Return & Warranty Policy', terms_eyebrow:'Terms of Service',
    footer_newsletter_title:'Get New Offers', footer_newsletter_desc:'Message us on Zalo for styling advice & a private discount code.',
    footer_contact_title:'Contact', footer_link_messenger:'Message on Zalo',
        footer_bottom:'© 2026 Déla. Every order is confirmed by phone before shipping · Cash on delivery (COD).', footer_bottom_short:'© 2026 Déla',
        footer_legal_title:'Contact', footer_legal_name:'Déla Fashion Household Business', footer_legal_address:'Ha Dong Ward, Hanoi', footer_legal_tax:'Tax code: 8641154502-001', footer_legal_hotline_label:'Hotline:', footer_legal_status:'Active',
    footer_social:'Facebook · Instagram · TikTok',
    admin_title:'Orders recorded (this session)', admin_hint:'This list is only stored temporarily in this browser tab and will be lost on reload. Use it to export a combined Excel file quickly.',
    admin_export:'⬇ Download Excel of all orders this session',
    toast_wish_add:'Added to wishlist ♥', toast_wish_remove:'Removed from wishlist',
    toast_size_required:'Please select a size', toast_added_cart:'Added to consultation list',
    toast_size_measure:'Please enter both height and weight', toast_order_fill:'Please fill in Name, Phone and Address',
    bottom_home:'Home', bottom_search:'Search', bottom_wish:'Wishlist', bottom_cart:'Selected', bottom_price_label:'Item Price',
    admin_link:'Admin',
    tt_theme:'Light/Dark mode', xmas_greet:'Merry Christmas', mnav_help:'Can we help you?', mnav_call:'Call us', mnav_dark:'Dark mode', mnav_lang:'Language', tt_search:'Search', tt_orderlog:'View orders recorded (this session)', tt_messenger:'Message on Zalo',
  }
};

function t(key){
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.vi[key] || key;
}

function setLang(lang){
  currentLang = lang;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el=>{ el.innerHTML = t(el.getAttribute('data-i18n')); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{ el.placeholder = t(el.getAttribute('data-i18n-placeholder')); });
  document.querySelectorAll('[data-i18n-title]').forEach(el=>{ el.title = t(el.getAttribute('data-i18n-title')); });
  document.querySelectorAll('.lang-btn').forEach(b=> b.classList.toggle('active', b.dataset.lang===lang));
  const storyVi = document.getElementById('brandStoryVi'), storyEn = document.getElementById('brandStoryEn');
  if(storyVi && storyEn){ storyVi.style.display = lang==='vi' ? 'block' : 'none'; storyEn.style.display = lang==='en' ? 'block' : 'none'; }
  const privVi = document.getElementById('privacyVi'), privEn = document.getElementById('privacyEn');
  if(privVi && privEn){ privVi.style.display = lang==='vi' ? 'block' : 'none'; privEn.style.display = lang==='en' ? 'block' : 'none'; }
  // 3 trang chính sách/điều khoản mới (vận chuyển, đổi trả, điều khoản sử dụng) — cùng 1 kiểu
  // chuyển đổi ngôn ngữ như privacyVi/privacyEn ở trên.
  [['shippingVi','shippingEn'],['returnVi','returnEn'],['termsVi','termsEn'],['orderGuideVi','orderGuideEn']].forEach(([viId,enId])=>{
    const vi = document.getElementById(viId), en = document.getElementById(enId);
    if(vi && en){ vi.style.display = lang==='vi' ? 'block' : 'none'; en.style.display = lang==='en' ? 'block' : 'none'; }
  });
  // Render lại các phần tạo bằng JS để áp dụng ngôn ngữ mới
  renderMegaMenu();
  renderHomeGrid();
  renderColorGrid();
  if(typeof renderCollSlogan==='function') renderCollSlogan();
  if(document.getElementById('view-collection').classList.contains('active')){ renderFilterUI(); renderCollectionGrid(); }
  if(document.getElementById('view-wishlist').classList.contains('active')) renderWishlistPage();
  if(pdState.product) renderProductDetail();
  if(document.getElementById('cartDrawer').classList.contains('show')) renderCartDrawer();
}
