-- تحديث ساعات العمل إلى السبت-الخميس (شغّله مرة واحدة في phpMyAdmin على القاعدة icchospi_icc، تبويب SQL)
UPDATE settings SET value = REPLACE(value, 'الأحد-الخميس', 'السبت-الخميس') WHERE `key` = 'working_hours';
UPDATE page_sections SET data = CAST(REPLACE(CAST(data AS CHAR), 'الأحد - الخميس', 'السبت - الخميس') AS JSON) WHERE CAST(data AS CHAR) LIKE '%(الأحد - الخميس)%';
UPDATE pages SET seo_description = REPLACE(seo_description, 'الأحد-الخميس', 'السبت-الخميس') WHERE seo_description LIKE '%الأحد-الخميس%';
