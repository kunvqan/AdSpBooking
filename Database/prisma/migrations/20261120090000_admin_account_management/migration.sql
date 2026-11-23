ALTER TABLE `tai_khoan`
    ADD COLUMN `phienBanQuanLy` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `biKhoa` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lyDoKhoa` VARCHAR(500) NULL,
    ADD COLUMN `ngayKhoa` DATETIME(0) NULL;
CREATE INDEX `tai_khoan_vaiTro_biKhoa_idx` ON `tai_khoan`(`vaiTro`, `biKhoa`);
