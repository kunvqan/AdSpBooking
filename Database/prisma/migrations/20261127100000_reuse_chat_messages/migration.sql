-- Stop all backend instances before applying this migration so no messages arrive during the copy.
-- Keep legacy cancellation messages, including their IDs/order/sender/recipient, in the existing table.
ALTER TABLE `tin_nhan`
    ADD COLUMN `khoaYeuCau` CHAR(36) NULL,
    ADD COLUMN `maHoiThoai` INTEGER NULL,
    ADD COLUMN `phiaGui` ENUM('CUSTOMER', 'MANAGER') NULL,
    ADD COLUMN `tenNguoiGui` VARCHAR(100) NULL,
    MODIFY `maDon` INTEGER NULL,
    MODIFY `maNguoiGui` INTEGER NULL,
    MODIFY `maNguoiNhan` INTEGER NULL,
    MODIFY `thoiGianGui` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

CREATE INDEX `tin_nhan_maHoiThoai_maTinNhan_idx` ON `tin_nhan`(`maHoiThoai`, `maTinNhan`);
CREATE UNIQUE INDEX `tin_nhan_maHoiThoai_khoaYeuCau_key` ON `tin_nhan`(`maHoiThoai`, `khoaYeuCau`);
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maHoiThoai_fkey`
    FOREIGN KEY (`maHoiThoai`) REFERENCES `hoi_thoai`(`maHoiThoai`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Auto-allocate message IDs to avoid collisions with legacy messages. Conversation IDs and Guest tokens do not change.
-- Do not use INSERT IGNORE: any copy failure must stop the migration before the source table is dropped.
INSERT INTO `tin_nhan` (`maHoiThoai`, `maNguoiGui`, `phiaGui`, `tenNguoiGui`, `khoaYeuCau`, `noiDung`, `thoiGianGui`)
SELECT `maHoiThoai`, `maNguoiGui`, `phiaGui`, `tenNguoiGui`, `khoaYeuCau`, `noiDung`, `thoiGianGui`
FROM `tin_nhan_ho_tro`
ORDER BY `maTinNhan`;

DROP TABLE `tin_nhan_ho_tro`;
