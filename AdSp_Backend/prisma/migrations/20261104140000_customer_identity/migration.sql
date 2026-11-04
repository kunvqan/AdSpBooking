ALTER TABLE `tai_khoan`
  MODIFY COLUMN `soDienThoai` VARCHAR(20) NULL,
  MODIFY COLUMN `matKhauHash` VARCHAR(255) NULL,
  ADD COLUMN `emailXacMinhLuc` DATETIME(3) NULL,
  ADD COLUMN `googleSub` VARCHAR(255) NULL;

CREATE UNIQUE INDEX `tai_khoan_googleSub_key` ON `tai_khoan` (`googleSub`);

ALTER TABLE `tai_khoan` ADD CONSTRAINT `ck_tai_khoan_dinh_danh`
  CHECK ((`soDienThoai` IS NOT NULL OR `email` IS NOT NULL)
    AND (`matKhauHash` IS NOT NULL OR `googleSub` IS NOT NULL));
