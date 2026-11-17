-- AlterTable
ALTER TABLE `cum_san` ADD COLUMN `congKhai` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `soDienThoaiLienHe` VARCHAR(20) NULL;

-- CreateTable
CREATE TABLE `ho_so_chu_san` (
    `maHoSo` INTEGER NOT NULL AUTO_INCREMENT,
    `maNguoiGui` INTEGER NOT NULL,
    `nguoiDangCho` INTEGER NULL,
    `maNguoiDuyet` INTEGER NULL,
    `maCumSan` INTEGER NULL,
    `tenCumSan` VARCHAR(150) NOT NULL,
    `diaChi` VARCHAR(255) NOT NULL,
    `soDienThoaiLienHe` VARCHAR(20) NOT NULL,
    `kinhDo` DECIMAL(10, 7) NOT NULL,
    `viDo` DECIMAL(9, 7) NOT NULL,
    `trangThai` ENUM('PENDING', 'NEEDS_CHANGES', 'REJECTED', 'APPROVED') NOT NULL DEFAULT 'PENDING',
    `lyDoXuLy` TEXT NULL,
    `ngayTao` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `ngayCapNhat` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `ngayXuLy` DATETIME(0) NULL,

    UNIQUE INDEX `ho_so_chu_san_nguoiDangCho_key`(`nguoiDangCho`),
    UNIQUE INDEX `ho_so_chu_san_maCumSan_key`(`maCumSan`),
    INDEX `ho_so_chu_san_maNguoiGui_maHoSo_idx`(`maNguoiGui`, `maHoSo`),
    INDEX `ho_so_chu_san_trangThai_maHoSo_idx`(`trangThai`, `maHoSo`),
    PRIMARY KEY (`maHoSo`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `anh_cum_san` (
    `maAnh` INTEGER NOT NULL AUTO_INCREMENT,
    `maNguoiTai` INTEGER NOT NULL,
    `tenTep` VARCHAR(100) NOT NULL,
    `duongDan` VARCHAR(500) NOT NULL,
    `maCumSan` INTEGER NULL,
    `maHoSo` INTEGER NULL,
    `ngayTao` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `anh_cum_san_tenTep_key`(`tenTep`),
    INDEX `anh_cum_san_maCumSan_maAnh_idx`(`maCumSan`, `maAnh`),
    INDEX `anh_cum_san_maHoSo_maAnh_idx`(`maHoSo`, `maAnh`),
    PRIMARY KEY (`maAnh`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ho_so_chu_san` ADD CONSTRAINT `ho_so_chu_san_maNguoiGui_fkey` FOREIGN KEY (`maNguoiGui`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ho_so_chu_san` ADD CONSTRAINT `ho_so_chu_san_maNguoiDuyet_fkey` FOREIGN KEY (`maNguoiDuyet`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ho_so_chu_san` ADD CONSTRAINT `ho_so_chu_san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anh_cum_san` ADD CONSTRAINT `anh_cum_san_maNguoiTai_fkey` FOREIGN KEY (`maNguoiTai`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anh_cum_san` ADD CONSTRAINT `anh_cum_san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anh_cum_san` ADD CONSTRAINT `anh_cum_san_maHoSo_fkey` FOREIGN KEY (`maHoSo`) REFERENCES `ho_so_chu_san`(`maHoSo`) ON DELETE RESTRICT ON UPDATE CASCADE;
