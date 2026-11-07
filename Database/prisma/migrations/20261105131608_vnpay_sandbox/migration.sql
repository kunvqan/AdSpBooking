-- AlterTable
ALTER TABLE `thanh_toan` ADD COLUMN `hanThanhToan` DATETIME(0) NOT NULL,
    ADD COLUMN `khoaYeuCauHash` CHAR(64) NOT NULL,
    ADD COLUMN `lyDoCanKiemTra` VARCHAR(255) NULL,
    ADD COLUMN `maPhanHoiCong` VARCHAR(10) NULL,
    ADD COLUMN `ngayCapNhat` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    ADD COLUMN `ngayNhanKetQua` DATETIME(0) NULL,
    ADD COLUMN `ngayTao` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    ADD COLUMN `trangThaiGiaoDichCong` VARCHAR(10) NULL,
    ADD COLUMN `trangThaiXuLy` ENUM('UNPROCESSED', 'APPLIED', 'NOT_APPLICABLE', 'NEEDS_REVIEW') NOT NULL DEFAULT 'UNPROCESSED',
    ADD COLUMN `urlThanhToan` TEXT NULL,
    MODIFY `congThanhToan` ENUM('VNPAY') NOT NULL,
    MODIFY `trangThai` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE UNIQUE INDEX `thanh_toan_khoaYeuCauHash_key` ON `thanh_toan`(`khoaYeuCauHash`);

-- CreateIndex
CREATE INDEX `thanh_toan_trangThai_hanThanhToan_idx` ON `thanh_toan`(`trangThai`, `hanThanhToan`);

-- CreateIndex
CREATE INDEX `thanh_toan_trangThaiXuLy_ngayTao_idx` ON `thanh_toan`(`trangThaiXuLy`, `ngayTao`);
