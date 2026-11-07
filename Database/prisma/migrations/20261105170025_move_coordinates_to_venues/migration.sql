-- Draft for review. Not applied to the application database.
-- One map pin belongs to a venue, not to each court inside that venue.
-- MySQL DDL is not transactional: stop application writes and back up the
-- existing court coordinates before applying this migration.

-- 1. Fail BEFORE permanent changes when a venue has conflicting coordinates
-- without an explicit representative below. A duplicate PRIMARY KEY error
-- here means those venues must be reviewed, not that this guard should be removed.
-- The temporary table exists only for this migration connection.
CREATE TEMPORARY TABLE `_venue_coordinate_transfer_guard` (
    `id` INT NOT NULL PRIMARY KEY
);
INSERT INTO `_venue_coordinate_transfer_guard` (`id`) VALUES (1);

INSERT INTO `_venue_coordinate_transfer_guard` (`id`)
SELECT 1
FROM `cum_san` AS c
JOIN `san` AS s ON s.`maCumSan` = c.`maCumSan`
WHERE s.`kinhDo` IS NOT NULL AND s.`viDo` IS NOT NULL
GROUP BY c.`maCumSan`, c.`tenCumSan`, c.`diaChi`
HAVING COUNT(DISTINCT s.`kinhDo`, s.`viDo`) > 1
   AND NOT (
       (c.`tenCumSan` = 'AdSp Linh Trung'
        AND c.`diaChi` = 'Khu vực Linh Trung, TP. Hồ Chí Minh (địa điểm mẫu)'
        AND MAX(s.`kinhDo` = 106.8030000 AND s.`viDo` = 10.8700000) = 1)
       OR
       (c.`tenCumSan` = 'AdSp Bình Thạnh'
        AND c.`diaChi` = 'Khu vực Bình Thạnh, TP. Hồ Chí Minh (địa điểm mẫu)'
        AND MAX(s.`kinhDo` = 106.7100000 AND s.`viDo` = 10.8010000) = 1)
   )
LIMIT 1;

-- 2. Add nullable venue coordinates and their integrity constraints.
ALTER TABLE `cum_san`
    ADD COLUMN `kinhDo` DECIMAL(10, 7) NULL,
    ADD COLUMN `viDo` DECIMAL(9, 7) NULL,
    ADD CONSTRAINT `cum_san_kinh_do_range`
        CHECK (`kinhDo` IS NULL OR `kinhDo` BETWEEN -180 AND 180),
    ADD CONSTRAINT `cum_san_vi_do_range`
        CHECK (`viDo` IS NULL OR `viDo` BETWEEN -90 AND 90),
    ADD CONSTRAINT `cum_san_coordinates_pair`
        CHECK ((`kinhDo` IS NULL) = (`viDo` IS NULL));

-- 3. Copy only unambiguous pairs. MIN is safe here because HAVING guarantees
-- exactly one distinct non-null (longitude, latitude) pair for the venue.
UPDATE `cum_san` AS c
JOIN (
    SELECT `maCumSan`, MIN(`kinhDo`) AS `kinhDo`, MIN(`viDo`) AS `viDo`
    FROM `san`
    WHERE `kinhDo` IS NOT NULL AND `viDo` IS NOT NULL
    GROUP BY `maCumSan`
    HAVING COUNT(DISTINCT `kinhDo`, `viDo`) = 1
) AS source ON source.`maCumSan` = c.`maCumSan`
SET c.`kinhDo` = source.`kinhDo`, c.`viDo` = source.`viDo`;

-- 4. Proposed representatives for the TWO KNOWN DEMO venues, for SQL review:
-- Linh Trung: (longitude 106.8030000, latitude 10.8700000).
-- Binh Thanh: (longitude 106.7100000, latitude 10.8010000).
-- These are the base positions in seed.ts; the other court positions are
-- synthetic offsets. Match names AND addresses, never environment-specific IDs.
-- Copy an existing complete pair; do not average or mix coordinates from courts.
UPDATE `cum_san` AS c
JOIN `san` AS s ON s.`maCumSan` = c.`maCumSan`
SET c.`kinhDo` = s.`kinhDo`, c.`viDo` = s.`viDo`
WHERE c.`tenCumSan` = 'AdSp Linh Trung'
  AND c.`diaChi` = 'Khu vực Linh Trung, TP. Hồ Chí Minh (địa điểm mẫu)'
  AND s.`kinhDo` = 106.8030000 AND s.`viDo` = 10.8700000;

UPDATE `cum_san` AS c
JOIN `san` AS s ON s.`maCumSan` = c.`maCumSan`
SET c.`kinhDo` = s.`kinhDo`, c.`viDo` = s.`viDo`
WHERE c.`tenCumSan` = 'AdSp Bình Thạnh'
  AND c.`diaChi` = 'Khu vực Bình Thạnh, TP. Hồ Chí Minh (địa điểm mẫu)'
  AND s.`kinhDo` = 106.7100000 AND s.`viDo` = 10.8010000;

-- 5. Refuse to drop court columns if any source venue still lacks a target pair.
-- Venues with no source coordinates (including VNPay QA) remain NULL / NULL.
INSERT INTO `_venue_coordinate_transfer_guard` (`id`)
SELECT 1
FROM `cum_san` AS c
JOIN `san` AS s ON s.`maCumSan` = c.`maCumSan`
WHERE s.`kinhDo` IS NOT NULL AND s.`viDo` IS NOT NULL
  AND (c.`kinhDo` IS NULL OR c.`viDo` IS NULL)
LIMIT 1;

DROP TEMPORARY TABLE `_venue_coordinate_transfer_guard`;

-- 6. Remove the old checks before dropping their referenced columns.
ALTER TABLE `san`
    DROP CHECK `san_kinh_do_range`,
    DROP CHECK `san_vi_do_range`,
    DROP CHECK `san_coordinates_pair`,
    DROP COLUMN `kinhDo`,
    DROP COLUMN `viDo`;
