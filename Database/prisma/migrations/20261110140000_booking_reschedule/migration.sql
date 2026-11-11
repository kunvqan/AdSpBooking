CREATE TABLE `lich_su_doi_dat_san` (
    `maLichSu` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maNguoiDoi` INTEGER NOT NULL,
    `lichCu` JSON NOT NULL,
    `lichMoi` JSON NOT NULL,
    `ngayDoi` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `lich_su_doi_dat_san_maDon_maLichSu_idx`(`maDon`, `maLichSu`),
    INDEX `lich_su_doi_dat_san_maNguoiDoi_idx`(`maNguoiDoi`),
    PRIMARY KEY (`maLichSu`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `lich_su_doi_dat_san` ADD CONSTRAINT `lich_su_doi_dat_san_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `lich_su_doi_dat_san` ADD CONSTRAINT `lich_su_doi_dat_san_maNguoiDoi_fkey` FOREIGN KEY (`maNguoiDoi`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;
