ALTER TABLE `san`
    ADD COLUMN `kinhDo` DECIMAL(10, 7) NULL,
    ADD COLUMN `viDo` DECIMAL(9, 7) NULL,
    ADD CONSTRAINT `san_kinh_do_range` CHECK (`kinhDo` IS NULL OR `kinhDo` BETWEEN -180 AND 180),
    ADD CONSTRAINT `san_vi_do_range` CHECK (`viDo` IS NULL OR `viDo` BETWEEN -90 AND 90),
    ADD CONSTRAINT `san_coordinates_pair` CHECK ((`kinhDo` IS NULL) = (`viDo` IS NULL));
