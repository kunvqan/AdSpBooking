-- CreateTable
CREATE TABLE `tai_khoan` (
    `trangThai` VARCHAR(20) NOT NULL DEFAULT 'HOAT_DONG',
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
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
    `soDienThoai` VARCHAR(20) NULL,
    `email` VARCHAR(254) NULL,
    `moTa` TEXT NULL,
    `quanHuyen` VARCHAR(100) NULL,
    `tinhThanh` VARCHAR(100) NULL,
    `viDo` DECIMAL(10, 7) NULL,
    `kinhDo` DECIMAL(10, 7) NULL,
    `muiGio` VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    `congKhai` BOOLEAN NOT NULL DEFAULT false,
    `maChuSoHuu` INTEGER NULL,
    `daDuyetLuc` DATETIME(3) NULL,
    `maCumSan` INTEGER NOT NULL AUTO_INCREMENT,
    `tenCumSan` VARCHAR(150) NOT NULL,
    `diaChi` VARCHAR(255) NOT NULL,

    INDEX `cum_san_maChuSoHuu_idx`(`maChuSoHuu`),
    PRIMARY KEY (`maCumSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    UNIQUE INDEX `yeu_cau_dang_ky_cum_san_maYeuCauGui_key`(`maYeuCauGui`),
    UNIQUE INDEX `yeu_cau_dang_ky_cum_san_maCumSan_key`(`maCumSan`),
    INDEX `yeu_cau_dang_ky_cum_san_maNguoiNop_ngayTao_idx`(`maNguoiNop`, `ngayTao`),
    INDEX `yeu_cau_dang_ky_cum_san_trangThai_ngayTao_idx`(`trangThai`, `ngayTao`),
    PRIMARY KEY (`maYeuCau`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tai_khoan_cum_san` (
    `vaiTroCoSo` VARCHAR(30) NOT NULL DEFAULT 'NHAN_VIEN',
    `hoatDong` BOOLEAN NOT NULL DEFAULT true,
    `maTaiKhoan` INTEGER NOT NULL,
    `maCumSan` INTEGER NOT NULL,

    INDEX `tai_khoan_cum_san_maCumSan_idx`(`maCumSan`),
    PRIMARY KEY (`maTaiKhoan`, `maCumSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `san` (
    `chatLieu` VARCHAR(100) NULL,
    `moTa` TEXT NULL,
    `ngungHoatDongLuc` DATETIME(3) NULL,
    `maSan` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `tenSan` VARCHAR(50) NOT NULL,
    `trangThai` VARCHAR(20) NOT NULL,

    INDEX `san_maCumSan_idx`(`maCumSan`),
    PRIMARY KEY (`maSan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bang_gia` (
    `hieuLucTu` DATE NULL,
    `hieuLucDen` DATE NULL,
    `phienBan` INTEGER NOT NULL DEFAULT 1,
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
    `canRaSoatDuLieuCu` BOOLEAN NOT NULL DEFAULT false,
    `maCumSan` INTEGER NULL,
    `maNguoiTao` INTEGER NULL,
    `emailLienHe` VARCHAR(254) NULL,
    `nguonTao` VARCHAR(20) NOT NULL DEFAULT 'ONLINE',
    `maYeuCauTao` VARCHAR(100) NULL,
    `lichLap` JSON NULL,
    `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `phienBan` INTEGER NOT NULL DEFAULT 0,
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

    UNIQUE INDEX `don_dat_maYeuCauTao_key`(`maYeuCauTao`),
    INDEX `don_dat_maTaiKhoan_ngayTao_idx`(`maTaiKhoan`, `ngayTao`),
    INDEX `don_dat_trangThai_hanGiuCho_idx`(`trangThai`, `hanGiuCho`),
    INDEX `don_dat_maCumSan_ngayTao_idx`(`maCumSan`, `ngayTao`),
    PRIMARY KEY (`maDon`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chi_tiet_dat_san` (
    `nguongHuyPhut` INTEGER NULL,
    `tyLeHoanSnapshot` DECIMAL(5, 4) NULL,
    `chinhSachSnapshot` JSON NULL,
    `ngayCapNhat` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `phienBan` INTEGER NOT NULL DEFAULT 0,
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
    INDEX `chi_tiet_dat_san_trangThai_ketThuc_idx`(`trangThai`, `ketThuc`),
    UNIQUE INDEX `chi_tiet_dat_san_maChiTiet_maSan_key`(`maChiTiet`, `maSan`),
    PRIMARY KEY (`maChiTiet`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `thanh_toan` (
    `canRaSoatDuLieuCu` BOOLEAN NOT NULL DEFAULT false,
    `loaiTien` CHAR(3) NOT NULL DEFAULT 'VND',
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `nhanKetQuaLuc` DATETIME(3) NULL,
    `xacThucLuc` DATETIME(3) NULL,
    `maNguoiThu` INTEGER NULL,
    `daPhanBo` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `choHoan` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `daHoan` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `phienBan` INTEGER NOT NULL DEFAULT 0,
    `maThanhToan` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maYeuCau` VARCHAR(100) NOT NULL,
    `congThanhToan` VARCHAR(20) NOT NULL,
    `maGiaoDichCong` VARCHAR(100) NULL,
    `soTien` DECIMAL(12, 2) NOT NULL,
    `trangThai` VARCHAR(30) NOT NULL,
    `thoiDiem` DATETIME(0) NULL,

    UNIQUE INDEX `thanh_toan_maYeuCau_key`(`maYeuCau`),
    INDEX `thanh_toan_trangThai_ngayTao_idx`(`trangThai`, `ngayTao`),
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

-- CreateTable
CREATE TABLE `phien_dang_nhap` (
    `maPhien` VARCHAR(30) NOT NULL,
    `maTaiKhoan` INTEGER NOT NULL,
    `refreshTokenHash` CHAR(64) NOT NULL,
    `hanSuDung` DATETIME(3) NOT NULL,
    `thuHoiLuc` DATETIME(3) NULL,
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `phien_dang_nhap_refreshTokenHash_key`(`refreshTokenHash`),
    INDEX `phien_dang_nhap_maTaiKhoan_hanSuDung_idx`(`maTaiKhoan`, `hanSuDung`),
    PRIMARY KEY (`maPhien`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `quyen_cum_san` (
    `maTaiKhoan` INTEGER NOT NULL,
    `maCumSan` INTEGER NOT NULL,
    `maQuyen` VARCHAR(50) NOT NULL,

    PRIMARY KEY (`maTaiKhoan`, `maCumSan`, `maQuyen`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gio_hoat_dong` (
    `maGioHoatDong` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `thuTrongTuan` TINYINT NOT NULL,
    `gioMo` TIME(0) NOT NULL,
    `gioDong` TIME(0) NOT NULL,

    UNIQUE INDEX `gio_hoat_dong_maCumSan_thuTrongTuan_key`(`maCumSan`, `thuTrongTuan`),
    PRIMARY KEY (`maGioHoatDong`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tien_ich` (
    `maTienIch` INTEGER NOT NULL AUTO_INCREMENT,
    `tenTienIch` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `tien_ich_tenTienIch_key`(`tenTienIch`),
    PRIMARY KEY (`maTienIch`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cum_san_tien_ich` (
    `maCumSan` INTEGER NOT NULL,
    `maTienIch` INTEGER NOT NULL,

    PRIMARY KEY (`maCumSan`, `maTienIch`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bao_tri_san` (
    `maBaoTri` INTEGER NOT NULL AUTO_INCREMENT,
    `maSan` INTEGER NOT NULL,
    `maNguoiTao` INTEGER NOT NULL,
    `batDau` DATETIME(0) NOT NULL,
    `ketThuc` DATETIME(0) NOT NULL,
    `lyDo` VARCHAR(500) NOT NULL,
    `huyLuc` DATETIME(3) NULL,
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bao_tri_san_maSan_batDau_ketThuc_idx`(`maSan`, `batDau`, `ketThuc`),
    UNIQUE INDEX `bao_tri_san_maBaoTri_maSan_key`(`maBaoTri`, `maSan`),
    PRIMARY KEY (`maBaoTri`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    INDEX `quy_tac_phu_thu_maSan_ngayCuThe_idx`(`maSan`, `ngayCuThe`),
    INDEX `quy_tac_phu_thu_maSan_thuTrongTuan_hieuLucTu_idx`(`maSan`, `thuTrongTuan`, `hieuLucTu`),
    PRIMARY KEY (`maPhuThu`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chinh_sach_huy` (
    `maChinhSach` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `phienBan` INTEGER NOT NULL,
    `hieuLucTu` DATETIME(3) NOT NULL,
    `baoTruocPhut` INTEGER NOT NULL,
    `tyLeHoan` DECIMAL(5, 4) NOT NULL,
    `moTa` VARCHAR(500) NULL,

    INDEX `chinh_sach_huy_maCumSan_hieuLucTu_idx`(`maCumSan`, `hieuLucTu`),
    UNIQUE INDEX `chinh_sach_huy_maCumSan_phienBan_key`(`maCumSan`, `phienBan`),
    PRIMARY KEY (`maChinhSach`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dich_vu` (
    `maDichVu` INTEGER NOT NULL AUTO_INCREMENT,
    `maCumSan` INTEGER NOT NULL,
    `tenDichVu` VARCHAR(150) NOT NULL,
    `donVi` VARCHAR(30) NOT NULL,
    `donGia` DECIMAL(12, 2) NOT NULL,
    `hoatDong` BOOLEAN NOT NULL DEFAULT true,

    INDEX `dich_vu_maCumSan_hoatDong_idx`(`maCumSan`, `hoatDong`),
    PRIMARY KEY (`maDichVu`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dich_vu_don_dat` (
    `maChiTietDichVu` INTEGER NOT NULL AUTO_INCREMENT,
    `maDon` INTEGER NOT NULL,
    `maDichVu` INTEGER NOT NULL,
    `tenSnapshot` VARCHAR(150) NOT NULL,
    `donViSnapshot` VARCHAR(30) NOT NULL,
    `soLuong` INTEGER NOT NULL,
    `donGia` DECIMAL(12, 2) NOT NULL,
    `thanhTien` DECIMAL(12, 2) NOT NULL,

    INDEX `dich_vu_don_dat_maDon_idx`(`maDon`),
    PRIMARY KEY (`maChiTietDichVu`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gia_block_buoi` (
    `maGiaBlock` INTEGER NOT NULL AUTO_INCREMENT,
    `maChiTiet` INTEGER NOT NULL,
    `batDau` DATETIME(0) NOT NULL,
    `giaCoBan` DECIMAL(12, 2) NOT NULL,
    `phuThu` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `giamGia` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `thanhTien` DECIMAL(12, 2) NOT NULL,
    `quyTacSnapshot` JSON NOT NULL,

    UNIQUE INDEX `gia_block_buoi_maChiTiet_batDau_key`(`maChiTiet`, `batDau`),
    PRIMARY KEY (`maGiaBlock`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `slot_san` (
    `maSan` INTEGER NOT NULL,
    `batDau` DATETIME(0) NOT NULL,
    `maChiTiet` INTEGER NULL,
    `maBaoTri` INTEGER NULL,
    `trangThai` ENUM('TRONG', 'DANG_GIU', 'DA_DAT', 'BAO_TRI') NOT NULL DEFAULT 'TRONG',
    `hanGiuCho` DATETIME(3) NULL,
    `phienBan` INTEGER NOT NULL DEFAULT 0,

    INDEX `slot_san_trangThai_hanGiuCho_idx`(`trangThai`, `hanGiuCho`),
    INDEX `slot_san_maChiTiet_maSan_idx`(`maChiTiet`, `maSan`),
    INDEX `slot_san_maBaoTri_maSan_idx`(`maBaoTri`, `maSan`),
    PRIMARY KEY (`maSan`, `batDau`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ve_buoi` (
    `tokenMaHoa` TEXT NOT NULL,
    `maVe` INTEGER NOT NULL AUTO_INCREMENT,
    `maChiTiet` INTEGER NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `phienBan` INTEGER NOT NULL DEFAULT 1,
    `capLuc` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `thuHoiLuc` DATETIME(3) NULL,
    `lyDoThuHoi` VARCHAR(300) NULL,

    UNIQUE INDEX `ve_buoi_maChiTiet_key`(`maChiTiet`),
    UNIQUE INDEX `ve_buoi_tokenHash_key`(`tokenHash`),
    PRIMARY KEY (`maVe`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `check_in` (
    `maCheckIn` INTEGER NOT NULL AUTO_INCREMENT,
    `maChiTiet` INTEGER NOT NULL,
    `maNhanVien` INTEGER NOT NULL,
    `thoiDiem` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `phuongThuc` VARCHAR(20) NOT NULL,
    `lyDoThuCong` VARCHAR(500) NULL,

    UNIQUE INDEX `check_in_maChiTiet_key`(`maChiTiet`),
    INDEX `check_in_maNhanVien_thoiDiem_idx`(`maNhanVien`, `thoiDiem`),
    PRIMARY KEY (`maCheckIn`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    UNIQUE INDEX `yeu_cau_huy_maYeuCau_key`(`maYeuCau`),
    INDEX `yeu_cau_huy_maChiTiet_trangThai_idx`(`maChiTiet`, `trangThai`),
    UNIQUE INDEX `yeu_cau_huy_maYeuCauHuy_maChiTiet_key`(`maYeuCauHuy`, `maChiTiet`),
    PRIMARY KEY (`maYeuCauHuy`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    UNIQUE INDEX `ho_so_doi_soat_maThanhToan_key`(`maThanhToan`),
    INDEX `ho_so_doi_soat_trangThai_ngayTao_idx`(`trangThai`, `ngayTao`),
    PRIMARY KEY (`maHoSo`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `phan_bo_thanh_toan` (
    `daGiaiPhong` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `maPhanBo` INTEGER NOT NULL AUTO_INCREMENT,
    `maThanhToan` INTEGER NOT NULL,
    `maDon` INTEGER NOT NULL,
    `maNguoiThucHien` INTEGER NULL,
    `maYeuCau` VARCHAR(100) NOT NULL,
    `soTien` DECIMAL(12, 2) NOT NULL,
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `phan_bo_thanh_toan_maYeuCau_key`(`maYeuCau`),
    INDEX `phan_bo_thanh_toan_maDon_idx`(`maDon`),
    UNIQUE INDEX `phan_bo_thanh_toan_maThanhToan_maDon_key`(`maThanhToan`, `maDon`),
    PRIMARY KEY (`maPhanBo`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    UNIQUE INDEX `hoan_tien_maYeuCau_key`(`maYeuCau`),
    INDEX `hoan_tien_maThanhToan_trangThai_idx`(`maThanhToan`, `trangThai`),
    INDEX `hoan_tien_maChiTiet_idx`(`maChiTiet`),
    INDEX `hoan_tien_maYeuCauHuy_maChiTiet_idx`(`maYeuCauHuy`, `maChiTiet`),
    PRIMARY KEY (`maHoanTien`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    INDEX `su_kien_thanh_toan_maThanhToan_nhanLuc_idx`(`maThanhToan`, `nhanLuc`),
    INDEX `su_kien_thanh_toan_congThanhToan_maGiaoDichCong_idx`(`congThanhToan`, `maGiaoDichCong`),
    PRIMARY KEY (`maSuKien`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    UNIQUE INDEX `outbox_khoaSuKien_key`(`khoaSuKien`),
    INDEX `outbox_trangThai_thuLaiLuc_khoaDen_idx`(`trangThai`, `thuLaiLuc`, `khoaDen`),
    PRIMARY KEY (`maSuKien`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    INDEX `thong_bao_maDon_idx`(`maDon`),
    UNIQUE INDEX `thong_bao_maSuKien_kenh_nguoiNhan_key`(`maSuKien`, `kenh`, `nguoiNhan`),
    PRIMARY KEY (`maThongBao`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

    INDEX `nhat_ky_he_thong_maCumSan_thoiDiem_idx`(`maCumSan`, `thoiDiem`),
    INDEX `nhat_ky_he_thong_loaiDoiTuong_maDoiTuong_idx`(`loaiDoiTuong`, `maDoiTuong`),
    INDEX `nhat_ky_he_thong_maTaiKhoan_thoiDiem_idx`(`maTaiKhoan`, `thoiDiem`),
    PRIMARY KEY (`maNhatKy`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `yeu_cau_idempotent` (
    `maTaiKhoan` INTEGER NOT NULL,
    `phamVi` VARCHAR(50) NOT NULL,
    `khoa` VARCHAR(100) NOT NULL,
    `noiDungHash` CHAR(64) NOT NULL,
    `ketQua` JSON NULL,
    `maTrangThai` INTEGER NULL,
    `ngayTao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `hanLuu` DATETIME(3) NOT NULL,

    INDEX `yeu_cau_idempotent_hanLuu_idx`(`hanLuu`),
    PRIMARY KEY (`maTaiKhoan`, `phamVi`, `khoa`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cum_san` ADD CONSTRAINT `cum_san_maChuSoHuu_fkey` FOREIGN KEY (`maChuSoHuu`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maNguoiNop_fkey` FOREIGN KEY (`maNguoiNop`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maNguoiDuyet_fkey` FOREIGN KEY (`maNguoiDuyet`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `yeu_cau_dang_ky_cum_san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `tai_khoan_cum_san` ADD CONSTRAINT `tai_khoan_cum_san_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tai_khoan_cum_san` ADD CONSTRAINT `tai_khoan_cum_san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `san` ADD CONSTRAINT `san_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bang_gia` ADD CONSTRAINT `bang_gia_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `don_dat` ADD CONSTRAINT `don_dat_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `chi_tiet_dat_san_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chi_tiet_dat_san` ADD CONSTRAINT `chi_tiet_dat_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `thanh_toan` ADD CONSTRAINT `thanh_toan_maNguoiThu_fkey` FOREIGN KEY (`maNguoiThu`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `thanh_toan` ADD CONSTRAINT `thanh_toan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maNguoiGui_fkey` FOREIGN KEY (`maNguoiGui`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tin_nhan` ADD CONSTRAINT `tin_nhan_maNguoiNhan_fkey` FOREIGN KEY (`maNguoiNhan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `phien_dang_nhap` ADD CONSTRAINT `phien_dang_nhap_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `quyen_cum_san` ADD CONSTRAINT `quyen_cum_san_maTaiKhoan_maCumSan_fkey` FOREIGN KEY (`maTaiKhoan`, `maCumSan`) REFERENCES `tai_khoan_cum_san`(`maTaiKhoan`, `maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `gio_hoat_dong` ADD CONSTRAINT `gio_hoat_dong_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `cum_san_tien_ich` ADD CONSTRAINT `cum_san_tien_ich_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `cum_san_tien_ich` ADD CONSTRAINT `cum_san_tien_ich_maTienIch_fkey` FOREIGN KEY (`maTienIch`) REFERENCES `tien_ich`(`maTienIch`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bao_tri_san` ADD CONSTRAINT `bao_tri_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bao_tri_san` ADD CONSTRAINT `bao_tri_san_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `quy_tac_phu_thu` ADD CONSTRAINT `quy_tac_phu_thu_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `chinh_sach_huy` ADD CONSTRAINT `chinh_sach_huy_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dich_vu` ADD CONSTRAINT `dich_vu_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dich_vu_don_dat` ADD CONSTRAINT `dich_vu_don_dat_maDichVu_fkey` FOREIGN KEY (`maDichVu`) REFERENCES `dich_vu`(`maDichVu`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dich_vu_don_dat` ADD CONSTRAINT `dich_vu_don_dat_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `gia_block_buoi` ADD CONSTRAINT `gia_block_buoi_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maSan_fkey` FOREIGN KEY (`maSan`) REFERENCES `san`(`maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maChiTiet_maSan_fkey` FOREIGN KEY (`maChiTiet`, `maSan`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`, `maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `slot_san` ADD CONSTRAINT `slot_san_maBaoTri_maSan_fkey` FOREIGN KEY (`maBaoTri`, `maSan`) REFERENCES `bao_tri_san`(`maBaoTri`, `maSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `ve_buoi` ADD CONSTRAINT `ve_buoi_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `check_in` ADD CONSTRAINT `check_in_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `check_in` ADD CONSTRAINT `check_in_maNhanVien_fkey` FOREIGN KEY (`maNhanVien`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiYeuCau_fkey` FOREIGN KEY (`maNguoiYeuCau`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_huy` ADD CONSTRAINT `yeu_cau_huy_maNguoiDuyet_fkey` FOREIGN KEY (`maNguoiDuyet`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `ho_so_doi_soat` ADD CONSTRAINT `ho_so_doi_soat_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan`(`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `ho_so_doi_soat` ADD CONSTRAINT `ho_so_doi_soat_maNguoiXuLy_fkey` FOREIGN KEY (`maNguoiXuLy`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan`(`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `phan_bo_thanh_toan` ADD CONSTRAINT `phan_bo_thanh_toan_maNguoiThucHien_fkey` FOREIGN KEY (`maNguoiThucHien`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan`(`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maChiTiet_fkey` FOREIGN KEY (`maChiTiet`) REFERENCES `chi_tiet_dat_san`(`maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maYeuCauHuy_maChiTiet_fkey` FOREIGN KEY (`maYeuCauHuy`, `maChiTiet`) REFERENCES `yeu_cau_huy`(`maYeuCauHuy`, `maChiTiet`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maNguoiTao_fkey` FOREIGN KEY (`maNguoiTao`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `hoan_tien` ADD CONSTRAINT `hoan_tien_maNguoiXacNhan_fkey` FOREIGN KEY (`maNguoiXacNhan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `su_kien_thanh_toan` ADD CONSTRAINT `su_kien_thanh_toan_maThanhToan_fkey` FOREIGN KEY (`maThanhToan`) REFERENCES `thanh_toan`(`maThanhToan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maSuKien_fkey` FOREIGN KEY (`maSuKien`) REFERENCES `outbox`(`maSuKien`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `thong_bao` ADD CONSTRAINT `thong_bao_maDon_fkey` FOREIGN KEY (`maDon`) REFERENCES `don_dat`(`maDon`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `nhat_ky_he_thong` ADD CONSTRAINT `nhat_ky_he_thong_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `nhat_ky_he_thong` ADD CONSTRAINT `nhat_ky_he_thong_maCumSan_fkey` FOREIGN KEY (`maCumSan`) REFERENCES `cum_san`(`maCumSan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `yeu_cau_idempotent` ADD CONSTRAINT `yeu_cau_idempotent_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `tai_khoan`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Business constraints preserved from the legacy design.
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

ALTER TABLE `yeu_cau_dang_ky_cum_san` ADD CONSTRAINT `ck_yeu_cau_dang_ky_trang_thai`
  CHECK (
    (`trangThai` = 'CHO_DUYET' AND `maNguoiDuyet` IS NULL AND `duyetLuc` IS NULL AND `maCumSan` IS NULL)
    OR (`trangThai` = 'DA_DUYET' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `maCumSan` IS NOT NULL)
    OR (`trangThai` = 'TU_CHOI' AND `maNguoiDuyet` IS NOT NULL AND `duyetLuc` IS NOT NULL AND `maCumSan` IS NULL AND `lyDoTuChoi` IS NOT NULL)
  );

ALTER TABLE `check_in` ADD CONSTRAINT `ck_check_in_phuong_thuc`
  CHECK (`phuongThuc` IN ('QR', 'MA_VE', 'MA_DON') OR
    (`phuongThuc` = 'THU_CONG' AND `lyDoThuCong` IS NOT NULL AND CHAR_LENGTH(TRIM(`lyDoThuCong`)) > 0));
