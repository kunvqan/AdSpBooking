-- Existing accounts keep NULL values and complete their profile after signing in.
ALTER TABLE `tai_khoan`
  ADD COLUMN `ngaySinh` DATE NULL,
  ADD COLUMN `maTinh` VARCHAR(10) NULL,
  ADD COLUMN `tenTinh` VARCHAR(100) NULL,
  ADD COLUMN `maXa` VARCHAR(10) NULL,
  ADD COLUMN `tenXa` VARCHAR(100) NULL,
  ADD COLUMN `diaChiChiTiet` VARCHAR(255) NULL;
