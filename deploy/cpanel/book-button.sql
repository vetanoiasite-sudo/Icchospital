SET NAMES utf8mb4;
-- 1) إضافة عمود زر الحجز (لو مش موجود)
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctors' AND COLUMN_NAME = 'book_enabled');
SET @s := IF(@c = 0, 'ALTER TABLE doctors ADD COLUMN book_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER featured_order', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
-- 2) إلغاء الزر للكل ثم تفعيله للأطباء الموجودين في جدول العيادات
UPDATE doctors SET book_enabled = 0;
UPDATE doctors SET book_enabled = 1 WHERE slug IN (
'أ-د-عمر-ريان',
'د-عبد-الرحمن-عسل',
'أ-د-أحمد-العمراوي',
'د-صدقي-زعلوك',
'د-عبد-المجيد-سعيد-قنديل',
'د-نادية-بدوي',
'د-أميرة-اميل',
'د-بهاء-الشربينى',
'أ-د-محمد-لطفى',
'د-محمود-سالم',
'أ-د-إيمان-الشرقاوى',
'د-محمد-الجندى',
'د-أحمد-نجيب-خبيز',
'لواء-دكتور-اشرف-سالم',
'أ-د-أحمد-مختار',
'أ-د-محمد-الفقى',
'د-أحمد-العباسى',
'د-إسماعيل-فؤاد',
'د-ياسر-مرسى',
'د-هشام-سامى',
'د-أحمد-شاهين',
'أ-د-محمد-أحمد-صدقة',
'د-محمد-السنهوري',
'د-شريف-موسى',
'أ-د-عصام-جوده',
'د-نهى-هشام',
'أ-د-صلاح-الطحان'
);
