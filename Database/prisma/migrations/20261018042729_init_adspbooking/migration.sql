-- CreateTable
CREATE TABLE `tai_khoan` (
    `maTaiKhoan` INTEGER NOT NULL AUTO_INCREMENT,
    `hoTen` VARCHAR(100) NOT NULL,
    `soDienThoai` VARCHAR(20) NOT NULL,
    `email` VARCHAR(254) NULL,
    `matKhauHash` VARCHAR(255) NOT NULL,
    `vaiTro` VARCHAR(20) NOT NULL,

    UNIQUE INDEX `tai_khoan_soDienThoai_key`(`soDienThoai`),
    UNIQUE INDEX `tai_khoan_email_key`(`email`),
    PRIMARY KEY (`maTaiKhoan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cum_san` (
    `maCumSan` INTEGER NOT NULL AUTO_INCREMENT,
    `tenCumSan` VARCHAR(150) NOT NULL,
    `diaChi` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`maCumSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tai_khoan_cum_san` (
    `maTaiKhoan` INTEGER NOT NULL,
    `maCumSan` INTEGER NOT NULL,

    INDEX `tai_khoan_cum_san_maCumSan_idx`(`maCumSan`),
    PRIMARY KEY (`maTaiKhoan`, `maCumSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `san` (
    `maSan` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `tenSan` VARCHAR(50) NOT NULL,
    `trangThai` VARCHAR(20) NOT NULL,

    INDEX `san_maCumSan_idx`(`maCumSan`),
    PRIMARY KEY (`maSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bang_gia` (
    `maBangGia` INTEGER NOT NULL AUTO_INCREMENT,
    `maSan` INTEGER NOT NULL,
    `thuTrongTuan` TINYINT NULL,
    `ngayCuThe` DATE NULL,
    `gioBatDau` TIME(0) NOT NULL,
    `gioKetThuc` TIME(0) NOT NULL,
    `donGiaGio` DECIMAL(12, 2) NOT NULL,

    INDEX `bang_gia_maSan_thuTrongTuan_idx`(`maSan`, `thuTrongTuan`),
    INDEX `bang_gia_maSan_ngayCuThe_idx`(`maSan`, `ngayCuThe`),
    PRIMARY KEY (`maBangGia`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `don_dat` (
    `maDon` INTEGER NOT NULL AUTO_INCREMENT,
    `maTaiKhoan` INTEGER NULL,
    `loaiDon` VARCHAR(20) NOT NULL,
    `tenLienHe` VARCHAR(100) NOT NULL,
    `soDienThoaiLienHe` VARCHAR(20) NOT NULL,
    `trangThai` VARCHAR(30) NOT NULL,
    `tongTien` DECIMAL(12, 2) NOT NULL,
    `hanGiuCho` DATETIME(0) NOT NULL,
    `ngayTao` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `tienHoan` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `trangThaiHoan` VARCHAR(20) NOT NULL,
    `ngayHoan` DATETIME(0) NULL,

    INDEX `don_dat_maTaiKhoan_ngayTao_idx`(`maTaiKhoan`, `ngayTao`),
    INDEX `don_dat_trangThai_hanGiuCho_idx`(`trangThai`, `hanGiuCho`),
    PRIMARY KEY (`maDon`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chi_tiet_dat_san` (
    `maChiTiet` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maSan` INTEGER NOT NULL,
    `batDau` DATETIME(0) NOT NULL,
    `ketThuc` DATETIME(0) NOT NULL,
    `donGiaGio` DECIMAL(12, 2) NOT NULL,
    `tyLeGiam` DECIMAL(5, 4) NOT NULL DEFAULT 0,
    `thanhTien` DECIMAL(12, 2) NOT NULL,
    `trangThai` VARCHAR(20) NOT NULL,

    INDEX `chi_tiet_dat_san_maDon_idx`(`maDon`),
    INDEX `chi_tiet_dat_san_maSan_batDau_ketThuc_idx`(`maSan`, `batDau`, `ketThuc`),
    PRIMARY KEY (`maChiTiet`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `thanh_toan` (
    `maThanhToan` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maYeuCau` VARCHAR(100) NOT NULL,
    `congThanhToan` VARCHAR(20) NOT NULL,
    `maGiaoDichCong` VARCHAR(100) NULL,
    `soTien` DECIMAL(12, 2) NOT NULL,
    `trangThai` VARCHAR(30) NOT NULL,
    `thoiDiem` DATETIME(0) NULL,

    UNIQUE INDEX `thanh_toan_maYeuCau_key`(`maYeuCau`),
    INDEX `thanh_toan_maDon_idx`(`maDon`),
    UNIQUE INDEX `thanh_toan_congThanhToan_maGiaoDichCong_key`(`congThanhToan`, `maGiaoDichCong`),
    PRIMARY KEY (`maThanhToan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tin_nhan` (
    `maTinNhan` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maNguoiGui` INTEGER NOT NULL,
    `maNguoiNhan` INTEGER NOT NULL,
    `noiDung` TEXT NOT NULL,
    `thoiGianGui` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `tin_nhan_maDon_thoiGianGui_idx`(`maDon`, `thoiGianGui`),
    INDEX `tin_nhan_maNguoiGui_idx`(`maNguoiGui`),
    INDEX `tin_nhan_maNguoiNhan_idx`(`maNguoiNhan`),
    PRIMARY KEY (`maTinNhan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `tai_khoan_cum_san` ADD CONSTRAINT `tai_khoan_cum_san_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tai_khoan_cum_san` ADD CONSTRAINT `tai_khoan_cum_san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `san` ADD CONSTRAINT `san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bang_gia` ADD CONSTRAINT `bang_gia_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `chi_tiet_dat_san_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `chi_tiet_dat_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `thanh_toan` ADD CONSTRAINT `thanh_toan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maNguoiGui_fkey` FOREIGN KEY (`maNguoiGui`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maNguoiNhan_fkey` FOREIGN KEY (`maNguoiNhan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;
