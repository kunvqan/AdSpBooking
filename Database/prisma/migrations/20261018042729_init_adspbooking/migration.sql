-- Expand SRS booking data without dropping/renaming existing tables or columns.
-- MySQL 8.4 / InnoDB. Run Database/prisma/preflight.sql and back up before deployment.
-- Legacy string statuses remain intact; see Database/README.md for canonical values.

ALTER TABLE `tai_khoan`
  ADD COLUMN `trangThai` VARCHAR(20) NOT NULL DEFAULT 'HOAT_DONG',
  ADD COLUMN `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `cum_san`
  ADD COLUMN `soDienThoai` VARCHAR(20) NULL,
  ADD COLUMN `email` VARCHAR(254) NULL,
  ADD COLUMN `moTa` TEXT NULL,
  ADD COLUMN `quanHuyen` VARCHAR(100) NULL,
  ADD COLUMN `tinhThanh` VARCHAR(100) NULL,
  ADD COLUMN `viDo` DECIMAL(10, 7) NULL,
  ADD COLUMN `kinhDo` DECIMAL(10, 7) NULL,
  ADD COLUMN `muiGio` VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  ADD COLUMN `congKhai` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `tai_khoan_cum_san`
  ADD COLUMN `vaiTroCoSo` VARCHAR(30) NOT NULL DEFAULT 'NHAN_VIEN',
  ADD COLUMN `hoatDong` BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE `san`
  ADD COLUMN `chatLieu` VARCHAR(100) NULL,
  ADD COLUMN `moTa` TEXT NULL,
  ADD COLUMN `ngungHoatDongLuc` DATETIME(3) NULL;

ALTER TABLE `bang_gia`
  ADD COLUMN `hieuLucTu` DATE NULL,
  ADD COLUMN `hieuLucDen` DATE NULL,
  ADD COLUMN `phienBan` INTEGER NOT NULL DEFAULT 1;

ALTER TABLE `don_dat`
  ADD COLUMN `canRaSoatDuLieuCu` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `maCumSan` INTEGER NULL,
  ADD COLUMN `maNguoiTao` INTEGER NULL,
  ADD COLUMN `emailLienHe` VARCHAR(254) NULL,
  ADD COLUMN `nguonTao` VARCHAR(20) NOT NULL DEFAULT 'ONLINE',
  ADD COLUMN `maYeuCauTao` VARCHAR(100) NULL,
  ADD COLUMN `lichLap` JSON NULL,
  ADD COLUMN `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `phienBan` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `chi_tiet_dat_san`
  ADD COLUMN `nguongHuyPhut` INTEGER NULL,
  ADD COLUMN `tyLeHoanSnapshot` DECIMAL(5, 4) NULL,
  ADD COLUMN `chinhSachSnapshot` JSON NULL,
  ADD COLUMN `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `phienBan` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `thanh_toan`
  ADD COLUMN `canRaSoatDuLieuCu` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `loaiTien` CHAR(3) NOT NULL DEFAULT 'VND',
  ADD COLUMN `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `nhanKetQuaLuc` DATETIME(3) NULL,
  ADD COLUMN `xacThucLuc` DATETIME(3) NULL,
  ADD COLUMN `maNguoiThu` INTEGER NULL,
  ADD COLUMN `daPhanBo` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN `choHoan` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN `daHoan` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN `phienBan` INTEGER NOT NULL DEFAULT 0;

