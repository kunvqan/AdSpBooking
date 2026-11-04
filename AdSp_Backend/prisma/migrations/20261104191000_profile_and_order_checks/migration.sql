-- Keep legacy orders that were explicitly marked for reconciliation; require a venue for new orders.
ALTER TABLE `don_dat` ADD CONSTRAINT `ck_don_dat_co_so`
  CHECK (`maCumSan` IS NOT NULL OR `canRaSoatDuLieuCu` = 1);

-- Profile address is saved as one validated unit, not as disconnected pieces.
ALTER TABLE `tai_khoan` ADD CONSTRAINT `ck_tai_khoan_dia_chi`
  CHECK ((`maTinh` IS NULL AND `tenTinh` IS NULL AND `maXa` IS NULL AND `tenXa` IS NULL AND `diaChiChiTiet` IS NULL)
    OR (`maTinh` IS NOT NULL AND `tenTinh` IS NOT NULL AND `maXa` IS NOT NULL AND `tenXa` IS NOT NULL AND `diaChiChiTiet` IS NOT NULL));

ALTER TABLE `tai_khoan` ADD CONSTRAINT `ck_tai_khoan_email_xac_minh`
  CHECK (`emailXacMinhLuc` IS NULL OR `email` IS NOT NULL);
