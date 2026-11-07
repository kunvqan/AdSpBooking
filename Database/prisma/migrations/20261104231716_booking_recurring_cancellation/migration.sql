-- AlterTable
ALTER TABLE `chi_tiet_dat_san` MODIFY `trangThai` ENUM('ACTIVE', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE `don_dat` DROP COLUMN `ngayHoan`,
    DROP COLUMN `tienHoan`,
    DROP COLUMN `trangThaiHoan`,
    ADD COLUMN `emailLienHe` VARCHAR(254) NOT NULL,
    ADD COLUMN `khoaYeuCauHash` CHAR(64) NOT NULL,
    ADD COLUMN `maTraCuuHash` CHAR(64) NULL,
    ADD COLUMN `ngayCapNhat` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    ADD COLUMN `noiDungYeuCauHash` CHAR(64) NOT NULL,
    MODIFY `loaiDon` ENUM('CASUAL', 'RECURRING') NOT NULL DEFAULT 'CASUAL',
    MODIFY `trangThai` ENUM('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'RELEASED', 'CANCELLED') NOT NULL DEFAULT 'PENDING_PAYMENT';

-- CreateTable
CREATE TABLE `lich_dat_co_dinh` (
    `maDon` INTEGER NOT NULL,
    `ngayBatDau` DATE NOT NULL,
    `ngayKetThuc` DATE NOT NULL,
    `gioBatDau` TIME(0) NOT NULL,
    `gioKetThuc` TIME(0) NOT NULL,
    `cacThu` JSON NOT NULL,

    PRIMARY KEY (`maDon`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `yeu_cau_huy` (
    `maYeuCauHuy` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maNguoiYeuCau` INTEGER NOT NULL,
    `maNguoiXuLy` INTEGER NULL,
    `lyDo` TEXT NOT NULL,
    `phanHoi` TEXT NULL,
    `trangThai` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `ngayTao` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `ngayXuLy` DATETIME(0) NULL,

    INDEX `yeu_cau_huy_maDon_trangThai_idx`(`maDon`, `trangThai`),
    INDEX `yeu_cau_huy_trangThai_ngayTao_idx`(`trangThai`, `ngayTao`),
    INDEX `yeu_cau_huy_maNguoiYeuCau_idx`(`maNguoiYeuCau`),
    INDEX `yeu_cau_huy_maNguoiXuLy_idx`(`maNguoiXuLy`),
    PRIMARY KEY (`maYeuCauHuy`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `chi_tiet_dat_san_maDon_maSan_batDau_key` ON `chi_tiet_dat_san`(`maDon`, `maSan`, `batDau`);

-- CreateIndex
CREATE UNIQUE INDEX `don_dat_khoaYeuCauHash_key` ON `don_dat`(`khoaYeuCauHash`);

-- CreateIndex
CREATE UNIQUE INDEX `don_dat_maTraCuuHash_key` ON `don_dat`(`maTraCuuHash`);

-- AddForeignKey
ALTER TABLE `lich_dat_co_dinh` ADD CONSTRAINT `lich_dat_co_dinh_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiYeuCau_fkey` FOREIGN KEY (`maNguoiYeuCau`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiXuLy_fkey` FOREIGN KEY (`maNguoiXuLy`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;