CREATE TABLE `phien_dang_nhap` (
  `maPhien` VARCHAR(30) NOT NULL,
  `maTaiKhoan` INTEGER NOT NULL,
  `refreshTokenHash` CHAR(64) NOT NULL,
  `hanSuDung` DATETIME(3) NOT NULL,
  `thuHoiLuc` DATETIME(3) NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maPhien`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `quyen_cum_san` (
  `maTaiKhoan` INTEGER NOT NULL,
  `maCumSan` INTEGER NOT NULL,
  `maQuyen` VARCHAR(50) NOT NULL,
  PRIMARY KEY (`maTaiKhoan`, `maCumSan`, `maQuyen`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `gio_hoat_dong` (
  `maGioHoatDong` INTEGER NOT NULL AUTO_INCREMENT,
  `maCumSan` INTEGER NOT NULL,
  `thuTrongTuan` TINYINT NOT NULL,
  `gioMo` TIME(0) NOT NULL,
  `gioDong` TIME(0) NOT NULL,
  PRIMARY KEY (`maGioHoatDong`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `tien_ich` (
  `maTienIch` INTEGER NOT NULL AUTO_INCREMENT,
  `tenTienIch` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`maTienIch`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `cum_san_tien_ich` (
  `maCumSan` INTEGER NOT NULL,
  `maTienIch` INTEGER NOT NULL,
  PRIMARY KEY (`maCumSan`, `maTienIch`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `bao_tri_san` (
  `maBaoTri` INTEGER NOT NULL AUTO_INCREMENT,
  `maSan` INTEGER NOT NULL,
  `maNguoiTao` INTEGER NOT NULL,
  `batDau` DATETIME(0) NOT NULL,
  `ketThuc` DATETIME(0) NOT NULL,
  `lyDo` VARCHAR(500) NOT NULL,
  `huyLuc` DATETIME(3) NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maBaoTri`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `quy_tac_phu_thu` (
  `maPhuThu` INTEGER NOT NULL AUTO_INCREMENT,
  `maSan` INTEGER NOT NULL,
  `ten` VARCHAR(100) NOT NULL,
  `ngayCuThe` DATE NULL,
  `thuTrongTuan` TINYINT NULL,
  `hieuLucTu` DATE NOT NULL,
  `hieuLucDen` DATE NULL,
  `loai` VARCHAR(20) NOT NULL,
  `giaTri` DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (`maPhuThu`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `chinh_sach_huy` (
  `maChinhSach` INTEGER NOT NULL AUTO_INCREMENT,
  `maCumSan` INTEGER NOT NULL,
  `phienBan` INTEGER NOT NULL,
  `hieuLucTu` DATETIME(3) NOT NULL,
  `baoTruocPhut` INTEGER NOT NULL,
  `tyLeHoan` DECIMAL(5, 4) NOT NULL,
  `moTa` VARCHAR(500) NULL,
  PRIMARY KEY (`maChinhSach`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `dich_vu` (
  `maDichVu` INTEGER NOT NULL AUTO_INCREMENT,
  `maCumSan` INTEGER NOT NULL,
  `tenDichVu` VARCHAR(150) NOT NULL,
  `donVi` VARCHAR(30) NOT NULL,
  `donGia` DECIMAL(12, 2) NOT NULL,
  `hoatDong` BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (`maDichVu`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `dich_vu_don_dat` (
  `maChiTietDichVu` INTEGER NOT NULL AUTO_INCREMENT,
  `maDon` INTEGER NOT NULL,
  `maDichVu` INTEGER NOT NULL,
  `tenSnapshot` VARCHAR(150) NOT NULL,
  `donViSnapshot` VARCHAR(30) NOT NULL,
  `soLuong` INTEGER NOT NULL,
  `donGia` DECIMAL(12, 2) NOT NULL,
  `thanhTien` DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (`maChiTietDichVu`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `gia_block_buoi` (
  `maGiaBlock` INTEGER NOT NULL AUTO_INCREMENT,
  `maChiTiet` INTEGER NOT NULL,
  `batDau` DATETIME(0) NOT NULL,
  `giaCoBan` DECIMAL(12, 2) NOT NULL,
  `phuThu` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `giamGia` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `thanhTien` DECIMAL(12, 2) NOT NULL,
  `quyTacSnapshot` JSON NOT NULL,
  PRIMARY KEY (`maGiaBlock`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `slot_san` (
  `maSan` INTEGER NOT NULL,
  `batDau` DATETIME(0) NOT NULL,
  `maChiTiet` INTEGER NULL,
  `maBaoTri` INTEGER NULL,
  `trangThai` ENUM('TRONG', 'DANG_GIU', 'DA_DAT', 'BAO_TRI') NOT NULL DEFAULT 'TRONG',
  `hanGiuCho` DATETIME(3) NULL,
  `phienBan` INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (`maSan`, `batDau`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ve_buoi` (
  `tokenMaHoa` TEXT NOT NULL,
  `maVe` INTEGER NOT NULL AUTO_INCREMENT,
  `maChiTiet` INTEGER NOT NULL,
  `tokenHash` CHAR(64) NOT NULL,
  `phienBan` INTEGER NOT NULL DEFAULT 1,
  `capLuc` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `thuHoiLuc` DATETIME(3) NULL,
  `lyDoThuHoi` VARCHAR(300) NULL,
  PRIMARY KEY (`maVe`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `check_in` (
  `maCheckIn` INTEGER NOT NULL AUTO_INCREMENT,
  `maChiTiet` INTEGER NOT NULL,
  `maNhanVien` INTEGER NOT NULL,
  `thoiDiem` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `phuongThuc` VARCHAR(20) NOT NULL,
  `lyDoThuCong` VARCHAR(500) NULL,
  PRIMARY KEY (`maCheckIn`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_huy` (
  `maYeuCauHuy` INTEGER NOT NULL AUTO_INCREMENT,
  `maChiTiet` INTEGER NOT NULL,
  `maNguoiYeuCau` INTEGER NOT NULL,
  `maNguoiDuyet` INTEGER NULL,
  `maYeuCau` VARCHAR(100) NOT NULL,
  `lyDo` VARCHAR(500) NOT NULL,
  `doCoSo` BOOLEAN NOT NULL DEFAULT false,
  `trangThai` ENUM('CHO_DUYET', 'DA_DUYET', 'TU_CHOI') NOT NULL DEFAULT 'CHO_DUYET',
  `tienHoanDuKien` DECIMAL(12, 2) NOT NULL,
  `tienHoanDuyet` DECIMAL(12, 2) NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `duyetLuc` DATETIME(3) NULL,
  `lyDoTuChoi` VARCHAR(500) NULL,
  PRIMARY KEY (`maYeuCauHuy`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ho_so_doi_soat` (
  `maHoSo` INTEGER NOT NULL AUTO_INCREMENT,
  `maThanhToan` INTEGER NOT NULL,
  `loai` VARCHAR(30) NOT NULL,
  `trangThai` ENUM('CAN_XU_LY', 'CHO_HOAN', 'DA_HOAN', 'DA_DAT_LAI') NOT NULL DEFAULT 'CAN_XU_LY',
  `soTien` DECIMAL(12, 2) NOT NULL,
  `maNguoiXuLy` INTEGER NULL,
  `ghiChu` TEXT NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `xuLyLuc` DATETIME(3) NULL,
  PRIMARY KEY (`maHoSo`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `phan_bo_thanh_toan` (
  `daGiaiPhong` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `maPhanBo` INTEGER NOT NULL AUTO_INCREMENT,
  `maThanhToan` INTEGER NOT NULL,
  `maDon` INTEGER NOT NULL,
  `maNguoiThucHien` INTEGER NULL,
  `maYeuCau` VARCHAR(100) NOT NULL,
  `soTien` DECIMAL(12, 2) NOT NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maPhanBo`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `hoan_tien` (
  `maHoanTien` INTEGER NOT NULL AUTO_INCREMENT,
  `maThanhToan` INTEGER NOT NULL,
  `maChiTiet` INTEGER NULL,
  `maYeuCauHuy` INTEGER NULL,
  `maNguoiTao` INTEGER NOT NULL,
  `maNguoiXacNhan` INTEGER NULL,
  `maYeuCau` VARCHAR(100) NOT NULL,
  `soTien` DECIMAL(12, 2) NOT NULL,
  `trangThai` ENUM('CHO_HOAN', 'DA_HOAN', 'HUY') NOT NULL DEFAULT 'CHO_HOAN',
  `lyDo` VARCHAR(500) NOT NULL,
  `thamChieu` VARCHAR(150) NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `hoanLuc` DATETIME(3) NULL,
  PRIMARY KEY (`maHoanTien`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `su_kien_thanh_toan` (
  `maSuKien` INTEGER NOT NULL AUTO_INCREMENT,
  `maThanhToan` INTEGER NULL,
  `congThanhToan` VARCHAR(20) NOT NULL,
  `maThamChieu` VARCHAR(100) NULL,
  `maGiaoDichCong` VARCHAR(100) NULL,
  `nguon` VARCHAR(20) NOT NULL,
  `hopLe` BOOLEAN NOT NULL,
  `ketQua` VARCHAR(50) NOT NULL,
  `chiTiet` JSON NULL,
  `nhanLuc` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maSuKien`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `outbox` (
  `maSuKien` VARCHAR(30) NOT NULL,
  `khoaSuKien` VARCHAR(150) NOT NULL,
  `loai` VARCHAR(50) NOT NULL,
  `loaiDoiTuong` VARCHAR(50) NOT NULL,
  `maDoiTuong` VARCHAR(100) NOT NULL,
  `noiDung` JSON NOT NULL,
  `trangThai` ENUM('CHO_GUI', 'DANG_GUI', 'DA_GUI', 'LOI') NOT NULL DEFAULT 'CHO_GUI',
  `soLanThu` INTEGER NOT NULL DEFAULT 0,
  `thuLaiLuc` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `khoaDen` DATETIME(3) NULL,
  `chuSoHuuKhoa` VARCHAR(100) NULL,
  `loiGanNhat` VARCHAR(500) NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `hoanTatLuc` DATETIME(3) NULL,
  PRIMARY KEY (`maSuKien`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `thong_bao` (
  `maThongBao` INTEGER NOT NULL AUTO_INCREMENT,
  `maSuKien` VARCHAR(30) NOT NULL,
  `maTaiKhoan` INTEGER NULL,
  `maDon` INTEGER NULL,
  `kenh` VARCHAR(20) NOT NULL,
  `nguoiNhan` VARCHAR(254) NOT NULL,
  `trangThai` ENUM('CHO_GUI', 'DANG_GUI', 'DA_GUI', 'LOI') NOT NULL DEFAULT 'CHO_GUI',
  `soLanThu` INTEGER NOT NULL DEFAULT 0,
  `maNhaCungCap` VARCHAR(150) NULL,
  `loiGanNhat` VARCHAR(500) NULL,
  `guiLuc` DATETIME(3) NULL,
  PRIMARY KEY (`maThongBao`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `nhat_ky_he_thong` (
  `maNhatKy` BIGINT NOT NULL AUTO_INCREMENT,
  `maTaiKhoan` INTEGER NULL,
  `maCumSan` INTEGER NULL,
  `hanhDong` VARCHAR(80) NOT NULL,
  `loaiDoiTuong` VARCHAR(50) NOT NULL,
  `maDoiTuong` VARCHAR(100) NOT NULL,
  `maThamChieu` VARCHAR(100) NULL,
  `lyDo` VARCHAR(500) NULL,
  `thayDoi` JSON NULL,
  `thoiDiem` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`maNhatKy`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_idempotent` (
  `maTaiKhoan` INTEGER NOT NULL,
  `phamVi` VARCHAR(50) NOT NULL,
  `khoa` VARCHAR(100) NOT NULL,
  `noiDungHash` CHAR(64) NOT NULL,
  `ketQua` JSON NULL,
  `maTrangThai` INTEGER NULL,
  `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `hanLuu` DATETIME(3) NOT NULL,
  PRIMARY KEY (`maTaiKhoan`, `phamVi`, `khoa`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;






CREATE UNIQUE INDEX `don_dat_maYeuCauTao_key` ON `don_dat` (`maYeuCauTao`);

CREATE UNIQUE INDEX `chi_tiet_dat_san_maChiTiet_maSan_key` ON `chi_tiet_dat_san` (`maChiTiet`, `maSan`);



CREATE UNIQUE INDEX `phien_dang_nhap_refreshTokenHash_key` ON `phien_dang_nhap` (`refreshTokenHash`);
CREATE INDEX `phien_dang_nhap_maTaiKhoan_hanSuDung_idx` ON `phien_dang_nhap` (`maTaiKhoan`, `hanSuDung`);


CREATE UNIQUE INDEX `gio_hoat_dong_maCumSan_thuTrongTuan_key` ON `gio_hoat_dong` (`maCumSan`, `thuTrongTuan`);

CREATE UNIQUE INDEX `tien_ich_tenTienIch_key` ON `tien_ich` (`tenTienIch`);


CREATE UNIQUE INDEX `bao_tri_san_maBaoTri_maSan_key` ON `bao_tri_san` (`maBaoTri`, `maSan`);
CREATE INDEX `bao_tri_san_maSan_batDau_ketThuc_idx` ON `bao_tri_san` (`maSan`, `batDau`, `ketThuc`);

CREATE INDEX `quy_tac_phu_thu_maSan_ngayCuThe_idx` ON `quy_tac_phu_thu` (`maSan`, `ngayCuThe`);
CREATE INDEX `quy_tac_phu_thu_maSan_thuTrongTuan_hieuLucTu_idx` ON `quy_tac_phu_thu` (`maSan`, `thuTrongTuan`, `hieuLucTu`);

CREATE UNIQUE INDEX `chinh_sach_huy_maCumSan_phienBan_key` ON `chinh_sach_huy` (`maCumSan`, `phienBan`);
CREATE INDEX `chinh_sach_huy_maCumSan_hieuLucTu_idx` ON `chinh_sach_huy` (`maCumSan`, `hieuLucTu`);

CREATE INDEX `dich_vu_maCumSan_hoatDong_idx` ON `dich_vu` (`maCumSan`, `hoatDong`);

CREATE INDEX `dich_vu_don_dat_maDon_idx` ON `dich_vu_don_dat` (`maDon`);

CREATE UNIQUE INDEX `gia_block_buoi_maChiTiet_batDau_key` ON `gia_block_buoi` (`maChiTiet`, `batDau`);

CREATE INDEX `slot_san_trangThai_hanGiuCho_idx` ON `slot_san` (`trangThai`, `hanGiuCho`);
CREATE INDEX `slot_san_maChiTiet_maSan_idx` ON `slot_san` (`maChiTiet`, `maSan`);
CREATE INDEX `slot_san_maBaoTri_maSan_idx` ON `slot_san` (`maBaoTri`, `maSan`);

CREATE UNIQUE INDEX `ve_buoi_maChiTiet_key` ON `ve_buoi` (`maChiTiet`);
CREATE UNIQUE INDEX `ve_buoi_tokenHash_key` ON `ve_buoi` (`tokenHash`);

CREATE UNIQUE INDEX `check_in_maChiTiet_key` ON `check_in` (`maChiTiet`);
CREATE INDEX `check_in_maNhanVien_thoiDiem_idx` ON `check_in` (`maNhanVien`, `thoiDiem`);

CREATE UNIQUE INDEX `yeu_cau_huy_maYeuCau_key` ON `yeu_cau_huy` (`maYeuCau`);
CREATE UNIQUE INDEX `yeu_cau_huy_maYeuCauHuy_maChiTiet_key` ON `yeu_cau_huy` (`maYeuCauHuy`, `maChiTiet`);
CREATE INDEX `yeu_cau_huy_maChiTiet_trangThai_idx` ON `yeu_cau_huy` (`maChiTiet`, `trangThai`);

CREATE UNIQUE INDEX `ho_so_doi_soat_maThanhToan_key` ON `ho_so_doi_soat` (`maThanhToan`);
CREATE INDEX `ho_so_doi_soat_trangThai_ngayTao_idx` ON `ho_so_doi_soat` (`trangThai`, `ngayTao`);

CREATE UNIQUE INDEX `phan_bo_thanh_toan_maYeuCau_key` ON `phan_bo_thanh_toan` (`maYeuCau`);
CREATE UNIQUE INDEX `phan_bo_thanh_toan_maThanhToan_maDon_key` ON `phan_bo_thanh_toan` (`maThanhToan`, `maDon`);
CREATE INDEX `phan_bo_thanh_toan_maDon_idx` ON `phan_bo_thanh_toan` (`maDon`);

CREATE UNIQUE INDEX `hoan_tien_maYeuCau_key` ON `hoan_tien` (`maYeuCau`);
CREATE INDEX `hoan_tien_maThanhToan_trangThai_idx` ON `hoan_tien` (`maThanhToan`, `trangThai`);
CREATE INDEX `hoan_tien_maChiTiet_idx` ON `hoan_tien` (`maChiTiet`);
CREATE INDEX `hoan_tien_maYeuCauHuy_maChiTiet_idx` ON `hoan_tien` (`maYeuCauHuy`, `maChiTiet`);

CREATE INDEX `su_kien_thanh_toan_maThanhToan_nhanLuc_idx` ON `su_kien_thanh_toan` (`maThanhToan`, `nhanLuc`);
CREATE INDEX `su_kien_thanh_toan_congThanhToan_maGiaoDichCong_idx` ON `su_kien_thanh_toan` (`congThanhToan`, `maGiaoDichCong`);

CREATE UNIQUE INDEX `outbox_khoaSuKien_key` ON `outbox` (`khoaSuKien`);
CREATE INDEX `outbox_trangThai_thuLaiLuc_khoaDen_idx` ON `outbox` (`trangThai`, `thuLaiLuc`, `khoaDen`);

CREATE UNIQUE INDEX `thong_bao_maSuKien_kenh_nguoiNhan_key` ON `thong_bao` (`maSuKien`, `kenh`, `nguoiNhan`);
CREATE INDEX `thong_bao_maDon_idx` ON `thong_bao` (`maDon`);

CREATE INDEX `nhat_ky_he_thong_maCumSan_thoiDiem_idx` ON `nhat_ky_he_thong` (`maCumSan`, `thoiDiem`);
CREATE INDEX `nhat_ky_he_thong_loaiDoiTuong_maDoiTuong_idx` ON `nhat_ky_he_thong` (`loaiDoiTuong`, `maDoiTuong`);
CREATE INDEX `nhat_ky_he_thong_maTaiKhoan_thoiDiem_idx` ON `nhat_ky_he_thong` (`maTaiKhoan`, `thoiDiem`);

CREATE INDEX `yeu_cau_idempotent_hanLuu_idx` ON `yeu_cau_idempotent` (`hanLuu`);

ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `thanh_toan` ADD CONSTRAINT `thanh_toan_maNguoiThu_fkey` FOREIGN KEY (`maNguoiThu`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `phien_dang_nhap` ADD CONSTRAINT `phien_dang_nhap_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `quyen_cum_san` ADD CONSTRAINT `quyen_cum_san_maTaiKhoan_maCumSan_fkey` FOREIGN KEY (`maTaiKhoan`, `maCumSan`) REFERENCES `tai_khoan_cum_san` (`maTaiKhoan`, `maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `gio_hoat_dong` ADD CONSTRAINT `gio_hoat_dong_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `cum_san_tien_ich` ADD CONSTRAINT `cum_san_tien_ich_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `cum_san_tien_ich` ADD CONSTRAINT `cum_san_tien_ich_maTienIch_fkey` FOREIGN KEY (`maTienIch`) REFERENCES `tien_ich` (`maTienIch`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `bao_tri_san` ADD CONSTRAINT `bao_tri_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san` (`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `bao_tri_san` ADD CONSTRAINT `bao_tri_san_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `quy_tac_phu_thu` ADD CONSTRAINT `quy_tac_phu_thu_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san` (`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `chinh_sach_huy` ADD CONSTRAINT `chinh_sach_huy_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `dich_vu` ADD CONSTRAINT `dich_vu_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `dich_vu_don_dat` ADD CONSTRAINT `dich_vu_don_dat_maDichVu_fkey` FOREIGN KEY (`maDichVu`) REFERENCES `dich_vu` (`maDichVu`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `dich_vu_don_dat` ADD CONSTRAINT `dich_vu_don_dat_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat` (`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `gia_block_buoi` ADD CONSTRAINT `gia_block_buoi_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san` (`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maChiTiet_maSan_fkey` FOREIGN KEY (`maChiTiet`, `maSan`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`, `maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maBaoTri_maSan_fkey` FOREIGN KEY (`maBaoTri`, `maSan`) REFERENCES `bao_tri_san` (`maBaoTri`, `maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ve_buoi` ADD CONSTRAINT `ve_buoi_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `check_in` ADD CONSTRAINT `check_in_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `check_in` ADD CONSTRAINT `check_in_maNhanVien_fkey` FOREIGN KEY (`maNhanVien`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiYeuCau_fkey` FOREIGN KEY (`maNguoiYeuCau`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiDuyet_fkey` FOREIGN KEY (`maNguoiDuyet`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ho_so_doi_soat` ADD CONSTRAINT `ho_so_doi_soat_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan` (`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ho_so_doi_soat` ADD CONSTRAINT `ho_so_doi_soat_maNguoiXuLy_fkey` FOREIGN KEY (`maNguoiXuLy`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan` (`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat` (`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maNguoiThucHien_fkey` FOREIGN KEY (`maNguoiThucHien`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan` (`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san` (`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maYeuCauHuy_maChiTiet_fkey` FOREIGN KEY (`maYeuCauHuy`, `maChiTiet`) REFERENCES `yeu_cau_huy` (`maYeuCauHuy`, `maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maNguoiXacNhan_fkey` FOREIGN KEY (`maNguoiXacNhan`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `su_kien_thanh_toan` ADD CONSTRAINT `su_kien_thanh_toan_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan` (`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maSuKien_fkey` FOREIGN KEY (`maSuKien`) REFERENCES `outbox` (`maSuKien`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat` (`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `nhat_ky_he_thong` ADD CONSTRAINT `nhat_ky_he_thong_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `nhat_ky_he_thong` ADD CONSTRAINT `nhat_ky_he_thong_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san` (`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `yeu_cau_idempotent` ADD CONSTRAINT `yeu_cau_idempotent_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan` (`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Database-level checks complement (not replace) transaction rules in the service layer.
ALTER TABLE `tai_khoan` ADD CONSTRAINT `ck_tai_khoan_trang_thai` CHECK (`trangThai` IN ('HOAT_DONG', 'BI_KHOA'));
ALTER TABLE `cum_san` ADD CONSTRAINT `ck_cum_san_toa_do` CHECK ((`viDo` IS NULL OR `viDo` BETWEEN -90 AND 90) AND (`kinhDo` IS NULL OR `kinhDo` BETWEEN -180 AND 180));
ALTER TABLE `gio_hoat_dong` ADD CONSTRAINT `ck_gio_hoat_dong_gio` CHECK (`thuTrongTuan` BETWEEN 0 AND 6 AND `gioMo` < `gioDong` AND MINUTE(`gioMo`) IN (0,30) AND SECOND(`gioMo`)=0 AND MINUTE(`gioDong`) IN (0,30) AND SECOND(`gioDong`)=0);
ALTER TABLE `bao_tri_san` ADD CONSTRAINT `ck_bao_tri_san_khoang_gio` CHECK (`batDau` < `ketThuc` AND MINUTE(`batDau`) IN (0,30) AND SECOND(`batDau`)=0 AND MINUTE(`ketThuc`) IN (0,30) AND SECOND(`ketThuc`)=0);
ALTER TABLE `quy_tac_phu_thu` ADD CONSTRAINT `ck_quy_tac_phu_thu_quy_tac` CHECK ((`ngayCuThe` IS NOT NULL AND `thuTrongTuan` IS NULL OR `ngayCuThe` IS NULL AND `thuTrongTuan` IS NOT NULL AND `thuTrongTuan` BETWEEN 0 AND 6) AND (`hieuLucDen` IS NULL OR `hieuLucDen` >= `hieuLucTu`) AND `giaTri`>=0 AND (`loai`='SO_TIEN' OR `loai`='PHAN_TRAM' AND `giaTri`<=100));
ALTER TABLE `chinh_sach_huy` ADD CONSTRAINT `ck_chinh_sach_huy_ty_le` CHECK (`baoTruocPhut`>=0 AND `tyLeHoan` BETWEEN 0 AND 1 AND `phienBan`>0);
ALTER TABLE `dich_vu` ADD CONSTRAINT `ck_dich_vu_gia` CHECK (`donGia`>=0);
ALTER TABLE `dich_vu_don_dat` ADD CONSTRAINT `ck_dich_vu_don_dat_so_tien` CHECK (`soLuong`>0 AND `donGia`>=0 AND `thanhTien`=`soLuong`*`donGia`);
ALTER TABLE `gia_block_buoi` ADD CONSTRAINT `ck_gia_block_buoi_gia` CHECK (`giaCoBan`>=0 AND `phuThu`>=0 AND `giamGia`>=0 AND `thanhTien`>=0 AND `thanhTien`=`giaCoBan`+`phuThu`-`giamGia` AND MINUTE(`batDau`) IN (0,30) AND SECOND(`batDau`)=0);
ALTER TABLE `slot_san` ADD CONSTRAINT `ck_slot_san_moc_gio` CHECK (MINUTE(`batDau`) IN (0,30) AND SECOND(`batDau`)=0);
ALTER TABLE `slot_san` ADD CONSTRAINT `ck_slot_san_quyen_so_huu` CHECK ((`trangThai`='TRONG' AND `maChiTiet` IS NULL AND `maBaoTri` IS NULL AND `hanGiuCho` IS NULL) OR (`trangThai`='DANG_GIU' AND `maChiTiet` IS NOT NULL AND `maBaoTri` IS NULL AND `hanGiuCho` IS NOT NULL) OR (`trangThai`='DA_DAT' AND `maChiTiet` IS NOT NULL AND `maBaoTri` IS NULL AND `hanGiuCho` IS NULL) OR (`trangThai`='BAO_TRI' AND `maBaoTri` IS NOT NULL AND `maChiTiet` IS NULL AND `hanGiuCho` IS NULL));
ALTER TABLE `ve_buoi` ADD CONSTRAINT `ck_ve_buoi_phien_ban` CHECK (`phienBan`>0);
ALTER TABLE `check_in` ADD CONSTRAINT `ck_check_in_phuong_thuc` CHECK (`phuongThuc`='QR' OR (`phuongThuc`='THU_CONG' AND `lyDoThuCong` IS NOT NULL AND CHAR_LENGTH(TRIM(`lyDoThuCong`))>0));
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `ck_yeu_cau_huy_tien` CHECK (`tienHoanDuKien`>=0 AND (`tienHoanDuyet` IS NULL OR `tienHoanDuyet`>=0));
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `ck_yeu_cau_huy_duyet` CHECK (`trangThai`='CHO_DUYET' AND `maNguoiDuyet` IS NULL AND `duyetLuc` IS NULL OR `trangThai`='DA_DUYET' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `tienHoanDuyet` IS NOT NULL OR `trangThai`='TU_CHOI' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `lyDoTuChoi` IS NOT NULL);
ALTER TABLE `ho_so_doi_soat` ADD CONSTRAINT `ck_ho_so_doi_soat_tien` CHECK (`soTien`>0);
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `ck_phan_bo_thanh_toan_tien` CHECK (`soTien`>0 AND `daGiaiPhong`>=0 AND `daGiaiPhong`<=`soTien`);
ALTER TABLE `hoan_tien` ADD CONSTRAINT `ck_hoan_tien_tien` CHECK (`soTien`>0);
ALTER TABLE `hoan_tien` ADD CONSTRAINT `ck_hoan_tien_tham_chieu_buoi` CHECK (`maYeuCauHuy` IS NULL OR `maChiTiet` IS NOT NULL);
ALTER TABLE `hoan_tien` ADD CONSTRAINT `ck_hoan_tien_hoan` CHECK (`trangThai`<>'DA_HOAN' OR (`maNguoiXacNhan` IS NOT NULL AND `hoanLuc` IS NOT NULL AND `thamChieu` IS NOT NULL AND CHAR_LENGTH(TRIM(`thamChieu`))>0));
ALTER TABLE `outbox` ADD CONSTRAINT `ck_outbox_so_lan` CHECK (`soLanThu`>=0);
ALTER TABLE `outbox` ADD CONSTRAINT `ck_outbox_lease` CHECK ((`khoaDen` IS NULL AND `chuSoHuuKhoa` IS NULL) OR (`khoaDen` IS NOT NULL AND `chuSoHuuKhoa` IS NOT NULL));
ALTER TABLE `don_dat` ADD CONSTRAINT `ck_don_dat_tong_tien` CHECK (`tongTien`>=0 AND `tienHoan`>=0);
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `ck_chi_tiet_dat_san_buoi` CHECK (`batDau` < `ketThuc` AND MINUTE(`batDau`) IN (0,30) AND SECOND(`batDau`)=0 AND MINUTE(`ketThuc`) IN (0,30) AND SECOND(`ketThuc`)=0 AND `thanhTien`>=0 AND `donGiaGio`>=0 AND `tyLeGiam` BETWEEN 0 AND 1);
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `ck_chi_tiet_dat_san_snapshot` CHECK ((`nguongHuyPhut` IS NULL OR `nguongHuyPhut`>=0) AND (`tyLeHoanSnapshot` IS NULL OR `tyLeHoanSnapshot` BETWEEN 0 AND 1));
ALTER TABLE `bang_gia` ADD CONSTRAINT `ck_bang_gia_gia` CHECK (`gioBatDau` < `gioKetThuc` AND MINUTE(`gioBatDau`) IN (0,30) AND SECOND(`gioBatDau`)=0 AND MINUTE(`gioKetThuc`) IN (0,30) AND SECOND(`gioKetThuc`)=0 AND `donGiaGio`>=0 AND (`thuTrongTuan` IS NULL OR `thuTrongTuan` BETWEEN 0 AND 6) AND (`hieuLucDen` IS NULL OR `hieuLucTu` IS NULL OR `hieuLucDen`>=`hieuLucTu`));
ALTER TABLE `thanh_toan` ADD CONSTRAINT `ck_thanh_toan_ngan_sach` CHECK (`soTien`>=0 AND `daPhanBo`>=0 AND `choHoan`>=0 AND `daHoan`>=0 AND `daPhanBo`+`choHoan`+`daHoan`<=`soTien`);

-- Quarantine legacy money/snapshots for explicit reconciliation; never invent their history.
UPDATE don_dat SET canRaSoatDuLieuCu=true;
UPDATE thanh_toan SET canRaSoatDuLieuCu=true;

-- Link legacy single-venue orders. Leave truly cross-venue/empty orders unresolved for review.
UPDATE don_dat d
JOIN (SELECT c.maDon, MIN(s.maCumSan) maCumSan FROM chi_tiet_dat_san c
      JOIN san s ON s.maSan=c.maSan GROUP BY c.maDon
      HAVING COUNT(DISTINCT s.maCumSan)=1) v ON v.maDon=d.maDon
SET d.maCumSan=v.maCumSan WHERE d.maCumSan IS NULL;

-- Preserve future legacy occupancy, including unknown statuses conservatively as booked.
-- Case-insensitive legacy aliases are used only here, not to rewrite original status strings.
-- Duplicate keys fail the migration rather than silently losing an overlapping reservation.
INSERT INTO slot_san (maSan, batDau, maChiTiet, trangThai, hanGiuCho)
WITH RECURSIVE blocks AS (
  SELECT c.maChiTiet, c.maSan, c.batDau, c.ketThuc, d.hanGiuCho,
         UPPER(d.trangThai) donStatus, UPPER(c.trangThai) buoiStatus
  FROM chi_tiet_dat_san c JOIN don_dat d ON d.maDon=c.maDon
  WHERE c.ketThuc>CURRENT_TIMESTAMP
    AND UPPER(c.trangThai) NOT IN ('DA_HUY','HUY','CANCELLED','CANCELED','HOAN_THANH','COMPLETED','KHONG_DEN','NO_SHOW')
    AND UPPER(d.trangThai) NOT IN ('DA_HUY','HUY','CANCELLED','CANCELED','HET_HAN','EXPIRED')
    AND NOT (UPPER(d.trangThai) IN ('CHO_THANH_TOAN','PENDING_PAYMENT','PENDING') AND d.hanGiuCho<=CURRENT_TIMESTAMP)
  UNION ALL
  SELECT maChiTiet, maSan, DATE_ADD(batDau, INTERVAL 30 MINUTE), ketThuc, hanGiuCho, donStatus, buoiStatus
  FROM blocks WHERE DATE_ADD(batDau, INTERVAL 30 MINUTE)<ketThuc
)
SELECT maSan, batDau, maChiTiet,
       IF(donStatus IN ('CHO_THANH_TOAN','PENDING_PAYMENT','PENDING'),'DANG_GIU','DA_DAT'),
       IF(donStatus IN ('CHO_THANH_TOAN','PENDING_PAYMENT','PENDING'),hanGiuCho,NULL)
FROM blocks;


CREATE INDEX `don_dat_maCumSan_ngayTao_idx` ON `don_dat` (`maCumSan`, `ngayTao`);
CREATE INDEX `chi_tiet_dat_san_trangThai_ketThuc_idx` ON `chi_tiet_dat_san` (`trangThai`, `ketThuc`);
CREATE INDEX `thanh_toan_trangThai_ngayTao_idx` ON `thanh_toan` (`trangThai`, `ngayTao`);
