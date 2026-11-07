-- AlterTable
ALTER TABLE `tai_khoan` ADD COLUMN `googleId` VARCHAR(255) NULL,
    ADD COLUMN `ngayXacThucEmail` DATETIME(0) NULL,
    ADD COLUMN `phienBanXacThuc` INTEGER NOT NULL DEFAULT 0,
    MODIFY `soDienThoai` VARCHAR(20) NULL,
    MODIFY `email` VARCHAR(254) NOT NULL,
    MODIFY `matKhauHash` VARCHAR(255) NULL,
    MODIFY `vaiTro` ENUM('CUSTOMER', 'STAFF', 'OWNER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER';

-- CreateIndex
CREATE UNIQUE INDEX `tai_khoan_googleId_key` ON `tai_khoan`(`googleId`);
