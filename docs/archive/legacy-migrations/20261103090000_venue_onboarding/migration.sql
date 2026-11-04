ALTER TABLE `cum_san`
  ADD COLUMN `maChuSoHuu` INTEGER NULL,
  ADD COLUMN `daDuyetLuc` DATETIME(3) NULL;

CREATE TABLE `yeu_cau_dang_ky_cum_san` (
  `maYeuCau` INTEGER NOT NULL AUTO_INCREMENT,
  `maYeuCauGui` VARCHAR(100) NOT NULL,
  `maNguoiNop` INTEGER NOT NULL,
  `tenCumSan` VARCHAR(150) NOT NULL,
  `diaChi` VARCHAR(255) NOT NULL,
  `soDienThoai` VARCHAR(20) NOT NULL,
  `email` VARCHAR(254) NULL,
  `moTa` TEXT NULL,
  `viDo` DECIMAL(10, 7) NULL,
  `kinhDo` DECIMAL(10, 7) NULL,
  `trangThai` VARCHAR(20) NOT NULL DEFAULT 'CHO_DUYET',
  `maNguoiDuyet` INTEGER NULL,
  `duyetLuc` DATETIME(3) NULL,
  `lyDoTuChoi` VARCHAR(500) NULL,
  `maCumSan` INTEGER NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maYeuCau`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `cum_san_maChuSoHuu_idx` ON `cum_san` (`maChuSoHuu`);
CREATE UNIQUE INDEX `yeu_cau_dang_ky_cum_san_maCumSan_key` ON `yeu_cau_dang_ky_cum_san` (`maCumSan`);
CREATE UNIQUE INDEX `yeu_cau_dang_ky_cum_san_maYeuCauGui_key` ON `yeu_cau_dang_ky_cum_san` (`maYeuCauGui`);
CREATE INDEX `yeu_cau_dang_ky_cum_san_maNguoiNop_ngayTao_idx` ON `yeu_cau_dang_ky_cum_san` (`maNguoiNop`, `ngayTao`);
CREATE INDEX `yeu_cau_dang_ky_cum_san_trangThai_ngayTao_idx` ON `yeu_cau_dang_ky_cum_san` (`trangThai`, `ngayTao`);

ALTER TABLE `cum_san` ADD CONSTRAINT `cum_san_maChuSoHuu_fkey`
  FOREIGN KEY (`maChuSoHuu`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maNguoiNop_fkey`
  FOREIGN KEY (`maNguoiNop`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maNguoiDuyet_fkey`
  FOREIGN KEY (`maNguoiDuyet`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maCumSan_fkey`
  FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `ck_yeu_cau_dang_ky_trang_thai`
  CHECK (
    (`trangThai` = 'CHO_DUYET' AND `maNguoiDuyet` IS NULL AND `duyetLuc` IS NULL AND `maCumSan` IS NULL)
    OR (`trangThai` = 'DA_DUYET' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `maCumSan` IS NOT NULL)
    OR (`trangThai` = 'TU_CHOI' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `maCumSan` IS NULL AND `lyDoTuChoi` IS NOT NULL)
  );

-- Existing public venues predate the approval workflow.
UPDATE `cum_san` SET `daDuyetLuc` = CURRENT_TIMESTAMP(3) WHERE `congKhai` = TRUE AND `daDuyetLuc` IS NULL;

ALTER TABLE `check_in` DROP CHECK `ck_check_in_phuong_thuc`;
ALTER TABLE `check_in` ADD CONSTRAINT `ck_check_in_phuong_thuc`
  CHECK (`phuongThuc` IN ('QR', 'MA_VE', 'MA_DON') OR
    (`phuongThuc` = 'THU_CONG' AND `lyDoThuCong` IS NOT NULL AND CHAR_LENGTH(TRIM(`lyDoThuCong`)) > 0));
