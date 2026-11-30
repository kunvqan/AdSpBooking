-- CreateTable
CREATE TABLE `hoi_thoai` (
    `maHoiThoai` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `maKhachHang` INTEGER NULL,
    `maNguoiPhuTrach` INTEGER NULL,
    `tenKhach` VARCHAR(100) NOT NULL,
    `maTruyCapHash` CHAR(64) NULL,
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `hoi_thoai_maTruyCapHash_key`(`maTruyCapHash`),
    INDEX `hoi_thoai_maCumSan_ngayCapNhat_idx`(`maCumSan`, `ngayCapNhat`),
    INDEX `hoi_thoai_maKhachHang_ngayCapNhat_idx`(`maKhachHang`, `ngayCapNhat`),
    INDEX `hoi_thoai_maNguoiPhuTrach_idx`(`maNguoiPhuTrach`),
    UNIQUE INDEX `hoi_thoai_maCumSan_maKhachHang_key`(`maCumSan`, `maKhachHang`),
    PRIMARY KEY (`maHoiThoai`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tin_nhan_ho_tro` (
    `maTinNhan` INTEGER NOT NULL AUTO_INCREMENT,
    `maHoiThoai` INTEGER NOT NULL,
    `maNguoiGui` INTEGER NULL,
    `phiaGui` ENUM('CUSTOMER', 'MANAGER') NOT NULL,
    `tenNguoiGui` VARCHAR(100) NOT NULL,
    `khoaYeuCau` CHAR(36) NOT NULL,
    `noiDung` VARCHAR(1000) NOT NULL,
    `thoiGianGui` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `tin_nhan_ho_tro_maNguoiGui_idx`(`maNguoiGui`),
    INDEX `tin_nhan_ho_tro_maHoiThoai_maTinNhan_idx`(`maHoiThoai`, `maTinNhan`),
    UNIQUE INDEX `tin_nhan_ho_tro_maHoiThoai_khoaYeuCau_key`(`maHoiThoai`, `khoaYeuCau`),
    PRIMARY KEY (`maTinNhan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `hoi_thoai` ADD CONSTRAINT `hoi_thoai_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `hoi_thoai` ADD CONSTRAINT `hoi_thoai_maKhachHang_fkey` FOREIGN KEY (`maKhachHang`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `hoi_thoai` ADD CONSTRAINT `hoi_thoai_maNguoiPhuTrach_fkey` FOREIGN KEY (`maNguoiPhuTrach`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan_ho_tro` ADD CONSTRAINT `tin_nhan_ho_tro_maHoiThoai_fkey` FOREIGN KEY (`maHoiThoai`) REFERENCES `hoi_thoai`(`maHoiThoai`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan_ho_tro` ADD CONSTRAINT `tin_nhan_ho_tro_maNguoiGui_fkey` FOREIGN KEY (`maNguoiGui`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;
