-- Preserve existing coordinates while allowing address-only applications.
ALTER TABLE `ho_so_chu_san`
    MODIFY `kinhDo` DECIMAL(10, 7) NULL,
    MODIFY `viDo` DECIMAL(9, 7) NULL;
